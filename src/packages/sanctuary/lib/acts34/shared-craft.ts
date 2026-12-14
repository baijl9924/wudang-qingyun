import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { onMingArchKitReady } from '../craft/ming-arch-kit';
import type { PointLightPool } from '../craft/point-light-pool';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';

export interface MingXieshanRoofPart {
  readonly geometry: THREE.BufferGeometry;
  readonly matrix: THREE.Matrix4;
}

export interface MingXieshanRoofKit {
  readonly tiles: MingXieshanRoofPart;
  readonly timber: MingXieshanRoofPart;
  readonly bronze: MingXieshanRoofPart;
}

/**
 * acts34/shared-craft.ts — Shared Song-Ink Materials, Karst Cliff Shaders,
 * Translucent Panoramic & Cloud Shaders, Architectural Plaques/Lanterns,
 * and Non-Blocking Deferred Texture Hydration for Acts 3 & 4.
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface Acts34MaterialsPort {
  readonly redWallMat?: THREE.Material | null;
  readonly slateWallMat?: THREE.Material | null;
  readonly basaltWallMat?: THREE.Material | null;
  readonly stoneMat?: THREE.Material | null;
  readonly copingMat?: THREE.Material | null;
  readonly bronzeMat?: THREE.Material | null;
  readonly timberMat?: THREE.Material | null;
  readonly glazedTileMat?: THREE.Material | null;
  readonly glazedEaveMats?: THREE.Material | readonly THREE.Material[] | null;
  readonly bluestoneMaps?: unknown;
  readonly fogColor?: THREE.Color | THREE.ColorRepresentation | null;
  readonly pointLightPool?: PointLightPool | null;
}

export interface Acts34CurvedArchRoofOptions {
  readonly width?: number;
  readonly halfSpanZ?: number;
  readonly rise?: number;
  readonly yBase?: number;
  readonly zCenter?: number;
  readonly castShadow?: boolean;
}

export interface Acts34HelpersPort {
  readonly makeMingCurvedEaveGeo?: (
    lenZ: number,
    span: number,
    rise?: number,
    upkick?: number,
    thick?: number,
    dirX?: number,
  ) => THREE.BufferGeometry;
  readonly addCurvedArchRoof?: (
    parent: THREE.Object3D,
    options?: Acts34CurvedArchRoofOptions,
  ) => THREE.Object3D;
}

export interface Acts34SkyAssetsPort {
  readonly cloudPuffTexs?: readonly THREE.Texture[];
  readonly cloudSeaRealTex?: THREE.Texture | null;
}

export interface CreateActs34SharedCraftOptions {
  readonly root: THREE.Object3D;
  readonly materials?: Acts34MaterialsPort;
  readonly skyAssets?: Acts34SkyAssetsPort;
}

export interface DeferredTexOptions {
  readonly srgb?: boolean;
  readonly wrapS?: THREE.Wrapping;
  readonly wrapT?: THREE.Wrapping;
  readonly anisotropy?: number;
}

export interface KarstCragSpec {
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly yTop: number;
  readonly yBot: number;
  readonly segs?: number;
  readonly tiers?: number;
  readonly seed?: number;
  readonly taperPow?: number;
  readonly rectPow?: number;
  readonly skewX?: number;
  readonly skewZ?: number;
}

export interface AddBoxOptions {
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  readonly rotX?: number;
  readonly rotY?: number;
  readonly rotZ?: number;
}

export interface PlaqueStyleOptions {
  readonly bg?: string;
  readonly border?: string;
  readonly fg?: string;
  readonly subFg?: string;
}

export interface PanoramicPhotoOptions {
  readonly flipX?: boolean;
  readonly edgeSoftX?: number;
  readonly edgeSoftY?: number;
  readonly topAlphaSoft?: number;
  readonly warmTint?: readonly [number, number, number];
  readonly fogScale?: number;
  readonly opacity?: number;
  readonly depthWrite?: boolean;
  readonly skyKeyStrength?: number;
  readonly skyKeyMinY?: number;
  readonly dawnGrade?: number;
  readonly shadowLift?: number;
  readonly cloudVeilNear?: number;
  readonly cloudVeilFar?: number;
  readonly cloudVeilFade?: number;
}

export interface RealCloudPuffOptions {
  readonly baseOpacity?: number;
  readonly warmDawn?: number;
  readonly floorY?: number;
  readonly clipRightX?: number;
  readonly clipLeftX?: number;
}

export interface CutoutCliffOptions {
  readonly flipX?: boolean;
  readonly warmTint?: readonly [number, number, number];
  readonly fogScale?: number;
  readonly opacity?: number;
  readonly mistBaseY?: number;
  readonly mistTopY?: number;
  readonly swayAmp?: number;
  readonly clipLeftX?: number;
  readonly clipRightX?: number;
}

export interface Acts34SharedCraft {
  readonly redWallMat: THREE.Material;
  readonly slateWallMat: THREE.Material;
  readonly basaltWallMat: THREE.Material | null | undefined;
  readonly stoneMat: THREE.Material;
  readonly copingMat: THREE.Material | null | undefined;
  readonly bronzeMat: THREE.Material | null | undefined;
  readonly timberMat: THREE.Material | null | undefined;
  readonly glazedEaveMats: THREE.Material | THREE.Material[] | null | undefined;
  readonly bluestoneMaps: unknown;
  readonly pointLightPool: PointLightPool | null;
  readonly baseFogColor: THREE.Color;
  readonly glazedTileMat: THREE.Material;
  readonly gildedHairlineMat: THREE.MeshStandardMaterial;
  readonly darkBronzeMat: THREE.MeshStandardMaterial;
  readonly amberLanternMat: THREE.MeshStandardMaterial;
  readonly nanyanBasaltMat: THREE.Material;
  readonly heavenGateStoneMat: THREE.Material;
  readonly act3AshlarMat: THREE.ShaderMaterial;
  readonly act3VoussoirMat: THREE.ShaderMaterial;
  readonly act3DarkAshlarMat: THREE.ShaderMaterial;
  readonly act3CrimsonWallMat: THREE.ShaderMaterial;
  readonly act3PeacockTileMat: THREE.MeshPhysicalMaterial;
  readonly act3PeacockEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.Material];
  readonly act3WarmSoffitMat: THREE.ShaderMaterial;
  readonly act3CenserBronzeMat: THREE.ShaderMaterial;
  readonly act3DragonStoneMat: THREE.ShaderMaterial;
  readonly act3AntiqueBronzeMat: THREE.MeshStandardMaterial;
  readonly act3IronMat: THREE.MeshStandardMaterial;
  readonly act3DoorBronzeMat: THREE.MeshStandardMaterial;
  readonly act3DoorWoodMat: THREE.ShaderMaterial;
  readonly act3WarmLanternCoreMat: THREE.ShaderMaterial;
  readonly act3CaihuaMat: THREE.MeshStandardMaterial;
  readonly fogAwareMats: THREE.ShaderMaterial[];
  readonly photoFallbackTex: THREE.DataTexture;
  readonly puffTexs: THREE.Texture[];
  readonly realCloudSeaTex: THREE.Texture;
  readonly karstCliffMat: THREE.ShaderMaterial;
  loadDeferredTex(
    url: string,
    options?: DeferredTexOptions,
    onReady?: (tex: THREE.Texture) => void,
  ): void;
  registerPuffUniform(idx: number, uniformObj?: THREE.IUniform<THREE.Texture> | null): void;
  registerCloudSeaUniform(uniformObj?: THREE.IUniform<THREE.Texture> | null): void;
  ensureCloudFallbacksLoaded(): void;
  ensureKarstTexturesLoaded(): void;
  ensureAct3CraftTexturesLoaded(): void;
  onMingXieshanRoofReady(cb: (kit: MingXieshanRoofKit) => void): void;
  addSculptedKarstCrag(parent: THREE.Object3D, spec: KarstCragSpec): THREE.Mesh;
  addMergedKarstCrags(parent: THREE.Object3D, specs: readonly KarstCragSpec[]): THREE.Mesh | null;
  addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    options?: AddBoxOptions,
  ): THREE.Mesh;
  makePlaqueMaterial(text: string, subText?: string, options?: PlaqueStyleOptions): THREE.Material;
  buildMinimalLantern(
    x: number,
    y: number,
    z: number,
    scale?: number,
    onPost?: boolean,
    wallMountSide?: number,
    parent?: THREE.Object3D,
    wallFaceX?: number,
  ): THREE.Group;
  makePanoramicPhotoMat(tex: THREE.Texture, options?: PanoramicPhotoOptions): THREE.ShaderMaterial;
  makeCutoutCliffMat(tex: THREE.Texture, options?: CutoutCliffOptions): THREE.ShaderMaterial;
  makeRealCloudPuffMat(tex: THREE.Texture, options?: RealCloudPuffOptions): THREE.ShaderMaterial;
  syncFog(color?: THREE.Color | null, density?: number): void;
}

interface DeferredTexCacheEntry {
  tex: THREE.Texture | null;
  listeners: Array<(tex: THREE.Texture) => void>;
}

export function createActs34SharedCraft({
  root,
  materials = {},
  skyAssets = {},
}: CreateActs34SharedCraftOptions): Acts34SharedCraft {
  const {
    basaltWallMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats,
    bluestoneMaps,
    fogColor,
  } = materials;

  const redWallMat =
    materials.redWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x8f2c22,
      roughness: 0.72,
      metalness: 0.04,
    });

  const slateWallMat =
    materials.slateWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x4b5762,
      roughness: 0.74,
      metalness: 0.08,
    });

  const stoneMat =
    materials.stoneMat ??
    new THREE.MeshStandardMaterial({
      color: 0x67747f,
      roughness: 0.76,
      metalness: 0.06,
    });

  const baseFogColor =
    fogColor instanceof THREE.Color ? fogColor.clone() : new THREE.Color(fogColor ?? 0xb6c8d6);

  const glazedTileMat =
    materials.glazedTileMat ??
    new THREE.MeshPhysicalMaterial({
      color: 0x1e6b7c,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.4,
    });

  // Real HDRI IBL metallic bronze & gilded gold — ZERO fake constant emissive!
  const gildedHairlineMat = new THREE.MeshStandardMaterial({
    color: 0xdcb86c,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 1.55,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x473a2b,
    roughness: 0.38,
    metalness: 0.8,
    envMapIntensity: 1.25,
  });

  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xf4c77e,
    emissive: new THREE.Color(0xd87b22),
    emissiveIntensity: 0.88,
    roughness: 0.42,
    metalness: 0.04,
  });

  const nanyanBasaltMat =
    basaltWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x45525f,
      roughness: 0.72,
      metalness: 0.08,
    });

  const heavenGateStoneMat =
    basaltWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x45525f,
      roughness: 0.68,
      metalness: 0.08,
    });

  const fogAwareMats: THREE.ShaderMaterial[] = [];

  /* --------------------------------------------------------------------------
     Non-Blocking Deferred Texture Hydration + 1x1 Valid WebGL2 Placeholders
     (NEVER touches blocking startup loadMgr — zero WebGL texture warnings!)
     -------------------------------------------------------------------------- */
  function makeSolidDataTex(
    rgba: readonly [number, number, number, number],
    { srgb = true, repeat = false }: { readonly srgb?: boolean; readonly repeat?: boolean } = {},
  ): THREE.DataTexture {
    const tex = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  const rockFallbackDiff = makeSolidDataTex([138, 134, 124, 255], { srgb: true, repeat: true });
  const rockFallbackNor = makeSolidDataTex([128, 128, 255, 255], { srgb: false, repeat: true });
  const roughFallbackTex = makeSolidDataTex([196, 196, 196, 255], { srgb: false, repeat: true });
  const plasterFallbackDiff = makeSolidDataTex([154, 72, 54, 255], { srgb: true, repeat: true });
  const caihuaFallbackDiff = makeSolidDataTex([42, 84, 108, 255], { srgb: true, repeat: true });
  const photoFallbackTex = makeSolidDataTex([168, 182, 194, 255], { srgb: true, repeat: false });
  const cloudFallbackTex = makeSolidDataTex([255, 255, 255, 0], { srgb: true, repeat: true });

  // Extract already-loaded PBR textures from passed-in sanctuary materials (ZERO extra cold-start loads!)
  const bsMaps = bluestoneMaps as
    | {
        readonly diff?: THREE.Texture;
        readonly nor?: THREE.Texture;
        readonly rough?: THREE.Texture;
      }
    | null
    | undefined;
  const act3StoneDiff = bsMaps?.diff ?? rockFallbackDiff;
  const act3StoneNor = bsMaps?.nor ?? rockFallbackNor;
  const act3StoneRough = bsMaps?.rough ?? roughFallbackTex;

  const redShaderU =
    redWallMat instanceof THREE.ShaderMaterial
      ? (redWallMat.uniforms as Record<string, THREE.IUniform | undefined>)
      : null;
  const act3PlasterDiff =
    (redShaderU?.uMap?.value as THREE.Texture | undefined) ?? plasterFallbackDiff;
  const act3PlasterNor =
    (redShaderU?.uNorMap?.value as THREE.Texture | undefined) ?? rockFallbackNor;

  const tileStd = glazedTileMat as THREE.MeshPhysicalMaterial;

  /* --------------------------------------------------------------------------
     Scene 3 Bespoke Ming Architectural Materials (Mossy Dressed Ashlar,
     Carved Voussoir Trim, Weathered Cinnabar Plaster, Peacock Turquoise Glaze,
     Patinated Antique Bronze, Forged Iron, Rustic Timber Doors & HeXi Caihua)
     Strictly isolated to Scene 3 — ZERO impact on Act 4 materials!
     -------------------------------------------------------------------------- */
  function makeAct3StoneShader({
    baseWarm,
    baseCool,
    uvScale = 0.42,
    bumpGain = 0.92,
    mossStrength = 0.56,
    isTrim = 0.0,
  }: {
    readonly baseWarm: readonly [number, number, number];
    readonly baseCool: readonly [number, number, number];
    readonly uvScale?: number;
    readonly bumpGain?: number;
    readonly mossStrength?: number;
    readonly isTrim?: number;
  }): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: false,
      depthWrite: true,
      uniforms: {
        uMap: { value: act3StoneDiff },
        uNorMap: { value: act3StoneNor },
        uRoughMap: { value: act3StoneRough },
        uBaseWarm: { value: new THREE.Vector3(baseWarm[0], baseWarm[1], baseWarm[2]) },
        uBaseCool: { value: new THREE.Vector3(baseCool[0], baseCool[1], baseCool[2]) },
        uUvScale: { value: uvScale },
        uBumpGain: { value: bumpGain },
        uMossStrength: { value: mossStrength },
        uIsTrim: { value: isTrim },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0042 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform sampler2D uNorMap;
        uniform sampler2D uRoughMap;
        uniform vec3 uBaseWarm;
        uniform vec3 uBaseCool;
        uniform float uUvScale;
        uniform float uBumpGain;
        uniform float uMossStrength;
        uniform float uIsTrim;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vW;
        varying vec3 vN;

        float aHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float aNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x),
            mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float aFbm(vec2 p) {
          float v = 0.54 * aNoise(p);
          p = p * 2.05 + vec2(3.7, 1.9);
          v += 0.29 * aNoise(p);
          p = p * 2.12 + vec2(6.4, 4.3);
          v += 0.17 * aNoise(p);
          return v;
        }

        void main() {
          vec3 N0 = normalize(vN);
          vec3 an = abs(N0);
          vec3 an2 = an * an;
          vec3 tw = an2 * an2 * an;
          tw /= max(tw.x + tw.y + tw.z, 0.0001);

          // Per-step world-Z random UV offset on Stairway 3 eliminates ALL repeating vertical stripes across steps!
          float nz = -vW.z;
          float onStair3 = smoothstep(161.2, 162.4, nz) * (1.0 - smoothstep(183.6, 184.8, nz));
          float stepIdx = floor(clamp((nz - 162.0) / 0.9167, 0.0, 26.0));
          vec2 stepJitter = vec2(
            aHash(vec2(stepIdx, 3.17)) * 4.3,
            aHash(vec2(stepIdx, 7.91)) * 3.7
          ) * onStair3;

          vec3 tx = vec3(0.0);
          vec3 worldPerturb = vec3(0.0);
          float rough = 0.0;
          if (tw.x > 0.02) {
            vec2 uvX = vW.zy * uUvScale;
            tx += texture2D(uMap, uvX).rgb * tw.x;
            vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
            worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
            rough += texture2D(uRoughMap, uvX).r * tw.x;
          }
          if (tw.y > 0.02) {
            vec2 uvY = vW.xz * uUvScale + stepJitter;
            tx += texture2D(uMap, uvY).rgb * tw.y;
            vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
            rough += texture2D(uRoughMap, uvY).r * tw.y;
          }
          if (tw.z > 0.02) {
            vec2 uvZ = vW.xy * uUvScale + vec2(stepJitter.x, 0.0);
            tx += texture2D(uMap, uvZ).rgb * tw.z;
            vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
            rough += texture2D(uRoughMap, uvZ).r * tw.z;
          }
          vec3 N = normalize(N0 + worldPerturb * uBumpGain);

          // Organic multi-scale stone block tonal variation (pure photographed ashlar — ZERO synthetic repeating grid bars!)
          vec2 faceUv = an.y > 0.7 ? (vW.xz + stepJitter * 0.4) : (an.x > an.z ? vW.zy : vW.xy);
          float macroN = aFbm(faceUv * 0.34 + vec2(2.1, 4.7));
          float midN = aFbm(faceUv * 1.15 + vec2(6.3, 1.9));
          float microN = aNoise(faceUv * 3.8 + vec2(1.3, 5.1));
          float courseY = floor(vW.y * 2.45);
          float blockX = floor((an.x > an.z ? vW.z : vW.x) * 1.12 + mod(courseY, 2.0) * 0.5 + stepIdx * 0.37 * onStair3);
          float blockTone = aHash(vec2(blockX, courseY + stepIdx * 0.13 * onStair3));

          // Subtle natural masonry joint contrast ONLY on vertical walls (never repetitive lines down stairs!)
          float mortar = 0.88 + 0.22 * blockTone;
          if (an.y <= 0.72 && onStair3 < 0.5) {
            float cy = fract(vW.y * 2.45);
            float jy = smoothstep(0.018, 0.055, abs(cy - 0.5));
            mortar *= mix(mix(0.66, 0.78, uIsTrim), 1.0, jy);
          }

          // Cool weathered Wudang charcoal-slate bluestone ashlar (historic mountain stone — ZERO muddy yellow-tan!)
          float luma = dot(tx, vec3(0.299, 0.587, 0.114));
          vec3 stoneColor = mix(uBaseCool, uBaseWarm, clamp(macroN * 0.55 + blockTone * 0.45, 0.0, 1.0));
          vec3 albedo = mix(tx, vec3(luma), 0.36) * stoneColor * (0.90 + 0.20 * microN) * mortar;

          float stairY = mix(9.2, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
          float floorRef = mix(9.2, stairY, onStair3);
          float relY = max(vW.y - floorRef, 0.0);

          // Organic dark-olive mountain lichen/moss in damp crevices & stepped balustrade ledges
          float dampZone = 1.0 - smoothstep(0.0, 1.45, relY);
          float ledgeMask = smoothstep(0.55, 0.94, N.y);
          float edgeOnly = onStair3 * smoothstep(1.85, 2.75, abs(vW.x));
          float patchN = smoothstep(0.56, 0.84, macroN * 0.62 + midN * 0.38);
          float mossMask = clamp((dampZone * 0.42 + ledgeMask * 0.28 * (1.0 - onStair3) + edgeOnly * 0.68) * patchN * uMossStrength, 0.0, 0.56);
          vec3 mossCol = vec3(0.075, 0.115, 0.058) * (0.72 + 0.42 * microN);
          albedo = mix(albedo, mossCol, mossMask);

          // Capillary wet waterline darkening right beside Terrace 3 mirror pool
          float poolZone = smoothstep(121.0, 122.2, nz) * (1.0 - smoothstep(161.2, 162.2, nz));
          float wetEdge = poolZone * (1.0 - smoothstep(0.0, 0.30, relY)) * (1.0 - an.y);
          albedo *= mix(1.0, 0.44, wetEdge * 0.78);

          // Shot-aware framing transition: smooth continuous gradation in Shot A (camZ ~ -135.5) ->
          // deep frame-within-frame cinema chiaroscuro in Shot B (camZ ~ -165.0)!
          float shotBMix = smoothstep(154.0, 162.0, -cameraPosition.z);

          // DEEP CINEMATIC COOL-CHARCOAL PROSCENIUM SHADOW on Foreground Ertianmen Arch (cool weathered slate-charcoal, ZERO muddy brown!)
          float inFgArch = smoothstep(170.0, 170.82, nz) * (1.0 - smoothstep(172.35, 173.25, nz))
                         * smoothstep(11.34, 11.88, vW.y);
          float fgArchDark = mix(1.0, mix(0.24, 0.30, smoothstep(2.7, 3.6, abs(vW.x))), inFgArch * shotBMix);

          // Directional golden morning sunlight from upper-left-front + cool mountain sky fill
          vec3 L = normalize(vec3(-0.56, 0.66, 0.50));
          vec3 V = normalize(cameraPosition - vW);
          vec3 H = normalize(L + V);
          float ndl = max(dot(N, L), 0.0);
          float wrapNdl = clamp((dot(N, L) + 0.28) / 1.28, 0.0, 1.0);
          float ndh = max(dot(N, H), 0.0);
          float specPow = mix(16.0, 48.0, clamp(1.0 - rough, 0.0, 1.0));
          float spec = pow(max(ndh, 0.0001), specPow) * (0.10 + 0.14 * (1.0 - rough));

          // Crisp stair tread vs shadowed riser chiaroscuro (smooth continuous stairs in Shot A; sculpted steps in Shot B!)
          float isStepTread = onStair3 * smoothstep(0.72, 0.92, N0.y);
          float isStepRiser = onStair3 * smoothstep(0.72, 0.92, an.z);
          float treadLift = mix(1.0, mix(1.16, 1.30, shotBMix), isStepTread);
          float riserShade = mix(1.0, mix(0.46, 0.28, shotBMix), isStepRiser);

          // Subtle natural vaulted arch shading right beneath Yitianmen's stone vault in Shot A (NO mid-stair seam!)
          float yitianVault = smoothstep(162.6, 164.0, nz) * (1.0 - smoothstep(164.4, 166.2, nz)) * (1.0 - shotBMix) * onStair3;
          float shotAStairTone = mix(1.0, 0.72, yitianVault);

          // SHOT B: Soft organic golden morning sunbeam-to-stair illumination + sunlit foreground threshold flagstones!
          float diagCoord = vW.x + (nz - 177.0) * 0.56;
          float b1 = exp(-(((diagCoord + 0.85) / 1.15) * ((diagCoord + 0.85) / 1.15)));
          float b2 = exp(-(((diagCoord - 0.55) / 1.35) * ((diagCoord - 0.55) / 1.35)));
          float upperLeftMistGlow = smoothstep(177.5, 183.0, nz) * (1.0 - smoothstep(-0.8, 3.0, vW.x));
          float upperBeamMask = smoothstep(173.4, 174.8, nz) * (1.0 - smoothstep(183.4, 184.6, nz));
          float stairShaft = (b1 * 1.12 + b2 * 0.96 + upperLeftMistGlow * 0.78) * upperBeamMask;

          // Warm golden morning sunlight grazing ONLY the upward-facing foreground threshold flagstones between the open doors (y < 11.6!)
          float fgFlagZone = smoothstep(166.0, 168.0, nz) * (1.0 - smoothstep(172.6, 173.8, nz))
                           * smoothstep(0.65, 0.92, N0.y) * (1.0 - smoothstep(11.35, 11.75, vW.y));
          float fgDiag = ((vW.x + (nz - 170.6) * 0.38) - 0.10) / 1.85;
          float fgDoorEdgeShade = mix(0.62, 1.0, 1.0 - smoothstep(1.85, 2.75, abs(vW.x)));
          float fgFloorSun = exp(-(fgDiag * fgDiag)) * fgFlagZone * 1.48;

          // Cool lower-mid stair shadow contrast between sunlit foreground flagstones & diagonal mid-stair sunbeams
          float midStairCoolShadow = smoothstep(173.1, 174.4, nz) * (1.0 - smoothstep(178.5, 182.0, nz)) * onStair3 * shotBMix;
          float stairContrastMul = mix(1.0, 0.50, midStairCoolShadow * (1.0 - clamp(stairShaft * 0.85, 0.0, 1.0)))
                                 * mix(1.0, fgDoorEdgeShade, fgFlagZone * shotBMix);
          float sunShaft = clamp((stairShaft * (0.28 + 0.72 * max(N.y, 0.0)) + fgFloorSun) * shotBMix, 0.0, 1.65);

          // Pure cool charcoal-slate stone albedo in foreground Ertianmen framing arch (94% cool desat -> ZERO warm yellow-brown mud!)
          vec3 fgCoolAlbedo = mix(albedo, vec3(dot(albedo, vec3(0.299, 0.587, 0.114))) * vec3(0.72, 0.80, 0.88), inFgArch * shotBMix * 0.94);
          vec3 baseSkyFill = mix(vec3(0.22, 0.28, 0.34), vec3(0.42, 0.46, 0.49), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
          vec3 fgShadowFill = mix(vec3(0.18, 0.23, 0.29), vec3(0.28, 0.33, 0.39), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
          vec3 skyFill = mix(baseSkyFill, fgShadowFill, inFgArch * shotBMix);

          // Cool blue-neutral direct fill on foreground shadowed arch (only localized ember-amber firelight kisses stone near iron brackets!)
          vec3 sunCol = mix(vec3(1.12, 0.98, 0.80), vec3(0.50, 0.58, 0.68), inFgArch * shotBMix * 0.88);
          vec3 lightAcc = (skyFill * 0.56
                        + sunCol * (ndl * 0.68 + wrapNdl * 0.32) * 0.80 * treadLift * riserShade * stairContrastMul * shotAStairTone) * fgArchDark
                        + vec3(1.40, 1.04, 0.54) * sunShaft * 1.18;

          // Tight localized fiery ember-amber lantern light pools (keeps foreground arch jambs cool weathered charcoal — ZERO mustard-tan wash!)
          vec3 dE1 = vW - vec3(-3.04, 14.12, -170.56);
          vec3 dE2 = vW - vec3( 3.04, 14.12, -170.56);
          vec3 dS1 = vW - vec3(-3.84, 18.25, -182.96);
          vec3 dS2 = vW - vec3( 3.84, 18.25, -182.96);
          vec3 dY1 = vW - vec3(-4.38, 10.22, -162.65);
          vec3 dY2 = vW - vec3( 4.38, 10.22, -162.65);
          float eLampTight = exp(-dot(dE1, dE1) * 2.15) + exp(-dot(dE2, dE2) * 2.15);
          float eLampCore  = 1.0 / (1.0 + dot(dE1, dE1) * 6.5) + 1.0 / (1.0 + dot(dE2, dE2) * 6.5);
          float sLamp = (exp(-dot(dS1, dS1) * 2.20) + exp(-dot(dS2, dS2) * 2.20)) * 0.72;
          float yLamp = 1.0 / (1.0 + dot(dY1, dY1) * 1.80) + 1.0 / (1.0 + dot(dY2, dY2) * 1.80);
          float lampGlow = (eLampTight * 0.52 + eLampCore * 0.45) * (0.42 + 0.58 * shotBMix) + sLamp + yLamp * 0.44;
          lightAcc += vec3(1.65, 0.62, 0.10) * lampGlow * 0.88;

          float trimHighlight = uIsTrim * (0.025 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0) + 0.025 * ndl) * fgArchDark;
          vec3 col = fgCoolAlbedo * lightAcc + sunCol * spec * treadLift * fgArchDark * stairContrastMul + vec3(0.76, 0.80, 0.84) * trimHighlight;

          // Atmospheric mountain mist depth (smooth cool-silver valley haze in Shot A; golden mist veil on upper terraces in Shot B!)
          float dist = length(cameraPosition - vW);
          float stairWarmZone = smoothstep(174.5, 184.0, nz) * shotBMix;
          float effDensity = min(uFogDensity, mix(0.0040, 0.0052, stairWarmZone));
          float fd = effDensity * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.30);
          vec3 mistCol = mix(uFogColor, vec3(0.94, 0.88, 0.76), stairWarmZone * 0.75);
          col = mix(col, mistCol, fogF);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  const act3AshlarMat = makeAct3StoneShader({
    baseWarm: [0.46, 0.46, 0.43],
    baseCool: [0.27, 0.31, 0.34],
    uvScale: 0.44,
    bumpGain: 1.12,
    mossStrength: 0.56,
    isTrim: 0.0,
  });

  const act3VoussoirMat = makeAct3StoneShader({
    baseWarm: [0.54, 0.54, 0.5],
    baseCool: [0.33, 0.37, 0.4],
    uvScale: 0.5,
    bumpGain: 1.22,
    mossStrength: 0.46,
    isTrim: 1.0,
  });

  const act3DarkAshlarMat = makeAct3StoneShader({
    baseWarm: [0.29, 0.3, 0.29],
    baseCool: [0.18, 0.22, 0.24],
    uvScale: 0.4,
    bumpGain: 0.98,
    mossStrength: 0.62,
    isTrim: 0.0,
  });

  // Historic Chalky Aged Ming Terracotta-Vermilion Lime Plaster (#863022 — ZERO neon orange, ZERO glowing bokeh spots!)
  const act3CrimsonWallMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uMap: { value: act3PlasterDiff },
      uNorMap: { value: act3PlasterNor },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uNorMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;

      float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x),
          mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float cFbm(vec2 p) {
        float v = 0.55 * cNoise(p);
        p = p * 2.08 + vec2(4.2, 1.7);
        v += 0.28 * cNoise(p);
        p = p * 2.13 + vec2(7.1, 5.3);
        v += 0.17 * cNoise(p);
        return v;
      }

      void main() {
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        vec3 an2 = an * an;
        vec3 tw = an2 * an2 * an;
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        float uvScale = 0.38;
        vec3 tx = vec3(0.0);
        vec3 worldPerturb = vec3(0.0);
        if (tw.x > 0.02) {
          vec2 uvX = vW.zy * uvScale;
          tx += texture2D(uMap, uvX).rgb * tw.x;
          vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
          worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
        }
        if (tw.y > 0.02) {
          vec2 uvY = vW.xz * uvScale;
          tx += texture2D(uMap, uvY).rgb * tw.y;
          vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
        }
        if (tw.z > 0.02) {
          vec2 uvZ = vW.xy * uvScale;
          tx += texture2D(uMap, uvZ).rgb * tw.z;
          vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
        }
        vec3 N = normalize(N0 + worldPerturb * 1.15);

        vec2 pUv = an.x > an.z ? vW.zy : vW.xy;
        float broadVar = cFbm(pUv * 0.26 + vec2(1.9, 3.3));
        float fineGrain = cNoise(pUv * 6.4 + vec2(4.1, 2.7)) * 0.55 + cNoise(pUv * 15.0 + vec2(1.3, 6.2)) * 0.45;
        float rainStreak = cFbm(vec2(pUv.x * 6.8, pUv.y * 0.52 + 2.1));

        // Authentic historic weathered dusty Ming limewash terracotta plaster (aged mineral exfoliation — ZERO bokeh spots, ZERO flat plastic red!)
        float txLuma = dot(tx, vec3(0.299, 0.587, 0.114));
        vec3 desatPhoto = mix(vec3(txLuma), tx, 0.54);
        vec3 chalkyTerracotta = desatPhoto * vec3(0.47, 0.23, 0.185);
        chalkyTerracotta *= (0.85 + 0.26 * broadVar) * (0.91 + 0.18 * fineGrain);
        float dustChalk = smoothstep(0.38, 0.76, txLuma) * (0.35 + 0.65 * broadVar);
        vec3 dustyTone = vec3(dot(chalkyTerracotta, vec3(0.299, 0.587, 0.114))) * vec3(1.16, 0.89, 0.80);
        vec3 albedo = mix(chalkyTerracotta, dustyTone, dustChalk * 0.42);
        // Subtle aged lime-plaster mineral flaking near stone plinths (fine photograph-driven cracks, never round spots!)
        float plasterPeel = smoothstep(0.62, 0.88, txLuma * 0.65 + fineGrain * 0.35) * smoothstep(0.30, 0.75, broadVar);
        albedo = mix(albedo, vec3(0.24, 0.19, 0.16), plasterPeel * 0.24);
        // Dark weathered rainwater mineral streaks running downward from roof eaves
        albedo = mix(albedo, albedo * vec3(0.60, 0.56, 0.55), smoothstep(0.52, 0.85, rainStreak) * 0.36);

        float nz = -vW.z;
        float onStair3 = smoothstep(161.2, 162.4, nz) * (1.0 - smoothstep(184.8, 186.2, nz));
        float stairY = mix(9.2, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
        float floorRef = mix(9.2, stairY, onStair3);
        float relY = max(vW.y - floorRef, 0.0);

        // Damp capillary mineral staining rising from bluestone dado plinth
        float dampBase = 1.0 - smoothstep(0.22, 1.38, relY);
        albedo *= mix(1.0, 0.52, dampBase * (0.55 + 0.45 * rainStreak));

        // 1) Crisp overhanging walnut eave cast shadow + chalky mineral plaster patina on Shot A right gallery wall
        float isRightGallery = smoothstep(4.8, 5.4, vW.x) * (1.0 - onStair3);
        float eaveDist = max(5.22 - relY, 0.0);
        float eaveShadow = mix(0.13, 1.0, smoothstep(0.24, 1.56, eaveDist));
        float pilDist = min(min(abs(vW.z - (-124.2)), abs(vW.z - (-134.0))),
                        min(abs(vW.z - (-143.8)), min(abs(vW.z - (-152.6)), abs(vW.z - (-160.6)))));
        float pilAo = mix(0.56, 1.0, smoothstep(0.12, 0.55, pilDist));
        float galChalk = smoothstep(0.46, 0.82, broadVar) * (0.45 + 0.55 * fineGrain);
        albedo = mix(albedo, albedo * vec3(0.95, 0.88, 0.84) + vec3(0.065, 0.048, 0.036) * plasterPeel, isRightGallery * galChalk * 0.48);
        albedo *= mix(1.0, eaveShadow * pilAo, isRightGallery);

        // 2) DEEP DOUBLE-EAVE OVERHANG SHADOW & AUTHENTIC DUSTY CHALKY MING LIMEWASH WEATHERING ON SANTIANMEN (三天门, z ≈ -184.2)!
        float isSantianmen = smoothstep(182.6, 183.4, nz) * (1.0 - smoothstep(185.0, 186.0, nz));
        float sLowEaveDrop = max(17.85 - vW.y, 0.0);
        float sLowShade = mix(0.18, 1.0, smoothstep(0.10, 1.48, sLowEaveDrop));
        // Upper pavilion story (y = 17.85..18.50) & clerestory story (y = 19.10..19.88) deeply shaded beneath overhanging Xieshan eaves!
        float sStory1 = smoothstep(17.75, 17.95, vW.y) * (1.0 - smoothstep(18.65, 18.85, vW.y));
        float sStory2 = smoothstep(18.95, 19.15, vW.y) * (1.0 - smoothstep(20.10, 20.30, vW.y));
        float sStoryShade = mix(1.0, 0.40, clamp(sStory1 + sStory2, 0.0, 1.0));
        // Radial contact shadow hugging Santianmen's stone arch voussoirs + dusty rose-terracotta chalk exfoliation on facade!
        float sArchR = length(vec2(vW.x, max(vW.y - 15.67, 0.0)));
        float sArchAo = mix(0.64, 1.0, smoothstep(2.05, 2.75, sArchR));
        float sLowerWeath = 1.0 - smoothstep(15.2, 16.7, vW.y);
        vec3 sDustyBase = vec3(dot(albedo, vec3(0.299, 0.587, 0.114))) * vec3(1.26, 0.78, 0.68);
        albedo = mix(albedo, sDustyBase, isSantianmen * 0.34);
        albedo = mix(albedo, vec3(0.46, 0.38, 0.34), isSantianmen * plasterPeel * (0.30 + 0.50 * sLowerWeath));
        albedo *= mix(1.0, sLowShade * sStoryShade * sArchAo, isSantianmen);

        // Deep dramatic architectural shadow on Foreground Ertianmen flank & courtyard walls in Shot B (dusty aged weathered terracotta!)
        float shotBMix = smoothstep(154.0, 162.0, -cameraPosition.z);
        float inFgArch = smoothstep(169.8, 170.8, nz) * (1.0 - smoothstep(172.4, 173.4, nz));
        float fgMood = mix(1.0, 0.16, inFgArch * shotBMix);
        albedo = mix(albedo, vec3(dot(albedo, vec3(0.299, 0.587, 0.114))) * vec3(1.16, 0.74, 0.64), inFgArch * shotBMix * 0.54);
        albedo = mix(albedo, vec3(0.38, 0.31, 0.28), inFgArch * shotBMix * plasterPeel * 0.34);

        vec3 L = normalize(vec3(-0.56, 0.66, 0.50));
        float ndl = max(dot(N, L), 0.0);
        float wrapNdl = clamp((dot(N, L) + 0.34) / 1.34, 0.0, 1.0);
        vec3 skyFill = vec3(0.26, 0.30, 0.34) * (0.50 + 0.50 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));

        // STRONG GRAZING MORNING SUNLIGHT slashing diagonally onto Shot A's weathered right gallery terracotta wall!
        float gallerySunGrad = 1.0 - smoothstep(130.0, 159.0, nz);
        float gallerySunBand = smoothstep(0.32, 1.45, relY) * smoothstep(0.85, 2.35, eaveDist);
        float rightSunBoost = 0.88 + 1.08 * (0.45 + 0.55 * gallerySunGrad) * gallerySunBand;
        vec3 sunCol = mix(vec3(1.04, 0.92, 0.78), vec3(1.36, 1.06, 0.76), isRightGallery * 0.72);
        vec3 lightAcc = (skyFill * 0.52 + sunCol * (ndl * 0.64 + wrapNdl * 0.36) * mix(0.82, rightSunBoost, isRightGallery)) * fgMood;

        // Crisp focused warm amber-orange lantern firelight pools on BOTH Ertianmen shadowed piers & Santianmen wall sconces!
        vec3 eL = vW - vec3(-3.04, 14.12, -170.56);
        vec3 eR = vW - vec3( 3.04, 14.12, -170.56);
        float eGlow = (exp(-dot(eL, eL) * 1.45) + exp(-dot(eR, eR) * 1.45)) * 0.96
                    + (1.0 / (1.0 + dot(eL, eL) * 5.2) + 1.0 / (1.0 + dot(eR, eR) * 5.2)) * 0.62;
        vec3 sL = vW - vec3(-3.84, 18.25, -182.96);
        vec3 sR = vW - vec3( 3.84, 18.25, -182.96);
        float sGlow = (exp(-dot(sL, sL) * 2.35) + exp(-dot(sR, sR) * 2.35)) * 0.94
                    + (1.0 / (1.0 + dot(sL, sL) * 6.5) + 1.0 / (1.0 + dot(sR, sR) * 6.5)) * 0.55;
        vec3 g1 = vW - vec3(5.55, 12.65, -143.8);
        vec3 g2 = vW - vec3(5.55, 12.65, -152.6);
        vec3 g3 = vW - vec3(5.55, 12.85, -153.8);
        vec3 g4 = vW - vec3(5.55, 12.85, -159.2);
        float gGlow = (1.0 / (1.0 + dot(g1, g1) * 1.65) + 1.0 / (1.0 + dot(g2, g2) * 1.65)
                     + 1.0 / (1.0 + dot(g3, g3) * 1.65) + 1.0 / (1.0 + dot(g4, g4) * 1.65)) * 0.85;
        lightAcc += vec3(1.75, 0.68, 0.12) * (eGlow + sGlow + gGlow);

        vec3 col = albedo * lightAcc;
        float dist = length(cameraPosition - vW);
        float stairWarmZone = smoothstep(174.5, 184.0, nz) * shotBMix;
        float effDensity = min(uFogDensity, mix(0.0040, 0.0048, stairWarmZone));
        float fd = effDensity * dist;
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.28);
        vec3 mistCol = mix(uFogColor, vec3(0.94, 0.88, 0.76), stairWarmZone * 0.75);
        col = mix(col, mistCol, fogF);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3CrimsonWallMat);

  // Authentic Deep Satin Ming Jade-Peacock Glazed Ceramic Barrel Tiles (琉璃瓦 — rich antique emerald-teal, ZERO bright sky-blue/pink ridge glare!)
  const act3PeacockTileMat = new THREE.MeshPhysicalMaterial({
    map: tileStd?.map ?? null,
    normalMap: tileStd?.normalMap ?? null,
    normalScale: new THREE.Vector2(1.9, 1.9),
    roughnessMap: tileStd?.roughnessMap ?? null,
    color: 0x4aa8a1,
    emissive: new THREE.Color(0x062726),
    emissiveIntensity: 0.22,
    roughness: 0.32,
    metalness: 0.03,
    clearcoat: 0.38,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.3,
  });
  act3PeacockTileMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vAct3TileW;\nvarying vec3 vAct3TileN;',
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vAct3TileN = normalize(mat3(modelMatrix) * objectNormal);`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vAct3TileW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vAct3TileW;\nvarying vec3 vAct3TileN;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 ptV = normalize(cameraPosition - vAct3TileW);
         vec3 ptN = normalize(vAct3TileN);
         float ptNdv = clamp(abs(dot(ptN, ptV)), 0.0, 1.0);
         float ptOm = max(1.0 - ptNdv, 0.0001);
         float ptFres = ptOm * ptOm;
         float ptUp = smoothstep(0.12, 0.85, ptN.y);
         // Restrain grazing cyan sheen on Shot B shadowed foreground low walls & Shot A glancing gallery roof ridge!
         float ptNz = -vAct3TileW.z;
         float inFgLowWall = smoothstep(168.5, 170.0, ptNz) * (1.0 - smoothstep(172.8, 174.2, ptNz))
                           * (1.0 - smoothstep(14.3, 15.2, vAct3TileW.y)) * smoothstep(154.0, 162.0, -cameraPosition.z);
         float inGalRoof = smoothstep(4.6, 5.2, vAct3TileW.x) * (1.0 - smoothstep(161.0, 163.0, ptNz));
         float tileSheen = (1.0 - inFgLowWall * 0.72) * (1.0 - inGalRoof * 0.58);
         totalEmissiveRadiance += vec3(0.05, 0.24, 0.23) * (ptUp * (0.18 + 0.12 * ptFres)) * tileSheen;`,
      );
  };
  act3PeacockTileMat.customProgramCacheKey = () => 'wudang_act3_peacock_tile_v8_s3b';

  // Deep Shadowed Dark-Walnut Ming Eave Timber & Procedural 3D Rafter-Rib Soffit Shader (ZERO flat bright tan boards!)
  const act3WarmSoffitMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0044 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;

      float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN);
        float grain = wNoise(vec2(vW.z * 11.0 + vW.x * 8.0, vW.y * 28.0)) * 0.65
                    + wNoise(vec2(vW.z * 26.0, vW.y * 6.0)) * 0.35;
        // Deep dark shadowed Ming roasted walnut timber (#25150c — eliminates bright flat tan plastic eaves!)
        vec3 deepShadowBay = vec3(0.022, 0.014, 0.010);
        vec3 darkWalnut = mix(vec3(0.052, 0.030, 0.016), vec3(0.115, 0.068, 0.036), grain);

        // Crisp procedural 3D eave rafter-rib shadow rhythm on downward-facing roof soffits (matches gallery & Xieshan eaves!)
        float isUnderside = smoothstep(0.18, 0.72, -N.y);
        float alongGallery = step(4.0, vW.x);
        float ribCoord = mix(vW.x, vW.z, alongGallery);
        float rafterRib = smoothstep(0.24, 0.76, sin(ribCoord * 21.0) * 0.5 + 0.5);
        float purlinBand = smoothstep(0.32, 0.80, sin((vW.x + vW.z) * 6.5) * 0.5 + 0.5);
        // Subtle aged Ming teal-gold caihua accent tucked deep into shadowed eave soffit bays
        vec3 caihuaHint = vec3(0.032, 0.064, 0.058) * (1.0 - rafterRib) * purlinBand * isUnderside;
        vec3 baseWood = mix(darkWalnut, mix(deepShadowBay, darkWalnut * 0.92, rafterRib), isUnderside * 0.86) + caihuaHint;

        vec3 L = normalize(vec3(-0.56, 0.68, 0.48));
        float ndl = max(dot(N, L), 0.0);
        float wrap = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
        // Deep atmospheric under-eave shadow with restrained warm stone bounce ONLY on rafter ribs
        float underOcclusion = mix(1.0, 0.44 + 0.36 * rafterRib, isUnderside);
        vec3 lit = baseWood * (vec3(0.36, 0.31, 0.26)
                 + vec3(1.04, 0.86, 0.64) * (ndl * 0.58 + wrap * 0.42) * 0.76) * underOcclusion;

        float dist = length(cameraPosition - vW);
        float effD = min(uFogDensity, 0.0048);
        float fd = effD * dist;
        vec3 col = mix(lit, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.26));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3WarmSoffitMat);
  const act3PeacockEaveMats = [act3PeacockTileMat, act3WarmSoffitMat] as const;

  // Dark Oxidized Antique Ming Bronze Censer Shader (warm bronze/verdigris patina — 100% ZERO purple/violet reflection!)
  const act3CenserBronzeMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0044 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vL;
      void main() {
        vL = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vL;

      float bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(bHash(i), bHash(i + vec2(1.0, 0.0)), f.x),
          mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float p1 = bNoise(vW.xy * 12.5 + vW.z * 9.0);
        float p2 = bNoise(vW.xz * 28.0 + vec2(3.1, 5.7));
        float pit = bNoise(vW.xy * 64.0 + vW.z * 48.0);
        float pat = p1 * 0.56 + p2 * 0.30 + pit * 0.14;

        // Authentic pitted dark-charcoal antique Ming bronze + soot patina + subtle verdigris (less brassy gold!)
        vec3 darkCharcoalBronze = vec3(0.028, 0.024, 0.019);
        vec3 agedBronze = vec3(0.095, 0.074, 0.044);
        vec3 verdigris = vec3(0.042, 0.074, 0.060);
        vec3 albedo = mix(darkCharcoalBronze, agedBronze, pat);
        // Subtle dark pitted bronze aging & upward verdigris patina
        albedo *= mix(0.68, 1.08, smoothstep(0.20, 0.80, pit));
        float verdMask = smoothstep(0.54, 0.86, p2) * smoothstep(-0.30, 0.72, N.y);
        albedo = mix(albedo, verdigris, verdMask * 0.46);

        vec3 L1 = normalize(vec3(-0.54, 0.72, 0.44));
        vec3 L2 = normalize(vec3(0.42, 0.35, 0.84));
        float ndl1 = max(dot(N, L1), 0.0);
        float ndl2 = max(dot(N, L2), 0.0);
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);
        float spec1 = pow(max(dot(N, H1), 0.0001), 22.0);
        float spec2 = pow(max(dot(N, H2), 0.0001), 16.0);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0001), 3.0);

        // Deep pitted antique charcoal-bronze body + restrained burnished bronze rim highlight (ZERO brassy yellow!)
        vec3 ambient = vec3(0.20, 0.19, 0.16) * (0.48 + 0.52 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = albedo * (ambient + vec3(1.18, 0.98, 0.68) * ndl1 + vec3(0.48, 0.42, 0.34) * ndl2)
                 + vec3(0.62, 0.50, 0.30) * (spec1 * 0.34 + spec2 * 0.14) * (0.65 + 0.35 * pit)
                 + vec3(0.32, 0.28, 0.20) * fres * 0.28;

        float dist = length(cameraPosition - vW);
        float effD = min(uFogDensity, 0.0040);
        float fd = effD * dist * 0.75;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.18));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3CenserBronzeMat);

  // Carved Weathered Mossy Charcoal-Grey Yuan Limestone Dragon Shader (high-contrast chiseled sculptural relief!)
  const act3DragonStoneMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0044 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;

      float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float dNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(dHash(i), dHash(i + vec2(1.0, 0.0)), f.x),
          mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float grain = dNoise(vW.xy * 13.0 + vW.z * 10.0) * 0.56
                    + dNoise(vW.yz * 32.0 + vec2(4.2, 1.9)) * 0.44;
        float chisel = dNoise(vW.xy * 52.0 + vW.z * 38.0);
        // Deep weathered charcoal-grey Yuan carved limestone with strong sculptural crevice contrast & mountain moss!
        vec3 creviceStone = vec3(0.075, 0.082, 0.078);
        vec3 ridgeStone = vec3(0.265, 0.265, 0.240);
        vec3 baseStone = mix(creviceStone, ridgeStone, grain) * (0.82 + 0.34 * chisel);
        float underCavity = smoothstep(-0.65, 0.42, N.y);
        baseStone *= mix(0.46, 1.08, underCavity);
        float mossMask = smoothstep(0.32, 0.82, N.y) * smoothstep(0.46, 0.80, dNoise(vW.xz * 7.5 + vW.y * 2.0));
        baseStone = mix(baseStone, vec3(0.072, 0.135, 0.062), mossMask * 0.58);

        // Crisp raking sunlight from upper-left + sharp canyon sky rim carving Yuan dragon scales, snout, brow & antlers!
        vec3 Lkey = normalize(vec3(-0.68, 0.60, 0.42));
        vec3 Lfront = normalize(vec3(0.32, 0.26, 0.91));
        float ndl = max(dot(N, Lkey), 0.0);
        float wrap = clamp((dot(N, Lkey) + 0.14) / 1.14, 0.0, 1.0);
        float fill = max(dot(N, Lfront), 0.0);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float rim = pow(max(1.0 - ndv, 0.0001), 2.0) * smoothstep(-0.12, 0.85, N.y + 0.38);

        vec3 ambient = mix(vec3(0.08, 0.09, 0.09), vec3(0.24, 0.25, 0.23), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = baseStone * (ambient * 0.62 + vec3(1.42, 1.26, 1.02) * (ndl * 0.88 + wrap * 0.12) + vec3(0.38, 0.36, 0.33) * fill * 0.36)
                 + vec3(0.66, 0.64, 0.58) * rim * 0.58;

        float dist = length(cameraPosition - vW);
        float effD = min(uFogDensity, 0.0040);
        float fd = effD * dist * 0.75;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.18));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3DragonStoneMat);

  // Dark oxidized antique temple bronze (rich weathered dark antique gold — ZERO bright yellow candy beads!)
  const act3AntiqueBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x4f3e24,
    roughness: 0.5,
    metalness: 0.62,
    envMapIntensity: 0.34,
  });

  // Matte forged charcoal wrought iron for lantern brackets & dark timber hardware (ZERO stark blue-navy reflection!)
  const act3IronMat = new THREE.MeshStandardMaterial({
    color: 0x1b1714,
    roughness: 0.68,
    metalness: 0.38,
    envMapIntensity: 0.2,
  });

  // Matte oxidized antique bronze for Shot B open gate studs, edge frames & lion-head ring knockers (ZERO shiny yellow balls, ZERO navy edge!)
  const act3DoorBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x382c1f,
    roughness: 0.62,
    metalness: 0.48,
    envMapIntensity: 0.26,
  });

  // Sun-Faded Aged Ming Dark-Oxblood Timber Door Shader (weathered dry lacquer planks + wood grain + focused amber lantern glow!)
  const act3DoorWoodMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0044 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;

      float dwHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float dwNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(dwHash(i), dwHash(i + vec2(1.0, 0.0)), f.x),
          mix(dwHash(i + vec2(0.0, 1.0)), dwHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN);
        // Deep weathered vertical timber grain + recessed plank seams + aged flaking oxblood lacquer
        float woodGrain = dwNoise(vec2(vW.z * 42.0 + vW.x * 16.0, vW.y * 3.8)) * 0.56
                        + dwNoise(vec2(vW.z * 96.0, vW.y * 10.5)) * 0.44;
        float plankF = fract(vW.z * 4.25);
        float plankSeam = smoothstep(0.0, 0.08, plankF) * smoothstep(0.0, 0.08, 1.0 - plankF);
        float plankVar = dwHash(vec2(floor(vW.z * 4.25), 3.1));
        float wear = dwNoise(vec2(vW.z * 7.5, vW.y * 2.4));

        // Authentic sun-faded weathered Ming dark oxblood-mahogany timber (ZERO bright orange-red!)
        vec3 oxbloodDark = vec3(0.072, 0.024, 0.020);
        vec3 oxbloodMid = vec3(0.148, 0.048, 0.036);
        vec3 weatheredWood = mix(oxbloodDark, oxbloodMid, woodGrain) * (0.82 + 0.30 * plankVar);
        vec3 dustyTimber = vec3(0.092, 0.064, 0.048);
        vec3 albedo = mix(weatheredWood, dustyTimber, smoothstep(0.56, 0.88, wear * 0.62 + woodGrain * 0.38) * 0.48);
        albedo *= mix(0.45, 1.0, plankSeam);
        float botDamp = 1.0 - smoothstep(11.30, 12.65, vW.y);
        albedo *= mix(1.0, 0.54, botDamp * 0.72);

        vec3 L = normalize(vec3(-0.42, 0.56, 0.70));
        float ndl = max(dot(N, L), 0.0);
        vec3 lightAcc = vec3(0.22, 0.21, 0.21) + vec3(0.76, 0.66, 0.52) * ndl * 0.48;

        // Focused warm amber candle-lantern light pool spilling across shadowed open timber doors!
        vec3 dL = vW - vec3(-3.04, 14.12, -170.56);
        vec3 dR = vW - vec3( 3.04, 14.12, -170.56);
        float glow = (exp(-dot(dL, dL) * 0.72) + exp(-dot(dR, dR) * 0.72)) * 1.15;
        // Subtle warm golden sunlight bounce reflecting upward from foreground sunlit threshold flagstones
        float bounce = (1.0 - smoothstep(11.3, 13.8, vW.y)) * 0.32;
        lightAcc += vec3(1.54, 0.76, 0.18) * glow + vec3(0.92, 0.74, 0.46) * bounce;

        vec3 col = albedo * lightAcc;
        float dist = length(cameraPosition - vW);
        float fd = min(uFogDensity, 0.0044) * dist;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.20));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3DoorWoodMat);

  // Warm Glowing Candle-Heart Palace Lantern Glass Shader (incandescent candle center -> rich burnt-amber edges, NEVER flat cream box!)
  const act3WarmLanternCoreMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    toneMapped: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN);
        float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
        float dy = (vUv.y - 0.44) * 2.0;
        float candleHeart = exp(-(dy * dy) * 3.8) * (0.45 + 0.55 * pow(max(facing, 0.0001), 1.4));
        vec3 edgeAmber = vec3(0.86, 0.32, 0.04);
        vec3 midGold = vec3(1.42, 0.78, 0.20);
        vec3 hotFlame = vec3(1.96, 1.54, 0.76);
        vec3 col = mix(edgeAmber, midGold, smoothstep(0.08, 0.62, candleHeart));
        col = mix(col, hotFlame, smoothstep(0.58, 0.96, candleHeart));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Polychrome Ming HeXi Caihua dragon frieze (hydrated lazily via ensureAct3CraftTexturesLoaded!)
  const act3CaihuaMat = new THREE.MeshStandardMaterial({
    map: caihuaFallbackDiff,
    color: 0xd8d2c6,
    emissive: new THREE.Color(0x162228),
    emissiveIntensity: 0.22,
    roughness: 0.64,
    metalness: 0.08,
    envMapIntensity: 0.45,
  });

  const deferredTexLoader =
    typeof document !== 'undefined' && typeof document.createElementNS === 'function'
      ? new THREE.TextureLoader()
      : null;
  const deferredTexCache = new Map<string, DeferredTexCacheEntry>();

  function loadDeferredTex(
    url: string,
    {
      srgb = true,
      wrapS = THREE.ClampToEdgeWrapping,
      wrapT = THREE.ClampToEdgeWrapping,
      anisotropy = 4,
    }: DeferredTexOptions = {},
    onReady?: (tex: THREE.Texture) => void,
  ): void {
    if (!deferredTexLoader) return;
    const key = `${url}|${srgb ? 1 : 0}|${wrapS}|${wrapT}`;
    let entry = deferredTexCache.get(key);
    if (entry) {
      if (entry.tex) {
        onReady?.(entry.tex);
      } else if (onReady) {
        entry.listeners.push(onReady);
      }
      return;
    }
    entry = { tex: null, listeners: onReady ? [onReady] : [] };
    deferredTexCache.set(key, entry);
    deferredTexLoader.load(
      url,
      (tex) => {
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = wrapS;
        tex.wrapT = wrapT;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        entry.tex = tex;
        notifySanctuaryWarmup(tex);
        for (const fn of entry.listeners) fn(tex);
        entry.listeners.length = 0;
      },
      undefined,
      () => {
        entry.listeners.length = 0;
        if (deferredTexCache.get(key) === entry) deferredTexCache.delete(key);
      },
    );
  }

  // Optional fallback cloud texture bindings (only triggered when skyAssets were not supplied)
  const hasProvidedPuffs = Boolean(skyAssets.cloudPuffTexs && skyAssets.cloudPuffTexs.length >= 4);
  const hasProvidedCloudSea = Boolean(skyAssets.cloudSeaRealTex);
  const puffTexs: THREE.Texture[] = hasProvidedPuffs
    ? [...(skyAssets.cloudPuffTexs ?? [])]
    : [cloudFallbackTex, cloudFallbackTex, cloudFallbackTex, cloudFallbackTex];
  const realCloudSeaTex: THREE.Texture = skyAssets.cloudSeaRealTex ?? cloudFallbackTex;
  const fallbackPuffUniforms: [
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
  ] = [[], [], [], []];
  const fallbackCloudSeaUniforms: Array<THREE.IUniform<THREE.Texture>> = [];
  let cloudFallbacksTriggered = hasProvidedPuffs && hasProvidedCloudSea;

  function registerPuffUniform(
    idx: number,
    uniformObj?: THREE.IUniform<THREE.Texture> | null,
  ): void {
    if (!hasProvidedPuffs && uniformObj) {
      const bucket = fallbackPuffUniforms[((idx % 4) + 4) % 4];
      bucket?.push(uniformObj);
    }
  }

  function registerCloudSeaUniform(uniformObj?: THREE.IUniform<THREE.Texture> | null): void {
    if (!hasProvidedCloudSea && uniformObj) {
      fallbackCloudSeaUniforms.push(uniformObj);
    }
  }

  function ensureCloudFallbacksLoaded(): void {
    if (cloudFallbacksTriggered) return;
    cloudFallbacksTriggered = true;
    if (!hasProvidedPuffs) {
      for (let i = 0; i < 4; i++) {
        loadDeferredTex(`/real_v7/skies/cloud_puff_${i + 1}.webp`, { srgb: true }, (tex) => {
          puffTexs[i] = tex;
          const list = fallbackPuffUniforms[i];
          if (!list) return;
          for (const u of list) u.value = tex;
        });
      }
    }
    if (!hasProvidedCloudSea) {
      loadDeferredTex(
        '/real_v7/skies/cloud_sea_real.webp',
        {
          srgb: true,
          wrapS: THREE.RepeatWrapping,
          wrapT: THREE.RepeatWrapping,
        },
        (tex) => {
          for (const u of fallbackCloudSeaUniforms) u.value = tex;
        },
      );
    }
  }

  /* --------------------------------------------------------------------------
     Helper: Song Shanshui Sculpted Wudang Quartzite Karst Cliff Shader & Builder
     Shared 1024px domain-warped Wudang blue-grey quartzite albedo + Scharr triplanar normal map
     & sharp ax-cut Song 斧劈皴 faceted rock spires harmonized 1:1 with Act 2 Zixiao Floating Island!
     -------------------------------------------------------------------------- */
  const karstCliffMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDawnMix: { value: 0 },
      uRockMap: { value: rockFallbackDiff },
      uRockNor: { value: rockFallbackNor },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
      uSunDir: { value: new THREE.Vector3(0.36, 0.68, 0.64).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta; // x = crevice AO, y = moss crevice mask, z = root mist dissolve
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;
      void main() {
        vMeta = aMeta;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawnMix;
      uniform sampler2D uRockMap;
      uniform sampler2D uRockNor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;

      float kHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float kNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(kHash(i), kHash(i + vec2(1.0, 0.0)), f.x),
                   mix(kHash(i + vec2(0.0, 1.0)), kHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        // Crisp Song 斧劈皴 chiseled angular rock facet normals + world-space triplanar Scharr normal relief!
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        vec3 an2 = an * an;
        vec3 tw = an2 * an2 * an;
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        float rs = 0.22;
        vec3 rockTex = vec3(0.0);
        vec3 worldPerturb = vec3(0.0);
        if (tw.x > 0.02) {
          vec2 uvX = vW.zy * rs;
          rockTex += texture2D(uRockMap, uvX).rgb * tw.x;
          vec3 nX = texture2D(uRockNor, uvX).rgb * 2.0 - 1.0;
          worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
        }
        if (tw.y > 0.02) {
          vec2 uvY = vW.xz * rs;
          rockTex += texture2D(uRockMap, uvY).rgb * tw.y;
          vec3 nY = texture2D(uRockNor, uvY).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
        }
        if (tw.z > 0.02) {
          vec2 uvZ = vW.xy * rs;
          rockTex += texture2D(uRockMap, uvZ).rgb * tw.z;
          vec3 nZ = texture2D(uRockNor, uvZ).rgb * 2.0 - 1.0;
          worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
        }
        vec3 N = normalize(N0 + worldPerturb * 0.64);

        vec3 L = normalize(uSunDir);
        float ndl = max(dot(N, L), 0.0);
        float wrapNdl = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
        float hemi = 0.44 + 0.56 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

        // Non-periodic macro Song ink variation breaking UV repetition cleanly across tall karst faces
        float cMacro = kNoise(vW.xz * 0.16 + vW.y * 0.11);
        float cMid = kNoise(vec2(vW.x * 0.55 - vW.z * 0.42, vW.y * 0.65));
        float cAo = clamp(vMeta.x, 0.20, 1.0);

        // Sunlit warm weathered limestone-granite cliffs with subtle olive-jade ledge moss
        vec3 rockTint = mix(vec3(0.56, 0.57, 0.54), vec3(0.76, 0.74, 0.68), cMacro * 0.58 + cMid * 0.42);
        vec3 rockAlbedo = rockTex * rockTint * (0.44 + 0.62 * cAo);
        // Crisp warm morning mineral rim-catchlight on sunlit upward cliff facets
        float upLit = smoothstep(0.35, 0.88, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(1.10, 1.10, 1.04) + vec3(0.010, 0.010, 0.008), upLit * 0.34);
        // Deep cool ink-slate overhang shading on downward crags
        float underFace = 1.0 - smoothstep(-0.65, 0.05, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(0.48, 0.54, 0.56), underFace * 0.52);

        // Rich emerald-olive cliff moss tucked into sunlit upper rock ledges
        float slopeShelf = smoothstep(0.48, 0.86, N.y);
        float mossMask = clamp(vMeta.y, 0.0, 1.0) * slopeShelf * smoothstep(0.36, 0.76, cMacro);
        rockAlbedo = mix(rockAlbedo, vec3(0.07, 0.14, 0.065) * (0.68 + 0.48 * cAo), mossMask * 0.58);

        vec3 skyCol = mix(vec3(0.42, 0.52, 0.60), uFogColor * 0.90, 0.48);
        skyCol = mix(skyCol, vec3(0.68, 0.56, 0.46), uDawnMix * 0.36);
        vec3 sunCol = mix(vec3(1.16, 1.08, 0.96), vec3(1.32, 1.02, 0.72), uDawnMix * 0.70);
        vec3 col = rockAlbedo * (skyCol * hemi * 0.82 + sunCol * (ndl * 0.64 + wrapNdl * 0.36) * 1.08);

        // Linear-space distance fog + organic lower karst root dissolution into rolling cloud sea
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * 0.72;
        float distFog = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.78);
        float mistWave = 0.5 + 0.5 * sin(vW.x * 0.24 - uTime * 0.14 + vW.z * 0.20);
        float rootMist = smoothstep(0.12, 0.96, vMeta.z + (mistWave - 0.5) * 0.22 * vMeta.z);
        vec3 cloudCol = mix(uFogColor * 0.90, vec3(0.84, 0.89, 0.94), 0.42);

        col = mix(col, uFogColor, distFog);
        col = mix(col, cloudCol, rootMist * 0.94);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(karstCliffMat);

  // Lazy cached loader for Blender-sculpted curved Ming Xieshan roof GLB (ZERO cold-start network load!)
  let xieshanRoofKit: MingXieshanRoofKit | null = null;
  let xieshanLoadStarted = false;
  const xieshanListeners: Array<(kit: MingXieshanRoofKit) => void> = [];

  function onMingXieshanRoofReady(cb: (kit: MingXieshanRoofKit) => void): void {
    if (xieshanRoofKit) {
      cb(xieshanRoofKit);
      return;
    }
    xieshanListeners.push(cb);
  }

  let act3CraftTexTriggered = false;
  function ensureAct3CraftTexturesLoaded(): void {
    if (act3CraftTexTriggered) return;
    act3CraftTexTriggered = true;
    loadDeferredTex(
      '/pbr/baked/ming_hexi_caihua.webp',
      {
        srgb: true,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
      },
      (tex) => {
        tex.repeat.set(2.5, 1);
        act3CaihuaMat.map = tex;
        act3CaihuaMat.needsUpdate = true;
      },
    );
    if (!xieshanLoadStarted && typeof window !== 'undefined') {
      const proto = window.location?.protocol ?? '';
      if (proto === 'http:' || proto === 'https:') {
        xieshanLoadStarted = true;
        const loader = createWudangGltfLoader();
        loader.load(
          '/models/ming_xieshan_roof.glb',
          (gltf) => {
            const sc = gltf?.scene;
            if (!sc) return;
            sc.updateMatrixWorld(true);
            let tiles: MingXieshanRoofPart | null = null;
            let timber: MingXieshanRoofPart | null = null;
            let bronze: MingXieshanRoofPart | null = null;
            sc.traverse((o) => {
              if (!(o instanceof THREE.Mesh)) return;
              const matName = Array.isArray(o.material)
                ? (o.material[0]?.name ?? '')
                : (o.material?.name ?? '');
              const tag = `${o.name} ${o.parent?.name ?? ''} ${matName}`;
              // Preserve quantized KHR_mesh_quantization node matrix intact on GPU (NEVER write floats into Uint16 attributes!)
              const part: MingXieshanRoofPart = {
                geometry: o.geometry,
                matrix: o.matrixWorld.clone(),
              };
              if (tag.includes('Tiles')) tiles = part;
              else if (tag.includes('Timber')) timber = part;
              else if (tag.includes('Bronze')) bronze = part;
            });
            if (tiles && timber && bronze) {
              xieshanRoofKit = { tiles, timber, bronze };
              const q = xieshanListeners.splice(0, xieshanListeners.length);
              for (const fn of q) fn(xieshanRoofKit);
            }
          },
          undefined,
          () => {},
        );
      }
    }
  }

  let karstTexTriggered = false;
  function ensureKarstTexturesLoaded(): void {
    if (karstTexTriggered) return;
    karstTexTriggered = true;
    loadDeferredTex(
      '/pbr/wudang_quartzite_diff.jpg',
      {
        srgb: true,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      },
      (tex) => {
        if (karstCliffMat.uniforms.uRockMap) {
          karstCliffMat.uniforms.uRockMap.value = tex;
        }
      },
    );
    loadDeferredTex(
      '/pbr/wudang_quartzite_nor.jpg',
      {
        srgb: false,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      },
      (tex) => {
        if (karstCliffMat.uniforms.uRockNor) {
          karstCliffMat.uniforms.uRockNor.value = tex;
        }
      },
    );
  }

  function buildSculptedKarstCragGeometry({
    cx,
    cz,
    rx,
    rz,
    yTop,
    yBot,
    segs = 16,
    tiers = 10,
    seed = 1.0,
    taperPow = 0.98,
    rectPow = 2.0,
    skewX = 0,
    skewZ = 0,
  }: KarstCragSpec): THREE.BufferGeometry {
    const h = Math.max(0.5, yTop - yBot);
    // Crisp Song 斧劈皴 angular rock prism facets (14-16 uneven polygonal faces instead of smooth 26-seg drums!)
    const effSegs = Math.max(12, Math.min(16, segs));
    const azFacets: Array<{ readonly ang: number; readonly rib: number }> = [];
    for (let s = 0; s < effSegs; s++) {
      const baseAng = (s / effSegs) * Math.PI * 2;
      const ang = baseAng + 0.24 * ((Math.PI * 2) / effSegs) * Math.sin(s * 2.7 + seed * 3.1);
      // Sharp triangular-wave columnar rock ribs & vertical cleft notches (bounded cleanly!)
      const r3 =
        1.0 -
        2.0 * Math.abs((((((ang * 3.0) / (Math.PI * 2) + seed * 0.31) % 1.0) + 1.0) % 1.0) - 0.5);
      const r5 =
        1.0 -
        2.0 * Math.abs((((((ang * 5.0) / (Math.PI * 2) - seed * 0.47) % 1.0) + 1.0) % 1.0) - 0.5);
      const notch = Math.pow(Math.max(0.0, Math.sin(ang * 4.0 + seed * 1.7)), 4.0);
      const rib = 1.0 + 0.16 * r3 + 0.11 * r5 - 0.18 * notch;
      azFacets.push({ ang, rib });
    }

    const ringPts: number[][] = [];
    const ringMeta: number[][] = [];
    for (let ti = 0; ti <= tiers; ti++) {
      const t = ti / tiers;
      const yBase = yTop - h * Math.pow(t, 1.02);
      const crownIn = ti === 0 ? 0.64 : ti === 1 ? 0.88 : 1.0;
      const brow = 0.1 * Math.sin(Math.min(1.0, t / 0.38) * Math.PI);
      const shelf =
        0.11 * Math.tanh(Math.sin(t * Math.PI * 4.8 + seed * 0.7) * 3.6) * (1.0 - t * 0.42);
      const radScale =
        ti === 0
          ? crownIn
          : Math.max(0.12, (0.16 + 0.82 * Math.pow(1.0 - t, taperPow)) * crownIn + brow + shelf);
      const pts: number[] = [];
      const metas: number[] = [];
      for (let s = 0; s < effSegs; s++) {
        const facet = azFacets[s]!;
        const { ang, rib } = facet;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const pExp = 2.0 + (rectPow - 2.0) * Math.max(0, 1.0 - t * 1.55);
        const den = Math.pow(
          Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp),
          1.0 / pExp,
        );
        const ux = ca / Math.max(1e-4, den);
        const uz = sa / Math.max(1e-4, den);
        // Ridged geological displacement strictly bounded (max <= 1.12x) for exact walkway & gate clearance!
        const rN =
          1.0 -
          Math.abs(
            Math.sin((cx + ux * rx) * 0.54 + seed + yBase * 0.78) *
              Math.cos((cz + uz * rz) * 0.54 - seed),
          );
        const n = rN * rN * 2.0 - 1.0;
        const amp = ti === 0 ? 0.05 : 0.18 * Math.sin(t * Math.PI * 0.9 + 0.14);
        const radialF = Math.min(1.12, Math.max(0.1, radScale * rib * (1.0 + n * amp)));
        const wx = cx + ux * rx * radialF + skewX * Math.pow(t, 1.3);
        const wz = cz + uz * rz * radialF + skewZ * Math.pow(t, 1.3);
        const crownDrop =
          ti === 0 ? 0.14 + 0.2 * (0.5 + 0.5 * Math.sin(ang * 3.0 + seed * 1.3)) : 0;
        const wy = Math.min(
          yTop,
          yBase - crownDrop + (ti === 0 || ti === tiers ? 0 : n * 0.28 * Math.sin(t * Math.PI)),
        );
        pts.push(wx, wy, wz);
        const ao = THREE.MathUtils.clamp(0.42 + (1.0 - t) * 0.34 + n * 0.26, 0.2, 1.0);
        const moss = ti <= 2 ? THREE.MathUtils.clamp(0.56 + n * 0.36, 0, 0.85) : 0.0;
        const mistRaw = THREE.MathUtils.clamp((t - 0.52) / 0.46, 0, 1);
        const mist = mistRaw * mistRaw * (3.0 - 2.0 * mistRaw);
        metas.push(ao, moss, mist);
      }
      ringPts.push(pts);
      ringMeta.push(metas);
    }

    const pos: number[] = [];
    const meta: number[] = [];
    type Vec3TupleMutable = [number, number, number];
    const pushTri = (
      a: Vec3TupleMutable,
      b: Vec3TupleMutable,
      c: Vec3TupleMutable,
      ma: Vec3TupleMutable,
      mb: Vec3TupleMutable,
      mc: Vec3TupleMutable,
    ): void => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      meta.push(ma[0], ma[1], ma[2], mb[0], mb[1], mb[2], mc[0], mc[1], mc[2]);
    };
    const gp = (ti: number, s: number): Vec3TupleMutable => {
      const ring = ringPts[ti]!;
      return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
    };
    const gm = (ti: number, s: number): Vec3TupleMutable => {
      const ring = ringMeta[ti]!;
      return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
    };

    for (let ti = 0; ti < tiers; ti++) {
      for (let s = 0; s < effSegs; s++) {
        const sn = (s + 1) % effSegs;
        const p00 = gp(ti, s);
        const p10 = gp(ti + 1, s);
        const p11 = gp(ti + 1, sn);
        const p01 = gp(ti, sn);
        const m00 = gm(ti, s);
        const m10 = gm(ti + 1, s);
        const m11 = gm(ti + 1, sn);
        const m01 = gm(ti, sn);
        pushTri(p00, p01, p11, m00, m01, m11);
        pushTri(p00, p11, p10, m00, m11, m10);
      }
    }
    const topC: Vec3TupleMutable = [cx, yTop - 0.04, cz];
    const topM: Vec3TupleMutable = [0.72, 0.24, 0.0];
    const botC: Vec3TupleMutable = [cx + skewX, yBot - 0.35, cz + skewZ];
    const botM: Vec3TupleMutable = [0.28, 0.0, 1.0];
    for (let s = 0; s < effSegs; s++) {
      const sn = (s + 1) % effSegs;
      pushTri(topC, gp(0, sn), gp(0, s), topM, gm(0, sn), gm(0, s));
      pushTri(botC, gp(tiers, s), gp(tiers, sn), botM, gm(tiers, s), gm(tiers, sn));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function addSculptedKarstCrag(parent: THREE.Object3D, spec: KarstCragSpec): THREE.Mesh {
    const mesh = new THREE.Mesh(buildSculptedKarstCragGeometry(spec), karstCliffMat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    return mesh;
  }

  function addMergedKarstCrags(
    parent: THREE.Object3D,
    specs: readonly KarstCragSpec[],
  ): THREE.Mesh | null {
    if (specs.length === 0) return null;
    if (specs.length === 1) return addSculptedKarstCrag(parent, specs[0]!);
    const geos = specs.map((spec) => buildSculptedKarstCragGeometry(spec));
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) {
      let last: THREE.Mesh | null = null;
      for (const spec of specs) last = addSculptedKarstCrag(parent, spec);
      return last;
    }
    const mesh = new THREE.Mesh(merged, karstCliffMat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    return mesh;
  }

  /* --------------------------------------------------------------------------
     Helper: Clean Architectural Box Mesh Builder
     -------------------------------------------------------------------------- */
  function addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    { castShadow = false, receiveShadow = false, rotX = 0, rotY = 0, rotZ = 0 }: AddBoxOptions = {},
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    if (rotY) m.rotation.y = rotY;
    if (rotZ) m.rotation.z = rotZ;
    if (castShadow) m.castShadow = true;
    if (receiveShadow) m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* --------------------------------------------------------------------------
     Helper: Crisp Architectural Bronze Plaque (碑匾)
     -------------------------------------------------------------------------- */
  function makePlaqueMaterial(
    text: string,
    subText = '',
    {
      bg = '#1b2028',
      border = '#d4af6a',
      fg = '#f6f1e7',
      subFg = 'rgba(212,175,106,0.78)',
    }: PlaqueStyleOptions = {},
  ): THREE.Material {
    const W = 512;
    const H = 176;
    if (typeof document === 'undefined') return bronzeMat ?? darkBronzeMat;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return bronzeMat ?? darkBronzeMat;

    const paint = (): void => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${text.length > 4 ? 50 : 62}px "WudangSerif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif`;
      ctx.fillText(text, W * 0.5, subText ? H * 0.44 : H * 0.52);

      if (subText) {
        ctx.fillStyle = subFg;
        ctx.font = '500 20px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(subText, W * 0.5, H * 0.77);
      }
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = bsMaps?.diff?.anisotropy || 4;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          paint();
          tex.needsUpdate = true;
        })
        .catch(() => {});
    }

    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      roughness: 0.36,
      metalness: 0.45,
      emissive: new THREE.Color(0xc89a4a),
      emissiveIntensity: 0.24,
    });
  }

  /* --------------------------------------------------------------------------
     Helper: Minimalist Gallery Lantern / Low Bollard / Wall-Bracket Light (极简宫灯)
     -------------------------------------------------------------------------- */
  function buildMinimalLantern(
    x: number,
    y: number,
    z: number,
    scale = 1.0,
    onPost = false,
    wallMountSide = 0,
    parent: THREE.Object3D = root,
    wallFaceX?: number,
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const mountParts: THREE.Mesh[] = [];
    const pushMount = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      px: number,
      py: number,
      pz: number,
      rotZ = 0,
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      if (rotZ) m.rotation.z = rotZ;
      mountParts.push(m);
    };
    if (onPost) {
      pushMount(0.1 * scale, 1.05 * scale, 0.1 * scale, darkBronzeMat, 0, 0.52 * scale, 0);
    }
    const ly = onPost ? 1.16 * scale : 0;
    if (wallMountSide !== 0) {
      const targetWallX = wallFaceX ?? (wallMountSide > 0 ? 5.76 : -5.76);
      const wallX = targetWallX - x;
      const wallDir = Math.sign(wallMountSide);
      const reach = Math.abs(wallX);
      // Flush wall backplate spanning cleanly from lower brace (-0.28) to upper hook bar (+0.36)
      pushMount(
        0.04 * scale,
        0.72 * scale,
        0.14 * scale,
        darkBronzeMat,
        wallX - wallDir * 0.02 * scale,
        ly + 0.04 * scale,
        0,
      );
      // Upper hook arm supporting sculpted palace_lantern_frame crown (maxY = +0.366 * 1.05) cleanly above body
      pushMount(
        reach + 0.04 * scale,
        0.036 * scale,
        0.042 * scale,
        darkBronzeMat,
        wallX * 0.5,
        ly + 0.36 * scale,
        0,
      );
      // Lower brace arm cradling sculpted palace_lantern_frame base (minY = -0.295 * 1.05) without piercing core
      pushMount(
        reach + 0.02 * scale,
        0.028 * scale,
        0.036 * scale,
        gildedHairlineMat,
        wallX * 0.5,
        ly - 0.28 * scale,
        0,
      );
      // Compact diagonal wall strut tucked strictly near the backplate (never entering the lantern core!)
      const strutDx = reach * 0.45;
      const strutDy = 0.18 * scale;
      const braceLen = Math.hypot(strutDx, strutDy);
      pushMount(
        braceLen,
        0.022 * scale,
        0.026 * scale,
        darkBronzeMat,
        wallX - wallDir * strutDx * 0.5,
        ly + 0.27 * scale,
        0,
        -wallDir * Math.atan2(strutDy, strutDx),
      );
    }
    if (mountParts.length > 0) addMergedByMaterial(grp, mountParts);

    const headFallback = new THREE.Group();
    const headParts: THREE.Mesh[] = [];
    const capTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 * scale, 0.04 * scale, 0.28 * scale),
      darkBronzeMat,
    );
    capTop.position.set(0, ly + 0.16 * scale, 0);
    const coreBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * scale, 0.26 * scale, 0.18 * scale),
      amberLanternMat,
    );
    coreBox.position.set(0, ly, 0);
    const capBot = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.04 * scale, 0.24 * scale),
      gildedHairlineMat,
    );
    capBot.position.set(0, ly - 0.15 * scale, 0);
    headParts.push(capTop, coreBox, capBot);
    addMergedByMaterial(headFallback, headParts);
    grp.add(headFallback);
    freezeStaticSubtree(grp);

    onMingArchKitReady((kit) => {
      headFallback.visible = false;
      headFallback.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      headFallback.parent?.remove(headFallback);
      const sculpted = new THREE.Group();
      // palace_lantern_frame has minY = -0.295 -> seat bottom cleanly onto post top (1.045 * scale)
      sculpted.position.y = onPost ? 1.33 * scale : ly;
      sculpted.scale.setScalar(scale * 1.05);
      const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
      const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberLanternMat);
      sculpted.add(frameMesh, coreMesh);
      grp.add(sculpted);
      freezeStaticSubtree(sculpted);
    });
    parent.add(grp);
    return grp;
  }

  /* --------------------------------------------------------------------------
     Helper: Living Translucent Real-Photo Sanctuary Shader (通透雾融实景画境)
     Feathers edges softly into mountain atmosphere with living sunlight breath
     -------------------------------------------------------------------------- */
  function makePanoramicPhotoMat(
    tex: THREE.Texture,
    {
      flipX = false,
      edgeSoftX = 0.14,
      edgeSoftY = 0.1,
      topAlphaSoft = 0.24,
      warmTint = [1.03, 0.99, 0.94],
      fogScale = 0.32,
      opacity = 0.98,
      depthWrite = false,
      skyKeyStrength = 0.0,
      skyKeyMinY = 0.46,
      dawnGrade = 0.0,
      shadowLift = 0.0,
      cloudVeilNear = 0.0,
      cloudVeilFar = 0.0,
      cloudVeilFade = 0.0,
    }: PanoramicPhotoOptions = {},
  ): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite,
      side: flipX ? THREE.BackSide : THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0085 },
        uFogScale: { value: fogScale },
        uPulse: { value: 0.0 },
        uWarmTint: { value: new THREE.Vector3(warmTint[0], warmTint[1], warmTint[2]) },
        uEdgeSoft: { value: new THREE.Vector2(edgeSoftX, edgeSoftY) },
        uTopAlphaSoft: { value: topAlphaSoft },
        uOpacity: { value: opacity },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uSkyKeyStrength: { value: skyKeyStrength },
        uSkyKeyMinY: { value: skyKeyMinY },
        uDawnGrade: { value: dawnGrade },
        uShadowLift: { value: shadowLift },
        uCloudVeil: { value: new THREE.Vector3(cloudVeilNear, cloudVeilFar, cloudVeilFade) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uPulse;
        uniform vec3 uWarmTint;
        uniform vec2 uEdgeSoft;
        uniform float uTopAlphaSoft;
        uniform float uOpacity;
        uniform float uFlipX;
        uniform float uSkyKeyStrength;
        uniform float uSkyKeyMinY;
        uniform float uDawnGrade;
        uniform float uShadowLift;
        uniform vec3 uCloudVeil;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;

          // Subtle living morning sunlight breath across the real photograph
          float sweep = sin(uv.x * 3.14159 - uTime * 0.24 + uv.y * 1.1) * 0.5 + 0.5;
          vec3 col = tex * uWarmTint * (0.94 + 0.06 * sweep + uPulse * 0.10);

          // Film-grade Golden-Hour Dawn Color Harmonization (unifies overcast Golden Hall with twilight wings!)
          float lum = dot(tex, vec3(0.299, 0.587, 0.114));
          if (uDawnGrade > 0.01) {
            // Anchor pale stone base into warm twilight slate-bronze and kiss copper eaves with amber dawn gold
            vec3 dawnShadow = vec3(0.56, 0.50, 0.52);
            vec3 dawnLit = vec3(1.12, 0.88, 0.60);
            vec3 graded = col * mix(dawnShadow, dawnLit, smoothstep(0.16, 0.78, lum));
            // Gently ground lower stone terrace plinth toward reflection warmth so base never looks flash-lit
            float baseGround = 1.0 - smoothstep(0.0, 0.36, vUv.y);
            graded *= mix(vec3(1.0), vec3(0.84, 0.78, 0.70), baseGround * 0.45);
            col = mix(col, pow(max(graded, vec3(0.001)), vec3(1.08)), uDawnGrade);
          }
          if (uShadowLift > 0.005) {
            // Soft warm dawn valley mist lifting crushed black mountain silhouettes into unified 136° panorama
            float darkMask = 1.0 - smoothstep(0.04, 0.34, lum);
            float lowMist = 1.0 - smoothstep(0.05, 0.48, vUv.y);
            vec3 valleyMistCol = mix(vec3(0.26, 0.27, 0.31), vec3(0.58, 0.46, 0.34), 0.52);
            col = mix(col, max(col, valleyMistCol), darkMask * uShadowLift * (0.65 + 0.55 * lowMist));
          }

          // Pure smooth ALPHA feathering into sky/atmosphere (ZERO opaque white rectangular halo!)
          float ex = smoothstep(0.0, max(uEdgeSoft.x, 0.001), vUv.x)
                   * smoothstep(0.0, max(uEdgeSoft.x, 0.001), 1.0 - vUv.x);
          float eyBot = smoothstep(0.0, max(uEdgeSoft.y, 0.001), vUv.y);
          float eyTop = smoothstep(0.0, max(uTopAlphaSoft, 0.001), 1.0 - vUv.y);
          float alpha = ex * eyBot * eyTop * uOpacity;

          // Optical Sky-Luminance Keying: melts pale overcast sky above eaves cleanly into the real 3D dawn sky dome!
          if (uSkyKeyStrength > 0.01 && vUv.y > uSkyKeyMinY) {
            float maxC = max(tex.r, max(tex.g, tex.b));
            float minC = min(tex.r, min(tex.g, tex.b));
            float sat = (maxC - minC) / max(maxC, 0.001);
            float skyBright = smoothstep(0.50, 0.80, lum);
            float lowSat = 1.0 - smoothstep(0.10, 0.30, sat);
            float heightRamp = smoothstep(uSkyKeyMinY, max(uSkyKeyMinY + 0.001, min(0.95, uSkyKeyMinY + 0.24)), vUv.y);
            float skyMask = skyBright * lowSat * heightRamp;
            alpha *= (1.0 - skyMask * uSkyKeyStrength);
            // Warm halo rim right along the eave-sky silhouette transition
            col = mix(col, vec3(1.04, 0.86, 0.58), skyMask * 0.35);
          }

          // Restrained aerial distance fog + summit cloud-sea immersion veil (smooth physical emergence out of clouds!)
          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.44);
          if (uCloudVeil.y > uCloudVeil.x + 0.1) {
            float veil = smoothstep(uCloudVeil.x, uCloudVeil.y, dist);
            col = mix(col, uFogColor, clamp(max(fogF, veil * 0.94), 0.0, 0.96));
            alpha *= (1.0 - veil * veil * uCloudVeil.z);
          } else {
            col = mix(col, uFogColor, fogF);
          }

          // Gentle golden glow lift during interactive inspection / blessing pulse
          col += vec3(0.18, 0.13, 0.06) * uPulse * (0.4 + 0.6 * vUv.y);

          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  /* --------------------------------------------------------------------------
     Helper: Alpha-Cutout Sunlit Wudang Karst Canyon Cliff & Pine Shader (Scene 3)
     Renders transparent PNG/WebP karst cliffs & cliff pines with warm morning sun,
     organic lower valley mist dissolve, and restrained aerial depth perspective!
     -------------------------------------------------------------------------- */
  function makeCutoutCliffMat(
    tex: THREE.Texture,
    {
      flipX = false,
      warmTint = [1.04, 1.0, 0.94],
      fogScale = 0.28,
      opacity = 1.0,
      mistBaseY = 0.0,
      mistTopY = 0.24,
      swayAmp = 0.0,
      clipLeftX = -999.0,
      clipRightX = 999.0,
    }: CutoutCliffOptions = {},
  ): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0042 },
        uFogScale: { value: fogScale },
        uWarmTint: { value: new THREE.Vector3(warmTint[0], warmTint[1], warmTint[2]) },
        uOpacity: { value: opacity },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uMistBaseY: { value: mistBaseY },
        uMistTopY: { value: mistTopY },
        uSwayAmp: { value: swayAmp },
        uClipLeftX: { value: clipLeftX },
        uClipRightX: { value: clipRightX },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwayAmp;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec3 p = position;
          if (uSwayAmp > 0.0001) {
            float crown = smoothstep(0.25, 0.95, uv.y);
            p.x += sin(uTime * 0.82 + position.x * 0.35 + uv.y * 2.2) * uSwayAmp * crown;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform vec3 uWarmTint;
        uniform float uOpacity;
        uniform float uFlipX;
        uniform float uMistBaseY;
        uniform float uMistTopY;
        uniform float uClipLeftX;
        uniform float uClipRightX;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          // Strict world-X corridor shield:
          // - clipLeftX gates ONLY below right gallery roofline (vW.y < 14.95) so right wall is 100% bleed-free while cliffs ABOVE roof keep natural jagged rock silhouettes (ZERO razor vertical line!)
          // - clipRightX strictly shields Feishu & left parapet from left-cliff mist ghosting!
          float belowGalRoof = 1.0 - smoothstep(14.55, 15.05, vW.y);
          float clipL = uClipLeftX > -500.0 ? mix(1.0, smoothstep(uClipLeftX, uClipLeftX + 0.35, vW.x), belowGalRoof) : 1.0;
          float clipR = uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 0.35, uClipRightX, vW.x)) : 1.0;
          float clipMask = clipL * clipR;
          if (clipMask < 0.01) discard;

          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec4 s = texture2D(uMap, uv);
          float alpha = s.a * uOpacity * clipMask;
          if (alpha < 0.02) discard;

          // Soft side & base valley mist feathering (wide feather avoids any hard vertical plane cut!)
          float sideEdge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(0.0, 0.16, 1.0 - vUv.x);
          float mistLo = uMistTopY > uMistBaseY + 0.005
            ? smoothstep(uMistBaseY, uMistTopY, vUv.y)
            : 1.0;
          alpha *= sideEdge * (0.24 + 0.76 * mistLo);
          if (alpha < 0.015) discard;

          // Warm sunlit upper limestone ridge highlight & misty valley base lift
          float sunCrown = smoothstep(0.32, 0.92, vUv.y);
          vec3 col = s.rgb * uWarmTint * mix(vec3(0.92, 0.94, 0.96), vec3(1.06, 1.02, 0.94), sunCrown);
          vec3 valleyMist = mix(uFogColor, vec3(0.90, 0.91, 0.89), 0.52);
          col = mix(valleyMist, col, 0.32 + 0.68 * mistLo);

          float dist = length(cameraPosition - vW);
          float effDensity = min(uFogDensity, 0.0058);
          float fd = effDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.62);
          col = mix(col, valleyMist, fogF);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  /* --------------------------------------------------------------------------
     Helper: Real Photographic Cloud Puff Material (shared by Act 3 & Act 4)
     -------------------------------------------------------------------------- */
  function makeRealCloudPuffMat(
    tex: THREE.Texture,
    {
      baseOpacity = 0.54,
      warmDawn = 0.0,
      floorY = -999.0,
      clipRightX = 999.0,
      clipLeftX = -999.0,
    }: RealCloudPuffOptions = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uStrength: { value: baseOpacity },
        uWarm: { value: warmDawn },
        uFloorY: { value: floorY },
        uClipRightX: { value: clipRightX },
        uClipLeftX: { value: clipLeftX },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uStrength;
        uniform float uWarm;
        uniform float uFloorY;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(4.5, 13.5, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.62);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          float floorFade = smoothstep(uFloorY - 0.15, uFloorY + 1.45, vW.y);
          float corridorFade = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.6, uClipRightX, vW.x)) : 1.0)
                             * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.6, vW.x) : 1.0);
          float crown = smoothstep(0.14, 0.88, vUv.y);
          // Linear-calibrated sculptural sunlit cloud contrast harmonized with live act fog color!
          vec3 baseBelly = mix(vec3(0.42, 0.54, 0.66), vec3(0.64, 0.50, 0.44), uWarm);
          vec3 belly = mix(baseBelly, uFogColor * 0.88, 0.42);
          vec3 litTop = mix(vec3(1.04, 1.02, 0.98), vec3(1.10, 0.92, 0.66), uWarm);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, litTop, crown);
          float distFog = smoothstep(22.0, 95.0, camDist) * 0.52;
          col = mix(col, uFogColor, distFog);
          float alpha = clamp(s.a * uStrength * nearFade * faceFade * uvEdge * floorFade * corridorFade, 0.0, 0.84);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  function syncFog(color?: THREE.Color | null, density?: number): void {
    for (const m of fogAwareMats) {
      if (m.uniforms.uFogColor && color) {
        (m.uniforms.uFogColor.value as THREE.Color).copy(color);
      }
      if (m.uniforms.uFogDensity && typeof density === 'number') {
        m.uniforms.uFogDensity.value = density;
      }
    }
  }

  return {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats: Array.isArray(glazedEaveMats)
      ? [...(glazedEaveMats as readonly THREE.Material[])]
      : (glazedEaveMats as THREE.Material | null | undefined),
    bluestoneMaps,
    pointLightPool: materials.pointLightPool ?? null,
    baseFogColor,
    glazedTileMat,
    gildedHairlineMat,
    darkBronzeMat,
    amberLanternMat,
    nanyanBasaltMat,
    heavenGateStoneMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3PeacockEaveMats,
    act3WarmSoffitMat,
    act3CenserBronzeMat,
    act3DragonStoneMat,
    act3AntiqueBronzeMat,
    act3IronMat,
    act3DoorBronzeMat,
    act3DoorWoodMat,
    act3WarmLanternCoreMat,
    act3CaihuaMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    karstCliffMat,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    ensureAct3CraftTexturesLoaded,
    onMingXieshanRoofReady,
    addSculptedKarstCrag,
    addMergedKarstCrags,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeCutoutCliffMat,
    makeRealCloudPuffMat,
    syncFog,
  };
}
