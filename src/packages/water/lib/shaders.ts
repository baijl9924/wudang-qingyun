import * as THREE from 'three';
import { ANCIENT_REVEAL_SLOTS, RAW_PAINTING_CROP } from './ancient-water-mirror';
import type { MirrorWaterUniforms } from './types';

export interface MirrorWaterShaderConfig {
  readonly name: string;
  readonly uniforms: MirrorWaterUniforms & Record<string, THREE.IUniform<unknown>>;
  readonly vertexShader: string;
  readonly fragmentShader: string;
}

export interface MirrorWaterShaderOptions {
  readonly yPos: number;
  readonly fogAct1: THREE.Color;
  readonly isMobile: boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly prefersReduced: boolean;
  readonly hasSummitAbyss: boolean;
  readonly enableAncientMap: boolean;
  readonly ripples: THREE.Vector4[];
  readonly revealWaves: THREE.Vector4[] | null;
}

/**
 * Build the Reflector shader definition for a Sky-Mirror Terrace pool.
 * Supports optional Terrace 1 Ancient Water Mirror (#33) and Terrace 4 Star-Abyss (#32).
 */
export function buildMirrorWaterShaderConfig({
  yPos,
  fogAct1,
  isMobile,
  isSoftwareWebGL = false,
  prefersReduced,
  hasSummitAbyss,
  enableAncientMap,
  ripples,
  revealWaves,
}: MirrorWaterShaderOptions): MirrorWaterShaderConfig {
  const ancientUniformDecl = enableAncientMap
    ? /* glsl */ `
      uniform sampler2D uAncientMap;
      uniform float uAncientReady;
      uniform float uAncientReduced;
      uniform vec4 uAncientCrop;
      uniform vec4 uRevealWaves[6];
      uniform float uLastRevealTime;
  `
    : '';

  const ancientFragmentBlock = enableAncientMap
    ? /* glsl */ `
        // Terrace 1 Real Wudang Reflection Portal (Issue #33): true optical reflection-ray swap into real Wudang Mountain inside ripples (0 cost when idle!)
        float realPortalGlow = 0.0;
        if (uAncientReady > 0.5 && t >= uLastRevealTime && (t - uLastRevealTime) < 6.85) {
          float revealAmt = 0.0;
          for (int j = 0; j < 6; j++) {
            vec4 rv = uRevealWaves[j];
            float rAge = t - rv.z;
            float isClick = smoothstep(0.84, 0.90, rv.w);
            float dur = mix(4.80, 6.80, isClick);
            float holdEnd = mix(2.25, 3.60, isClick);
            if (rAge > 0.05 && rAge < dur && rv.w > 0.005) {
              vec2 dVec = p - rv.xy;
              float rd = length(vec2(dVec.x, dVec.y * 0.72));
              float rise = smoothstep(0.05, 0.42, rAge);
              float fall = 1.0 - smoothstep(holdEnd, dur - 0.02, rAge);
              float timeEnv = rise * fall;
              float localMask = 0.0;
              if (uAncientReduced > 0.5) {
                localMask = (1.0 - smoothstep(1.00, 3.80, rd)) * timeEnv * rv.w;
              } else {
                float crestR = rAge * 3.45;
                float wB = max(0.14, crestR - 0.08);
                float wA = max(0.0, wB - 0.68);
                float wakeOuter = 1.0 - smoothstep(wA, wB, rd);
                float maxPatchR = mix(3.75, 4.55, smoothstep(0.80, 0.92, rv.w));
                float rInner = maxPatchR * 0.42;
                float softEdge = 1.0 - smoothstep(rInner, maxPatchR, rd + n1.x * 0.28);
                localMask = wakeOuter * softEdge * timeEnv * rv.w;
                float dRim = (rd - wB) / 0.24;
                float rimBand = exp(-(dRim * dRim)) * softEdge * (1.0 - smoothstep(0.55, 1.85, rAge)) * rv.w;
                realPortalGlow = max(realPortalGlow, rimBand);
              }
              revealAmt = max(revealAmt, localMask);
            }
          }
          // True optical reflection ray R = reflect(-V, N_up): zero grazing floor stretch, stays locked to virtual horizon anywhere on Terrace 1!
          vec3 incRay = normalize(vWorldPos - cameraPosition);
          vec3 reflRay = vec3(incRay.x, abs(incRay.y), incRay.z);
          float azim = atan(reflRay.x, max(-reflRay.z, 0.001));
          float elev = atan(reflRay.y, max(length(reflRay.xz), 0.001));
          vec2 localUv = vec2(
            clamp(0.50 + azim / 0.68, 0.01, 0.99),
            clamp((elev - 0.048) / 0.235, 0.01, 0.99)
          );
          vec2 mapBaseUv = uAncientCrop.xy + localUv * uAncientCrop.zw;
          vec2 mapDx = dFdx(mapBaseUv);
          vec2 mapDy = dFdy(mapBaseUv);
          // Same wave & ripple normal refraction as the live 3D mirror reflection!
          vec2 waveWarp = distort * mix(vec2(1.08, 1.65), vec2(0.28, 0.36), uAncientReduced) * uAncientCrop.zw;
          if (revealAmt > 0.004) {
            vec2 cMin = uAncientCrop.xy + uAncientCrop.zw * 0.004;
            vec2 cMax = uAncientCrop.xy + uAncientCrop.zw * 0.996;
            vec2 mUv = mapBaseUv + waveWarp;
            vec2 blurStep = vec2(0.0014, 0.0024) * uAncientCrop.zw;
            vec3 r0 = texture2DGradEXT(uAncientMap, clamp(mUv, cMin, cMax), mapDx, mapDy).rgb;
            vec3 r1 = texture2DGradEXT(uAncientMap, clamp(mUv + blurStep, cMin, cMax), mapDx, mapDy).rgb;
            vec3 r2 = texture2DGradEXT(uAncientMap, clamp(mUv - blurStep, cMin, cMax), mapDx, mapDy).rgb;
            vec3 realRefl = (r0 * 0.58 + r1 * 0.21 + r2 * 0.21) * vec3(1.02, 1.03, 1.06) * 1.14;
            realRefl = mix(realRefl, sqrt(max(realRefl, vec3(0.0))) * 0.86, 0.16);
            // Blend directly into optical refl BEFORE Fresnel & water tint -> crystal-clear real Wudang mirrored in water!
            refl = mix(refl, realRefl, clamp(revealAmt, 0.0, 0.92));
          }
        }
  `
    : '';

  const baseUniforms: MirrorWaterUniforms = {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uNormalMap: { value: null },
    uTime: { value: 0 },
    uMotion: { value: prefersReduced ? 0.0 : 1.0 },
    uRipples: { value: ripples },
    uCursorWorld: { value: new THREE.Vector3(999, yPos, 999) },
    uFogColor: { value: fogAct1.clone() },
    uFogDensity: { value: 0.0108 },
    uWaterTint: { value: new THREE.Color(0x5c798c) },
    uMorningMix: { value: 0.0 },
    uVogelTaps: { value: isMobile ? 5.0 : 8.0 },
    uLastRippleTime: { value: -99.0 },
    uReflectorActive: { value: isSoftwareWebGL ? 0.0 : 1.0 },
  };

  const uniforms: MirrorWaterUniforms & Record<string, THREE.IUniform<unknown>> = enableAncientMap
    ? {
        ...baseUniforms,
        uAncientMap: { value: null },
        uAncientReady: { value: 0.0 },
        uAncientReduced: { value: prefersReduced ? 1.0 : 0.0 },
        uAncientCrop: {
          value: new THREE.Vector4(
            RAW_PAINTING_CROP.uMin,
            RAW_PAINTING_CROP.vMin,
            RAW_PAINTING_CROP.uSpan,
            RAW_PAINTING_CROP.vSpan,
          ),
        },
        uRevealWaves: {
          value:
            revealWaves ??
            Array.from({ length: ANCIENT_REVEAL_SLOTS }, () => new THREE.Vector4(0, 0, -99, 0)),
        },
        uLastRevealTime: { value: -99.0 },
      }
    : { ...baseUniforms };

  return {
    name: enableAncientMap ? 'V7SteppedMirrorWaterAncient' : 'V7SteppedMirrorWater',
    uniforms,
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform sampler2D uNormalMap;
      uniform float uTime;
      uniform float uMotion;
      uniform vec4 uRipples[12];
      uniform vec3 uCursorWorld;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uWaterTint;
      uniform float uMorningMix;
      uniform float uVogelTaps;
      uniform float uLastRippleTime;
      uniform float uReflectorActive;
      ${
        hasSummitAbyss
          ? `
      uniform sampler2D uInk;
      // phase (-1 off), width, layer (-1 ripple only, 1 joint), detail (-1 still, 1 squirrel)
      uniform vec4 uMemory;
      uniform vec2 uLanding;
      `
          : ''
      }
      ${ancientUniformDecl}
      varying vec4 vUv;
      varying vec3 vWorldPos;

      vec2 vogelDir(int k) {
        if (k == 0) return vec2(0.70711, 0.00000);
        if (k == 1) return vec2(-0.90309, 0.82730);
        if (k == 2) return vec2(0.13823, -1.57508);
        if (k == 3) return vec2(1.13829, 1.48469);
        if (k == 4) return vec2(-2.08889, -0.36950);
        if (k == 5) return vec2(1.97878, -1.25874);
        if (k == 6) return vec2(-0.66186, 2.46210);
        return vec2(-1.26225, -2.43038);
      }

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
      float wFbm(vec2 p) {
        float v = 0.54 * wNoise(p);
        p = mat2(0.82, -0.57, 0.57, 0.82) * p * 2.06 + vec2(3.1, 1.7);
        v += 0.30 * wNoise(p);
        p = mat2(0.86, 0.51, -0.51, 0.86) * p * 2.12 + vec2(7.3, 4.9);
        v += 0.16 * wNoise(p);
        return v;
      }

      void main() {
        float t = uTime;
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        float detailFade = 1.0 - smoothstep(12.0, 56.0, camDist);

        // Organic multi-scale curl-warped wind patches (clean obsidian-emerald clarity without regular sine bands or muddy olive blur!)
        float wt = t * uMotion;
        float isAct1Pool = step(-54.0, vWorldPos.z);
        float isAct4Pool = step(vWorldPos.z, -170.0);
        float shotAWater = smoothstep(-13.2, -5.2, cameraPosition.z) * isAct1Pool;
        vec2 curl = vec2(wFbm(p * 0.24 + vec2(wt * 0.022, 1.2)) - 0.5, wFbm(p * 0.24 + vec2(4.7, -wt * 0.018)) - 0.5);
        float windPatch = smoothstep(0.16, 0.88, wFbm(p * 0.17 + curl * 0.82 + vec2(0.0, wt * 0.012)));
        // Keep Shot B center reflection calmly organic while breaking naturally into wind ripples along foreground & sides
        float calmPortalB = (1.0 - shotAWater) * isAct1Pool * (1.0 - smoothstep(0.0, 20.0, length((p - vec2(0.0, -43.0)) * vec2(1.4, 0.75))));
        vec2 pw = p + curl * 0.64;
        vec2 q1 = mat2(0.87, -0.49, 0.49, 0.87) * vec2(pw.x * 1.15, pw.y * 1.42) + vec2(wt * 0.03, wt * 0.04);
        vec2 q2 = mat2(0.73,  0.68, -0.68, 0.73) * vec2(pw.x * 2.45, pw.y * 3.05) + vec2(-wt * 0.04, wt * 0.05);
        vec2 q3 = mat2(0.93, -0.37, 0.37, 0.93) * vec2(pw.x * 4.90, pw.y * 6.00) + vec2(wt * 0.03, -wt * 0.03);
        vec2 q4 = mat2(0.67,  0.74, -0.74, 0.67) * vec2(pw.x * 8.40, pw.y * 10.20) + vec2(-wt * 0.04, wt * 0.02);
        float nearSmooth = 1.0 - smoothstep(8.0, 44.0, camDist);
        float eps = 0.045;
        float capW = 0.52 + 0.48 * nearSmooth;
        float h0 = wFbm(q1) * 0.36 + wFbm(q2) * 0.34 + wNoise(q3) * (0.20 * capW) + wNoise(q4) * (0.10 * nearSmooth);
        float hx = wFbm(q1 + vec2(eps, 0.0)) * 0.36 + wFbm(q2 + vec2(eps, 0.0)) * 0.34 + wNoise(q3 + vec2(eps, 0.0)) * (0.20 * capW) + wNoise(q4 + vec2(eps, 0.0)) * (0.10 * nearSmooth);
        float hz = wFbm(q1 + vec2(0.0, eps)) * 0.36 + wFbm(q2 + vec2(0.0, eps)) * 0.34 + wNoise(q3 + vec2(0.0, eps)) * (0.20 * capW) + wNoise(q4 + vec2(0.0, eps)) * (0.10 * nearSmooth);
        vec2 nWave = vec2(hx - h0, hz - h0) / eps;
        float calmFar = mix(0.84, 0.58 + 0.42 * smoothstep(-53.0, -34.0, vWorldPos.z), isAct1Pool);
        vec2 n1 = texture2D(uNormalMap, vec2(pw.x * 0.58, pw.y * 0.74) + vec2(wt * 0.002, wt * 0.003)).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, vec2(pw.x * 1.32, pw.y * 1.68) - vec2(wt * 0.003, wt * 0.004)).rg * 2.0 - 1.0;
        vec2 nCap = texture2D(uNormalMap, vec2(pw.x * 2.75, pw.y * 3.45) + vec2(wt * 0.004, -wt * 0.005)).rg * 2.0 - 1.0;
        // Organic multi-scale wind-driven capillary ripples across ALL 4 Acts (lively shimmering water in Acts 1-3 + glassy ultra-fine surface-tension micro-ripples in Act 4 Sky-Mirror — zero broad smeary blotches!)
        float isAct2Pool = step(-98.0, vWorldPos.z) * step(vWorldPos.z, -54.0);
        float isAct3Pool = step(-170.0, vWorldPos.z) * step(vWorldPos.z, -98.0);
        float summitWarm = isAct4Pool * smoothstep(0.045, 0.165, uWaterTint.r);
        float act4Calm = mix(1.0, 0.24, isAct4Pool);
        float breezeWeight = mix(0.66, 1.44, windPatch) * calmFar * mix(1.0, 0.74, calmPortalB) * act4Calm;
        float rippleAmp = mix(mix(1.16, 1.38, isAct3Pool), 1.34, shotAWater);
        // Dense multi-directional wind capillary ripples on Act 3 + delicate ultra-fine micro-tension ripples on Act 4!
        vec2 nCapFine = texture2D(uNormalMap, vec2(pw.x * 5.8, pw.y * 7.2) - vec2(wt * 0.005, wt * 0.004)).rg * 2.0 - 1.0;
        float fineCapGain = mix(0.0, 0.56, isAct3Pool) + mix(0.0, 0.34, isAct4Pool);
        float nWaveW = mix(mix(0.46, 0.28, isAct3Pool), 0.12, isAct4Pool);
        vec2 nMix = (nWave * nWaveW + n1 * mix(0.22, 0.08, isAct4Pool) + n2 * mix(0.22, 0.12, isAct4Pool) * (0.55 + 0.45 * detailFade) + nCap * mix(0.26, 0.48, isAct3Pool) * (0.48 + 0.52 * detailFade) + nCapFine * fineCapGain * (0.45 + 0.55 * detailFade)) * breezeWeight * rippleAmp;
        // Soft damped concentric water ring around brazier pedestal (zero bright pixel rim!)
        vec2 dBraz = p - vec2(-2.35, -43.2);
        float rBraz = length(dBraz);
        float brazRing = exp(-(rBraz - 1.2) * (rBraz - 1.2) * 0.45) * smoothstep(0.65, 1.05, rBraz) * sin(rBraz * 7.5 - wt * 1.2) * (1.0 - uMorningMix);
        nMix += (dBraz / (rBraz + 0.001)) * brazRing * 0.06;
        // Multi-scale organic horizontal capillary wave-band breakup (calibrated to R63 Best-of-N on Act 1, rich wind-rippled dark emerald on Act 3, glassy micro-rippled Sky-Mirror on Act 4!)
        float swayX = mix(mix(0.0064, 0.0115, isAct3Pool), 0.0086, shotAWater) * (0.68 + 0.32 * nearSmooth);
        float stretchY = mix(mix(0.0245, 0.0360, isAct3Pool), 0.0325, shotAWater);
        vec2 distort = vec2(nMix.x * swayX, nMix.y * stretchY);

        // Interactive cursor & click concentric ripples (strict GLSL ES NaN-safe + idle skip!)
        float glint = 0.0;
        float inkTrough = 0.0;
        if (t >= uLastRippleTime && t - uLastRippleTime < 3.7) {
          for (int i = 0; i < 12; i++) {
            vec4 rp = uRipples[i];
            float age = t - rp.z;
            if (age > 0.0 && age < 3.6 && rp.w > 0.01) {
              vec2 dv = p - rp.xy;
              float d = length(dv);
              float rad = age * 2.75;
              float dr = (d - rad) * 1.85;
              float env = exp(-(dr * dr));
              float fade = exp(-age * 0.78) * rp.w;
              float waveSin = sin((d - rad) * 13.5);
              distort += (dv / (d + 0.001)) * env * waveSin * fade * 0.044;
              float drg = (d - rad) * 2.8;
              glint += exp(-(drg * drg)) * fade * 0.24;
              float drt = (d - (rad - 0.18)) * 3.2;
              inkTrough += exp(-(drt * drt)) * fade * 0.14;
            }
          }
        }
        distort = clamp(distort, vec2(-0.055), vec2(0.055));
        glint = clamp(glint, 0.0, 0.48);

        // True physical tilted-wavelet Fresnel (stronger horizontal wavelet Z-slope breaks center sky/portal mirror naturally into liquid ribbons!)
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 Nw = normalize(vec3(nMix.x * 0.14, 1.0, nMix.y * 0.52));
        float ndv = clamp(dot(Nw, V), 0.0, 1.0);
        float oneMinus = max(1.0 - ndv, 0.0001);
        float oneMinus2 = oneMinus * oneMinus;
        float fres = clamp(0.08 + 0.92 * (oneMinus2 * oneMinus2), 0.08, 0.97);

        vec3 refl = vec3(0.0);
        if (uReflectorActive > 0.5) {
          vec4 baseUv = vUv;
          float wSafe = max(baseUv.w, 0.001);
          baseUv.xy += distort * wSafe;
          float edgeAntiAlias = 1.0 + 0.32 * smoothstep(2.0, 4.1, vWorldPos.x);
          float blurR = (0.00042 + 0.00048 * (1.0 - detailFade)) * edgeAntiAlias * wSafe;
          float tapCount = clamp(uVogelTaps, 4.0, 8.0);
          float tapScale = blurR * inversesqrt(tapCount);
          for (int k = 0; k < 8; k++) {
            if (float(k) >= tapCount) break;
            vec4 suv = baseUv;
            suv.xy += vogelDir(k) * tapScale;
            vec3 tap = texture2DProj(tDiffuse, suv).rgb;
            // IEEE-754 finite guard: prevent any HalfFloat NaN/Inf from poisoning Vogel taps into black blobs!
            if (!(tap.r >= 0.0 && tap.r < 32.0 && tap.g >= 0.0 && tap.g < 32.0 && tap.b >= 0.0 && tap.b < 32.0)) {
              tap = uWaterTint;
            }
            refl += tap;
          }
          refl /= tapCount;
        } else {
          float rippleWave = clamp(dot(nMix, vec2(0.75, 0.65)) * 0.5 + 0.5, 0.0, 1.0);
          vec3 skyZenith = mix(uWaterTint * 0.92, uFogColor * 0.88, 0.48 + 0.25 * uMorningMix);
          vec3 skyHorizon = mix(uFogColor * 0.96, vec3(0.92, 0.88, 0.78), 0.14 * uMorningMix);
          refl = mix(skyZenith, skyHorizon, clamp(0.28 + 0.62 * fres + 0.10 * rippleWave, 0.0, 1.0));
        }

        ${ancientFragmentBlock}
        // Rich obsidian-emerald water depth with natural steep-angle absorption & luminous grazing reflections + per-terrace wet shore meniscus!
        vec3 safeRefl = refl / (1.0 + refl * 0.32);
        safeRefl = max(safeRefl, vec3(0.014, 0.022, 0.024));
        float shoreAO = 1.0;
        if (vWorldPos.z > -54.0) {
          float rightPlinthX = 5.46 + sin(clamp((4.0 - vWorldPos.z) / 55.0, 0.0, 1.0) * 5.654867) * 0.34;
          float dShoreL = abs(vWorldPos.x - (-3.70));
          float dShoreR = abs(vWorldPos.x - rightPlinthX);
          float shoreLeft = smoothstep(0.0, 0.85, dShoreL);
          float shoreRight = smoothstep(0.0, 0.85, dShoreR);
          float shoreStair = smoothstep(0.0, 1.15, abs(vWorldPos.z - (-50.0)));
          float meniscusL = smoothstep(0.0, 0.22, dShoreL);
          float meniscusR = smoothstep(0.0, 0.22, dShoreR);
          shoreAO = mix(0.28, 1.0, min(shoreLeft, shoreRight)) * mix(0.55, 1.0, min(meniscusL, meniscusR)) * mix(0.72, 1.0, shoreStair);
        } else if (vWorldPos.z > -98.0) {
          float sX = smoothstep(0.0, 0.95, 7.1 - abs(vWorldPos.x));
          float sZ = smoothstep(0.0, 1.05, 8.8 - abs(vWorldPos.z - (-76.2)));
          shoreAO = mix(0.42, 1.0, min(sX, sZ));
        } else if (vWorldPos.z > -170.0) {
          float dNanyanShore = min(abs(vWorldPos.x + 4.12), abs(vWorldPos.x - 4.28));
          float sX = smoothstep(0.0, 1.05, dNanyanShore);
          float wetEdge = smoothstep(0.0, 0.32, dNanyanShore);
          shoreAO = mix(0.26, 1.0, sX) * mix(0.68, 1.0, wetEdge);
        } else {
          // Unbroken, seamless 360° Sky-Mirror water pool on Terrace 4 — gentle wet contact AO ONLY along outer circular marble balustrade & central marble pedestal (ZERO axial curb dividers!)
          float sR = smoothstep(0.0, 1.5, 21.95 - length(p - vec2(0.0, -206.2)));
          float pedDist = length((p - vec2(0.0, -231.0)) * vec2(0.82, 1.15));
          float pedAO = smoothstep(4.6, 6.2, pedDist);
          shoreAO = mix(0.48, 1.0, sR) * mix(0.76, 1.0, pedAO);
        }
        float reflLum = dot(safeRefl, vec3(0.299, 0.587, 0.114));
        vec3 richRefl = mix(vec3(reflLum), safeRefl, mix(1.02, 1.18, max(isAct3Pool, summitWarm)));
        // Clean obsidian-emerald water depth without muddy olive tint; luminous unbroken Sky-Mirror clarity on Terrace 4!
        float rightWallAbsorb = isAct1Pool * smoothstep(0.6, 3.8, vWorldPos.x) * (1.0 - uMorningMix);
        vec3 cleanColor = mix(vec3(0.88, 0.91, 0.92), color, 0.18);
        vec3 act4ReflTint = mix(vec3(0.84, 0.92, 1.02), vec3(1.06, 0.94, 0.80), summitWarm);
        vec3 moodyRefl = richRefl * cleanColor * mix(vec3(1.0), act4ReflTint, isAct4Pool) * mix(0.86, 0.96, max(max(shotAWater, isAct2Pool), isAct4Pool)) * mix(1.0, 0.80, rightWallAbsorb);
        // Organic liquid capillary-wavelet trough/crest shading breaking flat reflection planes into painterly liquid shimmers!
        float waveSlope = clamp(dot(Nw, normalize(vec3(-0.28, 0.68, 0.68))), 0.0, 1.0);
        float waveShade = mix(0.82, 1.16, smoothstep(0.16, 0.86, waveSlope));
        waveShade = mix(1.0, waveShade, mix(0.48, 0.68, shotAWater) * (0.50 + 0.50 * windPatch) * act4Calm);
        // Translucent shallow submerged bluestone flagstones along Act 1 foreground left curb (Terrace 4 stays 100% pure, unbroken, crystal-clear Sky-Mirror reflecting Golden Hall, Xuanwu & sunrise clouds!)
        float shallowMask = (1.0 - smoothstep(0.0, 3.35, abs(vWorldPos.x - (-3.70)))) * smoothstep(0.02, 0.34, ndv) * isAct1Pool * (1.0 - uMorningMix);
        float gx = smoothstep(0.025, 0.085, abs(fract(p.x * 0.92) - 0.5));
        float gz = smoothstep(0.025, 0.085, abs(fract(p.y * 0.58) - 0.5));
        float flagVar = 0.82 + 0.32 * wHash(floor(vec2(p.x * 0.92, p.y * 0.58)));
        vec3 subStone = mix(vec3(0.046, 0.060, 0.052), vec3(0.32, 0.30, 0.24) * flagVar, gx * gz) * mix(0.76, 1.28, shotAWater);
        vec3 act4DeepCol = mix(vec3(0.014, 0.028, 0.052), vec3(0.036, 0.022, 0.012), summitWarm);
        vec3 deepWater = mix(
          mix(vec3(0.010, 0.022, 0.022), uWaterTint * 0.24, mix(0.26, 0.62, max(isAct2Pool, isAct3Pool))),
          act4DeepCol,
          isAct4Pool
        );
        // Deep emerald-teal spring water absorption on Act 2 & Act 3 steep angles + deep obsidian-indigo to burnished-bronze Fresnel on Act 4 (zero caramel mud or cobalt neon!)
        vec3 act23Tint = mix(vec3(0.014, 0.036, 0.034), vec3(0.006, 0.036, 0.030), isAct3Pool);
        deepWater = mix(deepWater, act23Tint, max(isAct2Pool, isAct3Pool) * 0.78);
        vec3 waterBase = mix(deepWater, subStone, shallowMask * 0.92);
        // Act 4 deep starlit obsidian-indigo mirror (Shot A) transforming into crisp dark-bronze vs molten-gold Sky-Mirror (Shot B)!
        vec3 act4Floor = mix(vec3(0.018, 0.030, 0.052), vec3(0.032, 0.020, 0.012), summitWarm);
        vec3 finalRefl = mix(moodyRefl, max(moodyRefl, act4Floor), isAct4Pool);
        float reflWeight = clamp(0.14 + 0.78 * fres, 0.14, mix(mix(0.88, mix(0.84, 0.72, isAct3Pool), max(isAct2Pool, isAct3Pool)), 0.92, isAct4Pool));
        vec3 waterCol = mix(waterBase, finalRefl, reflWeight) * shoreAO * waveShade;
        waterCol = max(waterCol, deepWater * 0.62 * shoreAO);
        // Warm broken amber shimmer on lantern & archway reflections + subtle Act 4 Shot B molten golden sun-path across the unbroken Sky-Mirror!
        vec3 reflGlint = max(safeRefl - vec3(0.54), vec3(0.0));
        float waveCrest = smoothstep(0.14, 0.72, abs(nWave.y) + abs(nCap.y) * 0.35);
        waterCol += reflGlint * vec3(1.12, 0.86, 0.46) * waveCrest * 0.18 * (1.0 - uMorningMix * 0.45);
        float summitGoldPath = exp(-(vWorldPos.x * vWorldPos.x) * 0.028) * summitWarm * (0.45 + 0.55 * fres);
        waterCol += vec3(0.075, 0.042, 0.010) * summitGoldPath * (0.72 + 0.28 * waveCrest);
        float centerGoldPath = exp(-(vWorldPos.x * vWorldPos.x) * 0.16) * (1.0 - smoothstep(-48.0, -5.0, vWorldPos.z)) * isAct1Pool * (1.0 - uMorningMix) * shotAWater;
        waterCol += vec3(0.10, 0.075, 0.032) * centerGoldPath * (0.65 + 0.35 * waveCrest);
        // Subtle sunlit ground mist softening only the very edge of the stair base (100% consistent with crisp reflected stairs!)
        float farMist = (1.0 - smoothstep(0.0, 12.0, abs(vWorldPos.z - (-49.6)))) * isAct1Pool * (1.0 - uMorningMix);
        float farMistCore = farMist * (0.45 + 0.55 * farMist);
        float farMistView = mix(0.04, 0.14, shotAWater);
        waterCol = mix(waterCol, mix(uFogColor, vec3(0.98, 0.89, 0.72), 0.72), clamp(farMistCore * farMistView, 0.0, 0.22));
        // Crisp dawn specular micro-glint across wave crests
        vec3 Lwater = normalize(vec3(-0.62, 0.34, 0.70));
        vec3 Hw = normalize(Lwater + V);
        float specWave = pow(max(dot(Nw, Hw), 0.0001), 42.0) * (0.22 + 0.26 * detailFade);
        waterCol += mix(vec3(1.00, 0.90, 0.70), vec3(0.90, 0.94, 0.98), uMorningMix * 0.45) * specWave;
        // Localized sunlit cursor micro-caustics + crisp dual-tone click wave crests (gold highlight + ink trough!)
        float cd = length(p - uCursorWorld.xz);
        float csMask = exp(-(cd * cd) * 0.95) * detailFade;
        float csLine = smoothstep(0.18, 0.45, length(n1 - n2));
        waterCol = mix(waterCol, waterCol * vec3(0.76, 0.84, 0.90), clamp(inkTrough, 0.0, 0.32));
        waterCol += vec3(1.0, 0.91, 0.66) * (glint * 0.95 + csMask * csLine * 0.16);
        ${enableAncientMap ? 'waterCol += vec3(0.78, 0.90, 0.96) * realPortalGlow * 0.12;' : ''}

        ${
          hasSummitAbyss
            ? `
        if (uMemory.x >= 0.0) {
          vec2 local = p - uLanding;
          float phase = uMemory.x;
          float sweepR = uMemory.y;
          float abyssEnv = uMemory.z;
          float mot = uMemory.w;
          float dist = length(local);
          float poolR = length(p - vec2(0.0, -206.2));
          float poolMask = 1.0 - smoothstep(18.5, 22.0, poolR);
          float insideWave = 1.0 - smoothstep(sweepR - 1.6, sweepR + 0.6, dist);

          // Expanding frost-cyan & subtle antique-gold double shockwave sweeping all 44m to the stone rim
          float edgeD = dist - sweepR;
          float mainRingD = edgeD / 0.55;
          float echoRingD = (edgeD + 1.9) / 0.75;
          float mainRing = exp(-(mainRingD * mainRingD));
          float echoRing = exp(-(echoRingD * echoRingD)) * 0.42;
          float centerFlash = exp(-dist * dist * 0.32) * (1.0 - smoothstep(0.0, 0.72, phase));
          float waveFade = (1.0 - smoothstep(0.55, 1.85, phase)) * poolMask;
          vec3 frostCol = vec3(0.76, 0.94, 1.0);
          vec3 paleGold = vec3(0.95, 0.85, 0.60);
          waterCol += mix(frostCol, paleGold, 0.34 + 0.35 * centerFlash) * (mainRing * 0.85 + echoRing + centerFlash * 1.15) * waveFade;

          // Full-44m View-Ray Parallax Underwater Star-Abyss (depth 1.6m & 4.0m beneath real reflection!)
          if (abyssEnv > 0.005 && insideWave > 0.005) {
            float abyssMask = insideWave * abyssEnv * poolMask;
            float rt = t * mot;
            vec2 viewPar = -V.xz / max(V.y, 0.28);

            // Layer 1 (depth 1.8m): Full-pool rotating celestial astrolabe & Song mountain ridges from uInk
            vec2 p1 = (p - vec2(0.0, -206.2)) + viewPar * 1.85 + distort * 1.6;
            float ang = rt * 0.028;
            float ca = cos(ang), sa = sin(ang);
            vec2 rotP1 = vec2(ca * p1.x - sa * p1.y, sa * p1.x + ca * p1.y);
            vec2 astUv = rotP1 / 42.0 + 0.5;
            vec4 astTex = (astUv.x > 0.01 && astUv.x < 0.99 && astUv.y > 0.01 && astUv.y < 0.99)
              ? texture2D(uInk, astUv) : vec4(0.0);

            // Layer 2 (depth 4.2m): Razor-crisp Makoto Shinkai pinprick starlight across all 44m
            vec2 starCell = (p + viewPar * 4.2 + distort * 0.7) * 0.66;
            vec2 sid = floor(starCell);
            vec2 sf = fract(starCell) - 0.5;
            float sh = fract(sin(dot(sid, vec2(127.1, 311.7))) * 43758.5453);
            vec2 sOff = vec2(fract(sh * 17.3) - 0.5, fract(sh * 31.7) - 0.5) * 0.62;
            vec2 sDelta = sf - sOff;
            float sd = length(sDelta);
            float starOn = step(0.74, sh);
            float twinkle = 0.55 + 0.45 * sin(rt * (2.6 + sh * 3.4) + sh * 42.0);
            float nearCalm = smoothstep(3.0, 8.5, camDist);
            float glintCross = exp(-abs(sDelta.x) * 42.0) * exp(-abs(sDelta.y) * 14.0) + exp(-abs(sDelta.y) * 42.0) * exp(-abs(sDelta.x) * 14.0);
            float starPt = (exp(-sd * sd * 560.0) + glintCross * 0.28) * starOn * twinkle * (0.35 + 0.65 * nearCalm);

            // Surface frost-cyan caustic web brightening near the expanding wave crest
            float caustic = smoothstep(0.22, 0.56, length(n1 - n2)) * (0.28 + 0.72 * mainRing);

            // Deep celadon-indigo star-abyss fusion preserving live Golden Hall & Dual Water-Veil reflections
            vec3 abyssBase = mix(vec3(0.06, 0.16, 0.24), vec3(0.14, 0.30, 0.40), smoothstep(0.0, 18.0, dist));
            waterCol = mix(waterCol, abyssBase + waterCol * 0.58, abyssMask * 0.42);
            waterCol += mix(frostCol, paleGold, astTex.r * 0.45) * astTex.a * abyssMask * 0.74;
            waterCol += mix(frostCol, paleGold, step(0.88, sh)) * starPt * abyssMask * 1.25;
            waterCol += frostCol * caustic * abyssMask * 0.28;
          }
        }
        `
            : ''
        }
        // Exponential Song-painting morning mist fog
        float fd = uFogDensity * camDist;
        float fogF = 1.0 - exp(-(fd * fd));
        vec3 finalCol = mix(waterCol, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  };
}

export const WATER_CLICK_RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const WATER_CLICK_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTaiji;
  uniform float uAge;
  uniform float uTime;
  uniform float uAlphaScale;
  uniform vec4 uPoolBounds;
  uniform vec3 uPoolCircle;
  varying vec2 vUv;
  varying vec3 vW;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    if (uAge >= 1.0 || uAge < 0.0) discard;
    // Strictly clip water-click ripple inside active terrace mirror pool (NEVER slices into walls/steps/plinths!)
    float poolMask = 1.0;
    if (uPoolCircle.z > 0.5) {
      float drC = length(vW.xz - uPoolCircle.xy);
      poolMask = 1.0 - smoothstep(uPoolCircle.z - 0.55, uPoolCircle.z - 0.05, drC);
    } else {
      float mx0 = smoothstep(uPoolBounds.x, uPoolBounds.x + 0.35, vW.x);
      float mx1 = 1.0 - smoothstep(uPoolBounds.y - 0.35, uPoolBounds.y, vW.x);
      float mz0 = smoothstep(uPoolBounds.z, uPoolBounds.z + 0.35, vW.z);
      float mz1 = 1.0 - smoothstep(uPoolBounds.w - 0.35, uPoolBounds.w, vW.z);
      poolMask = mx0 * mx1 * mz0 * mz1;
    }
    if (poolMask < 0.01) discard;
    vec2 c = vUv - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0) discard;
    float ang = r > 1e-4 ? atan(c.y, c.x) : 0.0;

    float ease = 1.0 - pow(max(1.0 - uAge, 0.0001), 2.35);
    float lifeFade = (1.0 - smoothstep(0.45, 1.0, uAge)) * smoothstep(0.0, 0.03, uAge);
    float nBreak = 0.74 + 0.26 * vnoise(vec2(ang * 4.0 + uTime * 0.4, r * 10.0));

    // 1. Fleeting whisper-light Taiji-Bagua watermark (brief poetic glimpse, never loud!)
    float sealScale = mix(0.24, 0.52, ease);
    float rot = uAge * 1.1;
    mat2 R = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
    vec2 suv = (R * c) / max(sealScale, 0.001) + 0.5;
    float sealIn = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
    float sealA = texture2D(uTaiji, clamp(suv, 0.0, 1.0)).a * sealIn * (1.0 - smoothstep(0.10, 0.48, uAge)) * smoothstep(0.0, 0.03, uAge);

    // 2. Three ultra-refined Song-ivory & pine-ink hairline ripple rings
    float r1 = 0.06 + ease * 0.88;
    float r2 = 0.02 + max(0.0, ease - 0.11) * 0.78;
    float r3 = 0.00 + max(0.0, ease - 0.22) * 0.68;

    float dr1 = (r - r1) / 0.017;
    float dr1i = (r - (r1 - 0.025)) / 0.020;
    float dr2 = (r - r2) / 0.015;
    float dr2i = (r - (r2 - 0.022)) / 0.018;
    float dr3 = (r - r3) / 0.013;
    float ring1Hi  = exp(-(dr1 * dr1)) * 0.78;
    float ring1Ink = exp(-(dr1i * dr1i)) * 0.52;
    float ring2Hi  = exp(-(dr2 * dr2)) * 0.56 * step(0.09, ease);
    float ring2Ink = exp(-(dr2i * dr2i)) * 0.36 * step(0.09, ease);
    float ring3Hi  = exp(-(dr3 * dr3)) * 0.34 * step(0.20, ease);

    float coreDrop = exp(-r * r * 52.0) * (1.0 - smoothstep(0.0, 0.24, uAge)) * 0.55;

    float hiAmt  = (ring1Hi + ring2Hi + ring3Hi) * nBreak * lifeFade + sealA * 0.42 + coreDrop;
    float inkAmt = (ring1Ink + ring2Ink) * nBreak * lifeFade + sealA * 0.26;
    float edgeGuard = 1.0 - smoothstep(0.84, 1.0, r);
    float totalA = clamp((hiAmt + inkAmt) * edgeGuard * poolMask * 0.64, 0.0, 0.48) * uAlphaScale;
    if (totalA < 0.004) discard;

    // Restrained Song-painting palette: pale champagne-ivory water glint + muted celadon-ink trough
    vec3 hiCol  = vec3(0.92, 0.87, 0.74);
    vec3 inkCol = vec3(0.06, 0.14, 0.21);
    vec3 col = mix(inkCol, hiCol, clamp(hiAmt / max(hiAmt + inkAmt, 0.001), 0.0, 1.0));
    gl_FragColor = vec4(col, totalA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const WATER_SPIRE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const WATER_SPIRE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uAge;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    if (uAge >= 0.45 || uAge < 0.0) discard;
    float u = uAge / 0.45;
    float x = (vUv.x - 0.5) * 2.0;
    float y = vUv.y;
    float oneMinusU = max(1.0 - u, 0.0);
    float ease = 1.0 - oneMinusU * oneMinusU;
    float life = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.32, 1.0, u));

    // Tiny sculpted water-drop crown & delicate mist puff right at waterline
    float ax = (abs(x) - (0.12 + ease * 0.36)) / 0.12;
    float ay = (y - (0.28 + ease * 0.22)) / 0.28;
    float arch = exp(-(ax * ax)) * exp(-(ay * ay));
    float stem = exp(-x * x * 48.0) * (1.0 - smoothstep(0.10, 0.72 * ease + 0.15, y));
    float n = 0.65 + 0.35 * vnoise(vec2(x * 7.0, y * 6.0 - u * 5.0));

    float a = (arch * 0.55 + stem * 0.62) * n * life * smoothstep(0.0, 0.08, y);
    if (a < 0.006) discard;
    vec3 col = mix(vec3(0.80, 0.89, 0.94), vec3(0.96, 0.93, 0.84), clamp(stem, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(a * 0.38, 0.0, 0.38));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const WATER_SPLASH_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aVel;
  attribute float aStart;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vLife;
  varying float vSeed;
  void main() {
    float age = uTime - aStart;
    float dur = 0.95 + aSeed * 0.45;
    if (age <= 0.0 || age >= dur) {
      vLife = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float u = age / dur;
    vLife = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.40, 1.0, u));
    vSeed = aSeed;
    float grav = mix(2.8, 0.9, step(0.76, aSeed));
    vec3 p = position + aVel * age + vec3(0.0, -0.5 * grav * age * age, 0.0);
    p.y = max(position.y, p.y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float sz = (36.0 + aSeed * 42.0) * uPixelRatio * (1.0 - u * 0.45) / max(-mv.z, 1.2);
    gl_PointSize = clamp(sz, 2.4 * uPixelRatio, 10.5 * uPixelRatio);
    gl_Position = projectionMatrix * mv;
  }
`;

export const WATER_SPLASH_FRAGMENT_SHADER = /* glsl */ `
  varying float vLife;
  varying float vSeed;
  void main() {
    if (vLife <= 0.004) discard;
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    if (r > 1.0) discard;
    float core = 1.0 - smoothstep(0.08, 0.65, r);
    // Translucent spring-water dewdrop with subtle champagne-gold glint on the lightest sparks
    vec3 col = mix(vec3(0.86, 0.93, 0.97), vec3(1.05, 0.90, 0.56), smoothstep(0.65, 0.92, vSeed));
    gl_FragColor = vec4(col, core * vLife * 0.72);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
