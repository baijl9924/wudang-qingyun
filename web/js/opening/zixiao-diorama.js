import * as THREE from 'three';
import { TERRACE2_Y, STAIR_Z1, ZIXIAO_HOTSPOTS, ZIXIAO_CENSER_INFO } from './scene-data.js?v=6';

/**
 * Act 2 — 「展」· 紫霄宫皇家崇台（Open Imperial Terrace + 2.5D Multi-Layer Zixiao Hall Diorama）
 *
 * Replaces the enclosed Act 2 side-wall gallery corridor with an expansive 30m open-air
 * Ming bluestone plaza & sky-mirror reflection basin facing a 3-layer 2.5D real-photo stage:
 *   Layer 1 (Foreground, z = -78..-89): Carved bluestone balustrades, ascending Sumeru steps,
 *                                       sculpted 3D bronze censer w/ living GLSL incense smoke,
 *                                       & flanking Wudang ancient cypress silhouettes.
 *   Layer 2 (Midground,  z = -95.4):    Monumental sky-cutout 紫霄大殿 growing out of the
 *                                       Sumeru terrace, w/ 3 direct clickable architectural
 *                                       hotspots (云外清都 / 紫霄殿斗拱 / 孔雀蓝琉璃飞脊) that
 *                                       zoom in & bloom macro photography in-place (zero wall boards!).
 *   Mid-Mist Ribbon     (z = -103.5):   Drifting celadon mountain cloud veil separating palace & peak.
 *   Layer 3 (Background, z = -113.0):   Towering 展旗峰 ridge behind Zixiao Palace with strong
 *                                       3D perspective parallax, fading gracefully into Act 3.
 */
