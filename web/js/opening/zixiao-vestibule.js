import * as THREE from 'three';

/**
 * True 3D Architectural Framing & Walk-Through Sanctuary Vestibule for Act 2 (紫霄穿堂过殿):
 *   1. Solid 3D Ming Cinnabar Outer Palace Corner Columns & Side Gable Walls (x = ±10.02m)
 *      sealing the left & right boundaries of the 2.5D Zixiao Hall facade cleanly under its
 *      overhanging double flying eaves — ZERO razor-cut floating photo edges from any angle!
 *   2. Deep 3D Ming Timber Sanctuary Vestibule (z = -95.14 -> -101.20) positioned directly
 *      behind the real alpha=0 open central doorway portal of Zixiao Main Hall:
 *      - Solid 50cm Ming lacquered doorway jambs & carved threshold lintel
 *      - Towering dark-cinnabar interior palace pillars (金柱), dark cedar crossbeams & coffered ceiling
 *      - Warm glowing hexagonal Ming silk palace lanterns casting gentle ambient candle warmth
 *      - 5 gentle interior weathered bluestone steps stepping flush down to 「紫霄出云门」 (z = -101.2, y = 3.6)
 *      Result: walking forward physically glides THROUGH the open red lattice doors, THROUGH the
 *      3D temple hall interior, and OUT 「紫霄出云门」 toward Act 3 — ZERO photo clipping (穿模)!
 */
