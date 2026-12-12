import * as THREE from 'three';
import { TERRACE1_Y, TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=11';

export function buildMountainEnvironment({ scene, fogAct1, cloudPuffTexs, maxAniso, isMobile, curDpr, loadTex = null }) {
/* ============================================================================
   8B. 3D WORLD-SPACE CALLIGRAPHIC LIGHT-CURTAINS (Museum Spatial Shader)
   Real 3D ShaderMaterial planes suspended right above the mirror water so the
   Reflector automatically mirrors every letter, gold dissolve & cursor lens!
   ============================================================================ */
function drawTrackedText(ctx, text, cx, y, trackPx) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackPx * Math.max(0, chars.length - 1);
  let x = cx - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x + widths[i] * 0.5, y);
    x += widths[i] + trackPx;
  }
}

function makeLightCurtainTexture(line1, line2, sub) {
  const W = 1024, H = 384;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  const paint = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Pure white alpha mask (shader colors the strokes directly -> ZERO dark bilinear edge halo!)
    const mainSize = Math.max(line1.length, line2.length) > 6 ? 58 : 64;
    ctx.font = `500 ${mainSize}px "WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif`;
    drawTrackedText(ctx, line1, W * 0.5, 128, 13);
    drawTrackedText(ctx, line2, W * 0.5, 213, 13);

    // Fine ceremonial cloud hairline + diamond ornament separating verse & altitude note
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(W * 0.5 - 82.5, 248, 73, 1.2);
    ctx.fillRect(W * 0.5 + 9.5, 248, 73, 1.2);
    ctx.save();
    ctx.translate(W * 0.5, 248.6);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();

    // Crisp bold tracked subtitle below the hairline (high contrast against mist & dark stairs!)
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 23px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    drawTrackedText(ctx, sub, W * 0.5, 296, 4.5);
  };

  paint();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      paint();
      tex.needsUpdate = true;
    }).catch(() => {});
  }
  return tex;
}

