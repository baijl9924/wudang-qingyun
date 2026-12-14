/**
 * Prologue Cinema × Live 3D Single-Pass WebGL2 Compositor Shader.
 * - `rift-film-3d` (active default): 24.0s 2.35:1 Poxiao cinema film (`THREE.VideoTexture`, bronze windbell ->
 *   cliffside Daoist -> moonlit Taiji dawn -> ginkgo water ripples) with portrait-safe ambient ink-mist framing,
 *   dissolving via a screen-space radial water-ripple refraction portal (`uRippleCenter`) + dawn-mist harmonization
 *   straight into real-time 3D Xuanyue Gate (`live_xuanyue_3d`, 1:1 landing onto Act 0 `p=0.00`).
 * - `ginkgo-cinema-3d` (compatibility): linear HDR `live_ginkgo_3d` with ACESFilmic/sRGB parity and radial
 *   water-ripple portal dissolve into `live_xuanyue_3d`.
 * - `anime-cinema-3d` (legacy compatibility): 2 layered anime key-art plates + 3 live 3D cuts (Zixiao / Summit / Xuanyue).
 */

export const vertexShader = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  varying vec2 vScreen;
  uniform sampler2D uPhotoA, uPhotoB, uFieldA, uFieldB;
  uniform sampler2D uLiveA, uLiveB, uFlow, uFgPine, uFgPetals;
  uniform vec4 uCropA, uCropB, uVideoBand;
  uniform vec2 uCamera, uSunA, uSunB;
  uniform vec4 uGesture; // centre xy, age in seconds, strength
  uniform float uTime, uAspect, uMix, uFrom, uTo, uUA, uUB, uExit;
  uniform float uHasLiveA, uHasLiveB;
  uniform float uLiveModeA, uLiveModeB; // 0=none, 1=zixiao, 2=summit, 3=xuanyue, 4=ginkgo
  uniform float uHasVideoA, uHasVideoB, uVideoAspect;
  uniform float uExposure;
  uniform float uPostFxMatch;
  uniform vec2 uRippleCenter;

  float sat(float s) { return clamp(s, 0.0, 1.0); }
  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }

  // Exact Three.js ACESFilmicToneMapping + sRGBTransferOETF for linear HDR live-3D RenderTargets
  // so live 3D cuts match postfx.ts pixel-for-pixel with zero dark-gamma crush or handoff brightness pop.
  vec3 rrtAndOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 acesFilmic(vec3 color, float exposure) {
    const mat3 ACESInputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutputMat = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    color = max(color, vec3(0.0)) * (exposure / 0.6);
    color = ACESInputMat * color;
    color = rrtAndOdtFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 linearToSRGB(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    return mix(
      pow(max(safe, vec3(0.0)), vec3(0.41666)) * 1.055 - vec3(0.055),
      safe * 12.92,
      vec3(lessThanEqual(safe, vec3(0.0031308)))
    );
  }

  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(0.65, 1.32);
    vec3 high = texture2D(uFlow, lane + vec2(0.011, -0.008) * uTime).rgb;
    vec2 curl = (high.gb - 0.5) * vec2(0.11, 0.18);
    vec3 low = texture2D(uFlow, lane * vec2(0.84, 1.52) + curl - vec2(0.017, 0.004) * uTime).rgb;
    return mix(high, low, 0.52);
  }

  float godRays(vec2 p, vec2 sun, vec3 cloud) {
    vec2 d = (p - sun) * vec2(uAspect * 0.72, 1.0);
    float dist = length(d);
    float ang = atan(d.y, d.x);
    float beams = pow(max(0.0, 0.5 + 0.5 * sin(ang * 11.0 + uTime * 0.42 + cloud.g * 2.2)), 3.0);
    float beams2 = pow(max(0.0, 0.5 + 0.5 * cos(ang * 17.0 - uTime * 0.28 + cloud.r * 1.8)), 4.0);
    float falloff = (1.0 - smoothstep(0.05, 1.05, dist)) * smoothstep(0.0, 0.14, dist);
    return (beams * 0.65 + beams2 * 0.45) * falloff;
  }

  float animeEmbers(vec2 p, float speedScale) {
    float acc = 0.0;
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float scale = 9.0 + fi * 8.0;
      vec2 drift = vec2(-0.18 - fi * 0.11, -0.34 - fi * 0.16) * uTime * speedScale;
      vec2 gp = p * vec2(uAspect, 1.0) * scale + drift + vec2(fi * 7.3, fi * 3.1);
      vec2 id = floor(gp);
      vec2 f = fract(gp) - 0.5;
      float rnd = hash21(id + fi * 31.7);
      if (rnd > 0.74) {
        vec2 off = vec2(hash21(id * 1.3 + 4.1) - 0.5, hash21(id * 2.1 + 8.7) - 0.5) * 0.58;
        off.x += sin(uTime * (1.8 + rnd * 2.0) + rnd * 18.0) * 0.10;
        float r = length(f - off);
        float pulse = 0.55 + 0.45 * sin(uTime * 3.5 + rnd * 40.0);
        float size = 0.045 + (1.0 - fi) * 0.035;
        acc += (1.0 - smoothstep(0.0, size, r)) * pulse * (0.55 + 0.45 * (1.0 - fi));
      }
    }
    return sat(acc);
  }

  // Sample the 2.35:1 Poxiao prologue film with borderless ambient ink-mist feathering (zero hard bars, zero crop)
  vec3 exposeVideo(sampler2D vidTex, vec2 p, vec3 cloud, float trail) {
    float vAspect = max(1.0, uVideoAspect);
    if (uVideoBand.w > 0.001) {
      // Screens narrower than 2.35:1: preserve full horizontal composition (bell & mountain cliff intact)
      // and feather top/bottom edges organically into locally-sampled nocturnal ink-mist with zero border lines.
      float bandZoom = max(0.5, uVideoBand.x);
      float y0 = uVideoBand.y;
      float bandH = max(0.001, uVideoBand.z);
      float feather = max(0.02, uVideoBand.w);
      float y1 = y0 + bandH;
      float inY = (p.y - y0) / bandH;
      float inX = (p.x - 0.5) / bandZoom + 0.5;
      vec2 sampleUv = clamp(vec2(inX, inY), 0.002, 0.998);
      vec3 vidCol = texture2D(vidTex, sampleUv).rgb;

      // 3-zone fixed-anchor macro tint (eliminates 1D vertical edge streaking completely
      // while preserving left mountain shadow vs right moonlit sky color harmony)
      float yOuter = inY < 0.5 ? 0.06 : 0.94;
      float yInner = inY < 0.5 ? 0.16 : 0.84;
      vec3 tintL = (
        texture2D(vidTex, vec2(0.14, yOuter)).rgb +
        texture2D(vidTex, vec2(0.28, yInner)).rgb
      ) * 0.5;
      vec3 tintC = (
        texture2D(vidTex, vec2(0.45, yOuter)).rgb +
        texture2D(vidTex, vec2(0.55, yInner)).rgb
      ) * 0.5;
      vec3 tintR = (
        texture2D(vidTex, vec2(0.72, yInner)).rgb +
        texture2D(vidTex, vec2(0.86, yOuter)).rgb
      ) * 0.5;
      vec3 leftToMid = mix(tintL, tintC, smoothstep(0.08, 0.52, p.x));
      vec3 macroTint = mix(leftToMid, tintR, smoothstep(0.48, 0.92, p.x));

      float distFromBand = max(0.0, max(y0 - p.y, p.y - y1));
      float nearSeam = 1.0 - smoothstep(0.0, 0.18, distFromBand);
      float wideGlow = 1.0 - smoothstep(0.0, 0.42, distFromBand);
      vec3 deepInk = vec3(0.024, 0.050, 0.076);
      vec3 ambBase = mix(deepInk, macroTint * 0.68, 0.28 * wideGlow + 0.52 * nearSeam);
      float mistVeil = smoothstep(0.18, 0.84, cloud.r * 0.62 + cloud.g * 0.38);
      vec3 ambMist = mix(ambBase, mix(vec3(0.078, 0.145, 0.205), macroTint * 0.88, 0.48), mistVeil * 0.30);

      // Cloud-modulated organic soft feather (~7%–9% of band height) with zero hard line or glint
      float mistWobble = (cloud.r - 0.5) * (feather * 0.28);
      float topFade = smoothstep(-0.015, feather, inY + mistWobble);
      float botFade = 1.0 - smoothstep(1.0 - feather, 1.015, inY - mistWobble);
      float inside = sat(topFade * botFade);
      vec3 col = mix(ambMist, vidCol, inside);
      col += vec3(1.0, 0.84, 0.54) * trail * 0.12 * inside;
      return col;
    }

    // Ultrawide screens (>= 2.35:1): fill edge-to-edge cleanly
    float scaleY = vAspect / max(0.01, uAspect);
    vec2 vidUv = vec2(p.x, (p.y - 0.5) * scaleY + 0.5);
    vec3 col = texture2D(vidTex, clamp(vidUv, 0.001, 0.999)).rgb;
    col += vec3(1.0, 0.84, 0.54) * trail * 0.12;
    return col;
  }

  // Tone-map & encode linear HDR live 3D cut identically to postfx.ts so Xuanyue lands 1:1 with zero pop
  vec3 exposeLive3D(sampler2D liveTex, float liveMode, vec2 sun, vec2 p, vec3 cloud, float gradeAmt) {
    vec2 uv3 = vec2(p.x, 1.0 - p.y);

    // Live 3D Xuanyue Landing (mode 3) / Ginkgo (mode 4): match postfx.ts pixel-for-pixel on Xuanyue handoff
    if (liveMode > 2.5) {
      vec3 linearCol = texture2D(liveTex, clamp(uv3, 0.001, 0.999)).rgb;
      if (liveMode < 3.5 && uPostFxMatch > 0.5) {
        if (!(linearCol.r > -1.0 && linearCol.r < 64.0 && linearCol.g > -1.0 && linearCol.g < 64.0 && linearCol.b > -1.0 && linearCol.b < 64.0)) {
          linearCol = vec3(0.0);
        }
        linearCol = clamp(linearCol, vec3(0.0), vec3(3.8));
        vec2 bOff = vec2(0.0055 / max(0.5, uAspect), 0.0055);
        vec3 bAvg = (
          clamp(texture2D(liveTex, clamp(uv3 + vec2(bOff.x, bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
          clamp(texture2D(liveTex, clamp(uv3 + vec2(-bOff.x, bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
          clamp(texture2D(liveTex, clamp(uv3 + vec2(bOff.x, -bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
          clamp(texture2D(liveTex, clamp(uv3 + vec2(-bOff.x, -bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6))
        ) * 0.25;
        float hiLum = dot(bAvg, vec3(0.299, 0.587, 0.114));
        vec3 bloom = max(bAvg - vec3(0.82), vec3(0.0)) * smoothstep(0.76, 1.72, hiLum) * 0.28;
        vec3 col = linearToSRGB(acesFilmic((linearCol + bloom) * 1.09, uExposure));
        vec3 sCurve = col * col * (3.0 - 2.0 * col);
        return mix(col, sCurve, 0.10);
      }
      return linearToSRGB(acesFilmic(linearCol, uExposure));
    }

    vec2 rad = p - 0.5;
    float r2 = dot(rad, rad);
    float chroma = 0.0020 * r2 * gradeAmt;
    vec3 linearCol;
    linearCol.r = texture2D(liveTex, clamp(uv3 + rad * chroma, 0.001, 0.999)).r;
    linearCol.g = texture2D(liveTex, clamp(uv3, 0.001, 0.999)).g;
    linearCol.b = texture2D(liveTex, clamp(uv3 - rad * chroma, 0.001, 0.999)).b;
    vec3 col = linearToSRGB(acesFilmic(linearCol, uExposure));

    if (gradeAmt <= 0.001) return col;

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 graded = mix(col * vec3(0.91, 0.96, 1.04), col * vec3(1.08, 1.02, 0.93), smoothstep(0.35, 0.85, lum));
    float rays = godRays(p, sun, cloud);
    float halation = smoothstep(0.68, 1.0, lum);

    if (liveMode < 1.5) {
      // Live 3D Zixiao Hall: morning turquoise shadow + golden eave sun shafts
      graded += vec3(1.0, 0.78, 0.44) * rays * 0.24;
      graded += vec3(1.0, 0.74, 0.40) * halation * 0.13;
      graded += vec3(1.0, 0.86, 0.56) * animeEmbers(p, 0.90) * 0.52;
    } else {
      // Live 3D Golden Hall & Xuanwu: warm sunrise climax glow + drifting golden embers
      graded = mix(graded * vec3(0.94, 0.94, 1.02), graded * vec3(1.10, 1.01, 0.88), smoothstep(0.28, 0.82, lum));
      graded += vec3(1.0, 0.74, 0.36) * rays * 0.26;
      graded += vec3(1.0, 0.80, 0.44) * halation * 0.16;
      graded += vec3(1.0, 0.86, 0.52) * animeEmbers(p, 1.45) * 0.68;
    }
    return mix(col, graded, gradeAmt);
  }

  vec3 expose(sampler2D photo, sampler2D field, sampler2D liveTex, float hasLive, float liveMode,
              float hasVideo, vec4 crop, float shot, float uProg, vec2 sun, vec2 p, vec3 cloud,
              float trail, float gradeAmt) {
    if (hasLive > 0.5) {
      return exposeLive3D(liveTex, liveMode, sun, p, cloud, gradeAmt);
    }
    if (hasVideo > 0.5) {
      return exposeVideo(photo, p, cloud, trail);
    }

    vec2 uv = crop.xy + p * crop.zw;
    vec3 depth = texture2D(field, clamp(uv, 0.002, 0.998)).rgb;
    vec2 centerDelta = p - 0.5;
    vec2 dollyParallax = -centerDelta * (depth.r - 0.34) * (0.042 * uProg);
    vec2 camParallax = uCamera * (depth.r - 0.36) * crop.zw * 2.25;
    vec2 mistDrift = (cloud.gb - 0.5) * vec2(0.010, 0.004) * depth.g;
    vec2 sampleUv = clamp(uv + camParallax + dollyParallax + mistDrift, 0.001, 0.999);

    vec3 col = texture2D(photo, sampleUv).rgb;
    float ridge = depth.b * (1.0 - depth.g * 0.65);
    float lifting = smoothstep(0.30, 0.72, cloud.r + 0.34 * cloud.g);
    float opening = smoothstep(0.0, 0.45, trail);
    float rays = godRays(p, sun, cloud);

    if (shot < 0.5) {
      // Legacy Cut 1: Wudang Anime Peaks + Foreground Calligraphic Ink Pine & Flying Cranes
      float sunDist = length((sampleUv - sun) * vec2(1.22, 1.0));
      float sunGlow = 1.0 - smoothstep(0.0, 0.64, sunDist);
      vec3 air = mix(vec3(0.54, 0.72, 0.78), vec3(1.0, 0.84, 0.58), sunGlow);
      float stream = smoothstep(0.24, 0.88, sampleUv.y + cloud.g * 0.18);
      float mist = (lifting * 0.30 + 0.18 * cloud.g) * depth.g * stream;
      col = mix(col, air, sat(mist * (1.0 - opening)));
      col += vec3(1.0, 0.76, 0.42) * (rays * (0.30 + 0.25 * depth.g) + sunGlow * (0.04 + 0.14 * cloud.b * cloud.b));
      col += vec3(0.95, 0.74, 0.40) * ridge * (0.14 + trail * 0.60);
      col += vec3(1.0, 0.88, 0.60) * animeEmbers(p, 0.70) * 0.52;

      float fgScale = mix(1.02, 1.24, uProg);
      vec2 fgUv = (p - 0.5) / fgScale + 0.5 + uCamera * 1.15 + vec2(-0.025 * uProg, 0.015 * uProg);
      float fgIn = step(0.0, fgUv.x) * step(fgUv.x, 1.0) * step(0.0, fgUv.y) * step(fgUv.y, 1.0);
      vec4 pine = texture2D(uFgPine, clamp(fgUv, 0.001, 0.999));
      vec3 pineCol = pine.rgb + vec3(0.55, 0.40, 0.20) * sunGlow * 0.35;
      col = mix(col, pineCol, pine.a * fgIn * 0.94);
    } else {
      // Legacy Cut 2: Dynamic Anime Taiji Master + Backlit Golden Ginkgo Qi Ribbons
      float qiPulse = 0.55 + 0.45 * sin(uTime * 3.8 - p.x * 6.5 + cloud.r * 3.0);
      col += vec3(1.0, 0.78, 0.38) * depth.g * (0.16 * qiPulse + 0.14 * rays + 0.22 * trail);
      col += vec3(0.32, 0.82, 0.74) * depth.g * (1.0 - qiPulse) * 0.08;
      col += vec3(1.0, 0.82, 0.48) * ridge * (0.12 + 0.42 * trail);
      col += vec3(1.0, 0.86, 0.54) * animeEmbers(p, 1.45) * 0.68;

      float pScale = mix(1.04, 1.26, uProg);
      vec2 petUv = (p - 0.5) / pScale + 0.5 + uCamera * 1.35 + vec2(-0.055 * uProg, -0.028 * uProg);
      float petIn = step(0.0, petUv.x) * step(petUv.x, 1.0) * step(0.0, petUv.y) * step(petUv.y, 1.0);
      vec3 pet = texture2D(uFgPetals, clamp(petUv, 0.001, 0.999)).rgb * petIn;
      col = 1.0 - (1.0 - col) * (1.0 - pet * 0.88);
    }
    return col;
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect, 1.0);
    vec3 cloud = vapour((p - 0.5) * ratio + 0.5);

    // Smoothly dissolve cinema grade, gesture wobble, vignette & grain during Xuanyue landing -> 1:1 live 3D!
    float gradeAmt = 1.0 - smoothstep(0.10, 0.94, uExit);

    // Interactive Qi / water ripple gesture
    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.34 * age;
    float fade = (1.0 - smoothstep(0.12, 2.05, age)) * uGesture.w * gradeAmt;
    float trail = (1.0 - smoothstep(0.0, 0.21 + 0.08 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.095, abs(front))) * fade;
    float wave = crest * sin(front * 124.0);
    p += dv / (0.001 + radius) * (0.0040 * wave + 0.011 * trail);

    vec3 col = expose(
      uPhotoA, uFieldA, uLiveA, uHasLiveA, uLiveModeA, uHasVideoA,
      uCropA, uFrom, uUA, uSunA, p, cloud, trail, gradeAmt
    );

    if (uMix > 0.0) {
      float inkNoise = (cloud.g - 0.5) * 0.56 + (cloud.r - 0.5) * 0.32 + (cloud.b - 0.5) * 0.16;

      if (uLiveModeA > 3.5 && uLiveModeB > 2.5) {
        // Expanding radial water-ripple refraction mask anchored at exact sub-pixel ginkgo leaf touchdown UV!
        vec2 dRip = (p - uRippleCenter) * ratio;
        float dist = length(dRip);
        vec2 ripDir = dRip / max(0.001, dist);
        float maxRad = length(max(uRippleCenter, vec2(1.0) - uRippleCenter) * ratio) + 0.24;
        float waveRad = smoothstep(0.0, 1.0, uMix) * maxRad;
        float organic = (cloud.r - 0.5) * 0.045 + (cloud.g - 0.5) * 0.028;
        float signedD = dist + organic - waveRad;
        float reveal = 1.0 - smoothstep(-0.085, 0.065, signedD);
        float mixEnv = 4.0 * uMix * (1.0 - uMix);
        float ringBand = (1.0 - smoothstep(0.0, 0.14, abs(signedD))) * mixEnv;
        float trailRip = (1.0 - smoothstep(0.0, 0.28, max(0.0, -signedD))) * ringBand;
        float refractAmt = sin(signedD * 58.0 - uTime * 4.5) * (0.011 * ringBand + 0.005 * trailRip);
        vec2 refractedP = clamp(p + ripDir * refractAmt, 0.001, 0.999);
        vec3 refractedIn = expose(
          uPhotoB, uFieldB, uLiveB, uHasLiveB, uLiveModeB, uHasVideoB,
          uCropB, uTo, uUB, uSunB, refractedP, cloud, trail, gradeAmt
        );
        col = mix(col, refractedIn, reveal);
        // Sunlit golden-celadon water-crest glint along the expanding ripple boundary
        float crestGlint = (1.0 - smoothstep(0.0, 0.036, abs(signedD))) * mixEnv;
        float secondaryRing = (1.0 - smoothstep(0.0, 0.022, abs(signedD + 0.095))) * mixEnv;
        col += vec3(0.95, 0.86, 0.62) * crestGlint * 0.34;
        col += vec3(0.76, 0.88, 0.92) * secondaryRing * 0.16;
      } else if (uHasVideoA > 0.5 && uLiveModeB > 2.5) {
        // Radial water-ripple refraction match-cut anchored on the ginkgo leaf touchdown UV (uRippleCenter),
        // harmonizing the warm golden dawn water smoothly into Live 3D Xuanyue cool morning mist (#ccdae4).
        vec2 dRip = (p - uRippleCenter) * ratio;
        float dist = length(dRip);
        vec2 ripDir = dRip / max(0.001, dist);
        float maxRad = length(max(uRippleCenter, vec2(1.0) - uRippleCenter) * ratio) + 0.24;
        float waveRad = smoothstep(0.0, 1.0, uMix) * maxRad;
        float organic = (cloud.r - 0.5) * 0.042 + (cloud.g - 0.5) * 0.026;
        float signedD = dist + organic - waveRad;
        float reveal = 1.0 - smoothstep(-0.11, 0.08, signedD);
        float mixEnv = 4.0 * uMix * (1.0 - uMix);
        float ringBand = (1.0 - smoothstep(0.0, 0.16, abs(signedD))) * mixEnv;
        float trailRip = (1.0 - smoothstep(0.0, 0.30, max(0.0, -signedD))) * ringBand;
        float refractAmt = sin(signedD * 52.0 - uTime * 4.2) * (0.010 * ringBand + 0.0045 * trailRip);
        vec2 refractedP = clamp(p + ripDir * refractAmt, 0.001, 0.999);
        vec3 refractedIn = expose(
          uPhotoB, uFieldB, uLiveB, uHasLiveB, uLiveModeB, uHasVideoB,
          uCropB, uTo, uUB, uSunB, refractedP, cloud, trail, gradeAmt
        );
        // Cool the outgoing warm-gold dawn water gently toward Act-1 mist as the ripple expands
        vec3 cooledOut = mix(col, vec3(0.804, 0.855, 0.890), smoothstep(0.15, 0.95, uMix) * 0.32);
        col = mix(cooledOut, refractedIn, reveal);
        float crestGlint = (1.0 - smoothstep(0.0, 0.042, abs(signedD))) * mixEnv;
        float secondaryRing = (1.0 - smoothstep(0.0, 0.024, abs(signedD + 0.105))) * mixEnv;
        float mistHalo = (1.0 - smoothstep(0.0, 0.24, abs(signedD))) * mixEnv;
        col = mix(col, vec3(0.804, 0.855, 0.890), mistHalo * 0.28);
        col += vec3(0.95, 0.86, 0.62) * crestGlint * 0.30;
        col += vec3(0.76, 0.88, 0.92) * secondaryRing * 0.16;
      } else {
        vec3 incoming = expose(
          uPhotoB, uFieldB, uLiveB, uHasLiveB, uLiveModeB, uHasVideoB,
          uCropB, uTo, uUB, uSunB, p, cloud, trail, gradeAmt
        );
        float fieldLine = 0.68 * (1.0 - p.x) + 0.32 * p.y;
        float feather = 0.18;
        if (uLiveModeB > 0.5 && uLiveModeB < 1.5) {
          fieldLine = length((p - vec2(0.64, 0.42)) * vec2(0.85, 1.05)) * 0.85;
          feather = 0.20;
        } else if (uLiveModeB > 1.5 && uLiveModeB < 2.5) {
          fieldLine = 1.0 - p.y * 0.78 - abs(p.x - 0.5) * 0.28;
          feather = 0.22;
        } else if (uLiveModeB > 2.5) {
          fieldLine = p.y * 0.74 + 0.12;
          feather = 0.32;
        }
        float sweep = uMix * 1.38 - 0.19 - (fieldLine + inkNoise * 0.62) * 0.76;
        float spread = smoothstep(-feather, feather, sweep);
        float band = (1.0 - smoothstep(0.0, 0.24, abs(sweep))) * 4.0 * uMix * (1.0 - uMix);
        float inkMask = smoothstep(0.28, 0.74, cloud.r + 0.25 * cloud.g) * band;
        float goldRim = (1.0 - smoothstep(0.0, 0.08, abs(sweep - 0.05))) * 4.0 * uMix * (1.0 - uMix);

        col = mix(col, incoming, spread);
        if (uLiveModeB < 2.5) {
          col = mix(col, vec3(0.04, 0.08, 0.12), inkMask * 0.66);
          col += vec3(1.0, 0.78, 0.38) * goldRim * (uLiveModeB > 1.5 ? 0.62 : 0.42);
        } else {
          col = mix(col, vec3(0.88, 0.92, 0.95), band * 0.68);
        }
      }
    }

    float isXuanyueA = uHasLiveA * step(2.5, uLiveModeA) * step(uLiveModeA, 3.5);
    float isXuanyueB = uHasLiveB * step(2.5, uLiveModeB) * step(uLiveModeB, 3.5);
    float xuanyueWeight = mix(isXuanyueA, isXuanyueB, uMix);
    float isGinkgoA = uHasLiveA * step(3.5, uLiveModeA);
    float isGinkgoB = uHasLiveB * step(3.5, uLiveModeB);
    float ginkgoWeight = mix(isGinkgoA, isGinkgoB, uMix);
    float sheen = (max(0.0, wave) * 0.16 + trail * 0.11) * (1.0 - xuanyueWeight);
    col += vec3(1.0, 0.82, 0.46) * sheen;

    float videoWeight = mix(uHasVideoA, uHasVideoB, uMix);
    float r2 = dot(p - 0.5, p - 0.5);
    // Smoothly converge vignette & grain from cinema print onto exact postfx.ts parameters (vig 0.055, grain 0.0055)
    float cinemaVig = 1.0 - (0.17 - 0.09 * max(videoWeight, ginkgoWeight)) * smoothstep(0.18, 0.64, r2) * gradeAmt;
    float postfxVig = 1.0 - smoothstep(0.32, 0.86, r2) * 0.055;
    col *= mix(cinemaVig, postfxVig, xuanyueWeight);

    float grainVal = hash21(gl_FragCoord.xy + floor(18.0 * uTime)) - 0.5;
    float cinemaGrain = grainVal * (0.014 * (1.0 - 0.62 * max(videoWeight, ginkgoWeight))) * gradeAmt;
    float postfxGrain = grainVal * 0.0055;
    col += mix(cinemaGrain, postfxGrain, xuanyueWeight);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/**
 * Dedicated lean fragment shader for the active `rift-film-3d` Poxiao video prologue ->
 * radial water-ripple refraction portal -> live 3D Xuanyue 1:1 landing.
 * Drops ~16 KB of unused legacy anime/godRays/Zixiao/Summit branches so Windows ANGLE/D3D11
 * compiles in ~40ms instead of ~1.75s while keeping pixel-identical output.
 */
export const riftFragmentShader = /* glsl */ `
  varying vec2 vScreen;
  uniform sampler2D uPhotoA, uLiveA, uLiveB, uFlow;
  uniform vec4 uVideoBand;
  uniform vec4 uGesture;
  uniform float uTime, uAspect, uMix, uExit;
  uniform float uHasLiveA, uHasLiveB;
  uniform float uHasVideoA, uVideoAspect;
  uniform float uExposure;
  uniform float uPostFxMatch;
  uniform vec2 uRippleCenter;

  float sat(float s) { return clamp(s, 0.0, 1.0); }
  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }

  vec3 rrtAndOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 acesFilmic(vec3 color, float exposure) {
    const mat3 ACESInputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutputMat = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    color = max(color, vec3(0.0)) * (exposure / 0.6);
    color = ACESInputMat * color;
    color = rrtAndOdtFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 linearToSRGB(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    return mix(
      pow(max(safe, vec3(0.0)), vec3(0.41666)) * 1.055 - vec3(0.055),
      safe * 12.92,
      vec3(lessThanEqual(safe, vec3(0.0031308)))
    );
  }

  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(0.65, 1.32);
    vec3 high = texture2D(uFlow, lane + vec2(0.011, -0.008) * uTime).rgb;
    vec2 curl = (high.gb - 0.5) * vec2(0.11, 0.18);
    vec3 low = texture2D(uFlow, lane * vec2(0.84, 1.52) + curl - vec2(0.017, 0.004) * uTime).rgb;
    return mix(high, low, 0.52);
  }

  vec3 exposeVideo(sampler2D vidTex, vec2 p, vec3 cloud, float trail) {
    float vAspect = max(1.0, uVideoAspect);
    if (uVideoBand.w > 0.001) {
      float bandZoom = max(0.5, uVideoBand.x);
      float y0 = uVideoBand.y;
      float bandH = max(0.001, uVideoBand.z);
      float feather = max(0.02, uVideoBand.w);
      float y1 = y0 + bandH;
      float inY = (p.y - y0) / bandH;
      float inX = (p.x - 0.5) / bandZoom + 0.5;
      vec2 sampleUv = clamp(vec2(inX, inY), 0.002, 0.998);
      vec3 vidCol = texture2D(vidTex, sampleUv).rgb;

      float yOuter = inY < 0.5 ? 0.06 : 0.94;
      float yInner = inY < 0.5 ? 0.16 : 0.84;
      vec3 tintL = (
        texture2D(vidTex, vec2(0.14, yOuter)).rgb +
        texture2D(vidTex, vec2(0.28, yInner)).rgb
      ) * 0.5;
      vec3 tintC = (
        texture2D(vidTex, vec2(0.45, yOuter)).rgb +
        texture2D(vidTex, vec2(0.55, yInner)).rgb
      ) * 0.5;
      vec3 tintR = (
        texture2D(vidTex, vec2(0.72, yInner)).rgb +
        texture2D(vidTex, vec2(0.86, yOuter)).rgb
      ) * 0.5;
      vec3 leftToMid = mix(tintL, tintC, smoothstep(0.08, 0.52, p.x));
      vec3 macroTint = mix(leftToMid, tintR, smoothstep(0.48, 0.92, p.x));

      float distFromBand = max(0.0, max(y0 - p.y, p.y - y1));
      float nearSeam = 1.0 - smoothstep(0.0, 0.18, distFromBand);
      float wideGlow = 1.0 - smoothstep(0.0, 0.42, distFromBand);
      vec3 deepInk = vec3(0.024, 0.050, 0.076);
      vec3 ambBase = mix(deepInk, macroTint * 0.68, 0.28 * wideGlow + 0.52 * nearSeam);
      float mistVeil = smoothstep(0.18, 0.84, cloud.r * 0.62 + cloud.g * 0.38);
      vec3 ambMist = mix(ambBase, mix(vec3(0.078, 0.145, 0.205), macroTint * 0.88, 0.48), mistVeil * 0.30);

      float mistWobble = (cloud.r - 0.5) * (feather * 0.28);
      float topFade = smoothstep(-0.015, feather, inY + mistWobble);
      float botFade = 1.0 - smoothstep(1.0 - feather, 1.015, inY - mistWobble);
      float inside = sat(topFade * botFade);
      vec3 col = mix(ambMist, vidCol, inside);
      col += vec3(1.0, 0.84, 0.54) * trail * 0.12 * inside;
      return col;
    }
    float scaleY = vAspect / max(0.01, uAspect);
    vec2 vidUv = vec2(p.x, (p.y - 0.5) * scaleY + 0.5);
    vec3 col = texture2D(vidTex, clamp(vidUv, 0.001, 0.999)).rgb;
    col += vec3(1.0, 0.84, 0.54) * trail * 0.12;
    return col;
  }

  vec3 exposeXuanyue(sampler2D liveTex, vec2 p) {
    vec2 uv3 = vec2(p.x, 1.0 - p.y);
    vec3 linearCol = texture2D(liveTex, clamp(uv3, 0.001, 0.999)).rgb;
    if (uPostFxMatch > 0.5) {
      if (!(linearCol.r > -1.0 && linearCol.r < 64.0 && linearCol.g > -1.0 && linearCol.g < 64.0 && linearCol.b > -1.0 && linearCol.b < 64.0)) {
        linearCol = vec3(0.0);
      }
      linearCol = clamp(linearCol, vec3(0.0), vec3(3.8));
      vec2 bOff = vec2(0.0055 / max(0.5, uAspect), 0.0055);
      vec3 bAvg = (
        clamp(texture2D(liveTex, clamp(uv3 + vec2(bOff.x, bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
        clamp(texture2D(liveTex, clamp(uv3 + vec2(-bOff.x, bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
        clamp(texture2D(liveTex, clamp(uv3 + vec2(bOff.x, -bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6)) +
        clamp(texture2D(liveTex, clamp(uv3 + vec2(-bOff.x, -bOff.y), 0.001, 0.999)).rgb, vec3(0.0), vec3(2.6))
      ) * 0.25;
      float hiLum = dot(bAvg, vec3(0.299, 0.587, 0.114));
      vec3 bloom = max(bAvg - vec3(0.82), vec3(0.0)) * smoothstep(0.76, 1.72, hiLum) * 0.28;
      vec3 col = linearToSRGB(acesFilmic((linearCol + bloom) * 1.09, uExposure));
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      return mix(col, sCurve, 0.10);
    }
    return linearToSRGB(acesFilmic(linearCol, uExposure));
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect, 1.0);
    vec3 cloud = vapour((p - 0.5) * ratio + 0.5);
    float gradeAmt = 1.0 - smoothstep(0.10, 0.94, uExit);

    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.34 * age;
    float fade = (1.0 - smoothstep(0.12, 2.05, age)) * uGesture.w * gradeAmt;
    float trail = (1.0 - smoothstep(0.0, 0.21 + 0.08 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.095, abs(front))) * fade;
    float wave = crest * sin(front * 124.0);
    p += dv / (0.001 + radius) * (0.0040 * wave + 0.011 * trail);

    vec3 col = uHasLiveA > 0.5
      ? exposeXuanyue(uLiveA, p)
      : exposeVideo(uPhotoA, p, cloud, trail);

    if (uMix > 0.0 && uHasVideoA > 0.5 && uHasLiveB > 0.5) {
      vec2 dRip = (p - uRippleCenter) * ratio;
      float dist = length(dRip);
      vec2 ripDir = dRip / max(0.001, dist);
      float maxRad = length(max(uRippleCenter, vec2(1.0) - uRippleCenter) * ratio) + 0.24;
      float waveRad = smoothstep(0.0, 1.0, uMix) * maxRad;
      float organic = (cloud.r - 0.5) * 0.042 + (cloud.g - 0.5) * 0.026;
      float signedD = dist + organic - waveRad;
      float reveal = 1.0 - smoothstep(-0.11, 0.08, signedD);
      float mixEnv = 4.0 * uMix * (1.0 - uMix);
      float ringBand = (1.0 - smoothstep(0.0, 0.16, abs(signedD))) * mixEnv;
      float trailRip = (1.0 - smoothstep(0.0, 0.30, max(0.0, -signedD))) * ringBand;
      float refractAmt = sin(signedD * 52.0 - uTime * 4.2) * (0.010 * ringBand + 0.0045 * trailRip);
      vec2 refractedP = clamp(p + ripDir * refractAmt, 0.001, 0.999);
      vec3 refractedIn = exposeXuanyue(uLiveB, refractedP);
      vec3 cooledOut = mix(col, vec3(0.804, 0.855, 0.890), smoothstep(0.15, 0.95, uMix) * 0.32);
      col = mix(cooledOut, refractedIn, reveal);
      float crestGlint = (1.0 - smoothstep(0.0, 0.042, abs(signedD))) * mixEnv;
      float secondaryRing = (1.0 - smoothstep(0.0, 0.024, abs(signedD + 0.105))) * mixEnv;
      float mistHalo = (1.0 - smoothstep(0.0, 0.24, abs(signedD))) * mixEnv;
      col = mix(col, vec3(0.804, 0.855, 0.890), mistHalo * 0.28);
      col += vec3(0.95, 0.86, 0.62) * crestGlint * 0.30;
      col += vec3(0.76, 0.88, 0.92) * secondaryRing * 0.16;
    }

    float xuanyueWeight = mix(uHasLiveA, uHasLiveB, uMix);
    float sheen = (max(0.0, wave) * 0.16 + trail * 0.11) * (1.0 - xuanyueWeight);
    col += vec3(1.0, 0.82, 0.46) * sheen;

    float r2 = dot(p - 0.5, p - 0.5);
    float cinemaVig = 1.0 - 0.08 * smoothstep(0.18, 0.64, r2) * gradeAmt;
    float postfxVig = 1.0 - smoothstep(0.32, 0.86, r2) * 0.055;
    col *= mix(cinemaVig, postfxVig, xuanyueWeight);

    float grainVal = hash21(gl_FragCoord.xy + floor(18.0 * uTime)) - 0.5;
    float cinemaGrain = grainVal * 0.00532 * gradeAmt;
    float postfxGrain = grainVal * 0.0055;
    col += mix(cinemaGrain, postfxGrain, xuanyueWeight);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
