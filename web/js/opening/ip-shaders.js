import * as THREE from 'three';

/**
 * High-Craft Procedural GLSL Shaders for the 3 Sculpted Wudang 3D IP Models:
 *   1. Feishu Velvet Plush Fur Shader (soft wrap diffuse + peach-fuzz Fresnel rim + living wing/tail motion)
 *   2. Song-Dynasty Ink-Wash Cloud-Mist Sculpture Shader (3D volumetric Fresnel mist + '墨分五色' + animated Qi ribbons)
 *   3. Ming Imperial Xuan-Bronze & 1612m Dawn-Cloud Monument Shader (beveled scute gold rim + organic condensation reveal)
 *
 * Every fragment shader terminates with #include <tonemapping_fragment> and #include <colorspace_fragment>
 * for consistent linear-to-sRGB ACES rendering across both desktop EffectComposer and mobile direct render.
 */

const GLSL_NOISE_CHUNK = /* glsl */ `
  float ipHash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float ipNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(ipHash3(i + vec3(0,0,0)), ipHash3(i + vec3(1,0,0)), f.x),
          mix(ipHash3(i + vec3(0,1,0)), ipHash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(ipHash3(i + vec3(0,0,1)), ipHash3(i + vec3(1,0,1)), f.x),
          mix(ipHash3(i + vec3(0,1,1)), ipHash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float ipFbm3(vec3 p) {
    float v = 0.0, a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * ipNoise3(p);
      p = p * 2.04 + vec3(1.7, 3.1, 2.3);
      a *= 0.48;
    }
    return v;
  }
  float ipFbm3Fast(vec3 p) {
    float v = 0.65 * ipNoise3(p);
    v += 0.31 * ipNoise3(p * 2.04 + vec3(1.7, 3.1, 2.3));
    return v;
  }
`;

/* ============================================================================
   1. FEISHU VELVET PLUSH FUR SHADER (武当红白鼯鼠 · 绒毛柔光 + 活翼摆尾)
   ============================================================================ */