function makeLightCurtainMaterial(tex, aspect, { warmBack = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uDissolve: { value: 0 },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector3(-9, -9, 0) },
      uAspect: { value: aspect },
      uWarmBack: { value: warmBack ? 1.0 : 0.0 }
    },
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
        // Subtle weightless air-silk micro-drift
        uv.x += sin(uv.y * 26.0 + uTime * 1.15) * 0.0014;
        uv.y += cos(uv.x * 18.0 + uTime * 0.92) * 0.0016;

        // Interactive Bagua cursor liquid lens refraction across the floating strokes!
        vec2 dl = (uv - uLight.xy) * vec2(uAspect, 1.0);
        float rCur = length(dl);
        float lens = exp(-rCur * rCur * 8.5) * uLight.z;
        uv -= (dl / vec2(uAspect, 1.0)) * lens * 0.062;
        uv.y += sin(uv.x * uAspect * 8.5 - uTime * 2.8) * 0.0042 * lens;

        // Pure crisp Song-serif glyph alpha (zero harsh sticker outline)
        float aGlyph = texture2D(uMap, uv).a;

        // 1. Organic FBM + radial condensation on approach (uReveal: 0 -> 1) with warm gold forming rim
        float rv = fbm(vUv * vec2(uAspect * 1.25, 2.0) * 1.35 + vec2(2.8, 1.4)) * 0.56
                 + (1.0 - length((vUv - vec2(0.5, 0.54)) * vec2(0.95, 1.45))) * 0.44;
        float thR = 1.0 - uReveal * 1.14;
        float keepR = smoothstep(thR, thR + 0.055, rv);
        float rimR = (1.0 - smoothstep(thR + 0.006, thR + 0.10, rv)) * keepR * step(uReveal, 0.992);

        // 2. Serene Song ink-mist radial feathering as viewer glides through (ZERO noisy gold confetti dots!)
        float mistField = fbm(vUv * vec2(uAspect * 1.4, 2.2) + vec2(uTime * 0.08, 1.3)) * 0.52
                        + (1.0 - length((vUv - vec2(0.5, 0.50)) * vec2(1.05, 1.50))) * 0.48;
        float edgeD = uDissolve * 1.28 - 0.14;
        float keepD = smoothstep(edgeD, edgeD + 0.18, mistField) * (1.0 - smoothstep(0.76, 1.0, uDissolve));
        float mistHalo = step(0.001, uDissolve) * (1.0 - smoothstep(0.0, 0.20, mistField - edgeD)) * keepD;

        // 3. Deep Song Pine-Soot Ink (main verse) & Rich Imperial Cinnabar / Antique Gold Subtitle (zero washed-out salmon!)
        float isSub = 1.0 - smoothstep(0.32, 0.38, vUv.y);
        vec3 subCol = mix(vec3(0.36, 0.042, 0.022), vec3(0.96, 0.82, 0.48), uWarmBack);
        vec3 inkCol = mix(vec3(0.010, 0.018, 0.032), subCol, isSub);

        // Sunlit gold-leaf sheen following the Bagua cursor across the calligraphy strokes!
        float spot = exp(-dot(dl, dl) * 6.5) * uLight.z;
        float bandArg = (vUv.x - uLight.x) * uAspect * 1.5 + (vUv.y - uLight.y) * 0.9;
        float band = exp(-(bandArg * bandArg) * 3.0) * uLight.z;
        vec3 goldSheen = vec3(1.16, 0.80, 0.24);
        inkCol = mix(inkCol, goldSheen, clamp(spot * 0.75 + band * 0.34, 0.0, 0.88));

        // Subtle warm gold condensation shimmer & serene ink-mist fade
        inkCol = mix(inkCol, vec3(1.10, 0.86, 0.44), clamp(rimR * 0.85, 0.0, 0.85));
        inkCol = mix(inkCol, vec3(0.76, 0.78, 0.80), clamp(mistHalo * 0.58 + uDissolve * 0.36, 0.0, 0.78));

        // Subtle zero-at-edges Xuan-mist pillow (rich readability behind sky/crimson poetry!)
        float edgeMask = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.24, 1.0 - vUv.y);
        vec2 vc = (vUv - vec2(0.5, 0.50)) * vec2(1.80, 2.05);
        float mistVeil = exp(-dot(vc, vc) * 1.48) * edgeMask * mix(0.40, 0.46, uWarmBack) * (1.0 - uDissolve) * uReveal;
        vec3 auraCol = mix(vec3(0.95, 0.96, 0.96), vec3(0.97, 0.95, 0.90), uWarmBack);

        float strokeA = aGlyph * keepR * keepD;
        float veilBack = mistVeil * (1.0 - strokeA);
        float totalA = clamp((strokeA + veilBack) * uOpacity, 0.0, 1.0);
        if (totalA < 0.004) discard;

        // True Porter-Duff over: solid pine-soot ink strokes render at 100% saturation with zero grey washout!
        vec3 finalCol = mix(auraCol, inkCol, strokeA / max(strokeA + veilBack, 0.001));
        gl_FragColor = vec4(finalCol, totalA);
      }
    `
  });
}

const CURTAIN_SPECS = [
  {
    id: 'act1_wall',
    x: 0.0, yBase: 1.98, z: -16.2, scale: 0.78,
    inFar: 14.5, inNear: 11.2, outFar: 9.2, outNear: 6.8,
    snappyDissolve: true,
    line1: '一轴青云道', line2: '九曲入复真',
    sub: '第一境 · 太子坡复真观 · 600M'
  },
  // act1_beams intentionally omitted (keeps sightline from Twelve Beams into the Zixiao archway clean before bridge_taiji).
  {
    id: 'bridge_taiji',
    x: 0.0, yBase: 3.58, z: -62.5,
    inFar: 13.0, inNear: 9.8, outFar: 7.4, outNear: 5.0,
    snappyDissolve: true,
    line1: '拨云开古道', line2: '以柔见紫霄',
    sub: '太极云桥 · 张三丰太极拨云 · 600M → 780M'
  },
  // Act 2 (紫霄广场) intentionally omits an overhead floating 3D poem curtain so passing through the
  // 「紫霄福地」 archway reveals the double-eave hall, four golden plaques & doorway 100% unobstructed!
  {
    id: 'act3_nanyan',
    x: 0.0, yBase: TERRACE3_Y + 1.28, z: -126.5, scale: 0.76,
    inFar: 13.8, inNear: 10.6, outFar: 8.6, outNear: 6.4,
    snappyDissolve: true,
    line1: '绝壁生丹观', line2: '悬崖探石龙',
    sub: '第三境 · 南岩独阳岩 · 1050M'
  },
  {
    id: 'act4_summit',
    x: 0.0, yBase: TERRACE4_Y + 2.65, z: -191.5,
    inFar: 13.5, inNear: 8.8, outFar: 7.4, outNear: 4.5,
    snappyDissolve: true,
    line1: '七十二峰朝大顶', line2: '二十四涧水长流',
    sub: '第四境 · 天柱峰紫金城 · 永乐金殿 · 1612M'
  }
];

const CURTAIN_W = 6.6;
const CURTAIN_H = CURTAIN_W * (768 / 2048);
const curtainEntries = CURTAIN_SPECS.map((spec, idx) => {
  const tex = makeLightCurtainTexture(spec.line1, spec.line2, spec.sub);
  const mat = makeLightCurtainMaterial(tex, 2048 / 768, { warmBack: !!spec.warmBack });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CURTAIN_W, CURTAIN_H), mat);
  const baseScale = spec.scale || 1.0;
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
    ty: 0
  };
});
let curtainWordGate = 1.0;

/* ============================================================================
   6. 3-TIER LAYERED WUDANG MOUNTAINS (近/中/远三层叠嶂), INK PINES, FLOATING LEAVES & MIST
   ============================================================================ */
// Multi-tier Wudang mountain silhouette rings (fog: false so aerial ink-wash perspective stays 100% legible!)
function makeMountainRing({ radius, height, yPos, seed, baseH, amp, peakColA, peakColB, rimGain, cloudBelt, fogBlend = 0.26, parallaxZ = 0.72 }) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uColdMist: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uColdMist;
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
        float a = vUv.x * 6.2831853 + ${seed.toFixed(2)};
        // Authentic craggy Wudang 72-peaks ridged silhouette (steep quartzite escarpments, ZERO smooth sine humps!)
        float ridge = ridged1(a * 2.85 + 1.3);
        float micro = ridged1(a * 14.5 + 7.2) * 0.055;
        float h = ${baseH.toFixed(3)} + ${(amp * 0.92).toFixed(3)} * (ridge - 0.35) + micro
                + ${(amp * 0.16).toFixed(3)} * sin(a * 3.0 + 0.5);

        float mtn = 1.0 - smoothstep(h - 0.008, h + 0.008, vUv.y);
        if (mtn < 0.01) discard;

        // Song-painting axe-cut rock-face strata (斧劈皴) + blue-green aerial perspective
        float cliffCrease = ridged1(a * 11.0 + vUv.y * 2.4);
        float valleyMist = smoothstep(0.08, 0.58, vUv.y);
        float ridgeBand = smoothstep(h - 0.065, h, vUv.y);
        vec3 baseCol = mix(vec3(${peakColA}), vec3(${peakColB}), uMorningMix);
        baseCol *= (0.78 + 0.32 * cliffCrease);
        baseCol = mix(baseCol, baseCol * vec3(1.06, 0.92, 0.80), uDawnMix * 0.58);
        vec3 mistBase = mix(uFogColor * 0.86, vec3(0.68, 0.75, 0.80), 0.32 + 0.22 * uMorningMix);
        mistBase = mix(mistBase, vec3(0.80, 0.70, 0.56), uDawnMix * 0.68);
        vec3 col = mix(mistBase, baseCol, valleyMist);
        vec3 rimCol = mix(vec3(0.76, 0.75, 0.68), vec3(0.84, 0.80, 0.70), uMorningMix);
        rimCol = mix(rimCol, vec3(0.88, 0.72, 0.44), uDawnMix);
        col = mix(col, rimCol, ridgeBand * (${rimGain.toFixed(2)} + uDawnMix * 0.12));

        // Churning mountain-waist cloud sea ribbon
        float cWave = 0.5 + 0.5 * sin(a * 5.0 + uTime * 0.09 + vUv.y * 14.0);
        float beltD = (vUv.y - 0.30) / 0.14;
        float belt = exp(-(beltD * beltD)) * (0.55 + 0.45 * cWave) * ${cloudBelt.toFixed(2)};
        vec3 cloudCol = mix(uFogColor * 0.88, vec3(0.72, 0.77, 0.80), 0.38 + 0.18 * uMorningMix);
        cloudCol = mix(cloudCol, vec3(0.78, 0.68, 0.54), uDawnMix * 0.68);
        col = mix(col, cloudCol, clamp(belt, 0.0, 0.76));
        col = mix(col, uFogColor, max(${(fogBlend).toFixed(2)} * (1.0 - ridgeBand * 0.45), uColdMist * 0.94));
        // Keep distant peaks deeper than horizon fog so Act 4 skyline reads as layered indigo ridges, not bright cones
        col = min(col, mix(vec3(0.96), uFogColor * 0.92 + vec3(0.06, 0.04, 0.01) * ridgeBand, uDawnMix));

        float bottomFade = smoothstep(0.0, 0.08, vUv.y);
        gl_FragColor = vec4(col, mtn * bottomFade * 0.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 84, 1, true), mat);
  mesh.position.set(0, yPos, -48);
  mesh.renderOrder = -3;
  scene.add(mesh);
  return { mat, mesh, baseY: yPos, baseZ: -48, parallaxZ };
}

const mountainRingEntries = [
  // Far Tianzhu 72-peaks range (higher parallaxZ = slower apparent motion = truly distant horizon!)
  makeMountainRing({
    radius: 138, height: 122, yPos: 36, seed: 0.7, baseH: 0.49, amp: 0.25,
    peakColA: '0.28, 0.40, 0.52', peakColB: '0.35, 0.47, 0.58',
    rimGain: 0.10, cloudBelt: 0.58, fogBlend: 0.32, parallaxZ: 0.84
  }),
  // Mid Wudang layered peaks (closer parallaxZ = moves noticeably faster than far peaks!)
  makeMountainRing({
    radius: 96, height: 82, yPos: 20, seed: 2.6, baseH: 0.43, amp: 0.24,
    peakColA: '0.19, 0.31, 0.42', peakColB: '0.25, 0.38, 0.48',
    rimGain: 0.08, cloudBelt: 0.66, fogBlend: 0.18, parallaxZ: 0.58
  })
];
const mountainMats = mountainRingEntries.map(e => e.mat);

// Multi-plane Craggy Song-Ink Wudang Left-Valley Peaks (峻峭皴法叠嶂，告别平滑假圆包山!)
function makeCraggyCliffMat({ seed = 0.0, baseColA = '0.16, 0.27, 0.37', baseColB = '0.23, 0.35, 0.46', fogMix = 0.18, opacity = 0.94 }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFogColor: { value: fogAct1.clone() }, uMorningMix: { value: 0 }, uDawnMix: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uFogColor; uniform float uMorningMix; uniform float uDawnMix;
      varying vec2 vUv;
      float h1(float n) { return fract(sin(n) * 43758.5453); }
      float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      float ridge1(float x) {
        float v = 0.0, a = 0.55, fr = 1.0;
        for (int i = 0; i < 5; i++) {
          float n = 1.0 - abs(n1(x * fr) * 2.0 - 1.0);
          v += a * n * n; fr *= 2.15; a *= 0.46;
        }
        return v;
      }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float x = vUv.x * 7.2 + ${seed.toFixed(2)};
        // Jagged Wudang cliff ridges + serrated pine-crest profile
        float rMain = ridge1(x * 0.72);
        float pineTeeth = smoothstep(0.45, 0.95, n1(x * 26.0)) * 0.022 * smoothstep(0.28, 0.65, rMain);
        float h = 0.24 + 0.44 * rMain + 0.07 * ridge1(x * 2.8 + 4.1) + pineTeeth;
        float mask = 1.0 - smoothstep(h - 0.008, h + 0.008, vUv.y);
        if (mask < 0.01) discard;
        float edgeFade = smoothstep(0.0, 0.10, vUv.x) * (1.0 - smoothstep(0.90, 1.0, vUv.x));

        // Vertical Song axe-cut cliff striations (斧劈皴) + shadowed pine gullies
        float strata = vn(vec2(x * 5.2, vUv.y * 16.0)) * 0.65 + vn(vec2(x * 14.0, vUv.y * 6.0)) * 0.35;
        vec3 rock = mix(vec3(${baseColA}), vec3(${baseColB}), uMorningMix) * (0.72 + 0.48 * strata);
        float crestLight = smoothstep(h - 0.075, h, vUv.y);
        rock = mix(rock, vec3(0.84, 0.87, 0.88), crestLight * 0.26);

        // Rolling valley mist surging around cliff waist
        float mNoise = vn(vec2(x * 1.4 - uTime * 0.08, vUv.y * 4.5));
        float waistMist = (1.0 - smoothstep(0.08, 0.56, vUv.y)) * (0.48 + 0.52 * mNoise);
        vec3 mistCol = mix(uFogColor * 0.88, vec3(0.76, 0.81, 0.85), 0.40 + 0.18 * uMorningMix);
        vec3 col = mix(rock, mistCol, clamp(waistMist * 0.86, 0.0, 0.92));
        col = mix(col, uFogColor, ${fogMix.toFixed(2)});
        gl_FragColor = vec4(col, mask * edgeFade * ${opacity.toFixed(2)});
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

const nearCliffMat = makeCraggyCliffMat({ seed: 1.4, baseColA: '0.14, 0.24, 0.33', baseColB: '0.20, 0.32, 0.42', fogMix: 0.22, opacity: 0.64 });
const nearCliffL = new THREE.Mesh(new THREE.PlaneGeometry(110, 32), nearCliffMat);
nearCliffL.position.set(-34.5, 6.4, -38.0);
nearCliffL.rotation.y = Math.PI / 2 - 0.08;
nearCliffL.renderOrder = -3;
scene.add(nearCliffL);
mountainMats.push(nearCliffMat);

const midCliffMat = makeCraggyCliffMat({ seed: 5.7, baseColA: '0.24, 0.36, 0.47', baseColB: '0.32, 0.44, 0.55', fogMix: 0.34, opacity: 0.58 });
const midCliffL = new THREE.Mesh(new THREE.PlaneGeometry(148, 46), midCliffMat);
midCliffL.position.set(-54.0, 12.2, -56.0);
midCliffL.rotation.y = Math.PI / 2 - 0.05;
midCliffL.renderOrder = -3;
scene.add(midCliffL);
mountainMats.push(midCliffMat);

let xianshanPanoramaMat = null;
const distantPeakPhotos = [];
let distantPhotosLoaded = false;
const deferredEnvTexLoader = new THREE.TextureLoader();
const blankPeakTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
blankPeakTex.needsUpdate = true;
// Permanent Real-Photography Distant Wudang Mountain Vistas (常驻远山实景层 · renderOrder = -2，严控远近层级!)
if (typeof loadTex === 'function') {
  const makeDistantPeakPhotoMat = (opacity = 0.84) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: blankPeakTex },
      uTime: { value: 0 }, uFogColor: { value: fogAct1.clone() },
      uMorningMix: { value: 0 }, uDawnMix: { value: 0 }, uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uFogColor;
      uniform float uMorningMix; uniform float uDawnMix; uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec4 smp = texture2D(uMap, vUv);
        if (smp.a < 0.01) discard;
        vec3 tex = smp.rgb;
        float ex = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
        float ey = smoothstep(0.0, 0.26, vUv.y) * smoothstep(0.0, 0.30, 1.0 - vUv.y);
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        float sat = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));
        // Soft optical sky-keying melts upper photo sky seamlessly into real 3D sky dome
        float skyKey = smoothstep(0.54, 0.86, lum) * (1.0 - smoothstep(0.08, 0.28, sat)) * smoothstep(0.46, 0.78, vUv.y);
        float alpha = ex * ey * (1.0 - skyKey * 0.82) * uOpacity;
        if (alpha < 0.008) discard;
        // True distant aerial perspective haze so far peaks recede gracefully behind mid clouds & foreground master/gliders!
        vec3 tinted = tex * mix(vec3(0.86, 0.92, 0.98), vec3(0.95, 0.94, 0.92), uMorningMix);
        vec3 col = mix(tinted, uFogColor, 0.34 - 0.08 * smoothstep(0.25, 0.72, vUv.y));
        col = mix(col, col * vec3(1.06, 0.94, 0.82), uDawnMix * 0.45);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  for (const [url, px, py, pz, pw, ph, rotY, op, isXianshan, actTier] of [
    ['/real_v7/official/wudang_xianshan_panorama.webp', -62.0, 9.5, -52.0, 78, 30, 1.18, 0.48, true, 1],
    ['/real_v7/official/dayue_taihe_cloudsea.webp',     -40.0, TERRACE2_Y + 9.4, -92.0, 64, 30, 1.12, 0.80, false, 2],
    ['/real_v7/photos_extra/liuzr_wd_12.webp',          -44.0, TERRACE2_Y + 8.0, -64.0, 58, 28, 1.24, 0.72, false, 2]
  ]) {
    const pMat = makeDistantPeakPhotoMat(op);
    if (isXianshan) xianshanPanoramaMat = pMat;
    const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pMat);
    pMesh.position.set(px, py, pz);
    pMesh.rotation.y = rotY;
    pMesh.renderOrder = -2;
    scene.add(pMesh);
    mountainMats.push(pMat);
    distantPeakPhotos.push({ mat: pMat, url, baseOpacity: op, isXianshan, actTier, loaded: false });
  }
}

function ensureDistantPeakPhotos(maxTier = 1) {
  for (const dp of distantPeakPhotos) {
    if (dp.loaded || dp.actTier > maxTier) continue;
    dp.loaded = true;
    const t = deferredEnvTexLoader.load(dp.url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    dp.mat.uniforms.uMap.value = t;
  }
}

let taijiFadeCur = 0;
function setTaijiInspectFade(mix, dt = 0.05) {
  const target = THREE.MathUtils.clamp(Number(mix) || 0, 0, 1);
  taijiFadeCur = THREE.MathUtils.damp(taijiFadeCur, target, 4.0, dt);
  for (const dp of distantPeakPhotos) {
    dp.mat.uniforms.uOpacity.value = dp.baseOpacity * (1.0 - taijiFadeCur * (dp.isXianshan ? 0.92 : 0.38));
  }
}

// Living Domain-Warped Rolling Left Canyon Cloud-Sea Strata (翻腾的左侧云海浪带，彻底告别空荡假雾!)
function makeRollingCloudSeaMat({ speed = 0.055, scaleX = 5.2, scaleY = 2.6, seed = 0.0, opacity = 0.78 }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFogColor: { value: fogAct1.clone() }, uMorningMix: { value: 0 }, uDawnMix: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uFogColor; uniform float uMorningMix; uniform float uDawnMix;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.52;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.04 + vec2(2.3, 5.1); a *= 0.48; }
        return v;
      }
      void main() {
        vec2 p = vec2(vUv.x * ${scaleX.toFixed(2)} + ${seed.toFixed(2)} - uTime * ${speed.toFixed(4)}, vUv.y * ${scaleY.toFixed(2)});
        // Domain-warped churning sea-of-clouds billows (real rolling cloud motion!)
        vec2 q = vec2(fbm(p + vec2(0.0, uTime * 0.015)), fbm(p + vec2(3.7, -uTime * 0.012)));
        float n = fbm(p + q * 1.45);
        float billow = smoothstep(0.24, 0.78, n);

        // Undulating upper cloud-wave crest so top silhouette rolls like real alpine clouds
        float crestLine = 0.62 + 0.24 * sin(vUv.x * 12.0 - uTime * 0.22 + ${seed.toFixed(2)}) + 0.14 * (q.x - 0.5);
        float vertMask = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(crestLine - 0.16, crestLine + 0.10, vUv.y));
        float edgeMask = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float alpha = billow * vertMask * edgeMask * ${opacity.toFixed(2)};
        if (alpha < 0.008) discard;

        // 3D cloud-volume lighting: cool slate-indigo underside trough -> sunlit silver-cream cloud crest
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
    `
  });
}

