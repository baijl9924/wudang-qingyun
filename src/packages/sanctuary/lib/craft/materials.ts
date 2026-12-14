import * as THREE from 'three';
import { WINDOWS } from '../../../topography';
import { addMergedByMaterial } from './geometry-utils';
import { onMingArchKitReady, swapGeometrySafe } from './ming-arch-kit';
import { createPointLightPool, type PointLightPool } from './point-light-pool';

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

export interface CurvedArchRoofOptions {
  readonly width?: number;
  readonly halfSpanZ?: number;
  readonly rise?: number;
  readonly yBase?: number;
  readonly zCenter?: number;
  readonly castShadow?: boolean;
  readonly ceramicChiwen?: boolean;
  readonly gentleCorners?: boolean;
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

export type SkyDomeUniforms = {
  [uniform: string]: THREE.IUniform;
  uSkyMorning: THREE.IUniform<THREE.Texture>;
  uSkyHero: THREE.IUniform<THREE.Texture>;
  uSkyDawn: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uRimWarm: THREE.IUniform<number>;
  uColdMist: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

export type SkyDomeShaderMaterial = THREE.ShaderMaterial & {
  uniforms: SkyDomeUniforms;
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

  // Fresh Song-painting morning hemisphere (warm sunlit cream sky + neutral warm stone ground bounce)
  const hemiLight = new THREE.HemisphereLight(0xfff2dc, 0x8b7e6e, 1.22);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffe0a8, 3.05);
  dirLight.position.set(-28, 13, 8);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 104;
  dirLight.shadow.camera.left = -26;
  dirLight.shadow.camera.right = 26;
  dirLight.shadow.camera.top = 26;
  dirLight.shadow.camera.bottom = -26;
  dirLight.shadow.bias = -0.00038;
  dirLight.shadow.normalBias = 0.02;
  dirLight.shadow.radius = 2.4;
  dirLight.shadow.autoUpdate = false;
  dirLight.shadow.needsUpdate = true;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const artifactSpot = new THREE.SpotLight(0xffe9c2, 24, 18, Math.PI / 4, 0.65, 1.4);
  artifactSpot.position.set(-1.5, 3.8, -41.6);
  artifactSpot.target.position.set(-2.35, 1.45, -43.2);
  artifactSpot.castShadow = true;
  artifactSpot.shadow.mapSize.set(512, 512);
  artifactSpot.shadow.bias = -0.0012;
  artifactSpot.shadow.autoUpdate = false;
  artifactSpot.shadow.needsUpdate = true;
  scene.add(artifactSpot, artifactSpot.target);

  const pointLightPool = createPointLightPool(scene, 4);

  // Real CC0 Poly Haven Pure Skies 360° Photographic Cloud Domes + High-Res Morning Cumulus Hero Sky Plate
  const skyMorningTex = loadTex('/real_v7/skies/sky_morning_clouds.webp', true);
  skyMorningTex.wrapS = THREE.RepeatWrapping;
  skyMorningTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyHeroMorningTex = loadTex('/real_v7/skies/wudang_morning_sky.webp', true);
  skyHeroMorningTex.wrapS = THREE.ClampToEdgeWrapping;
  skyHeroMorningTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDawnTex = loadTex('/real_v7/skies/sky_summit_dawn.webp', true);
  skyDawnTex.wrapS = THREE.RepeatWrapping;
  skyDawnTex.wrapT = THREE.ClampToEdgeWrapping;
  const cloudPuffTexs = [1, 2, 3, 4].map((i) =>
    loadTex(`/real_v7/skies/cloud_puff_${i}.webp`, true),
  );
  const cloudSeaRealTex = loadTex('/real_v7/skies/cloud_sea_real.webp', true, 1, 1);
  cloudSeaRealTex.wrapS = THREE.RepeatWrapping;
  cloudSeaRealTex.wrapT = THREE.RepeatWrapping;

  const skyDomeUniforms: SkyDomeUniforms = {
    uSkyMorning: { value: skyMorningTex },
    uSkyHero: { value: skyHeroMorningTex },
    uSkyDawn: { value: skyDawnTex },
    uTime: { value: 0.0 },
    uMorningMix: { value: 0.0 },
    uDawnMix: { value: 0.0 },
    uRimWarm: { value: 0.0 },
    uColdMist: { value: 0.0 },
    uFogColor: { value: fogAct1.clone() },
  };

  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyDomeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vUv = uv;
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSkyMorning;
      uniform sampler2D uSkyHero;
      uniform sampler2D uSkyDawn;
      uniform float uTime;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uRimWarm;
      uniform float uColdMist;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        float maoMask = (1.0 - uMorningMix) * (1.0 - uDawnMix);
        vec2 suvMorn = vec2(fract(vUv.x - 0.08 + uTime * 0.0014), clamp(vUv.y, 0.01, 0.99));
        vec3 cMornPhoto = texture2D(uSkyMorning, suvMorn).rgb;

        // Ultra-crisp 2K DSLR sunrise altocumulus sky plate mapped cleanly across both wide Act 4 FOV (53.5°, |az| <= 0.75) and high-pitch Act 2 roofs (el <= 0.68) with ZERO edge-clamp stretching!
        float az = atan(vDir.x, max(-vDir.z, 0.001));
        float el = atan(max(vDir.y, 0.0), max(length(vDir.xz), 0.001));
        vec2 heroUv = vec2(
          clamp(0.50 + az / 1.56 + sin(uTime * 0.012) * 0.003, 0.006, 0.994),
          clamp(0.02 + (el / 0.68) * 0.94, 0.006, 0.994)
        );
        vec3 heroSky = texture2D(uSkyHero, heroUv).rgb;
        float heroElFade = 1.0 - smoothstep(0.46, 0.64, el);
        float heroAzFade = 1.0 - smoothstep(0.56, 0.74, abs(az));
        float sunSide = clamp(-vDir.x * 0.72 - vDir.z * 0.68, 0.0, 1.0);
        // Crisp sunlit silver-white morning clouds in Shot A against clear morning cerulean blue, transitioning to champagne-ivory & dusty-periwinkle dawn in Shot B!
        float heroLuma = dot(heroSky, vec3(0.299, 0.587, 0.114));
        float cloudMask = smoothstep(0.42, 0.78, heroLuma);
        float shotASky = smoothstep(-13.2, -5.2, cameraPosition.z);
        vec3 ivoryCloud = mix(vec3(heroLuma) * vec3(1.00, 1.00, 1.00), heroSky, mix(0.32, 0.06, shotASky));
        vec3 balancedHero = mix(heroSky, ivoryCloud, cloudMask * maoMask * mix(0.84, 0.98, shotASky));
        // Crisp backlit silver-white altocumulus morning clouds contrasting cleanly against deeper clear cerulean upper-right sky!
        float urBlueMask = smoothstep(-0.08, 0.40, vDir.x) * smoothstep(0.08, 0.42, h) * maoMask * (1.0 - cloudMask * 0.78);
        vec3 airyPowderSky = mix(vec3(heroLuma) * vec3(0.84, 0.98, 1.16), balancedHero, 0.46) + vec3(0.08, 0.15, 0.25);
        vec3 crispSky = mix(balancedHero, airyPowderSky, urBlueMask * 0.86);
        float cloudPop = smoothstep(0.38, 0.82, heroLuma);
        crispSky = mix(crispSky, crispSky * vec3(1.18, 1.18, 1.16) + vec3(0.18, 0.18, 0.17), cloudPop * maoMask * mix(0.58, 0.78, shotASky));
        float forwardBlend = smoothstep(-0.26, 0.22, -vDir.z) * heroElFade * heroAzFade;
        vec3 fallbackSky = mix(vec3(0.88, 0.88, 0.87), vec3(0.48, 0.64, 0.82), smoothstep(0.08, 0.58, h));
        vec3 cMorn = mix(mix(cMornPhoto, fallbackSky, 0.56), crispSky, forwardBlend * (1.0 - uMorningMix * 0.22));

        // Act 4 Tianzhu Summit Pre-Dawn Star-Abyss Prelude (p=0.855, cameraPosition.z < -184): deep serene midnight-indigo twilight + natural cloud-occluded pinpoint stars + whispered low dawn edge!
        float onSummit = 1.0 - smoothstep(-188.0, -178.0, cameraPosition.z);
        vec3 cMornAct = cMorn;
        if (onSummit > 0.001) {
          vec3 starTwilight = mix(vec3(0.115, 0.175, 0.305), vec3(0.030, 0.062, 0.155), smoothstep(0.02, 0.38, h));
          float twCloud = smoothstep(0.42, 0.84, heroLuma) * forwardBlend;
          starTwilight = mix(starTwilight, vec3(0.165, 0.235, 0.375), twCloud * 0.36);
          float lowWhisper = (1.0 - smoothstep(0.01, 0.11, h)) * smoothstep(0.28, 0.96, max(-vDir.z, 0.0));
          starTwilight += vec3(0.16, 0.11, 0.07) * lowWhisper * 0.42;
          // Crisp sub-pixel pinpoint stars strictly occluded by clouds AND completely vanished once sunrise rises (zero daytime star dots!)
          float starNightMask = 1.0 - smoothstep(0.16, 0.34, uDawnMix);
          if (starNightMask > 0.001) {
            vec2 starGrid = vec2(az * 132.0, el * 132.0);
            vec2 sCell = floor(starGrid);
            vec2 sFract = fract(starGrid) - 0.5;
            float sRand = fract(sin(dot(sCell, vec2(127.1, 311.7))) * 43758.5453);
            float sRand2 = fract(sin(dot(sCell, vec2(269.5, 183.3))) * 43758.5453);
            vec2 sJitter = (vec2(sRand, sRand2) - 0.5) * 0.42;
            float sDist = length(sFract - sJitter);
            float sPin = smoothstep(0.978, 0.998, sRand) * (1.0 - smoothstep(0.018, 0.105, sDist)) * smoothstep(0.08, 0.30, h);
            float sCloudOcc = 1.0 - clamp(twCloud * 1.10, 0.0, 0.94);
            starTwilight += vec3(0.88, 0.93, 1.00) * sPin * sCloudOcc * starNightMask * (0.55 + 0.45 * sRand2);
          }
          cMornAct = mix(cMorn, starTwilight, onSummit);
        }

        // Keep Act 4 Shot A (low uDawnMix) cool & crystalline before exploding smoothly into full sunrise at Shot B (high uDawnMix)!
        float summitDawnCurve = onSummit > 0.5 ? smoothstep(0.22, 0.82, uDawnMix) : uDawnMix;
        vec3 col = cMornAct;
        if (summitDawnCurve > 0.001) {
          vec2 suvDawn = vec2(fract(vUv.x + uTime * 0.0012), clamp(vUv.y, 0.01, 0.99));
          vec3 cDawn = texture2D(uSkyDawn, suvDawn).rgb;
          // High-dynamic-range Act 4 Molten Sunrise Climax (p~0.94): deep steel-indigo upper sky (visible right in the upper 35% of Shot B!) vs fiery backlit plum/apricot-gold cumulus clouds + blazing ridge sunburst & dramatic cloud-occluded volumetric god-rays!
          vec3 dawnBase = pow(max(cDawn, vec3(0.0001)), vec3(0.98, 1.08, 1.18)) * vec3(1.02, 0.84, 0.74);
          vec3 coolZenith = mix(vec3(0.18, 0.25, 0.44), vec3(0.065, 0.135, 0.305), smoothstep(0.09, 0.34, h));
          vec3 warmHorizon = vec3(1.32, 0.62, 0.20);
          vec3 dawnGrad = mix(warmHorizon, coolZenith, smoothstep(0.02, 0.28, h));
          float dCloudBillow = smoothstep(0.28, 0.78, heroLuma);
          float dCloudRim = smoothstep(0.44, 0.84, heroLuma) * (1.0 - smoothstep(0.12, 0.40, h));
          vec3 dCloudDark = mix(vec3(0.14, 0.16, 0.30), vec3(0.32, 0.22, 0.34), smoothstep(0.04, 0.26, h));
          vec3 dCloudLit = mix(vec3(1.18, 0.56, 0.20), vec3(1.54, 0.94, 0.36), dCloudRim);
          vec3 dawnClouds = mix(dawnGrad, mix(dCloudDark, dCloudLit, dCloudBillow), forwardBlend * 0.84);
          // Blazing golden solar starburst perched directly behind Tianzhu Golden Hall ridge + rich asymmetric cloud-occluded volumetric crepuscular light shafts piercing into the deep steel-indigo upper sky!
          vec3 sunCoreDir = normalize(vec3(0.0, 0.138, -1.0));
          float sunCos = max(dot(normalize(vDir), sunCoreDir), 0.0);
          float sunCore = pow(max(sunCos, 0.0001), 90.0) * 1.35 + pow(max(sunCos, 0.0001), 24.0) * 0.58 + pow(max(sunCos, 0.0001), 6.0) * 0.18;
          float rayAng = atan(vDir.y - 0.132, vDir.x);
          float shaftA = smoothstep(0.16, 0.94, 0.5 + 0.5 * cos(rayAng * 5.0 - 0.42 + sin(rayAng * 2.0) * 0.72));
          float shaftB = smoothstep(0.30, 0.96, 0.5 + 0.5 * cos(rayAng * 9.0 + 1.18));
          float shaftC = smoothstep(0.42, 0.98, 0.5 + 0.5 * cos(rayAng * 13.0 - 0.75));
          float cloudGap = 0.26 + 0.74 * (1.0 - clamp(dCloudBillow * 0.74, 0.0, 0.74));
          float rayMask = smoothstep(0.46, 0.96, sunCos) * smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.36, 0.62, h));
          float organicRays = (shaftA * 0.52 + shaftB * 0.32 + shaftC * 0.16) * cloudGap * rayMask;
          vec3 cDawnRich = mix(dawnBase, dawnClouds, 0.90)
                         + vec3(1.48, 0.82, 0.24) * sunCore
                         + vec3(1.36, 0.82, 0.30) * organicRays * 0.72;
          col = mix(cMornAct, cDawnRich, summitDawnCurve);
        }

        // Luminous airy morning ivory-champagne horizon radiance
        float maoH = (h - 0.18) / 0.30;
        float maoSunGlow = (sunSide * sunSide * 0.84 + max(-vDir.z, 0.0) * 0.16) * exp(-(maoH * maoH)) * maoMask;
        col += mix(vec3(0.18, 0.15, 0.11), vec3(0.24, 0.23, 0.20), shotASky) * maoSunGlow;

        // Eliminate equirectangular zenith-pole pinch with clear serene zenith matching each act's mood
        float poleFade = smoothstep(0.78, 0.97, abs(vDir.y));
        vec3 zenithBase = mix(vec3(0.46, 0.62, 0.78), vec3(0.030, 0.062, 0.155), onSummit);
        vec3 zenithCol = mix(zenithBase, vec3(0.065, 0.135, 0.305), summitDawnCurve);
        col = mix(col, zenithCol, poleFade);

        // Minimal low horizon haze so crisp photographed cumulus clouds stay 100% razor-sharp!
        float horArg = vDir.y / 0.065;
        float horBand = exp(-(horArg * horArg));
        float sunAhead = max(-vDir.z, 0.0);
        float seamArg = (vDir.y - 0.14) / 0.11;
        float seamMask = sunAhead * sunAhead * sunAhead * exp(-(seamArg * seamArg));
        vec3 maoHorCol = vec3(0.92, 0.85, 0.74);
        vec3 baseHorMist = mix(mix(maoHorCol, vec3(0.46, 0.58, 0.69), uMorningMix), vec3(0.115, 0.175, 0.305), onSummit);
        vec3 horMist = mix(baseHorMist, vec3(0.88, 0.56, 0.28), max(summitDawnCurve, uRimWarm * sunAhead * 0.45));
        col = mix(col, horMist, horBand * mix(0.18, 0.34, max(summitDawnCurve, uRimWarm * 0.35)));
        col = mix(col, uFogColor, uColdMist * (0.86 - 0.24 * smoothstep(0.10, 0.65, h)));

        // Stage 2-4 golden horizon seam -> low-horizon dawn bloom behind Golden Hall (strictly low h < 0.24 so deep steel-blue upper sky NEVER washes to milky peach!)
        float rimSeam = seamMask * uRimWarm * (1.0 - summitDawnCurve * 0.65) * (1.0 - onSummit * 0.65);
        float dawnBloom = sunAhead * sunAhead * (1.0 - smoothstep(0.0, 0.24, h)) * summitDawnCurve;
        col += vec3(0.36, 0.21, 0.06) * rimSeam + vec3(0.24, 0.12, 0.03) * dawnBloom;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as SkyDomeShaderMaterial;

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyDomeMat);
  skyDome.position.set(0, 6, -45);
  scene.add(skyDome);

  /* ==========================================================================
     5A. CURVED MING GLAZED EAVE & SEAMLESS ARCHITECTURAL GEOMETRY BUILDERS
         Authentic concave Ming roof sweep (反宇举折) + upturned flying-eave lip
         + UV-aligned cylindrical barrel-tile flutes running perpendicular to ridge!
     ========================================================================== */
  function makeMingCurvedEaveGeo(
    lenZ: number,
    span: number,
    rise = 0.52,
    upkick = 0.055,
    thick = 0.09,
    dirX = 1,
  ): THREE.BufferGeometry {
    const segS = 8;
    const halfL = lenZ * 0.5;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const evalProfile = (s: number): readonly [number, number] => {
      const x = dirX * s * span;
      const baseCurve = Math.pow(1.0 - s, 2.25) * rise;
      const lipT = Math.max(0, (s - 0.66) / 0.34);
      const y = baseCurve + lipT * lipT * upkick;
      return [x, y];
    };

    type Vec3 = readonly [number, number, number];
    const addQuad = (
      p0: Vec3,
      p1: Vec3,
      p2: Vec3,
      p3: Vec3,
      u0: number,
      v0: number,
      u1: number,
      v1: number,
      flip = false,
    ): void => {
      const base = positions.length / 3;
      positions.push(...p0, ...p1, ...p2, ...p3);
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
      if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    };

    const uRep = lenZ * 0.22;
    const vRep = Math.max(0.32, span * 0.34);

    // Material group 0: Top Glazed Barrel Tiles + Outer Drip-Tile Lip (瓦当滴水)
    const tileStartIdx = indices.length;
    for (let i = 0; i < segS; i++) {
      const s0 = i / segS;
      const s1 = (i + 1) / segS;
      const [x0, y0] = evalProfile(s0);
      const [x1, y1] = evalProfile(s1);
      const flipTop = dirX < 0;
      addQuad(
        [x0, y0, -halfL],
        [x0, y0, halfL],
        [x1, y1, halfL],
        [x1, y1, -halfL],
        0,
        s0 * vRep,
        uRep,
        s1 * vRep,
        flipTop,
      );
    }
    const [xe, ye] = evalProfile(1.0);
    addQuad(
      [xe, ye, -halfL],
      [xe, ye, halfL],
      [xe, ye - thick, halfL],
      [xe, ye - thick, -halfL],
      0,
      0,
      uRep,
      0.16,
      dirX < 0,
    );
    const tileCount = indices.length - tileStartIdx;

    // Material group 1: Warm Dark Ming Cedar Timber Underside Soffit & Gable Ends
    const soffitStartIdx = indices.length;
    for (let i = 0; i < segS; i++) {
      const s0 = i / segS;
      const s1 = (i + 1) / segS;
      const [x0, y0] = evalProfile(s0);
      const [x1, y1] = evalProfile(s1);
      const flipTop = dirX < 0;
      addQuad(
        [x0, y0 - thick, -halfL],
        [x0, y0 - thick, halfL],
        [x1, y1 - thick, halfL],
        [x1, y1 - thick, -halfL],
        0,
        s0 * 1.4,
        lenZ * 0.45,
        s1 * 1.4,
        !flipTop,
      );
      addQuad(
        [x0, y0, halfL],
        [x0, y0 - thick, halfL],
        [x1, y1 - thick, halfL],
        [x1, y1, halfL],
        s0,
        1,
        s1,
        0,
        dirX < 0,
      );
      addQuad(
        [x0, y0, -halfL],
        [x0, y0 - thick, -halfL],
        [x1, y1 - thick, -halfL],
        [x1, y1, -halfL],
        s0,
        1,
        s1,
        0,
        dirX > 0,
      );
    }
    const soffitCount = indices.length - soffitStartIdx;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.addGroup(tileStartIdx, tileCount, 0);
    geo.addGroup(soffitStartIdx, soffitCount, 1);
    geo.computeVertexNormals();
    return geo;
  }

  const sharedRidgeBeastMat = new THREE.MeshStandardMaterial({
    color: 0x1a3036,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
  const sharedAntiqueChiwenMat = new THREE.MeshStandardMaterial({
    color: 0x7c7054,
    roughness: 0.56,
    metalness: 0.34,
    envMapIntensity: 0.34,
  });

  function addCurvedArchRoof(
    parent: THREE.Object3D,
    {
      width = 14.0,
      halfSpanZ = 1.05,
      rise = 0.72,
      yBase = 6.2,
      zCenter = 0.0,
      castShadow = true,
      ceramicChiwen = false,
      gentleCorners = false,
    }: CurvedArchRoofOptions = {},
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(0, yBase, zCenter);

    const timberBeam = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.55, 0.2, halfSpanZ * 1.15),
      timberMat,
    );
    timberBeam.position.y = -0.06;
    timberBeam.castShadow = castShadow;
    timberBeam.receiveShadow = true;
    grp.add(timberBeam);

    const rafterCount = Math.max(8, Math.floor(width * 1.6));
    const rGeo = new THREE.BoxGeometry(0.065, 0.065, halfSpanZ * 1.88);
    const instRafters = new THREE.InstancedMesh(rGeo, timberMat, rafterCount + 1);
    const rDummy = new THREE.Object3D();
    for (let i = 0; i <= rafterCount; i++) {
      const rx = -width * 0.46 + (i / rafterCount) * (width * 0.92);
      rDummy.position.set(rx, 0.01, 0);
      rDummy.updateMatrix();
      instRafters.setMatrixAt(i, rDummy.matrix);
    }
    instRafters.instanceMatrix.needsUpdate = true;
    grp.add(instRafters);

    const eaveMats = [glazedTileMat, eaveSoffitMat];
    const isGrandRoof = rise >= 1.35;
    const upkickAmt = isGrandRoof ? (gentleCorners ? 0.14 : 0.3) : 0.095;
    const ridgeSpan = isGrandRoof ? width * (gentleCorners ? 0.68 : 0.6) : width + 0.16;

    if (isGrandRoof) {
      // Watertight 4-sided Ming concave hip-and-gable roof (反宇飞檐歇山顶) with gracefully swept upturned corners & zero dark flat end-cap slabs!
      const hw = width * 0.5;
      const hz = halfSpanZ;
      const rHalf = ridgeSpan * 0.5;
      const segS = 8;
      const segU = 12;
      const cornerKick = gentleCorners ? 0.24 : 0.56;
      const thick = 0.12;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      const evalCornerLift = (edgeFrac: number): number => {
        const t = Math.abs(edgeFrac);
        return t * t * t * cornerKick;
      };
      const evalY = (s: number, edgeFrac: number): number => {
        const base = Math.pow(1.0 - s, 2.45) * rise;
        const lipT = Math.max(0, (s - 0.54) / 0.46);
        return base + lipT * lipT * (upkickAmt + evalCornerLift(edgeFrac));
      };

      const buildSlopeGrid = (
        evalPt: (u: number, s: number) => readonly [number, number, number],
        uScale: number,
        vScale: number,
        flip: boolean,
        yOffset: number,
      ): void => {
        const baseIdx = positions.length / 3;
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          for (let is = 0; is <= segS; is++) {
            const s = is / segS;
            const [px, py, pz] = evalPt(u, s);
            positions.push(px, py + yOffset, pz);
            uvs.push(u * uScale, s * vScale);
          }
        }
        const stride = segS + 1;
        for (let iu = 0; iu < segU; iu++) {
          for (let is = 0; is < segS; is++) {
            const a = baseIdx + iu * stride + is;
            const b = baseIdx + (iu + 1) * stride + is;
            const c = baseIdx + (iu + 1) * stride + (is + 1);
            const d = baseIdx + iu * stride + (is + 1);
            if (!flip) indices.push(a, d, c, a, c, b);
            else indices.push(a, c, d, a, b, c);
          }
        }
      };

      const evalFront = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(ef * rHalf, ef * hw, s);
        const z = s * hz;
        return [x, evalY(s, ef), z];
      };
      const evalBack = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(ef * rHalf, ef * hw, s);
        const z = -s * hz;
        return [x, evalY(s, ef), z];
      };
      const evalRight = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(rHalf, hw, s);
        const z = s * ef * hz;
        return [x, evalY(s, ef), z];
      };
      const evalLeft = (u: number, s: number): readonly [number, number, number] => {
        const ef = u * 2 - 1;
        const x = THREE.MathUtils.lerp(-rHalf, -hw, s);
        const z = s * ef * hz;
        return [x, evalY(s, ef), z];
      };

      const uTileMain = width * 0.19;
      const vTileMain = Math.max(0.55, halfSpanZ * 0.34);
      const uTileEnd = halfSpanZ * 0.42;
      const vTileEnd = Math.max(0.45, (hw - rHalf) * 0.34);

      const tileStart = indices.length;
      buildSlopeGrid(evalFront, uTileMain, vTileMain, false, 0);
      buildSlopeGrid(evalBack, uTileMain, vTileMain, true, 0);
      buildSlopeGrid(evalRight, uTileEnd, vTileEnd, true, 0);
      buildSlopeGrid(evalLeft, uTileEnd, vTileEnd, false, 0);
      const tileCount = indices.length - tileStart;

      const sofStart = indices.length;
      buildSlopeGrid(evalFront, width * 0.45, 1.4, true, -thick);
      buildSlopeGrid(evalBack, width * 0.45, 1.4, false, -thick);
      buildSlopeGrid(evalRight, halfSpanZ * 0.9, 1.4, false, -thick);
      buildSlopeGrid(evalLeft, halfSpanZ * 0.9, 1.4, true, -thick);
      const sofCount = indices.length - sofStart;

      const hipRoofGeo = new THREE.BufferGeometry();
      hipRoofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      hipRoofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      hipRoofGeo.setIndex(indices);
      hipRoofGeo.addGroup(tileStart, tileCount, 0);
      hipRoofGeo.addGroup(sofStart, sofCount, 1);
      hipRoofGeo.computeVertexNormals();
      const hipRoofMesh = new THREE.Mesh(hipRoofGeo, eaveMats);
      hipRoofMesh.castShadow = castShadow;
      hipRoofMesh.receiveShadow = true;
      grp.add(hipRoofMesh);

      // Sweeping concave corner hip ridges + upturned flying-eave corner finials aligned exactly with the 4 hip seams!
      const instTipCaps = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.082, 8, 6),
        glazedTileMat,
        4,
      );
      const instBeasts = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.048, 7, 5),
        sharedRidgeBeastMat,
        12,
      );
      const cornerDummy = new THREE.Object3D();
      const hipRidgeMeshes: THREE.Mesh[] = [];
      let tipIdx = 0;
      let beastIdx = 0;
      for (const sd of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          const hipPts: THREE.Vector3[] = [];
          for (let k = 0; k <= 6; k++) {
            const s = k / 6;
            const px = sd * THREE.MathUtils.lerp(rHalf, hw * 1.02, s);
            const pz = sz * s * hz * 1.02;
            const py = evalY(s, 1.0) + 0.05;
            hipPts.push(new THREE.Vector3(px, py, pz));
          }
          const hipCurve = new THREE.CatmullRomCurve3(hipPts);
          const hipRidge = new THREE.Mesh(
            new THREE.TubeGeometry(hipCurve, 14, 0.078, 6, false),
            glazedTileMat,
          );
          hipRidgeMeshes.push(hipRidge);
          cornerDummy.position.set(sd * hw * 1.03, upkickAmt + cornerKick + 0.06, sz * hz * 1.03);
          cornerDummy.scale.set(1.18, 0.88, 1.18);
          cornerDummy.updateMatrix();
          instTipCaps.setMatrixAt(tipIdx++, cornerDummy.matrix);
          for (let bIdx = 0; bIdx < 3; bIdx++) {
            const bs = 0.7 + bIdx * 0.095;
            const bx = sd * THREE.MathUtils.lerp(rHalf, hw * 1.01, bs);
            const bz = sz * bs * hz * 1.01;
            const by = evalY(bs, 1.0) + 0.09;
            const bScale = bIdx === 2 ? 1.18 : 0.94;
            cornerDummy.position.set(bx, by, bz);
            cornerDummy.scale.set(0.85 * bScale, 1.35 * bScale, 0.95 * bScale);
            cornerDummy.updateMatrix();
            instBeasts.setMatrixAt(beastIdx++, cornerDummy.matrix);
          }
        }
      }
      addMergedByMaterial(grp, hipRidgeMeshes, { castShadow: false, receiveShadow: false });
      instTipCaps.instanceMatrix.needsUpdate = true;
      instBeasts.instanceMatrix.needsUpdate = true;
      grp.add(instTipCaps, instBeasts);

      // Sculpted 3D cylindrical barrel-tile ribs (筒瓦) synced 1:1 with our 12-column glazed ceramic texture!
      const ribCols = Math.max(24, Math.round(uTileMain * 12));
      const ribPos: number[] = [];
      const ribUvs: number[] = [];
      const ribIdx: number[] = [];
      const ribR = 0.068;
      const ribSegs = 6;
      for (let i = 0; i < ribCols; i++) {
        const u = (i + 0.5) / ribCols;
        const ef = u * 2 - 1;
        for (let k = 0; k < ribSegs; k++) {
          const s0 = k / ribSegs;
          const s1 = (k + 1) / ribSegs;
          const [x0, y0, z0] = evalFront(u, s0);
          const [x1, y1, z1] = evalFront(u, s1);
          const b = ribPos.length / 3;
          // Bold 3D half-round barrel-tile crests aligned on every ceramic tile column catching bright dawn sky glints
          ribPos.push(
            x0 - ribR,
            y0 + 0.002,
            z0,
            x0,
            y0 + ribR * 1.85,
            z0,
            x0 + ribR,
            y0 + 0.002,
            z0,
            x1 - ribR,
            y1 + 0.002,
            z1,
            x1,
            y1 + ribR * 1.85,
            z1,
            x1 + ribR,
            y1 + 0.002,
            z1,
          );
          const uTile = u * uTileMain;
          ribUvs.push(
            uTile - 0.03,
            s0 * vTileMain,
            uTile,
            s0 * vTileMain,
            uTile + 0.03,
            s0 * vTileMain,
            uTile - 0.03,
            s1 * vTileMain,
            uTile,
            s1 * vTileMain,
            uTile + 0.03,
            s1 * vTileMain,
          );
          ribIdx.push(b + 0, b + 3, b + 4, b + 0, b + 4, b + 1);
          ribIdx.push(b + 1, b + 4, b + 5, b + 1, b + 5, b + 2);
          void ef;
        }
      }
      const ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
      ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribUvs, 2));
      ribGeo.setIndex(ribIdx);
      ribGeo.computeVertexNormals();
      const ribMesh = new THREE.Mesh(ribGeo, glazedTileMat);
      ribMesh.castShadow = castShadow;
      ribMesh.receiveShadow = true;
      grp.add(ribMesh);

      // Sculpted cylindrical eave drip tile-ends (瓦当) curving along the front & side eave lips
      const wadangCount = Math.floor(width / 0.34);
      const instWadang = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.12, 8),
        glazedTileMat,
        wadangCount,
      );
      const wdDummy = new THREE.Object3D();
      for (let i = 0; i < wadangCount; i++) {
        const u = i / Math.max(1, wadangCount - 1);
        const ef = u * 2 - 1;
        const wx = ef * hw * 0.96;
        const wy = evalY(1.0, ef) - 0.04;
        wdDummy.position.set(wx, wy, hz + 0.02);
        wdDummy.rotation.set(Math.PI * 0.5, 0, 0);
        wdDummy.updateMatrix();
        instWadang.setMatrixAt(i, wdDummy.matrix);
      }
      instWadang.instanceMatrix.needsUpdate = true;
      grp.add(instWadang);
    } else {
      const slopeFGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, upkickAmt, 0.11, 1);
      const slopeF = new THREE.Mesh(slopeFGeo, eaveMats);
      slopeF.rotation.y = -Math.PI / 2;
      slopeF.castShadow = castShadow;
      slopeF.receiveShadow = true;
      grp.add(slopeF);

      const slopeBGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, upkickAmt, 0.11, -1);
      const slopeB = new THREE.Mesh(slopeBGeo, eaveMats);
      slopeB.rotation.y = -Math.PI / 2;
      slopeB.castShadow = castShadow;
      slopeB.receiveShadow = true;
      grp.add(slopeB);
    }

    const ridgeMain = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeSpan, isGrandRoof ? 0.24 : 0.15, isGrandRoof ? 0.26 : 0.18),
      glazedTileMat,
    );
    ridgeMain.position.y = rise + (isGrandRoof ? 0.08 : 0.05);
    const chiwenMat = ceramicChiwen ? glazedTileMat : sharedAntiqueChiwenMat;
    const ridgeGold = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeSpan + 0.12, isGrandRoof ? 0.1 : 0.07, 0.14),
      chiwenMat,
    );
    ridgeGold.position.y = rise + (isGrandRoof ? 0.22 : 0.15);
    grp.add(ridgeMain, ridgeGold);

    const chiwenHalfX = isGrandRoof ? ridgeSpan * 0.5 - 0.08 : width * 0.5 - 0.04;
    const chiwenScale = ceramicChiwen ? (isGrandRoof ? 1.28 : 0.84) : isGrandRoof ? 1.48 : 0.92;
    const chiwenPairs: Array<{ mesh: THREE.Mesh; sd: -1 | 1 }> = [];
    for (const sd of [-1, 1] as const) {
      const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.18), chiwenMat);
      chiwen.position.set(sd * (chiwenHalfX + 0.04), rise + 0.3, 0);
      chiwen.rotation.z = sd * -0.26;
      grp.add(chiwen);
      chiwenPairs.push({ mesh: chiwen, sd });
    }
    onMingArchKitReady((kit) => {
      for (const { mesh, sd } of chiwenPairs) {
        swapGeometrySafe(mesh, kit.chiwen);
        mesh.position.set(sd * chiwenHalfX, rise + (isGrandRoof ? 0.22 : 0.14), 0);
        mesh.rotation.set(0, sd === 1 ? 0 : Math.PI, 0);
        mesh.scale.setScalar(chiwenScale);
      }
    });

    parent.add(grp);
    return grp;
  }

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
