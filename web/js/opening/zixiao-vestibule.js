import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function addMergedByMaterial(parent, meshes) {
  const buckets = new Map();
  const seenSrcGeos = new Set();
  for (const m of meshes) {
    m.updateMatrix();
    seenSrcGeos.add(m.geometry);
    const baked = m.geometry.clone();
    baked.applyMatrix4(m.matrix);
    let list = buckets.get(m.material);
    if (!list) {
      list = [];
      buckets.set(m.material, list);
    }
    list.push(baked);
  }
  for (const [mat, geos] of buckets.entries()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) parent.add(new THREE.Mesh(merged, mat));
    if (geos.length > 1) {
      for (const g of geos) g.dispose();
    }
  }
  for (const g of seenSrcGeos) g.dispose();
}

/**
 * Procedural Dark Honed Imperial Palace Floor ("金砖墁地" — Ming interior bluestone/golden-brick tiles)
 * Eliminates cool outdoor HDRI sky reflections inside the sheltered palace hall.
 */
function makeInteriorHallFloorMat(maxAniso = 4) {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#3d3938';
  ctx.fillRect(0, 0, S, S);

  // Subtle weathered imperial tile grid (4x4 slabs per tile) with soft warm charcoal variation
  const cells = 4;
  const step = S / cells;
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const seed = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const frac = seed - Math.floor(seed);
      const tone = Math.round(54 + frac * 14);
      ctx.fillStyle = `rgb(${tone + 4}, ${tone + 1}, ${tone - 1})`;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
      // Soft bevel highlight on slab edge
      ctx.strokeStyle = 'rgba(130, 118, 102, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }
  // Fine chiseled grout seams
  ctx.strokeStyle = 'rgba(20, 18, 18, 0.72)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(S, i * step); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = maxAniso;

  return new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xa8a098,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.14
  });
}

/**
 * Openwork Ming Carved Timber Fretwork Spandrel ("明代雕花挂落 / 雀替花罩")
 * Frames the upper sanctuary bays and open rear portico like authentic Chinese palace 框景 architecture!
 */
function buildMingFretworkSpandrel({ spanW, dropH, zPos, topY, cedarMat, bronzeMat }) {
  const grp = new THREE.Group();
  grp.position.set(0, topY, zPos);

  const sideW = 1.12;
  const barT = 0.068;
  const barD = 0.10;
  const parts = [];

  // Top & bottom continuous carved lintel rails across the upper openwork band
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.085, barD + 0.02), cedarMat);
  topRail.position.y = -0.04;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.065, barD), cedarMat);
  botRail.position.y = -dropH + 0.03;
  const botGold = new THREE.Mesh(new THREE.BoxGeometry(spanW - 0.12, 0.024, barD + 0.02), bronzeMat);
  botGold.position.y = -dropH - 0.006;
  parts.push(topRail, botRail, botGold);

  // Rhythmic openwork vertical mullions & central Ming key-fret motif along the upper frieze
  const slots = 10;
  const slotW = spanW / slots;
  for (let i = 0; i <= slots; i++) {
    const mx = -spanW * 0.5 + i * slotW;
    const m = new THREE.Mesh(new THREE.BoxGeometry(barT, dropH, barD * 0.85), cedarMat);
    m.position.set(mx, -dropH * 0.5, 0);
    parts.push(m);
    if (i < slots) {
      const cx = mx + slotW * 0.5;
      // Inner gilded key-fret rectangle (回字镂空纹)
      const innerT = new THREE.Mesh(new THREE.BoxGeometry(slotW * 0.58, 0.032, barD * 0.72), bronzeMat);
      innerT.position.set(cx, -dropH * 0.30, 0);
      const innerB = new THREE.Mesh(new THREE.BoxGeometry(slotW * 0.58, 0.032, barD * 0.72), bronzeMat);
      innerB.position.set(cx, -dropH * 0.70, 0);
      const innerL = new THREE.Mesh(new THREE.BoxGeometry(0.032, dropH * 0.44, barD * 0.72), bronzeMat);
      innerL.position.set(cx - slotW * 0.27, -dropH * 0.50, 0);
      const innerR = innerL.clone();
      innerR.position.x = cx + slotW * 0.27;
      parts.push(innerT, innerB, innerL, innerR);
    }
  }

  // Stepped corner hanging drops ("雀替垂花") hugging the left & right red 金柱 pillars
  for (const sd of [-1, 1]) {
    const sx = sd * (spanW * 0.5 - sideW * 0.5);
    const drop1 = new THREE.Mesh(new THREE.BoxGeometry(sideW, 0.46, barD), cedarMat);
    drop1.position.set(sx, -dropH - 0.22, 0);
    const drop1Frame = new THREE.Mesh(new THREE.BoxGeometry(sideW - 0.14, 0.035, barD + 0.02), bronzeMat);
    drop1Frame.position.set(sx, -dropH - 0.44, 0);
    const drop2 = new THREE.Mesh(new THREE.BoxGeometry(sideW * 0.52, 0.44, barD), cedarMat);
    drop2.position.set(sd * (spanW * 0.5 - sideW * 0.26), -dropH - 0.66, 0);
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), bronzeMat);
    finial.position.set(sd * (spanW * 0.5 - sideW + 0.07), -dropH - 0.48, 0);
    parts.push(drop1, drop1Frame, drop2, finial);
  }

  addMergedByMaterial(grp, parts);
  return grp;
}