export function createFeishuVelvetMaterial({ partKind = 0, phaseOffset = 0, fogColor }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phaseOffset },
      uPartKind: { value: partKind }, // 0=body, 1=wing, 2=tail
      uBank: { value: 0.0 },
      uPerch: { value: 0.0 },
      uLift: { value: 0.0 },
      uSpeed: { value: 0.0 },
      uInspectMix: { value: 0 },
      uOpacity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) },
      uFogDensity: { value: 0.0042 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uPhase;
      uniform float uPartKind;
      uniform float uBank;
      uniform float uPerch;
      uniform float uLift;
      uniform float uSpeed;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        vec3 n = normal;

        if (uPartKind > 1.5) {
          // Lively buoyant S-plume rudder tail: wind ripple + responsive counter-bank steering + flare lift
          float u = uv.x;
          float u2 = u * u;
          float waveX = sin(uTime * 3.1 + uPhase - u * 4.2) * 0.155 * u2 - uBank * 0.36 * u2;
          float waveY = cos(uTime * 2.5 + uPhase - u * 3.6) * 0.085 * u2 + uLift * 0.17 * u2 - uSpeed * 0.075 * u2;
          p.x += waveX;
          p.y += waveY;
        } else {
          // Unified spatial wing+limb aero flex field shared identically by Body_Plush (part 0)
          // and Wing_Patagium (part 1) so arms/paws/legs and gliding membrane move in 100% lockstep (zero tearing/clipping!)
          float sideSign = p.x >= 0.0 ? 1.0 : -1.0;
          float armSpan = smoothstep(0.18, 0.62, abs(p.x)) * (1.0 - smoothstep(0.45, 0.56, p.z));
          float thermalPump = sin(uTime * 2.5 + uPhase) * 0.032 + sin(uTime * 5.2 + uPhase) * 0.008;
          float glideArch = (0.036 + thermalPump + uLift * 0.062 - uSpeed * 0.024) * armSpan;
          float bankWarp = uBank * 0.088 * armSpan * sideSign;
          p.y += glideArch + bankWarp;
          p.z -= clamp(uSpeed, -0.4, 0.6) * 0.042 * armSpan;

          if (uPartKind > 0.5) {
            // Soft parachute billow strictly inside the membrane between forearm (uv.y=0) and hind leg (uv.y=1)
            float midChord = sin(clamp(uv.y, 0.0, 1.0) * 3.14159);
            float midSpan = sin(clamp(uv.x, 0.0, 1.0) * 3.14159);
            float billow = (0.034 + max(0.0, uLift) * 0.042 + sin(uTime * 4.4 + uPhase - uv.y * 3.2) * 0.012) * midSpan * midChord;
            float trailRip = sin(uTime * 7.5 + uPhase - uv.y * 5.0 + uv.x * 2.5) * 0.009 * uv.x * midChord;
            p.y += billow + trailRip;
          } else {
            // Living chest breath + adorable asynchronous ear twitch & dive sweep (zero distortion on eyes/nose!)
            float chest = smoothstep(-0.32, 0.24, p.z) * (1.0 - smoothstep(0.24, 0.46, p.z)) * (1.0 - armSpan);
            p.y += sin(uTime * 2.6 + uPhase) * 0.012 * chest;
            float earMask = smoothstep(0.31, 0.39, p.y) * smoothstep(0.11, 0.16, abs(p.x))
                          * smoothstep(0.28, 0.35, p.z) * (1.0 - smoothstep(0.47, 0.53, p.z));
            float twitchPulse = pow(max(0.0, sin(uTime * 1.15 + uPhase * 2.1)), 12.0) * sin(uTime * 22.0 + uPhase);
            p.x += sideSign * twitchPulse * 0.018 * earMask;
            p.z -= (0.012 + max(0.0, uSpeed) * 0.028) * earMask;
          }
        }

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInspectMix;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Harmonize baked fur into restrained Song-ink Wudang palette:
        // refined cinnabar-russet / warm chestnut ochre (朱砂赭石) + soft Xuan-paper cream belly (云宣素白)
        vec3 pCol = sqrt(max(vColor, vec3(0.0)));
        float pLum = dot(pCol, vec3(0.299, 0.587, 0.114));
        float russetMask = smoothstep(0.18, 0.48, pCol.r - pCol.b) * (1.0 - smoothstep(0.45, 0.72, pCol.b));
        float creamMask = smoothstep(0.68, 0.88, pCol.b);
        vec3 pHarm = mix(pCol, vec3(pLum), 0.26 * russetMask + 0.06);
        pHarm = mix(pHarm, pHarm * vec3(0.84, 0.80, 0.72), russetMask);
        pHarm = mix(pHarm, vec3(0.90, 0.86, 0.79), creamMask * 0.32);
        vec3 furAlbedo = pHarm * pHarm;

        // Soft plush subsurface-style wrap diffuse (never harsh plastic!)
        float ndl = dot(N, L);
        float wrapDiff = clamp((ndl + 0.42) / 1.42, 0.0, 1.0);
        float hemi = 0.52 + 0.48 * N.y;

        // Warm sunlit key + cool Song-canyon mountain sky fill + bounce from mist below
        vec3 keyLight = vec3(1.06, 0.99, 0.89) * wrapDiff * 0.78;
        vec3 skyFill  = mix(vec3(0.42, 0.50, 0.58), vec3(0.70, 0.80, 0.89), hemi) * 0.54;
        vec3 col = furAlbedo * (keyLight + skyFill);

        // Tactile peach-fuzz velvet rim sheen along rounded cheeks, ears & plush tail
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fuzzRim = pow(1.0 - ndv, 2.45);
        float sunBack = 0.52 + 0.48 * clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0);
        vec3 velvetTint = mix(furAlbedo * 1.25 + vec3(0.14, 0.11, 0.08), vec3(0.95, 0.90, 0.80), 0.56);
        col += velvetTint * fuzzRim * sunBack * 0.38;

        // Natural canyon-mist emergence: veiled softly inside distant chasm clouds, crystal-clear up close & on Hero Inspect
        float dist = length(cameraPosition - vWorldPos);
        float farVeil = smoothstep(32.0, 64.0, dist) * (1.0 - uInspectMix * 0.55);
        float fd = uFogDensity * dist * mix(0.88, 0.24, uInspectMix);
        float fogF = clamp(max(1.0 - exp(-(fd * fd)), farVeil * 0.88), 0.0, mix(0.92, 0.42, uInspectMix));
        col = mix(col, uFogColor, fogF);

        float alpha = clamp(uOpacity * (1.0 - farVeil * 0.65), 0.0, 1.0);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/* ============================================================================
   2. SONG-INK CLOUD-MIST 3D SCULPTURE SHADER (武当云雾宗师虚影 · 墨分五色)
   ============================================================================ */
