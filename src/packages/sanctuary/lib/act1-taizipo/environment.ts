import * as THREE from 'three';
import { STAIR_Z1, TERRACE2_Y, TERRACE3_Y } from '../../../topography';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import type { SanctuaryTexLoader } from '../craft/materials';
import {
  buildFloatingFoliageSystem,
  type CloudSheetEntry,
  type CloudSheetUniforms,
  type FloatingLeafEntry,
  type MistMoteUniforms,
  type UpdateFloatingLeavesOptions,
} from './floating-foliage';
import {
  buildLightCurtainsSystem,
  smooth01,
  type CurtainEntry,
  type CurtainSpec,
  type LightCurtainUniforms,
} from './light-curtains';
import type { ArchPortalUniforms, TypedShaderMat } from './terrace-architecture';

export type {
  CloudSheetEntry,
  CloudSheetUniforms,
  CurtainEntry,
  CurtainSpec,
  FloatingLeafEntry,
  LightCurtainUniforms,
  MistMoteUniforms,
  UpdateFloatingLeavesOptions,
};

export interface MountainAtmosphereUniforms {
  uTime: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uColdMist?: THREE.IUniform<number>;
  uMap?: THREE.IUniform<THREE.Texture>;
  uOpacity?: THREE.IUniform<number>;
}

export type MountainAtmosphereShaderMat = THREE.ShaderMaterial & {
  uniforms: MountainAtmosphereUniforms;
};

export interface MountainRingEntry {
  readonly mat: MountainAtmosphereShaderMat;
  readonly mesh: THREE.Mesh;
  readonly baseY: number;
  readonly baseZ: number;
  readonly parallaxZ: number;
}

export interface UpdateLightCurtainsOptions {
  readonly t: number;
  readonly dt: number;
  readonly gateActive: boolean;
  readonly camera: THREE.PerspectiveCamera;
  readonly raycaster: THREE.Raycaster;
  readonly mouseNdc: THREE.Vector2;
  readonly mouseSmooth: THREE.Vector2;
  readonly archPortalMat: TypedShaderMat<ArchPortalUniforms>;
  readonly archPortalMesh: THREE.Mesh;
  readonly reducedMotion?: boolean;
}

export interface LightCurtainsUpdateResult {
  readonly act2CurtainVis: number;
  readonly act4CurtainVis: number;
}

export interface BuildMountainEnvironmentOptions {
  readonly scene: THREE.Scene;
  readonly fogAct1: THREE.Color;
  readonly cloudPuffTexs: readonly THREE.Texture[];
  readonly maxAniso: number;
  readonly isMobile: boolean;
  readonly curDpr: number;
  readonly loadTex?: SanctuaryTexLoader | null;
}

export interface MountainEnvironment {
  readonly curtainEntries: readonly CurtainEntry[];
  readonly mountainRingEntries: readonly MountainRingEntry[];
  readonly mountainMats: readonly MountainAtmosphereShaderMat[];
  readonly xianshanPanoramaMat: MountainAtmosphereShaderMat | null;
  ensureDistantPeakPhotos(maxTier?: number): void;
  setTaijiInspectFade(mix: number, dt?: number): void;
  readonly nearCliffMat: MountainAtmosphereShaderMat;
  readonly floatingLeaves: readonly FloatingLeafEntry[];
  readonly moteMat: TypedShaderMat<MistMoteUniforms>;
  readonly mistMotes: THREE.Points;
  readonly cloudSheets: readonly CloudSheetEntry[];
  updateLightCurtains(opts: UpdateLightCurtainsOptions): LightCurtainsUpdateResult;
  updateFloatingLeaves(opts: UpdateFloatingLeavesOptions): void;
}

interface DistantPeakPhotoEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: MountainAtmosphereShaderMat;
  readonly url: string;
  readonly baseOpacity: number;
  readonly isXianshan: boolean;
  readonly actTier: number;
  loaded: boolean;
  ready: boolean;
  loadFade: number;
}

