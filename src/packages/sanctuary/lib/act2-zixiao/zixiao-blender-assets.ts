import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { loadCachedSanctuaryGltf, notifySanctuaryWarmup } from '../craft/asset-cache';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import type { PointLightPool, VirtualPointLight } from '../craft/point-light-pool';
import { freezeStaticSubtree, setSubtreeReflectionIncluded } from '../craft/scene-lifecycle';
import type { MingBronzeCenserResult } from './zixiao-craft';
import type { ZixiaoPalaceVestibule } from './zixiao-vestibule';

export interface AttachZixiaoBlenderAssetsOptions {
  readonly root: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly STEP_RISE_TOTAL: number;
  readonly HALL_Z: number;
  readonly censer: MingBronzeCenserResult | null;
  readonly hallMesh: THREE.Mesh | null;
  readonly vestibule: ZixiaoPalaceVestibule | null;
  readonly fallbackSills?: readonly (THREE.Object3D | null | undefined)[];
  readonly pointLightPool?: PointLightPool | null;
}

export interface CliffFloatGroupEntry {
  readonly obj: THREE.Object3D;
  readonly baseY: number;
  readonly amp: number;
  readonly spd: number;
  readonly phase: number;
}

export interface ZixiaoBlenderAssetsState {
  hasHall: boolean;
  hasCenser: boolean;
  hasCliffIsland: boolean;
  hallGroup: THREE.Group | null;
  hallWarmLight: VirtualPointLight | THREE.PointLight | null;
  censerModel: THREE.Group | null;
  censerEmberMat: THREE.MeshStandardMaterial | null;
  cliffIsland: THREE.Group | null;
  cliffUniforms: {
    readonly uTime: { value: number };
    readonly uFogColor: { value: THREE.Color };
    readonly uReveal: { value: number };
  };
  cliffFloatGroups: CliffFloatGroupEntry[];
  cliffLanternGlowMats: THREE.MeshStandardMaterial[];
  haloMat:
    | (THREE.ShaderMaterial & {
        uniforms: { uTime: THREE.IUniform<number>; uBoost: THREE.IUniform<number> };
      })
    | null;
  haloMeshes: THREE.Mesh[];
  sunSweepVal: number;
}

export interface ZixiaoBlenderAssetsUpdateArgs {
  readonly t: number;
  readonly dt?: number;
  readonly camZ: number;
  readonly camera?: THREE.Camera | null;
  readonly curFog?: THREE.Color | null;
  readonly censerBoost?: number;
}

export interface ZixiaoBlenderAssetsController {
  readonly state: ZixiaoBlenderAssetsState;
  ensureCliffIslandLoaded(): void;
  ensureLoaded(): void;
  triggerSunSweep(): void;
  update(args: ZixiaoBlenderAssetsUpdateArgs): void;
  dispose(): void;
}

const MATERIAL_TEX_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
] as const;

type TexPropKey = (typeof MATERIAL_TEX_KEYS)[number];

function isRenderableMesh(obj: THREE.Object3D): obj is THREE.Mesh {
  return 'isMesh' in obj && (obj as { isMesh?: boolean }).isMesh === true;
}

function isStandardMaterial(
  mat: THREE.Material | null | undefined,
): mat is THREE.MeshStandardMaterial {
  return Boolean(
    mat &&
    'isMeshStandardMaterial' in mat &&
    (mat as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial === true,
  );
}

function disposeTree(obj: THREE.Object3D | null | undefined, preserveSharedGeometry = false): void {
  if (!obj) return;
  obj.traverse((o) => {
    if (!isRenderableMesh(o)) return;
    if (!preserveSharedGeometry) {
      o.geometry?.dispose();
    }
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (!m) continue;
      const rec = m as unknown as Partial<Record<TexPropKey, THREE.Texture | null>>;
      for (const k of MATERIAL_TEX_KEYS) {
        const tex = rec[k];
        if (tex && typeof tex.dispose === 'function') tex.dispose();
      }
      m.dispose();
    }
  });
}

/**
 * Deferred 60fps Blender GLB Asset Manager for Act 2 (紫霄崇台 · 780M):
 *   1. /models/zixiao_main_hall.glb    — True 3D Double-Eave Ming Imperial Palace Hall + Altars
 *   2. /models/zixiao_censer.glb       — Sculpted Ming Cast-Bronze Hexagonal Censer
 *   3. /models/zixiao_cliff_island.glb — Sculpted Song Shanshui Quartzite Cliff + 3D Cliff Pines
 */
/** Bounded retries after a transient GLB failure before cooling down for this cycle. */
const MAX_ASSET_LOAD_ATTEMPTS = 3;
const ASSET_RETRY_BASE_DELAY_MS = 5000;
const ASSET_EXHAUSTED_COOLDOWN_MS = 30_000;

interface AssetLoadState {
  pending: boolean;
  done: boolean;
  attempts: number;
  exhaustedUntil: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
  readonly restart: () => void;
}

