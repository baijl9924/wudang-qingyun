import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { TERRACE1_Y, TERRACE2_Y, TERRACE3_Y, TERRACE4_Y } from './scene-data.js?v=11';
import { ANCIENT_REVEAL_SLOTS, RAW_PAINTING_CROP, createAncientWaterMirrorController } from './ancient-water-mirror.js?v=5';

export function createMirrorWaterSystem({ scene, loadTex, isMobile, prefersReduced = false, fogAct1, curDpr, taijiArrayTex, state, getFloatingLeaves, playWaterDropChime, getCameraZ = () => 5.4 }) {
/* ============================================================================
   4. DUAL-SCROLL FFT NORMAL + 8-TAP VOGEL DISK MIRROR WATER (1 ACTIVE AT A TIME!)
   ============================================================================ */
const waterNormalTex = loadTex('/real_v3/water_normal_wudang.png', false, 1, 1);
waterNormalTex.wrapS = THREE.RepeatWrapping;
waterNormalTex.wrapT = THREE.RepeatWrapping;

const MAX_RIPPLES = 12;
let rippleCursor = 0;
const blankAncientTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
blankAncientTex.needsUpdate = true;

function makeMirrorWater(width, length, yPos, zCenter, xCenter = 0, circleRadius = 0, enableAncientMap = false) {
  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
  const revealWaves = enableAncientMap
    ? Array.from({ length: ANCIENT_REVEAL_SLOTS }, () => new THREE.Vector4(0, 0, -99, 0))
    : null;
  const ancientUniformDecl = enableAncientMap ? /* glsl */ `
      uniform sampler2D uAncientMap;
      uniform float uAncientReady;
      uniform float uAncientReduced;
      uniform vec4 uAncientCrop;
      uniform vec4 uRevealWaves[6];
      uniform float uLastRevealTime;
  ` : '';
  const ancientFragmentBlock = enableAncientMap ? /* glsl */ `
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
  ` : '';
  const shader = {
    name: enableAncientMap ? 'V7SteppedMirrorWaterAncient' : 'V7SteppedMirrorWater',
    uniforms: {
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
      ...(enableAncientMap ? {
        uAncientMap: { value: null },
        uAncientReady: { value: 0.0 },
        uAncientReduced: { value: prefersReduced ? 1.0 : 0.0 },
        uAncientCrop: { value: new THREE.Vector4(RAW_PAINTING_CROP.uMin, RAW_PAINTING_CROP.vMin, RAW_PAINTING_CROP.uSpan, RAW_PAINTING_CROP.vSpan) },
        uRevealWaves: { value: revealWaves },
        uLastRevealTime: { value: -99.0 }
      } : {})
    },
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
      ${circleRadius ? `
      uniform sampler2D uInk;
      // phase (-1 off), width, layer (-1 ripple only, 1 joint), detail (-1 still, 1 squirrel)
      uniform vec4 uMemory;
      uniform vec2 uLanding;
      ` : ''}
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

      void main() {
        float t = uTime;
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        float detailFade = 1.0 - smoothstep(5.0, 28.0, camDist);

        // Dual-scroll periodic FFT water normal map (freezes ambient drift under prefers-reduced-motion while keeping click ripples/reveals live!)
        float wt = t * uMotion;
        vec2 n1 = texture2D(uNormalMap, p * 0.14 + vec2(wt * 0.011, wt * 0.016)).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, p * 0.25 - vec2(wt * 0.009, wt * 0.013)).rg * 2.0 - 1.0;
        vec2 nMix = n1 * 0.65 + n2 * (0.35 * detailFade);
        vec2 distort = nMix * 0.0085;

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

        // Adaptive Golden-Angle Vogel Disk softened reflection (precomputed LUT — zero per-pixel cos/sin/sqrt!)
        vec4 baseUv = vUv;
        float wSafe = max(baseUv.w, 0.001);
        baseUv.xy += distort * wSafe;
        vec3 refl = vec3(0.0);
        float blurR = (0.0029 + 0.0024 * (1.0 - detailFade)) * wSafe;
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

        ${ancientFragmentBlock}
        // Schlick Fresnel grazing mirror boost with subtle celadon-ink water depth
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(V.y, 0.0, 1.0);
        float oneMinus = max(1.0 - ndv, 0.0001);
        float fres = oneMinus * oneMinus * oneMinus;
        vec3 waterCol = mix(uWaterTint, refl * color * 0.99, 0.71 + 0.22 * fres);
        // Localized sunlit cursor micro-caustics + crisp dual-tone click wave crests (gold highlight + ink trough!)
        float cd = length(p - uCursorWorld.xz);
        float csMask = exp(-(cd * cd) * 0.95) * detailFade;
        float csLine = smoothstep(0.18, 0.45, length(n1 - n2));
        waterCol = mix(waterCol, waterCol * vec3(0.76, 0.84, 0.90), clamp(inkTrough, 0.0, 0.32));
        waterCol += vec3(1.0, 0.91, 0.66) * (glint * 0.95 + csMask * csLine * 0.16);
        ${enableAncientMap ? 'waterCol += vec3(0.78, 0.90, 0.96) * realPortalGlow * 0.12;' : ''}

        ${circleRadius ? `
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
          float mainRing = exp(-pow(edgeD / 0.55, 2.0));
          float echoRing = exp(-pow((edgeD + 1.9) / 0.75, 2.0)) * 0.42;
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
        ` : ''}
        // Exponential Song-painting morning mist fog
        float fd = uFogDensity * camDist;
        float fogF = 1.0 - exp(-(fd * fd));
        vec3 finalCol = mix(waterCol, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  };

  const geo = circleRadius > 0
    ? new THREE.CircleGeometry(circleRadius, 64)
    : new THREE.PlaneGeometry(width, length);
  const refl = new Reflector(geo, {
    clipBias: 0.004,
    textureWidth: isMobile ? 512 : 1024,
    textureHeight: isMobile ? 512 : 1024,
    color: 0xeef5fa,
    multisample: isMobile ? 0 : 2,
    shader
  });
  // Assign shared waterNormalTex AFTER UniformsUtils.clone inside Reflector (prevents cloning unloaded Texture!)
  refl.material.uniforms.uNormalMap.value = waterNormalTex;
  if (circleRadius) Object.assign(refl.material.uniforms, {
    uInk: { value: null }, uMemory: { value: new THREE.Vector4(-1, 0, 0, 1) },
    uLanding: { value: new THREE.Vector2(0.0, -218.8) }
  });
  if (enableAncientMap && refl.material.uniforms.uAncientMap) {
    refl.material.uniforms.uAncientMap.value = blankAncientTex;
  }
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(xCenter, yPos, zCenter);
  scene.add(refl);

  // Lightweight HDRI-reflecting celadon water plane shown ONLY when far away from this terrace (zero clearcoat physical-shader cost)
  const dormantGeo = circleRadius > 0
    ? new THREE.CircleGeometry(circleRadius, 64)
    : new THREE.PlaneGeometry(width, length);
  const dormant = new THREE.Mesh(
    dormantGeo,
    new THREE.MeshStandardMaterial({
      color: 0x3b586c,
      roughness: 0.10,
      metalness: 0.36,
      envMapIntensity: 1.45
    })
  );
  dormant.rotation.x = -Math.PI / 2;
  dormant.position.set(xCenter, yPos - 0.015, zCenter);
  dormant.visible = false;
  scene.add(dormant);

  return { refl, dormant, yPos };
}

// Strict non-bleeding water bounds:
//   - mirrorTerrace1: x ∈ [-4.40, +5.44] (stays strictly inside Nine-Bend Red Wall outer face >= 5.82!)
//   - mirrorTerrace3: z ∈ [-161.75, -121.55] (zero coplanar Z-fighting with Stairway 2 Step 13 & clean dry landing aprons!)
const mirrorTerrace1 = makeMirrorWater(9.84, 56.4, TERRACE1_Y, -21.8, 0.52, 0, true);
const mirrorTerrace2 = makeMirrorWater(14.2, 17.6, TERRACE2_Y, -76.2, 0.0);
const mirrorTerrace3 = makeMirrorWater(10.6, 40.2, TERRACE3_Y, -141.65, 0.0);
const mirrorTerrace4 = makeMirrorWater(44.0, 44.0, TERRACE4_Y, -206.2, 0.0, 21.95);
const mirrorTerraces = [mirrorTerrace1, mirrorTerrace2, mirrorTerrace3, mirrorTerrace4];

function getActiveTerraceIdx(z) {
  return z > -58.5 ? 1 : (z > -112.0 ? 2 : (z > -173.0 ? 3 : 4));
}
function getActiveMirrorByIdx(idx) {
  return mirrorTerraces[Math.max(0, Math.min(3, idx - 1))];
}
function triggerRipple(targetMirror, wx, wz, strength, nowSec) {
  const u = targetMirror.refl.material.uniforms;
  u.uRipples.value[rippleCursor].set(wx, wz, nowSec, strength);
  if (u.uLastRippleTime) u.uLastRippleTime.value = nowSec;
  rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
}
const ancientMirror = createAncientWaterMirrorController({
  mirrorTerrace1,
  isMobile,
  prefersReduced,
  state,
  triggerRipple,
  getActiveTerraceIdx,
  getCameraZ
});
let wasOnTerrace1 = true;
let wasLiveTerrace1 = false;
function setActiveTerrace(idx, camZ = null) {
  // Strict single-Reflector handoff at mid-bridge/doorway cutoffs (NEVER run 2x 1024^2 MSAA Reflectors simultaneously!)
  const onFlags = [false, false, false, false];
  if (typeof camZ === 'number') {
    if (camZ > -59.5) onFlags[0] = true;
    else if (camZ > -98.0) onFlags[1] = true;
    else if (camZ > -170.0) onFlags[2] = true;
    else onFlags[3] = true;
  } else {
    onFlags[Math.max(0, Math.min(3, idx - 1))] = true;
  }
  const onTerrace1 = onFlags[0];
  const liveTerrace1 = Boolean(onTerrace1 && state?.entered && !state.interludeActive && !state.inEpilogue);
  if (wasOnTerrace1 && !onTerrace1) ancientMirror.onLeaveTerrace1();
  else if (liveTerrace1 && !wasLiveTerrace1) ancientMirror.onTerrace1Prepare();
  wasOnTerrace1 = onTerrace1;
  wasLiveTerrace1 = liveTerrace1;
  for (let i = 0; i < mirrorTerraces.length; i++) {
    mirrorTerraces[i].refl.visible = onFlags[i];
    mirrorTerraces[i].dormant.visible = !onFlags[i];
  }
}
setActiveTerrace(1, 5.4);

// Invisible hit planes for raycasting cursor ripples on active terrace (Terraces 1..4)
const hitPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 60), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane1.rotation.x = -Math.PI / 2; hitPlane1.position.set(0.5, TERRACE1_Y + 0.01, -22); scene.add(hitPlane1);
const hitPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(16, 20), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane2.rotation.x = -Math.PI / 2; hitPlane2.position.set(0, TERRACE2_Y + 0.01, -76.4); scene.add(hitPlane2);
const hitPlane3 = new THREE.Mesh(new THREE.PlaneGeometry(14, 46), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane3.rotation.x = -Math.PI / 2; hitPlane3.position.set(0, TERRACE3_Y + 0.01, -141.6); scene.add(hitPlane3);
const hitPlane4 = new THREE.Mesh(new THREE.CircleGeometry(22.0, 48), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane4.rotation.x = -Math.PI / 2; hitPlane4.position.set(0, TERRACE4_Y + 0.01, -206.2); scene.add(hitPlane4);
const hitPlanes = [hitPlane1, hitPlane2, hitPlane3, hitPlane4];

/* ============================================================================
   5B. RESTRAINED ZEN WATER-CLICK CEREMONY (清逸点水 · 宋画微澜 + 晨露轻珠!)
   Subtle Song-painting understatement: delicate ink-ivory concentric ripples,
   fleeting Taiji watermark whisper, tiny spring-mist crown & 14 morning dewdrops!
   ============================================================================ */
const WATER_RING_POOL = 6;
const WATER_RING_DUR = 2.15;
const waterRingGeo = new THREE.PlaneGeometry(4.6, 4.6);
const waterSpireGeo = new THREE.PlaneGeometry(1.15, 0.72);

const waterClickRings = Array.from({ length: WATER_RING_POOL }, () => {
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTaiji: { value: taijiArrayTex },
      uAge: { value: 9.0 },
      uTime: { value: 0.0 },
      uAlphaScale: { value: 1.0 },
      uPoolBounds: { value: new THREE.Vector4(-4.1, 5.3, -50.0, 5.4) },
      uPoolCircle: { value: new THREE.Vector3(0.0, -206.2, 0.0) }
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
      }
    `
  });
  const mesh = new THREE.Mesh(waterRingGeo, ringMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 5;
  mesh.visible = false;
  scene.add(mesh);

  // Delicate low spring-water mist splash crown (tiny 0.45m celadon-ivory splash, fades within 0.6s!)
  const spireMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uAge: { value: 9.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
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
      }
    `
  });
  const spire = new THREE.Mesh(waterSpireGeo, spireMat);
  spire.renderOrder = 6;
  spire.visible = false;
  scene.add(spire);

  return { mesh, mat: ringMat, spire, spireMat, startTime: -99 };
});
let waterRingCursor = 0;

