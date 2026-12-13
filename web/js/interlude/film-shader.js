/** Single-Pass WebGL2 Harmonic Foreground Portal & Mist-Breath Prologue Shader.
 * Inspired by 100yearsmonet's serene Giverny arch dolly & breathing interlude,
 * reimagined for Mount Wudang's philosophy of Taihe (太和调和 — harmony, grace, slow breath):
 *   1. Living Depth-Displaced & Normal-Lit Foreground Pine/Bamboo Archway (wind gusts + pointer sunlight + split parting dolly)
 *   2. Gentle Radial Optical Zoom-Blur during foreground portal glide & final archway entry (Monet 12-tap radial blur)
 *   3. Soft Morning-Mist Harmonic Clarification: painterly Wudang scenes silently breathe into 35mm dawn reality (zero harsh cuts/glitches!)
 *   4. Warm Pearlescent Morning-Mist Veil & seamless sunlit archway crossing into Live 3D Act 0 (180M)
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
  uniform sampler2D uArchCol, uArchDepth, uArchNorm;
  uniform sampler2D uFlow, uWorld;
  uniform vec4 uCropA, uCropB;
  uniform vec4 uArchState; // x=openDolly(0..1), y=openOp(0..1), z=closeOp(0..1), w=radialBlurAmt
  uniform vec2 uCamera, uPointer, uSunA, uSunB;
  uniform vec4 uGesture;   // xy=center, z=age, w=strength
  uniform float uTime, uAspect, uMix, uFrom, uTo, uUA, uUB, uClarifyA, uClarifyB, uExit, uVeil;

  float sat(float s) { return clamp(s, 0.0, 1.0); }

  float hash21(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }

  // Smooth value noise for organic drifting mountain breeze gusts (adapted from Monet's arch wind field)
  float wn(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(0.58, 1.18);
    vec3 hi = texture2D(uFlow, lane + vec2(0.008, -0.005) * uTime).rgb;
    vec2 curl = (hi.gb - 0.5) * vec2(0.09, 0.14);
    vec3 lo = texture2D(uFlow, lane * vec2(0.80, 1.42) + curl - vec2(0.012, 0.004) * uTime).rgb;
    return mix(hi, lo, 0.52);
  }

  float softDawnRays(vec2 p, vec2 sun, vec3 cloud) {
    vec2 d = (p - sun) * vec2(uAspect * 0.72, 1.0);
    float dist = length(d);
    float ang = atan(d.y, d.x);
    float b1 = pow(0.5 + 0.5 * sin(ang * 9.0 + uTime * 0.22 + cloud.g * 1.8), 3.0);
    float b2 = pow(0.5 + 0.5 * cos(ang * 14.0 - uTime * 0.16 + cloud.r * 1.4), 4.0);
    float falloff = (1.0 - smoothstep(0.04, 1.05, dist)) * smoothstep(0.0, 0.14, dist);
    return (b1 * 0.62 + b2 * 0.38) * falloff;
  }

  // Render a single calm, breathing Wudang painting with soft morning-mist clarification into 35mm dawn reality
  vec3 sampleScene(
    sampler2D animeTex, sampler2D realTex, sampler2D fieldTex,
    vec4 crop, float clarify, float shotIdx, float uProg,
    vec2 sun, vec2 p, vec3 cloud, float trail
  ) {
    vec2 baseUv = crop.xy + p * crop.zw;
    vec3 depth = texture2D(fieldTex, clamp(baseUv, 0.002, 0.998)).rgb;
    // Gentle Taiji viscous depth parallax & slow breathing cloud drift
    vec2 camShift = uCamera * (depth.r - 0.36) * crop.zw * 1.35;
    vec2 dollyShift = -(p - 0.5) * (depth.r - 0.38) * (0.018 * uProg);
    vec2 mistShift = (cloud.gb - 0.5) * vec2(0.007, 0.003) * depth.g;
    vec2 uv = clamp(baseUv + camShift + dollyShift + mistShift, 0.001, 0.999);

    vec3 painted = texture2D(animeTex, uv).rgb;
    vec3 reality = texture2D(realTex, uv).rgb;

    // Harmonic Mist-Breath Clarification (以柔克刚):
    // Warm morning fog silently lifts across the scene from sunlit horizon outward, turning painting into living reality!
    vec3 col = painted;
    if (clarify > 0.001) {
      float waveField;
      if (shotIdx > 1.5) {
        // Chapter III (Xuanyue): mist parts serenely outward from the sunlit stone archway center
        waveField = length((p - vec2(0.50, 0.58)) * vec2(uAspect * 0.62, 1.0)) * 0.72;
      } else {
        // Chapter II (Taizipo): warm morning breath drifts diagonally along the curving red wall from sunrise
        waveField = dot(p - vec2(0.50, 0.50), normalize(vec2(-0.74, 0.36))) * 0.62 + 0.50;
      }
      float cloudPerturb = (cloud.g - 0.5) * 0.34 + (cloud.r - 0.5) * 0.22;
      float frontier = clarify * 1.56 - 0.28 - (waveField + cloudPerturb) * 0.85;
      float realMask = smoothstep(-0.24, 0.24, frontier);

      // Soft luminous pearl morning-mist ribbon floating right along the gentle transition band
      float mistRibbon = (1.0 - smoothstep(0.0, 0.28, abs(frontier))) * 4.0 * clarify * (1.0 - clarify);
      col = mix(painted, reality, realMask);
      vec3 pearlMist = mix(vec3(0.86, 0.90, 0.89), vec3(0.98, 0.93, 0.83), 0.52);
      col = mix(col, pearlMist, sat(mistRibbon * (0.24 + 0.16 * cloud.g)));
    }

    // Subtle sunlit morning atmosphere & delicate drifting valley mist
    float rays = softDawnRays(p, sun, cloud);
    col += vec3(1.0, 0.86, 0.62) * rays * (shotIdx < 0.5 ? 0.16 : 0.10);
    float valleyMist = smoothstep(0.32, 0.86, uv.y + cloud.g * 0.12) * depth.g * (0.09 + 0.08 * cloud.r);
    col = mix(col, vec3(0.85, 0.89, 0.87), sat(valleyMist * (1.0 - clarify * 0.45)));

    // Gentle touch ripple glow (calm water-jade warmth)
    col += vec3(0.98, 0.89, 0.70) * trail * 0.10;
    return col;
  }

  // Evaluate full composited background scene at any screen coordinate p (enables Monet-style radial optical zoom blur!)
  vec3 evalBackground(vec2 p, vec3 cloud, float trail) {
    vec3 col = sampleScene(uAnimeA, uRealA, uFieldA, uCropA, uClarifyA, uFrom, uUA, uSunA, p, cloud, trail);
    if (uMix > 0.001) {
      vec3 incoming = sampleScene(uAnimeB, uRealB, uFieldB, uCropB, uClarifyB, uTo, uUB, uSunB, p, cloud, trail);
      // Serene breathing morning-mist dissolve between chapters (never abrupt!)
      float mistWave = (cloud.g - 0.5) * 0.22 + (cloud.r - 0.5) * 0.14;
      float t = smoothstep(0.0, 1.0, sat(uMix + mistWave * 4.0 * uMix * (1.0 - uMix)));
      float breathPeak = sin(3.14159265 * uMix);
      col = mix(col, incoming, t);
      col = mix(col, vec3(0.90, 0.91, 0.87), breathPeak * (0.16 + 0.14 * cloud.g));
    }
    return col;
  }

  // Living Sunlit Wudang Pine & Bamboo Foreground Portal Arch (Monet arch-color + arch-depth + arch-normal + wind gusts!)
  vec4 sampleForegroundArch(vec2 p, float dolly, float opacity) {
    if (opacity <= 0.002) return vec4(0.0);

    // Continuous 3D optical forward-dolly through the unified pine & bamboo archway (zero center seam!)
    float scale = mix(1.04, 2.15, dolly);
    float partY = -dolly * 0.05;

    // Cover-fit 16:9 arch smoothly across ultrawide or portrait viewports
    float archAspect = 16.0 / 9.0;
    vec2 fit = vec2(1.0);
    if (uAspect < archAspect) fit.x = uAspect / archAspect;
    else fit.y = archAspect / uAspect;

    // Base UV before depth parallax & dolly
    vec2 centered = (p - vec2(0.5, 0.5 + partY)) * fit / scale + 0.5;
    // Strongest pointer parallax on the closest foreground foliage layer (Monet-style viscous depth!)
    vec2 uv = centered + vec2(-uPointer.x * 0.024, -uPointer.y * 0.013);
    if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) return vec4(0.0);

    float d = texture2D(uArchDepth, uv).r;
    // Depth-relief micro-parallax: closest outer pine needles shift more than inner boughs
    uv += vec2(-uPointer.x * 0.014, -uPointer.y * 0.009) * d;

    // Organic drifting mountain breeze gusts swaying hanging bamboo fronds & pine tips (exact Monet wind formula!)
    float gust = smoothstep(0.40, 0.78, wn(vec2(uv.x * 2.2 - uTime * 0.09, uv.y * 1.6 + uTime * 0.03)));
    float hang = pow(sat(1.0 - uv.y), 1.35);
    float w = gust * (0.35 + 0.65 * hang) * (0.35 + 0.85 * d);
    uv.x += w * (sin(uTime * 1.15 + uv.y * 6.5 + uv.x * 3.0) * 0.0042 + sin(uTime * 2.4 + uv.x * 11.0) * 0.0014);
    uv.y += w * cos(uTime * 0.95 + uv.x * 5.5) * 0.0022;

    vec4 c = texture2D(uArchCol, clamp(uv, 0.001, 0.999));
    if (c.a < 0.02) return vec4(0.0);

    // Dynamic pointer-responsive morning sunlight via Tangent-Space Normal Map (Monet app.js L3273-3276!)
    vec3 n = normalize(texture2D(uArchNorm, clamp(uv, 0.001, 0.999)).xyz * 2.0 - 1.0);
    vec3 L = normalize(vec3(uPointer.x * 1.25 - 0.18, -uPointer.y * 1.0 + 0.42, 0.65));
    float dif = sat(dot(n, L));
    float wrap = sat(dot(n, L) * 0.5 + 0.5);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float sp = pow(sat(dot(n, H)), 18.0) * 0.24;

    vec3 lit = c.rgb * (0.62 + 0.34 * wrap + 0.36 * dif) * (0.86 + 0.22 * d) + sp * vec3(1.0, 0.92, 0.74) * c.a;
    // Soft warm morning rim glow along inner arch opening
    float innerRim = (1.0 - d) * smoothstep(0.15, 0.85, c.a);
    lit += vec3(0.16, 0.12, 0.05) * innerRim;

    return vec4(lit, c.a * opacity);
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect, 1.0);
    vec3 cloud = vapour((p - 0.5) * ratio + 0.5);

    // Gentle interactive Qi / water ripple on soft tap
    vec2 dv = (p - uGesture.xy) * ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - 0.26 * age;
    float fade = (1.0 - smoothstep(0.12, 2.2, age)) * uGesture.w;
    float trail = (1.0 - smoothstep(0.0, 0.22 + 0.08 * age, radius)) * fade;
    float crest = (1.0 - smoothstep(0.0, 0.095, abs(front))) * fade;
    float wave = crest * sin(front * 96.0);
    p += dv / (0.001 + radius) * (0.0026 * wave + 0.007 * trail);

    // Background evaluation + Monet-style gentle 8-tap radial optical zoom blur during foreground glide / portal entry!
    float blurAmt = uArchState.w;
    vec3 col;
    if (blurAmt > 0.002) {
      vec2 center = vec2(0.50, 0.52);
      vec2 stepDir = (p - center) * blurAmt;
      vec3 acc = vec3(0.0);
      float wSum = 0.0;
      for (int i = 0; i < 8; i++) {
        float k = float(i) / 7.0;
        float wt = 1.0 - k * 0.58;
        acc += evalBackground(clamp(p - stepDir * k, 0.001, 0.999), cloud, trail) * wt;
        wSum += wt;
      }
      col = acc / wSum;
    } else {
      col = evalBackground(p, cloud, trail);
    }

    // Living Foreground Pine & Bamboo Portal Arch (opening parting glide + gentle Chapter III closing whisper)
    if (uArchState.y > 0.002) {
      vec4 arch = sampleForegroundArch(p, uArchState.x, uArchState.y);
      col = mix(col, arch.rgb, arch.a);
    }
    if (uArchState.z > 0.002) {
      // Subtle peripheral pine framing returning softly before Xuanyue gate crossing
      float closeDolly = mix(0.28, 0.95, uExit);
      vec4 arch2 = sampleForegroundArch(p, closeDolly, uArchState.z * (1.0 - smoothstep(0.35, 0.85, uExit)));
      col = mix(col, arch2.rgb, arch2.a);
    }

    // Serene Archway Crossing into Live 3D Act 0 (180M 第一山门) — Monet-style soft morning-mist dissolve!
    if (uExit > 0.001) {
      vec2 portalDelta = (p - vec2(0.50, 0.64)) * vec2(uAspect * 0.64, 1.0);
      float portalDist = length(portalDelta);
      float iris = uExit * 2.15 + (cloud.g - 0.5) * 0.24 - portalDist;
      float worldMask = smoothstep(0.0, 0.52, iris) * smoothstep(0.0, 0.26, uExit);
      vec2 worldUv = (p - 0.5) * mix(1.08, 1.0, smoothstep(0.0, 1.0, uExit)) + 0.5;
      vec3 worldCol = texture2D(uWorld, vec2(worldUv.x, 1.0 - worldUv.y)).rgb;
      float mistBreath = sin(3.14159265 * uExit);
      col = mix(col, worldCol, worldMask);
      col = mix(col, vec3(0.90, 0.92, 0.90), mistBreath * (0.34 + 0.20 * cloud.g));
    }

    // Warm pearlescent morning-mist opening veil (Monet --veil aesthetic re-tuned for Wudang Yin-Hour dawn!)
    if (uVeil > 0.002) {
      vec3 veilCol = mix(vec3(0.88, 0.91, 0.88), vec3(0.99, 0.95, 0.86), 0.55);
      col = mix(col, veilCol, sat(uVeil * (0.58 + 0.22 * cloud.g)));
    }

    // Subtle organic painterly vignette & micro-grain (fades out cleanly at 3D landing)
    float gradeAmt = 1.0 - smoothstep(0.18, 0.95, uExit);
    float vig = smoothstep(0.24, 0.82, dot(p - 0.5, p - 0.5));
    col *= 1.0 - 0.14 * vig * gradeAmt;
    col += (hash21(gl_FragCoord.xy + floor(16.0 * uTime)) - 0.5) * 0.010 * gradeAmt;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
