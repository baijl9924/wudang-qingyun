import * as THREE from 'three';
import { TERRACE2_Y, STAIR_Z1, ZIXIAO_HOTSPOTS, ZIXIAO_CENSER_INFO } from './scene-data.js?v=9';
import {
  makeDanbiDragonReliefMaps,
  makeCarvedBalustradeMaps,
  buildMingBronzeCenser,
  buildMingCloisterWings
} from './zixiao-craft.js?v=7';
import { buildZixiaoPalaceVestibule } from './zixiao-vestibule.js?v=5';
import { attachZixiaoBlenderAssets } from './zixiao-blender-assets.js?v=9';
import { buildZixiaoMountainGateFacade } from './zixiao-gate-facade.js?v=7';

/**
 * Act 2 — 「展」· 紫霄宫皇家崇台（Open Ming Courtyard + 3D Zixiao Hall Diorama + 展旗峰）
 */
export function buildZixiaoRoyalPlaza({ scene, loadTex, fogAct1, materials, interactables }) {
  const {
    redWallMat, slateWallMat, basaltWallMat, stoneMat,
    bronzeMat, timberMat, redPillarMat, glazedTileMat, glazedEaveMats,
    cloudPuffTexs, cloudSeaRealTex, makeMingCurvedEaveGeo
  } = materials;

  const basaltMat = basaltWallMat || slateWallMat;
  const root = new THREE.Group();
  root.name = 'ZixiaoRoyalPlazaDiorama';
  scene.add(root);

  const T2_Z_START = STAIR_Z1 - 0.68; // -66.88
  const BASIN_Z_END = -85.35;
  const STEP_Z0 = -85.20;
  const STEP_Z1 = -94.85;
  const STEP_RISE_TOTAL = 1.72;

  // Unified luxury minimalist dark bronze & amber lantern materials (matching v7-acts34.js!)
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f24,
    roughness: 0.40,
    metalness: 0.80,
    envMapIntensity: 1.20
  });
  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: new THREE.Color(0xff9c34),
    emissiveIntensity: 1.40,
    roughness: 0.34,
    metalness: 0.04
  });

  // Procedural chiseled Wudang bluestone PBR maps (low envMapIntensity eliminates dawn-HDRI lavender cast!)
  const balMaps = makeCarvedBalustradeMaps(4);
  const carvedBalMat = new THREE.MeshStandardMaterial({
    map: balMaps.map,
    normalMap: balMaps.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: balMaps.roughnessMap,
    color: 0x90a8b8,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14
  });

  const danbiMaps = makeDanbiDragonReliefMaps(4);
  const danbiMat = new THREE.MeshStandardMaterial({
    map: danbiMaps.map,
    normalMap: danbiMaps.normalMap,
    normalScale: new THREE.Vector2(1.65, 1.65),
    roughnessMap: danbiMaps.roughnessMap,
    color: 0x8ea6b6,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.14
  });

  /* ==========================================================================
     1. EXPANSIVE OPEN-AIR IMPERIAL COURTYARD, SKY-MIRROR CURBS & MING CLOISTER WINGS
        (27m 敞开丹墀广场 + 东西通透朱漆游廊与曲面孔雀蓝琉璃挑檐 — 呼应真实紫霄东西配殿!)
     ========================================================================== */
  const plazaGroup = new THREE.Group();
  root.add(plazaGroup);

  const wingLen = T2_Z_START - BASIN_Z_END; // ~18.47m
  const wingMidZ = (T2_Z_START + BASIN_Z_END) * 0.5;

  // Front entry threshold apron seamlessly docking behind zixiaoArch (z = -67.2)
  const frontEntryDeck = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.32, 1.55), stoneMat);
  frontEntryDeck.position.set(0, TERRACE2_Y - 0.14, T2_Z_START - 0.36);
  frontEntryDeck.receiveShadow = true;
  const frontGoldLip = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.028, 0.042), bronzeMat);
  frontGoldLip.position.set(0, TERRACE2_Y + 0.025, T2_Z_START - 1.12);
  plazaGroup.add(frontEntryDeck, frontGoldLip);

  buildMingCloisterWings({
    plazaGroup, TERRACE2_Y, wingLen, wingMidZ, materials,
    basaltMat, darkBronzeMat, amberLanternMat, carvedBalMat
  });

  const gateFacade = buildZixiaoMountainGateFacade({
    plazaGroup, TERRACE2_Y, STAIR_Z1, materials, fogAct1,
    basaltMat, darkBronzeMat, amberLanternMat, carvedBalMat
  });

  /* ==========================================================================
     2. MONUMENTAL 3-TIER SUMERU TERRACE, GRAND STEPS & CARVED `云龙丹陛` RAMP
        (三层青石须弥座崇台 + 雕刻云龙丹陛御道 — ZERO purple plastic coping!)
     ========================================================================== */
  const STEP_COUNT = 10;
  const stepRun = (STEP_Z0 - STEP_Z1) / STEP_COUNT;
  const stepRise = STEP_RISE_TOTAL / STEP_COUNT;

  // Split Central Imperial Flight of 10 Broad Weathered Wudang Bluestone Steps into clean Left & Right Flights
  // strictly flanking the carved `云龙丹陛` ramp (|x| ∈ [1.37, 4.65]) -> ZERO step/lip slicing through dragon relief!
  const flightW = 4.65 - 1.37; // 3.28m per side
  const flightMidX = (1.37 + 4.65) * 0.5; // 3.01m
  for (let i = 0; i < STEP_COUNT; i++) {
    const yTop = TERRACE2_Y + (i + 1) * stepRise;
    const zMid = STEP_Z0 - (i + 0.5) * stepRun;
    const stepH = (i + 1) * stepRise + 0.52;
    for (const sd of [-1, 1]) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(flightW, stepH, stepRun + 0.04), stoneMat);
      tread.position.set(sd * flightMidX, yTop - stepH * 0.5, zMid);
      tread.receiveShadow = true;
      plazaGroup.add(tread);

      // Subtle antique-gold step-tier nosing every 3 steps cleanly flanking the Danbi ramp
      if (i === 0 || i === 3 || i === 6 || i === STEP_COUNT - 1) {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(flightW - 0.08, 0.024, 0.036), bronzeMat);
        lip.position.set(sd * flightMidX, yTop + 0.006, zMid + stepRun * 0.48);
        plazaGroup.add(lip);
      }
    }
  }

  // Stepped 3-Tier Sumeru Bluestone Retaining Terrace Wings strictly starting at |x| = 4.90 (ZERO cheek-wall/post collision!)
  const tierConfigs = [
    { zFront: -85.45, zBack: -88.70, h: 0.62 },
    { zFront: -88.70, zBack: -91.85, h: 1.18 },
    { zFront: -91.85, zBack: -95.08, h: STEP_RISE_TOTAL - 0.004 }
  ];
  for (const sd of [-1, 1]) {
    for (let ti = 0; ti < tierConfigs.length; ti++) {
      const tc = tierConfigs[ti];
      const depth = tc.zFront - tc.zBack;
      const zMid = (tc.zFront + tc.zBack) * 0.5;
      const wTier = 10.22;
      const xMid = sd * (4.90 + wTier * 0.5); // strictly [4.90 .. 15.12]

      // Solid weathered bluestone Sumeru terrace retaining mass + dark basalt base/coping trims
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wTier, tc.h + 0.40, depth), slateWallMat);
      wall.position.set(xMid, TERRACE2_Y + tc.h * 0.5 - 0.20, zMid);
      wall.receiveShadow = true;
      const topSlab = new THREE.Mesh(new THREE.BoxGeometry(wTier, 0.12, depth + 0.04), stoneMat);
      topSlab.position.set(xMid, TERRACE2_Y + tc.h - 0.04, zMid);
      topSlab.receiveShadow = true;
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(wTier, 0.032, 0.04), bronzeMat);
      frontTrim.position.set(xMid, TERRACE2_Y + tc.h + 0.025, tc.zFront + 0.04);
      plazaGroup.add(wall, topSlab, frontTrim);

      // Carved Ming Bluestone Balustrade along each Sumeru terrace front edge (starts cleanly at |x| = 5.04!)
      const balH = 0.56;
      const balY = TERRACE2_Y + tc.h + 0.02;
      const balW = wTier - 0.42;
      const balMidX = sd * (5.08 + balW * 0.5);
      const balPanel = new THREE.Mesh(new THREE.BoxGeometry(balW, balH, 0.12), carvedBalMat);
      balPanel.position.set(balMidX, balY + balH * 0.5, tc.zFront - 0.10);
      balPanel.castShadow = true;
      const balTop = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.06, 0.065, 0.20), basaltMat);
      balTop.position.set(balMidX, balY + balH + 0.03, tc.zFront - 0.10);
      const balGold = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.06, 0.020, 0.22), bronzeMat);
      balGold.position.set(balMidX, balY + balH + 0.068, tc.zFront - 0.10);
      plazaGroup.add(balPanel, balTop, balGold);

      // Architectural dark-bronze & stone newel stanchions (innermost post at |x| = 5.08, 32cm clear of stair cheek-wall!)
      for (let pk = 0; pk <= 3; pk++) {
        const px = sd * (5.08 + pk * 3.16);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, balH + 0.20, 0.22), basaltMat);
        post.position.set(px, balY + (balH + 0.20) * 0.5, tc.zFront - 0.10);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.26), bronzeMat);
        cap.position.set(px, balY + balH + 0.22, tc.zFront - 0.10);
        plazaGroup.add(post, cap);
      }
    }
  }

  // Upper Sumeru Terrace Landing Front Threshold strictly bounded z ∈ [-95.10, -94.82], yTop = 5.316 (ZERO Z-fighting with Hall floor!)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(27.0, 2.2, 0.28), stoneMat);
  upperDeck.position.set(0, TERRACE2_Y + STEP_RISE_TOTAL - 1.104, -94.96);
  upperDeck.receiveShadow = true;
  // Fallback grounded dark-basalt foundation sill (hidden automatically once zixiao_main_hall.glb loads!)
  const hallSillPlinthL = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), basaltMat);
  hallSillPlinthL.position.set(-6.10, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  const hallSillPlinthR = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), basaltMat);
  hallSillPlinthR.position.set(6.10, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  plazaGroup.add(upperDeck, hallSillPlinthL, hallSillPlinthR);

  // Carved Ming Imperial Cloud-Dragon Ramp (`云龙丹陛`) with exact right-triangular masonry under-wedge (ZERO flat box protrusion!)
  const rampLen = Math.hypot(STEP_Z0 - STEP_Z1, STEP_RISE_TOTAL);
  const rampAng = Math.atan2(STEP_RISE_TOTAL, STEP_Z0 - STEP_Z1);
  const rampMidY = TERRACE2_Y + STEP_RISE_TOTAL * 0.5 + 0.065;
  const rampMidZ = (STEP_Z0 + STEP_Z1) * 0.5;
  const dbShape = new THREE.Shape([
    new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.14), new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y - 0.14),
    new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y + STEP_RISE_TOTAL - 0.04), new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.04)
  ]);
  const dbGeo = new THREE.ExtrudeGeometry(dbShape, { depth: 2.68, bevelEnabled: false });
  dbGeo.rotateY(Math.PI / 2); dbGeo.translate(-1.34, 0, 0);
  const danbiBacking = new THREE.Mesh(dbGeo, slateWallMat);
  const danbiMesh = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.16, rampLen), danbiMat);
  danbiMesh.position.set(0, rampMidY, rampMidZ);
  danbiMesh.rotation.x = rampAng;
  danbiMesh.receiveShadow = true;
  const danbiSideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.20, rampLen), basaltMat);
  danbiSideL.position.set(-1.31, rampMidY + 0.02, rampMidZ);
  danbiSideL.rotation.x = rampAng;
  const danbiSideR = danbiSideL.clone();
  danbiSideR.position.x = 1.31;
  const danbiGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, rampLen), bronzeMat);
  danbiGoldL.position.set(-1.31, rampMidY + 0.125, rampMidZ);
  danbiGoldL.rotation.x = rampAng;
  const danbiGoldR = danbiGoldL.clone();
  danbiGoldR.position.x = 1.31;
  plazaGroup.add(danbiBacking, danbiMesh, danbiSideL, danbiSideR, danbiGoldL, danbiGoldR);

  // Sleek Stepped Stairway Cheek-Walls & Bronze Handrails flanking Central Steps cleanly at |x| = 4.76 (no overhang, zero collision!)
  for (const sd of [-1, 1]) {
    const sCurb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, rampLen - 0.12), basaltMat);
    sCurb.position.set(sd * 4.76, rampMidY + 0.12, rampMidZ);
    sCurb.rotation.x = rampAng;
    sCurb.castShadow = true;
    const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.040, rampLen - 0.10), bronzeMat);
    sRail.position.set(sd * 4.76, rampMidY + 0.78, rampMidZ);
    sRail.rotation.x = rampAng;
    plazaGroup.add(sCurb, sRail);

    for (let k = 0; k <= 3; k++) {
      const f = k / 3;
      const pz = STEP_Z0 - f * (STEP_Z0 - STEP_Z1);
      const py = TERRACE2_Y + f * STEP_RISE_TOTAL;
      const stPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.18), darkBronzeMat);
      stPost.position.set(sd * 4.76, py + 0.42, pz);
      const stCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), bronzeMat);
      stCap.position.set(sd * 4.76, py + 0.86, pz);
      plazaGroup.add(stPost, stCap);
    }
  }

  /* ==========================================================================
     3. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`, z = -83.10)
     ========================================================================== */
  const censer = buildMingBronzeCenser({
    bronzeMat,
    basaltMat,
    slateMat: slateWallMat,
    stoneMat,
    censerInfo: ZIXIAO_CENSER_INFO,
    interactables,
    maxAniso: 4
  });
  censer.group.position.set(0.0, TERRACE2_Y + 0.06, -83.10);
  root.add(censer.group);

  /* ==========================================================================
     4. LAYER 2 HERO: COMPLETE DOUBLE-EAVE 2.5D 紫霄大殿 + REAL OPEN DOORWAY PORTAL
        & TRUE 3D MING PALACE SANCTUARY VESTIBULE (真·穿殿过堂，零穿模、零切边!)
     ========================================================================== */
  const HALL_Z = -95.12;
  const HALL_W = 26.8;
  const HALL_H = HALL_W * (1046 / 1960); // exact 1960x1046 complete flying-eave aspect = 14.303m
  const HALL_BASE_Y = TERRACE2_Y + STEP_RISE_TOTAL - 0.04;
  const HALL_CENTER_Y = HALL_BASE_Y + HALL_H * 0.5;

  const vestibule = buildZixiaoPalaceVestibule({
    root, TERRACE2_Y, STEP_RISE_TOTAL, HALL_Z,
    materials, basaltMat, darkBronzeMat, amberLanternMat
  });

  const hallTex = loadTex('/real_v7/zixiao_diorama/zixiao_hall_cutout.webp?v=5', true);
  const hallDepthTex = loadTex('/real_v7/zixiao_diorama/zixiao_hall_depth.webp?v=5', false);

  const hallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: hallTex },
      uDepthMap: { value: hallDepthTex },
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.004 },
      uOpacity: { value: 1.0 },
      uPassThrough: { value: 0.0 },
      uSunPulse: { value: 0.0 },
      uInspectMix: { value: 0.0 },
      uInspectDirect: { value: 0.0 },
      uInspectFocusUv: { value: new THREE.Vector2(0.50, 0.42) },
      uHallSize: { value: new THREE.Vector2(HALL_W, HALL_H) }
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
      uniform sampler2D uDepthMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uOpacity;
      uniform float uPassThrough;
      uniform float uSunPulse;
      uniform float uInspectMix;
      uniform float uInspectDirect;
      uniform vec2 uInspectFocusUv;
      uniform vec2 uHallSize;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        // 6-Step Tangent-Space Parallax Occlusion Mapping (POM) driven by true 3D camera view vector!
        // Anchor reference plane at hRef = 0.42 (main cinnabar wall) so sill stays locked to 3D terrace,
        // while overhanging double eaves (0.96) physically project forward & open sanctuary doorway (0.04) recedes!
        vec3 toCam = cameraPosition - vW;
        float vz = max(abs(toCam.z), 4.5);
        vec2 viewSlope = clamp(vec2(toCam.x / vz, toCam.y / vz), vec2(-0.55, -0.35), vec2(0.55, 0.35));
        float pomStrength = 0.038 * (1.0 - uInspectMix * 0.65);

        vec2 curUv = vUv;
        float h = texture2D(uDepthMap, curUv).r;
        // 3-step iterative fixed-point relief refinement (silky 2.5D overhang at 2x GPU speed!)
        for (int i = 0; i < 3; i++) {
          float dh = h - 0.42;
          vec2 targetUv = clamp(vUv - viewSlope * vec2(1.0, uHallSize.x / uHallSize.y) * (dh * pomStrength), vec2(0.002), vec2(0.998));
          curUv = mix(curUv, targetUv, 0.68);
          h = texture2D(uDepthMap, curUv).r;
        }

        // Preserve razor-sharp silhouette alpha along outer flying roof eaves (blend raw & POM alpha at edges)
        vec4 smp = texture2D(uMap, curUv);
        float baseAlpha = texture2D(uMap, vUv).a;
        float alpha = mix(smp.a, max(smp.a, baseAlpha), smoothstep(0.70, 0.96, vUv.y) * 0.35) * uOpacity;
        if (alpha < 0.015) discard;
        vec3 col = smp.rgb;

        // 1. Living Song-morning sunlight drift + gentle tile glaze specular along double peacock-blue eaves!
        float sunWave = sin(curUv.x * 3.6 - uTime * 0.24 + curUv.y * 1.3) * 0.5 + 0.5;
        col *= (0.95 + 0.075 * sunWave + uSunPulse * 0.07);
        float tileBand = smoothstep(0.52, 0.62, curUv.y) * (1.0 - smoothstep(0.88, 0.96, curUv.y));
        float glazeSpec = pow(max(0.0, sin(curUv.x * 14.0 - viewSlope.x * 4.5 - uTime * 0.26) * 0.5 + 0.5), 4.5);
        col += vec3(0.42, 0.78, 0.86) * tileBand * glazeSpec * 0.08;

        // 2. Warm antique-gold breath on the three imperial plaques (vUv.y ∈ [0.35, 0.48])
        float plaqueBand = smoothstep(0.34, 0.39, curUv.y) * (1.0 - smoothstep(0.47, 0.52, curUv.y));
        col += vec3(0.95, 0.80, 0.44) * plaqueBand * (0.02 + 0.055 * uSunPulse);

        // 3. Cinema Inspection Focus-Pull Dimming: softens bright flanks behind editorial left/right HUD columns!
        if (uInspectMix > 0.005) {
          vec2 fdUv = (curUv - uInspectFocusUv) * vec2(1.55, 1.85);
          float focusSpot = exp(-dot(fdUv, fdUv) * 2.8);
          float flankDim = mix(0.42, 0.52, uInspectDirect);
          float mult = mix(flankDim, 1.04, focusSpot * uInspectDirect);
          col *= mix(1.0, mult, uInspectMix);
        }

        // Real alpha=0 central doorway opens straight into the 3D palace vestibule — zero radial photo dissolve!
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * 0.20 * dist * (1.0 - uInspectMix * 0.88);
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.26);
        col = mix(col, uFogColor, fogF);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const hallMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallMat);
  hallMesh.position.set(0.0, HALL_CENTER_Y, HALL_Z);
  hallMesh.renderOrder = 3;
  root.add(hallMesh);

  /* ==========================================================================
     5. DISTINCT NON-MIRRORED ANCIENT WUDANG CYPRESSES + BACKLIT MOUNTAIN MIST
        + 110° CURVED PANORAMIC 展旗峰 RIDGE ARC (ZERO flat-card side edges!)
     ========================================================================== */
  function makeFoliageOrPeakMat(tex, { fogScale = 0.22, swayAmp = 0.0, isPeak = false, flipX = false } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: flipX ? THREE.BackSide : THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.004 },
        uFogScale: { value: fogScale },
        uOpacity: { value: 1.0 },
        uPassThrough: { value: 0.0 },
        uInspectMix: { value: 0.0 },
        uPreArchFog: { value: 0.0 },
        uSwayAmp: { value: swayAmp },
        uIsPeak: { value: isPeak ? 1.0 : 0.0 },
        uFlipX: { value: flipX ? 1.0 : 0.0 }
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
            float crown = smoothstep(0.22, 0.95, uv.y);
            p.x += sin(uTime * 0.78 + position.x * 0.35 + uv.y * 2.4) * uSwayAmp * crown;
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
        uniform float uInspectMix;
        uniform float uPreArchFog;
        uniform float uIsPeak;
        uniform float uFlipX;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec4 smp = texture2D(uMap, uv);
          float alpha = smp.a * uOpacity;
          if (alpha < 0.015) discard;
          vec3 col = smp.rgb;

          if (uIsPeak > 0.5) {
            float ridgeLight = smoothstep(0.42, 0.95, uv.y);
            float drift = sin(uv.x * 4.6 + uTime * 0.14) * 0.5 + 0.5;
            col *= (0.94 + 0.08 * drift * ridgeLight);
            col *= mix(1.0, 0.50, uInspectMix);
            alpha *= (1.0 - smoothstep(0.18, 0.78, uPassThrough));
          } else {
            col *= mix(1.0, 0.52, uInspectMix);
            alpha *= (1.0 - smoothstep(0.28, 0.88, uPassThrough));
          }

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist * (1.0 - uInspectMix * 0.85);
          float maxFog = mix(uIsPeak > 0.5 ? 0.34 : 0.28, 0.78, uPreArchFog);
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, maxFog);
          col = mix(col, uFogColor, fogF);

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  // Distinct left & right ancient Wudang cypress clusters positioned strictly OUTSIDE cloisters (|x| > 16m)
  // and strictly BEHIND Zixiao Hall (z < -98m) — ZERO geometric intersection with roofs, balustrades, or each other!
  const cypTexL = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_l.webp?v=3', true);
  const cypTexR = loadTex('/real_v7/zixiao_diorama/zixiao_cypress_r.webp?v=3', true);
  const cypMatL = makeFoliageOrPeakMat(cypTexL, { fogScale: 0.24, swayAmp: 0.12 });
  const cypMatR = makeFoliageOrPeakMat(cypTexR, { fogScale: 0.24, swayAmp: 0.12 });

  const cypressSpecs = [
    { mat: cypMatL, pos: [-21.6, TERRACE2_Y + 7.6,  -77.5], rotY: 0.46, w: 8.8,  h: 13.8 },
    { mat: cypMatR, pos: [ 21.8, TERRACE2_Y + 7.8,  -77.5], rotY: -0.46, w: 8.8, h: 13.8 },
    { mat: cypMatL, pos: [-20.5, TERRACE2_Y + 8.2,  -86.6], rotY: 0.34, w: 9.2,  h: 14.8 },
    { mat: cypMatR, pos: [ 20.7, TERRACE2_Y + 8.4,  -86.6], rotY: -0.34, w: 9.2, h: 14.8 },
    // Rear cypresses placed cleanly outside 3D Hall's ±12.89m lower flying eaves (inner |x| >= 13.57m -> ZERO clipping!)
    { mat: cypMatL, pos: [-19.4, TERRACE2_Y + 9.6, -103.2], rotY: 0.16, w: 11.8, h: 18.4 },
    { mat: cypMatR, pos: [ 19.6, TERRACE2_Y + 9.8, -103.2], rotY: -0.16, w: 11.8, h: 18.4 }
  ];
  const cypressMeshes = cypressSpecs.map((cs) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h, 2, 6), cs.mat);
    m.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    m.rotation.y = cs.rotY;
    m.renderOrder = 2;
    root.add(m);
    return m;
  });

  // Attach deferred 60fps Blender 3D Hero Assets (Main Hall & Bronze Censer; trees/peak stay photographic!)
  const blenderAssets = attachZixiaoBlenderAssets({
    root,
    TERRACE2_Y,
    STEP_RISE_TOTAL,
    HALL_Z,
    censer,
    hallMesh,
    vestibule,
    fallbackSills: [hallSillPlinthL, hallSillPlinthR]
  });

  // Layered Drifting Mountain Cloud-Mist Ribbon + Real Photographic Cloud Puffs separating Hall & Zhanqi Peak!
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
        vec2 uv1 = vUv * vec2(2.0, 1.1) + vec2(uTime * 0.014, 0.0);
        vec2 uv2 = vUv * vec2(3.1, 1.5) - vec2(uTime * 0.009, 0.004 * uTime);
        float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
        float wisp = smoothstep(0.30, 0.84, c);
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.64, 1.0, vUv.y));
        float a = wisp * edgeX * edgeY * 0.42 * uOpacity;
        if (a < 0.005) discard;
        vec3 col = mix(uFogColor, vec3(0.95, 0.97, 0.98), 0.56);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const midMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(66.0, 10.2), midMistMat);
  midMistMesh.position.set(0.0, TERRACE2_Y + 16.6, -104.5);
  midMistMesh.renderOrder = 2;
  root.add(midMistMesh);

  // 4 Backlit Photographic Valley Cloud Puffs drifting slowly behind Zixiao Hall eaves
  const valleyPuffs = [];
  if (Array.isArray(cloudPuffTexs) && cloudPuffTexs.length > 0) {
    const puffConfigs = [
      { x: -17.5, y: TERRACE2_Y + 14.8, z: -102.5, w: 20.0, h: 7.5, speed: 0.36, texIdx: 0 },
      { x:  16.0, y: TERRACE2_Y + 15.6, z: -105.0, w: 22.0, h: 8.2, speed: -0.28, texIdx: 1 },
      { x:  -5.5, y: TERRACE2_Y + 17.4, z: -108.5, w: 24.0, h: 8.0, speed: 0.22, texIdx: 2 },
      { x:   8.5, y: TERRACE2_Y + 13.8, z: -101.8, w: 18.0, h: 6.8, speed: -0.32, texIdx: 3 }
    ];
    for (const pc of puffConfigs) {
      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: cloudPuffTexs[pc.texIdx % cloudPuffTexs.length] },
          uOpacity: { value: 0.42 },
          uFogColor: { value: fogAct1.clone() }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uOpacity;
          uniform vec3 uFogColor;
          varying vec2 vUv;
          void main() {
            vec4 s = texture2D(uMap, vUv);
            if (s.a < 0.015) discard;
            float edge = smoothstep(0.0, 0.20, vUv.x) * smoothstep(0.0, 0.20, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.18, 1.0 - vUv.y);
            vec3 col = mix(uFogColor * 0.96, vec3(0.96, 0.97, 0.99), smoothstep(0.25, 0.88, vUv.y) * 0.65);
            float a = s.a * edge * uOpacity;
            if (a < 0.006) discard;
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(pc.w, pc.h), pMat);
      pm.position.set(pc.x, pc.y, pc.z);
      pm.renderOrder = 2;
      root.add(pm);
      valleyPuffs.push({ mesh: pm, mat: pMat, baseX: pc.x, speed: pc.speed });
    }
  }

  // 110° Curved Panoramic 展旗峰 Mountain Cylinder Arc wrapping gracefully behind palace & cloisters!
  const peakTex = loadTex('/real_v7/zixiao_diorama/zixiao_zhanqi_peak.webp?v=2', true);
  const peakMat = makeFoliageOrPeakMat(peakTex, { fogScale: 0.16, isPeak: true, flipX: true });
  const PEAK_ARC_R = 45.0;
  const PEAK_ARC_RAD = 1.92; // ~110 deg seamless panorama
  const peakGeo = new THREE.CylinderGeometry(
    PEAK_ARC_R, PEAK_ARC_R, 24.0, 56, 1, true, Math.PI - PEAK_ARC_RAD * 0.5, PEAK_ARC_RAD
  );
  const peakMesh = new THREE.Mesh(peakGeo, peakMat);
  peakMesh.position.set(0.0, TERRACE2_Y + 17.6, -71.0); // arc apex at z = -116.0
  peakMesh.renderOrder = 1;
  root.add(peakMesh);

  /* ==========================================================================
     6. DIRECT ON-HALL ARCHITECTURAL HOTSPOTS + MACRO DETAIL BLOOM STAGE
        (Balanced 3-point triangle on hall facade + unframed Song-ink macro loupe!)
     ========================================================================== */
  // Refined Architectural Hotspots anchored directly on the TRUE 3D Zixiao Hall facade surfaces (ZERO occlusion or red bullseyes!)
  const HALL_3D_HOTSPOT_POS = {
    zixiao_plaque:  [ 0.00, 10.52, -94.30], // Flush in front of 3D 「紫霄殿 / 云外清都」 plaques!
    zixiao_dougong: [ 5.85, 11.45, -93.62], // Flush on lower-right 3D Ming Dougong bracket frieze!
    zixiao_tiles:   [-7.10, 11.88, -93.12]  // Flush on lower-left sweeping peacock-blue glazed flying eave!
  };
  const hotspotRingGeo = new THREE.PlaneGeometry(0.86, 0.86);
  const hotspotEntries = ZIXIAO_HOTSPOTS.map((spot, idx) => {
    const p3 = HALL_3D_HOTSPOT_POS[spot.id];
    const wx = p3 ? p3[0] : (spot.uv[0] - 0.5) * HALL_W;
    const wy = p3 ? p3[1] : HALL_CENTER_Y + (spot.uv[1] - 0.5) * HALL_H;
    const wz = p3 ? p3[2] : HALL_Z + 0.36;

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
          float pulse = fract(uTime * 0.36 + uPhase * 0.15);
          float rippleR = 0.22 + pulse * 0.72;
          float ripple = exp(-pow((r - rippleR) / 0.042, 2.0)) * (1.0 - pulse) * 0.70;
          float outerRing = exp(-pow((r - mix(0.40, 0.50, uHover)) / 0.032, 2.0)) * (0.74 + 0.26 * uHover);
          float coreDot = (1.0 - smoothstep(0.05, 0.14, r)) * (0.88 + 0.12 * uHover);
          float glow = exp(-r * r * 7.0) * (0.26 + 0.32 * uHover);
          float a = clamp(coreDot * 0.85 + outerRing * 0.65 + ripple * 0.52 + glow * 0.45, 0.0, 0.82) * uOpacity;
          if (a < 0.01) discard;
          vec3 col = mix(vec3(0.95, 0.82, 0.50), vec3(1.0, 0.97, 0.88), coreDot * 0.78 + uHover * 0.22);
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const ringMesh = new THREE.Mesh(hotspotRingGeo, ringMat);
    ringMesh.position.set(wx, wy, wz);
    ringMesh.renderOrder = 6;
    root.add(ringMesh);

    const hitMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spot.hitW || 3.6, spot.hitH || 2.1),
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

        float bx = min(vUv.x, 1.0 - vUv.x);
        float by = min(vUv.y, 1.0 - vUv.y);
        float b = min(bx, by);
        float goldLine = (1.0 - smoothstep(0.006, 0.011, b)) * smoothstep(0.001, 0.004, b);
        col = mix(col, vec3(0.92, 0.78, 0.48), goldLine * 0.85);

        float outerSoft = smoothstep(0.0, 0.005, b);
        gl_FragColor = vec4(col, uAlpha * outerSoft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const detailPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.20, 2.40), detailMat);
  detailPlane.visible = false;
  detailPlane.renderOrder = 9;
  const detailMatBack = new THREE.MeshBasicMaterial({ color: 0x0b1016, transparent: true, opacity: 0.0, depthWrite: false });
  const detailBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 2.62), detailMatBack);
  detailBackdrop.visible = false;
  detailBackdrop.renderOrder = 8;
  root.add(detailBackdrop, detailPlane);

  let activeUsesOverlay = false;
  let detailAnimVal = 1.0;
  let detailAlphaVal = 0.0;
  let inspectMixVal = 0.0;
  let inspectDirectVal = 0.0;
  let censerBoost = 0.0;
  let sunPulseVal = 0.0;

  function showDetailForHotspot(spot, { replayInk = true } = {}) {
    const entry = hotspotEntries.find((e) => e.spot.id === spot.id);
    if (!entry) return null;
    sunPulseVal = 1.0;
    hallMat.uniforms.uInspectFocusUv.value.set(spot.uv[0], spot.uv[1]);

    if (spot.directZoom) {
      activeUsesOverlay = false;
      inspectDirectVal = 1.0;
      detailAlphaVal = 0.0;
      detailPlane.visible = false;
      detailBackdrop.visible = false;
      return {
        camPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.20, 10.6)),
        lookPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.05, 0))
      };
    }

    activeUsesOverlay = true;
    inspectDirectVal = 0.0;
    const tex = detailTextures.get(spot.id);
    if (tex) detailMat.uniforms.uMap.value = tex;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    detailAnimVal = (replayInk && !prefersReduced) ? 0.0 : 1.0;
    if (prefersReduced) detailAlphaVal = 1.0;

    // Position compact macro detail loupe cleanly centered between left & right editorial HUD columns
    const targetPos = entry.worldPos.clone().add(new THREE.Vector3(0, -0.20, 2.70));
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
    sunPulseVal = 0.95;
    censerBoost = Math.max(censerBoost, 0.85);
    blenderAssets.triggerSunSweep?.();
  }

  function triggerCenserPlume() {
    censerBoost = 1.0;
    sunPulseVal = 0.65;
  }

  function update({ t, dt, camera, curFog, curFogDensity, state }) {
    const camZ = camera.position.z;
    const inRange = camZ < -20.0 && camZ > -118.0;
    const usingBlenderHall = blenderAssets.state.hasHall;
    // Continuous 36m smoothstep fade-in across Act 1 -> Taiji Cloud Bridge (-24m -> -60m):
    // ZERO sudden pop-in of trees, Zhanqi Peak, or mountain mist when approaching zixiaoArch!
    const approachFade = 1.0 - THREE.MathUtils.smoothstep(camZ, -60.0, -24.0);
    const preArchFog = THREE.MathUtils.smoothstep(camZ, -68.0, -44.0);

    const showHall = !usingBlenderHall && camZ < -20.0 && camZ > -95.32;
    const showRearBackdrop = camZ < -23.5 && camZ > -99.5 && approachFade > 0.004;
    const showVestibule = !usingBlenderHall && camZ < -20.0 && camZ > -116.0;
    hallMesh.visible = showHall;
    midMistMesh.visible = showRearBackdrop;
    peakMesh.visible = showRearBackdrop;
    for (const cm of cypressMeshes) cm.visible = showRearBackdrop;
    for (const vp of valleyPuffs) vp.mesh.visible = showRearBackdrop;
    vestibule.update(t, showVestibule);
    gateFacade.update(t, curFog, camZ);
    blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost });

    // Rear mountain backdrop & valley mist dissolve smoothly right as you cross into the hall (-93.5 -> -98.8)
    // so looking out the open rear portico reveals crystal-clear 3D sunlit mountain sky & rear courtyard!
    const passThrough = 1.0 - THREE.MathUtils.smoothstep(camZ, -98.8, -93.5);
    const inspectingZixiao = Boolean(state.inspecting && state.inspecting.kind === 'zixiao_hotspot');
    const effPass = inspectingZixiao ? 0.0 : passThrough;

    censerBoost = Math.max(0, censerBoost - dt * 0.42);
    sunPulseVal = Math.max(0, sunPulseVal - dt * 0.85);
    inspectMixVal = THREE.MathUtils.lerp(inspectMixVal, inspectingZixiao ? 1.0 : 0.0, Math.min(1, dt * 6.5));

    censer.incenseMat.uniforms.uTime.value = t;
    censer.incenseMat.uniforms.uBoost.value = censerBoost;
    censer.incenseMat.uniforms.uOpacity.value = inRange ? approachFade * (1.0 - effPass * 0.85) : 0.0;
    censer.emberMat.uniforms.uTime.value = t;
    censer.emberMat.uniforms.uBoost.value = censerBoost;

    hallMat.uniforms.uTime.value = t;
    hallMat.uniforms.uFogColor.value.copy(curFog);
    hallMat.uniforms.uFogDensity.value = curFogDensity;
    hallMat.uniforms.uPassThrough.value = 0.0;
    hallMat.uniforms.uSunPulse.value = sunPulseVal;
    hallMat.uniforms.uInspectMix.value = inspectMixVal;
    hallMat.uniforms.uInspectDirect.value = inspectDirectVal;
    hallMat.uniforms.uOpacity.value = showHall ? approachFade : 0.0;

    for (const m of [peakMat, cypMatL, cypMatR]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uFogColor.value.copy(curFog);
      m.uniforms.uFogDensity.value = curFogDensity;
      m.uniforms.uPassThrough.value = effPass;
      m.uniforms.uInspectMix.value = inspectMixVal;
      m.uniforms.uPreArchFog.value = preArchFog;
      m.uniforms.uOpacity.value = showRearBackdrop ? approachFade : 0.0;
    }

    midMistMat.uniforms.uTime.value = t;
    midMistMat.uniforms.uFogColor.value.copy(curFog);
    midMistMat.uniforms.uOpacity.value = showRearBackdrop ? approachFade * (1.0 - effPass * 0.85) * (1.0 - inspectMixVal * 0.45) : 0.0;

    for (const vp of valleyPuffs) {
      vp.mesh.position.x = vp.baseX + Math.sin(t * 0.085 + vp.baseX * 0.2) * 3.2 * Math.sign(vp.speed);
      vp.mat.uniforms.uFogColor.value.copy(curFog);
      vp.mat.uniforms.uOpacity.value = showRearBackdrop ? approachFade * 0.40 * (1.0 - effPass * 0.90) * (1.0 - inspectMixVal * 0.55) : 0.0;
    }

    // Hotspot breathing rings: bloom cleanly ONLY AFTER the Act 2 poetry curtain dissolves (zero overlap, matching Act 4!)
    const act2Clear = 1.0 - THREE.MathUtils.smoothstep(state.act2CurtainVis || 0, 0.0, 0.08);
    const spotVis = (camZ < -72.2 && camZ > -92.0 && !inspectingZixiao)
      ? (1.0 - THREE.MathUtils.smoothstep(camZ, -74.2, -72.2)) * THREE.MathUtils.smoothstep(camZ, -92.0, -88.5) * act2Clear
      : 0.0;
    const hoveredSpotId = state.hoveredObj && state.hoveredObj.userData && state.hoveredObj.userData.kind === 'zixiao_hotspot'
      ? state.hoveredObj.userData.spot.id : null;
    for (const he of hotspotEntries) {
      const wantH = hoveredSpotId === he.spot.id ? 1.0 : 0.0;
      he.hoverVal = THREE.MathUtils.lerp(he.hoverVal, wantH, Math.min(1, dt * 8.0));
      he.ringMat.uniforms.uTime.value = t;
      he.ringMat.uniforms.uHover.value = he.hoverVal;
      he.ringMat.uniforms.uOpacity.value = spotVis * (0.80 + 0.20 * he.hoverVal);
      he.ringMesh.visible = spotVis > 0.01;
    }

    // Macro detail loupe plane animation (Song ink-to-color bloom)
    const wantDetail = inspectingZixiao && activeUsesOverlay ? 1.0 : 0.0;
    detailAlphaVal = THREE.MathUtils.lerp(detailAlphaVal, wantDetail, Math.min(1, dt * 6.5));
    if (wantDetail > 0.5 && detailAnimVal < 1.0) {
      detailAnimVal = Math.min(1.0, detailAnimVal + dt * 0.46);
    }
    const showDetail = detailAlphaVal > 0.012;
    detailPlane.visible = showDetail;
    detailBackdrop.visible = showDetail;
    if (showDetail) {
      detailMat.uniforms.uTime.value = t;
      detailMat.uniforms.uAlpha.value = detailAlphaVal;
      detailMat.uniforms.uAnim.value = detailAnimVal;
      detailMatBack.opacity = detailAlphaVal * 0.80;
    }
  }

  function dispose() {
    for (const tex of detailTextures.values()) tex?.dispose?.();
    detailTextures.clear();
    blenderAssets.dispose?.();
  }
  return {
    root, hallMesh, hallMat, peakMesh,
    censerGroup: censer.group, censerPos: censer.group.position,
    hotspotEntries, showDetailForHotspot, replayDetailInk, triggerCenserPlume, update, dispose
  };
}