// GPU Restrained Morning Dewdrop Pearls (6 bursts x 14 fine water dewdrops — crisp, subtle & Zen!)
const SPLASH_BURSTS = 6;
const SPLASH_PER_BURST = 14;
const SPLASH_TOTAL = SPLASH_BURSTS * SPLASH_PER_BURST;
const splashGeo = new THREE.BufferGeometry();
const spPos = new Float32Array(SPLASH_TOTAL * 3);
const spVel = new Float32Array(SPLASH_TOTAL * 3);
const spStart = new Float32Array(SPLASH_TOTAL);
const spSeed = new Float32Array(SPLASH_TOTAL);
spStart.fill(-99);
for (let i = 0; i < SPLASH_TOTAL; i++) {
  spSeed[i] = Math.random();
}
splashGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
splashGeo.setAttribute('aVel', new THREE.BufferAttribute(spVel, 3));
splashGeo.setAttribute('aStart', new THREE.BufferAttribute(spStart, 1));
splashGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));

const waterSplashMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: curDpr }
  },
  vertexShader: /* glsl */ `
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
      gl_PointSize = clamp(sz, 2.4, 10.5);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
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
    }
  `
});
const waterSplashPoints = new THREE.Points(splashGeo, waterSplashMat);
waterSplashPoints.frustumCulled = false;
waterSplashPoints.renderOrder = 7;
scene.add(waterSplashPoints);
let splashBurstCursor = 0;
let lastSplashTs = -99.0;
let waterDisposed = false;
const echoTimers = new Set();

