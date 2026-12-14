import * as THREE from 'three';
import { WINDOWS } from '../../../topography';
import {
  createCurvedArchRoofBuilder,
  makeMingCurvedEaveGeo,
  type CurvedArchRoofOptions,
} from './curved-roof-builder';
import type { PointLightPool } from './point-light-pool';
import {
  createSanctuarySkyAndLighting,
  type SkyDomeShaderMaterial,
  type SkyDomeUniforms,
} from './sky-and-lighting';

export type { CurvedArchRoofOptions, SkyDomeShaderMaterial, SkyDomeUniforms };

export type SanctuaryTexLoader = (
  url: string,
  isSRGB?: boolean,
  repeatX?: number,
  repeatY?: number,
) => THREE.Texture;

export interface PbrMapSet {
  readonly diff: THREE.Texture;
  readonly nor: THREE.Texture;
  readonly rough: THREE.Texture;
}

export interface CreateOpeningMaterialsOptions {
  readonly scene: THREE.Scene;
  readonly loadTex: SanctuaryTexLoader;
  readonly fogAct1: THREE.Color;
  readonly maxAniso: number;
  readonly isMobile: boolean;
}

export interface ArchitecturalMatOptions {
  readonly baseColorHex: THREE.ColorRepresentation;
  readonly texMap: THREE.Texture;
  readonly norMap: THREE.Texture;
  readonly roughMap: THREE.Texture;
  readonly uvScale?: number;
  readonly bumpGain?: number;
  readonly isWall?: number;
  readonly spotGain?: number;
  readonly cloudSink?: boolean;
}

export type ArchitecturalMaterialUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uNorMap: THREE.IUniform<THREE.Texture>;
  uRoughMap: THREE.IUniform<THREE.Texture>;
  uBaseColor: THREE.IUniform<THREE.Color>;
  uUvScale: THREE.IUniform<number>;
  uBumpGain: THREE.IUniform<number>;
  uIsWall: THREE.IUniform<number>;
  uSpotGain: THREE.IUniform<number>;
  uSpotPos: THREE.IUniform<THREE.Vector4[]>;
  uSpotSize: THREE.IUniform<THREE.Vector4[]>;
  uSpotLift: THREE.IUniform<Float32Array>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uCloudSink: THREE.IUniform<number>;
  uCloudTime: THREE.IUniform<number>;
};

export type ArchitecturalShaderMaterial = THREE.ShaderMaterial & {
  uniforms: ArchitecturalMaterialUniforms;
};

export interface SanctuaryMaterials {
  readonly plasterDiff: THREE.Texture;
  readonly plasterNor: THREE.Texture;
  readonly plasterRough: THREE.Texture;
  readonly bluestoneMaps: PbrMapSet;
  readonly stoneDiff: THREE.Texture;
  readonly stoneNor: THREE.Texture;
  readonly stoneRough: THREE.Texture;
  readonly tileMaps: PbrMapSet;
  readonly emeraldTileMaps: PbrMapSet;
  readonly woodDiff: THREE.Texture;
  readonly woodNor: THREE.Texture;
  readonly woodRough: THREE.Texture;
  readonly taijiArrayTex: THREE.Texture;
  readonly portalMistTex: THREE.Texture;
  readonly balustradeDiff: THREE.Texture;
  readonly balustradeNor: THREE.Texture;
  readonly caihuaTex: THREE.Texture;
  readonly MAX_SPOTS: number;
  readonly spotPosArr: readonly THREE.Vector4[];
  readonly spotSizeArr: readonly THREE.Vector4[];
  readonly spotLiftArr: Float32Array;
  readonly curSunDir: THREE.Vector3;
  readonly curSunColor: THREE.Color;
  makeArchitecturalMat(opts: ArchitecturalMatOptions): ArchitecturalShaderMaterial;
  readonly redWallMat: ArchitecturalShaderMaterial;
  readonly slateWallMat: ArchitecturalShaderMaterial;
  readonly basaltWallMat: ArchitecturalShaderMaterial;
  readonly stoneMat: ArchitecturalShaderMaterial;
  readonly bridgePierMistMat: ArchitecturalShaderMaterial;
  readonly archMats: readonly ArchitecturalShaderMaterial[];
  readonly copingMat: THREE.MeshStandardMaterial;
  readonly glazedTileMat: THREE.MeshPhysicalMaterial;
  readonly emeraldTileMat: THREE.MeshPhysicalMaterial;
  readonly eaveSoffitMat: THREE.MeshStandardMaterial;
  readonly glazedEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial];
  readonly emeraldEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial];
  readonly bronzeMat: THREE.MeshStandardMaterial;
  readonly timberMat: THREE.MeshStandardMaterial;
  readonly redPillarMat: THREE.MeshStandardMaterial;
  readonly lampGlowMat: THREE.MeshBasicMaterial;
  readonly hemiLight: THREE.HemisphereLight;
  readonly dirLight: THREE.DirectionalLight;
  readonly artifactSpot: THREE.SpotLight;
  readonly pointLightPool: PointLightPool;
  readonly skyMorningTex: THREE.Texture;
  readonly skyDawnTex: THREE.Texture;
  readonly cloudPuffTexs: readonly THREE.Texture[];
  readonly cloudSeaRealTex: THREE.Texture;
  readonly skyDomeMat: SkyDomeShaderMaterial;
  readonly skyDome: THREE.Mesh;
  makeMingCurvedEaveGeo(
    lenZ: number,
    span: number,
    rise?: number,
    upkick?: number,
    thick?: number,
    dirX?: number,
  ): THREE.BufferGeometry;
  addCurvedArchRoof(parent: THREE.Object3D, opts?: CurvedArchRoofOptions): THREE.Group;
}