// 5 staggered rolling volumetric cloud-sea strata across Act 1, Cloud Bridge, Terrace 2 & Act 3 Nanyan chasm!
const rollingCloudEntries = [];
for (const [cx, cy, cz, cw, ch, rotX, rotY, speed, scX, seed, op] of [
  [-15.2, 0.8,  -28.0, 74, 9.5,  -0.22, Math.PI / 2 - 0.06, 0.075, 5.4, 0.4, 0.76],
  [-22.5, 2.4,  -38.0, 96, 13.5, -0.14, Math.PI / 2 - 0.05, 0.052, 6.2, 2.7, 0.70],
  [-14.5, 4.4,  -84.0, 62, 10.5, -0.18, Math.PI / 2 - 0.05, 0.068, 4.8, 5.1, 0.72],
  [-19.5, TERRACE3_Y + 0.4, -142.0, 68, 12.0, -0.20, Math.PI / 2 - 0.04, 0.072, 5.2, 8.3, 0.72],
  [-28.5, TERRACE3_Y + 3.2, -146.0, 92, 16.0, -0.12, Math.PI / 2 - 0.04, 0.046, 6.0, 11.4, 0.66]
]) {
  const cMat = makeRollingCloudSeaMat({ speed, scaleX: scX, scaleY: 2.5, seed, opacity: op });
  const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), cMat);
  cMesh.position.set(cx, cy, cz);
  cMesh.rotation.set(rotX, rotY, 0);
  cMesh.renderOrder = 1;
  scene.add(cMesh);
  mountainMats.push(cMat);
  rollingCloudEntries.push({ mesh: cMesh, cz });
}