function spawnWaterClickFX(wx, wy, wz, targetMirror, nowSec, opts = {}) {
  if (waterDisposed) return;
  // 1. Clean natural mirror-water refraction ripple + tracked delayed harmonic (echo NEVER re-reveals ancient map!)
  triggerRipple(targetMirror, wx, wz, 1.35, nowSec);
  const revealed = Boolean(targetMirror === mirrorTerrace1 && opts.revealAncient && ancientMirror.triggerClickReveal(wx, wz, nowSec));
  const echoId = setTimeout(() => {
    echoTimers.delete(echoId);
    if (!waterDisposed && !state.glPaused && !state.inEpilogue && targetMirror.refl?.visible) {
      triggerRipple(targetMirror, wx, wz, 0.75, state.simTime);
    }
  }, 210);
  echoTimers.add(echoId);

  // 2. Restrained 4.6m Ink-Ivory Concentric Ripple (coalesce nearby rapid clicks so 10x taps never stack milky white!)
  let ring = null;
  let coalesced = false;
  for (let i = 0; i < WATER_RING_POOL; i++) {
    const cand = waterClickRings[i];
    if (cand.mesh.visible && (nowSec - cand.startTime) < 0.38 && Math.hypot(cand.mesh.position.x - wx, cand.mesh.position.z - wz) < 1.25) {
      ring = cand;
      coalesced = true;
      break;
    }
  }
  if (!ring) {
    ring = waterClickRings[waterRingCursor];
    waterRingCursor = (waterRingCursor + 1) % WATER_RING_POOL;
  }
  ring.mesh.position.set(wx, wy + 0.024, wz);
  ring.spire.position.set(wx, wy + 0.36, wz);
  ring.startTime = nowSec;
  ring.mat.uniforms.uAlphaScale.value = revealed ? 0.24 : 1.0;
  if (wy < 1.5) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-4.05, 5.25, -49.8, 5.4);
  } else if (wy < 6.0) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-6.95, 6.95, -85.2, -67.6);
  } else if (wy < 12.0) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-4.12, 4.28, -161.5, -121.6);
  } else {
    ring.mat.uniforms.uPoolCircle.value.set(0.0, -206.2, 21.6);
  }
  ring.mat.uniforms.uAge.value = 0.01;
  ring.spireMat.uniforms.uAge.value = 0.01;
  ring.mesh.visible = true;
  ring.spire.visible = true;

  // 3. 14 Fine Morning Dewdrop Pearls arcing gently ~0.5m above the water (rate-limited when coalesced to prevent 10x spark stacking)
  if (!coalesced || (nowSec - lastSplashTs) >= 0.22) {
    lastSplashTs = nowSec;
    const baseIdx = splashBurstCursor * SPLASH_PER_BURST;
    splashBurstCursor = (splashBurstCursor + 1) % SPLASH_BURSTS;
    for (let i = 0; i < SPLASH_PER_BURST; i++) {
      const idx = baseIdx + i;
      const ang = (i / SPLASH_PER_BURST) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = 0.18 + Math.random() * 0.68;
      const isMist = spSeed[idx] >= 0.76;
      spPos[idx * 3 + 0] = wx + Math.cos(ang) * 0.07;
      spPos[idx * 3 + 1] = wy + 0.03;
      spPos[idx * 3 + 2] = wz + Math.sin(ang) * 0.07;
      spVel[idx * 3 + 0] = Math.cos(ang) * spd;
      spVel[idx * 3 + 1] = isMist ? (0.36 + Math.random() * 0.36) : (0.68 + Math.random() * 0.68);
      spVel[idx * 3 + 2] = Math.sin(ang) * spd;
      spStart[idx] = nowSec + Math.random() * 0.03;
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashGeo.attributes.aVel.needsUpdate = true;
    splashGeo.attributes.aStart.needsUpdate = true;
  }

  // 4. Gentle radial ripple push on nearby floating golden ginkgo leaves
  const isUpperClick = wy > 1.5;
  for (const lf of getFloatingLeaves()) {
    if (lf.isUpper !== isUpperClick) continue;
    const dx = lf.mesh.position.x - wx;
    const dz = lf.mesh.position.z - wz;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05 && dist < 3.8) {
      const imp = (1.0 - dist / 3.8) * 1.85;
      lf.vx += (dx / dist) * imp;
      lf.vz += (dz / dist) * imp;
      lf.angV += (Math.random() - 0.5) * imp * 1.1;
    }
  }

  // 5. Spatial Pentatonic Daoist Water-Drop & Guqin Silk-String Harmonic (水镜抚琴)
  if (opts.playAudio !== false) {
    playWaterDropChime(wx, wz);
  }
}