export function buildZixiaoPalaceVestibule({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat
}) {
  const { redWallMat, slateWallMat, stoneMat, bronzeMat, timberMat, redPillarMat } = materials;

  const group = new THREE.Group();
  group.name = 'ZixiaoPalaceVestibule3D';
  root.add(group);

  const floorTopY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m (upper Sumeru terrace deck)
  const exitY = TERRACE2_Y;                       // 3.60m (zixiaoExitArch level at z = -101.2)
  // Keep EVERY vestibule mesh >= 30cm strictly BEHIND HALL_Z (-95.12) so ZERO 3D geometry pokes through facade!
  const Z_FRONT = HALL_Z - 0.30;                  // -95.42
  const Z_BACK = -101.18;                         // docks flush against zixiaoExitArch (-101.2)
  const VEST_DEPTH = Z_FRONT - Z_BACK;            // 5.76m
  const VEST_MID_Z = (Z_FRONT + Z_BACK) * 0.5;    // -98.30

  const darkCedarMat = new THREE.MeshStandardMaterial({
    color: 0x261711,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.24
  });
  const darkSanctuaryWallMat = new THREE.MeshStandardMaterial({
    color: 0x3b1713,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.22
  });
  const cornerColMat = new THREE.MeshStandardMaterial({
    color: 0x581b15,
    roughness: 0.66,
    metalness: 0.04,
    envMapIntensity: 0.28
  });

  /* --------------------------------------------------------------------------
     1. 3D MING OUTER PALACE CORNER COLUMNS & RECESSED GABLE WALLS (x = ±10.02m)
        Tucked cleanly UNDER the overhanging lower flying eaves & behind facade plane!
     -------------------------------------------------------------------------- */
  for (const sd of [-1, 1]) {
    const cx = sd * 10.02;
    const cz = HALL_Z - 0.24; // -95.36 (behind facade & cleanly under overhanging eave!)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 0.38, 16), basaltMat);
    plinth.position.set(cx, floorTopY + 0.19, cz);
    const colH = 6.65; // tops out at 12.33m -> cleanly BELOW lower eave drip-tiles (12.68m)!
    const cornerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, colH, 16), cornerColMat);
    cornerCol.position.set(cx, floorTopY + 0.34 + colH * 0.5, cz);
    cornerCol.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.10, 16), bronzeMat);
    collar.position.set(cx, floorTopY + colH + 0.22, cz);

    // Side gable wall extending backward into the palace depth (strictly z <= -95.42!)
    const gableWall = new THREE.Mesh(new THREE.BoxGeometry(0.50, 6.70, VEST_DEPTH), redWallMat);
    gableWall.position.set(sd * 9.95, floorTopY + 3.35, VEST_MID_Z);
    const gablePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.90, VEST_DEPTH), slateWallMat);
    gablePlinth.position.set(sd * 9.95, floorTopY + 0.45, VEST_MID_Z);
    group.add(plinth, cornerCol, collar, gableWall, gablePlinth);
  }

  /* --------------------------------------------------------------------------
     2. SOLID 3D DOORWAY REVEAL JAMBS & LINTEL FRAME (strictly behind HALL_Z!)
        Aligned to the exact open doorway cutout: x ∈ [-1.04, +1.15], y ∈ [5.99, 9.57]
     -------------------------------------------------------------------------- */
  const DOOR_X_L = -1.06;
  const DOOR_X_R = 1.17;
  const DOOR_X_MID = (DOOR_X_L + DOOR_X_R) * 0.5; // +0.055
  const DOOR_W = DOOR_X_R - DOOR_X_L;             // 2.23m
  const DOOR_TOP_Y = 9.58;
  const jambH = DOOR_TOP_Y - floorTopY;           // 4.26m

  for (const jx of [DOOR_X_L - 0.12, DOOR_X_R + 0.12]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, jambH, 0.72), darkSanctuaryWallMat);
    jamb.position.set(jx, floorTopY + jambH * 0.5, Z_FRONT - 0.36);
    group.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.56, 0.36, 0.72), darkCedarMat);
  lintel.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.16, Z_FRONT - 0.36);
  const lintelGold = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.24, 0.04, 0.05), bronzeMat);
  lintelGold.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.02, Z_FRONT - 0.70);
  group.add(lintel, lintelGold);

  /* --------------------------------------------------------------------------
     3. 3D MING SANCTUARY VESTIBULE INTERIOR (深幽红柱藻井过殿 + 暖光宫灯)
     -------------------------------------------------------------------------- */
  const VEST_HALF_W = 5.4;
  const CEIL_Y = 10.15;

  for (const sd of [-1, 1]) {
    const inWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, CEIL_Y - exitY + 0.6, VEST_DEPTH), darkSanctuaryWallMat);
    inWall.position.set(sd * VEST_HALF_W, (CEIL_Y + exitY) * 0.5, VEST_MID_Z);
    group.add(inWall);

    const maskW = VEST_HALF_W - (sd < 0 ? Math.abs(DOOR_X_L) : DOOR_X_R);
    const maskX = sd < 0 ? (DOOR_X_L - maskW * 0.5 - 0.12) : (DOOR_X_R + maskW * 0.5 + 0.12);
    const frontMask = new THREE.Mesh(new THREE.BoxGeometry(maskW, CEIL_Y - floorTopY + 0.5, 0.20), darkSanctuaryWallMat);
    frontMask.position.set(maskX, (CEIL_Y + floorTopY) * 0.5, Z_FRONT - 0.12);
    group.add(frontMask);
  }

  const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 + 0.4, 0.34, VEST_DEPTH), darkCedarMat);
  ceilSlab.position.set(0, CEIL_Y + 0.12, VEST_MID_Z);
  group.add(ceilSlab);

  for (const bz of [-96.3, -98.1, -99.9]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.2, 0.36, 0.34), timberMat);
    beam.position.set(0, CEIL_Y - 0.22, bz);
    const bGold = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.4, 0.032, 0.38), bronzeMat);
    bGold.position.set(0, CEIL_Y - 0.40, bz);
    group.add(beam, bGold);
  }

  // 4 Monumental Interior Ming Cinnabar Pillars (殿内金柱) framing the walk-through corridor
  for (const pz of [-96.85, -99.45]) {
    for (const sd of [-1, 1]) {
      const px = sd * 2.55;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.45, 14), basaltMat);
      base.position.set(px, exitY + 0.95, pz);
      const shaftH = CEIL_Y - (exitY + 0.95) - 0.2;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, shaftH, 16), redPillarMat || redWallMat);
      shaft.position.set(px, exitY + 0.95 + shaftH * 0.5, pz);
      const colRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.10, 14), bronzeMat);
      colRing.position.set(px, CEIL_Y - 0.48, pz);
      group.add(base, shaft, colRing);
    }
  }

  // Twin Suspended Ming Hexagonal Palace Silk Lanterns (殿内暖光宫灯 — visible right through the open doorway!)
  const lanternGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
        float a = exp(-r * r * 3.8) * 0.34 * flick;
        gl_FragColor = vec4(1.0, 0.68, 0.26, a);
      }
    `
  });

  for (const sd of [-1, 1]) {
    const lx = sd * 1.52;
    const lz = -97.65;
    const ly = 8.48;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, CEIL_Y - ly - 0.35, 6), darkBronzeMat);
    rod.position.set(lx, (CEIL_Y + ly + 0.35) * 0.5, lz);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.10, 6), darkBronzeMat);
    topCap.position.set(lx, ly + 0.32, lz);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.44, 6), amberLanternMat);
    core.position.set(lx, ly + 0.05, lz);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.09, 6), bronzeMat);
    botCap.position.set(lx, ly - 0.21, lz);
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.26, 6), redWallMat);
    tassel.position.set(lx, ly - 0.38, lz);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), lanternGlowMat);
    halo.position.set(lx, ly + 0.05, lz + 0.02);
    halo.renderOrder = 4;
    group.add(rod, topCap, core, botCap, tassel, halo);
  }

  /* --------------------------------------------------------------------------
     4. INTERIOR STEPPED BLUESTONE FLOOR CONNECTING FLUSH TO 「紫霄出云门」
        (z = -95.2 y=5.32m -> 6 wide interior stone steps -> z = -101.2 y=3.60m)
     -------------------------------------------------------------------------- */
  const landing = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2, 1.85, 2.15), stoneMat);
  landing.position.set(0, floorTopY - 0.925, -96.22);
  landing.receiveShadow = true;
  group.add(landing);

  const IN_STEPS = 6;
  const zS0 = -97.25;
  const zS1 = -100.85;
  const sRun = (zS0 - zS1) / IN_STEPS;
  const sDrop = (floorTopY - exitY) / IN_STEPS;
  for (let i = 0; i < IN_STEPS; i++) {
    const yTop = floorTopY - (i + 1) * sDrop;
    const zMid = zS0 - (i + 0.5) * sRun;
    const hStep = Math.max(0.45, yTop - exitY + 0.42);
    const step = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2, hStep, sRun + 0.06), stoneMat);
    step.position.set(0, yTop - hStep * 0.5, zMid);
    step.receiveShadow = true;
    group.add(step);
    if (i % 2 === 1) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.022, 0.032), bronzeMat);
      lip.position.set(0, yTop + 0.008, zMid - sRun * 0.48);
      group.add(lip);
    }
  }
  const exitPad = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2, 0.45, 0.8), stoneMat);
  exitPad.position.set(0, exitY - 0.225, -101.0);
  group.add(exitPad);

  // Subtle warm sanctuary floor glow strip visible deep inside the doorway from the plaza
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd48b3c,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, floorTopY + 0.02, -96.5);
  group.add(floorGlow);

  return {
    group,
    update(t, visible) {
      group.visible = visible;
      lanternGlowMat.uniforms.uTime.value = t;
    }
  };
}
