import * as THREE from 'three';
import { buildMingCourtyardLantern } from './zixiao-craft.js?v=9';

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
  fogAct1,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat
}) {
  const {
    redWallMat, slateWallMat, stoneMat, bronzeMat, timberMat,
    glazedTileMat, glazedEaveMats, cloudPuffTexs, cloudSeaRealTex, makeMingCurvedEaveGeo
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

    // Twin wall-bracketed Ming Palace Lanterns shifted cleanly outward (±5.18m) so they never stack visually atop bridge pillars (±3.85m)!
    const bx = sd * 5.18;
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
     2. CLIFF-PERCHED MING TERRACE CORNICE, CORBELS & CARVED FRONT BALUSTRADES
        Seats the Ming courtyard terrace organically atop the sculpted Blender
        floating mountain cliff island (ZERO flat rectangular retaining walls!)
     -------------------------------------------------------------------------- */
  for (const sd of [-1, 1]) {
    const wallW = 8.75;
    const wallMidX = sd * (6.84 + wallW * 0.5); // ±11.215 (starts cleanly outside bCap/pil at ±6.76m!)

    // Crisp upper Ming bluestone cornice & antique-gold drip molding crowning the natural mountain cliff rim
    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.10, 0.24, 0.40), stoneMat);
    topCornice.position.set(wallMidX, TERRACE2_Y - 0.04, RETAIN_FRONT_Z + 0.08);
    const subFrieze = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.04, 0.24, 0.30), slateWallMat);
    subFrieze.position.set(wallMidX, TERRACE2_Y - 0.26, RETAIN_FRONT_Z + 0.04);
    const topGold = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.08, 0.038, 0.42), bronzeMat);
    topGold.position.set(wallMidX, TERRACE2_Y + 0.09, RETAIN_FRONT_Z + 0.08);
    grp.add(topCornice, subFrieze, topGold);

    // Compact carved Ming stone corbel brackets anchoring the overhanging terrace cornice directly onto cliff rock
    for (let k = 0; k <= 3; k++) {
      const bx = sd * (7.15 + k * 2.75);
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.34), slateWallMat);
      corbel.position.set(bx, TERRACE2_Y - 0.32, RETAIN_FRONT_Z + 0.06);
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.42), basaltMat);
      pCap.position.set(bx, TERRACE2_Y + 0.04, RETAIN_FRONT_Z + 0.08);
      grp.add(corbel, pCap);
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

    // Solid Ming Red Cloister Front End-Gable Wall + side-return wall sealing the 1.72m gap between wingWall (-67.38) & clGable (-69.10)!
    const gableW = 2.65;
    const gableH = 4.55;
    const clGable = new THREE.Mesh(new THREE.BoxGeometry(gableW, gableH, 0.44), redWallMat);
    clGable.position.set(sd * 13.65, TERRACE2_Y + gableH * 0.5, -69.10);
    const clGableDado = new THREE.Mesh(new THREE.BoxGeometry(gableW + 0.08, 0.84, 0.54), slateWallMat);
    clGableDado.position.set(sd * 13.65, TERRACE2_Y + 0.42, -69.10);
    const clGableBeam = new THREE.Mesh(new THREE.BoxGeometry(gableW + 0.06, 0.22, 0.46), timberMat);
    clGableBeam.position.set(sd * 13.65, TERRACE2_Y + gableH - 0.08, -69.10);
    const linkZLen = 1.76;
    const linkZMid = (-67.38 + -69.10) * 0.5;
    const wingReturn = new THREE.Mesh(new THREE.BoxGeometry(0.48, wwH, linkZLen), redWallMat);
    wingReturn.position.set(sd * 13.78, TERRACE2_Y + wwH * 0.5, linkZMid);
    const wingReturnDado = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, linkZLen + 0.04), slateWallMat);
    wingReturnDado.position.set(sd * 13.78, TERRACE2_Y + 0.39, linkZMid);
    const wingReturnCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, linkZLen + 0.16), glazedTileMat);
    wingReturnCap.position.set(sd * 13.78, TERRACE2_Y + wwH + 0.08, linkZMid);
    grp.add(clGable, clGableDado, clGableBeam, wingReturn, wingReturnDado, wingReturnCap);
  }

  /* --------------------------------------------------------------------------
     4. BILLOWING SONG CLOUD-SEA FOUNDATION CRADLING FORTRESS BASE & TAIJI BRIDGE
        (崇台托底云海: completely wraps the lower fortress edge & chasm under the
         levitating cloud steps so ZERO floating concrete bottom ever shows!)
     -------------------------------------------------------------------------- */
  const fogCol = fogAct1 ? fogAct1.clone() : new THREE.Color(0xc4d4de);
  const animatedCloudMats = [];
  const animatedPuffs = [];

  // 4A. Continuous Horizontal Rolling Cloud-Sea Floor Bed filling the entire chasm (z = -50.2 -> -70.0)
  if (cloudSeaRealTex) {
    const seaFloorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: cloudSeaRealTex },
        uTime: { value: 0 },
        uFogColor: { value: fogCol.clone() }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        varying vec2 vUv;
        void main() {
          vec2 uv1 = vUv * vec2(2.6, 1.4) + vec2(uTime * 0.012, -uTime * 0.004);
          vec2 uv2 = vUv * vec2(4.2, 2.2) - vec2(uTime * 0.008,  uTime * 0.005);
          float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
          float billow = smoothstep(0.18, 0.82, c);
          float edgeX = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          // Feather smoothly into Terrace 1 water lip at front (vUv.y=0 -> z=-49.5) and deep behind wall (vUv.y=1 -> z=-70.5)
          float edgeY = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
          vec3 col = mix(uFogColor * 0.94, vec3(0.95, 0.97, 0.99), 0.38 + 0.46 * billow);
          float a = (0.48 + 0.44 * billow) * edgeX * edgeY;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const seaFloor = new THREE.Mesh(new THREE.PlaneGeometry(86.0, 44.0), seaFloorMat);
    seaFloor.rotation.x = -Math.PI / 2;
    seaFloor.position.set(0, -3.65, -68.5);
    seaFloor.renderOrder = 1;
    grp.add(seaFloor);
    animatedCloudMats.push(seaFloorMat);
    animatedPuffs.seaFloorMesh = seaFloor;
  }

  // 4B. Two-Tier Photographic Cloud Sea Wrapping the Deep Floating-Island Karst Roots & Satellite Islets:
  //     - Lower Dense Cloud Sea Skirt (y = -2.6 .. -1.1m): cradles the 8m tapered karst spires cleanly!
  //     - Mid-Cliff Wispy Mist Tendrils (y = -0.3 .. +0.6m): drifts softly around lower crags WITHOUT hiding pines or upper rock!
  if (Array.isArray(cloudPuffTexs) && cloudPuffTexs.length > 0) {
    const basePuffSpecs = [
      // Tier 1: Lower billowing cloud sea cradling the deep floating-island karst roots (leaves 4m+ of tapering spires & islets clearly visible!)
      { x: -19.5, y: -2.45, z: -64.4, w: 19.0, h: 5.0, op: 0.90, spd:  0.34, ti: 0 },
      { x: -12.2, y: -2.75, z: -63.4, w: 17.5, h: 4.4, op: 0.92, spd: -0.26, ti: 1 },
      { x:  -5.6, y: -2.65, z: -63.0, w: 13.0, h: 4.0, op: 0.88, spd:  0.22, ti: 2 },
      { x:   5.6, y: -2.65, z: -63.0, w: 13.0, h: 4.0, op: 0.88, spd: -0.22, ti: 3 },
      { x:  12.2, y: -2.75, z: -63.4, w: 17.5, h: 4.4, op: 0.92, spd:  0.26, ti: 0 },
      { x:  19.5, y: -2.45, z: -64.4, w: 19.0, h: 5.0, op: 0.90, spd: -0.34, ti: 1 },
      // Deep lower valley cloud-bank enveloping the pointed 8.5m floating-island stalactite tips!
      { x: -13.5, y: -3.65, z: -68.2, w: 26.0, h: 6.0, op: 0.95, spd:  0.20, ti: 2 },
      { x:  13.5, y: -3.65, z: -68.2, w: 26.0, h: 6.0, op: 0.95, spd: -0.20, ti: 3 },
      // Foreground chasm cloud waves rolling softly well below levitating steps & wrapping around elongated bridge piers!
      { x: -11.8, y: -2.45, z: -58.6, w: 16.5, h: 3.6, op: 0.78, spd:  0.28, ti: 2 },
      { x:  11.8, y: -2.45, z: -58.6, w: 16.5, h: 3.6, op: 0.78, spd: -0.28, ti: 3 },
      { x:   0.0, y: -2.05, z: -64.4, w: 13.8, h: 3.4, op: 0.78, spd:  0.18, ti: 2 },
      { x:   0.0, y: -2.25, z: -59.6, w: 12.8, h: 3.0, op: 0.68, spd: -0.20, ti: 3 },
      { x:   0.0, y: -2.35, z: -54.8, w: 11.6, h: 2.6, op: 0.56, spd:  0.16, ti: 0 },
      // Dedicated wispy cloud-collar tendrils curling right around the lower submerged bridge pier shafts (石柱隐入云海!)
      { x:  -3.9, y: -2.05, z: -52.2, w:  6.2, h: 2.4, op: 0.44, spd:  0.19, ti: 1 },
      { x:   3.9, y: -2.05, z: -52.2, w:  6.2, h: 2.4, op: 0.44, spd: -0.19, ti: 0 },
      { x:  -3.9, y: -2.15, z: -57.8, w:  7.2, h: 2.8, op: 0.54, spd: -0.21, ti: 2 },
      { x:   3.9, y: -2.15, z: -57.8, w:  7.2, h: 2.8, op: 0.54, spd:  0.21, ti: 3 },
      { x:  -3.9, y: -2.10, z: -64.4, w:  7.6, h: 3.0, op: 0.58, spd:  0.17, ti: 0 },
      { x:   3.9, y: -2.10, z: -64.4, w:  7.6, h: 3.0, op: 0.58, spd: -0.17, ti: 1 },
      // Tier 2: Delicate translucent mist ribbons weaving poetically BETWEEN main cliff and foreground satellite islets!
      { x: -14.5, y: -1.05, z: -64.0, w: 11.5, h: 2.8, op: 0.34, spd:  0.30, ti: 1 },
      { x:  14.8, y: -1.00, z: -64.0, w: 11.5, h: 2.8, op: 0.34, spd: -0.30, ti: 0 },
      { x:  -9.2, y: -1.35, z: -63.8, w:  9.5, h: 2.6, op: 0.28, spd: -0.24, ti: 3 },
      { x:   9.2, y: -1.35, z: -63.8, w:  9.5, h: 2.6, op: 0.28, spd:  0.24, ti: 2 },
      { x: -23.0, y: -0.35, z: -66.2, w: 16.0, h: 5.2, op: 0.80, spd:  0.26, ti: 3 },
      { x:  23.0, y: -0.35, z: -66.2, w: 16.0, h: 5.2, op: 0.80, spd: -0.26, ti: 2 }
    ];

    for (const ps of basePuffSpecs) {
      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: cloudPuffTexs[ps.ti % cloudPuffTexs.length] },
          uOpacity: { value: ps.op },
          uFogColor: { value: fogCol.clone() }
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
            float edge = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x))
                       * smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
            // Sculptural sunlit Xuan-white cloud crests vs soft celadon-slate cloud belly for unmistakable 3D volume!
            vec3 belly = mix(uFogColor * 0.84, vec3(0.68, 0.77, 0.84), 0.42);
            vec3 crown = vec3(0.99, 0.99, 1.00);
            float vol = smoothstep(0.14, 0.80, vUv.y) * (0.65 + 0.35 * s.r);
            vec3 col = mix(belly, crown, clamp(vol, 0.0, 1.0));
            float a = s.a * edge * uOpacity;
            if (a < 0.006) discard;
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(ps.w, ps.h), pMat);
      pm.position.set(ps.x, ps.y, ps.z);
      pm.renderOrder = 2;
      grp.add(pm);
      animatedPuffs.push({ mesh: pm, mat: pMat, baseX: ps.x, baseOp: ps.op, spd: ps.spd });
    }
  }

  return {
    group: grp,
    update(t, curFog, camZ) {
      // Gently drift cloud sea & gate bridge-front clouds strictly when approaching Taiji Cloud Bridge (z < -22 -> -71)
      const seaVis = camZ < -22.0 && camZ > -118.0;
      if (animatedPuffs.seaFloorMesh) animatedPuffs.seaFloorMesh.visible = seaVis;
      const bridgeVis = THREE.MathUtils.smoothstep(camZ, -71.0, -65.2) * (1.0 - THREE.MathUtils.smoothstep(camZ, -36.0, -22.0));
      if (seaVis) {
        for (const m of animatedCloudMats) {
          m.uniforms.uTime.value = t;
          if (curFog) m.uniforms.uFogColor.value.copy(curFog);
        }
      }
      for (const ap of animatedPuffs) {
        ap.mesh.visible = bridgeVis > 0.01;
        if (ap.mesh.visible) {
          ap.mesh.position.x = ap.baseX + Math.sin(t * 0.095 + ap.baseX * 0.17) * 1.45 * Math.sign(ap.spd);
          ap.mat.uniforms.uOpacity.value = ap.baseOp * bridgeVis;
          if (curFog) ap.mat.uniforms.uFogColor.value.copy(curFog);
        }
      }
    }
  };
}
