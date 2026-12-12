/**
 * acts34/three-heaven-gates.js — Three-Heaven-Gates Monolithic Portals (一二三天门),
 * Grounded Waterfront Quay Threshold & Ming Wing-Walls, 24-Step Cloud Ascension,
 * and Floor-Dissolved Parting Dawn Mist Veils (y = +9.2m -> +16.0m).
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export function buildThreeHeavenGates({
  THREE,
  root,
  shared,
  helpers = {},
  TERRACE3_Y = 9.2,
  TERRACE4_Y = 16.0
}) {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    glazedTileMat,
    gildedHairlineMat,
    nanyanBasaltMat,
    heavenGateStoneMat,
    puffTexs,
    registerPuffUniform,
    addSculptedKarstCrag,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern
  } = shared;
  const { addCurvedArchRoof } = helpers;

  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;
  const STEP3_COUNT = 24;
  const step3Run = (STAIR3_Z0 - STAIR3_Z1) / STEP3_COUNT;
  const step3Rise = (TERRACE4_Y - TERRACE3_Y) / STEP3_COUNT;

  /* --------------------------------------------------------------------------
     3A. GROUNDED WATERFRONT QUAY THRESHOLD + SYMMETRIC MING WING-WALLS (z = -162)
         Seamlessly bridges Terrace 3 left cliff parapet, mirror pool & right
         cinnabar gallery wall directly into 一天门 with ZERO floating voids!
     -------------------------------------------------------------------------- */
  addBox(root, 12.12, 0.30, 3.20, stoneMat, 0.40, TERRACE3_Y + 0.01, STAIR3_Z0 - 1.55);
  addBox(root, 12.24, 5.4, 3.30, nanyanBasaltMat, 0.40, TERRACE3_Y - 2.84, STAIR3_Z0 - 1.55);
  addBox(root, 6.32, 0.24, 0.62, stoneMat, 0.0, TERRACE3_Y + 0.02, STAIR3_Z0 + 0.16);
  addBox(root, 5.68, 0.028, 0.04, gildedHairlineMat, 0.0, TERRACE3_Y + 0.145, STAIR3_Z0 + 0.45);

  // Clean architectural end-piers terminating left parapet & right cinnabar wall at z = -162.0
  addBox(root, 0.38, 1.04, 0.38, slateWallMat, -5.50, TERRACE3_Y + 0.54, STAIR3_Z0 - 0.06);
  addBox(root, 0.44, 0.05, 0.44, gildedHairlineMat, -5.50, TERRACE3_Y + 1.08, STAIR3_Z0 - 0.06);
  addBox(root, 0.84, 5.36, 0.34, slateWallMat, 6.08, TERRACE3_Y + 2.68, STAIR3_Z0 - 0.06);
  addBox(root, 0.88, 0.045, 0.38, gildedHairlineMat, 6.08, TERRACE3_Y + 4.96, STAIR3_Z0 - 0.06);

  // Symmetric two-tier stepped bluestone wing-walls (八字垂带翼墙) locking both flanks cleanly into 一天门 piers
  for (const sd of [-1, 1]) {
    const outerSpanW = sd < 0 ? 0.86 : 0.94;
    const outerMidX = sd < 0 ? -5.23 : 5.27;
    const quayEdgeW = sd < 0 ? 1.56 : 1.72;
    const quayEdgeX = sd < 0 ? -3.96 : 4.04;
    addBox(root, quayEdgeW, 0.028, 0.04, gildedHairlineMat, quayEdgeX, TERRACE3_Y + 0.168, STAIR3_Z0 + 0.03);

    // Outer low slate wing-wall continuing the calm rhythm of the left cliff parapet
    addBox(root, outerSpanW, 0.92, 0.42, slateWallMat, outerMidX, TERRACE3_Y + 0.56, -163.96);
    addBox(root, outerSpanW + 0.08, 0.08, 0.50, nanyanBasaltMat, outerMidX, TERRACE3_Y + 1.05, -163.96);
    addBox(root, outerSpanW + 0.06, 0.032, 0.12, gildedHairlineMat, outerMidX, TERRACE3_Y + 1.105, -163.96);

    // Inner stepped stone shoulder pier rising cleanly to hug 一天门 basalt monolith outer face (x = ±4.02)
    addBox(root, 0.78, 1.66, 0.54, slateWallMat, sd * 4.41, TERRACE3_Y + 0.92, -163.98);
    addBox(root, 0.50, 1.10, 0.06, redWallMat, sd * 4.41, TERRACE3_Y + 0.96, -163.69);
    addBox(root, 0.90, 0.12, 0.68, glazedTileMat, sd * 4.41, TERRACE3_Y + 1.80, -163.98);
    addBox(root, 0.86, 0.035, 0.62, gildedHairlineMat, sd * 4.41, TERRACE3_Y + 1.72, -163.98);

    // Low side-return curb cleanly clearing rightWallStopPier & wingOuter
    const curbLen = sd < 0 ? 1.56 : 1.48;
    const curbX = sd < 0 ? -5.50 : 5.52;
    const curbZ = -162.99;
    addBox(root, 0.24, 0.58, curbLen, slateWallMat, curbX, TERRACE3_Y + 0.42, curbZ);
    addBox(root, 0.28, 0.032, curbLen, gildedHairlineMat, curbX, TERRACE3_Y + 0.72, curbZ);

    // Quiet warm architectural bollard lantern framing the mirror reflection at 一天门 threshold
    buildMinimalLantern(sd * 4.38, TERRACE3_Y + 0.16, -162.65, 0.76, true);
  }

  /* --------------------------------------------------------------------------
     3B. 24-STEP CLOUD ASCENSION + SOLID SCULPTED STONE CHEEK-WALLS (御道石垂带)
     -------------------------------------------------------------------------- */
  for (let i = 0; i < STEP3_COUNT; i++) {
    const yTop = TERRACE3_Y + (i + 1) * step3Rise;
    const zMid = STAIR3_Z0 - (i + 0.5) * step3Run;
    const stepH = step3Rise + 0.50;
    addBox(root, 5.52, stepH, step3Run + 0.07, stoneMat, 0, yTop - stepH * 0.5, zMid);

    if (i % 4 === 0 || i === STEP3_COUNT - 1) {
      addBox(root, 5.44, 0.025, 0.035, gildedHairlineMat, 0, yTop + 0.008, zMid + step3Run * 0.48);
    }
  }

  const s3Len = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMid = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMid = (STAIR3_Z0 + STAIR3_Z1) * 0.5;

  // Sloped basalt masonry spine tucked cleanly beneath the staircase so zero daylight leaks under steps
  const stairSpineGroup = new THREE.Group();
  stairSpineGroup.position.set(0, s3YMid - 0.88, s3ZMid);
  stairSpineGroup.rotation.x = s3Ang;
  stairSpineGroup.add(new THREE.Mesh(new THREE.BoxGeometry(5.86, 1.55, s3Len - 0.10), nanyanBasaltMat));
  root.add(stairSpineGroup);

  for (const sd of [-1, 1]) {
    const cheekGrp = new THREE.Group();
    cheekGrp.position.set(sd * 2.92, s3YMid + 0.04, s3ZMid);
    cheekGrp.rotation.x = s3Ang;

    // Exact +s3Ang tilt-compensated local Z offsets so BOTH South (startNewel) & North (endNewel) dock solidly inside piers
    addBox(cheekGrp, 0.36, 1.12, s3Len - 0.08, slateWallMat, 0, 0, -0.06);
    addBox(cheekGrp, 0.42, 0.08, s3Len - 0.16, nanyanBasaltMat, 0, 0.58, -0.175);
    addBox(cheekGrp, 0.085, 0.032, s3Len - 0.16, gildedHairlineMat, 0, 0.63, -0.195);
    root.add(cheekGrp);

    // Grounded start newel pier at mirror water threshold (z = -161.96)
    addBox(root, 0.48, 0.96, 0.48, slateWallMat, sd * 2.92, TERRACE3_Y + 0.50, STAIR3_Z0 + 0.04);
    addBox(root, 0.58, 0.18, 0.58, nanyanBasaltMat, sd * 2.92, TERRACE3_Y + 0.12, STAIR3_Z0 + 0.04);
    addBox(root, 0.54, 0.07, 0.54, nanyanBasaltMat, sd * 2.92, TERRACE3_Y + 1.00, STAIR3_Z0 + 0.04);
    addBox(root, 0.56, 0.032, 0.56, gildedHairlineMat, sd * 2.92, TERRACE3_Y + 0.94, STAIR3_Z0 + 0.04);

    // Matching terminal newel pier cleanly docking the stairs into the 1612M summit entry (z = -183.96)
    addBox(root, 0.48, 0.88, 0.48, slateWallMat, sd * 2.92, TERRACE4_Y + 0.44, STAIR3_Z1 - 0.04);
    addBox(root, 0.54, 0.07, 0.54, nanyanBasaltMat, sd * 2.92, TERRACE4_Y + 0.90, STAIR3_Z1 - 0.04);
    addBox(root, 0.56, 0.032, 0.56, gildedHairlineMat, sd * 2.92, TERRACE4_Y + 0.84, STAIR3_Z1 - 0.04);
  }

  /* --------------------------------------------------------------------------
     3C. ULTRA-CLEAN MONOLITHIC HEAVEN GATES WITH GROUNDED STONE PEDESTALS
         (一二三天门 — every pier anchors into solid bluestone bases below!)
     -------------------------------------------------------------------------- */
  function buildMinimalHeavenGate(zPos, yBase, title, subTitle) {
    const g = new THREE.Group();
    g.position.set(0, yBase, zPos);

    const span = 3.68;
    const pierH = 4.85;
    const deepFloorY = TERRACE3_Y - 3.6;
    const subPierH = Math.max(1.2, (yBase - 0.42) - deepFloorY);

    for (const sd of [-1, 1]) {
      addBox(g, 0.68, pierH, 0.78, heavenGateStoneMat, sd * span, pierH * 0.5, 0, { castShadow: true, receiveShadow: true });
      addBox(g, 0.08, pierH - 0.45, 0.24, redWallMat, sd * (span - 0.34), pierH * 0.5, 0);
      addBox(g, 0.76, 0.16, 0.86, slateWallMat, sd * span, 0.06, 0);
      addBox(g, 0.74, 0.036, 0.84, gildedHairlineMat, sd * span, 0.155, 0);
      addBox(g, 0.98, 0.54, 1.08, nanyanBasaltMat, sd * span, -0.26, 0);
      addBox(g, 0.90, subPierH, 1.00, nanyanBasaltMat, sd * span, -0.48 - subPierH * 0.5, 0);
    }

    addBox(g, span * 2 + 1.15, 0.68, 0.88, heavenGateStoneMat, 0, pierH + 0.24, 0, { castShadow: true, receiveShadow: true });
    addBox(g, span * 2 + 1.24, 0.05, 0.94, gildedHairlineMat, 0, pierH - 0.11, 0);

    if (typeof addCurvedArchRoof === 'function') {
      addCurvedArchRoof(g, {
        width: span * 2 + 2.35,
        halfSpanZ: 0.96,
        rise: 0.64,
        yBase: pierH + 0.62,
        zCenter: 0,
        castShadow: true
      });
    } else {
      addBox(g, span * 2 + 1.56, 0.16, 1.08, glazedTileMat, 0, pierH + 0.65, 0);
    }

    addBox(g, 2.15, 0.68, 0.06, makePlaqueMaterial(title, subTitle), 0, pierH + 0.24, 0.47);
    root.add(g);
    return g;
  }

  // Authentic Wudang Three Heaven Gates elevation sequence (一天门 1334M -> 二天门 1400M -> 三天门 1440M -> 太和宫 1560M -> 金顶 1612M!)
  buildMinimalHeavenGate(-164.0, TERRACE3_Y + 0.62, '一 天 门', '1334M · 越朝天宫');
  buildMinimalHeavenGate(-172.0, TERRACE3_Y + 3.08, '二 天 门', '1400M · 破雾见松');
  buildMinimalHeavenGate(-180.0, TERRACE3_Y + 5.56, '三 天 门', '1440M · 直指太和');

  // Slender sculpted multi-tier Wudang karst mountain spires strictly OUTSIDE Stairway 3 cheek-walls (min |x| >= 4.05m)
  for (const sd of [-1, 1]) {
    addSculptedKarstCrag(root, { cx: sd * 6.08, cz: -165.0, rx: 1.72, rz: 2.15, yTop: TERRACE3_Y - 0.35, yBot: 1.8, segs: 26, tiers: 10, seed: 71.1 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.15 });
    addSculptedKarstCrag(root, { cx: sd * 7.85, cz: -166.4, rx: 1.65, rz: 2.25, yTop: TERRACE3_Y - 1.55, yBot: 1.4, segs: 24, tiers: 9, seed: 73.2 + sd * 4, taperPow: 0.92, rectPow: 1.50, skewX: sd * 1.45 });
    addSculptedKarstCrag(root, { cx: sd * 6.24, cz: -172.4, rx: 1.82, rz: 2.55, yTop: TERRACE3_Y + 2.02, yBot: 3.0, segs: 26, tiers: 10, seed: 75.4 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.30 });
    addSculptedKarstCrag(root, { cx: sd * 8.15, cz: -173.8, rx: 1.75, rz: 2.40, yTop: TERRACE3_Y + 0.75, yBot: 2.4, segs: 24, tiers: 9, seed: 77.6 + sd * 4, taperPow: 0.92, rectPow: 1.50, skewX: sd * 1.55 });
    addSculptedKarstCrag(root, { cx: sd * 6.42, cz: -180.2, rx: 1.88, rz: 2.75, yTop: TERRACE3_Y + 4.45, yBot: 4.6, segs: 26, tiers: 10, seed: 79.8 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.40 });
  }

  // Real Photographic Parting Sunlit Cloud-Sea Veils around Three-Heaven-Gates
  function makePartingMistMat(tex, floorY = TERRACE3_Y + 2.0, {
    baseDensity = 0.68,
    warmGlow = 0.48,
    clipRightX = 999.0,
    clipLeftX = -999.0
  } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpen: { value: 0.0 },
        uDensity: { value: baseDensity },
        uFloorY: { value: floorY },
        uWarmGlow: { value: warmGlow },
        uClipRightX: { value: clipRightX },
        uClipLeftX: { value: clipLeftX }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpen;
        uniform float uDensity;
        uniform float uFloorY;
        uniform float uWarmGlow;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(2.2, 8.8, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.56);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          // Dissolve gently above stone treads (central veils) or softly outside stair cheek-walls (flanking cloud banks)
          float stairClear = uFloorY > -500.0 ? smoothstep(uFloorY - 0.08, uFloorY + 1.65, vW.y) : 1.0;
          float corrClear = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.2, uClipRightX, vW.x)) : 1.0)
                          * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.2, vW.x) : 1.0);
          float topSun = smoothstep(0.14, 0.90, vUv.y);
          // Linear-space cold slate belly in 72%–78% mist; warms ONLY upper cloud rim as dawn rim appears (78%–82%)
          vec3 belly = vec3(0.24, 0.33, 0.43);
          vec3 goldRim = mix(vec3(0.46, 0.56, 0.66), vec3(0.96, 0.64, 0.28), clamp(uWarmGlow, 0.0, 1.0));
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.90)) * mix(belly, goldRim, 0.24 + 0.76 * topSun);
          float alpha = s.a * uDensity * (1.0 - uOpen * 0.88) * nearFade * faceFade * uvEdge * stairClear * corrClear;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  // Golden Dawn Beams pouring softly through the Three Heaven Gates
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.42 },
      uStairZ0: { value: STAIR3_Z0 },
      uStairZ1: { value: STAIR3_Z1 },
      uTerrace3Y: { value: TERRACE3_Y },
      uTerrace4Y: { value: TERRACE4_Y }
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
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStairZ0;
      uniform float uStairZ1;
      uniform float uTerrace3Y;
      uniform float uTerrace4Y;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        if (uIntensity < 0.004) discard;
        float h = sin(vUv.x * 3.14159);
        float v = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float sh = 0.74 + 0.26 * sin(vUv.x * 10.0 + uTime * 0.45);
        float stairT = clamp((uStairZ0 - vW.z) / max(uStairZ0 - uStairZ1, 0.001), 0.0, 1.0);
        float stairY = mix(uTerrace3Y, uTerrace4Y, stairT);
        float stairClear = smoothstep(stairY + 0.45, stairY + 3.0, vW.y);
        float nearFade = smoothstep(2.4, 8.5, length(cameraPosition - vW));
        gl_FragColor = vec4(1.0, 0.68, 0.28, h * h * v * sh * stairClear * nearFade * uIntensity * 0.22);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  // Positioned cleanly in the clear bays BETWEEN gate piers (zero pier clipping!)
  const gateRayMeshes = [];
  for (const [gx, gy, gz, rotZ] of [
    [-0.9, TERRACE3_Y + 7.4, -175.8, -0.22],
    [ 1.0, TERRACE3_Y + 8.6, -182.2,  0.20],
    [ 0.0, TERRACE4_Y + 4.4, -186.2, -0.12]
  ]) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 11.2), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.14, 0, rotZ);
    ray.visible = false;
    root.add(ray);
    gateRayMeshes.push(ray);
  }

  const gateMistCurtains = [];
  const gateVeilSpecs = [
    // Tier 1 (behind 二天门): soft overlapping sunlit cloud banks hugging upper gate aperture + wide flank billows
    { cz: -173.8, cy: TERRACE3_Y + 5.7, cw: 15.2, ch: 7.4, texIdx: 0, baseX: -2.45, side: -1, spread: 6.4, lift: 0.8, density: 0.74, warm: 0.28 },
    { cz: -174.1, cy: TERRACE3_Y + 5.9, cw: 15.2, ch: 7.4, texIdx: 1, baseX:  2.45, side:  1, spread: 6.4, lift: 0.8, density: 0.74, warm: 0.28 },
    { cz: -174.4, cy: TERRACE3_Y + 4.2, cw: 24.0, ch: 11.2, texIdx: 2, baseX: -12.2, side: -1, spread: 6.5, lift: -1.6, density: 0.92, warm: 0.30, flank: true },
    { cz: -174.7, cy: TERRACE3_Y + 4.3, cw: 24.0, ch: 11.2, texIdx: 3, baseX:  12.2, side:  1, spread: 6.5, lift: -1.6, density: 0.92, warm: 0.30, flank: true },
    // Tier 2 (二天门 -> 三天门): deep billowing cloud veil + high central crown cloud + second flank cloud shelf
    { cz: -178.2, cy: TERRACE3_Y + 7.2, cw: 16.5, ch: 8.4, texIdx: 2, baseX: -2.15, side: -1, spread: 7.2, lift: 1.1, density: 0.82, warm: 0.42 },
    { cz: -178.6, cy: TERRACE3_Y + 7.4, cw: 16.5, ch: 8.4, texIdx: 3, baseX:  2.15, side:  1, spread: 7.2, lift: 1.1, density: 0.82, warm: 0.42 },
    { cz: -179.0, cy: TERRACE3_Y + 8.9, cw: 17.5, ch: 7.0, texIdx: 0, baseX:  0.00, side:  0, spread: 0.0, lift: 4.8, density: 0.76, warm: 0.50 },
    { cz: -179.2, cy: TERRACE4_Y - 1.2, cw: 28.0, ch: 12.0, texIdx: 1, baseX: -13.8, side: -1, spread: 7.8, lift: -2.2, density: 0.94, warm: 0.46, flank: true },
    { cz: -179.5, cy: TERRACE4_Y - 1.1, cw: 28.0, ch: 12.0, texIdx: 0, baseX:  13.8, side:  1, spread: 7.8, lift: -2.2, density: 0.94, warm: 0.46, flank: true },
    // Tier 3 (三天门 -> 金顶入口): final radiant dawn cloud barrier that parts wide to reveal Tianzhu Golden Hall!
    { cz: -182.4, cy: TERRACE4_Y + 2.5, cw: 18.0, ch: 9.0, texIdx: 1, baseX: -2.35, side: -1, spread: 8.0, lift: 1.2, density: 0.86, warm: 0.58 },
    { cz: -182.8, cy: TERRACE4_Y + 2.7, cw: 18.0, ch: 9.0, texIdx: 2, baseX:  2.35, side:  1, spread: 8.0, lift: 1.2, density: 0.86, warm: 0.58 },
    { cz: -183.4, cy: TERRACE4_Y + 4.4, cw: 19.0, ch: 7.4, texIdx: 3, baseX:  0.00, side:  0, spread: 0.0, lift: 5.4, density: 0.78, warm: 0.66 },
    { cz: -183.8, cy: TERRACE4_Y - 0.5, cw: 28.0, ch: 11.5, texIdx: 3, baseX: -14.6, side: -1, spread: 8.2, lift: -2.4, density: 0.90, warm: 0.60, flank: true },
    { cz: -184.1, cy: TERRACE4_Y - 0.4, cw: 28.0, ch: 11.5, texIdx: 2, baseX:  14.6, side:  1, spread: 8.2, lift: -2.4, density: 0.90, warm: 0.60, flank: true },
    // Tier 4 (金顶边缘云带): soft outer cloud flanks docking smoothly into summitCloudRing
    { cz: -187.2, cy: TERRACE4_Y + 1.8, cw: 20.5, ch: 8.8, texIdx: 0, baseX: -7.80, side: -1, spread: 6.2, lift: -0.8, density: 0.70, warm: 0.74, flank: true },
    { cz: -187.5, cy: TERRACE4_Y + 1.9, cw: 20.5, ch: 8.8, texIdx: 2, baseX:  7.80, side:  1, spread: 6.2, lift: -0.8, density: 0.70, warm: 0.74, flank: true }
  ];
  for (const vs of gateVeilSpecs) {
    const stairT = THREE.MathUtils.clamp((STAIR3_Z0 - vs.cz) / (STAIR3_Z0 - STAIR3_Z1), 0, 1);
    const stairFloorY = vs.flank
      ? -999.0
      : (vs.cz < STAIR3_Z1 ? (TERRACE4_Y - 0.6) : (TERRACE3_Y + stairT * (TERRACE4_Y - TERRACE3_Y)));
    const mMat = makePartingMistMat(puffTexs[vs.texIdx % puffTexs.length], stairFloorY, {
      baseDensity: vs.density,
      warmGlow: vs.warm,
      clipRightX: vs.flank && vs.side < 0 ? -3.15 : 999.0,
      clipLeftX: vs.flank && vs.side > 0 ? 3.15 : -999.0
    });
    registerPuffUniform(vs.texIdx, mMat.uniforms.uMap);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(vs.cw, vs.ch), mMat);
    mesh.position.set(vs.baseX, vs.cy, vs.cz);
    mesh.renderOrder = 3;
    mesh.visible = false;
    root.add(mesh);
    gateMistCurtains.push({
      mesh, mat: mMat, z: vs.cz, baseX: vs.baseX, baseY: vs.cy,
      side: vs.side, spread: vs.spread, lift: vs.lift, baseDensity: vs.density, baseWarm: vs.warm
    });
  }

  function setFarHidden() {
    for (const cur of gateMistCurtains) cur.mesh.visible = false;
    for (const ray of gateRayMeshes) ray.visible = false;
  }

  function update(t, camZ, { mistGateMix = 0, summitMix = 0, dawn = null, reducedMotion = false, lowTier = false } = {}) {
    const rimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const ridgeLit = dawn ? dawn.ridgeGlintMix : summitMix;
    const driftScale = reducedMotion ? 0.0 : 1.0;
    const rayIntensity = (lowTier || reducedMotion) ? 0.0 : (0.44 * rimWarm + 0.22 * ridgeLit);
    gateRayMat.uniforms.uTime.value = reducedMotion ? 0.0 : t;
    gateRayMat.uniforms.uIntensity.value = rayIntensity;
    const showRays = rayIntensity > 0.004 && camZ < -145.0 && camZ > -194.0;
    for (const ray of gateRayMeshes) ray.visible = showRays;
    for (const cur of gateMistCurtains) {
      cur.mat.uniforms.uTime.value = reducedMotion ? 0.0 : t;
      const distAhead = camZ - cur.z;
      const openVal = distAhead <= 1.0
        ? 1.0
        : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 11.2);
      cur.mat.uniforms.uOpen.value = openVal;
      cur.mat.uniforms.uDensity.value = cur.baseDensity * (0.86 + 0.22 * mistGateMix);
      cur.mat.uniforms.uWarmGlow.value = cur.baseWarm * rimWarm + 0.24 * ridgeLit * openVal;
      // Cloud banks physically part outward & lift as the camera climbs through the Three Heaven Gates!
      cur.mesh.position.x = cur.baseX + cur.side * openVal * cur.spread + Math.sin(t * 0.22 + cur.z) * 0.55 * driftScale;
      cur.mesh.position.y = cur.baseY + openVal * cur.lift + Math.cos(t * 0.18 + cur.z * 0.7) * 0.18 * driftScale;
      cur.mesh.visible = openVal < 0.995 && camZ < -120.0;
    }
  }

  return {
    STAIR3_Z0,
    STAIR3_Z1,
    setFarHidden,
    update
  };
}
