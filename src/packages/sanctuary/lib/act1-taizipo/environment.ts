import * as THREE from 'three';
import { STAIR_Z1, TERRACE1_Y, TERRACE2_Y, TERRACE3_Y, TERRACE4_Y } from '../../../topography';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import type { SanctuaryTexLoader } from '../craft/materials';
import type { ArchPortalUniforms, TypedShaderMat } from './terrace-architecture';

export interface CurtainSpec {
  readonly id: string;
  readonly x: number;
  readonly yBase: number;
  readonly z: number;
  readonly scale?: number;
  readonly warmBack?: boolean;
  readonly inFar: number;
  readonly inNear: number;
  readonly outFar: number;
  readonly outNear: number;
  readonly snappyDissolve?: boolean;
  readonly line1: string;
  readonly line2: string;
  readonly sub: string;
}

export type LightCurtainUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uOpacity: THREE.IUniform<number>;
  uReveal: THREE.IUniform<number>;
  uDissolve: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  uLight: THREE.IUniform<THREE.Vector3>;
  uAspect: THREE.IUniform<number>;
  uWarmBack: THREE.IUniform<number>;
};

export interface CurtainEntry extends CurtainSpec {
  readonly idx: number;
  readonly mesh: THREE.Mesh;
  readonly mat: TypedShaderMat<LightCurtainUniforms>;
  readonly baseY: number;
  ov: number;
  tx: number;
  ty: number;
  visAlpha: number;
}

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

export interface FloatingLeafEntry {
  readonly mesh: THREE.Mesh;
  readonly isUpper: boolean;
  readonly homeX: number;
  readonly homeZ: number;
  vx: number;
  vz: number;
  readonly angV: number;
  readonly ph: number;
}

export type MistMoteUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uPixelRatio: THREE.IUniform<number>;
};

export type CloudSheetUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export interface CloudSheetEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: TypedShaderMat<CloudSheetUniforms>;
  readonly baseX: number;
  readonly ph: number;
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

export interface UpdateFloatingLeavesOptions {
  readonly t: number;
  readonly dt: number;
  readonly activeTIdx: number;
  readonly cursorWorld: THREE.Vector3;
  readonly camera: THREE.Camera;
  readonly vel: number;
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

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  trackPx: number,
): void {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackPx * Math.max(0, chars.length - 1);
  let x = cx - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = widths[i];
    if (ch === undefined || w === undefined) continue;
    ctx.fillText(ch, x + w * 0.5, y);
    x += w + trackPx;
  }
}