export function buildZixiaoRoyalPlaza({ scene, loadTex, fogAct1, materials, interactables }) {
  const {
    redWallMat, slateWallMat, stoneMat, copingMat, bronzeMat, glazedTileMat, glazedEaveMats, cloudSeaRealTex, makeMingCurvedEaveGeo
  } = materials;

  const root = new THREE.Group();
  root.name = 'ZixiaoRoyalPlazaDiorama';
  scene.add(root);

  const T2_Z_START = STAIR_Z1 - 0.68; // -66.88
  const T2_Z_END = -101.20;
  const BASIN_Z_END = -85.4;

  /* ==========================================================================
     1. EXPANSIVE OPEN-AIR IMPERIAL BLUESTONE PLAZA & LOW BALUSTRADES (零围墙)
     ========================================================================== */
  const plazaGroup = new THREE.Group();
  root.add(plazaGroup);

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x35291e,
    roughness: 0.50,
    metalness: 0.58,
    envMapIntensity: 0.85
  });
  const warmStoneMat = copingMat.clone();
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: new THREE.Color(0xff9f38),
    emissiveIntensity: 1.35,
    roughness: 0.35,
    metalness: 0.04
  });

  // Wide carved stone decks flanking the central sky-mirror reflection basin (x ∈ [-15.2, -7.2] & [+7.2, +15.2])
  const wingLen = T2_Z_START - BASIN_Z_END; // ~18.5m
  const wingMidZ = (T2_Z_START + BASIN_Z_END) * 0.5;
  for (const sd of [-1, 1]) {
    const sideDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.36, wingLen + 0.6), stoneMat);
    sideDeck.position.set(sd * 11.3, TERRACE2_Y - 0.14, wingMidZ);
    sideDeck.receiveShadow = true;
    plazaGroup.add(sideDeck);

    // Retaining Sumeru stone cliff base beneath the cantilevered imperial plaza
    const retain = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, wingLen + 0.6), slateWallMat);
    retain.position.set(sd * 11.4, TERRACE2_Y - 2.10, wingMidZ);
    plazaGroup.add(retain);

    // Crisp carved stone reflection basin coping curb + hairline gold water edge at x = ±7.2
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, wingLen + 0.2), warmStoneMat);
    curb.position.set(sd * 7.22, TERRACE2_Y + 0.07, wingMidZ);
    curb.receiveShadow = true;
    const curbGold = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, wingLen + 0.1), bronzeMat);
    curbGold.position.set(sd * 7.00, TERRACE2_Y + 0.155, wingMidZ);
    plazaGroup.add(curb, curbGold);

    // Waist-high Ming carved bluestone perimeter balustrade (x = ±13.6, height 0.86m — leaves full sky/peaks open!)
    const railLen = 28.0;
    const railMidZ = -81.0;
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, railLen), slateWallMat);
    basePlinth.position.set(sd * 13.6, TERRACE2_Y + 0.14, railMidZ);
    const panelWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, railLen), stoneMat);
    panelWall.position.set(sd * 13.6, TERRACE2_Y + 0.48, railMidZ);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, railLen), warmStoneMat);
    topRail.position.set(sd * 13.6, TERRACE2_Y + 0.78, railMidZ);
    plazaGroup.add(basePlinth, panelWall, topRail);

    // Carved lotus-bud balustrade posts (望柱) along the open perimeter
    for (let pz = -68.0; pz >= -94.0; pz -= 4.3) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.94, 0.26), warmStoneMat);
      post.position.set(sd * 13.6, TERRACE2_Y + 0.51, pz);
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), warmStoneMat);
      cap.scale.set(1.0, 1.25, 1.0);
      cap.position.set(sd * 13.6, TERRACE2_Y + 1.04, pz);
      plazaGroup.add(post, cap);
    }

    // Subtle warm Ming stone plaza lantern piers flanking the entrance into the open plaza (z = -72.5 & -84.5)
    for (const lz of [-72.5, -84.2]) {
      const lx = sd * 7.85;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.56), slateWallMat);
      base.position.set(lx, TERRACE2_Y + 0.15, lz);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.96, 8), warmStoneMat);
      shaft.position.set(lx, TERRACE2_Y + 0.72, lz);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.28, 8), lanternGlowMat);
      glow.position.set(lx, TERRACE2_Y + 1.32, lz);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.20, 8), glazedTileMat);
      hood.position.set(lx, TERRACE2_Y + 1.54, lz);
      plazaGroup.add(base, shaft, glow, hood);
    }
  }

  // Front reflection basin curb behind Zixiao entry archway (z = -67.2)
  const frontEntryDeck = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.32, 1.6), stoneMat);
  frontEntryDeck.position.set(0, TERRACE2_Y - 0.12, T2_Z_START - 0.35);
  plazaGroup.add(frontEntryDeck);

  // Ascending 3-Tier Carved Sumeru Bluestone Steps (三层崇台御阶, z = -85.4 -> -95.2, y = +0.0 -> +1.62m)
  const STEP_COUNT = 9;
  const STEP_Z0 = BASIN_Z_END;
  const STEP_Z1 = -95.2;
  const STEP_RISE_TOTAL = 1.62;
  const stepRun = (STEP_Z0 - STEP_Z1) / STEP_COUNT;
  const stepRise = STEP_RISE_TOTAL / STEP_COUNT;

  for (let i = 0; i < STEP_COUNT; i++) {
    const yTop = TERRACE2_Y + (i + 1) * stepRise;
    const zMid = STEP_Z0 - (i + 0.5) * stepRun;
    const wStep = 28.4 - i * 0.48;
    const stepH = (i + 1) * stepRise + 0.50;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(wStep, stepH, stepRun + 0.08), stoneMat);
    tread.position.set(0, yTop - stepH * 0.5, zMid);
    tread.receiveShadow = true;
    plazaGroup.add(tread);

    // Carved gold-hairline nosing on tier landings (every 3 steps -> 三层须弥崇台 rhythm!)
    if (i % 3 === 0 || i === STEP_COUNT - 1) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(wStep * 0.72, 0.03, 0.045), bronzeMat);
      lip.position.set(0, yTop + 0.008, zMid + stepRun * 0.48);
      plazaGroup.add(lip);
    }
  }

  // Upper Sumeru Terrace Landing Platform extending cleanly from z = -95.2 to zixiaoExitArch (-101.2)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(24.0, 2.1, 6.4), stoneMat);
  upperDeck.position.set(0, TERRACE2_Y + STEP_RISE_TOTAL - 1.05, -98.2);
  upperDeck.receiveShadow = true;
  plazaGroup.add(upperDeck);

  // Central Imperial Carved Marble Ramp (丹陛御道) & Inner Carved Stair Balustrades (x = ±4.55)
  const rampLen = Math.hypot(STEP_Z0 - STEP_Z1, STEP_RISE_TOTAL);
  const rampAng = Math.atan2(STEP_RISE_TOTAL, STEP_Z0 - STEP_Z1);
  const rampMidY = TERRACE2_Y + STEP_RISE_TOTAL * 0.5 + 0.04;
  const rampMidZ = (STEP_Z0 + STEP_Z1) * 0.5;
  const danbi = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, rampLen), warmStoneMat);
  danbi.position.set(0, rampMidY, rampMidZ);
  danbi.rotation.x = rampAng;
  danbi.receiveShadow = true;
  const danbiGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, rampLen), bronzeMat);
  danbiGoldL.position.set(-1.24, rampMidY + 0.06, rampMidZ);
  danbiGoldL.rotation.x = rampAng;
  const danbiGoldR = danbiGoldL.clone();
  danbiGoldR.position.x = 1.24;
  plazaGroup.add(danbi, danbiGoldL, danbiGoldR);

  for (const sd of [-1, 1]) {
    const sCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, rampLen + 0.3), warmStoneMat);
    sCurb.position.set(sd * 4.55, rampMidY + 0.24, rampMidZ);
    sCurb.rotation.x = rampAng;
    sCurb.castShadow = true;
    plazaGroup.add(sCurb);

    for (let k = 0; k <= 3; k++) {
      const f = k / 3;
      const pz = STEP_Z0 - f * (STEP_Z0 - STEP_Z1);
      const py = TERRACE2_Y + f * STEP_RISE_TOTAL;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.96, 0.36), warmStoneMat);
      p.position.set(sd * 4.55, py + 0.48, pz);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), warmStoneMat);
      orb.scale.set(1.0, 1.25, 1.0);
      orb.position.set(sd * 4.55, py + 1.04, pz);
      plazaGroup.add(p, orb);
    }
  }

  /* ==========================================================================
     2. LAYER 1 FOREGROUND: SCULPTED 3D MING BRONZE CENSER + LIVING INCENSE SMOKE
        & FLANKING REAL-PHOTO ANCIENT WUDANG CYPRESSES (前景古柏香炉)
     ========================================================================== */
  const censerGroup = new THREE.Group();
  censerGroup.name = 'ZixiaoBronzeCenser';
  censerGroup.position.set(0.0, TERRACE2_Y + 0.08, -84.9);
  root.add(censerGroup);

  // Solid carved square Sumeru stone altar island anchoring the censer cleanly at the foot of the steps
  const altarIsland = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.34, 3.0), stoneMat);
  altarIsland.position.set(0, -0.08, 0.25);
  altarIsland.receiveShadow = true;
  const altarTrim = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.06, 3.12), warmStoneMat);
  altarTrim.position.set(0, 0.07, 0.25);
  censerGroup.add(altarIsland, altarTrim);

  // Carved hexagonal Sumeru stone altar base
  const cBase1 = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.10, 0.22, 6), slateWallMat);
  cBase1.position.y = 0.19;
  const cBase2 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.14, 6), warmStoneMat);
  cBase2.position.y = 0.36;
  censerGroup.add(cBase1, cBase2);

  // 3 sculpted bronze tripod legs (三足鼎立)
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.58, 10), darkBronzeMat);
    leg.position.set(Math.cos(ang) * 0.46, 0.70, Math.sin(ang) * 0.46);
    leg.rotation.z = -Math.cos(ang) * 0.16;
    leg.rotation.x = Math.sin(ang) * 0.16;
    leg.castShadow = true;
    censerGroup.add(leg);
  }

  // Rounded cast-bronze cauldron belly + gilded inscription rim (紫霄宫宝鼎)
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.64, 20, 14), darkBronzeMat);
  belly.scale.set(1.0, 0.72, 1.0);
  belly.position.y = 1.16;
  belly.castShadow = true;
  const bellyBand = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.028, 8, 28), bronzeMat);
  bellyBand.rotation.x = Math.PI / 2;
  bellyBand.position.y = 1.24;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.56, 0.22, 18), darkBronzeMat);
  neck.position.y = 1.56;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.042, 8, 24), bronzeMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.68;
  censerGroup.add(belly, bellyBand, neck, rim);

  // Twin symmetrical upright curved dragon-ear bronze handles (双耳对称上扬)
  for (const sd of [-1, 1]) {
    const earHolder = new THREE.Group();
    earHolder.scale.x = sd;
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.040, 8, 16, Math.PI * 1.18), darkBronzeMat);
    ear.position.set(0.62, 1.48, 0);
    ear.rotation.z = -Math.PI * 0.46;
    earHolder.add(ear);
    censerGroup.add(earHolder);
  }

  // Two-tier Ming bronze pagoda canopy roof + finial (双层亭阁炉盖)
  const tier1Cols = 6;
  for (let i = 0; i < tier1Cols; i++) {
    const a = (i / tier1Cols) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.56, 6), darkBronzeMat);
    col.position.set(Math.cos(a) * 0.42, 1.96, Math.sin(a) * 0.42);
    censerGroup.add(col);
  }
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.28, 6), darkBronzeMat);
  roof1.position.y = 2.34;
  const roof1Trim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.022, 6, 6), bronzeMat);
  roof1Trim.rotation.x = Math.PI / 2;
  roof1Trim.position.y = 2.22;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.34, 6), darkBronzeMat);
  tier2.position.y = 2.60;
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(0.50, 0.24, 6), darkBronzeMat);
  roof2.position.y = 2.86;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bronzeMat);
  finial.scale.set(1.0, 1.5, 1.0);
  finial.position.y = 3.06;
  censerGroup.add(roof1, roof1Trim, tier2, roof2, finial);

  // Invisible click hitbox for bronze censer (引香祈福!)
  const censerHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 3.3, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  censerHit.position.y = 1.65;
  censerHit.userData = { kind: 'zixiao_censer', info: ZIXIAO_CENSER_INFO };
  censerGroup.add(censerHit);
  interactables.push(censerHit);

  // Living GLSL Sandalwood Incense Smoke Plume rising softly from the censer!
  const incenseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
      uOpacity: { value: 1.0 }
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
      uniform float uBoost;
      uniform float uOpacity;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.04 + vec2(1.7, 3.2); a *= 0.5; }
        return v;
      }
      void main() {
        float y = vUv.y;
        float sway = sin(y * 6.4 - uTime * 1.25) * (0.04 + 0.18 * y) + y * 0.14;
        float cx = abs(vUv.x - 0.46 - sway);
        float w = mix(0.028, 0.16, pow(y, 0.85));
        float n = fbm(vec2(vUv.x * 4.2 + sway * 2.5, y * 4.8 - uTime * 0.56));
        float core = exp(-pow(cx / max(w, 0.01), 2.0)) * (0.45 + 0.65 * n);
        float vertFade = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.45, 1.0, y));
        float alpha = core * vertFade * (0.16 + 0.32 * uBoost) * uOpacity;
        if (alpha < 0.005) discard;
        vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.98, 0.93, 0.80), 0.35 + 0.45 * uBoost);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const incenseMeshA = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.6), incenseMat);
  incenseMeshA.position.set(0, 4.15, 0);
  incenseMeshA.renderOrder = 5;
  const incenseMeshB = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.6), incenseMat);
  incenseMeshB.position.set(0, 4.15, 0);
  incenseMeshB.rotation.y = Math.PI * 0.38;
  incenseMeshB.renderOrder = 5;
  censerGroup.add(incenseMeshA, incenseMeshB);

  // Flanking Foreground Ancient Wudang Cypresses (Layer 1 — real photographic alpha cutouts!)
  const cypTexL = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_l.webp', true);
  const cypTexR = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_r.webp', true);

  function makeDioramaLayerMat(tex, { fogScale = 0.25, swayAmp = 0.0, isHall = false, isPeak = false } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.004 },
        uFogScale: { value: fogScale },
        uOpacity: { value: 1.0 },
        uPassThrough: { value: 0.0 },
        uSunPulse: { value: 0.0 },
        uInspectMix: { value: 0.0 },
        uCamShiftX: { value: 0.0 },
        uSwayAmp: { value: swayAmp },
        uIsHall: { value: isHall ? 1.0 : 0.0 },
        uIsPeak: { value: isPeak ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwayAmp;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec3 p = position;
          if (uSwayAmp > 0.0001) {
            float crown = smoothstep(0.25, 0.95, uv.y);
            p.x += sin(uTime * 0.85 + position.x * 0.4 + uv.y * 2.5) * uSwayAmp * crown;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uOpacity;
        uniform float uPassThrough;
        uniform float uSunPulse;
        uniform float uInspectMix;
        uniform float uCamShiftX;
        uniform float uIsHall;
        uniform float uIsPeak;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vUv;
          // Subtle 2.5D architectural relief parallax on Zixiao Hall (recessed eaves vs forward stone steps)
          if (uIsHall > 0.5) {
            float depthWeight = smoothstep(0.18, 0.85, uv.y) - 0.35;
            uv.x = clamp(uv.x + uCamShiftX * depthWeight * 0.0045, 0.002, 0.998);
          }

          vec4 smp = texture2D(uMap, uv);
          float alpha = smp.a * uOpacity;
          if (alpha < 0.015) discard;
          vec3 col = smp.rgb;

          if (uIsHall > 0.5) {
            // Living morning sunlight sweep across the cinnabar doors, plaques & peacock-blue tiles
            float sunWave = sin(uv.x * 3.8 - uTime * 0.28 + uv.y * 1.4) * 0.5 + 0.5;
            col *= (0.94 + 0.09 * sunWave + uSunPulse * 0.08);
            // Subtle sunlit glaze glint along the double-eave peacock-blue roof tiles (vUv.y ∈ [0.58, 0.90])
            float tileBand = smoothstep(0.56, 0.68, uv.y) * (1.0 - smoothstep(0.84, 0.94, uv.y));
            float tileShimmer = pow(max(0.0, sin(uv.x * 16.0 - uCamShiftX * 0.55 - uTime * 0.32) * 0.5 + 0.5), 4.0);
            col += vec3(0.45, 0.78, 0.86) * tileBand * tileShimmer * 0.085;
            // Warm golden breath on the three imperial plaques (vUv.y ∈ [0.43, 0.58])
            float plaqueBand = smoothstep(0.42, 0.48, uv.y) * (1.0 - smoothstep(0.55, 0.62, uv.y));
            col += vec3(0.96, 0.82, 0.46) * plaqueBand * (0.025 + 0.06 * uSunPulse);

            // Graceful celadon-mist doorway parting as viewer walks through toward Act 3!
            if (uPassThrough > 0.005) {
              vec2 d = (uv - vec2(0.50, 0.26)) * vec2(0.95, 1.18);
              float distDoor = length(d);
              float openR = uPassThrough * 1.55;
              float doorMask = smoothstep(openR - 0.16, openR + 0.14, distDoor);
              float mistHalo = exp(-pow((distDoor - openR) / 0.14, 2.0)) * (1.0 - uPassThrough * 0.65);
              col = mix(col, uFogColor * 1.04 + vec3(0.06, 0.05, 0.02), mistHalo * 0.65);
              alpha *= doorMask * (1.0 - smoothstep(0.72, 1.0, uPassThrough));
            }
          } else if (uIsPeak > 0.5) {
            // Subtle living sunbeam drift across forested Zhanqi Peak cliffs
            float ridgeLight = smoothstep(0.45, 0.95, uv.y);
            float drift = sin(uv.x * 4.2 + uTime * 0.14) * 0.5 + 0.5;
            col *= (0.94 + 0.08 * drift * ridgeLight);
            alpha *= (1.0 - smoothstep(0.45, 0.95, uPassThrough));
          } else {
            // Foreground cypresses gently clear when exiting plaza
            alpha *= (1.0 - smoothstep(0.55, 0.98, uPassThrough));
          }

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist * (1.0 - uInspectMix * 0.85);
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, uIsPeak > 0.5 ? 0.36 : 0.30);
          col = mix(col, uFogColor, fogF);

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  const cypMatL = makeDioramaLayerMat(cypTexL, { fogScale: 0.24, swayAmp: 0.14 });
  const cypMatR = makeDioramaLayerMat(cypTexR, { fogScale: 0.24, swayAmp: 0.14 });

  // Primary foreground cypresses embracing the left & right edges of the plaza & palace wings
  const cypressSpecs = [
    { mat: cypMatL, pos: [-10.4, TERRACE2_Y + 6.45, -83.2], rotY: 0.20, w: 7.8, h: 13.8 },
    { mat: cypMatR, pos: [10.4,  TERRACE2_Y + 6.45, -83.2], rotY: -0.20, w: 7.8, h: 13.8 },
    { mat: cypMatL, pos: [-13.2, TERRACE2_Y + 7.20, -91.8], rotY: 0.12, w: 8.8, h: 15.4 },
    { mat: cypMatR, pos: [13.2,  TERRACE2_Y + 7.20, -91.8], rotY: -0.12, w: 8.8, h: 15.4 }
  ];
  const cypressMeshes = cypressSpecs.map((cs) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h, 2, 6), cs.mat);
    m.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    m.rotation.y = cs.rotY;
    m.renderOrder = 4;
    root.add(m);
    return m;
  });

  // Flanking Ming Cinnabar Courtyard Wing Walls (东西配殿红墙) tucked behind the foreground cypresses
  // Closes side horizon gaps organically without enclosing the open plaza!
  const wingWallsGroup = new THREE.Group();
  root.add(wingWallsGroup);
  for (const sd of [-1, 1]) {
    const ww = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 0.65), redWallMat);
    ww.position.set(sd * 14.4, TERRACE2_Y + STEP_RISE_TOTAL + 2.4, -95.8);
    ww.receiveShadow = true;
    const wDado = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.35, 0.78), slateWallMat);
    wDado.position.set(sd * 14.4, TERRACE2_Y + STEP_RISE_TOTAL + 0.5, -95.8);
    wingWallsGroup.add(ww, wDado);
    if (typeof makeMingCurvedEaveGeo === 'function') {
      const we = new THREE.Mesh(makeMingCurvedEaveGeo(8.8, 1.35, 0.56, 0.06, 0.08, 1), glazedEaveMats || glazedTileMat);
      we.position.set(sd * 14.4, TERRACE2_Y + STEP_RISE_TOTAL + 5.05, -95.6);
      we.rotation.y = Math.PI / 2;
      wingWallsGroup.add(we);
    }
  }

  /* ==========================================================================
     3. LAYER 2 MIDGROUND HERO: MONUMENTAL 2.5D REAL-PHOTO 紫霄大殿 (z = -95.4)
     ========================================================================== */
  const HALL_Z = -95.4;
  const HALL_W = 22.8;
  const HALL_H = 15.04; // exact 1440 / 950 aspect
  const HALL_BASE_Y = TERRACE2_Y + STEP_RISE_TOTAL - 0.25; // sits seamlessly into top Sumeru terrace!
  const HALL_CENTER_Y = HALL_BASE_Y + HALL_H * 0.5;

  const hallTex = loadTex('/real_v7/zixiao_diorama/zixiao_hall_cutout.webp', true);
  const hallMat = makeDioramaLayerMat(hallTex, { fogScale: 0.22, isHall: true });
  const hallMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallMat);
  hallMesh.position.set(0.0, HALL_CENTER_Y, HALL_Z);
  hallMesh.renderOrder = 3;
  root.add(hallMesh);

  /* ==========================================================================
     4. MID-DEPTH DRIFTING CLOUD-MIST VEIL (between Zixiao Hall & Zhanqi Peak!)
     ========================================================================== */
  const midMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: cloudSeaRealTex },
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uOpacity: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 uv1 = vUv * vec2(1.8, 1.1) + vec2(uTime * 0.016, 0.0);
        vec2 uv2 = vUv * vec2(2.9, 1.6) - vec2(uTime * 0.011, 0.005 * uTime);
        float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
        float wisp = smoothstep(0.32, 0.84, c);
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float a = wisp * edgeX * edgeY * 0.44 * uOpacity;
        if (a < 0.005) discard;
        vec3 col = mix(uFogColor, vec3(0.95, 0.97, 0.98), 0.55);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const midMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(54.0, 9.6), midMistMat);
  midMistMesh.position.set(0.0, TERRACE2_Y + 16.4, -103.5);
  midMistMesh.renderOrder = 2;
  root.add(midMistMesh);

  /* ==========================================================================
     5. LAYER 3 BACKGROUND HERO: REAL-PHOTO 展旗峰 RIDGE (z = -113.0)
     ========================================================================== */
  const peakTex = loadTex('/real_v7/zixiao_diorama/zixiao_zhanqi_peak.webp', true);
  const peakMat = makeDioramaLayerMat(peakTex, { fogScale: 0.18, isPeak: true });
  const peakMesh = new THREE.Mesh(new THREE.PlaneGeometry(66.0, 19.8), peakMat);
  peakMesh.position.set(0.0, TERRACE2_Y + 17.6, -113.0);
  peakMesh.renderOrder = 1;
  root.add(peakMesh);

  /* ==========================================================================
     6. DIRECT ON-HALL ARCHITECTURAL HOTSPOTS + MACRO DETAIL BLOOM STAGE
        (直接点大殿琉璃瓦、斗拱或「云外清都」古匾，触发局部放大精赏!)
     ========================================================================== */
  const hotspotRingGeo = new THREE.PlaneGeometry(1.55, 1.55);
  const hotspotEntries = ZIXIAO_HOTSPOTS.map((spot, idx) => {
    const wx = (spot.uv[0] - 0.5) * HALL_W;
    const wy = HALL_CENTER_Y + (spot.uv[1] - 0.5) * HALL_H;
    const wz = HALL_Z + 0.34;

    // Breathing Ming burnished-gold architectural hotspot halo directly on the palace facade
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: idx * 2.1 },
        uHover: { value: 0 },
        uOpacity: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        uniform float uHover;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float r = length(c);
          if (r > 1.0) discard;
          float pulse = fract(uTime * 0.38 + uPhase * 0.15);
          float rippleR = 0.22 + pulse * 0.72;
          float ripple = exp(-pow((r - rippleR) / 0.045, 2.0)) * (1.0 - pulse) * 0.75;
          float outerRing = exp(-pow((r - mix(0.42, 0.52, uHover)) / 0.036, 2.0)) * (0.72 + 0.28 * uHover);
          float coreDot = (1.0 - smoothstep(0.06, 0.16, r)) * (0.85 + 0.15 * uHover);
          float glow = exp(-r * r * 6.5) * (0.28 + 0.32 * uHover);
          float a = clamp(coreDot + outerRing + ripple + glow, 0.0, 1.0) * uOpacity;
          if (a < 0.01) discard;
          vec3 col = mix(vec3(0.95, 0.80, 0.44), vec3(1.0, 0.96, 0.84), coreDot * 0.75 + uHover * 0.25);
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const ringMesh = new THREE.Mesh(hotspotRingGeo, ringMat);
    ringMesh.position.set(wx, wy, wz);
    ringMesh.renderOrder = 6;
    root.add(ringMesh);

    // Generous invisible raycast hitbox covering the architectural region on the hall
    const hitMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spot.hitW || 3.4, spot.hitH || 2.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(wx, wy, wz + 0.05);
    hitMesh.userData = { kind: 'zixiao_hotspot', spot, spotIdx: idx };
    root.add(hitMesh);
    interactables.push(hitMesh);

    return {
      spot,
      idx,
      worldPos: new THREE.Vector3(wx, wy, wz),
      ringMat,
      ringMesh,
      hitMesh,
      hoverVal: 0
    };
  });

  // Unframed Song Ink-Bloom Macro Detail Loupe Plane (floats cleanly right in front of the inspected hall zone!)
  const detailTextures = new Map();
  ZIXIAO_HOTSPOTS.forEach((spot) => {
    detailTextures.set(spot.id, loadTex(spot.detailImg, true));
  });

  const detailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: detailTextures.get(ZIXIAO_HOTSPOTS[0].id) },
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uAnim: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uAnim;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(1.7, 3.1); a *= 0.5; }
        return v;
      }
      void main() {
        if (uAlpha < 0.01) discard;
        vec3 col = texture2D(uMap, vUv).rgb;
        float lum = dot(col, vec3(0.299, 0.587, 0.114));

        // Song Xuan-paper ink-to-color bloom when inspecting architectural macro detail
        if (uAnim < 0.995) {
          float wash = fbm(vUv * 4.2 + vec2(0.8, -0.4));
          float rad = length((vUv - 0.5) * vec2(0.92, 1.05));
          float field = rad * 0.56 + wash * 0.40;
          float front = uAnim * 1.24 - 0.06;
          float mask = smoothstep(field - 0.08, field + 0.06, front);
          float rim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
          vec3 inkPaper = mix(vec3(0.14, 0.18, 0.22), vec3(0.95, 0.92, 0.85), smoothstep(0.18, 0.84, lum));
          col = mix(inkPaper, col, mask);
          col += vec3(0.45, 0.34, 0.14) * rim * (1.0 - smoothstep(0.85, 1.0, uAnim));
        }

        // Hairline Ming gilded border — crisp museum loupe with ZERO heavy gallery frame or lamp!
        float bx = min(vUv.x, 1.0 - vUv.x);
        float by = min(vUv.y, 1.0 - vUv.y);
        float b = min(bx, by);
        float goldLine = (1.0 - smoothstep(0.007, 0.012, b)) * smoothstep(0.001, 0.004, b);
        col = mix(col, vec3(0.92, 0.78, 0.48), goldLine * 0.85);

        float outerSoft = smoothstep(0.0, 0.006, b);
        gl_FragColor = vec4(col, uAlpha * outerSoft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const detailPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 2.44), detailMat);
  detailPlane.visible = false;
  detailPlane.renderOrder = 9;
  const detailMatBack = new THREE.MeshBasicMaterial({ color: 0x0c1016, transparent: true, opacity: 0.0, depthWrite: false });
  const detailBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 2.64), detailMatBack);
  detailBackdrop.visible = false;
  detailBackdrop.renderOrder = 8;
  root.add(detailBackdrop, detailPlane);

  let activeDetailId = null;
  let activeUsesOverlay = false;
  let detailAnimVal = 1.0;
  let detailAlphaVal = 0.0;
  let censerBoost = 0.0;
  let sunPulseVal = 0.0;

  function showDetailForHotspot(spot, { replayInk = true } = {}) {
    const entry = hotspotEntries.find((e) => e.spot.id === spot.id);
    if (!entry) return null;
    activeDetailId = spot.id;
    sunPulseVal = 1.0;

    // Direct on-hall zoom for '云外清都' plaque (zero duplicate overlay!), macro detail loupe for dougong & tiles!
    if (spot.directZoom) {
      activeUsesOverlay = false;
      detailAlphaVal = 0.0;
      detailPlane.visible = false;
      detailBackdrop.visible = false;
      return {
        camPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.35, 11.4)),
        lookPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.15, 0))
      };
    }

    activeUsesOverlay = true;
    const tex = detailTextures.get(spot.id);
    if (tex) detailMat.uniforms.uMap.value = tex;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    detailAnimVal = (replayInk && !prefersReduced) ? 0.0 : 1.0;
    if (prefersReduced) detailAlphaVal = 1.0;

    // Position compact macro detail loupe cleanly centered between left & right editorial HUD columns
    const targetPos = entry.worldPos.clone().add(new THREE.Vector3(0, -0.25, 2.65));
    detailPlane.position.copy(targetPos);
    detailBackdrop.position.set(targetPos.x, targetPos.y, targetPos.z - 0.04);
    detailPlane.visible = true;
    detailBackdrop.visible = true;
    return {
      camPos: targetPos.clone().add(new THREE.Vector3(0, 0.0, 6.45)),
      lookPos: targetPos.clone()
    };
  }

  function replayDetailInk() {
    detailAnimVal = 0.0;
    sunPulseVal = 0.85;
  }

  function triggerCenserPlume() {
    censerBoost = 1.0;
    sunPulseVal = 0.65;
  }

  function update({ t, dt, camera, curFog, curFogDensity, state }) {
    const camZ = camera.position.z;
    // Show Act 2 diorama from Taiji Bridge peek through full plaza, smoothly parting into Act 3
    const inRange = camZ < -42.0 && camZ > -104.5;
    // Hide the 2.5D upright backdrop & cypresses once cleanly inside Act 3 (keeps plaza stone deck for back-glances)
    const showStage = camZ < -44.0 && camZ > -99.8;
    hallMesh.visible = showStage;
    midMistMesh.visible = showStage;
    peakMesh.visible = showStage;
    wingWallsGroup.visible = showStage;
    for (const cm of cypressMeshes) cm.visible = showStage;

    // Smooth doorway cloud-mist pass-through as camera walks past z = -90.2 toward zixiaoExitArch (-101.2)
    const passThrough = 1.0 - THREE.MathUtils.smoothstep(camZ, -97.6, -90.2);
    const inspectingZixiao = Boolean(state.inspecting && state.inspecting.kind === 'zixiao_hotspot');
    const effPass = inspectingZixiao ? 0.0 : passThrough;

    censerBoost = Math.max(0, censerBoost - dt * 0.42);
    sunPulseVal = Math.max(0, sunPulseVal - dt * 0.85);

    incenseMat.uniforms.uTime.value = t;
    incenseMat.uniforms.uBoost.value = censerBoost;
    incenseMat.uniforms.uOpacity.value = inRange ? (1.0 - effPass * 0.85) : 0.0;

    const camShiftX = THREE.MathUtils.clamp(camera.position.x, -4.0, 4.0);
    for (const m of [hallMat, peakMat, cypMatL, cypMatR]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uFogColor.value.copy(curFog);
      m.uniforms.uFogDensity.value = curFogDensity;
      m.uniforms.uPassThrough.value = effPass;
      m.uniforms.uSunPulse.value = sunPulseVal;
      m.uniforms.uInspectMix.value = inspectingZixiao ? 1.0 : 0.0;
      m.uniforms.uCamShiftX.value = camShiftX;
    }

    midMistMat.uniforms.uTime.value = t;
    midMistMat.uniforms.uFogColor.value.copy(curFog);
    midMistMat.uniforms.uOpacity.value = (1.0 - effPass) * (inspectingZixiao ? 0.45 : 1.0);

    // Update on-hall hotspot rings (visible calmly while standing in Act 2 open plaza)
    const hotspotsVisible = showStage && camZ < -64.0 && camZ > -92.5 && !inspectingZixiao;
    const hotspotFade = hotspotsVisible
      ? (1.0 - THREE.MathUtils.smoothstep(camZ, -68.5, -64.0)) * THREE.MathUtils.smoothstep(camZ, -92.5, -88.5)
      : 0.0;

    for (const he of hotspotEntries) {
      const isHov = Boolean(state.hoveredObj && state.hoveredObj === he.hitMesh);
      he.hoverVal += ((isHov ? 1 : 0) - he.hoverVal) * Math.min(1, dt * 8.0);
      he.ringMesh.visible = hotspotFade > 0.02;
      he.hitMesh.visible = hotspotFade > 0.08;
      he.ringMat.uniforms.uTime.value = t;
      he.ringMat.uniforms.uHover.value = he.hoverVal;
      he.ringMat.uniforms.uOpacity.value = hotspotFade * (0.84 + 0.16 * he.hoverVal);
    }

    // Update macro detail loupe plane during Zixiao architectural detail inspection
    const wantDetail = inspectingZixiao && activeDetailId !== null && activeUsesOverlay;
    detailAlphaVal += ((wantDetail ? 1.0 : 0.0) - detailAlphaVal) * Math.min(1, dt * 8.5);
    if (wantDetail && detailAnimVal < 1.0) {
      detailAnimVal = Math.min(1.0, detailAnimVal + dt * 1.15);
    }
    detailMat.uniforms.uTime.value = t;
    detailMat.uniforms.uAlpha.value = detailAlphaVal;
    detailMat.uniforms.uAnim.value = detailAnimVal;
    detailMatBack.opacity = detailAlphaVal * 0.82;
    detailPlane.visible = detailAlphaVal > 0.015;
    detailBackdrop.visible = detailAlphaVal > 0.015;
    if (!wantDetail && detailAlphaVal <= 0.015) activeDetailId = null;
  }

  return {
    root,
    hallMesh,
    peakMesh,
    censerGroup,
    censerPos: censerGroup.position,
    hotspotEntries,
    showDetailForHotspot,
    replayDetailInk,
    triggerCenserPlume,
    update
  };
}