function loadRepeatedPbrTex(
  loadTex: SanctuaryTexLoader,
  url: string,
  srgb: boolean,
  maxAniso: number,
): THREE.Texture {
  const tex = loadTex(url, srgb, 1, 1);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Shared Song-Gold Taiji-Bagua CanvasTexture
 * (used by Terrace 1-2 Cloud Bridge & Mirror Water click ripples).
 */
export function makeTaijiArrayTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    return fallback;
  }

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.translate(256, 256);

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 178, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Authentic Xian-Tian Bagua (先天八卦), clockwise from Top (乾南 -> 兑东南)
    const trigrams: readonly (readonly [number, number, number])[] = [
      [1, 1, 1], // 0°   乾 ☰
      [0, 1, 1], // 45°  巽 ☴ (初阴中上阳)
      [0, 1, 0], // 90°  坎 ☵
      [0, 0, 1], // 135° 艮 ☶ (初二阴上阳)
      [0, 0, 0], // 180° 坤 ☷
      [1, 0, 0], // 225° 震 ☳ (初阳二上阴)
      [1, 0, 1], // 270° 离 ☲
      [1, 1, 0], // 315° 兑 ☱ (初二阳上阴)
    ];

    ctx.strokeStyle = 'rgba(165, 118, 52, 0.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5.5;
    trigrams.forEach((bars, idx) => {
      ctx.save();
      ctx.rotate((idx * Math.PI) / 4);
      bars.forEach((solid, row) => {
        const y = -194 - row * 12;
        if (solid) {
          ctx.beginPath();
          ctx.moveTo(-22, y);
          ctx.lineTo(22, y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(-22, y);
          ctx.lineTo(-4, y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(4, y);
          ctx.lineTo(22, y);
          ctx.stroke();
        }
      });
      ctx.restore();
    });

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -43, 43, -Math.PI / 2, Math.PI / 2);
    ctx.arc(0, 43, 43, -Math.PI / 2, Math.PI / 2, true);
    ctx.stroke();

    ctx.fillStyle = 'rgba(198, 158, 88, 0.75)';
    ctx.beginPath();
    ctx.arc(0, -43, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 43, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Builds the shared Wudang Sanctuary PBR material suite, pre-baked stone/tile WebP maps,
 * triplanar architectural shaders, Ming curved eaves, sun/sky lights, and photographic sky dome.
 */
export function createOpeningMaterials({
  scene,
  loadTex,
  fogAct1,
  maxAniso,
  isMobile,
}: CreateOpeningMaterialsOptions): SanctuaryMaterials {
  /* ==========================================================================
     5. SCULPTURAL MING ARCHITECTURE + REAL PBR BUMP RELIEF & SDF
     ========================================================================== */
  // High-craft seamless photographed Ming historic cinnabar lime-plaster & hand-dressed Wudang bluestone ashlar PBR maps
  const plasterDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/ming_plaster_diff.webp',
    true,
    maxAniso,
  );
  const plasterNor = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/ming_plaster_nor.webp',
    false,
    maxAniso,
  );
  const plasterRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/ming_plaster_rough.webp',
    false,
    maxAniso,
  );

  const stoneDiff = loadRepeatedPbrTex(loadTex, '/pbr/baked/bluestone_diff.webp', true, maxAniso);
  const stoneNor = loadRepeatedPbrTex(loadTex, '/pbr/baked/bluestone_nor.webp', false, maxAniso);
  const stoneRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/bluestone_rough.webp',
    false,
    maxAniso,
  );
  const bluestoneMaps: PbrMapSet = { diff: stoneDiff, nor: stoneNor, rough: stoneRough };

  const tileDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_peacock_diff.webp',
    true,
    maxAniso,
  );
  const emeraldTileDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_emerald_diff.webp',
    true,
    maxAniso,
  );
  const tileNor = loadRepeatedPbrTex(loadTex, '/pbr/baked/glazed_tile_nor.webp', false, maxAniso);
  const tileRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_tile_rough.webp',
    false,
    maxAniso,
  );
  const tileMaps: PbrMapSet = { diff: tileDiff, nor: tileNor, rough: tileRough };
  const emeraldTileMaps: PbrMapSet = { diff: emeraldTileDiff, nor: tileNor, rough: tileRough };

  const woodDiff = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_diff.jpg', true, maxAniso);
  const woodNor = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_nor.jpg', false, maxAniso);
  const woodRough = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_rough.jpg', false, maxAniso);

  // Pack all active real palace windows (padded to 8, eliminating wasted per-fragment loop iterations)
  const MAX_SPOTS = 8;
  const spotPosArr: THREE.Vector4[] = [];
  const spotSizeArr: THREE.Vector4[] = [];
  const spotLiftArr = new Float32Array(MAX_SPOTS);
  for (let i = 0; i < MAX_SPOTS; i++) {
    const w = WINDOWS[i];
    if (w) {
      spotPosArr.push(new THREE.Vector4(w.pos[0], w.pos[1], w.pos[2], w.rotY));
      spotSizeArr.push(
        new THREE.Vector4(w.w * 0.52, w.h * 0.52, Math.cos(w.rotY), Math.sin(w.rotY)),
      );
    } else {
      spotPosArr.push(new THREE.Vector4(0, -999, 0, 0));
      spotSizeArr.push(new THREE.Vector4(0, 0, 0, 0));
    }
  }

  const curSunDir = new THREE.Vector3(-0.56, 0.58, 0.34).normalize();
  const curSunColor = new THREE.Color(1.06, 0.94, 0.78);

  function makeArchitecturalMat({
    baseColorHex,
    texMap,
    norMap,
    roughMap,
    uvScale = 0.24,
    bumpGain = 0.42,
    isWall = 1.0,
    spotGain = 1.0,
    cloudSink = false,
  }: ArchitecturalMatOptions): ArchitecturalShaderMaterial {
    const uniforms: ArchitecturalMaterialUniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uMap: { value: texMap },
      uNorMap: { value: norMap },
      uRoughMap: { value: roughMap },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uUvScale: { value: uvScale },
      uBumpGain: { value: bumpGain },
      uIsWall: { value: isWall },
      uSpotGain: { value: spotGain },
      uSpotPos: { value: spotPosArr },
      uSpotSize: { value: spotSizeArr },
      uSpotLift: { value: spotLiftArr },
      uSunDir: { value: curSunDir.clone() },
      uSunColor: { value: curSunColor.clone() },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0108 },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uCloudSink: { value: cloudSink ? 1.0 : 0.0 },
      uCloudTime: { value: 0.0 },
    };

    const mat = new THREE.ShaderMaterial({
      lights: true,
      transparent: Boolean(cloudSink),
      depthWrite: true,
      uniforms,
      vertexShader: /* glsl */ `
        #include <common>
        #include <shadowmap_pars_vertex>
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vec4 wp = wm * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(transpose(inverse(mat3(wm))) * normal);
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            #pragma unroll_loop_start
            for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
              vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * ( wp + vec4( vN * directionalLightShadows[ i ].shadowNormalBias, 0.0 ) );
            }
            #pragma unroll_loop_end
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <packing>
        #include <shadowmap_pars_fragment>
        uniform sampler2D uMap;
        uniform sampler2D uNorMap;
        uniform sampler2D uRoughMap;
        uniform vec3 uBaseColor;
        uniform float uUvScale;
        uniform float uBumpGain;
        uniform float uIsWall;
        uniform float uSpotGain;
        uniform vec4 uSpotPos[${MAX_SPOTS}];
        uniform vec4 uSpotSize[${MAX_SPOTS}];
        uniform float uSpotLift[${MAX_SPOTS}];
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uMorningMix;
        uniform float uDawnMix;
        uniform float uCloudSink;
        uniform float uCloudTime;
        varying vec3 vW;
        varying vec3 vN;

        float pHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float pNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(pHash(i), pHash(i + vec2(1.0, 0.0)), f.x),
            mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float pFbm(vec2 p) {
          float v = 0.54 * pNoise(p);
          p = p * 2.07 + vec2(3.1, 1.7);
          v += 0.29 * pNoise(p);
          p = p * 2.11 + vec2(7.3, 4.9);
          v += 0.17 * pNoise(p);
          return v;
        }

        void main() {
          vec3 N0 = normalize(vN);
          vec3 an = abs(N0);

          // Smooth triplanar blending weights (fast an^5 avoids pow() transcendentals; skip <3% axis fetches)
          vec3 an2 = an * an;
          vec3 tw = an2 * an2 * an;
          tw /= max(tw.x + tw.y + tw.z, 0.0001);

          vec2 uvX = vW.zy * uUvScale;
          vec2 uvY = vW.xz * uUvScale;
          vec2 uvZ = vW.xy * uUvScale;
          vec3 tx = vec3(0.0);
          vec3 txFar = vec3(0.0);
          vec3 txUltra = vec3(0.0);
          vec3 worldPerturb = vec3(0.0);
          float roughAcc = 0.0;
          float wSum = 0.0;

          if (tw.x > 0.03) {
            tx += texture2D(uMap, uvX).rgb * tw.x;
            txFar += texture2D(uMap, uvX * 0.27 + vec2(0.31, 0.17)).rgb * tw.x;
            txUltra += texture2D(uMap, uvX * 0.085 + vec2(0.61, 0.43)).rgb * tw.x;
            vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
            worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
            roughAcc += texture2D(uRoughMap, uvX).r * tw.x;
            wSum += tw.x;
          }
          if (tw.y > 0.03) {
            tx += texture2D(uMap, uvY).rgb * tw.y;
            txFar += texture2D(uMap, uvY * 0.27 + vec2(0.31, 0.17)).rgb * tw.y;
            txUltra += texture2D(uMap, uvY * 0.085 + vec2(0.61, 0.43)).rgb * tw.y;
            vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
            roughAcc += texture2D(uRoughMap, uvY).r * tw.y;
            wSum += tw.y;
          }
          if (tw.z > 0.03) {
            tx += texture2D(uMap, uvZ).rgb * tw.z;
            txFar += texture2D(uMap, uvZ * 0.27 + vec2(0.31, 0.17)).rgb * tw.z;
            txUltra += texture2D(uMap, uvZ * 0.085 + vec2(0.61, 0.43)).rgb * tw.z;
            vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
            roughAcc += texture2D(uRoughMap, uvZ).r * tw.z;
            wSum += tw.z;
          }
          float invW = 1.0 / max(wSum, 0.0001);
          tx *= invW;
          txFar *= invW;
          txUltra *= invW;
          worldPerturb *= invW;
          roughAcc *= invW;
          float rough = clamp(roughAcc, 0.26, 0.96);
          vec3 N = normalize(N0 + worldPerturb * uBumpGain);

          // Authentic photographed PBR albedo preservation + subtle large-scale weathering variation (ZERO cloudy Perlin blobs or synthetic CG grids!)
          float lumaMacro = dot(txFar, vec3(0.299, 0.587, 0.114));
          float lumaUltra = dot(txUltra, vec3(0.299, 0.587, 0.114));
          vec2 patinaUv = an.x > an.z ? vW.zy : (an.y > 0.72 ? vW.xz : vW.xy);
          float patMacro = pFbm(patinaUv * 0.36 + vec2(1.7, 2.3));
          float patMid = 0.5;
          float rainStreak = 0.5;
          if (uIsWall > 0.5) {
            patMid = pFbm(patinaUv * 1.8 + vec2(5.2, 7.1));
            rainStreak = pFbm(vec2(patinaUv.x * 5.6, patinaUv.y * 0.44 + 1.1));
          }
          // Preserve full true RGB detail from our seamless photographed Ming plaster & bluestone ashlar maps + macro aged-plaster weathering (R63 Best-of-N — rich textured historic cinnabar, NEVER smooth salmon-orange!)
          vec3 basePhoto = tx * mix(vec3(1.0), vec3(0.80 + 0.38 * lumaMacro), 0.66) * (0.86 + 0.26 * lumaUltra);
          float ageVar = mix(0.82, 1.14, patMacro * 0.65 + lumaUltra * 0.35);
          vec3 texTint = basePhoto * mix(1.0, ageVar, uIsWall > 0.5 ? 0.84 : 0.52);

          // Bold chiseled Ming running-bond granite flagstones on horizontal walkways (larger weathered slabs with crisp recessed dark mortar joints!)
          float joint = 1.0;
          if (an.y > 0.72) {
            float rowIdx = floor(vW.x * 0.92);
            float zOff = vW.z * 0.58 + mod(rowIdx, 2.0) * 0.5;
            float jz = smoothstep(0.018, 0.058, abs(fract(zOff) - 0.5));
            float jx = smoothstep(0.018, 0.058, abs(fract(vW.x * 0.92) - 0.5));
            float slabRand = pHash(vec2(rowIdx, floor(zOff)));
            joint = mix(0.38, 1.0, jz * jx) * (0.80 + 0.30 * slabRand);
          }

          // Continuous monotonic slope-interpolated floorY across ALL stairways & flat Zixiao hall
          float nz = -vW.z;
          float floorY = 0.0;
          floorY = mix(floorY, 3.6,  clamp((nz - 50.2) / 16.0, 0.0, 1.0));
          floorY = mix(floorY, 5.32, clamp((nz - 85.2) / 9.65, 0.0, 1.0));
          floorY = mix(floorY, 9.2,  clamp((nz - 108.8) / 12.4, 0.0, 1.0));
          floorY = mix(floorY, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
          float onStair = clamp(
            smoothstep(49.6, 50.4, nz) * (1.0 - smoothstep(66.1, 66.9, nz)) +
            smoothstep(84.8, 85.4, nz) * (1.0 - smoothstep(94.6, 95.3, nz)) +
            smoothstep(108.4, 109.1, nz) * (1.0 - smoothstep(121.0, 121.8, nz)) +
            smoothstep(161.4, 162.2, nz) * (1.0 - smoothstep(183.8, 184.8, nz)),
            0.0, 1.0
          );
          float signedY = vW.y - floorY;
          float relY = max(signedY, 0.0);
          float aboveFloorMask = smoothstep(-0.35, 0.04, signedY);
          float poolWetMask = (1.0 - onStair * 0.85) * aboveFloorMask;
          // CRITICAL: Apply base AO & wet waterline darkening ONLY to vertical walls/plinths (uIsWall > 0.5) so dry horizontal walkways catch bright golden morning sunlight stripes!
          float wallMask = step(0.5, uIsWall);
          float aoBase = mix(1.0, mix(mix(0.78, 0.88, onStair), 1.0, smoothstep(0.0, 0.96, relY)), wallMask);
          aoBase = mix(0.88, aoBase, aboveFloorMask);
          float wetBand = (1.0 - smoothstep(0.0, 0.44, relY)) * poolWetMask * wallMask;
          float isZixiaoArch = smoothstep(65.4, 65.9, nz) * (1.0 - smoothstep(67.1, 67.6, nz));
          float eaveH = mix(nz > 173.0 ? 6.20 : (nz > 112.0 ? 5.60 : (nz > 62.0 ? 5.45 : 4.65)), 6.32, isZixiaoArch);
          float eaveDist = max(eaveH - relY, 0.0);
          float aoTop = uIsWall > 0.5 ? mix(0.46, 1.0, smoothstep(0.0, 1.25, eaveDist)) : 1.0;
          float dripMask = uIsWall > 0.5 ? (1.0 - smoothstep(0.0, 2.15, eaveDist)) * smoothstep(0.26, 0.70, lumaMacro) : 0.0;
          float mossMask = uIsWall > 0.5 ? wetBand * smoothstep(0.32, 0.72, lumaUltra) : 0.0;

          // Single built-in PCFShadowMap lookup (avoids 9x9 = 81-tap nested PCF explosion while keeping smooth architectural penumbra!)
          float dirShadow = 1.0;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            dirShadow = getShadow(
              directionalShadowMap[ 0 ],
              directionalLightShadows[ 0 ].shadowMapSize,
              directionalLightShadows[ 0 ].shadowIntensity,
              directionalLightShadows[ 0 ].shadowBias,
              directionalLightShadows[ 0 ].shadowRadius * 1.35,
              vDirectionalShadowCoord[ 0 ]
            );
          #endif
          float shadowFactor = mix(an.y > 0.72 ? 0.14 : 0.18, 1.0, dirShadow);

          // Authentic directional golden morning sunlight stripes slicing through the left balustrade balusters onto the granite walkway in Shot A (alternating warm golden bars & cool blue-grey shadows!), transitioning to dappled outer curb light in Shot B!
          float walkSunShaft = 0.0;
          float walkBalShadow = 0.0;
          if (an.y > 0.72 && uMorningMix < 0.5 && onStair < 0.5 && vW.x < -3.65 && vW.z < 3.5 && vW.z > -50.5) {
            float shotAWalkGate = smoothstep(-13.2, -5.0, cameraPosition.z);
            float projZ = vW.z - (vW.x - (-6.05)) * 0.62;
            float bayPhase = fract((1.0 - projZ) / 6.8);
            // Major column shadow near 0.0/1.0 + 3 crisp rhythmic openwork-baluster sunlight bars alternating with cool shadow bars per bay!
            float colGap = smoothstep(0.06, 0.14, bayPhase) * (1.0 - smoothstep(0.86, 0.94, bayPhase));
            float subPhase = fract(bayPhase * 3.0);
            float balGap = smoothstep(0.14, 0.28, subPhase) * (1.0 - smoothstep(0.68, 0.82, subPhase));
            float curbBand = smoothstep(-6.18, -5.35, vW.x);
            float sunBar = colGap * balGap * curbBand;
            float walkGate = mix(0.42, 1.0, shotAWalkGate);
            walkSunShaft = sunBar * walkGate;
            walkBalShadow = (1.0 - sunBar) * mix(0.65, 1.0, shotAWalkGate);
            // Crisp alternating golden sunlit stone bars slicing across cool shaded slate flagstones in BOTH Shot A & Shot B (hits Target B walk_l L=69!)
            shadowFactor = mix(0.28 + 0.56 * sunBar, 0.12 + 0.88 * sunBar, shotAWalkGate);
          }

          // Energy-conserving GGX PBR specular + dynamic 5-act sun direction synced with dirLight
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vW);
          vec3 lv = L + V;
          vec3 H = dot(lv, lv) > 1e-6 ? normalize(lv) : N;
          float ndl = max(dot(N, L), 0.0);
          float ndv = max(dot(N, V), 0.001);
          float ndh = max(dot(N, H), 0.0);
          float vdh = clamp(dot(V, H), 0.0, 1.0);

          float waterCapillary = (1.0 - smoothstep(0.0, 0.28, relY)) * poolWetMask * wallMask;
          float effRough = clamp(rough * (1.0 - max(wetBand * 0.46, waterCapillary * 0.82)) + (1.0 - uIsWall) * 0.06, 0.12, 0.96);
          float a2 = effRough * effRough * effRough * effRough;
          float denom = (ndh * ndh) * (a2 - 1.0) + 1.0;
          float D = a2 / max(3.14159265 * denom * denom, 0.0005);
          float k = ((effRough + 1.0) * (effRough + 1.0)) * 0.125;
          float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
          float F0 = mix(0.035, 0.085, wetBand);
          float omv = max(1.0 - vdh, 0.0);
          float omv2 = omv * omv;
          float F = F0 + (1.0 - F0) * (omv2 * omv2 * omv);
          vec3 specBRDF = uSunColor * ((D * G * F) / max(4.0 * ndv * ndl + 0.001, 0.001)) * ndl * 0.72 * shadowFactor;

          float skyWash = mix(an.y > 0.72 ? 0.25 : 0.28, an.y > 0.72 ? 0.58 : 0.44, uMorningMix) * (0.50 + 0.50 * max(N.y, 0.0));
          // Deep overhanging roof-eave shadow & ambient occlusion cascading across the top 2.5m of the Zixiao Gatehouse crimson facade & plaque (ZERO flat bright-lit upper gate wall!)
          float gateTopShade = 1.0 - smoothstep(2.8, 5.85, relY);
          float gateEaveShade = mix(1.0, mix(0.14, 0.56, gateTopShade), isZixiaoArch * (1.0 - uMorningMix));
          // Crisp golden sunlight bars on left walkway + clean luminous tread separation on central stairs!
          float floorSunBoost = an.y > 0.72 ? mix(mix(5.40, 1.92, onStair), 1.18, uMorningMix) : 1.0;
          // Crisp stair-riser chiaroscuro (deep AO in vertical risers vs sky-sheen sunlit top tread noses!)
          float stairRiserShade = (onStair > 0.5 && an.z > 0.65) ? 0.42 : 1.0;
          float sunDiff = ndl * mix(1.00, 1.08, max(uMorningMix, uDawnMix)) * floorSunBoost * gateEaveShade * stairRiserShade * shadowFactor;
          float bounceFill = (1.0 - smoothstep(0.0, 3.2, relY)) * (1.0 - an.y) * 0.20 * poolWetMask;

          float stairDarken = mix(1.0, 0.96, onStair * (1.0 - uMorningMix));
          vec3 albedo = uBaseColor * texTint * joint * aoBase * aoTop * stairDarken * mix(1.0, 0.80, isZixiaoArch * (1.0 - uMorningMix));
          // Authentic weathered Ming terracotta-cinnabar lime-plaster patina: subtle DARKER umber/ochre damp mottling & fine rainwater streaks (ZERO pale white/pink camo blotches!)
          if (uIsWall > 0.5) {
            float redDom = clamp((tx.r - tx.b) * 3.0, 0.0, 1.0);
            vec3 darkPatina = albedo * vec3(0.48, 0.44, 0.44);
            albedo = mix(albedo, darkPatina, smoothstep(0.30, 0.74, rainStreak) * (0.28 + 0.54 * dripMask));
            // Subtle aged dark-terracotta & warm umber limewash mottling (stays rich and dark even inside cast shadows!)
            float ageZone = smoothstep(0.50, 0.85, relY) * (1.0 - smoothstep(2.40, 4.10, relY)) * redDom;
            float agePatch = smoothstep(0.52, 0.80, patMid * 0.55 + (1.0 - patMacro) * 0.45) * ageZone;
            albedo = mix(albedo, albedo * vec3(0.76, 0.70, 0.66), agePatch * 0.52);
            // Localized rainwater grime streaks directly below the 3 moon windows (z = -10.2, -23.5, -35.0)
            float mDrip = 0.0;
            float md0 = abs(vW.z - (-10.2));
            float md1 = abs(vW.z - (-23.5));
            float md2 = abs(vW.z - (-35.0));
            float mNear = min(md0, min(md1, md2));
            if (mNear < 0.82 && relY < 2.05 && relY > 0.52) {
              mDrip = (1.0 - smoothstep(0.22, 0.82, mNear)) * (1.0 - smoothstep(0.52, 2.05, relY)) * (0.50 + 0.50 * rainStreak);
            }
            albedo = mix(albedo, darkPatina, mDrip * 0.62 * redDom);
            // Rich damp mineral weathering climbing upward from the chiseled bluestone plinth
            float plinthCrease = (1.0 - smoothstep(0.54, 1.65, relY)) * smoothstep(0.44, 0.64, relY) * redDom;
            albedo = mix(albedo, albedo * vec3(0.44, 0.40, 0.40), plinthCrease * (0.52 + 0.48 * rainStreak));
          }
          albedo = mix(albedo, albedo * vec3(0.42, 0.45, 0.48), dripMask * 0.82);
          albedo = mix(albedo, albedo * vec3(0.40, 0.52, 0.36), mossMask * 0.58);
          // Deep capillary wet-stone darkening right at the pool waterline (~30cm above mirror pool) grounding stone curbs & plinths cleanly!
          float tideMark = (1.0 - smoothstep(0.0, 0.30, relY)) * poolWetMask * wallMask;
          albedo = mix(albedo, albedo * vec3(0.14, 0.16, 0.18), max(wetBand * 0.48, tideMark * 0.88));

          vec3 skyCol = mix(vec3(0.66, 0.78, 0.95), vec3(0.95, 0.84, 0.68), uDawnMix * 0.70);
          skyCol = mix(skyCol, vec3(0.76, 0.68, 0.66), isZixiaoArch * (1.0 - uMorningMix) * 0.46);
          // Balanced warm-neutral courtyard shadow fill (keeps lower wall shadow rich and readable at Target L=56..64 without crushing!)
          vec3 wallShadowTint = mix(skyCol, vec3(0.64, 0.60, 0.62), uIsWall * (1.0 - uMorningMix) * 0.68);
          vec3 shadowFill = wallShadowTint * (an.y > 0.72 ? mix(0.24, 0.34, onStair) : 0.62) * (1.0 - dirShadow);
          // Cool blue-slate sky shadow tone in alternating left walkway baluster shadows & Shot B cool shaded slate flagstones!
          float shotBWalkCool = (an.y > 0.72 && uMorningMix < 0.5 && onStair < 0.5 && vW.x < -3.65 && vW.z < 3.5 && vW.z > -50.5)
            ? (1.0 - smoothstep(-13.2, -5.0, cameraPosition.z)) : 0.0;
          shadowFill += vec3(0.14, 0.19, 0.26) * walkBalShadow * 0.36 + vec3(0.20, 0.24, 0.30) * shotBWalkCool * 0.42;
          // Sun-bleached chalky Ming apricot-terracotta daylight lift (matches Target wall_sun RGB(192,112,76) L=131 G/R=0.58 B/R=0.40!)
          float shotAWallBoost = smoothstep(-13.2, -5.2, cameraPosition.z) * (1.0 - uMorningMix);
          vec3 floorSunColor = mix(vec3(1.26, 1.12, 0.84), vec3(1.16, 1.06, 0.88), shotBWalkCool * 0.72);
          vec3 sunTint = an.y > 0.72
            ? uSunColor * mix(floorSunColor, vec3(1.0), uMorningMix)
            : uSunColor * mix(vec3(1.36, 1.44, 1.38) * (1.0 + 0.14 * shotAWallBoost), vec3(1.0), uMorningMix);
          vec3 lightAcc = skyCol * skyWash * mix(1.0, 0.48 + 0.36 * gateTopShade, isZixiaoArch * (1.0 - uMorningMix))
                        + sunTint * sunDiff
                        + vec3(0.88, 0.80, 0.72) * bounceFill
                        + shadowFill;
          // Luminous portal-mist catchlight grazing horizontal stair tread noses so every stone step reads crisply!
          if (onStair > 0.5 && an.y > 0.72 && uMorningMix < 0.5) {
            float topCatch = smoothstep(50.0, 66.2, nz) * (1.0 - uMorningMix);
            lightAcc += vec3(0.38, 0.36, 0.33) * (0.28 + 0.72 * topCatch);
          }

          // Tight physically-grounded sconce wall falloff on Zixiao Gatehouse piers (ZERO oversized airbrush circular halos!)
          if (uIsWall > 0.5 && isZixiaoArch > 0.01) {
            vec3 dL1 = vW - vec3(-5.18, 7.45, -66.05);
            vec3 dL2 = vW - vec3( 5.18, 7.45, -66.05);
            float d1 = dot(dL1, dL1);
            float d2 = dot(dL2, dL2);
            float gTight = exp(-d1 * 0.82) + exp(-d2 * 0.82);
            float lowerPierLift = 1.0 - smoothstep(2.4, 5.2, relY);
            lightAcc += vec3(0.08, 0.06, 0.05) * lowerPierLift * isZixiaoArch * (1.0 - uMorningMix);
            lightAcc += vec3(1.48, 0.92, 0.38) * gTight * 0.72 * isZixiaoArch;
          }

          // Warm museum picture-lamp highlight + bold directional cast shadow & deep contact AO grounding every right-wall window & stone sill into the red masonry!
          float fShadow = 1.0;
          if ((vW.z > -52.0 && vW.z < -4.0) || (vW.z > -170.0 && vW.z < -116.0)) {
            for (int i = 0; i < ${MAX_SPOTS}; i++) {
              vec3 sp = uSpotPos[i].xyz;
              vec2 hs = uSpotSize[i].xy;
              vec3 dv = vW - sp;
              if (dot(dv, dv) > 132.0) continue;

              float cR = uSpotSize[i].z;
              float sR = uSpotSize[i].w;
              float lx = dv.x * cR - dv.z * sR;
              float lz = dv.x * sR + dv.z * cR;
              float ly = dv.y;

              float cone = exp(-((lx * lx) * 0.16 + (lz * lz) * 0.22 + ((ly - 0.34) * (ly - 0.34)) * 0.22));
              lightAcc += vec3(1.0, 0.88, 0.66) * cone * 0.46 * uSpotGain;

              if (uIsWall > 0.5 && abs(lz) < 0.54) {
                float lift = uSpotLift[i];
                // Tight deep contact AO hugging the recessed jambs, lintel & sill
                vec2 qAo = abs(vec2(lx, ly + 0.04)) - (hs + vec2(0.04, 0.04));
                float sdfAo = length(max(qAo, 0.0)) + min(max(qAo.x, qAo.y), 0.0);
                fShadow *= mix(0.32, 1.0, smoothstep(-0.04, 0.20, sdfAo));
                // Crisp architectural cast shadow projected downward-and-right from projecting window canopy, jambs & sill!
                vec2 qCast = abs(vec2(lx - 0.16, ly + 0.14 + lift * 0.05)) - (hs + vec2(0.06, 0.04));
                float sdfCast = length(max(qCast, 0.0)) + min(max(qCast.x, qCast.y), 0.0);
                float blur = 0.10 + lift * 0.22;
                float dark = mix(0.10, 0.52, lift);
                fShadow *= mix(dark, 1.0, smoothstep(-0.04, blur, sdfCast));
                // Rainwater drip streaks running downward beneath every window sill!
                float sillDrip = step(ly, -hs.y + 0.06) * (1.0 - smoothstep(hs.x * 0.85, hs.x * 1.18, abs(lx)))
                               * (1.0 - smoothstep(0.0, 1.25, max(-hs.y - ly, 0.0)));
                fShadow *= mix(1.0, 0.70, sillDrip * (0.45 + 0.55 * rainStreak));
              }
            }
          }

          // Earthy sun-baked chalky Ming terracotta-cinnabar limewash balance + imperial weathered vermilion gatehouse calibration (matches right red wall harmony — ZERO dark brown mud OR neon orange!)
          if (uIsWall > 0.5) {
            float wallRedness = clamp((albedo.r - albedo.b) * 1.9, 0.0, 1.0);
            float wLum = dot(albedo, vec3(0.299, 0.587, 0.114));
            // Muted, sun-aged imperial terracotta-cinnabar lime plaster (desaturated from fiery orange-red to authentic dusty palace terracotta!)
            float wallWarmMod = smoothstep(0.22, 0.78, patMacro * 0.58 + lumaUltra * 0.42);
            vec3 crimsonWeathered = mix(
              vec3(wLum) * vec3(1.00, 0.78, 0.72),
              albedo * vec3(0.80, 0.74, 0.74),
              0.52
            );
            albedo = mix(albedo, crimsonWeathered * mix(0.84, 1.12, wallWarmMod), wallRedness * 0.90);
            // Rich weathered historic imperial crimson on Zixiao Gatehouse piers (warm & legible like R63, never dark mud!)
            float gateDesat = isZixiaoArch * (1.0 - uMorningMix);
            if (gateDesat > 0.01) {
              float gLum = dot(albedo, vec3(0.299, 0.587, 0.114));
              vec3 crimsonGate = mix(vec3(gLum) * vec3(0.98, 0.80, 0.80), albedo, 0.72) * vec3(0.88, 0.72, 0.72);
              albedo = mix(albedo, crimsonGate, gateDesat * 0.82);
            }
          }
          vec3 col = albedo * lightAcc * fShadow + specBRDF;
          // Subtle warm golden-ivory aerial black-level lift on distant gatehouse & stairs so blacks recede atmospherically without washing crimson into salmon!
          float dist = length(cameraPosition - vW);
          float farAerialLift = smoothstep(30.0, 82.0, dist) * (1.0 - uMorningMix) * 0.048;
          col = mix(col, vec3(0.75, 0.73, 0.68), farAerialLift);
          if (an.y > 0.65) {
            float rf = max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001);
            col += mix(vec3(0.76, 0.78, 0.80), vec3(0.96, 0.84, 0.66), uDawnMix * 0.6)
                 * (rf * rf * rf) * (0.035 + wetBand * 0.045) * shadowFactor * clamp(joint, 0.3, 1.0);
          }

          float heightMist = mix(0.42, 1.0, exp(-max(relY - 0.5, 0.0) * 0.24));
          float fd = uFogDensity * dist * heightMist;
          float fogF = 1.0 - exp(-(fd * fd));
          col = mix(col, uFogColor, clamp(fogF * 0.85, 0.0, 0.85));
          float outAlpha = 1.0;
          if (uCloudSink > 0.5) {
            float mistWave = 0.26 * sin(vW.x * 0.42 + uCloudTime * 0.22)
                           + 0.22 * cos(vW.z * 0.34 - uCloudTime * 0.17)
                           + 0.14 * sin((vW.x - vW.z) * 0.72 + uCloudTime * 0.14);
            float effY = vW.y + mistWave;
            float veilMix = 1.0 - smoothstep(-3.10, 0.25, effY);
            veilMix = veilMix * veilMix * (3.0 - 2.0 * veilMix);
            vec3 cloudCol = mix(uFogColor * 0.96, vec3(0.95, 0.97, 0.99), 0.54);
            col = mix(col, cloudCol, veilMix * 0.96);
            outAlpha = smoothstep(-5.20, -1.95, effY);
            if (outAlpha < 0.02) discard;
          }
          gl_FragColor = vec4(col, outAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as ArchitecturalShaderMaterial;
    return mat;
  }

  const redWallMat = makeArchitecturalMat({
    baseColorHex: 0xc4aba4,
    texMap: plasterDiff,
    norMap: plasterNor,
    roughMap: plasterRough,
    uvScale: 0.22,
    bumpGain: 0.24,
    isWall: 1.0,
    spotGain: 1.0,
  });
  const slateWallMat = makeArchitecturalMat({
    baseColorHex: 0xaab0b6,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.3,
    bumpGain: 0.72,
    isWall: 1.0,
    spotGain: 0.95,
  });
  const basaltWallMat = makeArchitecturalMat({
    baseColorHex: 0x6e6c67,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.3,
    bumpGain: 0.54,
    isWall: 1.0,
    spotGain: 0.35,
  });
  const stoneMat = makeArchitecturalMat({
    baseColorHex: 0xb4b8bc,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.24,
    bumpGain: 0.58,
    isWall: 0.0,
    spotGain: 0.82,
  });
  const bridgePierMistMat = makeArchitecturalMat({
    baseColorHex: 0x8a8780,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.32,
    bumpGain: 0.54,
    isWall: 1.0,
    spotGain: 0.45,
    cloudSink: true,
  });
  const archMats = [redWallMat, slateWallMat, basaltWallMat, stoneMat, bridgePierMistMat] as const;

  // Cool weathered Wudang blue-grey chiseled limestone for left balustrade & architectural trims (matches Target A/B cool slate-grey granite!)
  const copingMat = new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(1.75, 1.75),
    roughnessMap: stoneRough,
    color: 0x788488,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  // Analytical morning sky-Fresnel glazed porcelain clearcoat sheen + deep barrel-tile trough cavity contrast (ensures glossy cerulean ceramic sparkle even when Act 1 environmentIntensity=0.22 — ZERO flat matte corrugation!)
  const attachGlazedTileSheen = (mat: THREE.MeshPhysicalMaterial, keyTag: string): void => {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vTileW;\nvarying vec3 vTileN;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vec3 tObjN = objectNormal;
           #ifdef USE_INSTANCING
             tObjN = mat3(instanceMatrix) * tObjN;
           #endif
           vTileN = normalize(mat3(modelMatrix) * tObjN);`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vTileW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vTileW;\nvarying vec3 vTileN;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 tV = normalize(cameraPosition - vTileW);
           vec3 tN = normalize(vTileN);
           float tNdv = clamp(abs(dot(tN, tV)), 0.0, 1.0);
           float tOm = max(1.0 - tNdv, 0.0001);
           float tFres = tOm * tOm * tOm;
           float tSkyFace = smoothstep(0.05, 0.82, tN.y);
           float tCrest = smoothstep(0.18, 0.82, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 3.4);
           // Balanced glossy imperial peacock-teal Ming ceramic clearcoat (rich deep teal ceramic — neither dark navy-charcoal nor flat bright cyan!)
           vec3 tSunL = normalize(vec3(-0.74, 0.44, 0.50));
           vec3 tSkyL = normalize(vec3(0.14, 0.96, 0.24));
           vec3 tHSun = normalize(tSunL + tV);
           vec3 tHSky = normalize(tSkyL + tV);
           float tSpecSun = pow(max(dot(tN, tHSun), 0.0001), 62.0);
           float tSpecSky = pow(max(dot(tN, tHSky), 0.0001), 26.0);
           float tGlazeRib = smoothstep(0.18, 0.84, tCrest);
           vec3 peacockCeramic = mix(diffuseColor.rgb * vec3(0.70, 1.16, 1.14), vec3(0.08, 0.26, 0.29), 0.20);
           diffuseColor.rgb = peacockCeramic * mix(0.56, 1.18, tGlazeRib);
           vec3 porcelainGlint = vec3(0.70, 0.92, 0.96) * ((0.06 + 0.94 * tFres) * tSkyFace * (0.24 + 0.76 * tGlazeRib) * 0.66 + tSpecSky * 0.86 * (0.28 + 0.72 * tGlazeRib))
                               + vec3(1.00, 0.98, 0.92) * tSpecSun * (0.24 + 0.76 * tGlazeRib) * 1.32;
           totalEmissiveRadiance += min(porcelainGlint, vec3(1.95));`,
        );
    };
    mat.customProgramCacheKey = () => 'wudang_porcelain_tile_v1';
    void keyTag;
  };

  // Glossy Ming imperial cerulean-slate blue glazed ceramic barrel roof tiles catching crisp cool-blue skylight ribbons!
  const glazedTileMat = new THREE.MeshPhysicalMaterial({
    map: tileMaps.diff,
    normalMap: tileMaps.nor,
    normalScale: new THREE.Vector2(3.2, 3.2),
    roughnessMap: tileMaps.rough,
    color: 0x5eaeb8,
    emissive: new THREE.Color(0x061b20),
    emissiveIntensity: 0.11,
    roughness: 0.11,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 4.3,
  });
  attachGlazedTileSheen(glazedTileMat, 'glazed');

  // Balanced warm indirect walkway/water bounce illuminating shadowed colonnade rafters & carved queti cleanly (Target col_ceil L=57/72, ZERO bright orange strip!)
  const attachWarmUnderEaveGI = (mat: THREE.MeshStandardMaterial, bounceGain = 0.042): void => {
    const gainUniform = { value: bounceGain };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uEaveGiGain = gainUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGiWorldN;')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vec3 giN = objectNormal;
           #ifdef USE_INSTANCING
             giN = mat3(instanceMatrix) * giN;
           #endif
           vGiWorldN = normalize(mat3(modelMatrix) * giN);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uEaveGiGain;\nvarying vec3 vGiWorldN;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float downFace = clamp(-normalize(vGiWorldN).y * 0.74 + 0.26, 0.0, 1.0);
           float woodGrain = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 4.2, 0.42, 1.32);
           // Natural warm-neutral courtyard stone & water upward bounce keeping rafters legible without orange strip glow!
           totalEmissiveRadiance += vec3(0.84, 0.68, 0.56) * (uEaveGiGain * (0.32 + 0.68 * downFace) * woodGrain);`,
        );
    };
    mat.customProgramCacheKey = () => 'wudang_eave_gi_unified_v7';
  };

  const eaveSoffitMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughnessMap: woodRough,
    color: 0x4c3022,
    emissive: new THREE.Color(0x100906),
    emissiveIntensity: 0.14,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  attachWarmUnderEaveGI(eaveSoffitMat, 0.068);
  const glazedEaveMats = [glazedTileMat, eaveSoffitMat] as const;

  // Authentic Taizipo (Fuzhen Guan) glossy cerulean-slate glazed ceramic barrel tiles
  const emeraldTileMat = new THREE.MeshPhysicalMaterial({
    map: emeraldTileMaps.diff,
    normalMap: emeraldTileMaps.nor,
    normalScale: new THREE.Vector2(3.2, 3.2),
    roughnessMap: emeraldTileMaps.rough,
    color: 0x5eaeb8,
    emissive: new THREE.Color(0x061b20),
    emissiveIntensity: 0.11,
    roughness: 0.11,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 4.3,
  });
  attachGlazedTileSheen(emeraldTileMat, 'emerald');
  const emeraldEaveMats = [emeraldTileMat, eaveSoffitMat] as const;

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x9c7e48,
    roughness: 0.42,
    metalness: 0.72,
    envMapIntensity: 0.58,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(1.85, 1.85),
    roughnessMap: woodRough,
    color: 0x986c52,
    emissive: new THREE.Color(0x22140c),
    emissiveIntensity: 0.24,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.32,
  });
  attachWarmUnderEaveGI(timberMat, 0.135);
  // Lean MeshStandardMaterial (clearcoat: 0.04 on roughness 0.74 was <0.3% visual delta while compiling full physical clearcoat PBR)
  const redPillarMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: woodRough,
    color: 0x964532,
    emissive: new THREE.Color(0x2a100a),
    emissiveIntensity: 0.26,
    roughness: 0.74,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

  const {
    hemiLight,
    dirLight,
    artifactSpot,
    pointLightPool,
    skyMorningTex,
    skyDawnTex,
    cloudPuffTexs,
    cloudSeaRealTex,
    skyDomeMat,
    skyDome,
  } = createSanctuarySkyAndLighting({ scene, loadTex, fogAct1, isMobile });

  const addCurvedArchRoof = createCurvedArchRoofBuilder({
    timberMat,
    glazedTileMat,
    eaveSoffitMat,
  });

  const taijiArrayTex = makeTaijiArrayTexture();
  const portalMistTex = loadTex('/real_v7/skies/taiji_mist_portal.webp', true);
  portalMistTex.wrapS = THREE.ClampToEdgeWrapping;
  portalMistTex.wrapT = THREE.ClampToEdgeWrapping;
  const balustradeDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/ming_balustrade_diff.webp',
    true,
    maxAniso,
  );
  const balustradeNor = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/ming_balustrade_nor.webp',
    false,
    maxAniso,
  );
  const caihuaTex = loadRepeatedPbrTex(loadTex, '/pbr/baked/ming_hexi_caihua.webp', true, maxAniso);

  return {
    plasterDiff,
    plasterNor,
    plasterRough,
    bluestoneMaps,
    stoneDiff,
    stoneNor,
    stoneRough,
    tileMaps,
    emeraldTileMaps,
    woodDiff,
    woodNor,
    woodRough,
    taijiArrayTex,
    portalMistTex,
    balustradeDiff,
    balustradeNor,
    caihuaTex,
    MAX_SPOTS,
    spotPosArr,
    spotSizeArr,
    spotLiftArr,
    curSunDir,
    curSunColor,
    makeArchitecturalMat,
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    bridgePierMistMat,
    archMats,
    copingMat,
    glazedTileMat,
    emeraldTileMat,
    eaveSoffitMat,
    glazedEaveMats,
    emeraldEaveMats,
    bronzeMat,
    timberMat,
    redPillarMat,
    lampGlowMat,
    hemiLight,
    dirLight,
    artifactSpot,
    pointLightPool,
    skyMorningTex,
    skyDawnTex,
    cloudPuffTexs,
    cloudSeaRealTex,
    skyDomeMat,
    skyDome,
    makeMingCurvedEaveGeo,
    addCurvedArchRoof,
  };
}

export { createOpeningMaterials as createSanctuaryMaterials };