// Interactive Cursor-Pushed Floating Pine Needles & Ginkgo Leaves (water-surface drift physics)
function makeLeafTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Crisp minimalist golden-amber ginkgo fan leaf (vector botanical silhouette)
  ctx.save();
  ctx.translate(64, 72);
  ctx.fillStyle = '#c89b4f';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.bezierCurveTo(-10, 10, -46, -6, -42, -32);
  ctx.quadraticCurveTo(-20, -48, -3, -24);
  ctx.quadraticCurveTo(0, -18, 3, -24);
  ctx.quadraticCurveTo(20, -48, 42, -32);
  ctx.bezierCurveTo(46, -6, 10, 10, 0, 26);
  ctx.closePath();
  ctx.fill();
  // Subtle leaf veins & dark stem
  ctx.strokeStyle = 'rgba(72, 46, 16, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 24); ctx.lineTo(0, 44);
  ctx.moveTo(0, 18); ctx.lineTo(-22, -22);
  ctx.moveTo(0, 18); ctx.lineTo(22, -22);
  ctx.moveTo(0, 18); ctx.lineTo(-10, -28);
  ctx.moveTo(0, 18); ctx.lineTo(10, -28);
  ctx.stroke();
  ctx.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const leafTex = makeLeafTexture();
const leafMat = new THREE.MeshBasicMaterial({
  map: leafTex,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
  side: THREE.DoubleSide
});
const floatingLeaves = [];
const leafGeo = new THREE.PlaneGeometry(0.34, 0.34);
// 18 leaves gently drifting across Terrace 1 mirror pool, 10 across Terrace 2 elevated pool!
for (let i = 0; i < 28; i++) {
  const isUpper = i >= 18;
  const x = isUpper
    ? (Math.sin(i * 4.7) * 3.2)
    : (-2.8 + ((i * 1.73) % 1) * 6.8);
  const z = isUpper
    ? (-70.5 - ((i - 18) * 2.6))
    : (-5.5 - (i * 2.35));
  const y = (isUpper ? TERRACE2_Y : TERRACE1_Y) + 0.016;
  const sc = 0.72 + ((i * 0.37) % 0.65);
  const mesh = new THREE.Mesh(leafGeo, leafMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = (i * 1.9) % (Math.PI * 2);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(sc);
  scene.add(mesh);
  floatingLeaves.push({
    mesh,
    isUpper,
    homeX: x,
    homeZ: z,
    vx: 0,
    vz: 0,
    angV: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.025),
    ph: i * 1.37
  });
}