export function createSongInkCloudMaterial({ isSash = false, isCliff = false, fogColor }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !isSash,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSashPhase: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 },
      uIsSash: { value: isSash ? 1.0 : 0.0 },
      uIsCliff: { value: isCliff ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.65, 0.58, 0.48).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) }
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uSashPhase;
      uniform float uPulse;
      uniform float uIsSash;
      uniform float uIsCliff;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;

        if (uIsSash > 0.5) {
          // Monotonic-phase silken mountain breeze along waist sashes (never snaps backward on pulse decay!)
          float flex = uv1.y;
          float w = uSashPhase - uv.x * 4.6;
          p.y += sin(w) * (0.095 + uPulse * 0.035) * flex;
          p.z += cos(w * 0.78 + 0.7) * (0.075 + uPulse * 0.025) * flex;
        } else if (uIsCliff < 0.5) {
          // Subtle living Daoist breath + gentle sleeve breeze sway
          float h = clamp(p.y / 3.7, 0.0, 1.0);
          float sleeveFlex = smoothstep(0.35, 1.15, abs(p.x)) * smoothstep(0.45, 0.85, h);
          p.x += sin(uTime * 1.25 + p.y * 1.4) * (0.018 * h + 0.055 * sleeveFlex);
          p.z += cos(uTime * 0.95 + p.x * 1.6) * (0.014 * h + 0.042 * sleeveFlex);
          p.y += sin(uTime * 0.85) * 0.018 * smoothstep(0.2, 0.9, h);
        }

        vLocalPos = p;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      uniform float uIsSash;
      uniform float uIsCliff;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_CHUNK}

      void main() {
        if (uOpacity < 0.01) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ao = clamp(vUv1.x, 0.12, 1.0);
        float hMask = clamp(vUv1.y, 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.05);
        float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

        // Living 3D world-space swirling mountain cloud field ("云深半隐 · 墨云化形", single fast 2-octave FBM)
        vec3 mistCoord = vWorldPos * 0.30 + vec3(-uTime * 0.14, uTime * 0.04, uTime * 0.06);
        float cloud3D = ipFbm3Fast(mistCoord);
        float fineCloud = 0.5 + 0.5 * sin(vWorldPos.x * 1.35 + uTime * 0.42 + cloud3D * 3.8)
                                    * cos(vWorldPos.y * 1.10 - uTime * 0.30);

        // Song pine-soot Xuan-indigo ink shading ("墨分五色": true linear-space dark values so ACES+sRGB stays rich!)
        vec3 deepInk   = vec3(0.012, 0.022, 0.038);
        vec3 midInk    = vec3(0.048, 0.078, 0.118);
        vec3 jadeMist  = vec3(0.22, 0.32, 0.40);
        vec3 rimSilver = mix(vec3(0.48, 0.58, 0.66), vec3(0.76, 0.56, 0.24), 0.36 + uPulse * 0.44);

        // Preserve strong sculptural contrast (deep dark pine bark & cliff crevices vs celadon-ink Daoist robe!)
        float lum = dot(vColor, vec3(0.299, 0.587, 0.114));
        vec3 inkTone = mix(deepInk, midInk, smoothstep(0.04, 0.52, lum * 0.85 + ndl * 0.42) * ao);
        inkTone = mix(inkTone, vColor * 0.48, 0.42);
        // Backlit Song cloud-mist Fresnel silhouette halo (true 3D "云雾宗师虚影", never washed-out clay!)
        vec3 col = mix(inkTone, jadeMist, fresnel * 0.44 + smoothstep(0.35, 0.90, ndl) * 0.18 * ao);
        col += rimSilver * pow(fresnel, 1.85) * (0.28 + uPulse * 0.36);

        // Rolling foreground mist bands gently veiling lower cliff spire & robe hem
        float baseDissolve = uIsCliff > 0.5
          ? smoothstep(0.02, 0.44, hMask + (cloud3D - 0.5) * 0.34)
          : (uIsSash > 0.5 ? (1.0 - smoothstep(0.74, 1.0, vUv.x) * 0.55) : smoothstep(0.0, 0.16, hMask + (cloud3D - 0.48) * 0.20));
        float passVeil = smoothstep(0.52, 0.88, cloud3D * 0.68 + fineCloud * 0.32) * (0.34 - uPulse * 0.16);

        vec3 mistCol = mix(uFogColor * 0.72, vec3(0.58, 0.66, 0.72), 0.42);
        col = mix(col, mistCol, clamp((1.0 - baseDissolve) * 0.76 + passVeil * 0.42, 0.0, 0.82));

        // Ethereal translucent-yet-sculptural cloud apparition alpha
        float coreA = mix(0.92, 0.66, fresnel * 0.42);
        float alpha = coreA * baseDissolve * (1.0 - passVeil * 0.24) * uOpacity;
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/* ============================================================================
   2B. 3D CALLIGRAPHIC TAIJI QI RIBBON SHADER (太极云手气韵流光)
   ============================================================================ */
export function createTaijiQiRibbonMaterial({ fogColor }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uQiPhase: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xc2d5e4) }
    },
    vertexShader: /* glsl */ `
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uQiPhase;
      uniform float uPulse;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        // Graceful Taiji breathing expansion tapered cleanly at ribbon tips (zero floating tip speckles!)
        float tipMask = smoothstep(0.0, 0.18, uv1.x);
        float wave = sin(uQiPhase - uv.x * 5.2 + uv1.y * 5.0);
        p += normal * (wave * 0.045 * tipMask * (1.0 + uPulse * 0.5));
        p.y += cos(uQiPhase * 0.72 + uv.x * 4.2) * 0.038 * tipMask;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uQiPhase;
      uniform float uPulse;
      uniform float uOpacity;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        if (uOpacity < 0.01) discard;
        vec3 N = normalize(vWorldNormal + vec3(0.0, 0.0002, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = 0.55 + 0.45 * pow(1.0 - abs(dot(N, V)), 1.4);

        // Serene monotonic Taiji Qi flow traveling smoothly along the 3D cloud-hand arc
        float stream1 = 0.5 + 0.5 * sin(vUv.x * 10.5 - uQiPhase * 1.25 + vUv1.y * 5.0);
        float stream2 = 0.5 + 0.5 * sin(vUv.x * 18.0 - uQiPhase * 1.85 - vUv1.y * 3.0);
        float flow = smoothstep(0.14, 0.90, stream1 * 0.72 + stream2 * 0.28);

        vec3 mistSilk = vec3(0.54, 0.64, 0.72);
        vec3 warmGold = vec3(0.84, 0.58, 0.24);
        vec3 col = mix(mistSilk, warmGold, clamp(flow * 0.75 + uPulse * 0.45, 0.0, 1.0));
        col *= (0.86 + 0.26 * rim + uPulse * 0.24);

        float alpha = smoothstep(0.04, 0.22, vUv1.x) * vUv1.x * (0.34 + 0.56 * flow + uPulse * 0.28) * uOpacity;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/* ============================================================================
   3. ETHEREAL DAWN-CLOUD APPARITION XUANWU SHADER (玄武龟蛇 · 云深半隐 · 虚幻显象)
      Semi-translucent celestial cloud-spirit: body core dissolves softly into
      1612m sunrise sky-haze while backlit golden Fresnel rims & glimpsed
      hexagonal scutes/serpent coils emerge organically through drifting mist.
   ============================================================================ */
export function createXuanwuMonumentMaterial({ partKind = 0, fogColor, depthPrePass = false }) {
  // partKind: 0=carapace, 1=tortoise body/head, 2=coiling serpent, 3=Ruyi cloud throne
  // Two-pass clean depth sorting in the transparent queue:
  // depthPrePass stays transparent:true at renderOrder=3 so all background mountains/clouds
  // (renderOrder <= 2) render first without cutout, while eliminating internal Xuanwu back-face bleed!
  const isSculpture = partKind < 2.5;
  return new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: !depthPrePass,
    depthWrite: depthPrePass,
    depthFunc: (!depthPrePass && isSculpture) ? THREE.LessEqualDepth : THREE.LessDepth,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStrength: { value: 0 },
      uInspectMix: { value: 0 },
      uPartKind: { value: partKind },
      uDepthOnly: { value: depthPrePass ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.20, 0.52, -0.83).normalize() },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xd7c7b7) }
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uPartKind;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;

        if (uPartKind > 2.5) {
          p.y += sin(uTime * 0.55 + p.x * 0.45) * 0.09;
          p.x += cos(uTime * 0.38 + p.z * 0.50) * 0.07;
        } else if (uPartKind > 1.5) {
          // Gentle ethereal drifting undulation along the upper serpent coils & head
          float upperFlex = smoothstep(1.65, 3.65, p.y);
          p.x += sin(uTime * 0.92 - p.y * 0.85) * 0.14 * upperFlex;
          p.y += cos(uTime * 0.72 + p.x * 0.65) * 0.075 * upperFlex;
          p.z += sin(uTime * 0.80 + 1.1) * 0.09 * upperFlex;
        } else {
          // Deep slow celestial breath
          p.y += sin(uTime * 0.60) * 0.048 * smoothstep(-0.2, 1.8, p.y);
        }

        vLocalPos = p;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uStrength;
      uniform float uInspectMix;
      uniform float uPartKind;
      uniform float uDepthOnly;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_CHUNK}

      void main() {
        if (uStrength < 0.008 || uReveal < 0.008) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L_back = normalize(uSunDir);
        vec3 L_top = normalize(vec3(-0.18, 0.86, 0.42));

        float ao = clamp(vUv1.x, 0.12, 1.0);
        float ridge = clamp(vUv1.y, 0.0, 1.0);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        // Tightened ethereal Fresnel rim: deep sculptural Xuan-indigo interior + crisp backlit golden bevel silhouette!
        float fresnel = pow(1.0 - ndv, 2.35);
        float rimSharp = pow(1.0 - ndv, 3.6);

        // Single fast 2-octave 3D cloud field reused across mist wisps & condensation rise (83% lower fragment cost)
        float cloudWisp = ipFbm3Fast(vLocalPos * 0.38 + vec3(-uTime * 0.12, uTime * 0.035, uTime * 0.045));
        float lowMist = cloudWisp * 0.72 + (0.5 + 0.5 * sin(vLocalPos.x * 0.45 - uTime * 0.24 + vLocalPos.z * 0.35)) * 0.28;

        // Smooth, responsive cloud-gathering condensation out of 1612m dawn mist (ZERO noisy gold-shard speckles!)
        float hNorm = clamp((vLocalPos.y + 0.65) / 4.85, 0.0, 1.0);
        float riseField = hNorm * 0.64 + lowMist * 0.20;
        float riseFront = uReveal * 1.36;
        float revealKeep = smoothstep(riseField - 0.34, riseField + 0.18, riseFront) * smoothstep(0.0, 0.16, uReveal);
        if (revealKeep < 0.01) discard;

        // Softly dissolve lower tortoise paws & cloud-throne underside into 1612m dawn mist above Golden Hall eaves
        // while keeping the sculpted carapace dome, dragon-tortoise head & coiling serpent crystal-clear!
        float subLo = mix(-0.25, -0.78, uInspectMix);
        float subHi = mix(0.75, 0.25, uInspectMix);
        float cloudSubLo = mix(-0.45, -1.00, uInspectMix);
        float cloudSubHi = mix(0.45, 0.22, uInspectMix);
        float submergeY = uPartKind > 2.5
          ? smoothstep(cloudSubLo, cloudSubHi, vLocalPos.y + (cloudWisp - 0.5) * 0.56)
          : smoothstep(subLo, subHi, vLocalPos.y + (cloudWisp - 0.48) * mix(0.42, 0.22, uInspectMix));
        if (uDepthOnly > 0.5) {
          if (submergeY * revealKeep * uStrength < 0.06) discard;
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }

        // Emphasize BOTH facing heads (Tortoise head near x=-3.3, y=2.2 & Serpent crest near x=-1.0, y=3.2)
        float headBeacon = smoothstep(1.45, 2.55, vLocalPos.y) * (1.0 - smoothstep(1.8, 3.8, vLocalPos.x));
        float cloudCutBase = mix(0.62, 0.84, uInspectMix);
        float cloudCut = cloudCutBase + (1.0 - cloudCutBase) * smoothstep(0.18, 0.78, cloudWisp + headBeacon * 0.28 + ridge * 0.22);

        // Sculptural Xuan-Indigo Ink-Bronze & 1612m Dawn-Gold Monument Palette
        vec3 skyMist   = mix(uFogColor * 0.84, vec3(0.64, 0.54, 0.46), 0.32);
        vec3 deepCloud = vec3(0.015, 0.028, 0.056);   // Deep Xuan-indigo ink-bronze shadow core
        vec3 mistyJade = vec3(0.068, 0.115, 0.168);   // Refined Song celadon-bronze midtone
        vec3 dawnGold  = vec3(0.98, 0.70, 0.26);      // Crisp sunrise Ming-gold bevels & scute ridges
        vec3 palePeach = vec3(0.98, 0.80, 0.52);      // Luminous dawn rim halo

        float topDiff = clamp(dot(N, L_top) * 0.5 + 0.5, 0.0, 1.0);
        float keyDiff = clamp(dot(N, normalize(vec3(-0.35, 0.72, 0.60))) * 0.5 + 0.5, 0.0, 1.0);
        float backGlow = pow(clamp(dot(N, L_back) * 0.5 + 0.5, 0.0, 1.0), 1.5);
        float maxAlpha = mix(0.88, 0.96, uInspectMix);

        vec3 col;
        float alpha;
        if (uPartKind > 2.5) {
          // Carved Ming Ruyi Cloud Throne: soft sculptural dawn billows cradling the tortoise's paws
          col = mix(mix(deepCloud * 2.0, skyMist, 0.52), palePeach, smoothstep(0.24, 0.88, topDiff * 0.58 + fresnel * 0.42));
          col += dawnGold * (rimSharp * 0.26 + ridge * 0.08);
          alpha = submergeY * (0.28 + 0.34 * cloudWisp) * (0.68 + 0.32 * fresnel);
        } else {
          // Sculpted Xuanwu Spirit: deep Xuan-indigo core contrast + clear hexagonal scutes/serpent scales + gilded Fresnel bevels
          vec3 spiritCore = mix(deepCloud, mistyJade, smoothstep(0.16, 0.88, topDiff * 0.42 + keyDiff * 0.34 + ao * 0.30));
          spiritCore = mix(spiritCore, vColor * (0.72 + 0.40 * keyDiff), (0.52 + 0.16 * uInspectMix) * (0.30 + 0.70 * ao));
          // Deepen carved scute sutures & coil undersides for bold sculptural separation against the bright dawn sky
          spiritCore *= mix(0.50, 1.08, ao);
          // Restrained dawn-sky infusion (0.14 on vista, 0.05 on inspect) so Xuanwu reads with monumental contrast!
          float hazeMix = mix(0.14, 0.05, uInspectMix) * (1.0 - 0.55 * headBeacon) * (1.0 - 0.42 * ridge);
          col = mix(spiritCore, skyMist, hazeMix);

          // Restrained sunrise gold kissing ONLY raised hexagonal scute bevels, dorsal serpent spines & grazing silhouette edges
          float crispRidge = pow(ridge, 1.8);
          float goldMask = clamp(fresnel * (0.28 + 0.62 * crispRidge) + rimSharp * 0.54 + backGlow * crispRidge * 0.34 + crispRidge * 0.24, 0.0, 1.0);
          col = mix(col, dawnGold, goldMask * (0.60 + 0.14 * uInspectMix));
          col += palePeach * rimSharp * (0.26 + 0.20 * crispRidge);

          // Crisp sculptural cloud-monument alpha (0.68..0.88 on vista, 0.86..0.96 on close inspection)
          float interiorA = mix(0.68, 0.86, uInspectMix) * cloudCut;
          float edgeA = (fresnel * 0.28 + crispRidge * 0.22 + headBeacon * 0.18) * (0.78 + 0.22 * cloudCut);
          alpha = clamp(interiorA + edgeA, 0.0, maxAlpha) * submergeY;
        }

        // Gentle warm mist luminescence while condensing (strictly smooth & shard-free!)
        float condenseGlow = sin(clamp(uReveal, 0.0, 1.0) * 3.14159) * (1.0 - smoothstep(0.78, 1.0, uReveal));
        col += dawnGold * condenseGlow * fresnel * 0.26;

        alpha *= revealKeep * uStrength;
        if (alpha < (uPartKind > 2.5 ? 0.012 : 0.04)) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, maxAlpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/* ============================================================================
   3B. FOREGROUND DRIFTING DAWN-CLOUD VEIL PLANES (前景穿行晨岚云幕 · 遮掩龟蛇半身)
   Layered between Golden Hall roof & Xuanwu so the divine apparition truly
   hides inside living rolling 1612m mountain clouds!
   ============================================================================ */
export function createXuanwuMistVeilMaterial({ fogColor, seed = 0.0 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSeed: { value: seed },
      uFogColor: { value: fogColor ? fogColor.clone() : new THREE.Color(0xd7c7b7) }
    },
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
      uniform float uSeed;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      ${GLSL_NOISE_CHUNK}

      void main() {
        if (uOpacity < 0.006) discard;
        // Soft elliptical cloud-bank vignette (zero rectangular card edges!)
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c * vec2(1.0, 1.25), c * vec2(1.0, 1.25));
        float env = 1.0 - smoothstep(0.14, 1.0, r2);
        if (env < 0.008) discard;

        // Billowing horizontal mountain wind flow across the Golden Summit (single fast 2-octave FBM + swirl)
        vec2 swirlUv = vUv + vec2(sin(vUv.y * 5.0 + uTime * 0.22 + uSeed) * 0.032, cos(vUv.x * 4.0 - uTime * 0.16) * 0.022);
        vec3 p1 = vec3(swirlUv.x * 4.4 - uTime * (0.048 + uSeed * 0.008) + uSeed * 3.7, swirlUv.y * 2.8 + uSeed, uTime * 0.015);
        float cloud = ipFbm3Fast(p1);
        float puff = smoothstep(0.30, 0.84, cloud) * env;

        // Warm 1612m sunrise backlit cloud tones (soft peach-gold crest, cool lavender-mist belly)
        vec3 bellyCol = mix(uFogColor * 0.78, vec3(0.46, 0.44, 0.48), 0.35);
        vec3 crestCol = vec3(0.86, 0.74, 0.60);
        vec3 col = mix(bellyCol, crestCol, smoothstep(0.20, 0.85, vUv.y * 0.65 + cloud * 0.45));

        float a = puff * uOpacity;
        if (a < 0.008) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.48));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
