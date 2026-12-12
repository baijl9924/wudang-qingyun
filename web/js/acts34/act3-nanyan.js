/**
 * acts34/act3-nanyan.js — Zixiao Rear Courtyard, 14-Step Stairway 2,
 * and Act 3 Nanyan Cliff Mirror Gallery (南岩绝壁 · 1050M · 龙头香).
 *
 * All heavy Act 3 assets (/models/nanyan_cliff_pine.glb, quartzite PBR maps,
 * Dragon-Head Incense & cliff panorama real photos) are strictly deferred
 * behind idempotent ensureAct3AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

import { createWudangGltfLoader } from '../opening/gltf-loader.js?v=1';

export function buildAct3Nanyan({
  THREE,
  root,
  shared,
  helpers = {},
  TERRACE2_Y = 3.6,
  TERRACE3_Y = 9.2,
  interactables = []
}) {
  const {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    timberMat,
    glazedEaveMats,
    baseFogColor,
    glazedTileMat,
    gildedHairlineMat,
    darkBronzeMat,
    nanyanBasaltMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    addSculptedKarstCrag,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeRealCloudPuffMat
  } = shared;
  const { makeMingCurvedEaveGeo, addCurvedArchRoof } = helpers;

  /* ==========================================================================
     1. ZIXIAO REAR SUNLIT MOUNTAIN COURTYARD (紫霄后庭云台, z = -103.5 -> -108.8, y = 5.32m)
        + MONOTONIC 14-STEP CLOUD STAIRWAY (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
        Generous 5.3m open-air sunlit mountain terrace directly behind Zixiao Rear Portico
        (ZERO fog wall, ZERO door-in-door!) leading smoothly up to Nanyan Cliff!
     ========================================================================== */
  const ZIXIAO_REAR_Y = TERRACE2_Y + 1.72; // 5.32m — flush with Zixiao Main Hall sanctuary floor!
  const REAR_DECK_Z0 = -103.52; // Strictly flush behind zixiao_main_hall.glb floor (-103.48) -> ZERO coplanar Z-fighting!
  const STAIR2_Z0 = -108.8;
  const STAIR2_Z1 = -121.2;

  const rearDeckLen = REAR_DECK_Z0 - STAIR2_Z0; // 5.28m generous sunlit mountain deck!
  const rearDeckMidZ = (REAR_DECK_Z0 + STAIR2_Z0) * 0.5;
  addBox(root, 11.0, 0.34, rearDeckLen, stoneMat, 0, ZIXIAO_REAR_Y - 0.17, rearDeckMidZ, { receiveShadow: true });
  addBox(root, 10.8, 0.72, rearDeckLen, basaltWallMat || slateWallMat, 0, ZIXIAO_REAR_Y - 0.68, rearDeckMidZ);
  addBox(root, 5.8, 0.028, 0.042, gildedHairlineMat, 0, ZIXIAO_REAR_Y + 0.012, STAIR2_Z0 + 0.04);

  // Clean inlaid bronze stone runner lines continuing the palace central axis onto the sunlit terrace
  for (const sd of [-1, 1]) {
    addBox(root, 0.042, 0.014, rearDeckLen - 0.2, gildedHairlineMat, sd * 1.48, ZIXIAO_REAR_Y + 0.007, rearDeckMidZ);
    // Sculpted Ming stone side parapets + return walls cleanly docked INTO Stairway 2 newel piers
    addBox(root, 0.26, 0.64, rearDeckLen, slateWallMat, sd * 5.25, ZIXIAO_REAR_Y + 0.32, rearDeckMidZ);
    addBox(root, 0.32, 0.042, rearDeckLen + 0.04, gildedHairlineMat, sd * 5.25, ZIXIAO_REAR_Y + 0.66, rearDeckMidZ);
    // Exact flush parapet corner miter (rParapet inner |x|=5.120, rCap inner |x|=5.090 -> ZERO Z-fighting & ZERO 1cm slit!)
    addBox(root, 2.03, 0.64, 0.26, slateWallMat, sd * 4.105, ZIXIAO_REAR_Y + 0.32, STAIR2_Z0 + 0.12);
    addBox(root, 1.99, 0.042, 0.32, gildedHairlineMat, sd * 4.095, ZIXIAO_REAR_Y + 0.66, STAIR2_Z0 + 0.12);

    for (const pz of [-104.6, -106.7, -108.65]) {
      addBox(root, 0.24, 0.84, 0.24, basaltWallMat || slateWallMat, sd * 5.25, ZIXIAO_REAR_Y + 0.42, pz);
      addBox(root, 0.28, 0.045, 0.28, gildedHairlineMat, sd * 5.25, ZIXIAO_REAR_Y + 0.86, pz);
    }
    buildMinimalLantern(sd * 3.55, ZIXIAO_REAR_Y + 0.02, STAIR2_Z0 + 0.42, 0.82, true);
  }

  // 14 Broad Monotonic Bluestone Cloud Steps (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
  const STEP2_COUNT = 14;
  const step2Run = (STAIR2_Z0 - STAIR2_Z1) / STEP2_COUNT;
  const step2Rise = (TERRACE3_Y - ZIXIAO_REAR_Y) / STEP2_COUNT;

  for (let i = 0; i < STEP2_COUNT; i++) {
    const yTop = ZIXIAO_REAR_Y + (i + 1) * step2Rise;
    const zMid = STAIR2_Z0 - (i + 0.5) * step2Run;
    const stepH = step2Rise + 0.48;
    addBox(root, 5.6, stepH, step2Run + 0.04, stoneMat, 0, yTop - stepH * 0.5, zMid, { receiveShadow: true });

    if (i % 4 === 0 || i === STEP2_COUNT - 1) {
      addBox(root, 5.52, 0.025, 0.035, gildedHairlineMat, 0, yTop + 0.008, zMid + step2Run * 0.48);
    }
    // Intermediate bronze handrail stanchions cleanly inside start/end newels
    if (i === 4 || i === 8) {
      for (const sd of [-1, 1]) {
        addBox(root, 0.14, 0.78, 0.14, darkBronzeMat, sd * 2.94, yTop + 0.39, zMid);
        addBox(root, 0.18, 0.04, 0.18, gildedHairlineMat, sd * 2.94, yTop + 0.80, zMid);
      }
    }
  }

  // Solid sloped masonry spine beneath Stairway 2 + exact-fit curbs & bronze handrails docked cleanly into start/end newels!
  const s2Len = Math.hypot(STAIR2_Z0 - STAIR2_Z1, TERRACE3_Y - ZIXIAO_REAR_Y);
  const s2Ang = Math.atan2(TERRACE3_Y - ZIXIAO_REAR_Y, STAIR2_Z0 - STAIR2_Z1);
  const s2YMid = (ZIXIAO_REAR_Y + TERRACE3_Y) * 0.5;
  const s2ZMid = (STAIR2_Z0 + STAIR2_Z1) * 0.5;

  const s2SpineGrp = new THREE.Group();
  s2SpineGrp.position.set(0, s2YMid - 0.86, s2ZMid);
  s2SpineGrp.rotation.x = s2Ang;
  s2SpineGrp.add(new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.48, s2Len - 0.12), basaltWallMat || slateWallMat));
  root.add(s2SpineGrp);

  // Stepped quartzite cliff buttresses strictly tucked UNDER Stairway 2's sloped underside (ZERO tread/courtyard protrusion!)
  addSculptedKarstCrag(root, { cx: 0.0, cz: -112.4, rx: 4.1, rz: 2.7, yTop: ZIXIAO_REAR_Y - 0.85, yBot: 1.0, segs: 18, tiers: 7, seed: 31.4, taperPow: 1.05 });
  addSculptedKarstCrag(root, { cx: 0.0, cz: -118.4, rx: 4.3, rz: 2.7, yTop: ZIXIAO_REAR_Y + 1.05, yBot: 1.2, segs: 18, tiers: 7, seed: 35.9, taperPow: 1.08 });

  for (const sd of [-1, 1]) {
    // Tilt-compensated lengths/offsets so BOTH South & North top corners dock solidly inside s2BotNewel/s2TopNewel
    addBox(root, 0.24, 0.36, s2Len - 0.12, slateWallMat, sd * 2.94, s2YMid + 0.06, s2ZMid - 0.04, { rotX: s2Ang });
    addBox(root, 0.055, 0.04, s2Len - 0.10, gildedHairlineMat, sd * 2.94, s2YMid + 0.78, s2ZMid - 0.03, { rotX: s2Ang });
    // Grounded start newel pier at Rear Courtyard threshold (z = -108.84)
    addBox(root, 0.32, 0.88, 0.32, slateWallMat, sd * 2.94, ZIXIAO_REAR_Y + 0.44, STAIR2_Z0 + 0.04);
    addBox(root, 0.36, 0.048, 0.36, gildedHairlineMat, sd * 2.94, ZIXIAO_REAR_Y + 0.90, STAIR2_Z0 + 0.04);
    // Grounded terminal newel pier cleanly meeting Terrace 3 dry entry landing (z = -121.22)
    addBox(root, 0.34, 0.88, 0.34, slateWallMat, sd * 2.94, TERRACE3_Y + 0.44, STAIR2_Z1 - 0.06);
    addBox(root, 0.38, 0.048, 0.38, gildedHairlineMat, sd * 2.94, TERRACE3_Y + 0.90, STAIR2_Z1 - 0.06);
  }

  // Dry bluestone entry threshold apron at top of Stairway 2 bridging seamlessly into mirrorTerrace3 (-121.55)
  addBox(root, 11.6, 0.28, 0.56, stoneMat, 0.08, TERRACE3_Y + 0.015, STAIR2_Z1 - 0.16, { receiveShadow: true });
  addBox(root, 5.88, 0.028, 0.04, gildedHairlineMat, 0.0, TERRACE3_Y + 0.16, STAIR2_Z1 - 0.43);

  /* ==========================================================================
     2. ACT 3: NANYAN CLIFF MIRROR GALLERY (南岩绝壁 · 1050M, y = +9.2m)
        Minimalist Cinnabar Right Wall + Open Mist Cliff Edge + Monumental
        Floating Translucent Real-Photo「南岩龙头香」Parallax Sanctuary!
     ========================================================================== */
  const ACT3_Z0 = -121.2;
  const ACT3_Z1 = -162.0;
  const ACT3_LEN = ACT3_Z0 - ACT3_Z1; // 40.8m
  const ACT3_ZMID = (ACT3_Z0 + ACT3_Z1) * 0.5; // -141.6

  // Right quiet sculpted Cinnabar Gallery Wall (x = +6.1, inner face +5.76 matching x = +5.72 WINDOWS[6..9])
  addBox(root, 0.68, 5.25, ACT3_LEN, redWallMat, 6.10, TERRACE3_Y + 2.62, ACT3_ZMID, { castShadow: true, receiveShadow: true });
  addBox(root, 0.76, 0.62, ACT3_LEN + 0.1, slateWallMat, 6.08, TERRACE3_Y + 0.30, ACT3_ZMID, { receiveShadow: true });

  if (typeof makeMingCurvedEaveGeo === 'function') {
    if (timberMat) {
      addBox(root, 0.84, 0.16, ACT3_LEN + 0.1, timberMat, 6.04, TERRACE3_Y + 5.22, ACT3_ZMID);
    }
    const nyEaveIn = new THREE.Mesh(makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 1.15, 0.54, 0.06, 0.085, -1), glazedEaveMats || glazedTileMat);
    nyEaveIn.position.set(6.10, TERRACE3_Y + 5.26, ACT3_ZMID);
    nyEaveIn.castShadow = true;
    nyEaveIn.receiveShadow = true;
    const nyEaveOut = new THREE.Mesh(makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 0.80, 0.54, 0.05, 0.085, 1), glazedEaveMats || glazedTileMat);
    nyEaveOut.position.set(6.10, TERRACE3_Y + 5.26, ACT3_ZMID);
    root.add(nyEaveIn, nyEaveOut);
    addBox(root, 0.13, 0.08, ACT3_LEN + 0.5, gildedHairlineMat, 6.10, TERRACE3_Y + 5.84, ACT3_ZMID);
  } else {
    addBox(root, 1.06, 0.22, ACT3_LEN + 0.3, glazedTileMat, 6.02, TERRACE3_Y + 5.34, ACT3_ZMID);
  }
  addBox(root, 0.05, 0.04, ACT3_LEN, gildedHairlineMat, 5.74, TERRACE3_Y + 4.96, ACT3_ZMID);

  // Architectural bay pilasters cleanly framing WINDOWS[6..9] at z = -129, -139, -148.5, -156.5
  for (const pz of [-124.2, -134.0, -143.8, -152.6, -160.6]) {
    addBox(root, 0.18, 5.08, 0.26, slateWallMat, 5.77, TERRACE3_Y + 2.54, pz);
  }

  // Right & Left clean minimalist stone walkways flanking mirrorTerrace3 (end strictly at z=-161.95 -> ZERO overlap with gateQuayDeck!)
  const nanyanWalkLen = 41.04;
  const nanyanWalkMidZ = -141.43;
  addBox(root, 1.42, 0.28, nanyanWalkLen, stoneMat, 5.04, TERRACE3_Y + 0.02, nanyanWalkMidZ);
  addBox(root, 1.42, 0.28, nanyanWalkLen, stoneMat, -4.88, TERRACE3_Y + 0.02, nanyanWalkMidZ);

  // Crisp compact architectural stone coping cornice crowning the sculpted raw cliff rock!
  addBox(root, 12.2, 0.56, ACT3_LEN + 0.6, nanyanBasaltMat, 0.35, TERRACE3_Y - 0.38, ACT3_ZMID);
  addBox(root, 12.3, 0.045, 0.56, gildedHairlineMat, 0.35, TERRACE3_Y - 0.68, ACT3_Z0 - 0.22);

  // Monumental multi-tiered organic Nanyan karst precipice crags cradling Terrace 3 (staggered irregular peaks — ZERO flat trapezoid box lips!)
  const nanyanCliffSpecs = [
    { cx: -4.4, cz: -123.6, rx: 2.55, rz: 2.8, yTop: TERRACE3_Y - 0.62, yBot: 2.0, segs: 26, tiers: 10, seed: 41.2, rectPow: 1.75, skewX: -0.75 },
    { cx:  4.9, cz: -123.4, rx: 2.65, rz: 2.9, yTop: TERRACE3_Y - 0.58, yBot: 1.8, segs: 26, tiers: 10, seed: 43.7, rectPow: 1.75, skewX:  0.80 },
    { cx: -6.8, cz: -125.0, rx: 2.10, rz: 2.6, yTop: TERRACE3_Y - 1.55, yBot: 1.6, segs: 24, tiers: 9, seed: 44.3, rectPow: 1.65, skewX: -1.10 },
    { cx:  7.2, cz: -124.8, rx: 2.20, rz: 2.8, yTop: TERRACE3_Y - 1.42, yBot: 1.5, segs: 24, tiers: 9, seed: 44.9, rectPow: 1.65, skewX:  1.15 },
    { cx:  0.2, cz: -126.2, rx: 5.80, rz: 4.6, yTop: TERRACE3_Y - 0.64, yBot: 1.2, segs: 26, tiers: 9, seed: 45.1, rectPow: 2.10 },
    { cx: -6.0, cz: -133.2, rx: 3.2, rz: 6.8, yTop: TERRACE3_Y - 0.58, yBot: 1.2, segs: 26, tiers: 10, seed: 47.9, rectPow: 1.80, skewX: -1.0 },
    { cx: -6.4, cz: -144.6, rx: 3.4, rz: 4.4, yTop: TERRACE3_Y - 0.52, yBot: 1.0, segs: 26, tiers: 10, seed: 51.3, rectPow: 1.75, skewX: -1.15 },
    { cx: -5.8, cz: -155.4, rx: 3.1, rz: 6.6, yTop: TERRACE3_Y - 0.58, yBot: 1.4, segs: 26, tiers: 10, seed: 54.6, rectPow: 1.80, skewX: -0.9 },
    { cx:  6.5, cz: -136.5, rx: 3.8, rz: 11.8, yTop: TERRACE3_Y - 0.56, yBot: 1.2, segs: 26, tiers: 9, seed: 58.2, rectPow: 1.90, skewX: 0.9 },
    { cx:  6.5, cz: -152.5, rx: 3.8, rz: 9.8, yTop: TERRACE3_Y - 0.56, yBot: 1.4, segs: 26, tiers: 9, seed: 61.8, rectPow: 1.90, skewX: 0.9 }
  ];
  for (const nc of nanyanCliffSpecs) addSculptedKarstCrag(root, nc);

  // Blender-Sculpted Ancient Song Cliffside Pine (`南岩栖松`, exact Feishu perch saddle at world (-7.65, TERRACE3_Y + 1.88, -135.75))!
  // Root crag strictly OUTSIDE left parapet (max X = -7.35 + 1.40*1.12 = -5.78m < -5.62m parapet outer face, ZERO walkway intrusion!)
  addSculptedKarstCrag(root, { cx: -7.35, cz: -135.8, rx: 1.40, rz: 1.45, yTop: TERRACE3_Y - 0.12, yBot: TERRACE3_Y - 3.4, segs: 22, tiers: 8, seed: 66.2, rectPow: 1.65, skewX: -0.45 });
  const feishuPinePerch = new THREE.Group();
  feishuPinePerch.name = 'NanyanFeishuPinePerch';
  feishuPinePerch.position.set(-5.95, TERRACE3_Y - 0.10, -135.8);
  root.add(feishuPinePerch);
  const nanyanPineUniforms = { uTime: { value: 0 } };

  function loadDeferredNanyanPine() {
    const pineLoader = createWudangGltfLoader();
    pineLoader.load('/models/nanyan_cliff_pine.glb?v=6', (gltf) => {
      if (!gltf || !gltf.scene) return;
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = obj.name.includes('Bark');
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m || !m.isMeshStandardMaterial) continue;
          const mn = m.name || '';
          if (mn.includes('Needles')) {
            m.side = THREE.DoubleSide;
            m.alphaTest = 0.36;
            m.transparent = false;
            m.depthWrite = true;
            m.envMapIntensity = 0.32;
            m.roughness = 0.82;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
            // Gentle high-altitude Nanyan cliff breeze sway on radiating pine needle tips (base stays anchored on twig!)
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uPineTime = nanyanPineUniforms.uTime;
              shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   float swayW = clamp(uv.y, 0.0, 1.0);
                   swayW *= swayW;
                   float ph = position.x * 0.95 + position.z * 0.75 + position.y * 1.15;
                   transformed.x += sin(uPineTime * 1.50 + ph) * 0.024 * swayW;
                   transformed.y += cos(uPineTime * 1.18 + ph * 1.3) * 0.014 * swayW;`
                );
            };
            m.customProgramCacheKey = () => 'wudang_nanyan_pine_needles_v5';
            m.needsUpdate = true;
            continue;
          }
          m.envMapIntensity = 0.24;
          m.roughness = 0.92;
          m.metalness = 0.0;
          m.vertexColors = true;
          if (m.normalScale) m.normalScale.set(1.30, 1.30);
          m.needsUpdate = true;
        }
      });
      feishuPinePerch.add(gltf.scene);
    }, undefined, () => {
      // Graceful sculpted fallback strictly outside parapet if GLB unavailable
      const perchBarkMat = new THREE.MeshStandardMaterial({ color: 0x2c2119, roughness: 0.92, metalness: 0.02 });
      const boughCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.12, 0.0),
        new THREE.Vector3(-0.75, 1.10, -0.06),
        new THREE.Vector3(-1.70, 1.92, 0.05),
        new THREE.Vector3(-2.65, 2.15, 0.18)
      ]);
      feishuPinePerch.add(new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 16, 0.12, 8, false), perchBarkMat));
    });
  }

  // Open Left Cliffside Minimalist Slate Parapet (cleanly split for the cantilevered Dragon Incense viewing bay z = -142.0..-147.2!)
  for (const [segLen, segZ] of [[20.8, -131.6], [14.8, -154.6]]) {
    addBox(root, 0.24, 0.56, segLen, slateWallMat, -5.50, TERRACE3_Y + 0.42, segZ);
    addBox(root, 0.28, 0.035, segLen, gildedHairlineMat, -5.50, TERRACE3_Y + 0.72, segZ);
  }
  for (const pz of [-124.0, -133.0, -142.0, -147.2, -155.0, -160.0]) {
    addBox(root, 0.30, 0.88, 0.30, slateWallMat, -5.50, TERRACE3_Y + 0.56, pz);
    addBox(root, 0.34, 0.04, 0.34, gildedHairlineMat, -5.50, TERRACE3_Y + 1.02, pz);
  }

  // Cantilevered Cliffside Bluestone Viewing Balcony strictly OUTSIDE nanyanWalkL (x ∈ [-7.13, -5.59] -> ZERO coplanar Z-fighting!)
  addBox(root, 1.54, 0.28, 5.24, stoneMat, -6.36, TERRACE3_Y + 0.02, -144.6, { receiveShadow: true });
  addBox(root, 2.84, 0.68, 5.04, nanyanBasaltMat, -5.70, TERRACE3_Y - 0.46, -144.6);
  addBox(root, 0.05, 0.04, 5.26, gildedHairlineMat, -7.11, TERRACE3_Y + 0.16, -144.6);

  // Wall-bracketed minimalist Ming lanterns along Nanyan Cinnabar Gallery (z = -153.8, -159.2, solidly anchored to wall!)
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -153.8, 0.92, false, 1);
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -159.2, 0.92, false, 1);
  const teaGlowLight = new THREE.PointLight(0xffcb88, 0.0, 9.5, 1.5);
  teaGlowLight.position.set(4.5, TERRACE3_Y + 2.8, -156.5);
  (root.parent || root).add(teaGlowLight);

  /* --------------------------------------------------------------------------
     2B. ARCHITECTURAL CLIFF VIEWING WINDOW: 「两仪殿绝壁石窟洞窗 · 天下第一龙头香」
         Seated cleanly on the cantilevered left cliff balcony (zero mirror-pool intrusion),
         real 3D Ming cinnabar-and-bluestone arched alcove + parallax real photo!
     -------------------------------------------------------------------------- */
  const dragonArtifactGroup = new THREE.Group();
  dragonArtifactGroup.name = 'NanyanDragonIncense';
  dragonArtifactGroup.position.set(-5.48, TERRACE3_Y + 2.00, -144.6);
  dragonArtifactGroup.rotation.y = 0.36;
  root.add(dragonArtifactGroup);

  const DRAGON_WALL_W = 2.78;
  const DRAGON_WALL_Y0 = -1.12;
  const DRAGON_WALL_Y1 = 1.96;
  const DRAGON_OPEN_RX = 0.80;   // opening width 1.60m
  const DRAGON_OPEN_Y0 = -0.96;  // carved stone sill top
  const DRAGON_ARCH_Y = 0.62;    // arch springline
  const DRAGON_ARCH_RY = 0.70;   // arch crown at y = +1.32
  const DRAGON_WALL_D = 0.36;    // real 3D stone-and-plaster wall depth
  const dragonSillStoneMat = stoneMat || copingMat;

  // 1) Stepped Sumeru Bluestone Foundation rooted solidly into the cantilevered cliff balcony
  addBox(dragonArtifactGroup, 2.94, 0.74, 0.80, nanyanBasaltMat, 0, -1.96, -0.16, { castShadow: true, receiveShadow: true });
  addBox(dragonArtifactGroup, 2.76, 0.28, 0.66, slateWallMat, 0, -1.45, -0.16, { receiveShadow: true });
  addBox(dragonArtifactGroup, 2.98, 0.20, 0.84, dragonSillStoneMat, 0, -1.22, -0.16, { castShadow: true, receiveShadow: true });
  addBox(dragonArtifactGroup, 3.02, 0.032, 0.86, gildedHairlineMat, 0, -1.102, -0.16);

  // 2) Real 3D Punched Ming Cinnabar Cliff Viewing Wall (ExtrudeGeometry with elliptical cave arch hole)
  const dWallShape = new THREE.Shape();
  dWallShape.moveTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.lineTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.closePath();

  const dArchHole = new THREE.Path();
  dArchHole.moveTo(-DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.lineTo(-DRAGON_OPEN_RX, DRAGON_ARCH_Y);
  dArchHole.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX, DRAGON_ARCH_RY, Math.PI, 0, true, 0);
  dArchHole.lineTo(DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.closePath();
  dWallShape.holes.push(dArchHole);

  const dWallGeo = new THREE.ExtrudeGeometry(dWallShape, {
    depth: DRAGON_WALL_D,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 32
  });
  dWallGeo.translate(0, 0, -DRAGON_WALL_D + 0.02); // front face +0.02 (+bevel), back face -0.34
  const dWallMesh = new THREE.Mesh(dWallGeo, redWallMat);
  dWallMesh.castShadow = true;
  dWallMesh.receiveShadow = true;
  dragonArtifactGroup.add(dWallMesh);

  // 3) Carved 3D Bluestone Cave Jamb Pillars, Voussoir Arch Ring, Corner Quoins & Balustrade Sill
  for (const sd of [-1, 1]) {
    const jx = sd * (DRAGON_OPEN_RX + 0.08);
    addBox(dragonArtifactGroup, 0.24, 1.66, 0.44, slateWallMat, jx, -0.15, -0.15, { castShadow: true, receiveShadow: true });
    addBox(dragonArtifactGroup, 0.28, 0.20, 0.50, nanyanBasaltMat, jx, -1.01, -0.15);
    addBox(dragonArtifactGroup, 0.28, 0.12, 0.48, dragonSillStoneMat, jx, DRAGON_ARCH_Y + 0.02, -0.15);
    addBox(dragonArtifactGroup, 0.25, 0.026, 0.46, gildedHairlineMat, jx, DRAGON_ARCH_Y - 0.06, -0.15);
    addBox(dragonArtifactGroup, 0.14, DRAGON_WALL_Y1 - DRAGON_WALL_Y0, 0.42, slateWallMat,
      sd * (DRAGON_WALL_W * 0.5 - 0.04), (DRAGON_WALL_Y0 + DRAGON_WALL_Y1) * 0.5, -0.16, { castShadow: true, receiveShadow: true });
  }

  // Sculpted 3D bluestone arch voussoir molding overlapping cutout cleanly (seals all hairline light leaks!)
  const dVoussoirShape = new THREE.Shape();
  dVoussoirShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX + 0.145, DRAGON_ARCH_RY + 0.135, 0, Math.PI, false, 0);
  dVoussoirShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX - 0.032, DRAGON_ARCH_RY - 0.032, Math.PI, 0, true, 0);
  dVoussoirShape.closePath();
  const dVoussoirGeo = new THREE.ExtrudeGeometry(dVoussoirShape, {
    depth: 0.45,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 32
  });
  dVoussoirGeo.translate(0, 0, -0.37);
  const dVoussoirMesh = new THREE.Mesh(dVoussoirGeo, slateWallMat);
  dVoussoirMesh.castShadow = true;
  dVoussoirMesh.receiveShadow = true;
  dragonArtifactGroup.add(dVoussoirMesh);

  const dArchTrimShape = new THREE.Shape();
  dArchTrimShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX + 0.024, DRAGON_ARCH_RY + 0.022, 0, Math.PI, false, 0);
  dArchTrimShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX - 0.028, DRAGON_ARCH_RY - 0.028, Math.PI, 0, true, 0);
  dArchTrimShape.closePath();
  const dArchTrimGeo = new THREE.ExtrudeGeometry(dArchTrimShape, { depth: 0.045, bevelEnabled: false, curveSegments: 32 });
  dArchTrimGeo.translate(0, 0, 0.035);
  dragonArtifactGroup.add(new THREE.Mesh(dArchTrimGeo, gildedHairlineMat));

  // Carved stone balustrade window sill (caps entire inner reveal cleanly — zero red ledge peek!)
  addBox(dragonArtifactGroup, DRAGON_OPEN_RX * 2 + 0.20, 0.19, 0.52, dragonSillStoneMat, 0, -1.015, -0.145, { receiveShadow: true });
  addBox(dragonArtifactGroup, DRAGON_OPEN_RX * 2 + 0.06, 0.028, 0.042, darkBronzeMat, 0, -0.905, 0.075);
  addBox(dragonArtifactGroup, DRAGON_OPEN_RX * 2 + 0.14, 0.020, 0.024, gildedHairlineMat, 0, -0.925, 0.105);

  // Upper bronze frieze plaque ("两仪殿 · 龙头香") nestled cleanly between arch crown and eave beam
  addBox(dragonArtifactGroup, 1.16, 0.30, 0.055, makePlaqueMaterial('两仪殿 · 龙头香', '元延祐年 · 凌空石龙'), 0, 1.69, 0.055);

  // 4) Curved Peacock-Blue Glazed Ming Shrine Roof (matching Terrace 3 & Zixiao imperial architecture!)
  if (typeof addCurvedArchRoof === 'function') {
    addCurvedArchRoof(dragonArtifactGroup, {
      width: 3.46,
      halfSpanZ: 0.68,
      rise: 0.44,
      yBase: 2.04,
      zCenter: -0.16,
      castShadow: true
    });
  } else {
    addBox(dragonArtifactGroup, 3.38, 0.22, 0.92, glazedTileMat, 0, 2.08, -0.16);
    addBox(dragonArtifactGroup, 3.26, 0.05, 0.14, gildedHairlineMat, 0, 2.22, -0.16);
  }

  // 5) Opaque Dark Basalt Back Seal + Recessed Trompe-l'oeil Real-Photo Parallax Window
  const DRAGON_PLANE_W = 1.98;
  const DRAGON_PLANE_H = 2.54;
  const DRAGON_PLANE_Y = 0.21;
  addBox(dragonArtifactGroup, 2.22, 2.70, 0.09, nanyanBasaltMat, 0, DRAGON_PLANE_Y, -0.375, { castShadow: true, receiveShadow: true });

  const dragonPhotoMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uTime: { value: 0 },
      uPulse: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0085 },
      uCamLocal: { value: new THREE.Vector3(0, 0.2, 4.5) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position + vec3(0.0, 0.21, -0.315);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCamLocal;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;

      void main() {
        // Exact 1:1 aspect-matched inner crop (u in [0.271, 0.719] across visible 1.78m opening)
        // Eliminates the photo's flat stone columns so our 3D carved bluestone jambs frame the vista!
        vec2 baseUv = vec2(
          0.495 + (vUv.x - 0.5) * 0.544,
          mix(0.04, 0.91, vUv.y)
        );

        // Depth-layered view-dependent parallax (foreground censer near, cliff valley deep)
        vec3 vDir = normalize(uCamLocal - vLocal);
        vec2 raySlope = vDir.xy / max(abs(vDir.z), 0.42);
        float depthWeight = mix(0.009, 0.032, smoothstep(0.14, 0.80, vUv.y));
        vec2 pShift = clamp(-raySlope * depthWeight, vec2(-0.022, -0.022), vec2(0.022, 0.022));
        vec2 uv = clamp(baseUv + pShift, vec2(0.242, 0.015), vec2(0.748, 0.965));

        vec3 tex = texture2D(uMap, uv).rgb;
        float sweep = sin(vUv.x * 3.14159 - uTime * 0.22 + vUv.y * 1.1) * 0.5 + 0.5;
        vec3 col = tex * vec3(1.03, 0.99, 0.94) * (0.95 + 0.05 * sweep + uPulse * 0.11);

        // Architectural stone-cave reveal Ambient Occlusion around the arched opening perimeter
        float lx = vLocal.x;
        float ly = vLocal.y;
        float dxEdge = 0.80 - abs(lx);
        float botEdge = ly - (-0.96);
        float archNormX = clamp(lx / 0.80, -0.999, 0.999);
        float archCeiling = 0.62 + 0.70 * sqrt(max(0.0, 1.0 - archNormX * archNormX));
        float topEdge = archCeiling - ly;
        float cavityDist = min(dxEdge, min(botEdge, topEdge));
        float cavityAo = mix(0.62, 1.0, smoothstep(-0.02, 0.20, cavityDist));
        col *= cavityAo;

        // Subtle atmospheric distance mist & warm blessing glow
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * 0.26 * dist;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.36));
        col += vec3(0.16, 0.12, 0.05) * uPulse * (0.35 + 0.65 * vUv.y);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  fogAwareMats.push(dragonPhotoMat);

  const dragonCanvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(DRAGON_PLANE_W, DRAGON_PLANE_H), dragonPhotoMat);
  dragonCanvasMesh.position.set(0, DRAGON_PLANE_Y, -0.315);
  dragonArtifactGroup.add(dragonCanvasMesh);

  // 6) Dual-Layer Living 3D GLSL Incense Smoke (foreground tripod censer + far Yuan dragon-head burner!)
  const makeIncenseSmokeMat = (baseOpacity = 0.26, spreadStart = 0.042, spreadEnd = 0.26) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float y = vUv.y;
        float sway = sin(y * 5.0 - uTime * 1.05) * (0.035 + 0.13 * y)
                   + sin(y * 9.8 - uTime * 1.75) * (0.012 + 0.04 * y);
        float dx = abs(vUv.x - 0.5 - sway);
        float spread = mix(${spreadStart.toFixed(3)}, ${spreadEnd.toFixed(3)}, y);
        float core = exp(-((dx * dx) / max(spread * spread * 0.34, 0.0005)));
        float n = vnoise(vec2(vUv.x * 4.4, y * 5.6 - uTime * 0.62));
        float env = smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.58, 1.0, y));
        float alpha = core * env * (0.60 + 0.40 * n) * (${baseOpacity.toFixed(3)} + 0.32 * uBoost);
        vec3 col = mix(vec3(0.86, 0.91, 0.95), vec3(0.97, 0.86, 0.62), 0.32 + 0.42 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }
    `
  });

  const incenseSmokeMat = makeIncenseSmokeMat(0.26, 0.042, 0.25);
  const dragonFarSmokeMat = makeIncenseSmokeMat(0.21, 0.032, 0.20);

  // Foreground tripod censer smoke rising cleanly from the glowing incense stick tips (-0.44 -> +1.10)
  const smokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.54), incenseSmokeMat);
  smokeRibbon.position.set(-0.02, 0.33, -0.09);
  smokeRibbon.rotation.x = -0.10;
  // Far Yuan cantilevered dragon-head burner wisp rising from the cliff-tip burner (+0.66 -> +1.56)
  const farSmokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.90), dragonFarSmokeMat);
  farSmokeRibbon.position.set(-0.04, 1.11, -0.23);
  dragonArtifactGroup.add(smokeRibbon, farSmokeRibbon);

  // Clickable bounding plane preserving exact `kind: 'dragon'` hook across the entire archway
  const dragonHit = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_WALL_W + 0.20, DRAGON_WALL_Y1 - DRAGON_WALL_Y0 + 0.40),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  dragonHit.position.set(0, 0.42, 0.12);
  dragonHit.userData = { kind: 'dragon' };
  dragonArtifactGroup.add(dragonHit);
  interactables.push(dragonHit);

  dragonArtifactGroup.updateMatrixWorld(true);
  const _dragonCamLocal = new THREE.Vector3();

  let dragonPulse = 0.0;
  function triggerDragonIncense() {
    dragonPulse = 1.0;
  }

  /* --------------------------------------------------------------------------
     2C. LAYERED REAL-PHOTOGRAPHY CLIFFSIDE MOUNTAIN PANORAMAS + SONG MIST RIBBONS
         Placed directly inside the Stairway 2 & Act 3 cliff frustum for 1050M depth!
     -------------------------------------------------------------------------- */
  const act3DeferredPhotoBindings = [
    { url: '/gallery_real/nanyan_dragon.webp', mat: dragonPhotoMat }
  ];

  for (const vp of [
    { url: '/real_v7/official/dayue_taihe_cloudsea.webp', pos: [-34.5, TERRACE3_Y + 5.8, -148.0], rotY: 0.62, w: 54.0, h: 28.0, op: 0.86 },
    { url: '/real_v7/photos_extra/liuzr_wd_12.webp', pos: [-36.0, TERRACE3_Y + 8.4, -178.0], rotY: 0.42, w: 56.0, h: 29.0, op: 0.80 },
    { url: '/real_v7/official/dayue_taihe_cloudsea.webp', pos: [32.0, TERRACE3_Y + 7.2, -178.0], rotY: -0.42, w: 52.0, h: 27.0, op: 0.76 }
  ]) {
    const vMat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: false,
      edgeSoftX: 0.26,
      edgeSoftY: 0.24,
      topAlphaSoft: 0.34,
      warmTint: [0.88, 0.94, 1.02],
      fogScale: 0.22,
      opacity: vp.op,
      depthWrite: false,
      skyKeyStrength: 0.72,
      skyKeyMinY: 0.54
    });
    act3DeferredPhotoBindings.push({ url: vp.url, mat: vMat });
    const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vp.w, vp.h), vMat);
    vMesh.position.set(vp.pos[0], vp.pos[1], vp.pos[2]);
    vMesh.rotation.y = vp.rotY;
    vMesh.renderOrder = -2;
    root.add(vMesh);
  }

  const cliffMistRibbons = [];
  for (const [mx, my, mz, mw, mh, rotY, texIdx, op, floorY, clipRightX, clipLeftX] of [
    [-21.5, TERRACE3_Y - 0.6, -122.0, 24.0, 9.2, 0.12, 0, 0.64, -999.0, -7.2, -999.0],
    [-24.5, TERRACE3_Y + 1.4, -138.0, 26.0, 10.6, 0.08, 2, 0.62, -999.0, -7.4, -999.0],
    [-22.5, TERRACE3_Y + 0.6, -154.0, 24.0, 9.6, -0.08, 1, 0.64, -999.0, -7.2, -999.0],
    [-17.5, TERRACE3_Y - 1.0, -112.0, 18.0, 6.8, 0.06, 3, 0.50, -999.0, -6.8, -999.0],
    [ 18.5, TERRACE3_Y + 4.8, -148.0, 22.0, 8.0, -0.14, 0, 0.46, -999.0, 999.0, 6.2],
    // Soft mountain mist framing the outer flanks of 一天门 (kept cleanly clear of the stone stairs!)
    [-14.2, TERRACE3_Y + 2.4, -165.8, 16.0, 6.8, 0.22, 2, 0.50, TERRACE3_Y + 0.05, -6.2, -999.0],
    [ 14.6, TERRACE3_Y + 2.8, -166.2, 16.0, 6.8, -0.22, 3, 0.48, TERRACE3_Y + 0.05, 999.0, 6.2],
    // Delicate low cloud-veil wisps embracing the outer wing-wall shoulders of 一天门 -> 二天门
    [-10.4, TERRACE3_Y + 2.05, -165.2, 10.5, 4.8, 0.18, 0, 0.44, TERRACE3_Y + 0.15, -5.6, -999.0],
    [ 10.6, TERRACE3_Y + 2.20, -165.4, 10.5, 4.8, -0.18, 1, 0.42, TERRACE3_Y + 0.15, 999.0, 5.6],
    [-12.2, TERRACE3_Y + 3.6,  -170.4, 13.0, 5.6, 0.14, 1, 0.46, TERRACE3_Y + 2.0, -5.4, -999.0],
    [ 12.6, TERRACE3_Y + 3.8,  -170.8, 13.0, 5.6, -0.14, 2, 0.44, TERRACE3_Y + 2.0, 999.0, 5.4]
  ]) {
    const mat = makeRealCloudPuffMat(puffTexs[texIdx % puffTexs.length], { baseOpacity: op, warmDawn: 0.14, floorY, clipRightX, clipLeftX });
    registerPuffUniform(texIdx, mat.uniforms.uMap);
    fogAwareMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.position.set(mx, my, mz);
    m.rotation.y = rotY;
    root.add(m);
    cliffMistRibbons.push({ mesh: m, mat, baseX: mx, baseOp: op, phase: mz * 0.11 });
  }

  // Deep valley TRUE 3D vertex-displaced cloud-sea drifting below the Nanyan 1050M cliff chasm!
  const nanyanCloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uNanyanMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        float env = 1.0 - smoothstep(0.45, 1.0, r);
        float w1 = sin(p.x * 0.085 + uTime * 0.26) * cos(p.y * 0.075 - uTime * 0.20);
        float w2 = sin((p.x + p.y) * 0.14 - uTime * 0.34) * 0.5;
        float disp = (w1 * 0.65 + w2 * 0.35) * 2.4 * env;
        p.z += disp; // plane rotated -PI/2 around X -> local +Z is world +Y!
        vWaveH = disp * 0.42;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uNanyanMix;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        vec2 uv1 = vW.xz * 0.015 + vec2(uTime * 0.005, -uTime * 0.003);
        vec2 uv2 = vW.xz * 0.028 - vec2(uTime * 0.003, uTime * 0.004);
        float lum = texture2D(uMap, uv1).r * 0.65 + texture2D(uMap, uv2).r * 0.35;
        float billows = clamp(smoothstep(0.28, 0.84, lum) + vWaveH * 0.26, 0.0, 1.0);
        vec3 col = mix(vec3(0.22, 0.34, 0.46), vec3(0.94, 0.96, 0.99), billows);
        float edge = 1.0 - smoothstep(0.45, 0.98, r);
        float a = edge * (0.36 + 0.56 * billows) * (0.25 + 0.75 * uNanyanMix);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  registerCloudSeaUniform(nanyanCloudSeaMat.uniforms.uMap);
  const nanyanCloudSea = new THREE.Mesh(new THREE.PlaneGeometry(148, 148, 56, 56), nanyanCloudSeaMat);
  nanyanCloudSea.rotation.x = -Math.PI / 2;
  nanyanCloudSea.position.set(-28.0, TERRACE3_Y - 4.8, -142.0);
  nanyanCloudSea.visible = false;
  root.add(nanyanCloudSea);

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act3AssetsLoaded = false;
  function ensureAct3AssetsLoaded() {
    if (act3AssetsLoaded) return;
    act3AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    loadDeferredNanyanPine();
    for (const item of act3DeferredPhotoBindings) {
      loadDeferredTex(item.url, { srgb: true }, (tex) => {
        item.mat.uniforms.uMap.value = tex;
      });
    }
  }

  function setFarHidden() {
    nanyanCloudSea.visible = false;
    teaGlowLight.intensity = 0.0;
  }

  function update(t, dt, camPos, camZ, { nanyanMix = 0, mistGateMix = 0 } = {}) {
    nanyanPineUniforms.uTime.value = t;
    teaGlowLight.intensity = (camZ < -118.0 && camZ > -176.0) ? 7.5 : 0.0;

    // 1. Living Dragon-Head Incense cliff window parallax + dual-layer curling smoke
    if (dragonPulse > 0.001) {
      dragonPulse = Math.max(0, dragonPulse - dt * 0.45);
    }
    dragonPhotoMat.uniforms.uTime.value = t;
    dragonPhotoMat.uniforms.uPulse.value = dragonPulse;
    if (camPos && dragonPhotoMat.uniforms.uCamLocal) {
      _dragonCamLocal.copy(camPos);
      dragonArtifactGroup.worldToLocal(_dragonCamLocal);
      dragonPhotoMat.uniforms.uCamLocal.value.copy(_dragonCamLocal);
    }
    incenseSmokeMat.uniforms.uTime.value = t;
    incenseSmokeMat.uniforms.uBoost.value = dragonPulse;
    dragonFarSmokeMat.uniforms.uTime.value = t + 3.7;
    dragonFarSmokeMat.uniforms.uBoost.value = dragonPulse;

    // 2. Real photographic cliffside cloud puffs + deep valley cloud-sea gentle drift
    nanyanCloudSeaMat.uniforms.uTime.value = t;
    nanyanCloudSeaMat.uniforms.uNanyanMix.value = nanyanMix;
    nanyanCloudSea.visible = camZ < -72.0 && camZ > -192.0;
    for (const rb of cliffMistRibbons) {
      rb.mat.uniforms.uTime.value = t;
      rb.mat.uniforms.uStrength.value = rb.baseOp * (0.72 + 0.32 * nanyanMix + 0.16 * mistGateMix);
      rb.mesh.position.x = rb.baseX + Math.sin(t * 0.14 + rb.phase) * 1.85;
    }
  }

  return {
    dragonArtifactGroup,
    triggerDragonIncense,
    ensureAct3AssetsLoaded,
    setFarHidden,
    update
  };
}