// 160 ultra-delicate golden-mist atmospheric dust motes drifting across terraces & ascending steps!
const MOTE_COUNT = isMobile ? 80 : 160;
const motePos = new Float32Array(MOTE_COUNT * 3);
const motePhase = new Float32Array(MOTE_COUNT);
for (let i = 0; i < MOTE_COUNT; i++) {
  const z = 2.0 - Math.random() * 100.0;
  const baseY = z < -64 ? TERRACE2_Y : (z < -50 ? TERRACE2_Y * ((-50 - z) / 14) : 0);
  motePos[i * 3] = (Math.random() - 0.5) * 11.5;
  motePos[i * 3 + 1] = baseY + 0.35 + Math.random() * 4.6;
  motePos[i * 3 + 2] = z;
  motePhase[i] = Math.random() * 6.283;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 }, uPixelRatio: { value: curDpr } },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime; uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.x += sin(uTime * 0.28 + aPhase) * 0.35;
      p.y += mod(uTime * 0.09 + aPhase * 0.3, 1.4) - 0.7;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = max(-mv.z, 1.0);
      gl_PointSize = clamp((24.0 * uPixelRatio) / dist, 1.5, 6.5);
      vAlpha = (0.30 + 0.26 * sin(uTime * 0.9 + aPhase * 2.0)) * (1.0 - smoothstep(18.0, 52.0, dist));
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
      float soft = exp(-r * r * 14.0);
      vec3 col = mix(vec3(0.84, 0.74, 0.56), vec3(0.96, 0.88, 0.70), uMorningMix);
      gl_FragColor = vec4(col, soft * vAlpha * 0.65);
    }
  `
});
const mistMotes = new THREE.Points(moteGeo, moteMat);
scene.add(mistMotes);

// REAL Photographic Drifting Sunlit Mountain Cloud Sprites (fresh ShaderMaterial per sprite -> ZERO Texture.clone warning!)
function makeCloudSheetMat(tex, opacity = 0.52) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uMorningMix: { value: 0.0 },
      uOpacity: { value: opacity }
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
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uMorningMix;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vec4 s = texture2D(uMap, vUv);
        if (s.a < 0.015) discard;
        // Soft near-camera fade & corridor clearance so valley clouds never bleed across walkable gallery lanes!
        float camDist = length(cameraPosition - vW);
        float nearFade = smoothstep(4.5, 13.0, camDist);
        float corrClear = smoothstep(6.2, 8.8, abs(vW.x));
        // Sunlit silver-cream crown + cool azure-slate cloud underside (linear RGB)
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
    `
  });
}