function updateWaterClickRings(t, camera, curDpr) {
  for (const wr of waterClickRings) {
    if (!wr.mesh.visible) continue;
    const age = (t - wr.startTime) / WATER_RING_DUR;
    if (age >= 1.0) {
      wr.mesh.visible = false;
      wr.spire.visible = false;
    } else {
      wr.mat.uniforms.uAge.value = age;
      wr.mat.uniforms.uTime.value = t;
      wr.spireMat.uniforms.uAge.value = age;
      wr.spireMat.uniforms.uTime.value = t;
      wr.spire.rotation.y = Math.atan2(camera.position.x - wr.spire.position.x, camera.position.z - wr.spire.position.z);
    }
  }
  waterSplashMat.uniforms.uTime.value = t;
  waterSplashMat.uniforms.uPixelRatio.value = curDpr;
}

function dispose() {
  waterDisposed = true;
  for (const tid of echoTimers) clearTimeout(tid);
  echoTimers.clear();
  for (const m of mirrorTerraces) {
    try { m.refl.getRenderTarget?.()?.dispose(); } catch (_) {}
    try { m.refl.dispose?.(); } catch (_) {}
    try { m.refl.geometry?.dispose(); } catch (_) {}
    try { m.refl.material?.dispose(); } catch (_) {}
    try { m.dormant.geometry?.dispose(); } catch (_) {}
    try { m.dormant.material?.dispose(); } catch (_) {}
  }
  try { waterRingGeo.dispose(); } catch (_) {}
  try { waterSpireGeo.dispose(); } catch (_) {}
  try { splashGeo.dispose(); } catch (_) {}
  try { waterSplashMat.dispose(); } catch (_) {}
  for (const wr of waterClickRings) {
    try { wr.mat.dispose(); } catch (_) {}
    try { wr.spireMat.dispose(); } catch (_) {}
  }
  for (const hp of hitPlanes) {
    try { hp.geometry?.dispose(); } catch (_) {}
    try { hp.material?.dispose(); } catch (_) {}
  }
  try { ancientMirror?.dispose(); } catch (_) {}
  try { blankAncientTex?.dispose(); } catch (_) {}
  try { waterNormalTex?.dispose(); } catch (_) {}
}

