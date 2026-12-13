/** Anime Cinema × Live 3D 5-Cut Single-Pass Compositor Shader.
 * Cuts 1–2: Original Chinese anime key art + 2.5D relief parallax + foreground ink pine & golden ginkgo Qi
 * Cuts 3–5: Dual-slot live real-time Three.js 3D fly-through cuts (Zixiao Hall -> Xuanwu Golden Summit -> Xuanyue Gate Landing)
 * Zero 2D photo sticker cutouts — smoothly dissolves 2.39:1 bars & cinema grade straight into live interactive 3D!
 */
export const vertexShader = /* glsl */`
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */`
  varying vec2 vScreen;
  uniform sampler2D uPhotoA, uPhotoB, uFieldA, uFieldB;
  uniform sampler2D uLiveA, uLiveB, uFlow, uFgPine, uFgPetals;
  uniform vec4 uCropA, uCropB;
  uniform vec2 uCamera, uSunA, uSunB;
  uniform vec4 uGesture; // centre xy, age in seconds, strength
  uniform float uTime, uAspect, uMix, uFrom, uTo, uUA, uUB, uExit, uBars;
  uniform float uHasLiveA, uHasLiveB;

  float sat(float s) { return clamp(s, 0.0, 1.0); }
  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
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
    float beams = pow(0.5 + 0.5 * sin(ang * 11.0 + uTime * 0.42 + cloud.g * 2.2), 3.0);
    float beams2 = pow(0.5 + 0.5 * cos(ang * 17.0 - uTime * 0.28 + cloud.r * 1.8), 4.0);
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

  // Grade a live 3D cut so it harmonizes effortlessly with the Chinese anime opening and lands 1:1 on exit
  vec3 exposeLive3D(sampler2D liveTex, float shot, vec2 sun, vec2 p, vec3 cloud, float gradeAmt) {
    vec2 uv3 = vec2(p.x, 1.0 - p.y);
    vec2 rad = p - 0.5;
    float r2 = dot(rad, rad);
    float chroma = 0.0020 * r2 * gradeAmt;
    vec3 col;
    col.r = texture2D(liveTex, clamp(uv3 + rad * chroma, 0.001, 0.999)).r;
    col.g = texture2D(liveTex, clamp(uv3, 0.001, 0.999)).g;
    col.b = texture2D(liveTex, clamp(uv3 - rad * chroma, 0.001, 0.999)).b;

    if (gradeAmt <= 0.001) return col;

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 graded = mix(col * vec3(0.91, 0.96, 1.04), col * vec3(1.08, 1.02, 0.93), smoothstep(0.35, 0.85, lum));
    float rays = godRays(p, sun, cloud);
    float halation = smoothstep(0.68, 1.0, lum);

    if (shot < 2.5) {
      // Cut 3 (Live 3D Zixiao Hall): morning turquoise shadow + golden eave sun shafts
      graded += vec3(1.0, 0.78, 0.44) * rays * 0.24;
      graded += vec3(1.0, 0.74, 0.40) * halation * 0.13;
      graded += vec3(1.0, 0.86, 0.56) * animeEmbers(p, 0.90) * 0.52;
    } else if (shot < 3.5) {
      // Cut 4 (Live 3D Golden Hall & Xuanwu): warm sunrise climax glow + drifting golden embers!
      graded = mix(graded * vec3(0.94, 0.94, 1.02), graded * vec3(1.10, 1.01, 0.88), smoothstep(0.28, 0.82, lum));
      graded += vec3(1.0, 0.74, 0.36) * rays * 0.26;
      graded += vec3(1.0, 0.80, 0.44) * halation * 0.16;
      graded += vec3(1.0, 0.86, 0.52) * animeEmbers(p, 1.45) * 0.68;
    } else {
      // Cut 5 (Live 3D Xuanyue Landing): ultra-subtle mist glow fading cleanly to 1:1 raw live 3D!
      graded = mix(col, graded + vec3(1.0, 0.86, 0.58) * rays * 0.10 + vec3(1.0, 0.88, 0.62) * animeEmbers(p, 0.55) * 0.25, 0.65);
    }
    return mix(col, graded, gradeAmt);
  }

  vec3 expose(sampler2D photo, sampler2D field, sampler2D liveTex, float hasLive, vec4 crop,
              float shot, float uProg, vec2 sun, vec2 p, vec3 cloud, float trail, float gradeAmt) {
    if (shot > 1.5 && hasLive > 0.5) {
      return exposeLive3D(liveTex, shot, sun, p, cloud, gradeAmt);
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
      // Cut 1: Wudang Anime Peaks + Foreground Calligraphic Ink Pine & Flying Cranes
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
      // Cut 2: Dynamic Anime Taiji Master + Backlit Golden Ginkgo Qi Ribbons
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

    // Smoothly dissolve cinema grade, gesture wobble, vignette & grain during Cut 5 Xuanyue landing -> 1:1 live 3D!
    float gradeAmt = 1.0 - smoothstep(0.10, 0.94, uExit);

    // Interactive anime Qi / water ripple gesture
    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.34 * age;
    float fade = (1.0 - smoothstep(0.12, 2.05, age)) * uGesture.w * gradeAmt;
    float trail = (1.0 - smoothstep(0.0, 0.21 + 0.08 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.095, abs(front))) * fade;
    float wave = crest * sin(front * 124.0);
    p += dv / (0.001 + radius) * (0.0040 * wave + 0.011 * trail);

    vec3 col = expose(uPhotoA, uFieldA, uLiveA, uHasLiveA, uCropA, uFrom, uUA, uSunA, p, cloud, trail, gradeAmt);

    // Calligraphic Ink-Splash Wipe & Golden Cloud-Descent transitions (supporting Live-3D to Live-3D!)
    if (uMix > 0.0) {
      vec3 incoming = expose(uPhotoB, uFieldB, uLiveB, uHasLiveB, uCropB, uTo, uUB, uSunB, p, cloud, trail, gradeAmt);
      float inkNoise = (cloud.g - 0.5) * 0.56 + (cloud.r - 0.5) * 0.32 + (cloud.b - 0.5) * 0.16;
      float fieldLine = 0.68 * (1.0 - p.x) + 0.32 * p.y; // Cut 1 -> 2 diagonal ink slash
      float feather = 0.18;
      if (uTo > 1.5 && uTo < 2.5) {
        // Cut 2 (Anime Master) -> Cut 3 (Live 3D Zixiao): radial Qi burst tearing open straight into 3D!
        fieldLine = length((p - vec2(0.64, 0.42)) * vec2(0.85, 1.05)) * 0.85;
        feather = 0.20;
      } else if (uTo > 2.5 && uTo < 3.5) {
        // Cut 3 (Live 3D Zixiao) -> Cut 4 (Live 3D Xuanwu Golden Summit): upward golden sunrise surge!
        fieldLine = 1.0 - p.y * 0.78 - abs(p.x - 0.5) * 0.28;
        feather = 0.22;
      } else if (uTo > 3.5) {
        // Cut 4 (Live 3D Summit) -> Cut 5 (Live 3D Xuanyue Landing): silky cloud-plunge curtain from top down!
        fieldLine = p.y * 0.74 + 0.12;
        feather = 0.32;
      }
      float sweep = uMix * 1.38 - 0.19 - (fieldLine + inkNoise * 0.62) * 0.76;
      float spread = smoothstep(-feather, feather, sweep);
      float band = (1.0 - smoothstep(0.0, 0.24, abs(sweep))) * 4.0 * uMix * (1.0 - uMix);
      float inkMask = smoothstep(0.28, 0.74, cloud.r + 0.25 * cloud.g) * band;
      float goldRim = (1.0 - smoothstep(0.0, 0.08, abs(sweep - 0.05))) * 4.0 * uMix * (1.0 - uMix);

      col = mix(col, incoming, spread);
      if (uTo < 3.5) {
        col = mix(col, vec3(0.04, 0.08, 0.12), inkMask * 0.66);
        col += vec3(1.0, 0.78, 0.38) * goldRim * (uTo > 2.5 ? 0.62 : 0.42);
      } else {
        // Luminous white-gold cloud plunge as camera drops from 1612m summit down to 180m Xuanyue mirror water
        col = mix(col, vec3(0.90, 0.93, 0.95), band * 0.68);
      }
    }

    float sheen = max(0.0, wave) * 0.16 + trail * 0.11;
    col += vec3(1.0, 0.82, 0.46) * sheen;
    float vignette = smoothstep(0.18, 0.64, dot(p - 0.5, p - 0.5));
    col *= 1.0 - 0.17 * vignette * gradeAmt;
    col += (hash21(gl_FragCoord.xy + floor(19.0 * uTime)) - 0.5) * 0.014 * gradeAmt;

    // 2.39:1 Anamorphic Widescreen Cinema Letterbox Bars (smoothly retract off-screen during Xuanyue landing!)
    if (uBars > 0.001) {
      float edgeDist = min(vScreen.y, 1.0 - vScreen.y);
      float barMask = 1.0 - smoothstep(uBars - 0.002, uBars + 0.002, edgeDist);
      float glint = (1.0 - smoothstep(0.0, 0.003, abs(edgeDist - uBars))) * 0.26 * gradeAmt;
      col = mix(col, vec3(0.02, 0.03, 0.045), barMask);
      col += vec3(0.95, 0.78, 0.48) * glint;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