const cloudSheets = [];
// Placed strictly outside the open valley corridor boundary (|x| - width/2 >= 7.5m -> ZERO cloud-through-wall!)
const cloudConfigs = [
  [-18.5, 1.4, -12, 20, 8.2, 0, 0.56],
  [-21.0, 3.2, -24, 24, 10.2, 1, 0.54],
  [-23.5, 4.0, -36, 28, 11.4, 2, 0.56],
  [-20.5, 1.8, -46, 24, 8.8, 3, 0.54],
  [-18.0, 1.0, -51, 16, 4.6, 3, 0.44],
  [ 16.5, 1.4, -55, 15, 5.0, 0, 0.42],
  [-22.0, 5.0, -64, 24, 9.2, 2, 0.50],
  [-24.0, 5.8, -86, 28, 10.8, 0, 0.48]
];
for (const [cx, cy, cz, cw, ch, texIdx, op] of cloudConfigs) {
  const mat = makeCloudSheetMat(cloudPuffTexs[texIdx % cloudPuffTexs.length], op);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mat);
  m.position.set(cx, cy, cz);
  scene.add(m);
  cloudSheets.push({ mesh: m, mat, baseX: cx, ph: cz * 0.13 });
}

function smooth01(val, edge0, edge1) {
  const x = THREE.MathUtils.clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

function update3DLightCurtains({ t, dt, gateActive, camera, raycaster, mouseNdc, mouseSmooth, archPortalMat, archPortalMesh, state = null, reducedMotion = false }) {
  const gateTarget = gateActive ? 1 : 0;
  curtainWordGate = reducedMotion
    ? gateTarget
    : (gateTarget ? Math.min(1, curtainWordGate + dt / 0.9) : Math.max(0, curtainWordGate - dt / 0.35));

  const aspectScale = Math.min(1.0, camera.aspect / 1.48) * (camera.aspect < 1 ? 1.38 : 1.0);
  raycaster.setFromCamera(mouseNdc, camera);

  for (const c of curtainEntries) {
    c.mesh.scale.setScalar(aspectScale * (c.scale || 1.0));
    const dist = camera.position.z - c.z; // positive when camera is in front of curtain (approaching)
    const rev = 1.0 - smooth01(dist, c.inNear, c.inFar);
    const rawDis = THREE.MathUtils.clamp((c.outFar - dist) / (c.outFar - c.outNear), 0, 1);

    // Smooth rate-limited dissolve progression; snap immediately when camera teleports past curtain or reduced-motion!
    const riseDiv = c.snappyDissolve ? 0.34 : 0.55;
    const fallDiv = c.snappyDissolve ? 0.45 : 0.85;
    if (dist < 0.0 || reducedMotion) c.ov = rawDis;
    else c.ov = rawDis > c.ov ? Math.min(rawDis, c.ov + dt / riseDiv) : Math.max(rawDis, c.ov - dt / fallDiv);
    const dis = c.ov * c.ov * (3.0 - 2.0 * c.ov);

    // Gently rides slightly ahead during dissolve so strokes disperse cleanly before camera clipping
    c.mesh.position.z = Math.min(c.z, camera.position.z - (c.outFar - c.ov * (c.outFar - c.outNear)));
    // Rises smoothly out of the mirror water as mist condenses into calligraphy
    c.mesh.position.y = c.baseY - (1.0 - rev) * (1.0 - rev) * 0.85 + (reducedMotion ? 0.0 : Math.sin(t * 0.85 + c.idx * 1.4) * 0.04);

    // Subtle weightless 3D silk tilt following cursor NDC (frozen under reduced-motion)
    c.tx = reducedMotion ? 0 : THREE.MathUtils.damp(c.tx, mouseSmooth.x, 3.2, dt);
    c.ty = reducedMotion ? 0 : THREE.MathUtils.damp(c.ty, mouseSmooth.y, 3.2, dt);
    c.mesh.rotation.set(-c.ty * 0.055, c.tx * 0.095, 0);

    const vis = curtainWordGate > 0.005 && rev > 0.003 && dis < 0.995 && dist > -3.0;
    c.mesh.visible = vis;

    const u = c.mat.uniforms;
    u.uTime.value = reducedMotion ? 0.0 : t;
    u.uReveal.value = rev;
    u.uDissolve.value = dis;
    const disFade = c.snappyDissolve ? (1.0 - dis * 0.85) : (1.0 - dis * 0.35);
    u.uOpacity.value = Math.min(1.0, rev * 5.5) * disFade * (curtainWordGate * curtainWordGate);
    c.visAlpha = vis ? (u.uOpacity.value * (1.0 - dis)) : 0.0;

    if (vis) {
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
  }
  if (state) {
    const act2C = curtainEntries.find((c) => c.id === 'act2_zixiao');
    const act4C = curtainEntries.find((c) => c.id === 'act4_summit');
    state.act2CurtainVis = act2C ? (act2C.visAlpha || 0.0) : 0.0;
    state.act4CurtainVis = act4C ? (act4C.visAlpha || 0.0) : 0.0;
  }

  // Update Arched Cloud-Light Portal Curtain inside Zixiao Archway (z = -66.56)
  const archDist = camera.position.z - (STAIR_Z1 - 0.36); // >0 approaching from Terrace 1 / Cloud Bridge
  const archOpen = 1.0 - smooth01(archDist, 1.6, 10.5);
  archPortalMat.uniforms.uTime.value = t;
  archPortalMat.uniforms.uOpen.value = archOpen;
  archPortalMesh.visible = archOpen < 0.992 && archDist > -0.6;
  // Visibility-gate rolling cloud-sea strata to active valley range (culls heavy 12-octave FBM planes in Act 4!)
  const camZ = camera.position.z;
  for (const rc of rollingCloudEntries) {
    rc.mesh.visible = Math.abs(camZ - rc.cz) < 92.0;
  }
}

let leavesWereVisible = true;
function updateFloatingLeaves({ t, dt, activeTIdx, cursorWorld, camera, vel }) {
  const showLeaves = activeTIdx <= 2;
  if (!showLeaves) {
    if (leavesWereVisible) {
      leavesWereVisible = false;
      for (const lf of floatingLeaves) lf.mesh.visible = false;
    }
    return;
  }
  if (!leavesWereVisible) {
    leavesWereVisible = true;
    for (const lf of floatingLeaves) lf.mesh.visible = true;
  }
  for (const lf of floatingLeaves) {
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
    const tz = lf.homeZ + Math.cos(t * 0.22 + lf.ph) * 0.20;
    lf.vx += (tx - p.x) * 0.35 * dt;
    lf.vz += (tz - p.z) * 0.35 * dt;
    lf.vx *= Math.exp(-dt * 2.4);
    lf.vz *= Math.exp(-dt * 2.4);
    p.x += lf.vx * dt;
    p.z += lf.vz * dt;
    lf.mesh.rotation.z += lf.angV * dt + (lf.vx - lf.vz) * 0.35 * dt;
  }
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
    update3DLightCurtains,
    updateFloatingLeaves
  };
}
