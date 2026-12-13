/**
 * Summit 3D Volumetric Starfall, Dual-Phase Converging Stardust Vortex & Dawn-Break Crown Burst
 * (#32 Anime Rework — Style A 清冷仙侠空灵 -> 破晓鎏金大反转).
 *
 * Choreographed across the wide-open 85.5%–99.0% Tianzhu Sky-Mirror arc:
 *  - 85.5%–88.2%: Northern Seven Mansions star-vein charge -> 3D dual-star comet slashing into 44m mirror
 *  - 88.2%      : Anamorphic impact light pillar & frost-cyan shockwave at pool center (0, 16, -218.8)
 *  - 88.2%–92.2%: 108 frost-cyan stardust spirits rising across the 44m pool + ethereal Feishu ribbon
 *  - 92.2%–96.4%: All 108 stardust spirits swirl inward in a 3D golden spiral straight into the Golden
 *                 Hall ridge & Xuanwu heart (0, 22.8, -231) as a soft dawn-break crown blooms behind the roof!
 */
export function createSummitStarfall({ THREE, scene, cloudIp, landing }) {
  const root = new THREE.Group();
  root.name = 'SummitAnimeStarfall';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const lerp = THREE.MathUtils.lerp;

  /* --------------------------------------------------------------------------
     1. NORTHERN SEVEN MANSIONS STAR-VEIN PULSE (玄武七宿星脉微光)
     -------------------------------------------------------------------------- */
  const VEIN_COUNT = 7;
  const veinPositions = new Float32Array(VEIN_COUNT * 3);
  const veinProgress = new Float32Array(VEIN_COUNT);
  for (let i = 0; i < VEIN_COUNT; i++) veinProgress[i] = i / (VEIN_COUNT - 1);
  const veinGeo = new THREE.BufferGeometry();
  veinGeo.setAttribute('position', new THREE.BufferAttribute(veinPositions, 3));
  veinGeo.setAttribute('aFrac', new THREE.BufferAttribute(veinProgress, 1));
  const veinMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute float aFrac;
      varying float vFrac;
      void main() {
        vFrac = aFrac;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      varying float vFrac;
      void main() {
        float distCenter = abs(vFrac - 0.54);
        float wave = exp(-pow((distCenter - (1.0 - uPulse) * 0.65) * 7.5, 2.0));
        float baseLine = 0.30 + 0.70 * wave;
        float shimmer = 0.85 + 0.15 * sin(uTime * 5.0 + vFrac * 18.0);
        vec3 col = mix(vec3(0.62, 0.89, 1.0), vec3(0.97, 0.91, 0.72), wave * 0.55);
        float a = baseLine * shimmer * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const veinLine = new THREE.Line(veinGeo, veinMat);
  veinLine.frustumCulled = false;
  veinLine.renderOrder = 10;
  root.add(veinLine);

  /* --------------------------------------------------------------------------
     2. 3D CURVED METEOR RIBBON TRAIL + ANAMORPHIC STARBURST HEAD
     -------------------------------------------------------------------------- */
  const RIBBON_SEGS = 34;
  const ribbonPos = new Float32Array((RIBBON_SEGS + 1) * 2 * 3);
  const ribbonUv = new Float32Array((RIBBON_SEGS + 1) * 2 * 2);
  const ribbonIdx = [];
  for (let i = 0; i <= RIBBON_SEGS; i++) {
    const f = i / RIBBON_SEGS;
    ribbonUv[i * 4 + 0] = f; ribbonUv[i * 4 + 1] = 0;
    ribbonUv[i * 4 + 2] = f; ribbonUv[i * 4 + 3] = 1;
    if (i < RIBBON_SEGS) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      ribbonIdx.push(a, b, c, b, d, c);
    }
  }
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUv, 2));
  ribbonGeo.setIndex(ribbonIdx);
  const ribbonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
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
      varying vec2 vUv;
      void main() {
        float along = vUv.x;
        float across = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-across * across * 9.5);
        float halo = exp(-across * across * 2.2) * 0.42;
        float flow = 0.78 + 0.22 * sin(along * 26.0 - uTime * 11.0 + across * 3.0);
        float headBoost = smoothstep(0.0, 0.92, along);
        float tailFade = smoothstep(0.0, 0.32, along) * (1.0 - smoothstep(0.96, 1.0, along) * 0.25);
        vec3 cyanCol = vec3(0.46, 0.89, 1.0);
        vec3 goldEdge = vec3(0.96, 0.85, 0.56);
        vec3 col = mix(goldEdge, cyanCol, smoothstep(0.10, 0.86, along));
        col = mix(col, vec3(1.0, 0.99, 0.97), core * headBoost * 0.90);
        float a = (core * 1.15 + halo * 1.15) * tailFade * flow * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 11;
  root.add(ribbonMesh);

  const starHeadMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPinch: { value: 0 } },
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
      uniform float uPinch;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        float core = exp(-r * r * 28.0);
        float halo = exp(-r * r * 5.2) * 0.58;
        float anamH = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * (2.6 - uPinch * 1.1)) * (0.68 + 0.35 * uPinch);
        float anamV = exp(-abs(c.x) * 32.0) * exp(-abs(c.y) * 4.4) * 0.42;
        float diag = exp(-abs(c.x - c.y) * 24.0) * exp(-r * 5.5) * 0.20 + exp(-abs(c.x + c.y) * 24.0) * exp(-r * 5.5) * 0.20;
        float pulse = 0.92 + 0.08 * sin(uTime * 14.0);
        vec3 col = mix(vec3(0.74, 0.93, 1.0), vec3(0.98, 0.92, 0.76), clamp(anamH * 0.5 + uPinch * 0.35, 0.0, 1.0));
        col = mix(col, vec3(1.0), clamp(core * 1.15, 0.0, 1.0));
        float a = clamp((core * 1.35 + halo + anamH + anamV + diag) * pulse, 0.0, 1.35) * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const starHeadMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), starHeadMat);
  starHeadMesh.renderOrder = 12;
  root.add(starHeadMesh);

  /* --------------------------------------------------------------------------
     3. IMPACT ANAMORPHIC PILLAR & DAWN-BREAK GOLDEN CROWN BURST
     -------------------------------------------------------------------------- */
  const impactMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uAge: { value: 9.0 }, uIntensity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAge;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0 || uIntensity < 0.004) discard;
        float pinch = exp(-uAge * 6.5);
        float core = exp(-r * r * (16.0 - 9.0 * min(1.0, uAge))) * (1.25 * pinch + 0.45 * exp(-uAge * 2.1));
        float flareH = exp(-abs(c.y) * 22.0) * exp(-abs(c.x) * 1.6) * (0.95 * pinch + 0.25 * exp(-uAge * 2.6));
        float pillar = exp(-abs(c.x) * 14.0) * smoothstep(-0.18, 0.14, c.y) * exp(-max(0.0, c.y) * 2.2) * 0.62 * exp(-uAge * 1.85);
        float baseFeather = smoothstep(-0.92, -0.24, c.y);
        vec3 col = mix(vec3(0.75, 0.94, 1.0), vec3(0.96, 0.89, 0.70), 0.35 + 0.45 * pinch);
        col = mix(col, vec3(1.0), clamp(core * 0.9, 0.0, 1.0));
        float a = clamp(core + flareH + pillar, 0.0, 1.25) * baseFeather * uIntensity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 9.5), impactMat);
  impactMesh.position.set(landing.x, landing.y + 1.9, landing.z);
  impactMesh.renderOrder = 12;
  root.add(impactMesh);

  // Soft molten-gold sunrise crown burst blooming behind Golden Hall roof ridge as memory stardust ignites dawn!
  const dawnBurstMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        if (uStrength < 0.004) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        float ang = atan(c.y, c.x);
        float rays = 0.62 + 0.38 * pow(0.5 + 0.5 * sin(ang * 9.0 + uTime * 0.35), 2.0)
          * (0.65 + 0.35 * sin(ang * 5.0 - uTime * 0.22));
        float core = exp(-r * r * 6.5) * 0.72;
        float halo = exp(-r * r * 2.2) * rays * 0.46;
        float horiz = exp(-abs(c.y) * 9.5) * exp(-abs(c.x) * 1.45) * 0.34;
        float edge = 1.0 - smoothstep(0.72, 1.0, r);
        vec3 col = mix(vec3(1.0, 0.84, 0.48), vec3(1.0, 0.96, 0.84), clamp(core * 1.15, 0.0, 1.0));
        float a = clamp((core + halo + horiz) * edge * uStrength, 0.0, 0.62);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const dawnBurstMesh = new THREE.Mesh(new THREE.PlaneGeometry(32.0, 21.0), dawnBurstMat);
  dawnBurstMesh.position.set(0.0, 22.8, -234.2);
  dawnBurstMesh.renderOrder = 7;
  dawnBurstMesh.visible = false;
  root.add(dawnBurstMesh);

  /* --------------------------------------------------------------------------
     4. 108 DUAL-PHASE STARDUST SPIRITS (RISING -> 3D GOLDEN CONVERGE VORTEX!)
     -------------------------------------------------------------------------- */
  const RISE_COUNT = 108;
  const riseBase = new Float32Array(RISE_COUNT * 3);
  const riseSeed = new Float32Array(RISE_COUNT * 3); // x: phase, y: speed, z: size
  for (let i = 0; i < RISE_COUNT; i++) {
    const frac = (i + 0.5) / RISE_COUNT;
    const rad = 0.8 + Math.sqrt(frac) * 18.8;
    const ang = i * 2.3999632 + (i % 7) * 0.14;
    riseBase[i * 3 + 0] = landing.x + Math.cos(ang) * rad * 0.96;
    riseBase[i * 3 + 1] = landing.y + 0.12;
    riseBase[i * 3 + 2] = Math.min(-191.0, Math.max(-227.6, landing.z + Math.sin(ang) * rad * 0.76 + 3.2));
    riseSeed[i * 3 + 0] = (i * 0.731) % 1.0;
    riseSeed[i * 3 + 1] = 0.48 + ((i * 19) % 13) * 0.045;
    riseSeed[i * 3 + 2] = 0.68 + ((i * 11) % 7) * 0.16;
  }
  const riseGeo = new THREE.BufferGeometry();
  riseGeo.setAttribute('position', new THREE.BufferAttribute(riseBase, 3));
  riseGeo.setAttribute('aSeed', new THREE.BufferAttribute(riseSeed, 3));
  const riseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSweepR: { value: 0 },
      uConverge: { value: 0 },
      uTarget: { value: new THREE.Vector3(0.0, 22.8, -231.0) },
      uLanding: { value: new THREE.Vector2(landing.x, landing.z) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.8) }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uSweepR;
      uniform float uConverge;
      uniform vec3 uTarget;
      uniform vec2 uLanding;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vGold;
      varying float vConv;
      void main() {
        float dist = length(position.xz - uLanding);
        float unlocked = smoothstep(dist - 1.5, dist + 2.2, uSweepR);
        float life = fract(aSeed.x + uTime * 0.095 * aSeed.y);
        vec3 rp = position;
        rp.y += life * (6.2 + aSeed.z * 3.0);
        rp.x += sin(uTime * 0.72 + aSeed.x * 31.4 + life * 4.5) * (0.28 + life * 0.45);
        rp.z += cos(uTime * 0.58 + aSeed.x * 23.1 + life * 3.8) * (0.24 + life * 0.35);

        // Phase B (92.2%->96.4%): 3D inward spiral vortex pouring memory stardust into Golden Hall & Xuanwu!
        float conv = clamp(uConverge, 0.0, 1.0);
        float stagger = aSeed.x * 0.32;
        float localC = smoothstep(stagger, stagger + 0.68, conv);
        float spiralE = localC * localC * (3.0 - 2.0 * localC);
        vec3 toCenter = rp - uTarget;
        float dirSign = aSeed.x > 0.5 ? 1.0 : -1.0;
        float spinAng = spiralE * (2.5 + aSeed.y * 1.9) * dirSign;
        float cs = cos(spinAng), sn = sin(spinAng);
        vec3 swirled = vec3(
          toCenter.x * cs - toCenter.z * sn,
          toCenter.y + sin(spiralE * 3.14159) * (2.2 + aSeed.z * 1.3),
          toCenter.x * sn + toCenter.z * cs
        );
        vec3 p = uTarget + swirled * (1.0 - spiralE * 0.94);

        float riseFade = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.68, 1.0, life));
        float convFade = (0.38 + 0.62 * riseFade) * (1.0 - smoothstep(0.84, 1.0, spiralE));
        float fade = mix(riseFade, convFade, smoothstep(0.0, 0.25, conv));
        float twinkle = 0.66 + 0.34 * sin(uTime * (3.8 + conv * 3.2) + aSeed.x * 50.0);
        vAlpha = max(unlocked, smoothstep(0.05, 0.25, conv)) * fade * twinkle;
        vGold = fract(aSeed.x * 7.13);
        vConv = spiralE;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float boost = 1.0 + sin(spiralE * 3.14159) * 1.55;
        gl_PointSize = clamp((38.0 * aSeed.z * boost * uPixelRatio) / max(-mv.z, 1.2), 4.0, 28.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      varying float vGold;
      varying float vConv;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float core = exp(-r * r * 30.0) * 1.25;
        float halo = exp(-r * r * 7.5) * 0.62;
        vec3 frostCol = mix(vec3(0.74, 0.94, 1.0), vec3(0.95, 0.85, 0.62), smoothstep(0.55, 0.95, vGold));
        vec3 moltenGold = vec3(1.0, 0.88, 0.48);
        vec3 col = mix(frostCol, moltenGold, clamp(vConv * 1.15, 0.0, 1.0));
        col = mix(col, vec3(1.0), clamp(core * 0.9, 0.0, 1.0));
        float a = clamp((core + halo) * vAlpha * uOpacity, 0.0, 1.15);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const risePoints = new THREE.Points(riseGeo, riseMat);
  risePoints.frustumCulled = false;
  risePoints.renderOrder = 10;
  root.add(risePoints);

  // Meteor wake embers (44 drifting stardust sparkles trailing behind the starfall arc)
  const EMBER_COUNT = 44;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberLife = new Float32Array(EMBER_COUNT);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aLife', new THREE.BufferAttribute(emberLife, 1));
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.8) } },
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((20.0 * (0.45 + 0.55 * aLife) * uPixelRatio) / max(-mv.z, 1.0), 2.0, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vLife;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float g = exp(-r * r * 24.0);
        vec3 col = mix(vec3(0.95, 0.84, 0.60), vec3(0.84, 0.96, 1.0), vLife);
        float a = g * vLife * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.renderOrder = 11;
  root.add(emberPoints);

  /* --------------------------------------------------------------------------
     5. ETHEREAL FEISHU LUMINOUS INK-SPIRIT RIBBON (灵鼯掠水流光)
     -------------------------------------------------------------------------- */
  const FEISHU_SEGS = 26;
  const feishuPos = new Float32Array((FEISHU_SEGS + 1) * 2 * 3);
  const feishuUv = new Float32Array((FEISHU_SEGS + 1) * 2 * 2);
  const feishuIdx = [];
  for (let i = 0; i <= FEISHU_SEGS; i++) {
    const f = i / FEISHU_SEGS;
    feishuUv[i * 4 + 0] = f; feishuUv[i * 4 + 1] = 0;
    feishuUv[i * 4 + 2] = f; feishuUv[i * 4 + 3] = 1;
    if (i < FEISHU_SEGS) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      feishuIdx.push(a, b, c, b, d, c);
    }
  }
  const feishuGeo = new THREE.BufferGeometry();
  feishuGeo.setAttribute('position', new THREE.BufferAttribute(feishuPos, 3));
  feishuGeo.setAttribute('uv', new THREE.BufferAttribute(feishuUv, 2));
  feishuGeo.setIndex(feishuIdx);
  const feishuMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float along = vUv.x;
        float across = abs(vUv.y - 0.5) * 2.0;
        float wing = exp(-across * across * 6.5);
        float taper = smoothstep(0.0, 0.35, along) * (1.0 - smoothstep(0.86, 1.0, along) * 0.4);
        float wave = 0.72 + 0.28 * sin(along * 18.0 - uTime * 8.5);
        vec3 col = mix(vec3(0.68, 0.91, 0.98), vec3(0.95, 0.85, 0.62), smoothstep(0.55, 1.0, along));
        float a = wing * taper * wave * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const feishuMesh = new THREE.Mesh(feishuGeo, feishuMat);
  feishuMesh.frustumCulled = false;
  feishuMesh.renderOrder = 11;
  feishuMesh.visible = false;
  root.add(feishuMesh);

  /* --------------------------------------------------------------------------
     6. TWIN 3D CONVERGING MEMORY-TO-DAWN LIGHT STREAMS (忆化星河归金殿 · 92.0%–96.0%)
     -------------------------------------------------------------------------- */
  const CONV_SEGS = 28;
  function makeConvergeRibbon() {
    const pos = new Float32Array((CONV_SEGS + 1) * 2 * 3);
    const uv = new Float32Array((CONV_SEGS + 1) * 2 * 2);
    const idx = [];
    for (let i = 0; i <= CONV_SEGS; i++) {
      const f = i / CONV_SEGS;
      uv[i * 4 + 0] = f; uv[i * 4 + 1] = 0;
      uv[i * 4 + 2] = f; uv[i * 4 + 3] = 1;
      if (i < CONV_SEGS) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float along = vUv.x;
          float across = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-across * across * 8.0);
          float halo = exp(-across * across * 2.0) * 0.45;
          float taper = smoothstep(0.0, 0.28, along) * (1.0 - smoothstep(0.84, 1.0, along) * 0.35);
          float flow = 0.72 + 0.28 * sin(along * 22.0 - uTime * 9.5 + across * 2.5);
          vec3 frostCol = vec3(0.58, 0.90, 1.0);
          vec3 goldCol  = vec3(1.0, 0.86, 0.46);
          vec3 col = mix(frostCol, goldCol, smoothstep(0.15, 0.85, along));
          col = mix(col, vec3(1.0, 0.98, 0.90), core * smoothstep(0.3, 1.0, along) * 0.85);
          float a = (core * 1.15 + halo) * taper * flow * uOpacity;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    mesh.visible = false;
    root.add(mesh);
    return { geo, mat, mesh };
  }
  const convStreamL = makeConvergeRibbon();
  const convStreamR = makeConvergeRibbon();

  function evalConvergeArc(sideSign, u, t, out) {
    const inv = 1 - u;
    const sx = sideSign * 7.8, sy = 19.8, sz = -217.5;
    const cx = sideSign * 5.2, cy = 24.4 + Math.sin(t * 1.8 + sideSign) * 0.45, cz = -223.8;
    const ex = 0.0, ey = 23.0, ez = -231.0;
    out.set(
      inv * inv * sx + 2 * inv * u * cx + u * u * ex,
      inv * inv * sy + 2 * inv * u * cy + u * u * ey + Math.sin(u * Math.PI * 2.0) * 0.45,
      inv * inv * sz + 2 * inv * u * cz + u * u * ez
    );
    return out;
  }

  /* --------------------------------------------------------------------------
     TRAJECTORY HELPERS & PER-FRAME UPDATE
     -------------------------------------------------------------------------- */
  const p0 = new THREE.Vector3(2.8, 34.4, -245.5);
  const p1 = new THREE.Vector3(9.8, 25.4, -225.2);
  const p2 = new THREE.Vector3(landing.x, landing.y + 0.06, landing.z);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const tmpView = new THREE.Vector3();
  let sourceCaptured = false;
  let impactStartTime = -1;

  function evalArc(u, out) {
    const inv = 1 - u;
    out.set(
      inv * inv * p0.x + 2 * inv * u * p1.x + u * u * p2.x,
      inv * inv * p0.y + 2 * inv * u * p1.y + u * u * p2.y,
      inv * inv * p0.z + 2 * inv * u * p1.z + u * u * p2.z
    );
    return out;
  }

  function evalFeishu(u, t, out) {
    const ang = lerp(-0.74, 0.70, u);
    const r = 14.8 + Math.sin(u * Math.PI * 2.0) * 1.4;
    out.set(
      Math.sin(ang) * r,
      landing.y + 1.08 + Math.sin(u * Math.PI) * 1.75 + Math.sin(t * 3.1 + u * 8.0) * 0.14,
      -206.2 - Math.cos(ang) * r
    );
    return out;
  }

  function syncConstellation() {
    const pts = cloudIp?.starPoints;
    const posAttr = veinGeo.attributes.position;
    if (pts && pts.parent && pts.geometry?.attributes?.position) {
      pts.updateWorldMatrix(true, false);
      const src = pts.geometry.attributes.position;
      const count = Math.min(VEIN_COUNT, src.count);
      for (let i = 0; i < count; i++) {
        tmpA.fromBufferAttribute(src, i).applyMatrix4(pts.matrixWorld);
        posAttr.setXYZ(i, tmpA.x, tmpA.y, tmpA.z);
        if (i === 4 && !sourceCaptured) {
          p0.copy(tmpA);
          sourceCaptured = true;
        }
      }
    } else if (!sourceCaptured) {
      for (let i = 0; i < VEIN_COUNT; i++) {
        const f = i / (VEIN_COUNT - 1) - 0.5;
        posAttr.setXYZ(i, f * 20.5, 35.6 - f * f * 8.0, -246.2);
      }
      p0.set(3.4, 34.9, -246.0);
      sourceCaptured = true;
    }
    posAttr.needsUpdate = true;
  }

  function writeRibbon(geo, evalFn, uHead, tailLen, halfWidthHead, cameraPos, t, flutterAmp = 0.07) {
    const posAttr = geo.attributes.position;
    const uStart = Math.max(0, uHead - tailLen);
    const segs = (posAttr.count / 2) - 1;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const u = lerp(uStart, uHead, f);
      evalFn(u, tmpA);
      evalFn(Math.min(1, u + 0.012), tmpB);
      tmpTan.subVectors(tmpB, tmpA);
      if (tmpTan.lengthSq() < 1e-6) tmpTan.set(0, -1, 0);
      else tmpTan.normalize();
      tmpView.subVectors(cameraPos, tmpA).normalize();
      tmpSide.crossVectors(tmpTan, tmpView);
      if (tmpSide.lengthSq() < 1e-6) tmpSide.set(1, 0, 0);
      else tmpSide.normalize();
      const flutter = Math.sin(f * 10.0 - t * 6.5) * flutterAmp * (1 - f);
      const hw = halfWidthHead * (0.08 + 0.92 * Math.pow(f, 0.72));
      posAttr.setXYZ(i * 2 + 0, tmpA.x + tmpSide.x * (hw + flutter), tmpA.y + tmpSide.y * (hw + flutter), tmpA.z + tmpSide.z * (hw + flutter));
      posAttr.setXYZ(i * 2 + 1, tmpA.x - tmpSide.x * (hw - flutter), tmpA.y - tmpSide.y * (hw - flutter), tmpA.z - tmpSide.z * (hw - flutter));
    }
    posAttr.needsUpdate = true;
  }

  function reset() {
    sourceCaptured = false;
    impactStartTime = -1;
    root.visible = false;
  }

  function triggerImpact(t) {
    impactStartTime = t;
  }

  function update({ t, p, camera, show, saver, reduced, hasFeishu, sweepRadius }) {
    if (!show || reduced) {
      root.visible = false;
      return;
    }
    root.visible = true;
    syncConstellation();

    // 1. Northern Seven Mansions star-vein charge pulse (85.5% -> 88.2%)
    const veinOp = smooth(p, 0.855, 0.860) * (1 - smooth(p, 0.875, 0.884));
    veinLine.visible = veinOp > 0.005;
    if (veinLine.visible) {
      veinMat.uniforms.uTime.value = t;
      veinMat.uniforms.uPulse.value = smooth(p, 0.855, 0.870);
      veinMat.uniforms.uOpacity.value = veinOp * 0.78;
    }

    // 2. Volumetric 3D falling star + curved ribbon trail + drifting wake embers (85.7% -> 88.2%)
    const fallU = smooth(p, 0.857, 0.882);
    const starVis = smooth(p, 0.856, 0.861) * (1 - smooth(p, 0.881, 0.8845));
    const showMeteor = starVis > 0.004 && p <= 0.886;
    ribbonMesh.visible = showMeteor;
    starHeadMesh.visible = showMeteor;
    emberPoints.visible = showMeteor && !saver;
    if (showMeteor) {
      evalArc(fallU, tmpA);
      starHeadMesh.position.copy(tmpA);
      starHeadMesh.quaternion.copy(camera.quaternion);
      const headScale = 0.78 + 0.56 * Math.sin(Math.PI * fallU) + smooth(fallU, 0.85, 1.0) * 0.48;
      starHeadMesh.scale.setScalar(headScale);
      starHeadMat.uniforms.uTime.value = t;
      starHeadMat.uniforms.uOpacity.value = starVis;
      starHeadMat.uniforms.uPinch.value = smooth(fallU, 0.80, 1.0);

      writeRibbon(ribbonGeo, evalArc, fallU, saver ? 0.26 : 0.38, 0.44, camera.position, t, 0.06);
      ribbonMat.uniforms.uTime.value = t;
      ribbonMat.uniforms.uOpacity.value = starVis * 0.94;

      if (emberPoints.visible) {
        const ep = emberGeo.attributes.position;
        const el = emberGeo.attributes.aLife;
        for (let i = 0; i < EMBER_COUNT; i++) {
          const seed = (i * 0.6180339) % 1;
          const localAge = (t * 0.78 + seed) % 1;
          const uSample = Math.max(0, fallU - localAge * 0.38);
          evalArc(uSample, tmpA);
          const drift = localAge * 0.95;
          ep.setXYZ(
            i,
            tmpA.x + Math.sin(i * 4.7 + t * 2.1) * 0.35 * drift,
            tmpA.y - drift * 0.42 + Math.cos(i * 3.1 + t * 1.7) * 0.18,
            tmpA.z + Math.cos(i * 5.3 + t * 1.9) * 0.32 * drift
          );
          el.setX(i, (1 - localAge) * smooth(fallU, 0.02, 0.16));
        }
        ep.needsUpdate = true;
        el.needsUpdate = true;
        emberMat.uniforms.uOpacity.value = starVis * 0.88;
      }
    }

    // 3. Impact flash & slender light pillar at water surface (88.2% onward, real-time bloom!)
    if (p < 0.880) impactStartTime = -1;
    else if (p >= 0.882 && impactStartTime < 0) impactStartTime = t;
    const impactAge = impactStartTime >= 0 ? Math.max(0, t - impactStartTime) : 9.0;
    const impactFade = p >= 0.881 ? (1 - smooth(p, 0.896, 0.908)) * Math.exp(-impactAge * 1.12) : 0;
    impactMesh.visible = impactFade > 0.008 && impactAge < 2.8;
    if (impactMesh.visible) {
      impactMesh.quaternion.copy(camera.quaternion);
      impactMat.uniforms.uAge.value = impactAge;
      impactMat.uniforms.uIntensity.value = impactFade;
    }

    // 4. 108 Dual-phase stardust spirits: rise across 44m pool (88.2%->92.2%), then spiral into Golden Hall (92.2%->96.4%)!
    const converge = smooth(p, 0.922, 0.964);
    const riseOp = smooth(p, 0.882, 0.888) * (1 - smooth(p, 0.958, 0.972));
    risePoints.visible = riseOp > 0.005;
    if (risePoints.visible) {
      riseGeo.setDrawRange(0, saver ? 42 : RISE_COUNT);
      riseMat.uniforms.uTime.value = t;
      riseMat.uniforms.uOpacity.value = riseOp * (0.86 + 0.18 * Math.sin(converge * Math.PI));
      riseMat.uniforms.uSweepR.value = sweepRadius;
      riseMat.uniforms.uConverge.value = converge;
    }

    // 5. Twin 3D Converging Memory-to-Dawn Spirit Light Streams pouring from left & right wings into Golden Hall!
    const streamU = smooth(p, 0.920, 0.958);
    const streamOp = smooth(p, 0.920, 0.928) * (1 - smooth(p, 0.950, 0.962));
    const showStreams = streamOp > 0.005;
    convStreamL.mesh.visible = showStreams;
    convStreamR.mesh.visible = showStreams;
    if (showStreams) {
      writeRibbon(convStreamL.geo, (u, o) => evalConvergeArc(-1, u, t, o), streamU, 0.62, 0.54, camera.position, t, 0.14);
      writeRibbon(convStreamR.geo, (u, o) => evalConvergeArc(1, u, t, o), streamU, 0.62, 0.54, camera.position, t, 0.14);
      convStreamL.mat.uniforms.uTime.value = t;
      convStreamR.mat.uniforms.uTime.value = t;
      convStreamL.mat.uniforms.uOpacity.value = streamOp * (saver ? 0.65 : 0.92);
      convStreamR.mat.uniforms.uOpacity.value = streamOp * (saver ? 0.65 : 0.92);
    }

    // 6. Dawn-break golden crown burst blooming behind Golden Hall ridge as memory stardust breaks clouds (92.5%->96.8%)
    const burstStr = smooth(p, 0.925, 0.946) * (1 - smooth(p, 0.954, 0.972));
    dawnBurstMesh.visible = burstStr > 0.005;
    if (dawnBurstMesh.visible) {
      dawnBurstMat.uniforms.uTime.value = t;
      dawnBurstMat.uniforms.uStrength.value = burstStr * (saver ? 0.55 : 0.95);
    }

    // 7. Graceful Feishu luminous ink-spirit ribbon gliding across the 44m twilight pool (when unlocked)
    const fU = smooth(p, 0.885, 0.920);
    const fOp = hasFeishu && !saver ? smooth(p, 0.885, 0.892) * (1 - smooth(p, 0.914, 0.924)) : 0;
    feishuMesh.visible = fOp > 0.005;
    if (feishuMesh.visible) {
      writeRibbon(feishuGeo, (u, o) => evalFeishu(u, t, o), fU, 0.24, 0.26, camera.position, t, 0.12);
      feishuMat.uniforms.uTime.value = t;
      feishuMat.uniforms.uOpacity.value = fOp * 0.82;
    }
  }

  function dispose() {
    scene.remove(root);
    for (const g of [veinGeo, ribbonGeo, starHeadMesh.geometry, impactMesh.geometry, dawnBurstMesh.geometry, riseGeo, feishuGeo, convStreamL.geo, convStreamR.geo]) g.dispose();
    for (const m of [veinMat, ribbonMat, starHeadMat, impactMat, dawnBurstMat, riseMat, feishuMat, convStreamL.mat, convStreamR.mat]) m.dispose();
  }

  return { root, triggerImpact, reset, update, dispose };
}