/**
 * Refined Hexagonal Ming Palace Silk Lantern ("六角铜框绢纱宫灯") with crisp bronze corner mullions
 */
function buildMingPalaceSilkLantern({ darkBronzeMat, bronzeMat, amberLanternMat, redWallMat, rodLen }) {
  const grp = new THREE.Group();
  const parts = [];
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, rodLen, 6), darkBronzeMat);
  rod.position.y = 0.36 + rodLen * 0.5;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.24, 0.09, 6), darkBronzeMat);
  crown.position.y = 0.34;
  const eaveRim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 6), bronzeMat);
  eaveRim.position.y = 0.28;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.155, 0.46, 6), amberLanternMat);
  core.position.y = 0.03;
  // 6 slender bronze corner ribs framing the glowing silk panels
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.48, 0.020), darkBronzeMat);
    rib.position.set(Math.cos(a) * 0.175, 0.03, Math.sin(a) * 0.175);
    parts.push(rib);
  }
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.08, 6), darkBronzeMat);
  botCap.position.y = -0.22;
  const botRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.026, 6), bronzeMat);
  botRing.position.y = -0.27;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.28, 6), redWallMat);
  tassel.position.y = -0.42;
  parts.push(rod, crown, eaveRim, core, botCap, botRing, tassel);
  addMergedByMaterial(grp, parts);
  return grp;
}

