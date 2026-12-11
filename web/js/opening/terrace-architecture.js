import * as THREE from 'three';
import {
  TERRACE1_Y, TERRACE2_Y, STAIR_Z0, STAIR_Z1, redWallCenterX, WINDOWS
} from './scene-data.js?v=6';

export function buildTerrace12Architecture({ scene, fogAct1, materials }) {
  const {
    redWallMat, slateWallMat, stoneMat, copingMat,
    glazedTileMat, emeraldTileMat, eaveSoffitMat, glazedEaveMats, emeraldEaveMats,
    bronzeMat, timberMat, redPillarMat, lampGlowMat,
    cloudSeaRealTex, taijiArrayTex,
    makeMingCurvedEaveGeo, addCurvedArchRoof
  } = materials;
  const taizipoTileMat = emeraldTileMat || glazedTileMat;
  const taizipoEaveMats = emeraldEaveMats || glazedEaveMats;

// --- A. TERRACE 1: SEAMLESS MITERED NINE-BEND RED WALL + 3 REAL PUNCHED MOON WINDOWS + CURVED GLAZED EAVE! ---
const WALL_H = 4.65;
const WALL_HALF_T = 0.31;
const MOON_WIN_ZS = [-10.2, -23.5, -35.0];
const MOON_HALF_W = 1.05;
const MOON_RADIUS = 0.68;
const MOON_CENTER_Y = 2.38;

function redWallMiterNormal(z) {
  const dx = redWallCenterX(z - 0.08) - redWallCenterX(z + 0.08);
  const dz = -0.16;
  const inv = 1.0 / Math.hypot(dx, dz);
  // Outward (+X) normal perpendicular to tangent (dx, dz)
  return [-dz * inv, dx * inv];
}

// Builds a watertight, vertex-shared curved wall ribbon between zStart (> zEnd) and zEnd with ZERO Z-fighting!
function buildMiteredRedWallRibbon(zStart, zEnd, steps = 10) {
  const yBot = -0.12, yTop = WALL_H - 0.10;
  const inPts = [], outPts = [];
  for (let i = 0; i <= steps; i++) {
    const z = zStart + (zEnd - zStart) * (i / steps);
    const cx = redWallCenterX(z);
    const [nx, nz] = redWallMiterNormal(z);
    inPts.push([cx - nx * WALL_HALF_T, z - nz * WALL_HALF_T]);
    outPts.push([cx + nx * WALL_HALF_T, z + nz * WALL_HALF_T]);
  }
  const pos = [];
  const idx = [];
  const pushQuad = (a, b, c, d) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < steps; i++) {
    const [ix0, iz0] = inPts[i], [ix1, iz1] = inPts[i + 1];
    const [ox0, oz0] = outPts[i], [ox1, oz1] = outPts[i + 1];
    // Inner face (-X toward courtyard)
    pushQuad([ix0, yBot, iz0], [ix0, yTop, iz0], [ix1, yTop, iz1], [ix1, yBot, iz1]);
    // Outer face (+X toward hillside)
    pushQuad([ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTop, oz1], [ox0, yTop, oz0]);
    // Top wall crown (+Y)
    pushQuad([ix0, yTop, iz0], [ox0, yTop, oz0], [ox1, yTop, oz1], [ix1, yTop, iz1]);
  }
  // End caps at zStart (+Z) & zEnd (-Z)
  pushQuad([inPts[0][0], yBot, inPts[0][1]], [outPts[0][0], yBot, outPts[0][1]], [outPts[0][0], yTop, outPts[0][1]], [inPts[0][0], yTop, inPts[0][1]]);
  const last = steps;
  pushQuad([inPts[last][0], yBot, inPts[last][1]], [inPts[last][0], yTop, inPts[last][1]], [outPts[last][0], yTop, outPts[last][1]], [outPts[last][0], yBot, outPts[last][1]]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, redWallMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Partition Nine-Bend Red Wall (+4.0 .. -51.0) into seamless non-overlapping curved spans + 3 real punched moon-window bays!
const solidWallSpans = [
  [4.0, MOON_WIN_ZS[0] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[0] - MOON_HALF_W, MOON_WIN_ZS[1] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[1] - MOON_HALF_W, MOON_WIN_ZS[2] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[2] - MOON_HALF_W, -51.0, 12]
];
for (const [zs, ze, st] of solidWallSpans) {
  buildMiteredRedWallRibbon(zs, ze, st);
}

// 3 REAL Punched-Through Circular Ming Moon-Lattice Windows (红墙真穿洞月洞漏窗 — real sky & 72 peaks visible through hole!)
for (const az of MOON_WIN_ZS) {
  const zA = az + MOON_HALF_W;
  const zB = az - MOON_HALF_W;
  const xA = redWallCenterX(zA);
  const xB = redWallCenterX(zB);
  const vx = xA - xB;
  const vz = zA - zB;
  const panelW = Math.hypot(vx, vz) + 0.02;
  const rotY = Math.atan2(-vz, vx); // local +X along chord B->A, local +Z straight into courtyard (-X)!

  const winGrp = new THREE.Group();
  winGrp.position.set((xA + xB) * 0.5, 0, (zA + zB) * 0.5);
  winGrp.rotation.y = rotY;

  const panelShape = new THREE.Shape();
  panelShape.moveTo(-panelW * 0.5, -0.12);
  panelShape.lineTo(panelW * 0.5, -0.12);
  panelShape.lineTo(panelW * 0.5, WALL_H - 0.10);
  panelShape.lineTo(-panelW * 0.5, WALL_H - 0.10);
  panelShape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, MOON_CENTER_Y, MOON_RADIUS, 0, Math.PI * 2, true);
  panelShape.holes.push(hole);

  const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
    depth: WALL_HALF_T * 2,
    bevelEnabled: false,
    curveSegments: 32
  });
  panelGeo.translate(0, 0, -WALL_HALF_T);
  const panelMesh = new THREE.Mesh(panelGeo, redWallMat);
  panelMesh.castShadow = true;
  panelMesh.receiveShadow = true;
  winGrp.add(panelMesh);

  // Carved bronze circular reveal liner + twin molding rings + delicate Ming moon-window lattice (ZERO blue-sky sticker!)
  const revealLiner = new THREE.Mesh(
    new THREE.CylinderGeometry(MOON_RADIUS - 0.008, MOON_RADIUS - 0.008, WALL_HALF_T * 2 + 0.012, 32, 1, true),
    bronzeMat
  );
  revealLiner.rotation.x = Math.PI / 2;
  revealLiner.position.set(0, MOON_CENTER_Y, 0);
  revealLiner.material = bronzeMat.clone();
  revealLiner.material.side = THREE.BackSide;

  const ringFront = new THREE.Mesh(new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.048, 10, 32), bronzeMat);
  ringFront.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.01);
  const ringBack = new THREE.Mesh(new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.042, 10, 32), bronzeMat);
  ringBack.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.01);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.024, 8, 24), bronzeMat);
  innerRing.position.set(0, MOON_CENTER_Y, 0.0);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.96, 0.028, 0.036), bronzeMat);
  barH.position.set(0, MOON_CENTER_Y, 0.0);
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.028, MOON_RADIUS * 1.96, 0.036), bronzeMat);
  barV.position.set(0, MOON_CENTER_Y, 0.0);
  const diag1 = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026), bronzeMat);
  diag1.position.set(0, MOON_CENTER_Y, 0.0);
  diag1.rotation.z = Math.PI / 4;
  const diag2 = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026), bronzeMat);
  diag2.position.set(0, MOON_CENTER_Y, 0.0);
  diag2.rotation.z = -Math.PI / 4;

  winGrp.add(revealLiner, ringFront, ringBack, innerRing, barH, barV, diag1, diag2);
  scene.add(winGrp);
}