export function buildMountainEnvironment({
  scene,
  fogAct1,
  cloudPuffTexs,
  maxAniso,
  isMobile,
  curDpr,
  loadTex = null,
}: BuildMountainEnvironmentOptions): MountainEnvironment {
  const lightCurtains = buildLightCurtainsSystem({ scene, maxAniso });
  const { curtainEntries } = lightCurtains;

  /* ==========================================================================
     6. 3-TIER LAYERED WUDANG MOUNTAINS, INK PINES, FLOATING LEAVES & MIST
     ========================================================================== */
  function parseVec3Csv(csv: string): THREE.Vector3 {
    const parts = csv.split(',').map((s) => Number(s.trim()));
    return new THREE.Vector3(parts[0] || 0, parts[1] || 0, parts[2] || 0);
  }

  function makeMountainRing({
    radius,
    height,
    yPos,
    seed,
    baseH,
    amp,
    peakColA,
    peakColB,
    rimGain,
    cloudBelt,
    fogBlend = 0.26,
    parallaxZ = 0.72,
  }: {
    readonly radius: number;
    readonly height: number;
    readonly yPos: number;
    readonly seed: number;
    readonly baseH: number;
    readonly amp: number;
    readonly peakColA: string;
    readonly peakColB: string;
    readonly rimGain: number;
    readonly cloudBelt: number;
    readonly fogBlend?: number;
    readonly parallaxZ?: number;
  }): MountainRingEntry {
    const uniforms = {
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uColdMist: { value: 0.0 },
      uRingParamsA: { value: new THREE.Vector4(seed, baseH, amp * 0.88, amp * 0.14) },
      uRingParamsB: { value: new THREE.Vector3(rimGain, cloudBelt, fogBlend) },
      uPeakColA: { value: parseVec3Csv(peakColA) },
      uPeakColB: { value: parseVec3Csv(peakColB) },
    };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uMorningMix;
        uniform float uDawnMix;
        uniform float uColdMist;
        uniform vec4 uRingParamsA;
        uniform vec3 uRingParamsB;
        uniform vec3 uPeakColA;
        uniform vec3 uPeakColB;
        varying vec2 vUv;
        float hash1(float n) { return fract(sin(n) * 43758.5453123); }
        float noise1(float x) {
          float i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(hash1(i), hash1(i + 1.0), f);
        }
        float ridged1(float x) {
          float v = 0.0, a = 0.54, freq = 1.0;
          for (int i = 0; i < 5; i++) {
            float n = 1.0 - abs(noise1(x * freq) * 2.0 - 1.0);
            v += a * n * n;
            freq *= 2.12;
            a *= 0.48;
          }
          return v;
        }
        void main() {
          float a = vUv.x * 6.2831853 + uRingParamsA.x;
          // Organic rolling Wudang mountain domes blended with subtle forested ridges (eliminates spiky shark-tooth cutouts!)
          float smoothDome = noise1(a * 2.1 + 0.7) * 0.62 + noise1(a * 4.6 + 2.3) * 0.28 + noise1(a * 9.5 + 5.1) * 0.10;
          float ridge = mix(smoothDome, ridged1(a * 2.1 + 1.3), 0.36);
          float pineCrest = smoothstep(0.48, 0.92, noise1(a * 38.0 + 4.1)) * 0.012;
          float h = uRingParamsA.y + uRingParamsA.z * (ridge - 0.42) + pineCrest
                  + uRingParamsA.w * sin(a * 3.0 + 0.5);

          float mtn = 1.0 - smoothstep(h - 0.012, h + 0.012, vUv.y);
          if (mtn < 0.01) discard;

          float cliffCrease = ridged1(a * 11.0 + vUv.y * 2.4);
          float valleyMist = smoothstep(0.08, 0.58, vUv.y);
          float ridgeBand = smoothstep(h - 0.065, h, vUv.y);
          vec3 baseCol = mix(uPeakColA, uPeakColB, uMorningMix);
          baseCol *= (0.78 + 0.32 * cliffCrease);
          baseCol = mix(baseCol, baseCol * vec3(1.06, 0.92, 0.80), uDawnMix * 0.58);
          vec3 mistBase = mix(uFogColor * 0.92, vec3(0.84, 0.81, 0.74), 0.44 - 0.14 * uMorningMix);
          mistBase = mix(mistBase, vec3(0.80, 0.70, 0.56), uDawnMix * 0.68);
          vec3 col = mix(mistBase, baseCol, valleyMist);
          vec3 rimCol = mix(vec3(0.92, 0.84, 0.68), vec3(0.84, 0.80, 0.70), uMorningMix);
          rimCol = mix(rimCol, vec3(0.88, 0.72, 0.44), uDawnMix);
          col = mix(col, rimCol, ridgeBand * (uRingParamsB.x + 0.08 + uDawnMix * 0.12));

          float cWave = 0.5 + 0.5 * sin(a * 5.0 + uTime * 0.09 + vUv.y * 14.0);
          float beltD = (vUv.y - 0.30) / 0.14;
          float belt = exp(-(beltD * beltD)) * (0.55 + 0.45 * cWave) * uRingParamsB.y;
          vec3 cloudCol = mix(uFogColor * 0.94, vec3(0.88, 0.85, 0.79), 0.44 - 0.12 * uMorningMix);
          cloudCol = mix(cloudCol, vec3(0.78, 0.68, 0.54), uDawnMix * 0.68);
          col = mix(col, cloudCol, clamp(belt, 0.0, 0.76));
          col = mix(col, uFogColor, max(uRingParamsB.z * (1.0 - ridgeBand * 0.45), uColdMist * 0.94));
          col = min(col, mix(vec3(0.96), uFogColor * 0.92 + vec3(0.06, 0.04, 0.01) * ridgeBand, uDawnMix));

          float bottomFade = smoothstep(0.0, 0.08, vUv.y);
          gl_FragColor = vec4(col, mtn * bottomFade * 0.96);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as MountainAtmosphereShaderMat;

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height, 84, 1, true),
      mat,
    );
    mesh.position.set(0, yPos, -48);
    mesh.renderOrder = -3;
    scene.add(mesh);
    return { mat, mesh, baseY: yPos, baseZ: -48, parallaxZ };
  }

  const mountainRingEntries: MountainRingEntry[] = [
    makeMountainRing({
      radius: 138,
      height: 82,
      yPos: 8,
      seed: 0.7,
      baseH: 0.28,
      amp: 0.1,
      peakColA: '0.32, 0.41, 0.45',
      peakColB: '0.38, 0.46, 0.51',
      rimGain: 0.1,
      cloudBelt: 0.74,
      fogBlend: 0.68,
      parallaxZ: 0.84,
    }),
    makeMountainRing({
      radius: 94,
      height: 54,
      yPos: 2,
      seed: 2.6,
      baseH: 0.24,
      amp: 0.09,
      peakColA: '0.26, 0.36, 0.40',
      peakColB: '0.32, 0.41, 0.46',
      rimGain: 0.08,
      cloudBelt: 0.78,
      fogBlend: 0.62,
      parallaxZ: 0.58,
    }),
  ];
  const mountainMats: MountainAtmosphereShaderMat[] = mountainRingEntries.map((e) => e.mat);

  function makeCraggyCliffMat({
    seed = 0.0,
    baseColA = '0.16, 0.27, 0.37',
    baseColB = '0.23, 0.35, 0.46',
    fogMix = 0.18,
    opacity = 0.94,
    act1Only = false,
  }: {
    readonly seed?: number;
    readonly baseColA?: string;
    readonly baseColB?: string;
    readonly fogMix?: number;
    readonly opacity?: number;
    readonly act1Only?: boolean;
  }): MountainAtmosphereShaderMat {
    const uniforms = {
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uMorningMix: { value: 0 },
      uDawnMix: { value: 0 },
      uCliffParams: { value: new THREE.Vector4(seed, fogMix, opacity, act1Only ? 1.0 : 0.0) },
      uBaseColA: { value: parseVec3Csv(baseColA) },
      uBaseColB: { value: parseVec3Csv(baseColB) },
    };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uMorningMix;
        uniform float uDawnMix;
        uniform vec4 uCliffParams;
        uniform vec3 uBaseColA;
        uniform vec3 uBaseColB;
        varying vec2 vUv;
        float h1(float n) { return fract(sin(n) * 43758.5453); }
        float n1(float x) {
          float i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(h1(i), h1(i + 1.0), f);
        }
        float ridge1(float x) {
          float v = 0.0, a = 0.55, fr = 1.0;
          for (int i = 0; i < 5; i++) {
            float n = 1.0 - abs(n1(x * fr) * 2.0 - 1.0);
            v += a * n * n;
            fr *= 2.15;
            a *= 0.46;
          }
          return v;
        }
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                     mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          float x = vUv.x * 7.2 + uCliffParams.x;
          float rMain = ridge1(x * 0.72);
          float pineTeeth = smoothstep(0.45, 0.95, n1(x * 26.0)) * 0.022 * smoothstep(0.28, 0.65, rMain);
          float h = 0.24 + 0.44 * rMain + 0.07 * ridge1(x * 2.8 + 4.1) + pineTeeth;
          float mask = 1.0 - smoothstep(h - 0.008, h + 0.008, vUv.y);
          if (mask < 0.01) discard;
          float edgeFade = smoothstep(0.0, 0.10, vUv.x) * (1.0 - smoothstep(0.90, 1.0, vUv.x));

          float strata = vn(vec2(x * 5.2, vUv.y * 16.0)) * 0.65 + vn(vec2(x * 14.0, vUv.y * 6.0)) * 0.35;
          vec3 rock = mix(uBaseColA, uBaseColB, uMorningMix) * (0.72 + 0.48 * strata);
          float crestLight = smoothstep(h - 0.075, h, vUv.y);
          rock = mix(rock, vec3(0.84, 0.87, 0.88), crestLight * 0.26);

          float mNoise = vn(vec2(x * 1.4 - uTime * 0.08, vUv.y * 4.5));
          float waistMist = (1.0 - smoothstep(0.08, 0.56, vUv.y)) * (0.48 + 0.52 * mNoise);
          vec3 mistCol = mix(uFogColor * 0.94, vec3(0.89, 0.86, 0.80), 0.46 - 0.12 * uMorningMix);
          vec3 col = mix(rock, mistCol, clamp(waistMist * 0.86, 0.0, 0.92));
          float actGate = uCliffParams.w > 0.5 ? (1.0 - smoothstep(0.01, 0.18, uMorningMix)) : 1.0;
          col = mix(col, uFogColor, uCliffParams.y);
          gl_FragColor = vec4(col, mask * edgeFade * actGate * uCliffParams.z);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as MountainAtmosphereShaderMat;
  }

  const nearCliffMat = makeCraggyCliffMat({
    seed: 1.4,
    baseColA: '0.24, 0.31, 0.29',
    baseColB: '0.28, 0.36, 0.35',
    fogMix: 0.28,
    opacity: 0.82,
  });
  const nearCliffL = new THREE.Mesh(new THREE.PlaneGeometry(118, 34), nearCliffMat);
  nearCliffL.position.set(-28.5, 6.8, -32.0);
  nearCliffL.rotation.y = Math.PI / 2 - 0.1;
  nearCliffL.renderOrder = -3;
  nearCliffL.matrixAutoUpdate = false;
  nearCliffL.updateMatrix();
  scene.add(nearCliffL);
  mountainMats.push(nearCliffMat);

  const midCliffMat = makeCraggyCliffMat({
    seed: 5.7,
    baseColA: '0.28, 0.36, 0.38',
    baseColB: '0.32, 0.41, 0.45',
    fogMix: 0.4,
    opacity: 0.68,
  });
  const midCliffL = new THREE.Mesh(new THREE.PlaneGeometry(148, 44), midCliffMat);
  midCliffL.position.set(-48.0, 10.5, -52.0);
  midCliffL.rotation.y = Math.PI / 2 - 0.05;
  midCliffL.renderOrder = -3;
  midCliffL.matrixAutoUpdate = false;
  midCliffL.updateMatrix();
  scene.add(midCliffL);
  mountainMats.push(midCliffMat);

  const act1EnvGroup = new THREE.Group();
  act1EnvGroup.name = 'Act1EnvPlatesGroup';
  scene.add(act1EnvGroup);

  // Ultra-Crisp Photographed Wudang Karst Peak Skyline & Ancient Cliff Pines (1600x900 pixel-perfect RGBA karst plate — ZERO procedural cones or flat cardboard cutouts!)
  if (typeof loadTex === 'function') {
    const karstPeaksTex = loadTex('/real_v7/zixiao_diorama/wudang_karst_peaks.webp', true);
    karstPeaksTex.wrapS = THREE.ClampToEdgeWrapping;
    karstPeaksTex.wrapT = THREE.ClampToEdgeWrapping;
    const canyonCliffTex = loadTex('/real_v7/zixiao_diorama/wudang_canyon_cliff.webp', true);
    canyonCliffTex.wrapS = THREE.ClampToEdgeWrapping;
    canyonCliffTex.wrapT = THREE.ClampToEdgeWrapping;
    const cypressLeftTex = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_l.webp', true);
    cypressLeftTex.wrapS = THREE.ClampToEdgeWrapping;
    cypressLeftTex.wrapT = THREE.ClampToEdgeWrapping;
    const cypressRightTex = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_r.webp', true);
    cypressRightTex.wrapS = THREE.ClampToEdgeWrapping;
    cypressRightTex.wrapT = THREE.ClampToEdgeWrapping;

    const makeKarstPlateMat = ({
      tex,
      flipX = false,
      fogMix = 0.34,
      warmLift = 0.04,
      opacity = 0.98,
      act1Only = false,
      edgeSoft = 0.07,
    }: {
      readonly tex: THREE.Texture;
      readonly flipX?: boolean;
      readonly fogMix?: number;
      readonly warmLift?: number;
      readonly opacity?: number;
      readonly act1Only?: boolean;
      readonly edgeSoft?: number;
    }): MountainAtmosphereShaderMat => {
      const uniforms = {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uMorningMix: { value: 0 },
        uDawnMix: { value: 0 },
        uKarstParamsA: { value: new THREE.Vector4(flipX ? 1.0 : 0.0, fogMix, warmLift, opacity) },
        uKarstParamsB: {
          value: new THREE.Vector3(act1Only ? 1.0 : 0.0, edgeSoft, edgeSoft <= 0.09 ? 1.0 : 0.0),
        },
      };
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform vec3 uFogColor;
          uniform float uMorningMix;
          uniform float uDawnMix;
          uniform vec4 uKarstParamsA;
          uniform vec3 uKarstParamsB;
          varying vec2 vUv;
          void main() {
            float ux = uKarstParamsA.x > 0.5 ? (1.0 - vUv.x) : vUv.x;
            vec4 smp = texture2D(uMap, vec2(ux, vUv.y));
            float actFade = uKarstParamsB.x > 0.5 ? (1.0 - smoothstep(0.01, 0.18, uMorningMix)) : 1.0;
            float es = max(uKarstParamsB.y, 0.001);
            float edgeX = smoothstep(0.0, es, vUv.x) * (1.0 - smoothstep(1.0 - es, 1.0, vUv.x));
            float edgeTop = 1.0 - smoothstep(0.95, 1.0, vUv.y);
            float alpha = smp.a * edgeX * edgeTop * actFade * uKarstParamsA.w;
            if (alpha < 0.02) discard;
            // Preserve true crisp photographed Wudang stratified limestone fissures & pine-bristling serrated ridges (ZERO flat grey clamping or blurry sine-wave overwrites!)
            float shotAMtn = smoothstep(-13.2, -5.2, cameraPosition.z);
            float colLum = dot(smp.rgb, vec3(0.299, 0.587, 0.114));
            float isDistantPeak = uKarstParamsB.z;
            // Preserve crisp photographed rock strata & dark pine contrast while unifying with warm morning atmosphere
            vec3 crispPhoto = mix(vec3(colLum), smp.rgb, 0.88);
            vec3 distantRock = crispPhoto * vec3(0.76, 0.82, 0.86);
            vec3 rockCol = mix(
              mix(vec3(colLum), smp.rgb, 0.86) * vec3(0.92, 0.94, 0.90),
              distantRock,
              isDistantPeak
            );
            float leftSun = smoothstep(0.08, 0.72, 1.0 - vUv.x) * smoothstep(0.24, 0.88, vUv.y);
            rockCol += vec3(0.22, 0.17, 0.10) * leftSun * uKarstParamsA.z * (1.0 - uMorningMix * 0.4);
            // Delicate valley mist at base + light warm golden morning aerial perspective keeping rock fissures & serrated pine ridges sharp!
            float baseMist = isDistantPeak > 0.5
              ? (1.0 - smoothstep(0.02, 0.24, vUv.y))
              : (1.0 - smoothstep(0.02, 0.28, vUv.y));
            float shotASpireFade = isDistantPeak > 0.5
              ? (1.0 - shotAMtn * smoothstep(0.38, 0.68, vUv.y) * smoothstep(0.16, 0.34, vUv.x) * (1.0 - smoothstep(0.50, 0.68, vUv.x)))
              : 1.0;
            vec3 aerialTint = isDistantPeak > 0.5
              ? mix(vec3(0.64, 0.64, 0.62), vec3(0.84, 0.78, 0.68), clamp(leftSun * 0.62 + baseMist * 0.46 + shotAMtn * 0.22, 0.0, 1.0))
              : vec3(0.56, 0.55, 0.52);
            float distFog = isDistantPeak > 0.5
              ? mix(0.38, 0.44, shotAMtn)
              : uKarstParamsA.y;
            vec3 col = mix(rockCol, aerialTint, clamp(distFog + baseMist * (isDistantPeak > 0.5 ? 0.36 : 0.40), 0.0, 0.84));
            float softAlpha = alpha * smoothstep(0.0, 0.36, smp.a) * mix(1.0, mix(0.94, 0.88, shotAMtn), isDistantPeak) * shotASpireFade;
            gl_FragColor = vec4(col, softAlpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as MountainAtmosphereShaderMat;
    };

    const makePhotoCypressMat = (
      tex: THREE.Texture,
      fogMix = 0.24,
      opacity = 0.92,
      act1Only = true,
    ): MountainAtmosphereShaderMat => {
      const uniforms = {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uMorningMix: { value: 0 },
        uDawnMix: { value: 0 },
        uCypressParams: { value: new THREE.Vector3(fogMix, opacity, act1Only ? 1.0 : 0.0) },
      };
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec3 p = position;
            float swayW = uv.y * uv.y;
            vec4 baseWp = modelMatrix * vec4(p, 1.0);
            float ph = baseWp.x * 0.45 + baseWp.z * 0.35 + uv.x * 2.2;
            p.x += sin(uTime * 1.05 + ph) * 0.14 * swayW;
            p.z += cos(uTime * 0.82 + ph * 1.15) * 0.06 * swayW;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform vec3 uFogColor;
          uniform float uMorningMix;
          uniform float uDawnMix;
          uniform vec3 uCypressParams;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vec4 smp = texture2D(uMap, vUv);
            float lum = dot(smp.rgb, vec3(0.299, 0.587, 0.114));
            float sat = max(smp.rgb.r, max(smp.rgb.g, smp.rgb.b)) - min(smp.rgb.r, min(smp.rgb.g, smp.rgb.b));
            float whiteEdge = smoothstep(0.70, 0.93, lum) * (1.0 - smoothstep(0.04, 0.18, sat));
            float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                           * smoothstep(0.0, 0.14, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
            float actFade = mix(1.0, 1.0 - smoothstep(0.01, 0.18, uMorningMix), uCypressParams.z);
            float alpha = smp.a * (1.0 - whiteEdge) * edgeFade * actFade * uCypressParams.y;
            if (alpha < 0.02) discard;
            vec3 col = smp.rgb * mix(vec3(0.36, 0.48, 0.30), vec3(0.46, 0.56, 0.38), uMorningMix);
            col = mix(col, col * vec3(1.12, 0.96, 0.80), uDawnMix * 0.45);
            float fd = length(cameraPosition - vWorldPos) * 0.011;
            float distFog = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.72);
            float fogFactor = clamp(max(uCypressParams.x, distFog), 0.0, 0.82);
            col = mix(col, uFogColor, fogFactor);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as MountainAtmosphereShaderMat;
    };

    // 1. Sharp photographed Wudang karst limestone pinnacle behind gatehouse + crisp serrated pine-bristling right-horizon ridges (rounded farKarstPlate blob removed cleanly!)
    const heroKarstMat = makeKarstPlateMat({
      tex: karstPeaksTex,
      flipX: false,
      fogMix: 0.22,
      warmLift: 0.44,
      opacity: 0.96,
      act1Only: true,
    });
    const heroKarstPlate = new THREE.Mesh(new THREE.PlaneGeometry(132, 42), heroKarstMat);
    heroKarstPlate.position.set(14.0, 20.2, -106.0);
    heroKarstPlate.renderOrder = -3;
    act1EnvGroup.add(heroKarstPlate);
    mountainMats.push(heroKarstMat);

    // 3. Towering Sunlit Golden Fractured Wudang Karst Gorge Cliffs pushed cleanly behind CloudSeaTaijiMaster (x ≈ -22) so walk-by sightlines & click-inspect never clip!
    const leftCanyonMat = makeKarstPlateMat({
      tex: canyonCliffTex,
      flipX: true,
      fogMix: 0.16,
      warmLift: 0.44,
      opacity: 0.98,
      act1Only: true,
      edgeSoft: 0.12,
    });
    const foreCanyonWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 19.0), leftCanyonMat);
    foreCanyonWall.position.set(-21.8, 3.0, -16.0);
    foreCanyonWall.rotation.y = Math.PI * 0.5 - 0.08;
    foreCanyonWall.renderOrder = -2;
    act1EnvGroup.add(foreCanyonWall);
    mountainMats.push(leftCanyonMat);

    const midCanyonMat = makeKarstPlateMat({
      tex: canyonCliffTex,
      flipX: true,
      fogMix: 0.22,
      warmLift: 0.46,
      opacity: 0.96,
      act1Only: true,
      edgeSoft: 0.12,
    });
    const midCanyonWall = new THREE.Mesh(new THREE.PlaneGeometry(44, 20.0), midCanyonMat);
    midCanyonWall.position.set(-22.8, 3.2, -40.5);
    midCanyonWall.rotation.y = Math.PI * 0.5 - 0.08;
    midCanyonWall.renderOrder = -2;
    act1EnvGroup.add(midCanyonWall);
    mountainMats.push(midCanyonMat);

    const makeInstancedPhotoCypress = (
      tex: THREE.Texture,
      specs: readonly {
        readonly w: number;
        readonly h: number;
        readonly x: number;
        readonly y: number;
        readonly z: number;
        readonly rotY: number;
        readonly fogMix: number;
        readonly opacity: number;
        readonly act1Only: boolean;
      }[],
      renderOrder: number,
    ): MountainAtmosphereShaderMat => {
      const geo = new THREE.PlaneGeometry(1, 1, 4, 6);
      const aSize = new Float32Array(specs.length * 2);
      const aCypressParams = new Float32Array(specs.length * 3);
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i]!;
        aSize[i * 2 + 0] = s.w;
        aSize[i * 2 + 1] = s.h;
        aCypressParams[i * 3 + 0] = s.fogMix;
        aCypressParams[i * 3 + 1] = s.opacity;
        aCypressParams[i * 3 + 2] = s.act1Only ? 1.0 : 0.0;
      }
      geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 2));
      geo.setAttribute('aCypressParams', new THREE.InstancedBufferAttribute(aCypressParams, 3));

      const uniforms = {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uMorningMix: { value: 0 },
        uDawnMix: { value: 0 },
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          attribute vec2 aSize;
          attribute vec3 aCypressParams;
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec3 vCypressParams;
          void main() {
            vUv = uv;
            vCypressParams = aCypressParams;
            vec3 p = vec3(position.x * aSize.x, position.y * aSize.y, position.z);
            float swayW = uv.y * uv.y;
            vec4 baseWp = modelMatrix * instanceMatrix * vec4(p, 1.0);
            float ph = baseWp.x * 0.45 + baseWp.z * 0.35 + uv.x * 2.2;
            p.x += sin(uTime * 1.05 + ph) * 0.14 * swayW;
            p.z += cos(uTime * 0.82 + ph * 1.15) * 0.06 * swayW;
            vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform vec3 uFogColor;
          uniform float uMorningMix;
          uniform float uDawnMix;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec3 vCypressParams;
          void main() {
            vec4 smp = texture2D(uMap, vUv);
            float lum = dot(smp.rgb, vec3(0.299, 0.587, 0.114));
            float sat = max(smp.rgb.r, max(smp.rgb.g, smp.rgb.b)) - min(smp.rgb.r, min(smp.rgb.g, smp.rgb.b));
            float whiteEdge = smoothstep(0.70, 0.93, lum) * (1.0 - smoothstep(0.04, 0.18, sat));
            float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                           * smoothstep(0.0, 0.14, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
            float actFade = mix(1.0, 1.0 - smoothstep(0.01, 0.18, uMorningMix), vCypressParams.z);
            float alpha = smp.a * (1.0 - whiteEdge) * edgeFade * actFade * vCypressParams.y;
            if (alpha < 0.02) discard;
            vec3 col = smp.rgb * mix(vec3(0.36, 0.48, 0.30), vec3(0.46, 0.56, 0.38), uMorningMix);
            col = mix(col, col * vec3(1.12, 0.96, 0.80), uDawnMix * 0.45);
            float fd = length(cameraPosition - vWorldPos) * 0.011;
            float distFog = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.72);
            float fogFactor = clamp(max(vCypressParams.x, distFog), 0.0, 0.82);
            col = mix(col, uFogColor, fogFactor);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as MountainAtmosphereShaderMat;

      const inst = new THREE.InstancedMesh(geo, mat, specs.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i]!;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      if (inst.boundingSphere) inst.boundingSphere.radius += 6.0;
      inst.renderOrder = renderOrder;
      act1EnvGroup.add(inst);
      mountainMats.push(mat);
      return mat;
    };

    // Batch 6 foreground emerald cypress canopies (renderOrder = 0) into 2 instanced draws (by texture)
    makeInstancedPhotoCypress(
      cypressLeftTex,
      [
        {
          w: 7.2,
          h: 9.8,
          x: -10.8,
          y: 3.0,
          z: -10.5,
          rotY: Math.PI * 0.5 - 0.22,
          fogMix: 0.22,
          opacity: 0.96,
          act1Only: true,
        },
        {
          w: 8.0,
          h: 7.6,
          x: -11.2,
          y: 3.85,
          z: -48.6,
          rotY: 0.42,
          fogMix: 0.08,
          opacity: 0.96,
          act1Only: true,
        },
        {
          w: 9.4,
          h: 8.2,
          x: -12.2,
          y: 5.9,
          z: -63.8,
          rotY: 0.16,
          fogMix: 0.09,
          opacity: 0.95,
          act1Only: true,
        },
        {
          w: 7.8,
          h: 7.6,
          x: 8.55,
          y: 3.65,
          z: -55.2,
          rotY: -0.24,
          fogMix: 0.06,
          opacity: 0.98,
          act1Only: true,
        },
      ],
      0,
    );
    makeInstancedPhotoCypress(
      cypressRightTex,
      [
        {
          w: 8.2,
          h: 7.8,
          x: -8.6,
          y: 4.15,
          z: -56.4,
          rotY: 0.24,
          fogMix: 0.06,
          opacity: 0.98,
          act1Only: true,
        },
        {
          w: 9.2,
          h: 8.4,
          x: 11.4,
          y: 5.4,
          z: -63.0,
          rotY: -0.18,
          fogMix: 0.08,
          opacity: 0.96,
          act1Only: true,
        },
      ],
      0,
    );

    // 4. Crisp photographed ancient Wudang pine crown peeking beside Shot A's upper-right palace hall (clear of Red Wall eave, 100% off-screen in Shot B!)
    const rightPalacePineMat = makePhotoCypressMat(cypressRightTex, 0.12, 0.96, true);
    const rightPalacePine = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 6.8, 4, 6),
      rightPalacePineMat,
    );
    rightPalacePine.position.set(9.6, 6.3, -27.5);
    rightPalacePine.rotation.y = -0.22;
    rightPalacePine.renderOrder = -2;
    act1EnvGroup.add(rightPalacePine);
    mountainMats.push(rightPalacePineMat);
    freezeStaticSubtree(act1EnvGroup);
  }

  let xianshanPanoramaMat: MountainAtmosphereShaderMat | null = null;
  const distantPeakPhotos: DistantPeakPhotoEntry[] = [];
  const deferredEnvTexLoader = new THREE.TextureLoader();
  const blankPeakTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blankPeakTex.needsUpdate = true;

  if (typeof loadTex === 'function') {
    const makeDistantPeakPhotoMat = (opacity = 0.84): MountainAtmosphereShaderMat => {
      const uniforms = {
        uMap: { value: blankPeakTex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uMorningMix: { value: 0 },
        uDawnMix: { value: 0 },
        uOpacity: { value: opacity },
      };
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform vec3 uFogColor;
          uniform float uMorningMix;
          uniform float uDawnMix;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec4 smp = texture2D(uMap, vUv);
            if (smp.a < 0.01) discard;
            vec3 tex = smp.rgb;
            float ex = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
            float ey = smoothstep(0.0, 0.26, vUv.y) * smoothstep(0.0, 0.30, 1.0 - vUv.y);
            float lum = dot(tex, vec3(0.299, 0.587, 0.114));
            float sat = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));
            float skyKey = smoothstep(0.54, 0.86, lum) * (1.0 - smoothstep(0.08, 0.28, sat)) * smoothstep(0.46, 0.78, vUv.y);
            float alpha = ex * ey * (1.0 - skyKey * 0.82) * uOpacity;
            if (alpha < 0.008) discard;
            vec3 tinted = tex * mix(vec3(0.86, 0.92, 0.98), vec3(0.95, 0.94, 0.92), uMorningMix);
            vec3 col = mix(tinted, uFogColor, 0.34 - 0.08 * smoothstep(0.25, 0.72, vUv.y));
            col = mix(col, col * vec3(1.06, 0.94, 0.82), uDawnMix * 0.45);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as MountainAtmosphereShaderMat;
    };

    const distantSpecs: readonly (readonly [
      string,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      boolean,
      number,
    ])[] = [
      [
        '/real_v7/official/wudang_xianshan_panorama.webp',
        -62.0,
        9.5,
        -52.0,
        78,
        30,
        1.18,
        0.48,
        true,
        1,
      ],
      [
        '/real_v7/official/dayue_taihe_cloudsea.webp',
        -40.0,
        TERRACE2_Y + 9.4,
        -92.0,
        64,
        30,
        1.12,
        0.8,
        false,
        2,
      ],
      [
        '/real_v7/photos_extra/liuzr_wd_12.webp',
        -44.0,
        TERRACE2_Y + 8.0,
        -64.0,
        58,
        28,
        1.24,
        0.72,
        false,
        2,
      ],
    ];

    for (const [url, px, py, pz, pw, ph, rotY, op, isXianshan, actTier] of distantSpecs) {
      const pMat = makeDistantPeakPhotoMat(actTier === 1 ? op : 0.0);
      if (isXianshan) xianshanPanoramaMat = pMat;
      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pMat);
      pMesh.position.set(px, py, pz);
      pMesh.rotation.y = rotY;
      pMesh.renderOrder = -2;
      pMesh.visible = actTier === 1;
      pMesh.matrixAutoUpdate = false;
      pMesh.updateMatrix();
      scene.add(pMesh);
      mountainMats.push(pMat);
      distantPeakPhotos.push({
        mesh: pMesh,
        mat: pMat,
        url,
        baseOpacity: op,
        isXianshan,
        actTier,
        loaded: false,
        ready: false,
        loadFade: actTier === 1 ? 1.0 : 0.0,
      });
    }
  }

  function ensureDistantPeakPhotos(maxTier = 1): void {
    for (const dp of distantPeakPhotos) {
      if (dp.loaded || dp.actTier > maxTier) continue;
      dp.loaded = true;
      const t = deferredEnvTexLoader.load(dp.url, (loadedTex) => {
        dp.ready = true;
        const uMap = dp.mat.uniforms.uMap;
        if (uMap) uMap.value = loadedTex;
      });
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
    }
  }

  let taijiFadeCur = 0;
  function setTaijiInspectFade(mix: number, dt = 0.05): void {
    const target = THREE.MathUtils.clamp(Number(mix) || 0, 0, 1);
    taijiFadeCur = THREE.MathUtils.damp(taijiFadeCur, target, 4.0, dt);
    const safeDt = Math.min(0.05, Math.max(0.0, dt));
    for (const dp of distantPeakPhotos) {
      if (dp.ready && dp.loadFade < 1.0) {
        dp.loadFade = Math.min(1.0, dp.loadFade + safeDt / 0.85);
      }
      const uOpacity = dp.mat.uniforms.uOpacity;
      if (uOpacity) {
        const smoothFade = dp.loadFade * dp.loadFade * (3.0 - 2.0 * dp.loadFade);
        uOpacity.value =
          dp.baseOpacity * smoothFade * (1.0 - taijiFadeCur * (dp.isXianshan ? 0.92 : 0.38));
      }
    }
  }

  function makeRollingCloudSeaMat({
    speed = 0.055,
    scaleX = 5.2,
    scaleY = 2.6,
    seed = 0.0,
    opacity = 0.78,
  }: {
    readonly speed?: number;
    readonly scaleX?: number;
    readonly scaleY?: number;
    readonly seed?: number;
    readonly opacity?: number;
  }): MountainAtmosphereShaderMat {
    const uniforms = {
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uMorningMix: { value: 0 },
      uDawnMix: { value: 0 },
      uCloudParams: { value: new THREE.Vector4(scaleX, scaleY, seed, speed) },
      uCloudOpacity: { value: opacity },
    };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uMorningMix;
        uniform float uDawnMix;
        uniform vec4 uCloudParams;
        uniform float uCloudOpacity;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * vn(p);
            p = p * 2.04 + vec2(2.3, 5.1);
            a *= 0.48;
          }
          return v;
        }
        void main() {
          vec2 p = vec2(vUv.x * uCloudParams.x + uCloudParams.z - uTime * uCloudParams.w, vUv.y * uCloudParams.y);
          vec2 q = vec2(fbm(p + vec2(0.0, uTime * 0.015)), fbm(p + vec2(3.7, -uTime * 0.012)));
          float n = fbm(p + q * 1.45);
          float billow = smoothstep(0.24, 0.78, n);

          float crestLine = 0.62 + 0.24 * sin(vUv.x * 12.0 - uTime * 0.22 + uCloudParams.z) + 0.14 * (q.x - 0.5);
          float vertMask = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(crestLine - 0.16, crestLine + 0.10, vUv.y));
          float edgeMask = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          float alpha = billow * vertMask * edgeMask * uCloudOpacity;
          if (alpha < 0.008) discard;

          float topSun = smoothstep(0.18, 0.85, n * 0.68 + vUv.y * 0.42);
          vec3 troughCol = mix(vec3(0.42, 0.54, 0.66), vec3(0.52, 0.62, 0.72), uMorningMix);
          vec3 crestCol  = mix(vec3(0.92, 0.94, 0.95), vec3(0.96, 0.95, 0.92), uMorningMix);
          crestCol = mix(crestCol, vec3(0.98, 0.88, 0.72), uDawnMix * 0.65);
          vec3 col = mix(troughCol, crestCol, topSun);
          col = mix(col, uFogColor, 0.18);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as MountainAtmosphereShaderMat;
  }

  const rollingCloudEntries: {
    readonly mesh: THREE.Mesh;
    readonly mat: MountainAtmosphereShaderMat;
    readonly cz: number;
    readonly baseOpacity: number;
  }[] = [];
  const rollingCloudSpecs: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ])[] = [
    [-15.6, -1.2, -28.0, 74, 7.2, -0.22, Math.PI / 2 - 0.06, 0.075, 5.4, 0.4, 0.28],
    [-23.2, 0.4, -38.0, 96, 10.8, -0.14, Math.PI / 2 - 0.05, 0.052, 6.2, 2.7, 0.32],
    [-14.5, 4.4, -84.0, 62, 10.5, -0.18, Math.PI / 2 - 0.05, 0.068, 4.8, 5.1, 0.72],
    [-19.5, TERRACE3_Y + 0.4, -142.0, 68, 12.0, -0.2, Math.PI / 2 - 0.04, 0.072, 5.2, 8.3, 0.72],
    [-28.5, TERRACE3_Y + 3.2, -146.0, 92, 16.0, -0.12, Math.PI / 2 - 0.04, 0.046, 6.0, 11.4, 0.66],
  ];

  for (const [cx, cy, cz, cw, ch, rotX, rotY, speed, scX, seed, op] of rollingCloudSpecs) {
    const cMat = makeRollingCloudSeaMat({ speed, scaleX: scX, scaleY: 2.5, seed, opacity: op });
    const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), cMat);
    cMesh.position.set(cx, cy, cz);
    cMesh.rotation.set(rotX, rotY, 0);
    cMesh.renderOrder = 1;
    scene.add(cMesh);
    mountainMats.push(cMat);
    rollingCloudEntries.push({ mesh: cMesh, mat: cMat, cz, baseOpacity: op });
  }

  const { floatingLeaves, moteMat, mistMotes, cloudSheets, updateFloatingLeaves } =
    buildFloatingFoliageSystem({
      scene,
      cloudPuffTexs,
      maxAniso,
      isMobile,
      curDpr,
    });

  function updateLightCurtains({
    t,
    dt,
    gateActive,
    camera,
    raycaster,
    mouseNdc,
    mouseSmooth,
    archPortalMat,
    archPortalMesh,
    reducedMotion = false,
  }: UpdateLightCurtainsOptions): LightCurtainsUpdateResult {
    const { act2CurtainVis, act4CurtainVis } = lightCurtains.update({
      t,
      dt,
      gateActive,
      camera,
      raycaster,
      mouseNdc,
      mouseSmooth,
      reducedMotion,
    });

    // Update Arched Cloud-Light Portal Curtain inside Zixiao Archway (z = -66.56)
    const archDist = camera.position.z - (STAIR_Z1 - 0.36);
    const archOpen = 1.0 - smooth01(archDist, 1.6, 10.5);
    const showArchPortal = archOpen < 0.992 && archDist > -0.6;
    archPortalMesh.visible = showArchPortal;
    if (showArchPortal) {
      archPortalMat.uniforms.uTime.value = t;
      archPortalMat.uniforms.uOpen.value = archOpen;
    }

    const camZ = camera.position.z;
    act1EnvGroup.visible = camZ > -72.0;
    // mistMotes are strictly Act 1 particles (z in [-60, -36]); cull past Act 1 cleanly
    mistMotes.visible = camZ > -76.0;
    nearCliffL.visible = camZ > -115.0;
    midCliffL.visible = camZ > -135.0;
    for (const dp of distantPeakPhotos) {
      dp.mesh.visible = (dp.ready || dp.actTier === 1) && camZ > -115.0;
    }
    for (const cs of cloudSheets) {
      const fade =
        1.0 - THREE.MathUtils.smoothstep(Math.abs(camZ - cs.mesh.position.z), 56.0, 82.0);
      cs.mesh.visible = fade > 0.005;
      if (cs.mesh.visible) {
        cs.mat.uniforms.uOpacity.value = cs.baseOpacity * fade;
      }
    }
    for (const rc of rollingCloudEntries) {
      const fade = 1.0 - THREE.MathUtils.smoothstep(Math.abs(camZ - rc.cz), 58.0, 84.0);
      rc.mesh.visible = fade > 0.005;
      if (rc.mesh.visible) {
        rc.mat.uniforms.uCloudOpacity!.value = rc.baseOpacity * fade;
      }
    }

    return { act2CurtainVis, act4CurtainVis };
  }

  return {
    curtainEntries,
    mountainRingEntries,
    mountainMats,
    xianshanPanoramaMat,
    ensureDistantPeakPhotos,
    setTaijiInspectFade,
    nearCliffMat,
    floatingLeaves,
    moteMat,
    mistMotes,
    cloudSheets,
    updateLightCurtains,
    updateFloatingLeaves,
  };
}