/**
 * True 3D Ming Imperial Palace Sanctuary Hall & Open Rear Portico for Act 2 (紫霄正殿平地过堂 · 紫霄后轩):
 *   - ZERO flat fog wall blocking the rear exit! Crystal-clear sunlit 框景 vista straight through
 *     the sheltered candlelit Ming timber hall out onto the sunlit 5.3m rear mountain courtyard (紫霄后庭).
 *   - Honed dark imperial interior floor (金砖墁地), 6 vermilion 金柱 pillars, carved openwork
 *     Ming fretwork spandrels (雕花挂落 / 雀替), detailed hexagonal bronze-ribbed silk palace lanterns,
 *     and symmetric bronze tripod offerings flanking the walkway.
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
  const {
    redWallMat, slateWallMat, bronzeMat, redPillarMat,
    glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo
  } = materials;

  const group = new THREE.Group();
  group.name = 'ZixiaoPalaceVestibule3D';
  root.add(group);

  const floorTopY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m — completely flat palace floor!
  const Z_FRONT = HALL_Z - 0.30;                  // -95.42 (strictly >= 30cm behind HALL_Z = -95.12)
  const Z_BACK = -103.50;                         // open rear portico meeting sunlit 5.3m rear courtyard
  const VEST_DEPTH = Z_FRONT - Z_BACK;            // 8.08m deep solemn palace hall
  const VEST_MID_Z = (Z_FRONT + Z_BACK) * 0.5;    // -99.46

  const darkCedarMat = new THREE.MeshStandardMaterial({
    color: 0x261510,
    roughness: 0.84,
    metalness: 0.03,
    envMapIntensity: 0.10
  });
  const hallBeamMat = new THREE.MeshStandardMaterial({
    color: 0x351b14,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.12
  });
  const darkSanctuaryWallMat = new THREE.MeshStandardMaterial({
    color: 0x361511,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.12
  });
  const jambLacquerMat = new THREE.MeshStandardMaterial({
    color: 0x200e0b,
    roughness: 0.80,
    metalness: 0.03,
    envMapIntensity: 0.12
  });
  const cornerColMat = new THREE.MeshStandardMaterial({
    color: 0x471611,
    roughness: 0.74,
    metalness: 0.03,
    envMapIntensity: 0.18
  });
  const interiorFloorMat = makeInteriorHallFloorMat(4);

  /* --------------------------------------------------------------------------
     1. 3D MING OUTER PALACE CORNER COLUMNS & RECESSED GABLE WALLS (x = ±9.86m)
     -------------------------------------------------------------------------- */
  for (const sd of [-1, 1]) {
    const cx = sd * 9.86;
    const cz = HALL_Z - 0.24; // -95.36
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.38, 16), basaltMat);
    plinth.position.set(cx, floorTopY + 0.19, cz);
    const colH = 7.12; // seats flush into dark lower eave soffit (y = 12.78m)
    const cornerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, colH, 16), cornerColMat);
    cornerCol.position.set(cx, floorTopY + 0.34 + colH * 0.5, cz);
    cornerCol.castShadow = true;

    const gableWall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 6.95, VEST_DEPTH), redWallMat);
    gableWall.position.set(sd * 9.86, floorTopY + 3.475, VEST_MID_Z);
    const gablePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.92, VEST_DEPTH), slateWallMat);
    gablePlinth.position.set(sd * 9.86, floorTopY + 0.46, VEST_MID_Z);
    group.add(plinth, cornerCol, gableWall, gablePlinth);
  }

  /* --------------------------------------------------------------------------
     2. WIDENED DARK-LACQUER DOORWAY REVEAL JAMBS & LINTEL (strictly behind HALL_Z!)
     -------------------------------------------------------------------------- */
  const DOOR_X_L = -1.16;
  const DOOR_X_R = 1.26;
  const DOOR_X_MID = (DOOR_X_L + DOOR_X_R) * 0.5;
  const DOOR_W = DOOR_X_R - DOOR_X_L;
  const DOOR_TOP_Y = 9.64;
  const jambH = DOOR_TOP_Y - floorTopY;

  for (const jx of [DOOR_X_L - 0.14, DOOR_X_R + 0.14]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.28, jambH, 0.72), jambLacquerMat);
    jamb.position.set(jx, floorTopY + jambH * 0.5, Z_FRONT - 0.36);
    group.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.62, 0.38, 0.72), darkCedarMat);
  lintel.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.18, Z_FRONT - 0.36);
  const lintelGold = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.24, 0.036, 0.045), bronzeMat);
  lintelGold.position.set(DOOR_X_MID, DOOR_TOP_Y + 0.02, Z_FRONT - 0.70);
  group.add(lintel, lintelGold);

  /* --------------------------------------------------------------------------
     3. DEEP LEVEL MING SANCTUARY HALL INTERIOR (z = -95.42 -> -103.50, y = 5.32m)
        Open crystal-clear rear portico (紫霄后轩) framed by carved Ming fretwork!
     -------------------------------------------------------------------------- */
  const VEST_HALF_W = 5.6;
  const CEIL_Y = 10.30;
  const REAR_OPEN_HALF_W = 2.75; // aligned cleanly with the 2.75m rear red 金柱 colonnade!

  for (const sd of [-1, 1]) {
    const inWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, CEIL_Y - floorTopY + 0.4, VEST_DEPTH), darkSanctuaryWallMat);
    inWall.position.set(sd * VEST_HALF_W, (CEIL_Y + floorTopY) * 0.5, VEST_MID_Z);
    group.add(inWall);

    const maskW = VEST_HALF_W - (sd < 0 ? Math.abs(DOOR_X_L) : DOOR_X_R);
    const maskX = sd < 0 ? (DOOR_X_L - maskW * 0.5 - 0.12) : (DOOR_X_R + maskW * 0.5 + 0.12);
    const frontMask = new THREE.Mesh(new THREE.BoxGeometry(maskW, CEIL_Y - floorTopY + 0.4, 0.22), darkSanctuaryWallMat);
    frontMask.position.set(maskX, (CEIL_Y + floorTopY) * 0.5, Z_FRONT - 0.12);
    group.add(frontMask);

    // Rear portico side return walls flanking the open 5.5m rear colonnade
    const rearW = VEST_HALF_W - REAR_OPEN_HALF_W;
    const rearX = sd * (REAR_OPEN_HALF_W + rearW * 0.5);
    const rearReturn = new THREE.Mesh(new THREE.BoxGeometry(rearW, CEIL_Y - floorTopY + 0.3, 0.42), redWallMat);
    rearReturn.position.set(rearX, (CEIL_Y + floorTopY) * 0.5, Z_BACK + 0.21);
    const rearDado = new THREE.Mesh(new THREE.BoxGeometry(rearW + 0.08, 0.86, 0.50), slateWallMat);
    rearDado.position.set(rearX, floorTopY + 0.43, Z_BACK + 0.21);
    group.add(rearReturn, rearDado);

    // Ceremonial dark-cedar side offering tables + antique bronze tripod incense urns along flanks (x = ±4.55)
    const sideTable = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.90, 3.10), darkCedarMat);
    sideTable.position.set(sd * 4.68, floorTopY + 0.45, -99.4);
    const sideTableTrim = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.04, 3.16), bronzeMat);
    sideTableTrim.position.set(sd * 4.68, floorTopY + 0.90, -99.4);
    group.add(sideTable, sideTableTrim);

    // Tall minimalist bronze standing sanctuary lamp ("长明灯座") flanking mid-hall pillars (x = ±2.18, z = -99.85)
    // Clearly visible inside the open doorway while leaving a generous 3.8m clear walking aisle!
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.14, 8), basaltMat);
    standBase.position.set(sd * 2.18, floorTopY + 0.07, -99.85);
    const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 1.38, 10), darkBronzeMat);
    standStem.position.set(sd * 2.18, floorTopY + 0.82, -99.85);
    const standBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.11, 0.16, 12), bronzeMat);
    standBowl.position.set(sd * 2.18, floorTopY + 1.56, -99.85);
    const standFlame = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.22, 8), amberLanternMat);
    standFlame.position.set(sd * 2.18, floorTopY + 1.74, -99.85);
    const standCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.10, 6), darkBronzeMat);
    standCap.position.set(sd * 2.18, floorTopY + 1.90, -99.85);
    group.add(standBase, standStem, standBowl, standFlame, standCap);
  }

  // Dark cedar coffered ceiling & 4 heavy transverse palace tie-beams (大梁 + 金线)
  const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 + 0.6, 0.36, VEST_DEPTH + 0.4), darkCedarMat);
  ceilSlab.position.set(0, CEIL_Y + 0.16, VEST_MID_Z);
  group.add(ceilSlab);

  for (const bz of [-96.45, -98.75, -101.05, -103.30]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.1, 0.38, 0.36), hallBeamMat);
    beam.position.set(0, CEIL_Y - 0.20, bz);
    const bGold = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 - 0.3, 0.028, 0.38), bronzeMat);
    bGold.position.set(0, CEIL_Y - 0.39, bz);
    group.add(beam, bGold);
  }

  // Ornate Openwork Ming Timber Fretwork Spandrels ("明代雕花挂落 / 雀替") framing mid-hall & rear portico!
  group.add(buildMingFretworkSpandrel({
    spanW: 5.15, dropH: 0.62, zPos: -99.85, topY: CEIL_Y - 0.40,
    cedarMat: darkCedarMat, bronzeMat
  }));
  group.add(buildMingFretworkSpandrel({
    spanW: 5.15, dropH: 0.68, zPos: -103.10, topY: CEIL_Y - 0.40,
    cedarMat: darkCedarMat, bronzeMat
  }));

  // Sweeping Curved Ming Peacock-Blue Rear Portico Eave (`紫霄后轩挑檐`)
  if (typeof makeMingCurvedEaveGeo === 'function') {
    const rearEaveGeo = makeMingCurvedEaveGeo(11.8, 1.50, 0.66, 0.08, 0.095, 1);
    const rearEave = new THREE.Mesh(rearEaveGeo, glazedEaveMats || glazedTileMat);
    rearEave.rotation.y = Math.PI * 0.5;
    rearEave.position.set(0, CEIL_Y + 0.12, Z_BACK - 0.05);
    const rearRidge = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.10, 0.14), bronzeMat);
    rearRidge.position.set(0, CEIL_Y + 0.78, Z_BACK + 0.02);
    group.add(rearEave, rearRidge);
  }

  // 6 Monumental Interior Ming Cinnabar Pillars (三进六柱殿内金柱)
  for (const pz of [-96.75, -99.85, -103.10]) {
    for (const sd of [-1, 1]) {
      const px = sd * 2.75;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.42, 16), basaltMat);
      base.position.set(px, floorTopY + 0.21, pz);
      const shaftH = CEIL_Y - (floorTopY + 0.40) - 0.20;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, shaftH, 16), redPillarMat || redWallMat);
      shaft.position.set(px, floorTopY + 0.40 + shaftH * 0.5, pz);
      const colRing = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.09, 16), bronzeMat);
      colRing.position.set(px, CEIL_Y - 0.46, pz);
      group.add(base, shaft, colRing);
    }
  }

  // 4 Detailed Hexagonal Ming Silk Palace Lanterns + Silky Zero-Seam Candlelight Halos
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
        float softEdge = 1.0 - smoothstep(0.22, 1.0, r);
        float a = exp(-r * r * 4.2) * softEdge * 0.32 * flick;
        gl_FragColor = vec4(1.0, 0.68, 0.26, a);
      }
    `
  });

  // Front bay lanterns tucked subtly behind doorway piers (x = ±1.88, z = -97.6) so never half-clipped at door;
  // Rear bay lanterns gracefully framing the sunlit rear portico vista (x = ±1.68, z = -101.4)!
  const lanternCoords = [
    { x: -1.88, z: -97.60, y: 8.55 },
    { x:  1.88, z: -97.60, y: 8.55 },
    { x: -1.68, z: -101.45, y: 8.38 },
    { x:  1.68, z: -101.45, y: 8.38 }
  ];
  for (const lc of lanternCoords) {
    const rodLen = Math.max(0.4, CEIL_Y - lc.y - 0.45);
    const lan = buildMingPalaceSilkLantern({ darkBronzeMat, bronzeMat, amberLanternMat, redWallMat, rodLen });
    lan.position.set(lc.x, lc.y, lc.z);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), lanternGlowMat);
    halo.position.set(lc.x, lc.y + 0.03, lc.z + 0.02);
    halo.renderOrder = 2;
    group.add(lan, halo);
  }

  /* --------------------------------------------------------------------------
     4. HONED DARK IMPERIAL FLOOR (金砖青石平地过堂, y = 5.32m, ZERO blue sky glare!)
     -------------------------------------------------------------------------- */
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(VEST_HALF_W * 2 + 0.6, 2.40, VEST_DEPTH + 0.6), interiorFloorMat);
  hallFloor.position.set(0, floorTopY - 1.20, VEST_MID_Z);
  hallFloor.receiveShadow = true;
  group.add(hallFloor);

  // Subtle inlaid antique-bronze imperial runner lines guiding gaze smoothly down the hall axis
  for (const sd of [-1, 1]) {
    const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, VEST_DEPTH - 0.25), bronzeMat);
    runnerTrim.position.set(sd * 1.48, floorTopY + 0.008, VEST_MID_Z);
    group.add(runnerTrim);
  }

  // Warm sanctuary candlelight pool illuminating the dark imperial floor tiles
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: 0xd89142,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.2), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, floorTopY + 0.016, VEST_MID_Z);
  group.add(floorGlow);

  return {
    group,
    update(t, visible) {
      group.visible = visible;
      lanternGlowMat.uniforms.uTime.value = t;
    }
  };
}