// Single Continuous Seamless Curved Emerald-Green Glazed Tile Roof Ribbon capping the entire 55m Nine-Bend Red Wall!
(function buildCurvedNineBendRoof() {
  const segsZ = 48;
  const profPts = [
    // [crossOffset (negative = courtyard -X overhang, positive = hillside +X), yOffset above WALL_H - 0.10, vFrac]
    [-0.68, 0.055, 1.00],
    [-0.50, 0.065, 0.74],
    [-0.32, 0.165, 0.48],
    [-0.14, 0.325, 0.22],
    [ 0.00, 0.455, 0.00],
    [ 0.14, 0.325, 0.22],
    [ 0.32, 0.165, 0.48],
    [ 0.50, 0.065, 0.74],
    [ 0.68, 0.055, 1.00]
  ];
  const P = profPts.length;
  const pos = [], uvs = [], idx = [];
  const ridgePos = [], ridgeIdx = [];
  const timberPos = [], timberIdx = [];
  let accArc = 0, prevX = redWallCenterX(4.2), prevZ = 4.2;

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ;
    const z = 4.2 - t * 55.4;
    const cx = redWallCenterX(z);
    if (i > 0) accArc += Math.hypot(cx - prevX, z - prevZ);
    prevX = cx; prevZ = z;
    const [nx, nz] = redWallMiterNormal(z);
    const uCoord = accArc * 0.72;

    for (let j = 0; j < P; j++) {
      const [off, dy, vf] = profPts[j];
      pos.push(cx + nx * off, (WALL_H - 0.10) + dy, z + nz * off);
      uvs.push(uCoord, vf * 0.58);
    }
    // Continuous bronze main ridge crown & timber fascia beam points
    const ry = WALL_H + 0.385;
    ridgePos.push(
      cx - nx * 0.065, ry, z - nz * 0.065,
      cx + nx * 0.065, ry, z + nz * 0.065,
      cx + nx * 0.055, ry + 0.085, z + nz * 0.055,
      cx - nx * 0.055, ry + 0.085, z - nz * 0.055
    );
    const ty = WALL_H - 0.12;
    timberPos.push(
      cx - nx * 0.44, ty - 0.12, z - nz * 0.44,
      cx + nx * 0.44, ty - 0.12, z + nz * 0.44,
      cx + nx * 0.48, ty + 0.06, z + nz * 0.48,
      cx - nx * 0.48, ty + 0.06, z - nz * 0.48
    );
  }
  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = (i + 1) * P + j;
      const c = (i + 1) * P + (j + 1);
      const d = i * P + (j + 1);
      // Winding verified for +Y outward normal on both slopes
      idx.push(a, d, c, a, c, b);
    }
    const r0 = i * 4, r1 = (i + 1) * 4;
    // Left, top, right faces of continuous bronze ridge & timber beam
    ridgeIdx.push(
      r0 + 0, r0 + 3, r1 + 3, r0 + 0, r1 + 3, r1 + 0,
      r0 + 3, r0 + 2, r1 + 2, r0 + 3, r1 + 2, r1 + 3,
      r0 + 2, r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2
    );
    timberIdx.push(
      r0 + 0, r0 + 3, r1 + 3, r0 + 0, r1 + 3, r1 + 0,
      r0 + 0, r1 + 0, r1 + 1, r0 + 0, r1 + 1, r0 + 1,
      r0 + 2, r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2
    );
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.setIndex(idx);
  roofGeo.computeVertexNormals();
  // Top glazed barrel-tile surface (FrontSide +Y normal — Taizipo authentic emerald-green glaze)
  const roofMesh = new THREE.Mesh(roofGeo, taizipoTileMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  scene.add(roofMesh);

  // Matching dark cedar timber eaves soffit underside (offset -0.075m, reversed winding for -Y normal!)
  const sofPos = new Float32Array(pos.length);
  for (let k = 0; k < pos.length; k += 3) {
    sofPos[k] = pos[k];
    sofPos[k + 1] = pos[k + 1] - 0.075;
    sofPos[k + 2] = pos[k + 2];
  }
  const sofIdx = [];
  for (let k = 0; k < idx.length; k += 3) {
    sofIdx.push(idx[k], idx[k + 2], idx[k + 1]);
  }
  const sofGeo = new THREE.BufferGeometry();
  sofGeo.setAttribute('position', new THREE.Float32BufferAttribute(sofPos, 3));
  sofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  sofGeo.setIndex(sofIdx);
  sofGeo.computeVertexNormals();
  const sofMesh = new THREE.Mesh(sofGeo, eaveSoffitMat);
  sofMesh.receiveShadow = true;
  scene.add(sofMesh);

  const ridgeGeo = new THREE.BufferGeometry();
  ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgePos, 3));
  ridgeGeo.setIndex(ridgeIdx);
  ridgeGeo.computeVertexNormals();
  const ridgeMesh = new THREE.Mesh(ridgeGeo, bronzeMat);
  ridgeMesh.castShadow = true;
  scene.add(ridgeMesh);

  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(timberPos, 3));
  tGeo.setIndex(timberIdx);
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, timberMat);
  tMesh.castShadow = true;
  tMesh.receiveShadow = true;
  scene.add(tMesh);
})();