function setAncientMirrorMode(mode) {
  ancientMirror.setMode(mode);
}

function setVogelTaps(taps) {
  const clamped = THREE.MathUtils.clamp(Number(taps) || 8, 4, 8);
  for (const m of mirrorTerraces) {
    if (m.refl?.material?.uniforms?.uVogelTaps) {
      m.refl.material.uniforms.uVogelTaps.value = clamped;
    }
  }
}

let curReflSize = isMobile ? 512 : 1024;
function setReflectionResolution(size) {
  const sz = Math.max(256, Math.min(1024, Math.round(Number(size) || curReflSize)));
  if (sz === curReflSize) return;
  curReflSize = sz;
  for (const m of mirrorTerraces) {
    const rt = m.refl?.getRenderTarget?.();
    if (rt && typeof rt.setSize === 'function') rt.setSize(sz, sz);
  }
}

  return {
    waterNormalTex,
    MAX_RIPPLES,
    mirrorTerrace1, mirrorTerrace2, mirrorTerrace3, mirrorTerrace4,
    mirrorTerraces,
    hitPlanes,
    getActiveTerraceIdx, getActiveMirrorByIdx, setActiveTerrace,
    setVogelTaps,
    setReflectionResolution,
    setAncientMirrorMode,
    ancientMirror,
    triggerRipple,
    WATER_RING_DUR, waterClickRings, waterSplashMat,
    spawnWaterClickFX,
    updateWaterClickRings,
    dispose
  };
}
