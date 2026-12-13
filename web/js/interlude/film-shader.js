/** Single-Pass WebGL2 Dimensional Tear Cinema MV Compositor Shader.
 * Renders 1:1 composition-locked Anime → 35mm Live-Action Real dimensional rips:
 *   - Cut 1 (mode 0): Pure Shinkai × blue-green Wudang sunrise opening (zero spoilers)
 *   - Cut 2 (mode 1): Diagonal blade slash tearing Taizipo Nine-Bend Red Wall anime into 35mm real photography
 *   - Cut 3 (mode 2): 12fps stepped anime Wudang Fuchen -> radial whisk-arc rip + 2-frame B&W sumi-ink impact flash -> 60fps real slow-mo
 *   - Cut 4 (mode 3): Bilateral center-axis portal tear on Xuanyue Stone Paifang -> misty archway dolly into live 3D Act 0 (180M)
 *
 * Physical tear seam anatomy:
 *   1. Multi-octave deckled paper/cel fiber noise
 *   2. Cast drop shadow projected from the torn anime layer onto the underlying real photograph
 *   3. Upturned torn ivory paper edge + molten blade glint + RGB chromatic split + flying sparks
 *   4. 2-frame high-contrast B&W sumi-ink Impact Frame + micro camera shake right at tear ignition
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
  uniform sampler2D uAnimeA, uRealA, uFieldA;
  uniform sampler2D uAnimeB, uRealB, uFieldB;
  uniform sampler2D uFlow, uWorld, uFgPine, uFgPetals;
  uniform vec4 uCropA, uCropB;
  uniform vec4 uTearA, uTearB; // x=progress, y=mode(0..3), z=impactFlash, w=impulse
  uniform vec2 uCamera, uSunA, uSunB;
  uniform vec4 uGesture;       // xy=center, z=age, w=strength
  uniform float uTime, uAspect, uMix, uFrom, uTo, uUA, uUB, uExit, uBars;

  float sat(float s) { return clamp(s, 0.0, 1.0); }

  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }

  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(0.66, 1.30);
    vec3 hi = texture2D(uFlow, lane + vec2(0.012, -0.008) * uTime).rgb;
    vec2 curl = (hi.gb - 0.5) * vec2(0.10, 0.16);
    vec3 lo = texture2D(uFlow, lane * vec2(0.86, 1.50) + curl - vec2(0.016, 0.005) * uTime).rgb;
    return mix(hi, lo, 0.50);
  }

  float godRays(vec2 p, vec2 sun, vec3 cloud) {
    vec2 d = (p - sun) * vec2(uAspect * 0.72, 1.0);
    float dist = length(d);
    float ang = atan(d.y, d.x);
    float b1 = pow(0.5 + 0.5 * sin(ang * 10.0 + uTime * 0.45 + cloud.g * 2.1), 3.0);
    float b2 = pow(0.5 + 0.5 * cos(ang * 16.0 - uTime * 0.30 + cloud.r * 1.7), 4.0);
    float falloff = (1.0 - smoothstep(0.04, 1.02, dist)) * smoothstep(0.0, 0.12, dist);
    return (b1 * 0.65 + b2 * 0.45) * falloff;
  }

  // Anamorphic horizontal warm cinema lens flare
  float anamorphicStreak(vec2 p, vec2 sun) {
    float dy = abs(p.y - sun.y);
    float dx = abs(p.x - sun.x);
    float v = exp(-dy * 42.0) * exp(-dx * 2.4);
    float halo = exp(-length((p - sun) * vec2(uAspect * 0.55, 1.4)) * 5.2);
    return sat(v * 0.55 + halo * 0.28);
  }

  // Multi-depth drifting golden dust motes & torn cel sparks
  float animeSparks(vec2 p, float speedScale, float densityBoost) {
    float acc = 0.0;
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float scale = 9.5 + fi * 9.0;
      vec2 drift = vec2(-0.22 - fi * 0.14, -0.36 - fi * 0.18) * uTime * speedScale;
      vec2 gp = p * vec2(uAspect, 1.0) * scale + drift + vec2(fi * 7.3, fi * 3.1);
      vec2 id = floor(gp);
      vec2 f = fract(gp) - 0.5;
      float rnd = hash21(id + fi * 31.7);
      if (rnd > (0.76 - densityBoost * 0.14)) {
        vec2 off = vec2(hash21(id * 1.3 + 4.1) - 0.5, hash21(id * 2.1 + 8.7) - 0.5) * 0.56;
        off.x += sin(uTime * (2.0 + rnd * 2.2) + rnd * 18.0) * 0.11;
        float r = length(f - off);
        float pulse = 0.55 + 0.45 * sin(uTime * 4.2 + rnd * 40.0);
        float sz = 0.042 + (1.0 - fi) * 0.032 + densityBoost * 0.018;
        acc += (1.0 - smoothstep(0.0, sz, r)) * pulse * (0.55 + 0.45 * (1.0 - fi));
      }
    }
    return sat(acc);
  }

  // High-frequency organic deckled fiber edge noise (bilinear multi-octave — zero pixelated speckles!)
  float tearNoise(vec2 p) {
    vec2 n1 = texture2D(uFlow, p * vec2(2.6, 4.2) + vec2(0.17, 0.31)).rg - 0.5;
    vec2 n2 = texture2D(uFlow, p * vec2(8.8, 13.5) + vec2(0.63, 0.19)).gb - 0.5;
    float n3 = texture2D(uFlow, p * vec2(21.0, 32.0) + vec2(0.41, 0.77)).r - 0.5;
    return n1.x * 0.068 + n2.y * 0.024 + n3 * 0.011;
  }

  // Evaluate signed distance to the active dimensional tear frontier:
  //   d < 0 => REAL 35mm cinema revealed; d > 0 => ANIME cel painting still covering!
  float tearField(vec2 p, float prog, float mode, float noise) {
    if (mode < 0.5 || prog <= 0.0005) return 1.0;
    if (prog >= 0.9995) return -1.0;

    if (mode < 1.5) {
      // Mode 1 (Cut 2 · Taizipo): High-speed diagonal blade slash from upper-right along Nine-Bend wall!
      float axis = dot(p - vec2(0.50, 0.50), normalize(vec2(-0.78, 0.38)));
      float front = mix(-0.82, 0.88, prog);
      return (axis + noise) - front;
    } else if (mode < 2.5) {
      // Mode 2 (Cut 3 · Wudang Fuchen): Whipping radial whisk-arc burst from master's sweeping whisk (0.37, 0.70)!
      vec2 d = (p - vec2(0.37, 0.70)) * vec2(uAspect * 0.74, 1.0);
      float ang = atan(d.y, d.x);
      float arcBias = sin(ang * 2.0 + 0.9) * 0.065;
      float rad = length(d) + arcBias + noise * 1.15;
      float front = mix(-0.08, 1.58, prog);
      return rad - front;
    } else {
      // Mode 3 (Cut 4 · Xuanyue Paifang): Symmetrical bilateral portal split outward from archway center (x = 0.50)!
      float centerDist = abs(p.x - 0.50) + abs(p.y - 0.58) * 0.14;
      float front = mix(-0.06, 0.74, prog);
      return (centerDist + noise * 0.85) - front;
    }
  }

  // Render a single paired Anime ↔ 35mm Real shot with dimensional tear & sakuga impact flash
  vec3 renderShot(
    sampler2D animeTex, sampler2D realTex, sampler2D fieldTex,
    vec4 crop, vec4 tear, float shotIdx, float uProg,
    vec2 sun, vec2 p, vec3 cloud, float trail
  ) {
    float tearProg = tear.x;
    float tearMode = tear.y;
    float impactFlash = tear.z;
    float impulse = tear.w;

    // Micro camera shake during tear impact (0.18s tactile jolt)
    vec2 shake = vec2(0.0);
    if (impulse > 0.005) {
      float f1 = sin(uTime * 68.0 + shotIdx * 5.0);
      float f2 = cos(uTime * 84.0 + shotIdx * 9.0);
      shake = vec2(f1, f2) * 0.0055 * impulse;
    }
    vec2 sp = p + shake;

    // Cut 3 (Fuchen): Stepped 12fps anime motion before rip vs buttery 60fps real cinema after rip!
    float animeProg = (tearMode > 1.5 && tearMode < 2.5) ? (floor(uProg * 12.0) / 12.0) : uProg;

    vec2 baseUv = crop.xy + sp * crop.zw;
    vec3 depth = texture2D(fieldTex, clamp(baseUv, 0.002, 0.998)).rgb;
    vec2 camShift = uCamera * (depth.r - 0.35) * crop.zw * 1.65;
    vec2 mistShift = (cloud.gb - 0.5) * vec2(0.006, 0.003) * depth.g;

    vec2 uvAnime = clamp(baseUv + camShift + mistShift - (sp - 0.5) * (depth.r - 0.36) * (0.022 * animeProg), 0.001, 0.999);
    vec2 uvReal  = clamp(baseUv + camShift + mistShift - (sp - 0.5) * (depth.r - 0.36) * (0.022 * uProg),     0.001, 0.999);

    // Evaluate dimensional tear frontier
    float noise = tearNoise(sp);
    float dist = tearField(sp, tearProg, tearMode, noise);
    float edgeSoft = 0.0035;
    // realMask = 1 where Real 35mm cinema is exposed, 0 where Anime still covers
    float realMask = 1.0 - smoothstep(-edgeSoft, edgeSoft, dist);

    // Slight physical shear/peel curl along the torn anime edge
    float peelZone = (1.0 - smoothstep(0.0, 0.055, abs(dist))) * impulse;
    vec2 peelDir = (tearMode < 1.5) ? vec2(0.78, -0.38) : (tearMode < 2.5 ? normalize(sp - vec2(0.37, 0.70) + 0.001) : vec2(sign(sp.x - 0.50), 0.0));
    uvAnime = clamp(uvAnime + peelDir * (0.010 * peelZone + 0.006 * smoothstep(0.0, 0.032, dist) * (1.0 - smoothstep(0.032, 0.09, dist)) * step(0.001, tearProg) * step(tearProg, 0.999)), 0.001, 0.999);

    // Sample Anime layer (with crisp localized RGB chromatic rift concentrated right along the tearing seam!)
    vec3 colAnime;
    if (impulse > 0.02) {
      float riftProx = 1.0 - smoothstep(0.0, 0.14, abs(dist));
      vec2 ca = peelDir * (0.0010 + 0.0052 * riftProx) * impulse;
      colAnime.r = texture2D(animeTex, clamp(uvAnime + ca, 0.001, 0.999)).r;
      colAnime.g = texture2D(animeTex, uvAnime).g;
      colAnime.b = texture2D(animeTex, clamp(uvAnime - ca, 0.001, 0.999)).b;
    } else {
      colAnime = texture2D(animeTex, uvAnime).rgb;
    }

    // Sample 35mm Real Cinema layer (with tactile cast drop shadow from torn anime sheet!)
    vec3 colReal = texture2D(realTex, uvReal).rgb;
    float tearActive = step(0.001, tearProg) * step(tearProg, 0.999);
    // Drop shadow falls onto the revealed Real side (dist < 0) right beneath the torn Anime rim
    float dropShadow = (1.0 - smoothstep(0.0, 0.034, abs(dist))) * step(dist, 0.0) * tearActive;
    colReal *= 1.0 - 0.38 * dropShadow;

    // Subtle 35mm cinema atmosphere on revealed Real layer: warm anamorphic streak + lifted dawn rays
    float rays = godRays(sp, sun, cloud);
    float streak = anamorphicStreak(sp, sun);
    colReal += vec3(1.0, 0.80, 0.46) * (rays * 0.14 + streak * 0.15);

    // Subtle Makoto Shinkai atmosphere on Anime layer
    colAnime += vec3(1.0, 0.82, 0.50) * rays * (shotIdx < 0.5 ? 0.24 : 0.14);
    colAnime += vec3(1.0, 0.88, 0.62) * animeSparks(sp, shotIdx < 0.5 ? 0.72 : 1.35, impulse) * (shotIdx < 0.5 ? 0.48 : 0.56);

    // Cut 1 (Sunrise Peaks): Foreground calligraphic ink pine & flying cranes sweeping softly past lens
    if (shotIdx < 0.5) {
      float fgScale = mix(1.02, 1.18, uProg);
      vec2 fgUv = (sp - 0.5) / fgScale + 0.5 + uCamera * 1.10 + vec2(-0.020 * uProg, 0.012 * uProg);
      float fgIn = step(0.0, fgUv.x) * step(fgUv.x, 1.0) * step(0.0, fgUv.y) * step(fgUv.y, 1.0);
      vec4 pine = texture2D(uFgPine, clamp(fgUv, 0.001, 0.999));
      colAnime = mix(colAnime, pine.rgb + vec3(0.32, 0.22, 0.10) * 0.25, pine.a * fgIn * 0.88);
    }

    // Cut 3 (Fuchen Climax): Rushing backlit golden ginkgo/Qi streaks sweeping across frame during tear!
    if (shotIdx > 1.5 && shotIdx < 2.5) {
      float pScale = mix(1.04, 1.28, uProg);
      vec2 petUv = (sp - 0.5) / pScale + 0.5 + uCamera * 1.25 + vec2(-0.06 * uProg, -0.03 * uProg);
      float petIn = step(0.0, petUv.x) * step(petUv.x, 1.0) * step(0.0, petUv.y) * step(petUv.y, 1.0);
      vec3 pet = texture2D(uFgPetals, clamp(petUv, 0.001, 0.999)).rgb * petIn;
      float petAmt = 0.42 + 0.46 * impulse;
      colAnime = 1.0 - (1.0 - colAnime) * (1.0 - pet * petAmt);
      colReal  = 1.0 - (1.0 - colReal)  * (1.0 - pet * (0.28 + 0.44 * impulse));
    }

    // Composite Anime over Real across the dimensional tear frontier
    vec3 col = mix(colAnime, colReal, realMask);

    // Tactile deckled torn-paper fiber rim (on Anime side dist > 0) + razor molten-gold slash glint!
    if (tearActive > 0.5) {
      float fiberWidth = 0.011 + 0.006 * abs(noise * 12.0);
      float paperEdge = smoothstep(0.0, 0.003, dist) * (1.0 - smoothstep(0.003, fiberWidth, dist));
      float curlHi = smoothstep(0.002, 0.006, dist) * (1.0 - smoothstep(0.006, 0.016, dist));
      // Warm torn Xuan-paper fibers & subtle upturned paper highlight
      col = mix(col, vec3(0.96, 0.93, 0.86), paperEdge * 0.86);
      col += vec3(1.0, 0.86, 0.58) * curlHi * 0.30;

      // Blazing dimensional blade / Qi seam right along dist == 0 during active rip
      float bladeCore = (1.0 - smoothstep(0.0, 0.0055, abs(dist))) * (0.45 + 0.55 * impulse);
      float bladeGlow = (1.0 - smoothstep(0.0, 0.032, abs(dist))) * (0.25 + 0.75 * impulse);
      col += vec3(1.0, 0.95, 0.82) * bladeCore * 1.10;
      col += vec3(1.0, 0.72, 0.30) * bladeGlow * 0.52;
    }

    // 2-Frame High-Contrast B&W Sumi-Ink Impact Flash (Sakuga anime shock frame on Cuts 2 & 3!)
    if (impactFlash > 0.04) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      // Stylized graphic black-and-white ink keyframe with slashing speedlines
      float inkBw = smoothstep(0.36, 0.58, lum + depth.b * 0.25);
      vec2 dir = normalize(sp - vec2(0.50, 0.50) + 0.001);
      float speedLines = pow(0.5 + 0.5 * sin(atan(dir.y, dir.x) * 42.0 + shotIdx * 3.0), 6.0);
      vec3 sakuga = mix(vec3(0.03, 0.04, 0.06), vec3(0.99, 0.96, 0.88), sat(inkBw + speedLines * 0.45));
      // Gold ember slash accent inside the impact frame
      float slashAccent = 1.0 - smoothstep(0.0, 0.045, abs(dist));
      sakuga = mix(sakuga, vec3(1.0, 0.80, 0.36), slashAccent * 0.75);
      col = mix(col, sakuga, sat(impactFlash * 0.82));
    }

    // Interactive touch ripple sheen
    col += vec3(1.0, 0.84, 0.48) * trail * 0.14;
    return col;
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect, 1.0);
    vec3 cloud = vapour((p - 0.5) * ratio + 0.5);

    // Interactive Qi ripple on pointer tap
    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.36 * age;
    float fade = (1.0 - smoothstep(0.12, 1.85, age)) * uGesture.w;
    float trail = (1.0 - smoothstep(0.0, 0.20 + 0.07 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.085, abs(front))) * fade;
    float wave = crest * sin(front * 120.0);
    p += dv / (0.001 + radius) * (0.0036 * wave + 0.009 * trail);

    vec3 col = renderShot(uAnimeA, uRealA, uFieldA, uCropA, uTearA, uFrom, uUA, uSunA, p, cloud, trail);

    // Razor-fast 4-frame cinema ink-whip cut between scenes (0.15s snap — no sluggish crossfade!)
    if (uMix > 0.001) {
      vec3 incoming = renderShot(uAnimeB, uRealB, uFieldB, uCropB, uTearB, uTo, uUB, uSunB, p, cloud, trail);
      float whipLine = 0.82 * (1.0 - p.x) + 0.18 * p.y + (cloud.g - 0.5) * 0.18;
      float sweep = uMix * 1.44 - 0.22 - whipLine * 0.88;
      float spread = smoothstep(-0.10, 0.10, sweep);
      float seam = (1.0 - smoothstep(0.0, 0.14, abs(sweep))) * 4.0 * uMix * (1.0 - uMix);
      col = mix(col, incoming, spread);
      // Brief dark cinema whip shutter flash right at the cut point
      col = mix(col, vec3(0.03, 0.05, 0.07), seam * 0.55);
      col += vec3(1.0, 0.82, 0.45) * seam * 0.24;
    }

    // Cut 4 -> Live 3D Act 0 Archway Portal Crossing (10.5s -> 12.2s):
    // Push smoothly into the glowing misty "治世玄岳" archway -> bloom morning mist -> unveil live 3D 180M Xuanyue mirror corridor!
    if (uExit > 0.001) {
      vec2 portalDelta = (p - vec2(0.50, 0.66)) * vec2(uAspect * 0.65, 1.0);
      float portalDist = length(portalDelta);
      // Expanding organic morning mist iris centered inside the real stone archway opening
      float iris = uExit * 2.15 + (cloud.g - 0.5) * 0.22 - portalDist;
      float worldMask = smoothstep(0.0, 0.44, iris) * smoothstep(0.0, 0.24, uExit);
      vec2 worldUv = (p - 0.5) * mix(1.06, 1.0, smoothstep(0.0, 1.0, uExit)) + 0.5;
      vec3 worldCol = texture2D(uWorld, vec2(worldUv.x, 1.0 - worldUv.y)).rgb;

      // Luminous dawn mist breath bridging the stone archway into Act 0 daylight
      float mistPeak = sin(3.14159265 * uExit) * (1.0 - smoothstep(0.0, 0.95, portalDist * 0.65));
      col = mix(col, worldCol, worldMask);
      col = mix(col, vec3(0.86, 0.90, 0.91), mistPeak * (0.42 + 0.24 * cloud.r));
    }

    // Subtle cinema vignette & 35mm fine film grain (fades cleanly to 0 during 3D landing)
    float gradeAmt = 1.0 - smoothstep(0.15, 0.94, uExit);
    float vignette = smoothstep(0.22, 0.72, dot(p - 0.5, p - 0.5));
    col *= 1.0 - 0.16 * vignette * gradeAmt;
    col += (hash21(gl_FragCoord.xy + floor(24.0 * uTime)) - 0.5) * 0.014 * gradeAmt;

    // 2.39:1 Anamorphic Widescreen Cinema Letterbox Bars (smoothly retract during archway crossing)
    if (uBars > 0.001) {
      float edgeDist = min(vScreen.y, 1.0 - vScreen.y);
      float barMask = 1.0 - smoothstep(uBars - 0.002, uBars + 0.002, edgeDist);
      float glint = (1.0 - smoothstep(0.0, 0.0025, abs(edgeDist - uBars))) * 0.22 * gradeAmt;
      col = mix(col, vec3(0.018, 0.024, 0.036), barMask);
      col += vec3(0.95, 0.78, 0.48) * glint;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