// Left wet granite walkway + OPEN-AIR MING IMPERIAL COLONNADE (明代通透朱红游廊 + 曲面孔雀蓝琉璃挑檐 + 雕石望柱!)
const walkL1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 57.0), stoneMat);
walkL1.position.set(-5.15, -0.02, -21.8);
walkL1.receiveShadow = true;
scene.add(walkL1);
const curbL1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 57.0), stoneMat);
curbL1.position.set(-4.12, 0.09, -21.8);
curbL1.receiveShadow = true;
scene.add(curbL1);
const parapetL1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 55.0), stoneMat);
parapetL1.position.set(-6.05, 0.45, -21.8);
parapetL1.castShadow = true;
parapetL1.receiveShadow = true;
scene.add(parapetL1);
const railCapL1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 55.0), copingMat);
railCapL1.position.set(-6.05, 0.78, -21.8);
railCapL1.castShadow = true;
railCapL1.receiveShadow = true;
scene.add(railCapL1);

// Slender Ming Cinnabar Lacquer Colonnade Columns + Carved Timber Queti Brackets every 6.8m -> InstancedMesh batched (46 draw calls -> 6!)
const colZList = [];
const midPostZList = [];
for (let z = 1.0; z >= -47.0; z -= 6.8) {
  colZList.push(z);
  if (z - 3.4 >= -48.0) midPostZList.push(z - 3.4);
}
const instPlinth = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.17, 0.26, 14), copingMat, colZList.length);
const instPillar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.125, 0.138, 3.16, 16), redPillarMat, colZList.length);
const instCollar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.155, 0.155, 0.08, 14), bronzeMat, colZList.length);
const instBracketCap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.76, 0.13, 0.26), timberMat, colZList.length);
instPlinth.castShadow = true; instPlinth.receiveShadow = true;
instPillar.castShadow = true; instPillar.receiveShadow = true;
instBracketCap.castShadow = true;
const _colDummy = new THREE.Object3D();
colZList.forEach((z, idx) => {
  _colDummy.rotation.set(0, 0, 0);
  _colDummy.scale.set(1, 1, 1);
  // Zero overhang over railCapL1 (x=-6.05, w=0.34); cleanly stacked vertical column top (4.22 -> collar -> bracket 4.22..4.35 -> beam 4.35..4.52)
  _colDummy.position.set(-6.05, 0.95, z); _colDummy.updateMatrix(); instPlinth.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-6.05, 2.64, z); _colDummy.updateMatrix(); instPillar.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-6.05, 4.20, z); _colDummy.updateMatrix(); instCollar.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-5.89, 4.285, z); _colDummy.updateMatrix(); instBracketCap.setMatrixAt(idx, _colDummy.matrix);
});
instPlinth.instanceMatrix.needsUpdate = true;
instPillar.instanceMatrix.needsUpdate = true;
instCollar.instanceMatrix.needsUpdate = true;
instBracketCap.instanceMatrix.needsUpdate = true;
scene.add(instPlinth, instPillar, instCollar, instBracketCap);