export function attachZixiaoBlenderAssets({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  censer,
  hallMesh,
  vestibule,
  fallbackSills = [],
  pointLightPool = null,
}: AttachZixiaoBlenderAssetsOptions): ZixiaoBlenderAssetsController {
  const loader = createWudangGltfLoader();
  const hallBaseY = TERRACE2_Y + STEP_RISE_TOTAL;
  let cliffArrivedLate = false;
  let cliffRevealProgress = 0.0;
  let isDisposed = false;

  // Each hero GLB retries independently: one transient failure must not
  // latch the hall / censer / framing pines / cliff island out for the
  // whole session while update() keeps calling ensureLoaded().
  const makeAssetLoad = (restart: () => void): AssetLoadState => ({
    pending: false,
    done: false,
    attempts: 0,
    exhaustedUntil: 0,
    retryTimer: null,
    restart,
  });
  const hallLoad = makeAssetLoad(ensureLoaded);
  const censerLoad = makeAssetLoad(ensureLoaded);
  const pineLoad = makeAssetLoad(ensureLoaded);
  const cliffLoad = makeAssetLoad(ensureCliffIslandLoaded);
  const cancelRetry = (load: AssetLoadState): void => {
    if (load.retryTimer !== null) {
      clearTimeout(load.retryTimer);
      load.retryTimer = null;
    }
  };
  // retryTimer !== null means a backoff is already armed: update() calls
  // ensureLoaded() every frame (and hall/censer/pine share that restart),
  // so without this gate the frame after a failure would re-enter
  // immediately, burn the attempt budget in a few frames, and overwrite
  // (leak) the armed timer so dispose() could not clear it.
  const canStartLoad = (load: AssetLoadState): boolean =>
    !isDisposed &&
    !load.done &&
    !load.pending &&
    load.retryTimer === null &&
    Date.now() >= load.exhaustedUntil;
  const markLoadDone = (load: AssetLoadState): void => {
    load.pending = false;
    load.done = true;
    load.attempts = 0;
    load.exhaustedUntil = 0;
    cancelRetry(load);
  };
  const markLoadFailed = (load: AssetLoadState): void => {
    load.pending = false;
    if (isDisposed || load.done) return;
    load.attempts += 1;
    if (load.attempts >= MAX_ASSET_LOAD_ATTEMPTS) {
      load.attempts = 0;
      load.exhaustedUntil = Date.now() + ASSET_EXHAUSTED_COOLDOWN_MS;
      cancelRetry(load);
      return;
    }
    cancelRetry(load);
    load.retryTimer = setTimeout(() => {
      load.retryTimer = null;
      load.restart();
    }, ASSET_RETRY_BASE_DELAY_MS * load.attempts);
  };
  const loadHero = (url: string, load: AssetLoadState, onLoad: (gltf: GLTF) => void): void => {
    loader.load(url, onLoad, undefined, () => markLoadFailed(load));
  };
  const loadCachedHero = (
    url: string,
    load: AssetLoadState,
    onLoad: (gltf: GLTF) => void,
  ): void => {
    loadCachedSanctuaryGltf(url, onLoad, () => markLoadFailed(load));
  };

  const hallWarmLight: VirtualPointLight | THREE.PointLight = pointLightPool
    ? pointLightPool.register({
        id: 'act2_hall_warm',
        color: 0xffa84c,
        intensity: 0.0,
        distance: 15.0,
        decay: 1.45,
        x: 0.0,
        y: hallBaseY + 2.85,
        z: HALL_Z - 3.35,
        priorityInspectKind: 'zixiao_hotspot',
      })
    : (() => {
        const l = new THREE.PointLight(0xffa84c, 0.0, 15.0, 1.45);
        l.position.set(0.0, hallBaseY + 2.85, HALL_Z - 3.35);
        root.add(l);
        return l;
      })();
  const hallDeepWarmLight: VirtualPointLight | THREE.PointLight = pointLightPool
    ? pointLightPool.register({
        id: 'act2_hall_deep_warm',
        color: 0xff9636,
        intensity: 0.0,
        distance: 12.0,
        decay: 1.5,
        x: 0.0,
        y: hallBaseY + 2.05,
        z: HALL_Z - 5.95,
      })
    : (() => {
        const l = new THREE.PointLight(0xff9636, 0.0, 12.0, 1.5);
        l.position.set(0.0, hallBaseY + 2.05, HALL_Z - 5.95);
        root.add(l);
        return l;
      })();
  let doorGlowMat:
    | (THREE.ShaderMaterial & {
        uniforms: { uTime: THREE.IUniform<number>; uOpacity: THREE.IUniform<number> };
      })
    | null = null;
  let doorGlowMesh: THREE.Mesh | null = null;
  let framingPineGroup: THREE.Group | null = null;
  const framingPineTime = { value: 0 };
  let hallReflectionIncluded: boolean | null = null;
  let pinesReflectionIncluded: boolean | null = null;

  const cliffUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0xcadbe7) },
    uReveal: { value: 0.0 },
  };

  const state: ZixiaoBlenderAssetsState = {
    hasHall: false,
    hasCenser: false,
    hasCliffIsland: false,
    hallGroup: null,
    hallWarmLight,
    censerModel: null,
    censerEmberMat: null,
    cliffIsland: null,
    cliffUniforms,
    cliffFloatGroups: [],
    cliffLanternGlowMats: [],
    haloMat: null,
    haloMeshes: [],
    sunSweepVal: 0.0,
  };

  function ensureLoaded(): void {
    ensureCliffIslandLoaded();
    if (isDisposed) return;
    if (canStartLoad(hallLoad)) startHallLoad();
    if (canStartLoad(censerLoad)) startCenserLoad();
    if (canStartLoad(pineLoad)) startPineLoad();
  }

  function startHallLoad(): void {
    hallLoad.pending = true;

    /* ------------------------------------------------------------------------
       1. P0 HERO: TRUE 3D 紫霄大殿 (/models/zixiao_main_hall.glb)
       ------------------------------------------------------------------------ */
    loadHero('/models/zixiao_main_hall.glb', hallLoad, (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      if (!gltf?.scene) {
        markLoadFailed(hallLoad);
        return;
      }
      const model = gltf.scene;
      let validHall = false;
      const patchedGlazeMats = new Set<THREE.Material>();
      const patchedBounceMats = new Set<THREE.Material>();
      const patchedSunMats = new Set<THREE.Material>();
      const patchEaveBounceMat = (
        mat: THREE.MeshStandardMaterial,
        _cacheKey: string,
        bounceGain: number,
      ): void => {
        void _cacheKey;
        if (patchedBounceMats.has(mat)) return;
        patchedBounceMats.add(mat);
        const uBounceGain = { value: bounceGain };
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uEaveBounceGain = uBounceGain;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vEaveW;\nvarying vec3 vEaveWN;',
            )
            .replace(
              '#include <beginnormal_vertex>',
              `#include <beginnormal_vertex>
               vEaveWN = normalize(mat3(modelMatrix) * objectNormal);`,
            )
            .replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>
               vEaveW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nuniform float uEaveBounceGain;\nvarying vec3 vEaveW;\nvarying vec3 vEaveWN;',
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
               // Physically grounded upward warm limestone-plaza bounce light revealing ornate dougong, Caihua & walnut rafters beneath both eaves!
               vec3 ebN = normalize(vEaveWN);
               float underFace = smoothstep(-0.35, 0.85, -ebN.y);
               float frontFace = smoothstep(-0.20, 0.85, ebN.z);
               float tierLift = 0.80 + 0.20 * smoothstep(2.0, 12.0, vEaveW.y);
               totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.80, 0.62) * ((0.18 + 0.56 * underFace + 0.28 * frontFace) * tierLift * uEaveBounceGain);`,
            );
        };
        mat.customProgramCacheKey = () => 'wudang_hall_eave_bounce_unified_v2';
      };
      const patchSunlitCinnabarMat = (
        mat: THREE.MeshStandardMaterial,
        _cacheKey: string,
        isLattice = false,
      ): void => {
        void _cacheKey;
        if (patchedSunMats.has(mat)) return;
        patchedSunMats.add(mat);
        const uHallBaseY = { value: hallBaseY };
        const uIsLattice = { value: isLattice ? 1.0 : 0.0 };
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uHallBaseY = uHallBaseY;
          shader.uniforms.uIsLattice = uIsLattice;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vCinW;\nvarying vec3 vCinWN;',
            )
            .replace(
              '#include <beginnormal_vertex>',
              `#include <beginnormal_vertex>
               vCinWN = normalize(mat3(modelMatrix) * objectNormal);`,
            )
            .replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>
               vCinW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nuniform float uHallBaseY;\nuniform float uIsLattice;\nvarying vec3 vCinW;\nvarying vec3 vCinWN;',
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
               // Deep Ming overhanging-eave architectural shadow gradient (ground floor under lower eave + 2nd-story clerestory under upper eave!)
               float hy = vCinW.y - uHallBaseY;
               float isUpperStory = smoothstep(5.95, 6.45, hy);
               // Ground floor: rich 0.44 shadow under lower overhanging eave transitioning smoothly into morning sunlight near column bases
               float gEaveShadow = 1.0 - smoothstep(1.60, 5.35, hy) * 0.56;
               float gBaseAo = 0.78 + 0.22 * smoothstep(0.0, 0.55, hy);
               // Upper clerestory: deep shadowed recess (0.34..0.52) beneath the massive upper Xieshan roof so 紫霄殿 plaque leaps out!
               float uEaveShadow = 0.52 - smoothstep(7.15, 9.45, hy) * 0.20;
               float eaveOcclusion = mix(gEaveShadow * gBaseAo, uEaveShadow, isUpperStory);
               // Subtle bay-column & central-doorway horizontal depth framing
               float doorFlankAo = 0.86 + 0.14 * smoothstep(1.15, 2.35, abs(vCinW.x));
               if (uIsLattice > 0.5) {
                 float latLum = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11));
                 float latRelief = mix(0.44, 1.12, smoothstep(0.06, 0.36, latLum));
                 diffuseColor.rgb *= vec3(0.92, 0.86, 0.84) * eaveOcclusion * doorFlankAo * latRelief;
               } else {
                 diffuseColor.rgb *= vec3(0.93, 0.88, 0.86) * eaveOcclusion * doorFlankAo;
               }`,
            )
            .replace(
              '#include <lights_fragment_end>',
              `#include <lights_fragment_end>
               // Crisp sunlit Ming cinnabar highlight vs deep overhanging eave shadow contrast!
               reflectedLight.indirectDiffuse *= 0.62;
               reflectedLight.directDiffuse *= 1.34;`,
            );
        };
        mat.customProgramCacheKey = () => 'wudang_hall_cinnabar_unified_v2';
      };

      model.traverse((obj) => {
        const ownOrParent = obj.name || obj.parent?.name || '';
        if (ownOrParent.startsWith('Hall_')) validHall = true;
        if (!isRenderableMesh(obj)) return;

        const isMajor =
          ownOrParent === 'Hall_Walls_Columns' ||
          ownOrParent === 'Hall_Roof_Lower' ||
          ownOrParent === 'Hall_Roof_Upper';
        obj.castShadow = isMajor;
        obj.receiveShadow = true;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (
            mn.includes('InteriorFloor') ||
            mn.includes('DarkCedar') ||
            mn.includes('EaveRafters') ||
            mn.includes('RedWall') ||
            mn.includes('GraniteSill') ||
            mn.includes('HanbaiyuBase') ||
            mn.includes('Basalt')
          ) {
            m.envMapIntensity = mn.includes('RedWall') ? 0.24 : 0.18;
            if (mn.includes('RedWall')) {
              if (m.normalScale) m.normalScale.set(1.5, 1.5);
              patchSunlitCinnabarMat(m, 'wudang_hall_redwall_sun_v2', false);
            }
            if (mn.includes('DarkCedar')) {
              m.side = THREE.DoubleSide;
              m.color.setHex(0x1e130c);
              m.roughness = 0.91;
              m.envMapIntensity = 0.15;
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              patchEaveBounceMat(m, 'wudang_hall_eave_cedar_v2', 0.28);
            }
            if (mn.includes('EaveRafters')) {
              m.side = THREE.DoubleSide;
              // Rich shadowed walnut rafters cleanly legible beneath both eaves (matching act2_target_b!)
              m.color.setHex(0x3f2819);
              m.roughness = 0.86;
              m.envMapIntensity = 0.18;
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              patchEaveBounceMat(m, 'wudang_hall_eave_rafters_v2', 0.48);
            }
            if (mn.includes('HanbaiyuBase') || mn.includes('GraniteSill')) {
              // Textured weathered grey Wudang bluestone column bases (NO smooth white cylinders!)
              m.color.setHex(0x9a9e9a);
              m.roughness = 0.92;
            }
          } else if (mn.includes('LatticeLit')) {
            // Keep flanking bays authentic carved cinnabar lattice (ZERO fake orange spotlight ovals!)
            m.envMapIntensity = 0.24;
            m.emissive = new THREE.Color(0x000000);
            m.emissiveIntensity = 0.0;
            if (m.normalScale) m.normalScale.set(1.7, 1.7);
            patchSunlitCinnabarMat(m, 'wudang_hall_lattice_lit_sun_v2', true);
          } else if (
            mn.includes('Lattice') ||
            mn.includes('Dougong') ||
            mn.includes('HexiCaihua')
          ) {
            m.envMapIntensity = mn.includes('Lattice') ? 0.24 : 0.3;
            if (mn.includes('Lattice')) {
              if (m.normalScale) m.normalScale.set(1.7, 1.7);
              patchSunlitCinnabarMat(m, 'wudang_hall_lattice_sun_v2', true);
            } else if (mn.includes('DougongPolychrome')) {
              // Stately deep shadowed Ming royal blue-teal dougong brackets (ZERO neon pastel cyan!)
              m.color.setHex(0x1b4b56);
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.74;
              patchEaveBounceMat(m, 'wudang_hall_eave_dougong_jade_v2', 0.46);
            } else if (mn.includes('DougongCrimson')) {
              m.color.setHex(0x4e1b13);
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.76;
              patchEaveBounceMat(m, 'wudang_hall_eave_dougong_red_v2', 0.44);
            } else if (mn.includes('HexiCaihua')) {
              m.color.setHex(0xc8c4bc);
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.74;
              patchEaveBounceMat(m, 'wudang_hall_eave_caihua_v3', 0.34);
            }
          } else if (mn.includes('CinnabarPillar')) {
            m.color.setHex(0x682016);
            m.envMapIntensity = 0.28;
            m.roughness = 0.58;
            patchSunlitCinnabarMat(m, 'wudang_hall_pillar_sun_v2', false);
          } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
            const isRidge = mn.includes('RidgeGoldGlaze');
            m.side = THREE.DoubleSide;
            m.shadowSide = THREE.FrontSide;
            // Thick hand-fired Ming peacock-turquoise ceramic glaze (rich satin-porcelain luster, ZERO 1px white noise sparkles!)
            m.roughness = isRidge ? 0.34 : 0.3;
            m.metalness = isRidge ? 0.06 : 0.05;
            m.envMapIntensity = isRidge ? 0.92 : 1.02;
            if (m.normalScale) m.normalScale.set(0.38, 0.38);
            if (!patchedGlazeMats.has(m)) {
              patchedGlazeMats.add(m);
              const uSheenGain = { value: isRidge ? 0.18 : 0.28 };
              m.onBeforeCompile = (shader) => {
                shader.uniforms.uGlazeSheenGain = uSheenGain;
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vHallTileW;\nvarying vec3 vHallTileN;',
                  )
                  .replace(
                    '#include <beginnormal_vertex>',
                    `#include <beginnormal_vertex>
                     vHallTileN = normalize(mat3(modelMatrix) * objectNormal);`,
                  )
                  .replace(
                    '#include <worldpos_vertex>',
                    `#include <worldpos_vertex>
                     vHallTileW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nuniform float uGlazeSheenGain;\nvarying vec3 vHallTileW;\nvarying vec3 vHallTileN;',
                  )
                  .replace(
                    '#include <emissivemap_fragment>',
                    `#include <emissivemap_fragment>
                     vec3 htV = normalize(cameraPosition - vHallTileW);
                     vec3 htN = normalize(vHallTileN);
                     vec3 htL = normalize(vec3(-0.56, 0.72, 0.42));
                     vec3 htH = normalize(htV + htL);
                     float htNdv = clamp(abs(dot(htN, htV)), 0.0, 1.0);
                     float htOm = max(1.0 - htNdv, 0.0001);
                     float htFres = clamp(htOm * htOm * htOm, 0.0, 0.65);
                     float htSkyFace = smoothstep(0.12, 0.86, htN.y);
                     float htSun = clamp(dot(htN, htL), 0.0, 1.0);
                     float htSpec = clamp(pow(max(dot(htN, htH), 0.0001), 10.0), 0.0, 0.52) * htSkyFace;
                     float htCrest = smoothstep(0.20, 0.78, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 3.4);
                     // Lush smooth hand-fired Ming peacock-turquoise glaze sheen (broad ceramic roll-off, zero sparkle fireflies!)
                     diffuseColor.rgb *= mix(0.76, 1.12, htCrest);
                     vec3 glazeTint = mix(vec3(0.12, 0.45, 0.53), vec3(0.58, 0.80, 0.85), clamp(htFres * 0.58 + htSpec * 0.55 + htSun * 0.18, 0.0, 1.0));
                     totalEmissiveRadiance += glazeTint * ((0.16 + 0.64 * htFres + 0.56 * htSpec) * htSkyFace * (0.44 + 0.56 * htCrest) * uGlazeSheenGain);`,
                  );
              };
              m.customProgramCacheKey = () => 'wudang_hall_glaze_unified_v4';
            }
          } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
            m.envMapIntensity = 0.68;
            m.roughness = mn.includes('PlaquesAtlas') ? 0.38 : 0.34;
          } else if (mn.includes('LanternSilk')) {
            m.envMapIntensity = 0.08;
            m.emissive = new THREE.Color(0x9a4d12);
            m.emissiveIntensity = 0.35;
          } else {
            m.envMapIntensity = 0.25;
          }
          m.needsUpdate = true;
        }
      });

      if (!validHall) {
        disposeTree(model);
        markLoadFailed(hallLoad);
        return;
      }

      const hallGroup = new THREE.Group();
      hallGroup.name = 'ZixiaoMainHallBlender3D';
      hallGroup.position.set(0.0, hallBaseY, HALL_Z);
      // Start hidden until update() verifies camera is in Act 2 approach (camZ < -36), preventing stray roof pop behind Act 1's gatehouse!
      hallGroup.visible = false;
      hallGroup.add(model);

      const haloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uBoost;
          varying vec2 vUv;
          void main() {
            float r = length((vUv - 0.5) * 2.0);
            if (r > 1.0) discard;
            float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
            float softEdge = 1.0 - smoothstep(0.20, 1.0, r);
            float a = exp(-r * r * 4.2) * softEdge * (0.24 + uBoost * 0.20) * flick;
            gl_FragColor = vec4(1.0, 0.68, 0.26, a);
          }
        `,
      }) as NonNullable<ZixiaoBlenderAssetsState['haloMat']>;

      // Keep lantern halos strictly recessed deep inside the sanctuary (ZERO peach circles bleeding onto front red doors!)
      const haloGeo = new THREE.PlaneGeometry(1.15, 1.15);
      const haloMeshes: THREE.Mesh[] = [];
      const haloCoords: readonly (readonly [number, number, number])[] = [
        [-1.68, 3.08, -6.25],
        [1.68, 3.08, -6.25],
      ];
      for (const [lx, ly, lz] of haloCoords) {
        const h = new THREE.Mesh(haloGeo, haloMat);
        h.position.set(lx, ly, lz);
        h.renderOrder = 2;
        hallGroup.add(h);
        haloMeshes.push(h);
      }

      // Solemn Deep Shadowed Mahogany Daoist Sanctuary Interior Backdrop visible across BOTH Shot A (p=0.405)
      // AND Shot B (p=0.455) so ZERO hollow white sky bleeds through the open doorway (dissolves cleanly at camZ < -83.5 for walkthrough!).
      doorGlowMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            if (uOpacity < 0.01) discard;
            vec2 uv = vUv;
            // Solemn coffered dark-mahogany Daoist sanctuary interior — wide full-chamber seal (ZERO sky leak past right jamb & ZERO dark floor blotch!)
            // Map uv.x across the central sanctuary bay [0.28..0.72] while outer margins stay deep sealed shadowed wood paneling
            float bayU = clamp((uv.x - 0.28) / 0.44, 0.0, 1.0);
            float archGlow = exp(-dot((vec2(bayU, uv.y) - vec2(0.5, 0.30)) * vec2(2.4, 2.2), (vec2(bayU, uv.y) - vec2(0.5, 0.30)) * vec2(2.4, 2.2)) * 2.5);
            float ceilingShadow = 1.0 - smoothstep(0.46, 0.86, uv.y) * 0.92;
            float sideShadow = smoothstep(0.04, 0.24, bayU) * smoothstep(0.04, 0.24, 1.0 - bayU);
            vec3 alcove = mix(vec3(0.010, 0.005, 0.003), vec3(0.056, 0.028, 0.009), archGlow * ceilingShadow * (0.35 + 0.65 * sideShadow));

            // Coffered timber interior columns, upper transom beams & dark wood ceiling panels
            float colL = smoothstep(0.14, 0.16, bayU) * (1.0 - smoothstep(0.20, 0.22, bayU));
            float colR = smoothstep(0.78, 0.80, bayU) * (1.0 - smoothstep(0.84, 0.86, bayU));
            float transomBar = smoothstep(0.72, 0.75, uv.y) * (1.0 - smoothstep(0.79, 0.82, uv.y));
            alcove = mix(alcove, vec3(0.026, 0.011, 0.005), clamp(colL + colR, 0.0, 1.0) * 0.65);
            alcove *= (1.0 - transomBar * 0.68);

            // Softly backlit gilded Zhenwu Daoist altar alcove + warm lacquered offering table (natural continuous floor, ZERO black smudge!)
            float tableTop = smoothstep(0.19, 0.21, uv.y) * (1.0 - smoothstep(0.23, 0.25, uv.y)) * smoothstep(0.16, 0.22, bayU) * (1.0 - smoothstep(0.78, 0.84, bayU));
            vec2 shrineD = (vec2(bayU, uv.y) - vec2(0.5, 0.38)) * vec2(3.4, 2.8);
            float shrineAura = exp(-dot(shrineD, shrineD));
            float torsoX = (bayU - 0.5) / 0.11;
            float torsoSil = exp(-(torsoX * torsoX)) * smoothstep(0.24, 0.30, uv.y) * (1.0 - smoothstep(0.41, 0.47, uv.y));
            float headX = (bayU - 0.5) / 0.044;
            float headSil = exp(-(headX * headX)) * smoothstep(0.43, 0.46, uv.y) * (1.0 - smoothstep(0.51, 0.54, uv.y));
            float statueSil = clamp(torsoSil + headSil, 0.0, 1.0);
            float floorWarm = (1.0 - smoothstep(0.0, 0.20, uv.y)) * sideShadow;
            alcove += vec3(0.092, 0.052, 0.017) * shrineAura * 0.54;
            alcove = mix(alcove, vec3(0.052, 0.022, 0.009), tableTop * 0.65);
            alcove += vec3(0.022, 0.012, 0.006) * floorWarm;
            alcove = mix(alcove, vec3(0.024, 0.012, 0.005), statueSil * 0.74);

            // 4 Ultra-Crisp Tiny Distant Perpetual Sanctuary Candle Sparks
            vec3 candles = vec3(0.0);
            float flick1 = 0.92 + 0.08 * sin(uTime * 3.4 + 0.4);
            float flick2 = 0.92 + 0.08 * cos(uTime * 2.9 + 1.8);
            vec2 cPos0 = vec2(0.29, 0.26);
            vec2 cPos1 = vec2(0.38, 0.25);
            vec2 cPos2 = vec2(0.62, 0.25);
            vec2 cPos3 = vec2(0.71, 0.26);
            vec2 bUv = vec2(bayU, uv.y);
            float g0 = exp(-dot((bUv - cPos0) * vec2(110.0, 78.0), (bUv - cPos0) * vec2(110.0, 78.0)));
            float g1 = exp(-dot((bUv - cPos1) * vec2(116.0, 82.0), (bUv - cPos1) * vec2(116.0, 82.0)));
            float g2 = exp(-dot((bUv - cPos2) * vec2(116.0, 82.0), (bUv - cPos2) * vec2(116.0, 82.0)));
            float g3 = exp(-dot((bUv - cPos3) * vec2(110.0, 78.0), (bUv - cPos3) * vec2(110.0, 78.0)));
            float flames = (g0 + g3) * flick1 + (g1 + g2) * flick2;
            candles += vec3(1.0, 0.74, 0.30) * flames * 0.36;

            vec3 col = alcove + candles;
            gl_FragColor = vec4(col, uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as NonNullable<typeof doorGlowMat>;
      // Full-chamber width (6.8m) placed cleanly behind front doors at z=-4.85 so ZERO bright sky or off-axis white sliver can ever leak past doorway jambs!
      doorGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.15), doorGlowMat);
      doorGlowMesh.position.set(0.0, 2.52, -4.85);
      doorGlowMesh.renderOrder = 1;
      hallGroup.add(doorGlowMesh);

      hallGroup.visible = false;
      root.add(hallGroup);
      freezeStaticSubtree(hallGroup);
      state.hallGroup = hallGroup;
      state.haloMat = haloMat;
      state.haloMeshes = haloMeshes;
      state.hasHall = true;

      if (hallMesh) hallMesh.visible = false;
      if (vestibule) vestibule.dispose();
      for (const s of fallbackSills) {
        if (s) s.visible = false;
      }
      markLoadDone(hallLoad);
      notifySanctuaryWarmup(hallGroup);
    });
  }

  function startCenserLoad(): void {
    censerLoad.pending = true;

    /* ------------------------------------------------------------------------
       2. P0 HERO: SCULPTED MING BRONZE CENSER (/models/zixiao_censer.glb)
       ------------------------------------------------------------------------ */
    loadHero('/models/zixiao_censer.glb', censerLoad, (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      if (!gltf?.scene) {
        markLoadFailed(censerLoad);
        return;
      }
      const model = gltf.scene;
      let validCenser = false;
      model.traverse((obj) => {
        const ownOrParent = obj.name || obj.parent?.name || '';
        if (ownOrParent.startsWith('Censer_')) validCenser = true;
        if (!isRenderableMesh(obj)) return;
        obj.castShadow = ownOrParent !== 'Censer_Pagoda_Roof';
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('Stone') || mn.includes('Basalt')) {
            // Warm weathered grey Wudang bluestone octagonal Sumeru plinth unified seamlessly with steps & balustrades!
            m.color.setHex(mn.includes('Trim') ? 0xb8b5ab : 0xcbc8be);
            m.envMapIntensity = 0.14;
            m.roughness = 0.91;
            m.metalness = 0.0;
            if (m.normalScale) m.normalScale.set(1.65, 1.65);
          } else if (mn.includes('Ember')) {
            m.envMapIntensity = 0.08;
            state.censerEmberMat = m;
          } else if (mn.includes('Bronze') || mn.includes('Gold') || mn.includes('Body')) {
            // Centuries-old matte oxidized antique dark charcoal-verdigris Ming temple bronze (ZERO shiny chocolate-brown!)
            m.envMapIntensity = 0.54;
            if (m.map) {
              m.color.setHex(0x6e6a5b);
              m.roughness = 0.72;
              m.metalness = 0.56;
            } else if (mn.includes('Gold')) {
              m.color.setHex(0x887850);
              m.roughness = 0.56;
              m.metalness = 0.68;
            } else {
              m.color.setHex(0x3a372f);
              m.roughness = 0.68;
              m.metalness = 0.6;
              m.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vBrzW;\nvarying vec3 vBrzWN;',
                  )
                  .replace(
                    '#include <beginnormal_vertex>',
                    `#include <beginnormal_vertex>
                     vBrzWN = normalize(mat3(modelMatrix) * objectNormal);`,
                  )
                  .replace(
                    '#include <worldpos_vertex>',
                    `#include <worldpos_vertex>
                     vBrzW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vBrzW;\nvarying vec3 vBrzWN;',
                  )
                  .replace(
                    '#include <emissivemap_fragment>',
                    `#include <emissivemap_fragment>
                     vec3 bzV = normalize(cameraPosition - vBrzW);
                     vec3 bzN = normalize(vBrzWN);
                     float bzOm = max(1.0 - clamp(abs(dot(bzN, bzV)), 0.0, 1.0), 0.0001);
                     float bzFres = bzOm * bzOm;
                     float bzTop = smoothstep(-0.15, 0.85, bzN.y * 0.72 - bzN.x * 0.42);
                     totalEmissiveRadiance += vec3(0.40, 0.36, 0.26) * (bzFres * (0.24 + 0.50 * bzTop) * 0.28);`,
                  );
              };
              m.customProgramCacheKey = () => 'wudang_censer_bronze_rim_v2';
            }
          }
          m.needsUpdate = true;
        }
      });
      if (!validCenser || !censer || !censer.group) {
        disposeTree(model);
        if (validCenser) markLoadDone(censerLoad);
        else markLoadFailed(censerLoad);
        return;
      }

      censer.disposeFallback();
      for (const ch of censer.group.children) {
        const mesh = isRenderableMesh(ch) ? ch : null;
        const isWisp = mesh !== null && mesh.material === censer.incenseMat;
        const isHit = ch === censer.hitMesh;
        const isPedestal = ch.name === 'Censer_Island_Pedestal';
        if (!isWisp && !isHit && !isPedestal) ch.visible = false;
        if (isWisp) {
          // Align incense origin directly inside bronze cauldron mouth (y = 2.00m) beneath the hexagonal pagoda canopy!
          ch.position.y = 3.28;
        }
      }
      if (censer.hitMesh) {
        censer.hitMesh.scale.set(1.12, 1.24, 1.12);
        censer.hitMesh.position.y = 1.64;
      }

      model.name = 'ZixiaoCenserBlender3D';
      model.scale.setScalar(0.95);
      // Ground octagonal carved stone Sumeru plinth 100% flush onto stone deck (ZERO floating shadow lip!)
      model.position.set(0.0, 0.02, 0.0);
      censer.group.add(model);
      freezeStaticSubtree(model);
      state.censerModel = model;
      state.hasCenser = true;
      markLoadDone(censerLoad);
      notifySanctuaryWarmup(model);
    });
  }

  function startPineLoad(): void {
    pineLoad.pending = true;

    /* ------------------------------------------------------------------------
       2B. 3D GNARLED WUDANG FRAMING PINE BOUGHS (/models/nanyan_cliff_pine.glb)
           Loaded independently of zixiao_censer.glb via shared GLB cache so framing pines never block on censer load
           and Act 2 & Act 3 cleanly share GPU buffers!
       ------------------------------------------------------------------------ */
    loadCachedHero('/models/nanyan_cliff_pine.glb', pineLoad, (pineGltf) => {
      if (isDisposed) return;
      if (!pineGltf?.scene) {
        markLoadFailed(pineLoad);
        return;
      }
      const src = pineGltf.scene.clone(true);
      const clonedMats = new Map<THREE.Material, THREE.Material>();
      src.traverse((obj) => {
        if (!isRenderableMesh(obj)) return;
        // Disable shadow-casting on outer framing pines so trunks never throw giant stick silhouettes across the sunlit hall doors!
        obj.castShadow = false;
        obj.receiveShadow = true;
        const origList = Array.isArray(obj.material) ? obj.material : [obj.material];
        const nextList = origList.map((orig) => {
          if (!orig) return orig;
          const existing = clonedMats.get(orig);
          if (existing) return existing;
          const m = orig.clone();
          clonedMats.set(orig, m);
          if (isStandardMaterial(m)) {
            const mn = m.name || '';
            if (mn.includes('Needles')) {
              m.side = THREE.DoubleSide;
              // Crisp feathery needle silhouette perforations + warm golden morning sunlight on upper pine crowns (ZERO heavy dark clumps!)
              m.alphaTest = 0.48;
              m.transparent = false;
              m.depthWrite = true;
              m.envMapIntensity = 0.34;
              m.roughness = 0.8;
              m.metalness = 0.0;
              m.vertexColors = true;
              if (m.map) {
                m.map.wrapS = THREE.ClampToEdgeWrapping;
                m.map.wrapT = THREE.ClampToEdgeWrapping;
                m.map.anisotropy = 4;
              }
              m.onBeforeCompile = (shader) => {
                shader.uniforms.uPineTime = framingPineTime;
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nuniform float uPineTime;\nvarying vec3 vFPineWN;\nvarying vec2 vFPineUv;',
                  )
                  .replace(
                    '#include <beginnormal_vertex>',
                    `#include <beginnormal_vertex>
                     vFPineWN = normalize(mat3(modelMatrix) * objectNormal);`,
                  )
                  .replace(
                    '#include <begin_vertex>',
                    `#include <begin_vertex>
                     vFPineUv = uv;
                     // glTF 2.0 flips V: uv.y = 1.0 is anchored at branch root, uv.y = 0.0 is free frond tip!
                     float swW = clamp(1.0 - uv.y, 0.0, 1.0);
                     swW *= swW;
                     vec3 wPosPhase = (modelMatrix * vec4(transformed, 1.0)).xyz;
                     float ph = wPosPhase.x * 0.85 + wPosPhase.z * 0.70 + wPosPhase.y * 1.10;
                     // Normalize sway by modelMatrix scale so KHR_mesh_quantization & instance scale keep ~2cm wind amplitude!
                     float invScale = 1.0 / max(length(modelMatrix[0].xyz), 1.0);
                     transformed.x += sin(uPineTime * 1.35 + ph) * 0.022 * swW * invScale;
                     transformed.y += cos(uPineTime * 1.05 + ph * 1.2) * 0.012 * swW * invScale;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vFPineWN;\nvarying vec2 vFPineUv;',
                  )
                  .replace(
                    '#include <color_fragment>',
                    `#include <color_fragment>
                     vec3 fpN = normalize(vFPineWN) * (gl_FrontFacing ? 1.0 : -1.0);
                     float tipWeight = 1.0 - vFPineUv.y;
                     float sunCrown = smoothstep(-0.15, 0.78, fpN.y * 0.68 - fpN.x * 0.48 + (tipWeight - 0.35) * 0.55);
                     vec3 deepPine = diffuseColor.rgb * vec3(0.76, 0.86, 0.74);
                     vec3 sunlitPine = diffuseColor.rgb * vec3(1.26, 1.38, 0.86) + vec3(0.036, 0.052, 0.014);
                     diffuseColor.rgb = mix(deepPine, sunlitPine, sunCrown);`,
                  );
              };
              m.customProgramCacheKey = () => 'wudang_zixiao_framing_pine_v3';
              m.needsUpdate = true;
            } else {
              // Preserve authentic 512px dragon-scale pine bark albedo + normal map without artificial sine zebra banding
              m.envMapIntensity = 0.2;
              m.roughness = 0.94;
              m.metalness = 0.0;
              m.vertexColors = true;
              if (m.normalScale) m.normalScale.set(1.3, 1.3);
              m.needsUpdate = true;
            }
          }
          return m;
        });
        obj.material = Array.isArray(obj.material) ? nextList : (nextList[0] ?? obj.material);
      });

      const pg = new THREE.Group();
      pg.name = 'ZixiaoFramingPines3D';
      pg.visible = false;

      // Grounded sculpted rocky cliff-shoulder outcrop pedestals seating every outer pine root solidly into the mountainside
      const outcropGeo = new THREE.DodecahedronGeometry(1.0, 1);
      const outcropPos = outcropGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < outcropPos.count; vi++) {
        const ox = outcropPos.getX(vi);
        const oy = outcropPos.getY(vi);
        const oz = outcropPos.getZ(vi);
        const crag = 0.86 + 0.22 * Math.sin(ox * 5.2 + oy * 3.7 + oz * 4.1);
        outcropPos.setXYZ(vi, ox * crag, oy * (oy > 0 ? 0.92 : 1.08), oz * crag);
      }
      outcropGeo.computeVertexNormals();
      const outcropMat = new THREE.MeshStandardMaterial({
        color: 0x3b4844,
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.16,
        flatShading: true,
      });

      // Grounded complete sculpted Blender 3D Wudang pines (/models/nanyan_cliff_pine.glb with real UV-mapped gnarled trunks & branches
      // seated firmly into cliff-shoulder rock outcrops behind the outer courtyard walls & side halls — ZERO hovering roots, ZERO trunkless clouds!)
      const pinePlacements: readonly {
        readonly pos: readonly [number, number, number];
        readonly rot: readonly [number, number, number];
        readonly scale: readonly [number, number, number];
        readonly rockPos: readonly [number, number, number];
        readonly rockScale: readonly [number, number, number];
      }[] = [
        // LEFT FLANK: sculpted 3D ancient Wudang pines rooted solidly into left cliff-shoulder rock outcrops behind side hall!
        {
          pos: [-20.2, TERRACE2_Y + 3.0, -91.8],
          rot: [-0.03, Math.PI + 0.16, -0.04],
          scale: [1.85, 2.05, 1.8],
          rockPos: [-19.2, TERRACE2_Y - 0.9, -92.0],
          rockScale: [2.15, 3.5, 2.6],
        },
        {
          pos: [-19.8, TERRACE2_Y + 2.2, -97.6],
          rot: [0.03, Math.PI - 0.18, 0.04],
          scale: [1.68, 1.82, 1.65],
          rockPos: [-19.0, TERRACE2_Y - 1.2, -97.8],
          rockScale: [2.1, 3.2, 2.8],
        },
        // RIGHT FLANK: matching sculpted 3D ancient Wudang pines rooted solidly into right cliff-shoulder rock outcrops!
        {
          pos: [20.3, TERRACE2_Y + 3.0, -92.2],
          rot: [-0.03, -0.16, 0.04],
          scale: [1.85, 2.05, 1.8],
          rockPos: [19.3, TERRACE2_Y - 0.9, -92.2],
          rockScale: [2.15, 3.5, 2.6],
        },
        {
          pos: [19.9, TERRACE2_Y + 2.2, -98.2],
          rot: [0.03, 0.2, -0.04],
          scale: [1.68, 1.82, 1.65],
          rockPos: [19.1, TERRACE2_Y - 1.2, -98.2],
          rockScale: [2.1, 3.2, 2.8],
        },
        // Rear-right forested mountain slope pines: full gnarled bark trunks grounded cleanly onto rocky slope crags behind side-hall ridge!
        {
          pos: [18.8, TERRACE2_Y + 2.4, -105.8],
          rot: [0.02, -0.28, 0.03],
          scale: [1.72, 1.88, 1.72],
          rockPos: [17.9, TERRACE2_Y - 1.0, -106.0],
          rockScale: [2.2, 3.3, 2.8],
        },
        {
          pos: [21.2, TERRACE2_Y + 3.2, -109.2],
          rot: [-0.02, 0.18, -0.03],
          scale: [1.88, 2.02, 1.85],
          rockPos: [20.2, TERRACE2_Y - 0.4, -109.4],
          rockScale: [2.4, 3.6, 2.9],
        },
      ];
      pinePlacements.forEach((pp, idx) => {
        const inst = src.clone(true);
        inst.position.set(pp.pos[0], pp.pos[1], pp.pos[2]);
        inst.rotation.set(pp.rot[0], pp.rot[1], pp.rot[2]);
        inst.scale.set(pp.scale[0], pp.scale[1], pp.scale[2]);
        pg.add(inst);

        const crag = new THREE.Mesh(outcropGeo, outcropMat);
        crag.name = `ZixiaoFramingPineOutcrop_${idx}`;
        crag.position.set(pp.rockPos[0], pp.rockPos[1], pp.rockPos[2]);
        crag.rotation.set(0.08 * (idx % 3), idx * 1.15, -0.06 * ((idx + 1) % 3));
        crag.scale.set(pp.rockScale[0], pp.rockScale[1], pp.rockScale[2]);
        crag.receiveShadow = true;
        pg.add(crag);
      });
      pg.visible = false;
      root.add(pg);
      freezeStaticSubtree(pg);
      framingPineGroup = pg;
      markLoadDone(pineLoad);
      notifySanctuaryWarmup(pg);
    });
  }

  function ensureCliffIslandLoaded(): void {
    if (!canStartLoad(cliffLoad)) return;
    cliffLoad.pending = true;

    const patchOpaqueCliffReveal = (shader: THREE.WebGLProgramParametersWithUniforms): void => {
      shader.uniforms.uCliffReveal = cliffUniforms.uReveal;
      shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uCliffReveal;\nuniform vec3 uCliffFog;',
        )
        .replace(
          '#include <tonemapping_fragment>',
          `if (uCliffReveal < 0.995) {
             float _cIgn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
             if (uCliffReveal <= 0.001 || _cIgn >= uCliffReveal) discard;
             gl_FragColor.rgb = mix(uCliffFog, gl_FragColor.rgb, smoothstep(0.0, 0.92, uCliffReveal));
           }
           #include <tonemapping_fragment>`,
        );
    };

    /* ------------------------------------------------------------------------
       3. HIGH-CRAFT SCULPTED IMMORTAL SONG-SHANSHUI FLOATING CLIFF MASSIF (/models/zixiao_cliff_island.glb)
          Soaring asymmetric guardian peaks + deep helical mountain keel + 3 cascading jade waterfalls
          + 3D silk cloud-ribbons + levitating satellite monoliths & Ming stone lanterns + ancient cliff pines!
       ------------------------------------------------------------------------ */
    loadHero('/models/zixiao_cliff_island.glb', cliffLoad, (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      if (!gltf?.scene) {
        markLoadFailed(cliffLoad);
        return;
      }
      const model = gltf.scene;
      let validIsland = false;
      const floatGroupSpecs = new Map<
        string,
        { readonly amp: number; readonly spd: number; readonly phase: number }
      >([
        ['Zixiao_Floating_Islet_L', { amp: 0.14, spd: 0.56, phase: 0.0 }],
        ['Zixiao_Floating_Islet_R', { amp: 0.12, spd: 0.48, phase: 2.15 }],
        ['Zixiao_Floating_Shards', { amp: 0.18, spd: 0.68, phase: 4.1 }],
      ]);
      const floatGroups: CliffFloatGroupEntry[] = [];
      const lanternGlowMats: THREE.MeshStandardMaterial[] = [];

      model.traverse((obj) => {
        const sp = floatGroupSpecs.get(obj.name);
        if (sp) {
          floatGroups.push({
            obj,
            baseY: obj.position.y,
            amp: sp.amp,
            spd: sp.spd,
            phase: sp.phase,
          });
        }
        if (!isRenderableMesh(obj)) return;
        if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
        // Hide outer stray floating rock shard that produced a hard diagonal polygon edge in Act 1's far-left bay
        if (obj.name === 'Zixiao_Floating_Shards_Rock') {
          obj.visible = false;
          return;
        }
        obj.castShadow = false;
        obj.receiveShadow =
          !obj.name.includes('Waterfall') &&
          !obj.name.includes('CloudRibbon') &&
          !obj.name.includes('GoldenLeaves');

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('CliffPine_Needles')) {
            m.side = THREE.DoubleSide;
            m.alphaTest = 0.36;
            m.transparent = false;
            m.depthWrite = true;
            m.color.setHex(0x4a643d);
            m.envMapIntensity = 0.24;
            m.roughness = 0.92;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
            // Gentle high-altitude Wudang mountain breeze sway on pine needle tips (glTF V-flip: uv.y = 1.0 stays anchored at twig, uv.y = 0.0 is free tip!)
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uPineTime = cliffUniforms.uTime;
              shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   float swayW = clamp(1.0 - uv.y, 0.0, 1.0);
                   swayW *= swayW;
                   vec3 wPosPhase = (modelMatrix * vec4(transformed, 1.0)).xyz;
                   float ph = wPosPhase.x * 0.9 + wPosPhase.z * 0.7 + wPosPhase.y * 1.1;
                   float invScale = 1.0 / max(length(modelMatrix[0].xyz), 1.0);
                   transformed.x += sin(uPineTime * 1.45 + ph) * 0.026 * swayW * invScale;
                   transformed.y += cos(uPineTime * 1.15 + ph * 1.3) * 0.015 * swayW * invScale;`,
                );
              patchOpaqueCliffReveal(shader);
            };
            m.customProgramCacheKey = () => 'wudang_cliff_pine_needles_v8';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffPine')) {
            m.envMapIntensity = 0.24;
            m.roughness = 0.9;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.normalScale) m.normalScale.set(1.3, 1.3);
            m.onBeforeCompile = (shader) => {
              patchOpaqueCliffReveal(shader);
            };
            m.customProgramCacheKey = () => 'wudang_cliff_pine_bark_v2';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_Waterfall')) {
            obj.renderOrder = 2;
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.18;
            m.metalness = 0.0;
            m.envMapIntensity = 0.55;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.RepeatWrapping;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uWfTime = cliffUniforms.uTime;
              shader.uniforms.uWfFog = cliffUniforms.uFogColor;
              shader.uniforms.uWfReveal = cliffUniforms.uReveal;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  '#include <common>\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;',
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vWfUv = uv;
                   vWfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uWfTime;\nuniform vec3 uWfFog;\nuniform float uWfReveal;\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;',
                )
                .replace(
                  '#include <map_fragment>',
                  `#ifdef USE_MAP
                     // glTF V-flip puts waterfall top at vWfUv.y = +1.0 and plunge bottom at -0.782 -> add +uWfTime so foam cascades DOWNWARD!
                     vec2 wfUv1 = vec2(vWfUv.x, vWfUv.y + uWfTime * 0.54);
                     vec2 wfUv2 = vec2(clamp(vWfUv.x + sin(vWfUv.y * 7.5 + uWfTime * 2.5) * 0.024, 0.02, 0.98), vWfUv.y * 1.62 + uWfTime * 0.86);
                     vec4 s1 = texture2D(map, wfUv1);
                     vec4 s2 = texture2D(map, wfUv2);
                     float foam = clamp(s1.a * 0.62 + s2.a * 0.54, 0.0, 1.0);
                     float glint = pow(clamp(s1.r * s2.r, 0.0, 1.0), 3.0) * 0.24;
                     vec3 wfCol = mix(s1.rgb, vec3(0.96, 0.99, 1.0), smoothstep(0.42, 0.90, foam) * 0.58) + vec3(glint);
                     // Soft mist dissolution at bottom plunge into valley clouds + top cliff-lip feather near vWfUv.y = 1.0
                     float wfZ = vWfWorld.y - 3.60;
                     float plungeFade = smoothstep(-10.6, -4.8, wfZ);
                     float topFeather = 1.0 - smoothstep(0.84, 1.0, vWfUv.y);
                     diffuseColor.rgb = mix(uWfFog * 0.96, wfCol, 0.24 + 0.56 * plungeFade);
                     diffuseColor.a *= foam * topFeather * (0.20 + 0.62 * plungeFade) * 0.46 * uWfReveal;
                   #endif`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_waterfall_v7';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_CloudRibbon')) {
            obj.renderOrder = 2;
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.96;
            m.metalness = 0.0;
            m.envMapIntensity = 0.14;
            if (m.map) {
              m.map.wrapS = THREE.RepeatWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uCloudTime = cliffUniforms.uTime;
              shader.uniforms.uCloudFog = cliffUniforms.uFogColor;
              shader.uniforms.uCrReveal = cliffUniforms.uReveal;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uCloudTime;\nvarying vec2 vCrUv;',
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vCrUv = uv;
                   transformed.y += sin(position.x * 0.26 + uCloudTime * 0.42 + position.z * 0.18) * 0.16;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uCloudTime;\nuniform vec3 uCloudFog;\nuniform float uCrReveal;\nvarying vec2 vCrUv;',
                )
                .replace(
                  '#include <map_fragment>',
                  `#ifdef USE_MAP
                     vec2 crUv1 = vec2(vCrUv.x - uCloudTime * 0.026, vCrUv.y);
                     vec2 crUv2 = vec2(vCrUv.x * 1.45 + uCloudTime * 0.016, vCrUv.y);
                     vec4 c1 = texture2D(map, crUv1);
                     vec4 c2 = texture2D(map, crUv2);
                     float wispA = clamp(c1.a * 0.65 + c2.a * 0.35, 0.0, 1.0);
                     vec3 sunlitCrest = mix(uCloudFog * 0.96, vec3(1.00, 0.96, 0.88), (1.0 - smoothstep(0.15, 0.68, vCrUv.y)) * 0.78);
                     diffuseColor.rgb = mix(c1.rgb, sunlitCrest, 0.72);
                     diffuseColor.a *= wispA * 0.44;
                   #endif`,
                )
                .replace(
                  '#include <tonemapping_fragment>',
                  `// Gossamer view-angle Fresnel edge fade so 3D silk cloud ribbons melt seamlessly like drifting morning vapor!
                   float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
                   float edgeSoft = smoothstep(0.16, 0.64, ndv);
                   gl_FragColor.a *= edgeSoft * uCrReveal;
                   if (gl_FragColor.a < 0.008) discard;
                   #include <tonemapping_fragment>`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_cloud_ribbon_v7';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_GoldenLeaves')) {
            obj.renderOrder = 3;
            obj.frustumCulled = false;
            // Group each disconnected 4-vert leaf quad via Union-Find so GPU shader tumbles & loops every leaf cleanly!
            const g = obj.geometry;
            const posAttr = g?.attributes?.position;
            if (posAttr && !g.attributes.aLeafCenter) {
              const vc = posAttr.count;
              const par = new Int32Array(vc);
              for (let i = 0; i < vc; i++) par[i] = i;
              const find = (x: number): number => {
                let cur = x;
                while (par[cur] !== cur) {
                  const p = par[cur] ?? cur;
                  par[cur] = par[p] ?? p;
                  cur = p;
                }
                return cur;
              };
              const unite = (a: number, b: number): void => {
                const ra = find(a);
                const rb = find(b);
                if (ra !== rb) par[rb] = ra;
              };
              const idx = g.index;
              if (idx) {
                for (let i = 0; i + 2 < idx.count; i += 3) {
                  const a = idx.getX(i);
                  const b = idx.getX(i + 1);
                  const c = idx.getX(i + 2);
                  unite(a, b);
                  unite(b, c);
                }
              } else {
                for (let i = 0; i + 2 < vc; i += 3) {
                  unite(i, i + 1);
                  unite(i + 1, i + 2);
                }
              }
              const sumX = new Float32Array(vc);
              const sumY = new Float32Array(vc);
              const sumZ = new Float32Array(vc);
              const cnt = new Int32Array(vc);
              for (let i = 0; i < vc; i++) {
                const r = find(i);
                sumX[r] = (sumX[r] ?? 0) + posAttr.getX(i);
                sumY[r] = (sumY[r] ?? 0) + posAttr.getY(i);
                sumZ[r] = (sumZ[r] ?? 0) + posAttr.getZ(i);
                cnt[r] = (cnt[r] ?? 0) + 1;
              }
              const centers = new Float32Array(vc * 3);
              const seeds = new Float32Array(vc * 4);
              for (let i = 0; i < vc; i++) {
                const r = find(i);
                const inv = 1.0 / Math.max(1, cnt[r] ?? 1);
                const cx = (sumX[r] ?? 0) * inv;
                const cy = (sumY[r] ?? 0) * inv;
                const cz = (sumZ[r] ?? 0) * inv;
                centers[i * 3] = cx;
                centers[i * 3 + 1] = cy;
                centers[i * 3 + 2] = cz;
                const h1 =
                  Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + cz * 37.719) * 43758.5453) % 1.0;
                const h2 =
                  Math.abs(Math.sin(cx * 39.346 + cy * 11.135 + cz * 83.155) * 24634.6345) % 1.0;
                const h3 =
                  Math.abs(Math.sin(cx * 73.156 + cy * 52.235 + cz * 19.832) * 19283.7465) % 1.0;
                seeds[i * 4] = h1; // loop phase [0..1]
                seeds[i * 4 + 1] = 0.042 + h2 * 0.036; // gentle immortal float-down speed
                seeds[i * 4 + 2] = 1.6 + h3 * 1.8; // flutter frequency
                seeds[i * 4 + 3] = 5.8 + h2 * 3.4; // vertical loop span (meters)
              }
              g.setAttribute('aLeafCenter', new THREE.BufferAttribute(centers, 3));
              g.setAttribute('aLeafSeed', new THREE.BufferAttribute(seeds, 4));
            }
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.alphaTest = 0.05;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.38;
            m.metalness = 0.14;
            m.emissive = new THREE.Color(0xffbe3b);
            m.emissiveIntensity = 1.35;
            m.envMapIntensity = 0.65;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uLeafTime = cliffUniforms.uTime;
              shader.uniforms.uLeafReveal = cliffUniforms.uReveal;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  `#include <common>
                   uniform float uLeafTime;
                   attribute vec3 aLeafCenter;
                   attribute vec4 aLeafSeed;
                   varying float vLeafFade;
                   varying float vLeafGlint;
                   varying vec2 vLeafUv;`,
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vLeafUv = uv;
                   float lPhase = aLeafSeed.x;
                   float lSpd = aLeafSeed.y;
                   float lFreq = aLeafSeed.z;
                   float lSpan = aLeafSeed.w;
                   float dropFrac = fract(lPhase + uLeafTime * lSpd);
                   float ang1 = uLeafTime * lFreq + lPhase * 6.2831;
                   float ang2 = uLeafTime * (lFreq * 0.73) + lPhase * 12.566;
                   // Shrink & rotate delicately around leaf center so drifting golden motes read as soft sunlit dust/petals (ZERO sharp geometric yellow triangles!)
                   vec3 rel = (transformed - aLeafCenter) * 0.52;
                   float c1 = cos(ang1), s1 = sin(ang1);
                   rel.xz = mat2(c1, -s1, s1, c1) * rel.xz;
                   float c2 = cos(ang2), s2 = sin(ang2);
                   rel.yz = mat2(c2, -s2, s2, c2) * rel.yz;
                   float sideSign = aLeafCenter.x < 0.0 ? 1.0 : -1.0;
                   vec3 drift = vec3(
                     sin(ang2 * 0.55) * 0.58 + dropFrac * sideSign * 1.45,
                     (0.38 - dropFrac) * lSpan,
                     cos(ang1 * 0.48) * 0.42 + dropFrac * 0.55
                   );
                   transformed = aLeafCenter + rel + drift;
                   vLeafFade = smoothstep(0.0, 0.16, dropFrac) * (1.0 - smoothstep(0.76, 1.0, dropFrac));
                   float glS = 0.5 + 0.5 * sin(ang1 * 1.5 + ang2);
                   vLeafGlint = glS * glS * glS;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uLeafReveal;\nvarying float vLeafFade;\nvarying float vLeafGlint;\nvarying vec2 vLeafUv;',
                )
                .replace(
                  '#include <color_fragment>',
                  `#include <color_fragment>
                   // Compute quadrant-local UV inside the 2x2 golden-leaf atlas so full painted ginkgo/osmanthus silhouettes appear intact!
                   vec2 tileUv = fract(vLeafUv * 2.0);
                   float moteR = length((tileUv - 0.5) * 2.0);
                   float softDot = 1.0 - smoothstep(0.55, 1.02, moteR);
                   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.18, 0.90, 0.44), 0.55) + vec3(0.42, 0.28, 0.08) * vLeafGlint;
                   diffuseColor.a *= vLeafFade * softDot * 0.78 * uLeafReveal;`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_golden_leaves_v73';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffLantern_Glow')) {
            m.emissive = new THREE.Color(0xff9c34);
            m.emissiveIntensity = 2.6;
            m.roughness = 0.3;
            m.onBeforeCompile = (shader) => {
              patchOpaqueCliffReveal(shader);
            };
            m.customProgramCacheKey = () => 'wudang_cliff_lantern_glow_v2';
            lanternGlowMats.push(m);
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffLantern_Stone')) {
            m.roughness = 0.9;
            m.metalness = 0.0;
            m.envMapIntensity = 0.2;
            m.onBeforeCompile = (shader) => {
              patchOpaqueCliffReveal(shader);
            };
            m.customProgramCacheKey = () => 'wudang_cliff_lantern_stone_v2';
            m.needsUpdate = true;
            continue;
          }

          // Main Wudang Song-Shanshui Quartzite Cliff Rock (crisp faceted sunlit warm ochre-limestone strata, deep chiseled crevices & subtle mossy ledges — matching Target B!)
          // Render in transparent bucket -1 (after distant -3/-2 plates, before 0/+ foreground pines, waterfalls & mist) so depthWrite=true cliff rock never overwrites closer transparent layers.
          obj.renderOrder = -1;
          m.envMapIntensity = 0.24;
          m.roughness = 0.88;
          m.metalness = 0.0;
          if (m.normalScale) m.normalScale.set(2.85, 2.85);
          m.vertexColors = true;
          m.transparent = true;
          m.depthWrite = true;
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uCliffTime = cliffUniforms.uTime;
            shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
            shader.uniforms.uCliffReveal = cliffUniforms.uReveal;
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;`,
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vCliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
                 vCliffNormal = normalize(mat3(modelMatrix) * normal);`,
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                 uniform float uCliffTime;
                 uniform vec3 uCliffFog;
                 uniform float uCliffReveal;
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;
                 float cHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                 float cNoise2(vec2 p) {
                   vec2 i = floor(p), f = fract(p);
                   f = f * f * (3.0 - 2.0 * f);
                   return mix(mix(cHash2(i), cHash2(i + vec2(1.0, 0.0)), f.x),
                              mix(cHash2(i + vec2(0.0, 1.0)), cHash2(i + vec2(1.0, 1.0)), f.x), f.y);
                 }
                 float rockHeight(vec3 p) {
                   // Smooth stratified Wudang karst limestone bedding planes (broad sculptural rock shelves — ZERO crunchy brown/white speckle noise!)
                   float n1 = cNoise2(vec2(p.x * 0.65 + p.z * 0.48, p.y * 1.15));
                   float n2 = cNoise2(vec2(p.x * 1.45 - p.z * 1.15, p.y * 2.20));
                   float n3 = cNoise2(vec2(p.x * 3.10 + p.z * 2.60, p.y * 3.60));
                   float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
                   float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
                   return ridge1 * 0.56 + ridge2 * 0.34 + n3 * 0.10;
                 }`,
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                 vec3 wN = normalize(vCliffNormal);
                 // Sculptural stratified mossy Wudang limestone crags with fast single-pass height + 2-tap stratified gradient (55% lower ALU!)
                 float rh0 = rockHeight(vCliffWorld);
                 vec2 strataUv = vec2(vCliffWorld.x * 1.45 - vCliffWorld.z * 1.15, vCliffWorld.y * 2.20);
                 float rhBase = cNoise2(strataUv);
                 float rhDx = cNoise2(strataUv + vec2(0.24, 0.0)) - rhBase;
                 float rhDy = cNoise2(strataUv + vec2(0.0, 0.34)) - rhBase;
                 vec3 rGrad = vec3(rhDx * 1.45, rhDy * 2.20, -rhDx * 1.15) * 2.4;
                 vec3 chiseledN = normalize(wN - rGrad * 0.36);
                 float cMacro = cNoise2(vCliffWorld.xz * 0.22 + vCliffWorld.y * 0.24);
                 float cFine = cNoise2(vec2(vCliffWorld.x * 2.4 + vCliffWorld.z * 2.0, vCliffWorld.y * 2.8));
                 float rockSun = clamp(dot(chiseledN, normalize(vec3(-0.78, 0.50, 0.44))), 0.0, 1.0);
                 float crevice = smoothstep(0.20, 0.78, rh0);
                 vec3 graniteBase = mix(vec3(0.056, 0.068, 0.072), vec3(0.24, 0.23, 0.20), crevice) * (0.76 + 0.36 * cMacro);
                 graniteBase *= mix(0.46, 1.24, smoothstep(0.12, 0.86, rockSun));
                 diffuseColor.rgb = mix(diffuseColor.rgb * 0.20, graniteBase, 0.92);
                 // Lush mossy overhanging limestone ledges + warm morning rim light
                 float peakH = smoothstep(0.2, 8.8, vCliffWorld.y);
                 float upLit = smoothstep(0.32, 0.74, chiseledN.y);
                 float sunRim = smoothstep(0.42, 0.90, rockSun);
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.046, 0.140, 0.056), upLit * 0.82 * smoothstep(0.18, 0.62, cFine));
                 diffuseColor.rgb += vec3(0.13, 0.105, 0.062) * (upLit * 0.20 + sunRim * 0.44) * (0.45 + 0.55 * peakH);`,
              )
              .replace(
                '#include <tonemapping_fragment>',
                `// Organic rolling cloud-mist veiling in linear space BEFORE tonemapping/sRGB/fog (zero mobile dark band!)
                 float cliffZ = vCliffWorld.y - 3.60;
                 float cliffY = -66.52 - vCliffWorld.z;
                 bool isFgIslet = (cliffY < -1.90);
                 float mistStart = isFgIslet ? -6.20 : -6.60;
                 float mistSpan  = isFgIslet ?  2.40 :  6.20;
                 float mistMask = smoothstep(0.0, 1.0, clamp((mistStart - cliffZ) / mistSpan, 0.0, 1.0));
                 float mistWave = 0.5 + 0.5 * sin(vCliffWorld.x * 0.20 - uCliffTime * 0.18 + vCliffWorld.z * 0.15);
                 float rootMist = smoothstep(0.06, 0.94, mistMask + (mistWave - 0.5) * 0.22 * mistMask);
                 float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
                 float peakHalo = smoothstep(2.0, 9.5, vCliffWorld.y) * fres * 0.08;
                 vec3 cloudCol = mix(uCliffFog * 0.95, vec3(0.90, 0.94, 0.96), 0.44);
                 gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudCol, clamp(rootMist * 0.78 + peakHalo, 0.0, 0.92));
                 if (uCliffReveal < 0.995) {
                   gl_FragColor.rgb = mix(uCliffFog, gl_FragColor.rgb, smoothstep(0.0, 0.92, uCliffReveal));
                 }
                 float rootAlpha = (1.0 - smoothstep(0.68, 0.99, rootMist)) * uCliffReveal;
                 if (rootAlpha < 0.03) discard;
                 gl_FragColor.a *= rootAlpha;
                 #include <tonemapping_fragment>`,
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_island_v12';
          m.needsUpdate = true;
        }
      });
      if (!validIsland) {
        disposeTree(model);
        markLoadFailed(cliffLoad);
        return;
      }

      model.name = 'ZixiaoCliffIslandBlender3D';
      model.position.set(0.0, TERRACE2_Y, -66.52);
      cliffRevealProgress = cliffArrivedLate ? 0.0 : 1.0;
      cliffUniforms.uReveal.value = cliffRevealProgress;
      model.visible = false;
      root.add(model);
      state.cliffIsland = model;
      state.cliffFloatGroups.push(...floatGroups);
      state.cliffLanternGlowMats.push(...lanternGlowMats);
      state.hasCliffIsland = true;
      markLoadDone(cliffLoad);
      notifySanctuaryWarmup(model);
    });
  }

  return {
    state,
    ensureCliffIslandLoaded,
    ensureLoaded,
    triggerSunSweep() {
      state.sunSweepVal = 1.0;
    },
    update({ t, dt = 0.016, camZ, camera, curFog, censerBoost = 0 }) {
      if (camZ < -8.0) ensureLoaded();
      state.sunSweepVal = Math.max(0, state.sunSweepVal - dt * 0.55);
      if (state.hallGroup) {
        // Wake static Zixiao Main Hall early upon entering Act 1 Red Wall (camZ < -16) so the
        // roof silhouette never pops in above Zixiao Gate while turning onto Taiji Bridge; exclude
        // from Act 1 planar mirror reflection (layer 1) until approaching Zixiao Gate (camZ <= -44).
        const showHall3D = camZ < -16.0 && camZ > -126.0;
        state.hallGroup.visible = showHall3D;
        const hallInReflection = camZ <= -44.0;
        if (showHall3D && hallReflectionIncluded !== hallInReflection) {
          hallReflectionIncluded = hallInReflection;
          setSubtreeReflectionIncluded(state.hallGroup, hallInReflection);
        }
        if (state.haloMat && showHall3D) {
          state.haloMat.uniforms.uTime.value = t;
          state.haloMat.uniforms.uBoost.value = state.sunSweepVal;
        }
        if (showHall3D && camera && state.haloMeshes.length) {
          for (const hm of state.haloMeshes) {
            hm.lookAt(camera.position);
          }
        }
        if (doorGlowMat && doorGlowMesh) {
          // Keep solemn dark shadowed Daoist sanctuary interior enclosed across BOTH Shot A (p=0.405, camZ ~ -68.8)
          // AND Shot B (p=0.455, camZ ~ -75.3), smoothly opening only as the user walks right up to the doorway (camZ < -83.5)!
          const doorVis =
            showHall3D && camZ > -89.5 ? THREE.MathUtils.smoothstep(camZ, -89.5, -83.5) : 0.0;
          doorGlowMesh.visible = doorVis > 0.01;
          if (doorGlowMesh.visible) {
            doorGlowMat.uniforms.uTime.value = t;
            doorGlowMat.uniforms.uOpacity.value = doorVis;
          }
        }
      }
      if (framingPineGroup) {
        const showPines = camZ < -16.0 && camZ > -124.0;
        framingPineGroup.visible = showPines;
        const pinesInReflection = camZ <= -44.0;
        if (showPines && pinesReflectionIncluded !== pinesInReflection) {
          pinesReflectionIncluded = pinesInReflection;
          setSubtreeReflectionIncluded(framingPineGroup, pinesInReflection);
        }
        if (showPines) framingPineTime.value = t;
      }
      if (state.hallWarmLight) {
        const warmActive = state.hasHall && camZ < -42.0 && camZ > -122.0;
        const flick = Math.sin(t * 2.1) * 0.18;
        state.hallWarmLight.intensity = warmActive ? 2.1 + flick + state.sunSweepVal * 3.0 : 0.0;
        hallDeepWarmLight.intensity = warmActive
          ? 1.35 + flick * 0.4 + state.sunSweepVal * 1.8
          : 0.0;
      }
      if (state.censerEmberMat) {
        state.censerEmberMat.emissiveIntensity =
          1.65 + Math.sin(t * 2.8) * 0.25 + censerBoost * 2.8;
      }
      if (!state.cliffIsland && t > 0.25 && camZ > -126.0) {
        cliffArrivedLate = true;
      }
      if (state.cliffIsland) {
        // Keep continuously visible from Act 0 / Xuanyue Gate through Act 1 corridor, Taiji Bridge & Act 2,
        // and only cull once behind the camera in Acts 3-4 (camZ <= -126). Because the cliff massif, pines,
        // waterfalls & lanterns sit below and flanking Zixiao Gate (y < 3.6m, z up to -62.5m), gating at
        // camZ < -16 caused an abrupt mid-Act 1 pop-in; smooth uReveal also masks late async GLB arrival.
        const cliffVis = camZ > -126.0;
        state.cliffIsland.visible = cliffVis;
        if (cliffVis) {
          cliffUniforms.uTime.value = t;
          if (curFog) cliffUniforms.uFogColor.value.copy(curFog);
          const safeDt = Math.min(0.05, Math.max(0.0, dt));
          if (cliffRevealProgress < 1.0) {
            cliffRevealProgress = Math.min(1.0, cliffRevealProgress + safeDt / 1.05);
            const r = cliffRevealProgress;
            cliffUniforms.uReveal.value = r * r * (3.0 - 2.0 * r);
          }
          for (const fg of state.cliffFloatGroups) {
            fg.obj.position.y = fg.baseY + Math.sin(t * fg.spd + fg.phase) * fg.amp;
          }
          for (let li = 0; li < state.cliffLanternGlowMats.length; li++) {
            const mat = state.cliffLanternGlowMats[li];
            if (mat) {
              mat.emissiveIntensity = 2.45 + Math.sin(t * 2.3 + li * 1.9) * 0.42;
            }
          }
        }
      }
    },
    dispose() {
      isDisposed = true;
      for (const load of [hallLoad, censerLoad, pineLoad, cliffLoad]) {
        if (load.retryTimer) {
          clearTimeout(load.retryTimer);
          load.retryTimer = null;
        }
      }
      disposeTree(state.hallGroup);
      disposeTree(state.censerModel);
      disposeTree(state.cliffIsland);
      // framingPineGroup clones nanyan_cliff_pine.glb from loadCachedSanctuaryGltf: preserve shared geometries!
      disposeTree(framingPineGroup, true);
      state.haloMat?.dispose();
      doorGlowMat?.dispose();
      state.cliffFloatGroups.length = 0;
      state.cliffLanternGlowMats.length = 0;
    },
  };
}
