/**
 * Act 1 Through-Wall Imperial Ming Palace Window Pavilions (明代绿琉璃飞檐窗楼 · 步步锦鎏金格扇 · 拨云洞天)
 * Strict >= 3cm depth separation across every architectural layer (ZERO coplanar Z-fighting / ZERO flashing!).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PORTAL_WALL_HALF_T = 0.31;

// Merge static architectural sub-meshes by material (100% identical geometry/transforms, ~95% fewer draw calls)
function addMergedByMaterial(parent, meshes, { noShadowMats = null, castShadow = true, receiveShadow = true } = {}) {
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
    if (merged) {
      const out = new THREE.Mesh(merged, mat);
      out.castShadow = castShadow && !(noShadowMats && noShadowMats.has(mat));
      out.receiveShadow = receiveShadow;
      parent.add(out);
    }
    if (geos.length > 1) {
      for (const g of geos) g.dispose();
    }
  }
  for (const g of seenSrcGeos) g.dispose();
}

export function createPortalMaterials({
  stoneDiff, stoneNor, stoneRough,
  woodDiff, woodNor, woodRough,
  emeraldTileMat, glazedTileMat, redPillarMat, eaveSoffitMat
}) {
  // Warm carved imperial white-jade / pale limestone sill (汉白玉雕花窗台)
  const jadeStoneMat = new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: stoneRough,
    color: 0xbcb5a6,
    roughness: 0.64,
    metalness: 0.04,
    envMapIntensity: 0.85
  });
  // Deep imperial cinnabar-walnut carved wood for jambs & lintel beam (深朱漆雕木窗框额枋)
  const lacquerFrameMat = redPillarMat
    ? redPillarMat.clone()
    : new THREE.MeshStandardMaterial({
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: woodRough,
      color: 0x5c1f19,
      roughness: 0.44,
      metalness: 0.06,
      envMapIntensity: 0.85
    });
  if (redPillarMat) {
    lacquerFrameMat.color.setHex(0x61201a);
    lacquerFrameMat.roughness = 0.46;
  }
  // Dark aged sandalwood interior reveal liner (沉木窗洞内壁)
  const revealWoodMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: woodRough,
    color: 0x2d1b14,
    roughness: 0.68,
    metalness: 0.04,
    envMapIntensity: 0.52
  });
  // Rich imperial crimson-mahogany lacquer for ornate lattice shutter leaves (朱漆大漆格扇)
  const shutterLacquerMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: woodRough,
    color: 0x6e241b,
    roughness: 0.42,
    metalness: 0.08,
    envMapIntensity: 0.90
  });
  // Warm antique-gold gilded carving material for fretwork, brackets & drip-end medallions (鎏金花格/雀替/瓦当)
  const giltWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd9b05c,
    roughness: 0.30,
    metalness: 0.82,
    envMapIntensity: 1.32
  });
  // Imperial emerald-green glazed tile roof canopy matching Nine-Bend Red Wall eaves (绿琉璃瓦窗檐)
  const tileCanopyMat = emeraldTileMat || glazedTileMat || new THREE.MeshStandardMaterial({
    color: 0x1e5c45,
    roughness: 0.24,
    metalness: 0.14,
    envMapIntensity: 1.25
  });
  const soffitMat = eaveSoffitMat || revealWoodMat;
  const chamberInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x12161d,
    roughness: 0.96,
    metalness: 0.02,
    envMapIntensity: 0.15
  });
  return {
    jadeStoneMat,
    lacquerFrameMat,
    revealWoodMat,
    shutterLacquerMat,
    giltWoodMat,
    tileCanopyMat,
    soffitMat,
    chamberInteriorMat
  };
}

export function createWindowSpotConeMaterial(isPortal) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: isPortal ? 0.20 : 0.25 },
      uIsPortal: { value: isPortal ? 1.0 : 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uIsPortal;
      varying vec2 vUv;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float y = 1.0 - vUv.y;
        if (uIsPortal > 0.5) {
          float sx = vUv.x - y * 0.34;
          float r1 = (sx - 0.26) / 0.12;
          float r2 = (sx - 0.56) / 0.16;
          float r3 = (sx - 0.80) / 0.11;
          float ray1 = exp(-(r1 * r1));
          float ray2 = exp(-(r2 * r2)) * 0.85;
          float ray3 = exp(-(r3 * r3)) * 0.52;
          float rays = (ray1 + ray2 + ray3) * smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(0.56, 1.0, y));
          float edgeMask = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
          float mote = smoothstep(0.78, 0.96, n2(vUv * vec2(26.0, 18.0) + vec2(uTime * 0.15, -uTime * 0.20)));
          float drift = 0.90 + 0.10 * sin(uTime * 0.85 + vUv.x * 4.0);
          float a = rays * edgeMask * uIntensity * drift * (0.82 + mote * 0.55);
          if (a < 0.003) discard;
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.62), a);
          return;
        }
        float halfW = mix(0.20, 0.50, y);
        float x = abs(vUv.x - 0.5);
        float cone = (1.0 - smoothstep(halfW * 0.35, halfW, x)) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.28, 1.0, y));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6);
        float a = cone * uIntensity * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.48), a);
      }
    `
  });
}

// Construct one ornate Ming gilded open-lattice bifold panel (x: 0 -> sideSign * leafW, optional zGeoOffset for clean folded stacking!)
function buildMingShutterLeaf(leafW, leafH, sideSign, woodMat, giltMat, { isInner = false, zGeoOffset = 0 } = {}) {
  const pivot = new THREE.Group();
  const sT = 0.030;
  const stileW = 0.044;
  const waistH = leafH * 0.24;
  const cx = sideSign * leafW * 0.5;
  const innerSpan = Math.max(0.10, leafW - stileW * 2);
  const parts = [];

  const addBox = (w, h, d, x, y, z, mat, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z + zGeoOffset);
    if (rz) m.rotation.z = rz;
    parts.push(m);
    return m;
  };

  // Outer crimson-lacquer stiles & rails
  addBox(stileW, leafH, sT, sideSign * (stileW * 0.5), 0, 0, woodMat);
  addBox(stileW, leafH, sT, sideSign * (leafW - stileW * 0.5), 0, 0, woodMat);
  addBox(innerSpan, stileW, sT, cx, leafH * 0.5 - stileW * 0.5, 0, woodMat);
  addBox(innerSpan, stileW, sT, cx, -leafH * 0.5 + stileW * 0.5, 0, woodMat);

  // Mid waist divider rail + carved gilt bead
  const waistY = -leafH * 0.5 + waistH;
  addBox(innerSpan, stileW * 0.9, sT, cx, waistY, 0, woodMat);
  addBox(innerSpan + 0.018, 0.011, sT + 0.008, cx, waistY + stileW * 0.44, 0, giltMat);

  // 4 Gilded corner brass clasps (鎏金包角)
  for (const sy of [-1, 1]) {
    const cy = sy * (leafH * 0.5 - 0.042);
    addBox(0.08, 0.014, sT + 0.008, sideSign * 0.042, cy + sy * 0.032, 0, giltMat);
    addBox(0.014, 0.08, sT + 0.008, sideSign * 0.010, cy, 0, giltMat);
    addBox(0.08, 0.014, sT + 0.008, sideSign * (leafW - 0.042), cy + sy * 0.032, 0, giltMat);
    addBox(0.014, 0.08, sT + 0.008, sideSign * (leafW - 0.010), cy, 0, giltMat);
  }

  // Carved lower waist panel (雕花裙板): recessed crimson panel + double stepped gilded cartouche + central lozenge
  const pH = Math.max(0.10, waistH - stileW * 1.45);
  const pMidY = -leafH * 0.5 + stileW + pH * 0.5;
  addBox(innerSpan, pH, sT * 0.52, cx, pMidY, 0, woodMat);
  const cartW = innerSpan * 0.80;
  const cartH = pH * 0.68;
  const beadT = 0.013;
  addBox(cartW, beadT, sT * 0.78, cx, pMidY + cartH * 0.5, 0, giltMat);
  addBox(cartW, beadT, sT * 0.78, cx, pMidY - cartH * 0.5, 0, giltMat);
  addBox(beadT, cartH, sT * 0.78, cx - cartW * 0.5, pMidY, 0, giltMat);
  addBox(beadT, cartH, sT * 0.78, cx + cartW * 0.5, pMidY, 0, giltMat);
  const diaS = Math.min(cartW, cartH) * 0.44;
  addBox(diaS, diaS, sT * 0.82, cx, pMidY, 0, giltMat, Math.PI / 4);
  addBox(diaS * 0.64, diaS * 0.64, sT * 0.90, cx, pMidY, 0, woodMat, Math.PI / 4);

  // Upper airy Ming gilded fretwork (步步锦套方回纹 + 中央菱花格心 — ~72% open transparent aperture!)
  const uBot = waistY + stileW * 0.5;
  const uTop = leafH * 0.5 - stileW;
  const uH = Math.max(0.24, uTop - uBot);
  const uMidY = (uBot + uTop) * 0.5;
  const fT = 0.014;
  const fD = sT * 0.70;

  const insetX = innerSpan * 0.16;
  const insetY = uH * 0.10;
  const boxW = innerSpan - insetX * 2;
  const boxH = uH - insetY * 2;
  addBox(boxW, fT, fD, cx, uMidY + boxH * 0.5, 0, giltMat);
  addBox(boxW, fT, fD, cx, uMidY - boxH * 0.5, 0, giltMat);
  addBox(fT, boxH, fD, cx - boxW * 0.5, uMidY, 0, giltMat);
  addBox(fT, boxH, fD, cx + boxW * 0.5, uMidY, 0, giltMat);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addBox(insetX, fT, fD, cx + sx * (boxW * 0.5 + insetX * 0.5), uMidY + sy * (boxH * 0.5), 0, woodMat);
      addBox(fT, insetY, fD, cx + sx * (boxW * 0.5), uMidY + sy * (boxH * 0.5 + insetY * 0.5), 0, woodMat);
    }
  }
  addBox(fT * 0.88, uH, fD * 0.9, cx, uMidY, 0, woodMat);
  addBox(innerSpan, fT * 0.88, fD * 0.9, cx, uMidY, 0, woodMat);
  const medR = Math.min(boxW * 0.42, boxH * 0.19);
  for (const s of [-1, 1]) {
    addBox(medR * 1.42, fT, fD * 1.05, cx + s * medR * 0.5, uMidY + medR * 0.5, 0, giltMat, -s * Math.PI / 4);
    addBox(medR * 1.42, fT, fD * 1.05, cx + s * medR * 0.5, uMidY - medR * 0.5, 0, giltMat, s * Math.PI / 4);
  }

  // Ornate octagonal brass lock plate + hanging ring pull (鎏金铺首拉环) on center-meeting inner leaf!
  if (isInner) {
    const lockX = sideSign * (leafW - stileW * 0.52);
    const lockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, sT + 0.014, 8), giltMat);
    lockPlate.rotation.x = Math.PI / 2;
    lockPlate.position.set(lockX, waistY + 0.14, zGeoOffset);
    const pullRingF = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 8, 16), giltMat);
    pullRingF.position.set(lockX, waistY + 0.105, zGeoOffset + sT * 0.65);
    parts.push(lockPlate, pullRingF);
  }

  for (const hy of [-leafH * 0.36, leafH * 0.36]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.08, 8), giltMat);
    pin.position.set(sideSign * 0.005, hy, zGeoOffset);
    parts.push(pin);
  }
  addMergedByMaterial(pivot, parts, {
    noShadowMats: new Set([giltMat]),
    castShadow: true,
    receiveShadow: true
  });
  return pivot;
}

// Build one 2-panel outward-folding Ming bifold door pair (外扇 + 内折扇, 100% flush when closed, 8mm clear when folded 176 deg!)
function buildMingBifoldPair(panelW, leafH, sideSign, woodMat, giltMat) {
  const outerPivot = buildMingShutterLeaf(panelW, leafH, sideSign, woodMat, giltMat, { isInner: false, zGeoOffset: 0 });
  const innerPivot = buildMingShutterLeaf(panelW, leafH, sideSign, woodMat, giltMat, { isInner: true, zGeoOffset: 0.020 });
  innerPivot.position.set(sideSign * panelW, 0, -0.020);
  outerPivot.add(innerPivot);
  return { outerPivot, innerPivot };
}

// Construct miniature Ming emerald-glazed-tile palace window canopy eave (绿琉璃瓦窗檐 + 筒瓦 + 鎏金瓦当 + 雀替)
function buildMingWindowCanopy(outerW, lintelTopY, { tileCanopyMat, soffitMat, lacquerFrameMat, giltWoodMat }) {
  const canopy = new THREE.Group();
  const roofW = outerW + 0.24;
  const slopeDepth = 0.56;
  const slopeTilt = 0.34; // graceful Ming eave pitch downward toward courtyard (+Z)
  const eaveBaseZ = PORTAL_WALL_HALF_T + 0.04;
  const roofMidY = lintelTopY + 0.14;
  const roofMidZ = eaveBaseZ + slopeDepth * 0.44;
  const parts = [];

  // Dark carved soffit board beneath the pitched roof
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(roofW - 0.04, 0.032, slopeDepth - 0.02), soffitMat);
  soffit.position.set(0, roofMidY - 0.026, roofMidZ);
  soffit.rotation.x = slopeTilt;
  parts.push(soffit);

  // Main emerald-green glazed tile slope slab
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.048, slopeDepth), tileCanopyMat);
  roofDeck.position.set(0, roofMidY + 0.012, roofMidZ);
  roofDeck.rotation.x = slopeTilt;
  parts.push(roofDeck);

  // Top ridge beam hugging red wall (正脊 + 鎏金脊饰)
  const ridgeY = roofMidY + Math.sin(slopeTilt) * slopeDepth * 0.5 + 0.055;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.06, 0.072, 0.095), tileCanopyMat);
  ridge.position.set(0, ridgeY, eaveBaseZ + 0.03);
  const ridgeGold = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.10, 0.018, 0.108), giltWoodMat);
  ridgeGold.position.set(0, ridgeY + 0.042, eaveBaseZ + 0.03);
  parts.push(ridge, ridgeGold);

  // Twin gilded ridge-end mini-chiwen finials (鎏金小吻兽)
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.12, 0.075), giltWoodMat);
    fin.position.set(sx * (roofW * 0.5 + 0.01), ridgeY + 0.075, eaveBaseZ + 0.03);
    fin.rotation.z = -sx * 0.16;
    parts.push(fin);
  }

  // Sculpted cylindrical glazed tile ribs (筒瓦) + round gilded drip-end medallions (鎏金瓦当) across the eave!
  const ribCount = Math.max(11, Math.round(roofW / 0.23));
  const frontY = roofMidY - Math.sin(slopeTilt) * slopeDepth * 0.5 + 0.008;
  const frontZ = roofMidZ + Math.cos(slopeTilt) * slopeDepth * 0.5 + 0.008;
  const ribGeo = new THREE.CylinderGeometry(0.024, 0.026, slopeDepth + 0.02, 7);
  const wadangGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.018, 10);

  for (let i = 0; i <= ribCount; i++) {
    const rx = -roofW * 0.48 + (roofW * 0.96) * (i / ribCount);
    const rib = new THREE.Mesh(ribGeo, tileCanopyMat);
    rib.position.set(rx, roofMidY + 0.038, roofMidZ);
    rib.rotation.x = Math.PI / 2 + slopeTilt;
    const wd = new THREE.Mesh(wadangGeo, giltWoodMat);
    wd.position.set(rx, frontY, frontZ);
    wd.rotation.x = Math.PI / 2 + slopeTilt * 0.5;
    parts.push(rib, wd);
  }

  // Under-eave carved timber corbel brackets (朱漆鎏金挑檐斗拱托) on left, center & right
  for (const bx of [-outerW * 0.44, 0, outerW * 0.44]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.34), lacquerFrameMat);
    corbel.position.set(bx, lintelTopY + 0.04, eaveBaseZ + 0.17);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.026, 0.38), giltWoodMat);
    cap.position.set(bx, lintelTopY + 0.085, eaveBaseZ + 0.18);
    parts.push(corbel, cap);
  }

  addMergedByMaterial(canopy, parts, {
    noShadowMats: new Set([giltWoodMat]),
    castShadow: true,
    receiveShadow: true
  });
  return canopy;
}

export function buildAct1PortalAssembly({
  win,
  winIdx,
  grp,
  mountGrp,
  spotConeMat,
  portalMats
}) {
  const {
    jadeStoneMat,
    lacquerFrameMat,
    revealWoodMat,
    shutterLacquerMat,
    giltWoodMat,
    tileCanopyMat,
    soffitMat,
    chamberInteriorMat
  } = portalMats;

  // Clear aperture = (win.w, win.h); red wall hole punched at (win.w + 0.14, win.h + 0.14) -> ZERO coplanar Z-fighting!
  const clearW = win.w;
  const clearH = win.h;
  const revT = 0.068; // completely hides the +0.07m red wall cut edge!
  const revDepth = PORTAL_WALL_HALF_T * 2 - 0.02; // strictly inside [-0.30 .. +0.30], never coplanar with wall faces!
  const jambW = 0.14;
  const jambD = 0.13; // sits strictly proud of courtyard wall face: z = +0.32 .. +0.45 (1cm clear of +0.31!)
  const jambZ = PORTAL_WALL_HALF_T + 0.075;
  const jambH = clearH + revT * 2;
  const outerW = clearW + revT * 2 + jambW * 2;

  // 1. Deep 60cm Dark-Sandalwood Through-Wall Reveal Tunnel (strictly inside red wall hole, 0 Z-fighting!)
  const revTop = new THREE.Mesh(new THREE.BoxGeometry(clearW + revT * 2, revT, revDepth), revealWoodMat);
  revTop.position.set(0, (clearH + revT) * 0.5, 0);
  const revBot = new THREE.Mesh(new THREE.BoxGeometry(clearW + revT * 2, revT, revDepth), revealWoodMat);
  revBot.position.set(0, -(clearH + revT) * 0.5, 0);
  const revL = new THREE.Mesh(new THREE.BoxGeometry(revT, clearH, revDepth), revealWoodMat);
  revL.position.set(-(clearW + revT) * 0.5, 0, 0);
  const revR = new THREE.Mesh(new THREE.BoxGeometry(revT, clearH, revDepth), revealWoodMat);
  revR.position.set((clearW + revT) * 0.5, 0, 0);

  // 2. Imperial Dark-Cinnabar Lacquered Timber Jambs + Gilded Corner Brackets (雀替) + Carved Lintel Beam (额枋)
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, jambD), lacquerFrameMat);
  jambL.position.set(-(clearW * 0.5 + revT + jambW * 0.5 - 0.01), 0, jambZ);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, jambD), lacquerFrameMat);
  jambR.position.set(clearW * 0.5 + revT + jambW * 0.5 - 0.01, 0, jambZ);
  // Slender vertical gilded inlay bead along both jambs
  const jBeadL = new THREE.Mesh(new THREE.BoxGeometry(0.016, jambH - 0.04, 0.020), giltWoodMat);
  jBeadL.position.set(-(clearW * 0.5 + revT + jambW * 0.5 - 0.01), 0, jambZ + jambD * 0.5 + 0.008);
  const jBeadR = new THREE.Mesh(new THREE.BoxGeometry(0.016, jambH - 0.04, 0.020), giltWoodMat);
  jBeadR.position.set(clearW * 0.5 + revT + jambW * 0.5 - 0.01, 0, jambZ + jambD * 0.5 + 0.008);

  // Imperial carved lintel beam (朱漆额枋 + 鎏金枋心框)
  const lintelH = 0.16;
  const lintelY = clearH * 0.5 + revT + lintelH * 0.5 - 0.01;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.14, lintelH, 0.18), lacquerFrameMat);
  lintel.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.10);
  const lintelPlaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(clearW * 0.72, lintelH * 0.52, 0.022), giltWoodMat);
  lintelPlaqueTrim.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.195);
  const lintelPlaqueCenter = new THREE.Mesh(new THREE.BoxGeometry(clearW * 0.67, lintelH * 0.36, 0.026), revealWoodMat);
  lintelPlaqueCenter.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.198);

  // Carved gilded Ming upper corner brackets (镂空鎏金雀替花牙) seated inside reveal tunnel behind outward-folding doors!
  const quetiMeshes = [];
  for (const sx of [-1, 1]) {
    const q1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.034, 0.040), giltWoodMat);
    q1.position.set(sx * (clearW * 0.5 - 0.13), clearH * 0.5 - 0.022, PORTAL_WALL_HALF_T - 0.04);
    const q2 = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.22, 0.040), giltWoodMat);
    q2.position.set(sx * (clearW * 0.5 - 0.022), clearH * 0.5 - 0.11, PORTAL_WALL_HALF_T - 0.04);
    const qDiag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.034), giltWoodMat);
    qDiag.position.set(sx * (clearW * 0.5 - 0.10), clearH * 0.5 - 0.095, PORTAL_WALL_HALF_T - 0.04);
    qDiag.rotation.z = sx * 0.72;
    quetiMeshes.push(q1, q2, qDiag);
  }

  // 3. Miniature Emerald-Green Glazed-Tile Palace Window Canopy Eave (绿琉璃飞檐窗楼!)
  const canopy = buildMingWindowCanopy(outerW, lintelY + lintelH * 0.5, {
    tileCanopyMat, soffitMat, lacquerFrameMat, giltWoodMat
  });

  // 4. Carved Warm White-Jade / Pale Limestone Ming Stepped Window Sill (汉白玉须弥窗台 + 鎏金腰线 + 双托座)
  const sillH = 0.115;
  const sillY = -(clearH * 0.5 + revT + sillH * 0.5 - 0.01);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.24, sillH, 0.28), jadeStoneMat);
  sill.position.set(0, sillY, PORTAL_WALL_HALF_T + 0.15);
  const sillGold = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.26, 0.018, 0.29), giltWoodMat);
  sillGold.position.set(0, sillY + sillH * 0.5 + 0.008, PORTAL_WALL_HALF_T + 0.15);
  const sillWaist = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.06, 0.068, 0.20), jadeStoneMat);
  sillWaist.position.set(0, sillY - sillH * 0.5 - 0.034, PORTAL_WALL_HALF_T + 0.11);
  const corbelL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.22), jadeStoneMat);
  corbelL.position.set(-(clearW * 0.5 + revT + jambW * 0.4), sillY - sillH * 0.5 - 0.09, PORTAL_WALL_HALF_T + 0.12);
  const corbelR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.22), jadeStoneMat);
  corbelR.position.set(clearW * 0.5 + revT + jambW * 0.4, sillY - sillH * 0.5 - 0.09, PORTAL_WALL_HALF_T + 0.12);

  const frameStaticParts = [
    revTop, revBot, revL, revR,
    jambL, jambR, jBeadL, jBeadR,
    lintel, lintelPlaqueTrim, lintelPlaqueCenter, ...quetiMeshes,
    sill, sillGold, sillWaist, corbelL, corbelR
  ];
  addMergedByMaterial(mountGrp, frameStaticParts, {
    noShadowMats: new Set([giltWoodMat]),
    castShadow: true,
    receiveShadow: true
  });

  // 5. Outward-Folding 4-Leaf Ming Gilded-Lattice Bifold Doors (明代四扇对开折扇步步锦格扇 — folds cleanly OUTWARD, ZERO photo clipping!)
  const panelW = (win.w - 0.016) * 0.25;
  const leafH = win.h - 0.024;
  const hingeZ = PORTAL_WALL_HALF_T + 0.068; // courtyard front of bronze threshold (+0.378 -> 34cm ahead of recessed photo!)
  const leftBifold = buildMingBifoldPair(panelW, leafH, 1, shutterLacquerMat, giltWoodMat);
  leftBifold.outerPivot.position.set(-win.w * 0.5 + 0.006, 0, hingeZ);
  const rightBifold = buildMingBifoldPair(panelW, leafH, -1, shutterLacquerMat, giltWoodMat);
  rightBifold.outerPivot.position.set(win.w * 0.5 - 0.006, 0, hingeZ);
  // Start slightly parted (~24%) so corridor far view shows rich 4-leaf Ming lattice + glowing mountain peek!
  applyMingBifoldPose(leftBifold, rightBifold, 0.24);

  // 6. Light-Tight 5-Sided Dark Chamber Behind Wall (set 5cm back from red wall back face -> ZERO coplanar Z-fighting!)
  const chW = win.w * 2.25;
  const chH = win.h * 1.66;
  const chFrontZ = -PORTAL_WALL_HALF_T - 0.05; // -0.36 (5cm clear behind wall back face -0.31!)
  const chBackZ = -1.68;
  const chD = chFrontZ - chBackZ;
  const chMidZ = (chFrontZ + chBackZ) * 0.5;

  const chBack = new THREE.Mesh(new THREE.PlaneGeometry(chW, chH), chamberInteriorMat);
  chBack.position.set(0, 0, chBackZ);
  const chLeft = new THREE.Mesh(new THREE.PlaneGeometry(chD, chH), chamberInteriorMat);
  chLeft.position.set(-chW * 0.5, 0, chMidZ);
  chLeft.rotation.y = Math.PI / 2;
  const chRight = new THREE.Mesh(new THREE.PlaneGeometry(chD, chH), chamberInteriorMat);
  chRight.position.set(chW * 0.5, 0, chMidZ);
  chRight.rotation.y = -Math.PI / 2;
  const chTop = new THREE.Mesh(new THREE.PlaneGeometry(chW, chD), chamberInteriorMat);
  chTop.position.set(0, chH * 0.5, chMidZ);
  chTop.rotation.x = Math.PI / 2;
  const chBot = new THREE.Mesh(new THREE.PlaneGeometry(chW, chD), chamberInteriorMat);
  chBot.position.set(0, -chH * 0.5, chMidZ);
  chBot.rotation.x = -Math.PI / 2;

  const sideWingW = (chW - clearW) * 0.5 + 0.04;
  const topWingH = (chH - clearH) * 0.5 + 0.04;
  const wingL = new THREE.Mesh(new THREE.PlaneGeometry(sideWingW, chH), chamberInteriorMat);
  wingL.position.set(-(clearW * 0.5 + sideWingW * 0.5 - 0.01), 0, chFrontZ);
  const wingR = new THREE.Mesh(new THREE.PlaneGeometry(sideWingW, chH), chamberInteriorMat);
  wingR.position.set(clearW * 0.5 + sideWingW * 0.5 - 0.01, 0, chFrontZ);
  const wingT = new THREE.Mesh(new THREE.PlaneGeometry(clearW + 0.06, topWingH), chamberInteriorMat);
  wingT.position.set(0, clearH * 0.5 + topWingH * 0.5 - 0.01, chFrontZ);
  const wingB = new THREE.Mesh(new THREE.PlaneGeometry(clearW + 0.06, topWingH), chamberInteriorMat);
  wingB.position.set(0, -(clearH * 0.5 + topWingH * 0.5 - 0.01), chFrontZ);

  // 7. Mid-Chamber Volumetric Dawn Sunbeam Shafts + Slow-Drifting Morning Mist Veil
  const beamPlaneA = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.16, win.h * 1.06), spotConeMat);
  beamPlaneA.position.set(0, 0.0, -0.24);
  beamPlaneA.renderOrder = 5;
  const beamPlaneB = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.24, win.h * 1.12), spotConeMat);
  beamPlaneB.position.set(0.08, -0.04, -0.50);
  beamPlaneB.renderOrder = 5;

  const portalMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.18 },
      uSeed: { value: winIdx * 2.7 + 1.3 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return n2(p) * 0.55 + n2(p * 2.08 + 2.3) * 0.30 + n2(p * 4.2 + 5.1) * 0.15; }
      void main() {
        float wisp = fbm(vec2(vUv.x * 2.6 + uTime * 0.065 + uSeed, vUv.y * 2.2 - uTime * 0.018));
        float band = smoothstep(0.36, 0.84, wisp) * (smoothstep(0.0, 0.32, 1.0 - vUv.y) * 0.85 + 0.15);
        float vignette = smoothstep(0.0, 0.15, vUv.x) * smoothstep(0.0, 0.15, 1.0 - vUv.x);
        float a = band * vignette * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.92, 0.93, 0.90), a);
      }
    `
  });
  const mistVeil = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.56, win.h * 1.32), portalMistMat);
  mistVeil.position.set(0, -0.06, -0.60);
  mistVeil.renderOrder = 4;

  // 8. Invisible Portal Aperture Click/Hover Catcher bounded strictly to open hole
  const hitPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(win.w, win.h),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, colorWrite: false })
  );
  hitPlane.position.set(0, 0, PORTAL_WALL_HALF_T + 0.01);
  hitPlane.userData = { kind: 'window', win, group: grp };

  mountGrp.add(
    canopy,
    leftBifold.outerPivot, rightBifold.outerPivot,
    chBack, chLeft, chRight, chTop, chBot,
    wingL, wingR, wingT, wingB,
    beamPlaneA, beamPlaneB, mistVeil, hitPlane
  );

  return { leftBifold, rightBifold, portalMistMat, hitPlane };
}

export function applyMingBifoldPose(leftBifold, rightBifold, openT) {
  const t = THREE.MathUtils.clamp(openT, 0, 1);
  // Smooth outward accordion kinematics:
  // openT=0 -> flush closed 4-leaf palace window; openT=1 -> outer leaves splayed 106 deg outward, inner leaves folded 176 deg flat back!
  const outerAng = t * 1.85;
  const innerFold = Math.min(3.07, outerAng * 1.94);
  if (leftBifold) {
    leftBifold.outerPivot.rotation.y = -outerAng;
    leftBifold.innerPivot.rotation.y = innerFold;
  }
  if (rightBifold) {
    rightBifold.outerPivot.rotation.y = outerAng;
    rightBifold.innerPivot.rotation.y = -innerFold;
  }
}

export function createWindowVistaMaterial({ tex, win, isPortal, fogAct1 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uLit: { value: 0.45 },
      uInspect: { value: 0 },
      uAnim: { value: 1.0 },
      uCurUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
      uAspect: { value: win.w / win.h },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uIsPortal: { value: isPortal ? 1.0 : 0.0 },
      uViewShift: { value: new THREE.Vector2(0, 0) },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0085 }
    },
    vertexShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uIsPortal;
      uniform float uInspect;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vRelief;
      void main() {
        vUv = uv;
        vec3 p = position;
        float rel = 0.0;
        if (uIsPortal > 0.5) {
          float lum = dot(texture2D(uMap, uv).rgb, vec3(0.299, 0.587, 0.114));
          float depthCue = (1.0 - uv.y) * 0.58 + (1.0 - lum) * 0.28 + 0.14 * sin(uv.x * 3.14159);
          rel = (depthCue - 0.46);
          float reliefZ = rel * 0.44 * (1.0 - uInspect * 0.52);
          float ux = (uv.x - 0.5) * 2.0;
          float wrapZ = (ux * ux) * 0.24 * (1.0 - uInspect * 0.92);
          p.z += reliefZ + wrapZ;
        }
        vRelief = rel;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      uniform float uLit;
      uniform float uInspect;
      uniform float uAnim;
      uniform vec3 uCurUv;
      uniform float uAspect;
      uniform vec2 uParallax;
      uniform float uIsPortal;
      uniform vec2 uViewShift;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vRelief;

      float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x),
                   mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return pn(p) * 0.56 + pn(p * 2.1 + 3.1) * 0.30 + pn(p * 4.2 + 7.4) * 0.14; }

      void main() {
        float t = uTime;
        float live = 0.42 + 0.58 * max(max(uHover, uInspect), uLit * 0.72);
        vec2 q = vUv * vec2(uAspect, 1.0);

        vec2 fl = vec2(
          fbm(q * 2.4 + vec2(t * 0.085, 0.0)) - 0.5,
          fbm(q * 2.4 + vec2(5.2, 1.7) - vec2(0.0, t * 0.065)) - 0.5
        );
        float skyWeight = smoothstep(0.12, 0.88, vUv.y) * 0.85 + 0.15;
        float breath = 1.0 - 0.016 * (0.5 + 0.5 * sin(t * 0.55 + vW.z * 0.25)) * live;
        vec2 pUv = (vUv - 0.5) * breath + 0.5
                 + uParallax * (0.011 * skyWeight * (1.0 - uInspect * 0.45))
                 + fl * (0.009 * live * skyWeight);

        if (uIsPortal > 0.5) {
          float depthLayer = clamp(0.5 - vRelief * 1.15, -0.5, 0.65);
          vec2 portalShift = (uViewShift * 0.026 + uParallax * (0.018 * uInspect)) * depthLayer;
          pUv += portalShift;
        }

        vec2 cd = (vUv - uCurUv.xy) * vec2(uAspect, 1.0);
        float cr2 = dot(cd, cd);
        float loupe = exp(-cr2 * 16.0) * uCurUv.z * uInspect;
        pUv -= (cd / vec2(uAspect, 1.0)) * loupe * 0.042;
        pUv = clamp(pUv, vec2(0.006), vec2(0.994));

        vec3 img = texture2D(uMap, pUv).rgb;
        vec3 paintDab = texture2D(uMap, clamp(pUv + fl * 0.007, vec2(0.006), vec2(0.994))).rgb;
        vec3 col = mix(img, paintDab, 0.22 * live * (1.0 - uInspect * 0.55));

        // 2. REVEAL EFFECT:
        // Act 1 Portal: 「拨云破晓 · 景深散雾」 (Parting Morning Cloud Curtains + Depth-Layered Mist Dissipation + Dawn Sunbeam Sweep)
        // Other Acts: Song-Dynasty Xuan-paper wet-ink diffusion
        if (uInspect > 0.005 && uAnim < 0.998) {
          if (uIsPortal > 0.5) {
            vec2 cw = vec2(
              fbm(q * 2.1 + vec2(t * 0.09, 1.3)),
              fbm(q * 2.1 + vec2(4.7, -t * 0.07))
            ) - 0.5;
            float cloudTex = fbm((q + cw * 0.55) * 2.4 + vec2(uAnim * 0.45, -uAnim * 0.12));
            float fineMist = fbm((q + cw * 0.30) * 5.6 + vec2(-t * 0.14, 2.2));

            float centerOpen = abs(vUv.x - 0.5) * 1.42;
            float depthOrder = clamp(0.45 - vRelief * 0.85, 0.0, 0.85) * 0.42;
            float cloudField = centerOpen * 0.52 + depthOrder + cloudTex * 0.34 + fineMist * 0.12;
            float partFront = uAnim * 1.52 - 0.14;

            float veilAmt = 1.0 - smoothstep(cloudField - 0.16, cloudField + 0.16, partFront);
            vec3 dawnCloudCol = mix(
              vec3(0.76, 0.83, 0.85),
              vec3(0.95, 0.94, 0.89),
              smoothstep(0.28, 0.82, cloudTex * 0.72 + vUv.y * 0.38)
            );
            float lumM = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 coolEmerg = mix(vec3(lumM) * vec3(0.84, 0.94, 0.95), col, smoothstep(0.05, 0.75, 1.0 - veilAmt));
            vec3 revealCol = mix(coolEmerg, dawnCloudCol, clamp(veilAmt * 0.94, 0.0, 0.95));

            float sweepAxis = vUv.x * 0.78 + (1.0 - vUv.y) * 0.48;
            float sunFront = smoothstep(0.18, 0.96, uAnim) * 1.55 - 0.18;
            float sunArg = (sweepAxis - sunFront) / 0.12;
            float sunRibbon = exp(-(sunArg * sunArg)) * (1.0 - veilAmt * 0.75) * (1.0 - smoothstep(0.84, 1.0, uAnim));
            revealCol += vec3(0.98, 0.92, 0.72) * sunRibbon * 0.34;
            col = mix(col, revealCol, uInspect);
          } else {
            vec2 px = vec2(0.0020, 0.0020 * uAspect);
            float lL = dot(texture2D(uMap, clamp(pUv - vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lR = dot(texture2D(uMap, clamp(pUv + vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lD = dot(texture2D(uMap, clamp(pUv - vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lU = dot(texture2D(uMap, clamp(pUv + vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float edgeInk = smoothstep(0.032, 0.18, abs(lR - lL) + abs(lU - lD));
            float lum = dot(img, vec3(0.299, 0.587, 0.114));
            float paperFiber = 0.935 + 0.065 * (pn(vUv * vec2(380.0, 280.0)) * 0.65 + pn(vUv * vec2(90.0, 70.0)) * 0.35);

            vec3 xuanPaper = vec3(0.86, 0.82, 0.74) * paperFiber;
            vec3 inkWash = mix(xuanPaper, vec3(0.11, 0.15, 0.19), clamp((1.0 - lum) * 0.42 + edgeInk * 0.78, 0.0, 0.92));

            vec2 warp = vec2(
              fbm(q * 2.1 + vec2(1.4, 3.2)),
              fbm(q * 2.1 + vec2(5.8, 2.7))
            ) - 0.5;
            float cloudWash = fbm((q + warp * 0.58) * 2.35 + vec2(0.8, -0.4));
            float fineBleed = fbm((q + warp * 0.35) * 6.8 + vec2(3.1, 7.4));

            float rad = length((vUv - vec2(0.5, 0.50)) * vec2(0.88, 1.05));
            float field = rad * 0.54 + cloudWash * 0.38 + fineBleed * 0.14;
            float front = uAnim * 1.24 - 0.06;

            float colorMask = smoothstep(field - 0.08, field + 0.06, front);
            float wetRim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
            float fadeEnd = 1.0 - smoothstep(0.84, 1.0, uAnim);

            vec3 mineralTone = mix(vec3(lum) * vec3(0.76, 0.86, 0.85), col, smoothstep(0.28, 0.88, colorMask));
            vec3 revealCol = mix(inkWash, mineralTone, colorMask);
            revealCol = mix(revealCol, revealCol * vec3(0.84, 0.82, 0.78) + vec3(0.56, 0.40, 0.14) * 0.42, wetRim * fadeEnd * 0.85);
            col = mix(col, revealCol, uInspect);
          }
        }

        float sunWave = fbm(q * 1.6 + vec2(-t * 0.11, t * 0.04));
        float mistRibbon = smoothstep(0.46, 0.84, sunWave) * smoothstep(0.28, 0.96, vUv.y);
        col += vec3(0.96, 0.94, 0.88) * mistRibbon * (0.08 + 0.04 * live) * (1.0 - uInspect * 0.45);

        if (uIsPortal > 0.5) {
          col *= 1.0 + vRelief * 0.12 * (1.0 - uInspect * 0.4);
          col += vec3(0.10, 0.075, 0.035) * (1.0 - uInspect * 0.65) * smoothstep(0.25, 0.95, vUv.y);
        }

        float sweepCycle = mod(t * 0.22 + vW.z * 0.07, 1.35);
        float diagCoord = vUv.x * 0.72 + vUv.y * 0.52;
        float shArg = (diagCoord - (sweepCycle - 0.12)) / 0.095;
        float sheenBand = exp(-(shArg * shArg));
        float sheenAmt = (uIsPortal > 0.5 ? 0.0 : sheenBand * smoothstep(0.25, 0.85, uLit) * (1.0 - uInspect) * (0.14 + 0.14 * uHover));
        float borderDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float goldEdgeGlint = (1.0 - smoothstep(0.0, 0.055, borderDist)) * ((uIsPortal > 0.5 ? 0.0 : 0.12 * smoothstep(0.35, 0.9, uLit)) + 0.22 * uHover) * (1.0 - uInspect);
        col += vec3(1.0, 0.91, 0.68) * (sheenAmt + goldEdgeGlint);
        col *= 1.0 + loupe * 0.14 + uHover * (1.0 - uInspect) * 0.10;

        float weave = 0.97 + 0.045 * ph(floor(vUv * vec2(780.0, 560.0)));
        vec2 sq = vUv - vec2(0.5, 1.04);
        float spot = exp(-dot(sq * vec2(1.15, 0.92), sq * vec2(1.15, 0.92)) * 1.45);
        vec3 lampTint = mix(vec3(0.86, 0.90, 0.94), vec3(1.08, 1.03, 0.96), mix(0.42 + 0.58 * spot, 0.96, max(uHover, uInspect)));
        col *= lampTint * weave * mix(uIsPortal > 0.5 ? 1.02 : 0.82, 1.08, max(uLit, uInspect));

        float edge = smoothstep(0.0, 0.04, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        col *= mix(uIsPortal > 0.5 ? 0.90 : 0.78, 1.0, edge);
        col = min(col, vec3(0.98));

        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * (1.0 - uInspect * 0.92);
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, uIsPortal > 0.5 ? 0.42 : 0.72));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