const instMidPost = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.94, 0.36), stoneMat, midPostZList.length);
const instLotusBud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 10), bronzeMat, midPostZList.length);
instMidPost.castShadow = true;
midPostZList.forEach((mz, idx) => {
  _colDummy.rotation.set(0, 0, 0);
  _colDummy.scale.set(1, 1, 1);
  _colDummy.position.set(-6.05, 0.60, mz); _colDummy.updateMatrix(); instMidPost.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.scale.set(1, 1.35, 1);
  _colDummy.position.set(-6.05, 1.15, mz); _colDummy.updateMatrix(); instLotusBud.setMatrixAt(idx, _colDummy.matrix);
});
instMidPost.instanceMatrix.needsUpdate = true;
instLotusBud.instanceMatrix.needsUpdate = true;
scene.add(instMidPost, instLotusBud);
const colBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 51.0), timberMat);
colBeam.position.set(-6.05, 4.435, -23.0);
colBeam.castShadow = true;
scene.add(colBeam);
const colGoldRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 51.0), bronzeMat);
colGoldRail.position.set(-5.84, 4.02, -23.0);
scene.add(colGoldRail);
// True Concave Curved Emerald-Green Ming Glazed Colonnade Eaves (Taizipo Fuzhen Guan palette; soffit >= 4.50, cleanly crowning colBeam 4.35..4.52!)
const colEaveIn = new THREE.Mesh(makeMingCurvedEaveGeo(51.8, 1.55, 0.58, 0.065, 0.085, 1), taizipoEaveMats);
colEaveIn.position.set(-6.22, 4.54, -23.0);
colEaveIn.castShadow = true;
colEaveIn.receiveShadow = true;
scene.add(colEaveIn);
const colEaveOut = new THREE.Mesh(makeMingCurvedEaveGeo(51.8, 0.92, 0.58, 0.055, 0.085, -1), taizipoEaveMats);
colEaveOut.position.set(-6.22, 4.54, -23.0);
colEaveOut.castShadow = true;
scene.add(colEaveOut);
const colRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 51.9), bronzeMat);
colRidgeGold.position.set(-6.22, 5.16, -23.0);
scene.add(colRidgeGold);

// --- B. ETHEREAL WUDANG ASCENSION: 「太极浮石云桥 · 凌波登仙桥」 (z = -50.2 -> -66.2, y = 0 -> +3.6m!) ---
// Replaces blocky gray stairs & concrete weir boxes with levitating carved bluestone-and-gold cloud stepping slabs,
// a rotating ethereal golden Taiji-Bagua cloud array suspended in the mist gorge, & a filigree golden archway halo!
const CLOUD_STEP_COUNT = 14;
const stepRun = (STAIR_Z0 - STAIR_Z1) / CLOUD_STEP_COUNT;
const stepRise = (TERRACE2_Y - TERRACE1_Y) / CLOUD_STEP_COUNT;
const floatingSteps = [];

for (let i = 0; i < CLOUD_STEP_COUNT; i++) {
  const u = (i + 0.5) / CLOUD_STEP_COUNT;
  const yBase = TERRACE1_Y + (i + 1) * stepRise;
  const zMid = STAIR_Z0 - (i + 0.5) * stepRun;
  // Subtle graceful Taiji S-curve alignment & rhythmic organic width tapering (feels ethereal, NOT a rigid box staircase!)
  const sWaveX = Math.sin(u * Math.PI * 2.0) * 0.42;
  const slabW = 4.35 - Math.sin(u * Math.PI) * 0.85;
  const slabD = stepRun * 0.72;

  const stepGrp = new THREE.Group();
  stepGrp.position.set(sWaveX, yBase, zMid);

  // Slender cantilevered dark-weathered Wudang granite slab (ONLY 0.13m thin -> truly levitating!)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.13, slabD), stoneMat);
  slab.position.y = -0.065;
  stepGrp.add(slab);

  // Subtle tapered dark underside bevel plinth for museum-sculpture floating lightness
  const under = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.82, 0.06, slabD * 0.72), copingMat);
  under.position.y = -0.155;
  stepGrp.add(under);

  // Delicate antique-gold bronze leading edge & side inlay line
  const frontGold = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.04, 0.026, 0.036), bronzeMat);
  frontGold.position.set(0, -0.01, slabD * 0.5 + 0.01);
  stepGrp.add(frontGold);

  // Ethereal soft cloud-aura mist shadow suspended right below each levitating stone!
  scene.add(stepGrp);
  floatingSteps.push({ grp: stepGrp, baseY: yBase, phase: i * 0.45 });
}

