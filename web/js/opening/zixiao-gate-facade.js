import * as THREE from 'three';
import { buildMingCourtyardLantern } from './zixiao-craft.js?v=5';

/**
 * Make crisp antique-gold & black-lacquer Ming Mountain Gate plaque texture (「紫 霄 福 地」)
 */
function makeGatePlaqueTex(title = '紫  霄  福  地', sub = '武当皇家道观 · 780M') {
  const W = 1024, H = 384;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // Deep weathered Ming black-lacquer ground
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1c1816');
  grad.addColorStop(0.5, '#141110');
  grad.addColorStop(1, '#1a1512');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Double antique-gold bevel border & corner cloud-fret L-brackets
  ctx.strokeStyle = '#c59d4f';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, W - 36, H - 36);
  ctx.strokeStyle = 'rgba(197, 157, 79, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Main calligraphic Ming serif title with subtle recessed gold drop shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 132px "WudangSerif", "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillText(title, W * 0.5 + 4, H * 0.46 + 5);
  const gText = ctx.createLinearGradient(0, H * 0.24, 0, H * 0.66);
  gText.addColorStop(0, '#f0d48f');
  gText.addColorStop(0.55, '#cca250');
  gText.addColorStop(1, '#9c742e');
  ctx.fillStyle = gText;
  ctx.fillText(title, W * 0.5, H * 0.46);

  // Refined subtitle
  ctx.font = '500 32px "WudangSerif", "Noto Serif SC", "Songti SC", serif';
  ctx.fillStyle = 'rgba(218, 188, 126, 0.80)';
  ctx.fillText(sub, W * 0.5, H * 0.78);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Monumental Ming Imperial Mountain Gate Facade, Fortress Terrace Masonry & Glazed Wing-Walls
 * (紫霄福地山门正阙 + 须弥座台城城垣 + 东西琉璃红墙翼垣 + 门前宫灯)
 *
 * Elevates the approach from Taiji Cloud Bridge (z = -50 -> -66.2):
 *   - Replaces bare black retaining slabs flanking zixiaoArch with sculpted Ming fortress stone
 *     buttresses, Sumeru coping courses, gilded trim bands & carved bluestone balustrades.
 *   - Connects zixiaoArch seamlessly to the East & West Ming cloisters via stepped cinnabar
 *     enclosure wing-walls crowned with concave peacock-blue glazed Ming eaves & front gable seals.
 *   - Enriches zixiaoArch itself with a 3D carved bluestone arch voussoir surround, gilded inner
 *     arch ring, timber under-eave bracket frieze, 「紫霄福地」 lacquer-gold plaque & twin hanging lanterns!
 */