function smooth01(val: number, edge0: number, edge1: number): number {
  const x = THREE.MathUtils.clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Builds the world-space calligraphic light curtains, 3-tier Wudang mountain
 * silhouette rings, craggy left-valley cliffs, distant photographic vistas,
 * rolling cloud-sea strata, floating ginkgo leaves, golden dust motes, and cloud puffs.
 */
export function buildMountainEnvironment({
  scene,
  fogAct1,
  cloudPuffTexs,
  maxAniso,
  isMobile,
  curDpr,
  loadTex = null,
}: BuildMountainEnvironmentOptions): MountainEnvironment {
  /* ==========================================================================
     8B. 3D WORLD-SPACE CALLIGRAPHIC LIGHT-CURTAINS (Museum Spatial Shader)
     ========================================================================== */
  function makeLightCurtainTexture(line1: string, line2: string, sub: string): THREE.Texture {
    if (typeof document === 'undefined') {
      const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      empty.colorSpace = THREE.SRGBColorSpace;
      empty.needsUpdate = true;
      return empty;
    }

    const W = 1024;
    const H = 384;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    const paint = (): void => {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      const mainSize = Math.max(line1.length, line2.length) > 6 ? 58 : 64;
      ctx.font = `500 ${mainSize}px "WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif`;
      drawTrackedText(ctx, line1, W * 0.5, 128, 13);
      drawTrackedText(ctx, line2, W * 0.5, 213, 13);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(W * 0.5 - 82.5, 248, 73, 1.2);
      ctx.fillRect(W * 0.5 + 9.5, 248, 73, 1.2);
      ctx.save();
      ctx.translate(W * 0.5, 248.6);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font =
        '700 23px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      drawTrackedText(ctx, sub, W * 0.5, 296, 4.5);
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          paint();
          tex.needsUpdate = true;
        })
        .catch(() => {});
    }
    return tex;
  }

  function makeLightCurtainMaterial(
    tex: THREE.Texture,
    aspect: number,
    { warmBack = false }: { readonly warmBack?: boolean } = {},
  ): TypedShaderMat<LightCurtainUniforms> {
    const uniforms: LightCurtainUniforms = {
      uMap: { value: tex },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uDissolve: { value: 0 },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector3(-9, -9, 0) },
      uAspect: { value: aspect },
      uWarmBack: { value: warmBack ? 1.0 : 0.0 },
    };

    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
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
        uniform float uOpacity;
        uniform float uReveal;
        uniform float uDissolve;
        uniform float uTime;
        uniform vec3 uLight;
        uniform float uAspect;
        uniform float uWarmBack;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.02 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vUv;
          uv.x += sin(uv.y * 26.0 + uTime * 1.15) * 0.0014;
          uv.y += cos(uv.x * 18.0 + uTime * 0.92) * 0.0016;

          vec2 dl = (uv - uLight.xy) * vec2(uAspect, 1.0);
          float rCur = length(dl);
          float lens = exp(-rCur * rCur * 8.5) * uLight.z;
          uv -= (dl / vec2(uAspect, 1.0)) * lens * 0.062;
          uv.y += sin(uv.x * uAspect * 8.5 - uTime * 2.8) * 0.0042 * lens;

          float aGlyph = texture2D(uMap, uv).a;

          float rv = fbm(vUv * vec2(uAspect * 1.25, 2.0) * 1.35 + vec2(2.8, 1.4)) * 0.56
                   + (1.0 - length((vUv - vec2(0.5, 0.54)) * vec2(0.95, 1.45))) * 0.44;
          float thR = 1.0 - uReveal * 1.14;
          float keepR = smoothstep(thR, thR + 0.055, rv);
          float rimR = (1.0 - smoothstep(thR + 0.006, thR + 0.10, rv)) * keepR * step(uReveal, 0.992);

          float mistField = fbm(vUv * vec2(uAspect * 1.4, 2.2) + vec2(uTime * 0.08, 1.3)) * 0.52
                          + (1.0 - length((vUv - vec2(0.5, 0.50)) * vec2(1.05, 1.50))) * 0.48;
          float edgeD = uDissolve * 1.28 - 0.14;
          float keepD = smoothstep(edgeD, edgeD + 0.18, mistField) * (1.0 - smoothstep(0.76, 1.0, uDissolve));
          float mistHalo = step(0.001, uDissolve) * (1.0 - smoothstep(0.0, 0.20, mistField - edgeD)) * keepD;

          float isSub = 1.0 - smoothstep(0.32, 0.38, vUv.y);
          vec3 subCol = mix(vec3(0.36, 0.042, 0.022), vec3(0.96, 0.82, 0.48), uWarmBack);
          vec3 inkCol = mix(vec3(0.010, 0.018, 0.032), subCol, isSub);

          float spot = exp(-dot(dl, dl) * 6.5) * uLight.z;
          float bandArg = (vUv.x - uLight.x) * uAspect * 1.5 + (vUv.y - uLight.y) * 0.9;
          float band = exp(-(bandArg * bandArg) * 3.0) * uLight.z;
          vec3 goldSheen = vec3(1.16, 0.80, 0.24);
          inkCol = mix(inkCol, goldSheen, clamp(spot * 0.75 + band * 0.34, 0.0, 0.88));

          inkCol = mix(inkCol, vec3(1.10, 0.86, 0.44), clamp(rimR * 0.85, 0.0, 0.85));
          inkCol = mix(inkCol, vec3(0.76, 0.78, 0.80), clamp(mistHalo * 0.58 + uDissolve * 0.36, 0.0, 0.78));

          float edgeMask = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x)
                         * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.24, 1.0 - vUv.y);
          vec2 vc = (vUv - vec2(0.5, 0.50)) * vec2(1.80, 2.05);
          float mistVeil = exp(-dot(vc, vc) * 1.48) * edgeMask * mix(0.40, 0.46, uWarmBack) * (1.0 - uDissolve) * uReveal;
          vec3 auraCol = mix(vec3(0.95, 0.96, 0.96), vec3(0.97, 0.95, 0.90), uWarmBack);

          float strokeA = aGlyph * keepR * keepD;
          float veilBack = mistVeil * (1.0 - strokeA);
          float totalA = clamp((strokeA + veilBack) * uOpacity, 0.0, 1.0);
          if (totalA < 0.004) discard;

          vec3 finalCol = mix(auraCol, inkCol, strokeA / max(strokeA + veilBack, 0.001));
          gl_FragColor = vec4(finalCol, totalA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as TypedShaderMat<LightCurtainUniforms>;
  }

  const CURTAIN_SPECS: readonly CurtainSpec[] = [
    {
      id: 'act1_wall',
      x: 0.0,
      yBase: 1.98,
      z: -16.2,
      scale: 0.78,
      inFar: 14.5,
      inNear: 11.2,
      outFar: 9.2,
      outNear: 6.8,
      snappyDissolve: true,
      line1: '一轴青云道',
      line2: '九曲入复真',
      sub: '第一境 · 太子坡复真观 · 600M',
    },
    {
      id: 'bridge_taiji',
      x: 0.0,
      yBase: 3.58,
      z: -62.5,
      inFar: 13.0,
      inNear: 9.8,
      outFar: 7.4,
      outNear: 5.0,
      snappyDissolve: true,
      line1: '拨云开古道',
      line2: '以柔见紫霄',
      sub: '太极云桥 · 张三丰太极拨云 · 600M → 780M',
    },
    {
      id: 'act3_nanyan',
      x: 0.0,
      yBase: TERRACE3_Y + 1.28,
      z: -126.5,
      scale: 0.76,
      inFar: 13.8,
      inNear: 10.6,
      outFar: 8.6,
      outNear: 6.4,
      snappyDissolve: true,
      line1: '绝壁生丹观',
      line2: '悬崖探石龙',
      sub: '第三境 · 南岩独阳岩 · 1050M',
    },
    {
      id: 'act4_summit',
      x: 0.0,
      yBase: TERRACE4_Y + 2.65,
      z: -191.5,
      inFar: 13.5,
      inNear: 8.8,
      outFar: 7.4,
      outNear: 4.5,
      snappyDissolve: true,
      line1: '七十二峰朝大顶',
      line2: '二十四涧水长流',
      sub: '第四境 · 天柱峰紫金城 · 永乐金殿 · 1612M',
    },
  ];

  const CURTAIN_W = 6.6;
  const CURTAIN_H = CURTAIN_W * (768 / 2048);
  const curtainEntries: CurtainEntry[] = CURTAIN_SPECS.map((spec, idx) => {
    const tex = makeLightCurtainTexture(spec.line1, spec.line2, spec.sub);
    const mat = makeLightCurtainMaterial(tex, 2048 / 768, { warmBack: Boolean(spec.warmBack) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CURTAIN_W, CURTAIN_H), mat);
    const baseScale = spec.scale ?? 1.0;
    const baseY = spec.yBase + CURTAIN_H * baseScale * 0.5;
    mesh.position.set(spec.x, baseY, spec.z);
    mesh.renderOrder = 6;
    mesh.visible = false;
    scene.add(mesh);
    return {
      ...spec,
      idx,
      mesh,
      mat,
      baseY,
      ov: 0,
      tx: 0,
      ty: 0,
      visAlpha: 0,
    };
  });
  let curtainWordGate = 1.0;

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

  const rollingCloudEntries: { readonly mesh: THREE.Mesh; readonly cz: number }[] = [];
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
    rollingCloudEntries.push({ mesh: cMesh, cz });
  }

  function makeLeafTexture(): THREE.Texture {
    if (typeof document === 'undefined') {
      const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      empty.colorSpace = THREE.SRGBColorSpace;
      empty.needsUpdate = true;
      return empty;
    }
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.save();
      ctx.translate(128, 148);
      ctx.scale(2, 2);
      // Soft subtle radial contact shadow tight beneath the ginkgo blade (zero hard-edged dark oval!)
      const shGrad = ctx.createRadialGradient(1, 2, 4, 1, 2, 34);
      shGrad.addColorStop(0.0, 'rgba(12, 16, 14, 0.24)');
      shGrad.addColorStop(0.65, 'rgba(12, 16, 14, 0.08)');
      shGrad.addColorStop(1.0, 'rgba(12, 16, 14, 0.0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(1, 2, 34, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8b056';
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.bezierCurveTo(-10, 10, -46, -6, -42, -32);
      ctx.quadraticCurveTo(-20, -48, -3, -24);
      ctx.quadraticCurveTo(0, -18, 3, -24);
      ctx.quadraticCurveTo(20, -48, 42, -32);
      ctx.bezierCurveTo(46, -6, 10, 10, 0, 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 56, 12, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(0, 44);
      ctx.moveTo(0, 18);
      ctx.lineTo(-22, -22);
      ctx.moveTo(0, 18);
      ctx.lineTo(22, -22);
      ctx.moveTo(0, 18);
      ctx.lineTo(-10, -28);
      ctx.moveTo(0, 18);
      ctx.lineTo(10, -28);
      ctx.stroke();
      ctx.restore();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }

  const leafTex = makeLeafTexture();
  // Naturally wet fallen autumn-gold ginkgo leaves seated organically on the dark mirror water (muted ochre-gold, zero bright neon sticker glow!)
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: 0xfff4d8,
    emissive: new THREE.Color(0x2c2006),
    emissiveIntensity: 0.14,
    roughness: 0.32,
    metalness: 0.0,
    envMapIntensity: 0.3,
    transparent: true,
    opacity: 0.94,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const floatingLeaves: FloatingLeafEntry[] = [];
  const leafGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const instLeavesLower = new THREE.InstancedMesh(leafGeo, leafMat, 26);
  instLeavesLower.receiveShadow = true;
  instLeavesLower.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.02, -23.0), 32.0);
  const instLeavesUpper = new THREE.InstancedMesh(leafGeo, leafMat, 10);
  instLeavesUpper.receiveShadow = true;
  instLeavesUpper.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.0, 3.62, -76.2), 14.0);
  scene.add(instLeavesLower, instLeavesUpper);

  // Naturally lit fallen golden ginkgo leaves visible in lower-left, center & lower-right foreground water of BOTH Shot A (z=-1..-14) and Shot B (z=-19..-30)!
  const heroLeafCoords: readonly (readonly [number, number, number])[] = [
    [-2.15, -1.6, 1.25],
    [-1.15, -2.6, 1.18],
    [1.18, -2.4, 1.24],
    [2.12, -4.2, 1.12],
    [-2.48, -5.6, 1.1],
    [1.68, -6.8, 1.06],
    [-1.85, -19.2, 1.32],
    [-1.28, -21.2, 1.18],
    [-2.42, -23.4, 1.1],
    [1.52, -23.6, 1.15],
    [2.28, -26.8, 1.04],
  ];
  for (let i = 0; i < 36; i++) {
    const isUpper = i >= 26;
    const heroSpec = !isUpper && i < heroLeafCoords.length ? heroLeafCoords[i] : undefined;
    const sideSign = i % 2 === 0 ? -1 : 1;
    let x = heroSpec
      ? heroSpec[0]
      : isUpper
        ? Math.sin(i * 4.7) * 3.8
        : sideSign * (1.8 + ((i * 1.73) % 1) * 1.65) + (sideSign > 0 ? 0.2 : 0.0);
    let z = heroSpec
      ? heroSpec[1]
      : isUpper
        ? THREE.MathUtils.clamp(-69.8 - (i - 26) * 1.56, -84.4, -69.5)
        : -6.8 - i * 1.65;
    if (isUpper) {
      // Keep Terrace 2 leaves strictly within mirror basin [-84.4, -69.5] and outside censer island (|x| < 1.75, z in [-84.6, -81.3])
      if (Math.abs(x) < 1.75 && z >= -84.6 && z <= -81.3) {
        x = (x < 0 ? -1 : 1) * (2.15 + ((i * 0.43) % 1.2));
      }
    } else {
      // Keep Act 1 leaves clear of Twelve Beams plinth at (-2.35, -43.2) with margin > 1.15m
      const dPlinth = Math.hypot(x + 2.35, z + 43.2);
      if (dPlinth <= 1.15) {
        const pushDirX = x + 2.35;
        const pushDirZ = z + 43.2;
        if (dPlinth > 0.01) {
          x = -2.35 + (pushDirX / dPlinth) * 1.45;
          z = -43.2 + (pushDirZ / dPlinth) * 1.45;
        } else {
          x = -0.85;
        }
        if (x < -3.35) x = -0.85;
      }
    }
    const y = (isUpper ? TERRACE2_Y : TERRACE1_Y) + 0.008;
    const sc = heroSpec ? heroSpec[2] : 0.68 + ((i * 0.37) % 0.36);
    const mesh = new THREE.Mesh(leafGeo, leafMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = (i * 1.9) % (Math.PI * 2);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(sc);
    mesh.updateMatrix();
    if (isUpper) {
      instLeavesUpper.setMatrixAt(i - 26, mesh.matrix);
    } else {
      instLeavesLower.setMatrixAt(i, mesh.matrix);
    }
    floatingLeaves.push({
      mesh,
      isUpper,
      homeX: x,
      homeZ: z,
      vx: 0,
      vz: 0,
      angV: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.025),
      ph: i * 1.37,
    });
  }
  instLeavesLower.instanceMatrix.needsUpdate = true;
  instLeavesUpper.instanceMatrix.needsUpdate = true;

  // Keep clean Act 1 sunlit morning motes only (drop unused Act 2 points that were masked to alpha=0 by act1Only!)
  const MOTE_COUNT = isMobile ? 48 : 65;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    // Sparse subtle sunlit golden drifting petals confined strictly to the left sunlit colonnade exit & left valley mist
    if (i < 24) {
      const tSeed = i / 24;
      motePos[i * 3] = -5.4 + ((i * 1.618) % 1) * 2.8;
      motePos[i * 3 + 1] = 0.65 + ((i * 0.731) % 1) * 2.15;
      motePos[i * 3 + 2] = -36.0 - tSeed * 12.0;
      motePhase[i] = i * 0.91;
    } else {
      motePos[i * 3] = -12.0 - Math.random() * 8.0;
      motePos[i * 3 + 1] = 1.2 + Math.random() * 4.0;
      motePos[i * 3 + 2] = -40.0 - Math.random() * 20.0;
      motePhase[i] = i * 1.17;
    }
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));

  const moteUniforms: MistMoteUniforms = {
    uTime: { value: 0 },
    uMorningMix: { value: 0 },
    uPixelRatio: { value: curDpr },
  };
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.28 + aPhase) * 0.35;
        float spanY = 1.4;
        float cycle = mod(uTime * 0.09 + aPhase * 0.3, spanY);
        float frac = cycle / spanY;
        // Drift downward gently and fade in/out at wrap ends to eliminate teleport pops
        p.y += 0.7 - cycle;
        float wrapFade = smoothstep(0.0, 0.15, frac) * (1.0 - smoothstep(0.85, 1.0, frac));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 1.0);
        gl_PointSize = clamp((42.0 * uPixelRatio) / dist, 2.0 * uPixelRatio, 5.2 * uPixelRatio);
        vAlpha = (0.44 + 0.32 * sin(uTime * 0.9 + aPhase * 2.0)) * (1.0 - smoothstep(34.0, 68.0, dist)) * wrapFade;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMorningMix;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float soft = exp(-r * r * 12.0);
        // Restrict sunlit morning motes strictly to Act 1 courtyard (eliminates floating white-yellow pixel dust dots across Act 2's Zixiao doors, stairs & water!)
        float act1Only = 1.0 - smoothstep(0.05, 0.28, uMorningMix);
        vec3 col = mix(vec3(1.24, 0.92, 0.42), vec3(1.06, 0.92, 0.66), uMorningMix);
        gl_FragColor = vec4(col, soft * vAlpha * 0.72 * act1Only);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<MistMoteUniforms>;

  const mistMotes = new THREE.Points(moteGeo, moteMat);
  // Layer 1 is excluded from planar sky-mirror reflections (rendered only by main camera).
  mistMotes.layers.set(1);
  mistMotes.matrixAutoUpdate = false;
  mistMotes.updateMatrix();
  scene.add(mistMotes);

  function makeCloudSheetMat(
    tex: THREE.Texture,
    opacity = 0.52,
  ): TypedShaderMat<CloudSheetUniforms> {
    const uniforms: CloudSheetUniforms = {
      uMap: { value: tex },
      uTime: { value: 0 },
      uMorningMix: { value: 0.0 },
      uOpacity: { value: opacity },
    };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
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
        uniform float uMorningMix;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          float camDist = length(cameraPosition - vW);
          float nearFade = smoothstep(4.5, 13.0, camDist);
          float corrClear = smoothstep(6.2, 8.8, abs(vW.x));
          float topLight = smoothstep(0.14, 0.90, vUv.y);
          vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.54, 0.64, 0.74), uMorningMix);
          vec3 crown = mix(vec3(1.04, 1.02, 0.98), vec3(1.06, 1.00, 0.90), uMorningMix);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, crown, topLight);
          float outA = s.a * uOpacity * nearFade * corrClear;
          if (outA < 0.006) discard;
          gl_FragColor = vec4(col, outA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as TypedShaderMat<CloudSheetUniforms>;
  }

  const cloudSheets: CloudSheetEntry[] = [];
  const cloudConfigs: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ])[] = [
    [-18.5, 0.2, -12, 20, 6.2, 0, 0.36],
    [-21.0, 1.4, -24, 24, 7.6, 1, 0.34],
    [-23.5, 1.8, -36, 28, 8.2, 2, 0.36],
    [-20.5, 0.8, -46, 24, 6.8, 3, 0.36],
    [-18.0, 0.4, -51, 16, 4.2, 3, 0.32],
    [16.5, 1.2, -55, 15, 4.6, 0, 0.34],
    [-22.0, 4.2, -64, 24, 8.2, 2, 0.4],
    [-24.0, 5.2, -86, 28, 9.6, 0, 0.42],
  ];

  if (cloudPuffTexs.length > 0) {
    for (const [cx, cy, cz, cw, ch, texIdx, op] of cloudConfigs) {
      const tex = cloudPuffTexs[texIdx % cloudPuffTexs.length];
      if (!tex) continue;
      const mat = makeCloudSheetMat(tex, op);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mat);
      m.position.set(cx, cy, cz);
      scene.add(m);
      cloudSheets.push({ mesh: m, mat, baseX: cx, ph: cz * 0.13 });
    }
  }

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
    const gateTarget = gateActive ? 1 : 0;
    curtainWordGate = reducedMotion
      ? gateTarget
      : gateTarget
        ? Math.min(1, curtainWordGate + dt / 0.9)
        : Math.max(0, curtainWordGate - dt / 0.35);

    const aspectScale = Math.min(1.0, camera.aspect / 1.48) * (camera.aspect < 1 ? 1.38 : 1.0);
    let rayPrepared = false;
    let act2CurtainVis = 0.0;
    let act4CurtainVis = 0.0;

    for (const c of curtainEntries) {
      const dist = camera.position.z - c.z;
      const rev = 1.0 - smooth01(dist, c.inNear, c.inFar);
      const rawDis = THREE.MathUtils.clamp((c.outFar - dist) / (c.outFar - c.outNear), 0, 1);

      const riseDiv = c.snappyDissolve ? 0.34 : 0.55;
      const fallDiv = c.snappyDissolve ? 0.45 : 0.85;
      if (dist < 0.0 || reducedMotion) c.ov = rawDis;
      else {
        c.ov =
          rawDis > c.ov
            ? Math.min(rawDis, c.ov + dt / riseDiv)
            : Math.max(rawDis, c.ov - dt / fallDiv);
      }
      const dis = c.ov * c.ov * (3.0 - 2.0 * c.ov);
      const vis = curtainWordGate > 0.005 && rev > 0.003 && dis < 0.995 && dist > -3.0;
      c.mesh.visible = vis;

      if (!vis) {
        c.visAlpha = 0.0;
        continue;
      }

      c.mesh.scale.setScalar(aspectScale * (c.scale ?? 1.0));
      c.mesh.position.z = Math.min(
        c.z,
        camera.position.z - (c.outFar - c.ov * (c.outFar - c.outNear)),
      );
      c.mesh.position.y =
        c.baseY -
        (1.0 - rev) * (1.0 - rev) * 0.85 +
        (reducedMotion ? 0.0 : Math.sin(t * 0.85 + c.idx * 1.4) * 0.04);

      c.tx = reducedMotion ? 0 : THREE.MathUtils.damp(c.tx, mouseSmooth.x, 3.2, dt);
      c.ty = reducedMotion ? 0 : THREE.MathUtils.damp(c.ty, mouseSmooth.y, 3.2, dt);
      c.mesh.rotation.set(-c.ty * 0.055, c.tx * 0.095, 0);

      const u = c.mat.uniforms;
      u.uTime.value = reducedMotion ? 0.0 : t;
      u.uReveal.value = rev;
      u.uDissolve.value = dis;
      const disFade = c.snappyDissolve ? 1.0 - dis * 0.85 : 1.0 - dis * 0.35;
      u.uOpacity.value = Math.min(1.0, rev * 5.5) * disFade * (curtainWordGate * curtainWordGate);
      c.visAlpha = u.uOpacity.value * (1.0 - dis);
      if (c.id === 'act2_zixiao') act2CurtainVis = c.visAlpha;
      else if (c.id === 'act4_summit') act4CurtainVis = c.visAlpha;

      if (!rayPrepared) {
        raycaster.setFromCamera(mouseNdc, camera);
        rayPrepared = true;
      }
      c.mesh.updateMatrixWorld();
      const hit = raycaster.intersectObject(c.mesh, false)[0];
      const lv = u.uLight.value;
      if (hit && hit.uv) {
        lv.x = THREE.MathUtils.damp(lv.x, hit.uv.x, 8.5, dt);
        lv.y = THREE.MathUtils.damp(lv.y, hit.uv.y, 8.5, dt);
        lv.z = THREE.MathUtils.damp(lv.z, 1.0, 5.5, dt);
      } else {
        lv.z = THREE.MathUtils.damp(lv.z, 0.0, 3.5, dt);
      }
    }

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
      cs.mesh.visible = Math.abs(camZ - cs.mesh.position.z) < 76.0;
    }
    for (const rc of rollingCloudEntries) {
      rc.mesh.visible = Math.abs(camZ - rc.cz) < 78.0;
    }

    return { act2CurtainVis, act4CurtainVis };
  }

  function updateFloatingLeaves({
    t,
    dt,
    activeTIdx,
    cursorWorld,
    camera,
    vel,
  }: UpdateFloatingLeavesOptions): void {
    const showLower = activeTIdx <= 1 || camera.position.z > -68.0;
    const showUpper = activeTIdx === 2 || (camera.position.z < -48.0 && camera.position.z > -115.0);
    instLeavesLower.visible = showLower;
    instLeavesUpper.visible = showUpper;
    if (!showLower && !showUpper) return;
    const damp = Math.exp(-dt * 2.4);
    let lowerDirty = false;
    let upperDirty = false;
    for (let i = 0; i < floatingLeaves.length; i++) {
      const lf = floatingLeaves[i]!;
      if (lf.isUpper ? !showUpper : !showLower) continue;
      const p = lf.mesh.position;
      if ((lf.isUpper && activeTIdx === 2) || (!lf.isUpper && activeTIdx === 1)) {
        const dx = p.x - cursorWorld.x;
        const dz = p.z - cursorWorld.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.02 && d < 2.3) {
          const push = (1.0 - d / 2.3) * 1.65 * dt;
          lf.vx += (dx / d) * push;
          lf.vz += (dz / d) * push;
        }
        const cdx = p.x - camera.position.x;
        const cdz = p.z - (camera.position.z - 2.0);
        const cd = Math.hypot(cdx, cdz);
        if (vel > 0.01 && cd > 0.05 && cd < 2.2) {
          const wp = (1.0 - cd / 2.2) * vel * 3.8 * dt;
          lf.vx += (cdx / cd) * wp;
          lf.vz += (cdz / cd) * wp;
        }
      }
      const tx = lf.homeX + Math.sin(t * 0.28 + lf.ph) * 0.24;
      const tz = lf.homeZ + Math.cos(t * 0.22 + lf.ph) * 0.2;
      lf.vx += (tx - p.x) * 0.35 * dt;
      lf.vz += (tz - p.z) * 0.35 * dt;
      lf.vx *= damp;
      lf.vz *= damp;
      p.x += lf.vx * dt;
      p.z += lf.vz * dt;
      lf.mesh.rotation.z += lf.angV * dt + (lf.vx - lf.vz) * 0.35 * dt;
      lf.mesh.updateMatrix();
      if (lf.isUpper) {
        instLeavesUpper.setMatrixAt(i - 26, lf.mesh.matrix);
        upperDirty = true;
      } else {
        instLeavesLower.setMatrixAt(i, lf.mesh.matrix);
        lowerDirty = true;
      }
    }
    if (lowerDirty) instLeavesLower.instanceMatrix.needsUpdate = true;
    if (upperDirty) instLeavesUpper.instanceMatrix.needsUpdate = true;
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