// Sculptural Ming Ceremonial Bridge Pillars rising straight out of the mirror water (zero awkward floating column stubs!)
const bridgeRailCollarGeo = new THREE.TorusGeometry(0.152, 0.022, 8, 16);
const bridgeCapSeatGeo = new THREE.CylinderGeometry(0.145, 0.155, 0.05, 14);
for (const sd of [-1, 1]) {
  for (let p = 0; p < 3; p++) {
    const frac = p / 2;
    const pz = STAIR_Z0 - 1.5 - frac * 13.0;
    const pyTop = TERRACE1_Y + frac * TERRACE2_Y + 3.45 - frac * 0.15;
    const colH = pyTop - 0.12;
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 12), stoneMat);
    colBase.position.set(sd * 3.85, 0.12, pz);
    scene.add(colBase);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.148, colH, 12), redPillarMat);
    colShaft.position.set(sd * 3.85, 0.22 + colH * 0.5, pz);
    scene.add(colShaft);
    const capSeat = new THREE.Mesh(bridgeCapSeatGeo, bronzeMat);
    capSeat.position.set(sd * 3.85, pyTop + 0.10, pz);
    scene.add(capSeat);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), bronzeMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.set(sd * 3.85, pyTop + 0.10, pz);
    scene.add(capRing);
    const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bronzeMat);
    lotus.scale.set(1, 1.4, 1);
    lotus.position.set(sd * 3.85, pyTop + 0.21, pz);
    scene.add(lotus);
    const railCollar = new THREE.Mesh(bridgeRailCollarGeo, bronzeMat);
    railCollar.rotation.x = Math.PI / 2;
    railCollar.position.set(sd * 3.85, 1.45 + frac * TERRACE2_Y, pz);
    scene.add(railCollar);
  }
  // Slender inclined antique-gold ceremonial cloud-rail docked cleanly between bridge pillar centers!
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sd * 3.85, 1.45, STAIR_Z0 - 1.5),
    new THREE.Vector3(sd * 3.85, 1.45 + TERRACE2_Y * 0.5, (STAIR_Z0 + STAIR_Z1) * 0.5),
    new THREE.Vector3(sd * 3.85, 1.45 + TERRACE2_Y, STAIR_Z0 - 14.5)
  ]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 18, 0.032, 6, false), bronzeMat));
}

// Soft sculpted cloud-bank apron veiling the underside of the elevated Zixiao sanctuary (so it floats on clouds!)
const underCloudMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main() {
      vec2 p = vUv * vec2(4.2, 2.0) + vec2(uTime * 0.06, 0.0);
      float f = n(p) * 0.62 + n(p * 2.2 + 3.0) * 0.38;
      vec2 c = (vUv - 0.5) * 2.0;
      float mask = (1.0 - smoothstep(0.15, 0.98, dot(c, c))) * smoothstep(0.24, 0.78, f);
      gl_FragColor = vec4(vec3(0.87, 0.91, 0.94), mask * 0.86);
    }
  `
});
const underClouds = [
  [0, TERRACE2_Y - 0.45, STAIR_Z1 + 0.8, 17.5, 4.2],
  [-4.6, TERRACE2_Y - 0.6, STAIR_Z1 - 1.2, 11.5, 3.8],
  [4.6,  TERRACE2_Y - 0.6, STAIR_Z1 - 1.2, 11.5, 3.8]
];
for (const [ux, uy, uz, uw, uh] of underClouds) {
  const um = new THREE.Mesh(new THREE.PlaneGeometry(uw, uh), underCloudMat);
  um.position.set(ux, uy, uz);
  scene.add(um);
}

// Flat golden Taiji floor/wall stickers removed per art-direction polish:
// Taiji imagery lives organically inside the volumetric mist portal (archPortalMat) instead!
const taijiArrayMat = null;
const taijiBridgeArray = null;
const archHaloMesh = null;


// Whisper-delicate Zen Water-Mist Curtain (薄雾水帘) veiling the elevation jump!
const cascadeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uFogColor: { value: fogAct1.clone() }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      float f1 = vnoise(vec2(vUv.x * 32.0, vUv.y * 4.0 + uTime * 1.4));
      float f2 = vnoise(vec2(vUv.x * 64.0 + 7.0, vUv.y * 7.0 + uTime * 2.2));
      float threads = smoothstep(0.52, 0.90, f1 * 0.55 + f2 * 0.45);
      float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
      float vertFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
      vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.98, 0.97, 0.94), threads * 0.7);
      float alpha = (0.06 + threads * 0.16) * edgeFade * vertFade;
      gl_FragColor = vec4(col, alpha);
    }
  `
});
// Soft thin floating cloud-veil curtains flanking the levitating cloud steps (zero solid weir cubes!)
for (const sd of [-1, 1]) {
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4.6, TERRACE2_Y + 0.6), cascadeMat);
  spill.position.set(sd * 5.2, TERRACE2_Y * 0.5, STAIR_Z1 + 1.8);
  scene.add(spill);
}

// --- C. TERRACE 2: ZIXIAO ELEVATED IMPERIAL TERRACE (y = +3.6m, z = -66.2 .. -108) ---
// Monumental sculpted Cinnabar & Slate Archway crowning the top of the 16 bluestone steps!
const archShape = new THREE.Shape();
archShape.moveTo(-6.6, 0);
archShape.lineTo(6.6, 0);
archShape.lineTo(6.6, 6.2);
archShape.lineTo(-6.6, 6.2);
archShape.closePath();
const archHole = new THREE.Path();
archHole.moveTo(-2.85, 0);
archHole.lineTo(-2.85, 3.1);
archHole.absarc(0, 3.1, 2.85, Math.PI, 0, true);
archHole.lineTo(2.85, 0);
archHole.closePath();
archShape.holes.push(archHole);
const zixiaoArch = new THREE.Mesh(
  new THREE.ExtrudeGeometry(archShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 }),
  redWallMat
);
zixiaoArch.position.set(0, TERRACE2_Y, STAIR_Z1 - 0.72);
scene.add(zixiaoArch);