export function buildZixiaoMountainGateFacade({
  plazaGroup,
  TERRACE2_Y,
  STAIR_Z1,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat
}) {
  const {
    redWallMat, slateWallMat, stoneMat, bronzeMat, timberMat,
    glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo
  } = materials;

  const grp = new THREE.Group();
  grp.name = 'ZixiaoMountainGateFacade';
  plazaGroup.add(grp);

  const ARCH_FRONT_Z = STAIR_Z1;         // -66.20 (front face of zixiaoArch)
  const ARCH_MID_Z = STAIR_Z1 - 0.36;    // -66.56
  const RETAIN_FRONT_Z = -66.52;         // front face of Act 2 flanking retaining podiums
  const WING_WALL_Z = -67.38;            // stepped red court wing-walls tucked cleanly behind zixiaoArch!

  /* --------------------------------------------------------------------------
     1. CARVED STONE ARCH SURROUND, DADO PLINTH, DOUGONG FRIEZE & 「紫霄福地」 PLAQUE
     -------------------------------------------------------------------------- */
  // 3D Carved Bluestone Arch Voussoir Ring framing the 2.85m arched portal cleanly on front face!
  const archFrameShape = new THREE.Shape();
  archFrameShape.moveTo(-3.26, 0);
  archFrameShape.lineTo(-3.26, 3.10);
  archFrameShape.absarc(0, 3.10, 3.26, Math.PI, 0, true);
  archFrameShape.lineTo(3.26, 0);
  archFrameShape.lineTo(2.85, 0);
  archFrameShape.lineTo(2.85, 3.10);
  archFrameShape.absarc(0, 3.10, 2.85, 0, Math.PI, false);
  archFrameShape.lineTo(-2.85, 0);
  archFrameShape.closePath();
  const archFrameGeo = new THREE.ExtrudeGeometry(archFrameShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2
  });
  const archFrame = new THREE.Mesh(archFrameGeo, slateWallMat);
  archFrame.position.set(0, TERRACE2_Y, ARCH_FRONT_Z - 0.02);
  archFrame.receiveShadow = true;
  grp.add(archFrame);

  // Slender antique-gold inner arch hairline accent framing the swirling Taiji mist
  const archGoldShape = new THREE.Shape();
  archGoldShape.moveTo(-2.92, 0);
  archGoldShape.lineTo(-2.92, 3.10);
  archGoldShape.absarc(0, 3.10, 2.92, Math.PI, 0, true);
  archGoldShape.lineTo(2.92, 0);
  archGoldShape.lineTo(2.84, 0);
  archGoldShape.lineTo(2.84, 3.10);
  archGoldShape.absarc(0, 3.10, 2.84, 0, Math.PI, false);
  archGoldShape.lineTo(-2.84, 0);
  archGoldShape.closePath();
  const archGoldGeo = new THREE.ExtrudeGeometry(archGoldShape, { depth: 0.18, bevelEnabled: false });
  const archGold = new THREE.Mesh(archGoldGeo, bronzeMat);
  archGold.position.set(0, TERRACE2_Y, ARCH_FRONT_Z - 0.01);
  grp.add(archGold);

  // Sculpted bluestone dado plinths & flanking corner pilasters on zixiaoArch front face
  for (const sd of [-1, 1]) {
    const dado = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.88, 0.16), slateWallMat);
    dado.position.set(sd * 4.94, TERRACE2_Y + 0.44, ARCH_FRONT_Z + 0.04);
    const dadoCap = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.10, 0.22), basaltMat);
    dadoCap.position.set(sd * 4.94, TERRACE2_Y + 0.90, ARCH_FRONT_Z + 0.06);
    const dadoGold = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.032, 0.24), bronzeMat);
    dadoGold.position.set(sd * 4.94, TERRACE2_Y + 0.96, ARCH_FRONT_Z + 0.06);

    // Outer architectural stone quoin pilaster framing zixiaoArch left/right shoulders
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.18, 0.86), slateWallMat);
    pil.position.set(sd * 6.55, TERRACE2_Y + 3.09, ARCH_MID_Z);
    const pilCap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.96), basaltMat);
    pilCap.position.set(sd * 6.55, TERRACE2_Y + 6.14, ARCH_MID_Z);
    grp.add(dado, dadoCap, dadoGold, pil, pilCap);

    // Twin wall-bracketed Ming Palace Lanterns welcoming visitors up Taiji Cloud Bridge!
    const bx = sd * 4.55;
    const by = TERRACE2_Y + 3.85;
    const bz = ARCH_FRONT_Z + 0.42;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.56), darkBronzeMat);
    arm.position.set(bx, by + 0.44, ARCH_FRONT_Z + 0.24);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), darkBronzeMat);
    brace.position.set(bx, by + 0.26, ARCH_FRONT_Z + 0.12);
    brace.rotation.x = 0.58;
    const lanCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.12, 6), darkBronzeMat);
    lanCap.position.set(bx, by + 0.34, bz);
    const lanRim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.04, 6), bronzeMat);
    lanRim.position.set(bx, by + 0.26, bz);
    const lanCore = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.50, 6), amberLanternMat);
    lanCore.position.set(bx, by, bz);
    const lanBot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.13, 0.09, 6), darkBronzeMat);
    lanBot.position.set(bx, by - 0.28, bz);
    const lanTas = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 0.30, 6), redWallMat);
    lanTas.position.set(bx, by - 0.46, bz);
    grp.add(arm, brace, lanCap, lanRim, lanCore, lanBot, lanTas);
  }

  // Dark cedar under-eave architrave & rhythmic Ming bracket blocks beneath zixiaoArch roof
  const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.24, 0.96), timberMat);
  eaveBeam.position.set(0, TERRACE2_Y + 6.12, ARCH_MID_Z);
  const eaveGold = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.036, 1.00), bronzeMat);
  eaveGold.position.set(0, TERRACE2_Y + 5.98, ARCH_MID_Z);
  grp.add(eaveBeam, eaveGold);
  for (let i = -5; i <= 5; i++) {
    const brk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.30), darkBronzeMat);
    brk.position.set(i * 1.18, TERRACE2_Y + 6.02, ARCH_FRONT_Z + 0.12);
    grp.add(brk);
  }

  // Sculpted Imperial Lacquer-Gold Mountain Gate Plaque (「紫 霄 福 地」) crowning the arch under the blue eave!
  const plaqueTex = makeGatePlaqueTex();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.44,
    metalness: 0.18,
    envMapIntensity: 0.45
  });
  const plaqueW = 2.85, plaqueH = 0.94;
  const plaqueBody = new THREE.Mesh(new THREE.BoxGeometry(plaqueW, plaqueH, 0.12), [
    darkBronzeMat, darkBronzeMat, darkBronzeMat, darkBronzeMat, plaqueMat, darkBronzeMat
  ]);
  plaqueBody.position.set(0, TERRACE2_Y + 6.04, ARCH_FRONT_Z + 0.56);
  plaqueBody.rotation.x = 0.18; // authentic Ming downward tilt toward ascending visitors!
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(plaqueW + 0.16, plaqueH + 0.16, 0.08), bronzeMat);
  plaqueFrame.position.set(0, TERRACE2_Y + 6.05, ARCH_FRONT_Z + 0.50);
  plaqueFrame.rotation.x = 0.18;
  grp.add(plaqueBody, plaqueFrame);

  /* --------------------------------------------------------------------------
     2. SCULPTED MING IMPERIAL FORTRESS TERRACE MASONRY & FRONT BALUSTRADES
        Replaces bare dark retaining blocks flanking zixiaoArch (x = ±6.7..±15.6)!
     -------------------------------------------------------------------------- */
  for (const sd of [-1, 1]) {
    const wallW = 8.95;
    const wallMidX = sd * (6.70 + wallW * 0.5); // ±11.175

    // Stepped Sumeru masonry waist & top stone cornice dressing the fortress retaining face
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.25, 0.52, 0.28), slateWallMat);
    basePlinth.position.set(wallMidX, 0.26, RETAIN_FRONT_Z + 0.06);
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.18, 0.22, 0.20), slateWallMat);
    midBand.position.set(wallMidX, TERRACE2_Y * 0.52, RETAIN_FRONT_Z + 0.04);
    const midGold = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.14, 0.036, 0.22), bronzeMat);
    midGold.position.set(wallMidX, TERRACE2_Y * 0.52 + 0.12, RETAIN_FRONT_Z + 0.05);
    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.34, 0.22, 0.36), stoneMat);
    topCornice.position.set(wallMidX, TERRACE2_Y - 0.04, RETAIN_FRONT_Z + 0.08);
    const topGold = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.30, 0.038, 0.38), bronzeMat);
    topGold.position.set(wallMidX, TERRACE2_Y + 0.08, RETAIN_FRONT_Z + 0.08);
    grp.add(basePlinth, midBand, midGold, topCornice, topGold);

    // Projecting carved Ming stone fortress buttress piers (扶壁石垛) breaking up the long face!
    for (let k = 0; k <= 3; k++) {
      const bx = sd * (7.15 + k * 2.75);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.44, TERRACE2_Y + 0.04, 0.28), slateWallMat);
      pier.position.set(bx, TERRACE2_Y * 0.5, RETAIN_FRONT_Z + 0.06);
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.38), basaltMat);
      pCap.position.set(bx, TERRACE2_Y + 0.04, RETAIN_FRONT_Z + 0.08);
      grp.add(pier, pCap);
    }

    // Carved Ming Bluestone Balustrade running cleanly along the front edge of the elevated terrace!
    const balW = 8.45;
    const balMidX = sd * (6.88 + balW * 0.5);
    const balY = TERRACE2_Y + 0.06;
    const balPanel = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.58, 0.12), carvedBalMat);
    balPanel.position.set(balMidX, balY + 0.29, RETAIN_FRONT_Z - 0.16);
    const balTop = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.10, 0.07, 0.20), basaltMat);
    balTop.position.set(balMidX, balY + 0.61, RETAIN_FRONT_Z - 0.16);
    const balGold = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.10, 0.022, 0.22), bronzeMat);
    balGold.position.set(balMidX, balY + 0.655, RETAIN_FRONT_Z - 0.16);
    grp.add(balPanel, balTop, balGold);

    for (let k = 0; k <= 3; k++) {
      const px = sd * (7.15 + k * 2.75);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), basaltMat);
      post.position.set(px, balY + 0.39, RETAIN_FRONT_Z - 0.16);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.26), bronzeMat);
      cap.position.set(px, balY + 0.80, RETAIN_FRONT_Z - 0.16);
      grp.add(post, cap);
    }

    // Minimalist bronze courtyard lantern anchoring each outer front terrace corner
    const cornerLan = buildMingCourtyardLantern({ darkBronzeMat, bronzeMat, basaltMat, amberMat: amberLanternMat });
    cornerLan.position.set(sd * 14.85, TERRACE2_Y + 0.06, RETAIN_FRONT_Z - 0.52);
    grp.add(cornerLan);

    /* ------------------------------------------------------------------------
       3. STEPPED MING CINNABAR PALACE WING-WALLS + GLAZED COPING EAVES (紫霄南宫翼墙)
          Unifies zixiaoArch seamlessly with the East & West Ming cloister pavilions!
       ------------------------------------------------------------------------ */
    const wwLen = 7.45;
    const wwMidX = sd * (6.55 + wwLen * 0.5); // ±10.275 (connects ±6.55 -> ±14.00!)
    const wwH = 3.55;
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(wwLen, wwH, 0.50), redWallMat);
    wingWall.position.set(wwMidX, TERRACE2_Y + wwH * 0.5, WING_WALL_Z);
    wingWall.castShadow = true;
    wingWall.receiveShadow = true;
    const wingDado = new THREE.Mesh(new THREE.BoxGeometry(wwLen + 0.08, 0.78, 0.60), slateWallMat);
    wingDado.position.set(wwMidX, TERRACE2_Y + 0.39, WING_WALL_Z);
    const wingGold = new THREE.Mesh(new THREE.BoxGeometry(wwLen, 0.036, 0.54), bronzeMat);
    wingGold.position.set(wwMidX, TERRACE2_Y + wwH - 0.26, WING_WALL_Z);
    grp.add(wingWall, wingDado, wingGold);

    // Rhythmic slate wall pilasters along wing-wall
    for (const wx of [9.0, 11.6, 13.85]) {
      const wp = new THREE.Mesh(new THREE.BoxGeometry(0.26, wwH, 0.60), slateWallMat);
      wp.position.set(sd * wx, TERRACE2_Y + wwH * 0.5, WING_WALL_Z);
      grp.add(wp);
    }

    // Sweeping Concave Peacock-Blue Glazed Ming Wall Coping Roof crowning each wing-wall!
    if (typeof makeMingCurvedEaveGeo === 'function') {
      const wEaveFront = new THREE.Mesh(
        makeMingCurvedEaveGeo(wwLen + 0.55, 0.85, 0.44, 0.06, 0.08, 1),
        glazedEaveMats || glazedTileMat
      );
      wEaveFront.rotation.y = -Math.PI * 0.5; // slopes outward toward +Z (viewer on Taiji Bridge!)
      wEaveFront.position.set(wwMidX, TERRACE2_Y + wwH + 0.02, WING_WALL_Z);
      const wEaveBack = new THREE.Mesh(
        makeMingCurvedEaveGeo(wwLen + 0.55, 0.85, 0.44, 0.06, 0.08, 1),
        glazedEaveMats || glazedTileMat
      );
      wEaveBack.rotation.y = Math.PI * 0.5; // slopes inward toward -Z (Act 2 courtyard!)
      wEaveBack.position.set(wwMidX, TERRACE2_Y + wwH + 0.02, WING_WALL_Z);
      const wRidge = new THREE.Mesh(new THREE.BoxGeometry(wwLen + 0.62, 0.09, 0.14), bronzeMat);
      wRidge.position.set(wwMidX, TERRACE2_Y + wwH + 0.48, WING_WALL_Z);
      grp.add(wEaveFront, wEaveBack, wRidge);
    }

    // Solid Ming Red Cloister Front End-Gable Wall closing the skinny open front end of each cloister!
    const gableW = 2.65;
    const gableH = 4.55;
    const clGable = new THREE.Mesh(new THREE.BoxGeometry(gableW, gableH, 0.44), redWallMat);
    clGable.position.set(sd * 13.65, TERRACE2_Y + gableH * 0.5, -69.10);
    const clGableDado = new THREE.Mesh(new THREE.BoxGeometry(gableW + 0.08, 0.84, 0.54), slateWallMat);
    clGableDado.position.set(sd * 13.65, TERRACE2_Y + 0.42, -69.10);
    const clGableBeam = new THREE.Mesh(new THREE.BoxGeometry(gableW + 0.18, 0.22, 0.56), timberMat);
    clGableBeam.position.set(sd * 13.65, TERRACE2_Y + gableH - 0.08, -69.10);
    grp.add(clGable, clGableDado, clGableBeam);
  }

  return grp;
}