// Arched Cloud-Light Portal Curtain (紫霄拱门光幕: radial mist parting + interactive Zhang Sanfeng Taiji swirl!)
const archPortalMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uOpen: { value: 0 },
    uCursorUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
    uVortexVel: { value: 0.0 },
    uTaijiPhase: { value: 0.0 },
    uTaijiTex: { value: taijiArrayTex }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uOpen;
    uniform vec3 uCursorUv;
    uniform float uVortexVel;
    uniform float uTaijiPhase;
    uniform sampler2D uTaijiTex;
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
      for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(1.7, 3.1); a *= 0.5; }
      return v;
    }
    void main() {
      // Exact local arch coordinates matching archHole (width 5.7m, height 5.95m, arc center y=3.1, r=2.85)
      float lx = (vUv.x - 0.5) * 6.0;
      float ly = vUv.y * 6.1;
      float ad = ly < 3.1 ? abs(lx) - 2.86 : length(vec2(lx, ly - 3.1)) - 2.86;
      if (ad > 0.0) discard;

      // Interactive Bagua-cursor Taiji cloud-parting vortex (以柔克刚 · 太极拨云手!)
      vec2 dc = (vUv - uCursorUv.xy) * vec2(1.0, 1.02);
      float cDist2 = dot(dc, dc);
      float cMask = exp(-cDist2 * 13.5) * uCursorUv.z;
      float swirlAng = cMask * (1.25 + 1.65 * uVortexVel);
      mat2 cRot = mat2(cos(swirlAng), -sin(swirlAng), sin(swirlAng), cos(swirlAng));
      vec2 warpedUv = uCursorUv.xy + cRot * dc;

      vec2 cc = vec2((warpedUv.x - 0.5) * 6.0, warpedUv.y * 6.1 - 2.75);
      float r = length(cc / vec2(2.7, 3.0));
      float f = fbm(vec2(cc.x, cc.y + 2.75) * 0.52 + vec2(uTime * 0.07, -uTime * 0.05));
      float ang = r * 2.1 - uTime * 0.16 + cMask * (0.8 + uVortexVel);
      vec2 rc = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * cc;
      float sw = fbm(rc * 0.48 + f * 1.3 + vec2(0.0, -uTime * 0.06));

      // Half-veiled burnished-gold & Xuan-indigo Taiji-Bagua emblem woven into the swirling mist!
      float tSpin = uTaijiPhase;
      vec2 tc = (vUv - vec2(0.5, 0.48)) * vec2(1.32, 1.36) + (vec2(f, sw) - 0.5) * 0.06;
      vec2 tuv = mat2(cos(tSpin), -sin(tSpin), sin(tSpin), cos(tSpin)) * tc + 0.5;
      float tIn = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
      float taijiA = texture2D(uTaijiTex, clamp(tuv, 0.0, 1.0)).a * tIn
                   * (0.42 + 0.46 * clamp(uVortexVel, 0.0, 1.2) + 0.26 * cMask)
                   * (1.0 - smoothstep(0.45, 0.92, uOpen));

      // Yin-Yang Song-celadon mist silk (slate-indigo Yin troughs <-> Xuan-cream Yang billows) + antique bronze-gold Taiji flow
      vec3 mistCol = mix(vec3(0.32, 0.44, 0.56), vec3(0.86, 0.89, 0.91), smoothstep(0.22, 0.80, sw));
      mistCol += vec3(0.92, 0.78, 0.48) * exp(-r * r * 4.5) * (0.08 + 0.10 * f);
      mistCol += vec3(0.94, 0.82, 0.56) * exp(ad * 5.0) * 0.16;
      mistCol = mix(mistCol, vec3(0.76, 0.56, 0.22), clamp(taijiA * 0.95, 0.0, 0.90));

      // Silky Taiji cursor swirl gently parts a soft wide cloud eddy (no harsh small bright oval!)
      float cursorPart = exp(-cDist2 * 10.5) * uCursorUv.z * (0.46 + 0.34 * clamp(uVortexVel, 0.0, 1.2));
      float cursorGlow = exp(-abs(sqrt(cDist2) - 0.24) * 14.0) * uCursorUv.z * (0.18 + 0.34 * clamp(uVortexVel, 0.0, 1.2));

      // Radial parting opening as viewer climbs the Taiji Cloud Bridge into Zixiao Terrace 2
      float openRad = uOpen * 1.65;
      float rr = r + (f - 0.5) * 0.34;
      float baseAlpha = smoothstep(openRad - 0.07, openRad + 0.04, rr) * (0.50 + 0.24 * sw);
      if (uOpen < 0.001) baseAlpha = 0.50 + 0.24 * sw;
      baseAlpha *= (1.0 - clamp(cursorPart, 0.0, 0.76));
      float ring = exp(-abs(rr - openRad) * 18.0) * step(0.002, uOpen) * (1.0 - uOpen);
      mistCol += vec3(0.96, 0.74, 0.32) * (ring * 0.9 + cursorGlow * 0.55);
      float alpha = max(max(baseAlpha, ring * 0.82), max(taijiA * 0.86, cursorGlow * 0.42)) * smoothstep(0.0, 0.12, -ad);
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(mistCol, alpha);
    }
  `
});
const archPortalMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.1), archPortalMat);
archPortalMesh.position.set(0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36);
archPortalMesh.renderOrder = 4;
scene.add(archPortalMesh);


// Grand Sweeping Curved Ming Peacock-Blue Glazed Palace Roof crowning the Zixiao Archway!
zixiaoArch.castShadow = true;
zixiaoArch.receiveShadow = true;
// Terrace 2 exact interior span strictly bounded between zixiaoArch (-66.92..-66.20) & zixiaoExitArch (-101.92..-101.20)
const T2_Z_START = STAIR_Z1 - 0.68; // -66.88 (tucked behind front face of zixiaoArch, zero front bleed!)
const T2_Z_END = -101.24;           // tucked inside front face of zixiaoExitArch, zero north overhang!
const T2_LEN = T2_Z_START - T2_Z_END; // 34.36m
const T2_Z_MID = (T2_Z_START + T2_Z_END) * 0.5; // -84.06

// Solid carved Sumeru bluestone bastion piers grounded cleanly in front of z = -66.88 (zero intrusion into Terrace 2 pool!)
const BASTION_Z = T2_Z_START + 0.52; // -66.36 -> bCap back face sits exactly at -66.88
for (const sd of [-1, 1]) {
  const bastion = new THREE.Mesh(new THREE.BoxGeometry(3.2, TERRACE2_Y + 0.12, 0.92), slateWallMat);
  bastion.position.set(sd * 5.05, TERRACE2_Y * 0.5 - 0.04, BASTION_Z);
  bastion.castShadow = true;
  bastion.receiveShadow = true;
  const bCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 1.04), copingMat);
  bCap.position.set(sd * 5.05, TERRACE2_Y + 0.02, BASTION_Z);
  const bGold = new THREE.Mesh(new THREE.BoxGeometry(3.40, 0.04, 1.04), bronzeMat);
  bGold.position.set(sd * 5.05, TERRACE2_Y - 0.10, BASTION_Z);
  scene.add(bastion, bCap, bGold);
}
addCurvedArchRoof(scene, {
  width: 14.3,
  halfSpanZ: 1.12,
  rise: 0.78,
  yBase: TERRACE2_Y + 6.26,
  zCenter: STAIR_Z1 - 0.36,
  castShadow: true
});

// Warm amber glowing palace lantern core material for Zixiao cloister bays
const zixiaoLanternGlowMat = new THREE.MeshStandardMaterial({
  color: 0xffdea0,
  emissive: new THREE.Color(0xff9c34),
  emissiveIntensity: 1.5,
  roughness: 0.34,
  metalness: 0.04
});

// TERRACE 2: OPEN-AIR MING IMPERIAL CLOISTER COURTYARD (紫霄崇台露天井庭 — clamped strictly to T2_LEN between both arches!)
for (const sd of [-1, 1]) {
  // Lower carved Sumeru bluestone plinth dado (须弥座石基)
  const dado = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, T2_LEN), slateWallMat);
  dado.position.set(sd * 6.14, TERRACE2_Y + 0.48, T2_Z_MID);
  dado.receiveShadow = true;
  scene.add(dado);
  const dadoCap = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.10, T2_LEN), copingMat);
  dadoCap.position.set(sd * 6.14, TERRACE2_Y + 0.99, T2_Z_MID);
  scene.add(dadoCap);

  // Rich Ming Cinnabar Imperial Courtyard Wall above Sumeru dado
  const uw = new THREE.Mesh(new THREE.BoxGeometry(0.66, 4.52, T2_LEN), redWallMat);
  uw.position.set(sd * 6.16, TERRACE2_Y + 3.26, T2_Z_MID);
  uw.castShadow = true;
  uw.receiveShadow = true;
  scene.add(uw);

  // Carved timber eave tie-beam (额枋, y = 5.08..5.30 resting squarely atop columns) + gold frieze band flush to wall
  const friezeTimber = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, T2_LEN), timberMat);
  friezeTimber.position.set(sd * 5.64, TERRACE2_Y + 5.19, T2_Z_MID);
  friezeTimber.castShadow = true;
  scene.add(friezeTimber);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, T2_LEN - 0.04), bronzeMat);
  goldTrim.position.set(sd * 5.79, TERRACE2_Y + 4.92, T2_Z_MID);
  scene.add(goldTrim);

  // Sculpted lacquered cinnabar columns + tangent drum plinths (x = ±5.56) + non-overlapping brackets & anchored lanterns!
  for (const pz of [-71.2, -80.0, -88.8, -96.8]) {
    const cPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.20, 0.22, 14), copingMat);
    cPlinth.position.set(sd * 5.56, TERRACE2_Y + 0.27, pz);
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.148, 4.74, 16), redPillarMat);
    colMesh.position.set(sd * 5.56, TERRACE2_Y + 2.73, pz);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    const cCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.08, 14), bronzeMat);
    cCollar.position.set(sd * 5.56, TERRACE2_Y + 5.04, pz);
    // Orthogonally projecting timber dougong bracket (|x| ∈ [4.78, 5.45], clear of friezeTimber [5.45, 5.83] & eave soffit)
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.14, 0.24), timberMat);
    bracket.position.set(sd * 5.115, TERRACE2_Y + 5.26, pz);
    bracket.castShadow = true;
    scene.add(cPlinth, colMesh, cCollar, bracket);

    // Warm octagonal Ming palace lantern with rod (top 5.22) solidly anchored into bracket (5.19..5.33)!
    if (pz === -71.2 || pz === -88.8) {
      const lx = sd * 5.05;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), bronzeMat);
      rod.position.set(lx, TERRACE2_Y + 4.91, pz);
      const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 8), glazedTileMat);
      lRoof.position.set(lx, TERRACE2_Y + 4.58, pz);
      const lCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.30, 8), zixiaoLanternGlowMat);
      lCore.position.set(lx, TERRACE2_Y + 4.38, pz);
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.05, 8), bronzeMat);
      lBase.position.set(lx, TERRACE2_Y + 4.21, pz);
      scene.add(rod, lRoof, lCore, lBase);
    }
  }

  // Twin Inward-Cantilevered Curved Peacock-Blue Glazed Cloister Eaves strictly within both arches (+0.08m max!)
  const clEaveIn = new THREE.Mesh(
    makeMingCurvedEaveGeo(T2_LEN + 0.08, 1.88, 0.68, 0.075, 0.09, -sd),
    glazedEaveMats
  );
  clEaveIn.position.set(sd * 6.08, TERRACE2_Y + 5.28, T2_Z_MID);
  clEaveIn.castShadow = true;
  clEaveIn.receiveShadow = true;
  scene.add(clEaveIn);
  const clEaveOut = new THREE.Mesh(
    makeMingCurvedEaveGeo(T2_LEN + 0.08, 0.85, 0.68, 0.05, 0.09, sd),
    glazedEaveMats
  );
  clEaveOut.position.set(sd * 6.08, TERRACE2_Y + 5.28, T2_Z_MID);
  scene.add(clEaveOut);
  const clRidge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, T2_LEN + 0.08), bronzeMat);
  clRidge.position.set(sd * 6.08, TERRACE2_Y + 6.00, T2_Z_MID);
  scene.add(clRidge);

  const walkway2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, T2_LEN), stoneMat);
  walkway2.position.set(sd * 5.05, TERRACE2_Y + 0.02, T2_Z_MID);
  walkway2.receiveShadow = true;
  scene.add(walkway2);
}
// Open north end of Terrace 2 (z = -101.2) hands off cleanly to buildActs3And4's sculpted 「紫霄出云门」 archway!

// Delicate real photographic sunlit cloud veil drifting across the Zixiao bronze skylight (letting real Pure Skies shine through!)
const skylightCloudMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uMap: { value: cloudSeaRealTex }, uTime: { value: 0 }, uMorningMix: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uMorningMix;
    varying vec2 vUv;
    void main() {
      vec2 uv1 = vUv * vec2(1.4, 2.8) + vec2(uTime * 0.012, uTime * 0.009);
      vec2 uv2 = vUv * vec2(2.4, 4.4) - vec2(uTime * 0.008, -uTime * 0.011);
      float c1 = texture2D(uMap, uv1).r;
      float c2 = texture2D(uMap, uv2).r;
      float cloud = smoothstep(0.68, 0.94, c1 * 0.65 + c2 * 0.35);
      vec3 cldCol = mix(vec3(0.95, 0.97, 0.99), vec3(1.00, 0.98, 0.93), uMorningMix);
      float edgeFade = sin(vUv.x * 3.14159) * sin(vUv.y * 3.14159);
      gl_FragColor = vec4(cldCol, cloud * edgeFade * 0.22);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const zixiaoCloudCanopy = new THREE.Mesh(new THREE.PlaneGeometry(13.2, T2_LEN), skylightCloudMat);
zixiaoCloudCanopy.rotation.x = Math.PI / 2;
zixiaoCloudCanopy.position.set(0, TERRACE2_Y + 6.35, T2_Z_MID);
scene.add(zixiaoCloudCanopy);

// Volumetric Diagonal Morning Sunbeams (丁达尔晨光斜射光束 — soft Fresnel-faded, zero hard edges!)
const sunbeamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform float uMorningMix;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      float face = pow(abs(dot(normalize(vN), V)), 0.85);
      float horiz = sin(vUv.x * 3.14159);
      horiz = horiz * horiz;
      float vert = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
      float rays = 0.65 + 0.35 * sin(vUv.x * 16.0 + uTime * 0.25);
      float alpha = horiz * vert * face * rays * mix(0.055, 0.095, uMorningMix);
      vec3 col = mix(vec3(0.98, 0.94, 0.84), vec3(1.00, 0.95, 0.82), uMorningMix);
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const beamConfigs = [
  // Subtle dawn shafts grazing across Terrace 1 stairs & Twelve-Beams
  { pos: [-1.2, 4.2, -39.5], rot: [0.0, 0.25, -0.32], size: [5.5, 9.0] },
  { pos: [0.6, 5.8, -56.0],  rot: [0.0, -0.18, -0.28], size: [6.0, 10.5] },
  // Slanted 巳时 morning shafts streaming through the Zixiao skylight coffers!
  { pos: [-1.8, TERRACE2_Y + 3.0, -84.0], rot: [0.0, 0.18, -0.28], size: [4.6, 7.6] },
  { pos: [1.6,  TERRACE2_Y + 3.0, -91.5], rot: [0.0, -0.16, -0.28], size: [5.0, 7.8] }
];
for (const bc of beamConfigs) {
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(bc.size[0], bc.size[1]), sunbeamMat);
  bm.position.set(bc.pos[0], bc.pos[1], bc.pos[2]);
  bm.rotation.set(bc.rot[0], bc.rot[1], bc.rot[2]);
  scene.add(bm);
}


  return {
    floatingSteps,
    underCloudMat,
    underClouds,
    taijiArrayMat,
    taijiBridgeArray,
    archHaloMesh,
    cascadeMat,
    archPortalMat,
    archPortalMesh,
    skylightCloudMat,
    zixiaoCloudCanopy,
    sunbeamMat,
    beamConfigs
  };
}
