import * as THREE from 'three';

/**
 * Museum-Grade Procedural PBR Maps & Sculptural Ming Craftsmanship for Act 2 (紫霄崇台):
 *   1. Carved Ming Bluestone Imperial Cloud-Dragon Ramp (`云龙丹陛`) PBR diffuse/normal/rough
 *   2. Carved Bluestone Courtyard Balustrade Relief Panels (`须弥雕石栏板`) PBR
 *   3. Antique Ming Cast-Bronze Patina, Verdigris & Embossed 「紫霄宫」 Inscription PBR
 *   4. Sculpted 48-seg Lathe + Concave Curved 6-Sided Ming Pagoda Bronze Censer (`紫霄宝鼎`)
 *      with curved cabriole legs, S-curve dragon ears, glowing embers & calligraphic incense wisps
 *   5. Minimalist Rectilinear Ming Bronze-and-Amber Courtyard Bollard Lanterns
 */

function hash2(x, y) {
  let h = Math.imul((x * 1024) | 0, 374761393) ^ Math.imul((y * 1024) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function vnoise(x, y, px, py) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px;
  const y0 = ((iy % py) + py) % py, y1 = (y0 + 1) % py;
  const a = hash2(x0, y0), b = hash2(x1, y0);
  const c = hash2(x0, y1), d = hash2(x1, y1);
  return a + (b - a) * ux + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

function buildNormalCanvasFromHeight(hBuf, W, H, strength, wrapX = true, wrapY = true) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const ym = wrapY ? (y - 1 + H) % H : Math.max(0, y - 1);
    const yp = wrapY ? (y + 1) % H : Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xm = wrapX ? (x - 1 + W) % W : Math.max(0, x - 1);
      const xp = wrapX ? (x + 1) % W : Math.min(W - 1, x + 1);
      const dx = (hBuf[y * W + xp] - hBuf[y * W + xm]) * strength;
      const dy = (hBuf[yp * W + x] - hBuf[ym * W + x]) * strength;
      const inv = 1.0 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * W + x) * 4;
      img.data[idx]     = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function toTex(cv, srgb, maxAniso = 4, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = maxAniso;
  return t;
}

/* ============================================================================
   1. CARVED MING IMPERIAL CLOUD-DRAGON RAMP (`云龙丹陛`) PBR MAPS
   ============================================================================ */
export function makeDanbiDragonReliefMaps(maxAniso = 4) {
  const W = 256, H = 512;
  // Paint carved relief height mask cleanly on 2D canvas (crisp Ming stone carving!)
  const relCv = document.createElement('canvas');
  relCv.width = W; relCv.height = H;
  const rCtx = relCv.getContext('2d');
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, W, H);

  // Outer raised beveled granite margin + inner recessed Ming frame
  rCtx.strokeStyle = '#c8c8c8';
  rCtx.lineWidth = 14;
  rCtx.strokeRect(10, 10, W - 20, H - 20);
  rCtx.strokeStyle = '#9e9e9e';
  rCtx.lineWidth = 4;
  rCtx.strokeRect(24, 24, W - 48, H - 48);

  // Subtle Ming fret corner ornaments
  rCtx.strokeStyle = '#b4b4b4';
  rCtx.lineWidth = 3;
  for (const [cx, cy, sx, sy] of [[34, 34, 1, 1], [W - 34, 34, -1, 1], [34, H - 34, 1, -1], [W - 34, H - 34, -1, -1]]) {
    rCtx.beginPath();
    rCtx.moveTo(cx, cy + sy * 22);
    rCtx.lineTo(cx, cy);
    rCtx.lineTo(cx + sx * 22, cy);
    rCtx.lineTo(cx + sx * 22, cy + sy * 11);
    rCtx.lineTo(cx + sx * 11, cy + sy * 11);
    rCtx.stroke();
  }

  // Carved Hai-Shui Jiang-Ya (海水江崖) layered waves at lower & upper ends
  rCtx.strokeStyle = '#a8a8a8';
  rCtx.lineWidth = 5;
  for (let row = 0; row < 3; row++) {
    const by = H - 46 - row * 16;
    const ty = 46 + row * 16;
    for (let k = 0; k < 5; k++) {
      const ax = 48 + k * 40;
      rCtx.beginPath(); rCtx.arc(ax, by, 18, Math.PI, 0, false); rCtx.stroke();
      rCtx.beginPath(); rCtx.arc(ax, ty, 18, 0, Math.PI, false); rCtx.stroke();
    }
  }

  // Flowing sculpted auspicious clouds (祥云) & central imperial dragon-cloud medallion
  rCtx.lineCap = 'round';
  const drawCloudScroll = (cx, cy, sc, flip) => {
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.scale(flip * sc, sc);
    rCtx.strokeStyle = '#b8b8b8';
    rCtx.lineWidth = 6.5;
    rCtx.beginPath();
    rCtx.moveTo(-34, 14);
    rCtx.bezierCurveTo(-18, -14, 10, -18, 22, -4);
    rCtx.bezierCurveTo(32, 8, 16, 20, 4, 12);
    rCtx.bezierCurveTo(-4, 6, 4, -4, 12, 0);
    rCtx.stroke();
    rCtx.strokeStyle = '#d4d4d4';
    rCtx.lineWidth = 3;
    rCtx.beginPath();
    rCtx.arc(14, 2, 11, 0, Math.PI * 1.45);
    rCtx.stroke();
    rCtx.restore();
  };

  for (let i = 0; i < 4; i++) {
    const cy = 112 + i * 94;
    drawCloudScroll(82, cy, 0.92, 1);
    drawCloudScroll(W - 82, cy, 0.92, -1);
  }

  // Central sculpted Imperial Cloud-Taiji Medallion (中轴云气圆璧)
  const midY = H * 0.5;
  rCtx.strokeStyle = '#d2d2d2';
  rCtx.lineWidth = 6;
  rCtx.beginPath(); rCtx.arc(W * 0.5, midY, 54, 0, Math.PI * 2); rCtx.stroke();
  rCtx.strokeStyle = '#9e9e9e';
  rCtx.lineWidth = 3.5;
  rCtx.beginPath(); rCtx.arc(W * 0.5, midY, 42, 0, Math.PI * 2); rCtx.stroke();
  // Swirling S-curve Taiji-cloud spine
  rCtx.strokeStyle = '#dcdcdc';
  rCtx.lineWidth = 5;
  rCtx.beginPath();
  rCtx.arc(W * 0.5, midY - 21, 21, -Math.PI / 2, Math.PI / 2, false);
  rCtx.arc(W * 0.5, midY + 21, 21, -Math.PI / 2, Math.PI / 2, true);
  rCtx.stroke();

  const relData = rCtx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const carve = relData[idx] / 255.0;
      const grain = vnoise(u * 14, v * 28, 14, 28) * 0.55 + vnoise(u * 42, v * 84, 42, 84) * 0.45;
      const h = carve * 0.78 + grain * 0.22;
      hBuf[y * W + x] = h;

      // Authentic weathered Wudang cool slate-bluestone (matches stoneMat, zero HDRI lavender cast!)
      const ao = 0.48 + 0.52 * carve;
      const tone = (0.74 + (grain - 0.5) * 0.16) * ao;
      dImg.data[idx]     = Math.min(255, Math.max(0, Math.round(92 * tone)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(108 * tone)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(120 * tone)));
      dImg.data[idx + 3] = 255;

      // Matte hand-chiseled weathered stone (roughness 0.82..0.96)
      const rv = Math.min(255, Math.max(204, Math.round((0.95 - carve * 0.10 + (0.5 - grain) * 0.06) * 255)));
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 5.4, false, false);

  return {
    map: toTex(diffCv, true, maxAniso, false),
    normalMap: toTex(norCv, false, maxAniso, false),
    roughnessMap: toTex(rghCv, false, maxAniso, false)
  };
}

/* ============================================================================
   2. CARVED MING BLUESTONE BALUSTRADE PANEL (`须弥雕石栏板`) PBR MAPS
   ============================================================================ */
export function makeCarvedBalustradeMaps(maxAniso = 4) {
  const W = 256, H = 128;
  const relCv = document.createElement('canvas');
  relCv.width = W; relCv.height = H;
  const ctx = relCv.getContext('2d');
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, W, H);
  // Crisp stepped Ming stone frame + recessed lotus-cloud panel (寻杖栏板)
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = '#9c9c9c';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  // Central carved horizontal lozenge / ruyi-cloud medallion
  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.5, 42, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34, H * 0.5); ctx.lineTo(W * 0.5 - 48, H * 0.5);
  ctx.moveTo(W * 0.5 + 48, H * 0.5); ctx.lineTo(W - 34, H * 0.5);
  ctx.stroke();

  const relData = ctx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W; diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const carve = relData[idx] / 255.0;
      const grain = vnoise(u * 16, v * 8, 16, 8) * 0.6 + vnoise(u * 48, v * 24, 48, 24) * 0.4;
      hBuf[y * W + x] = carve * 0.74 + grain * 0.26;
      const ao = 0.50 + 0.50 * carve;
      const t = (0.74 + (grain - 0.5) * 0.16) * ao;
      dImg.data[idx]     = Math.min(255, Math.round(88 * t));
      dImg.data[idx + 1] = Math.min(255, Math.round(104 * t));
      dImg.data[idx + 2] = Math.min(255, Math.round(116 * t));
      dImg.data[idx + 3] = 255;
      const rv = Math.min(255, Math.max(208, Math.round((0.95 - carve * 0.09) * 255)));
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 4.6, true, false);
  return {
    map: toTex(diffCv, true, maxAniso, true),
    normalMap: toTex(norCv, false, maxAniso, true),
    roughnessMap: toTex(rghCv, false, maxAniso, true)
  };
}

/* ============================================================================
   3. ANTIQUE CAST MING BRONZE PATINA + EMBOSSED 「紫霄宫」 INSCRIPTION PBR
   ============================================================================ */
function makeMingBronzeCenserMaps(maxAniso = 4) {
  const W = 512, H = 256;
  const relCv = document.createElement('canvas');
  relCv.width = W; relCv.height = H;
  const ctx = relCv.getContext('2d');
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, W, H);

  // Upper & lower raised cast-bronze ring bands + Ming Yun-Lei key-fret (云雷纹)
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 44, W, 6);
  ctx.fillRect(0, 74, W, 5);
  ctx.fillRect(0, 178, W, 6);
  ctx.fillRect(0, 204, W, 5);

  ctx.strokeStyle = '#bcbcbc';
  ctx.lineWidth = 2.4;
  for (let x = 4; x < W; x += 24) {
    ctx.strokeRect(x, 53, 18, 17);
    ctx.strokeRect(x + 4, 57, 10, 9);
    ctx.strokeRect(x, 187, 18, 13);
  }
  // Raised bronze rivets (乳钉纹) along lower belly collar
  ctx.fillStyle = '#d8d8d8';
  for (let x = 12; x < W; x += 24) {
    ctx.beginPath(); ctx.arc(x, 224, 4.2, 0, Math.PI * 2); ctx.fill();
  }

  // Embossed 「紫 霄 宮」 inscription centered on front & back of cauldron belly!
  const drawInscription = () => {
    ctx.fillStyle = '#f0f0f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px "WudangSerif", "Noto Serif SC", "Songti SC", Georgia, serif';
    // Front face (u ≈ 0.25 -> faces +Z toward viewer on LatheGeometry) & opposite back face (u ≈ 0.75)
    for (const cx of [W * 0.25, W * 0.75]) {
      ctx.fillText('紫  霄  宮', cx, 128);
    }
  };
  drawInscription();

  const relData = ctx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W; diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const rel = relData[idx] / 255.0;
      const castGrain = vnoise(u * 24, v * 12, 24, 12) * 0.55 + vnoise(u * 64, v * 32, 64, 32) * 0.45;
      const patinaNoise = vnoise(u * 10 + 3.1, v * 6 + 1.7, 10, 6);
      hBuf[y * W + x] = rel * 0.80 + castGrain * 0.20;

      // Dark antique Ming bronze base -> subtle turquoise verdigris patina in lower recesses -> burnished gold on raised relief!
      const isRelief = Math.max(0, Math.min(1, (rel - 0.42) / 0.48));
      const verdigris = (1.0 - isRelief) * Math.max(0, patinaNoise - 0.52) * 1.45 * (0.45 + 0.55 * v);

      let r = 64 + (castGrain - 0.5) * 16;
      let g = 50 + (castGrain - 0.5) * 14;
      let b = 34 + (castGrain - 0.5) * 10;
      // Blend verdigris mineral patina (muted copper-celadon)
      r = r * (1 - verdigris) + 62 * verdigris;
      g = g * (1 - verdigris) + 98 * verdigris;
      b = b * (1 - verdigris) + 86 * verdigris;
      // Burnished gilded-bronze gleam on embossed characters & cloud-fret bands
      r = r * (1 - isRelief) + 188 * isRelief;
      g = g * (1 - isRelief) + 150 * isRelief;
      b = b * (1 - isRelief) + 86 * isRelief;

      dImg.data[idx]     = Math.min(255, Math.max(0, Math.round(r)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      dImg.data[idx + 3] = 255;

      const rough = Math.min(0.92, Math.max(0.24, 0.58 - isRelief * 0.28 + verdigris * 0.26 + (0.5 - castGrain) * 0.12));
      const rv = Math.round(rough * 255);
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 5.2, true, false);
  return {
    map: toTex(diffCv, true, maxAniso, true),
    normalMap: toTex(norCv, false, maxAniso, true),
    roughnessMap: toTex(rghCv, false, maxAniso, true)
  };
}

/* ============================================================================
   4. TRUE CONCAVE CURVED 6-SIDED MING PAGODA ROOF GEOMETRY (六角反宇起翘炉顶)
      Replaces flat primitive ConeGeometry with sweeping upturned Ming eaves!
   ============================================================================ */
function makeCurvedHexPagodaRoofGeo(rTop, rBot, height, upkick = 0.085, thick = 0.032, sides = 6) {
  const rings = 8;
  const subPerSide = 4; // allows each hexagonal eave facet to dip in center & kick up at corners!
  const totalCols = sides * subPerSide;
  const pos = [];
  const idx = [];

  const evalPt = (col, s, isBottom) => {
    const sideIdx = Math.floor(col / subPerSide);
    const frac = (col % subPerSide) / subPerSide;
    const a0 = (sideIdx / sides) * Math.PI * 2;
    const a1 = ((sideIdx + 1) / sides) * Math.PI * 2;
    // Linear chord along the hexagonal facet so edges stay crisp Ming hexagonal planes!
    const rBase = THREE.MathUtils.lerp(rTop, rBot, s);
    // Corner flare & upturned Ming flying-eave sweep at vertices (frac = 0 or 1)!
    const cornerWeight = Math.pow(Math.abs(frac * 2.0 - 1.0), 1.85);
    const lipT = Math.max(0, (s - 0.58) / 0.42);
    const flare = 1.0 + cornerWeight * lipT * lipT * 0.14;
    const x0 = Math.cos(a0) * rBase * flare, z0 = Math.sin(a0) * rBase * flare;
    const x1 = Math.cos(a1) * rBase * flare, z1 = Math.sin(a1) * rBase * flare;
    const x = x0 + (x1 - x0) * frac;
    const z = z0 + (z1 - z0) * frac;
    // Concave Ming catenary roof profile + corner upturned kick
    const y = Math.pow(1.0 - s, 1.85) * height + lipT * lipT * upkick * (0.35 + 0.65 * cornerWeight) - (isBottom ? thick : 0);
    return [x, y, z];
  };

  // Top surface vertices: (rings + 1) * (totalCols + 1)
  const stride = totalCols + 1;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, false));
    }
  }
  const botOff = (rings + 1) * stride;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, true));
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < totalCols; c++) {
      const a = r * stride + c, b = a + 1;
      const d = (r + 1) * stride + c, e = d + 1;
      idx.push(a, b, e, a, e, d);
      const ba = botOff + a, bb = botOff + b, bd = botOff + d, be = botOff + e;
      idx.push(ba, be, bb, ba, bd, be);
    }
  }
  // Eave outer fascia closing lip (r = rings)
  for (let c = 0; c < totalCols; c++) {
    const t0 = rings * stride + c, t1 = t0 + 1;
    const b0 = botOff + t0, b1 = botOff + t1;
    idx.push(t0, t1, b1, t0, b1, b0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   5. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`) + INCENSE WISPS
   ============================================================================ */
export function buildMingBronzeCenser({
  bronzeMat,
  basaltMat,
  slateMat,
  stoneMat,
  censerInfo,
  interactables,
  maxAniso = 4
}) {
  const group = new THREE.Group();
  group.name = 'ZixiaoBronzeCenser';

  const bronzeMaps = makeMingBronzeCenserMaps(maxAniso);
  const castBronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeMaps.map,
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0xffffff,
    roughness: 0.70,
    metalness: 0.76,
    envMapIntensity: 0.78
  });
  const darkCastMat = new THREE.MeshStandardMaterial({
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0x4b3722,
    roughness: 0.54,
    metalness: 0.72,
    envMapIntensity: 0.45
  });

  // A. Sleek Low Octagonal Basalt-and-Gold Sumeru Altar Plinth (weathered stone top + hairline gold reveal!)
  const altarSquare = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.25, 2.76), stoneMat);
  altarSquare.position.set(0, -0.04, 0.16);
  altarSquare.receiveShadow = true;
  const altarTrim = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.032, 2.84), bronzeMat);
  altarTrim.position.set(0, 0.055, 0.16);
  const octBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.15, 8), basaltMat);
  octBase.rotation.y = Math.PI / 8;
  octBase.position.y = 0.15;
  octBase.castShadow = true;
  octBase.receiveShadow = true;
  const octWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.09, 8), slateMat);
  octWaist.rotation.y = Math.PI / 8;
  octWaist.position.y = 0.265;
  const octGold = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.015, 8, 8), bronzeMat);
  octGold.rotation.x = Math.PI / 2;
  octGold.rotation.z = Math.PI / 8;
  octGold.position.y = 0.315;
  group.add(altarSquare, altarTrim, octBase, octWaist, octGold);

  // B. 3 Sculpted Cabriole Tripod Legs (curved Ming S-scroll bronze legs + basalt foot pads!)
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const legPts = [
      new THREE.Vector3(ca * 0.46, 0.32, sa * 0.46),
      new THREE.Vector3(ca * 0.50, 0.46, sa * 0.50),
      new THREE.Vector3(ca * 0.44, 0.68, sa * 0.44),
      new THREE.Vector3(ca * 0.38, 0.86, sa * 0.38)
    ];
    const legMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(legPts), 14, 0.072, 10, false), darkCastMat);
    legMesh.castShadow = true;
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.08, 10), basaltMat);
    paw.position.set(ca * 0.46, 0.34, sa * 0.46);
    const kneeRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 14), bronzeMat);
    kneeRing.position.set(ca * 0.47, 0.62, sa * 0.47);
    kneeRing.rotation.x = Math.PI / 2;
    group.add(legMesh, paw, kneeRing);
  }

  // C. High-Resolution 48-Seg LatheGeometry Ming Bronze Cauldron (embossed 「紫霄宮」!)
  const latheProfile = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.28, 0.74),
    new THREE.Vector2(0.46, 0.84),
    new THREE.Vector2(0.55, 0.98),
    new THREE.Vector2(0.57, 1.12),
    new THREE.Vector2(0.53, 1.24),
    new THREE.Vector2(0.45, 1.32),
    new THREE.Vector2(0.43, 1.40),
    new THREE.Vector2(0.51, 1.46),
    new THREE.Vector2(0.49, 1.50),
    new THREE.Vector2(0.41, 1.48),
    new THREE.Vector2(0.39, 1.34)
  ];
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry(latheProfile, 48), castBronzeMat);
  cauldron.rotation.y = Math.PI * 0.5; // aligns 「紫霄宮」 inscription dead-center facing +Z plaza!
  cauldron.castShadow = true;
  cauldron.receiveShadow = true;
  const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.022, 10, 36), bronzeMat);
  mouthRing.rotation.x = Math.PI / 2;
  mouthRing.position.y = 1.485;
  const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.018, 8, 36), bronzeMat);
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = 1.22;
  group.add(cauldron, mouthRing, shoulderRing);

  // D. Twin Symmetrical Ming S-Curve Dragon-Ear Handles (双耳上扬卷云造型)
  for (const sd of [-1, 1]) {
    const earPts = [
      new THREE.Vector3(sd * 0.54, 1.06, 0),
      new THREE.Vector3(sd * 0.74, 1.12, 0),
      new THREE.Vector3(sd * 0.76, 1.36, 0),
      new THREE.Vector3(sd * 0.68, 1.54, 0),
      new THREE.Vector3(sd * 0.50, 1.46, 0)
    ];
    const ear = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(earPts), 18, 0.034, 8, false), darkCastMat);
    ear.castShadow = true;
    const earBoss = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bronzeMat);
    earBoss.position.set(sd * 0.74, 1.50, 0);
    group.add(ear, earBoss);
  }

  // E. Openwork Carved Pavilion Cage + Double-Tier Concave Curved Hexagonal Ming Pagoda Roof!
  // Miniature openwork balustrade ring above cauldron mouth
  const balRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingBot.rotation.x = Math.PI / 2; balRingBot.position.y = 1.53;
  const balRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingTop.rotation.x = Math.PI / 2; balRingTop.position.y = 1.66;
  group.add(balRingBot, balRingTop);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), darkCastMat);
    sp.position.set(Math.cos(a) * 0.41, 1.595, Math.sin(a) * 0.41);
    group.add(sp);
  }

  // 6 Main Openwork Pavilion Columns + Curved Hexagonal Lower Pagoda Roof (y = 1.98..2.22)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a), cz = Math.sin(a);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8), darkCastMat);
    col.position.set(cx * 0.38, 1.76, cz * 0.38);
    // Upturned gilded hip-ridge rib & miniature corner wind-bell on Tier 1 roof
    const ribPts = [
      new THREE.Vector3(cx * 0.24, 2.20, cz * 0.24),
      new THREE.Vector3(cx * 0.48, 2.05, cz * 0.48),
      new THREE.Vector3(cx * 0.72, 2.09, cz * 0.72)
    ];
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 8, 0.013, 6, false), bronzeMat);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), bronzeMat);
    bell.position.set(cx * 0.68, 1.97, cz * 0.68);
    group.add(col, rib, bell);
  }
  const roof1 = new THREE.Mesh(makeCurvedHexPagodaRoofGeo(0.24, 0.66, 0.24, 0.075, 0.028, 6), darkCastMat);
  roof1.position.y = 1.99;
  roof1.castShadow = true;
  group.add(roof1);

  // Tier 2 Openwork Lantern Drum + Upper Concave Curved Hexagonal Roof + Lotus Pearl Finial (total h ≈ 2.66m!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a), cz = Math.sin(a);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 6), darkCastMat);
    c2.position.set(cx * 0.21, 2.30, cz * 0.21);
    const rib2Pts = [
      new THREE.Vector3(cx * 0.08, 2.60, cz * 0.08),
      new THREE.Vector3(cx * 0.26, 2.46, cz * 0.26),
      new THREE.Vector3(cx * 0.45, 2.49, cz * 0.45)
    ];
    const rib2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib2Pts), 8, 0.010, 6, false), bronzeMat);
    group.add(c2, rib2);
  }
  const roof2 = new THREE.Mesh(makeCurvedHexPagodaRoofGeo(0.07, 0.41, 0.19, 0.062, 0.022, 6), darkCastMat);
  roof2.position.y = 2.42;
  roof2.castShadow = true;
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 12), bronzeMat);
  finialBase.position.y = 2.62;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), bronzeMat);
  finialOrb.scale.set(1.0, 1.45, 1.0);
  finialOrb.position.y = 2.71;
  group.add(roof2, finialBase, finialOrb);

  // F. Subtle Breathing Sandalwood Ember Bed glowing softly inside cauldron mouth
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float breath = 0.72 + 0.28 * sin(uTime * 1.65) + uBoost * 0.6;
        float glow = exp(-r * r * 2.8) * breath;
        vec3 col = mix(vec3(0.86, 0.30, 0.08), vec3(1.0, 0.74, 0.34), glow * 0.7);
        gl_FragColor = vec4(col, clamp(glow * 0.78, 0.0, 0.92));
      }
    `
  });
  const emberMesh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), emberMat);
  emberMesh.rotation.x = -Math.PI / 2;
  emberMesh.position.y = 1.44;
  group.add(emberMesh);

  // G. Delicate Calligraphic Sandalwood Incense Wisps (thin silken curling ribbons drifting right!)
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
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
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
        if (vUv.y <= 0.002 || vUv.y >= 0.998 || vUv.x <= 0.002 || vUv.x >= 0.998) discard;
        float y = clamp(vUv.y, 0.0001, 1.0);
        // Three sinuous curling calligraphic sandalwood smoke tendrils drifting organically across the breeze!
        float drift = pow(y, 1.45) * 0.34;
        float s1 = sin(y * 8.4 - uTime * 1.15) * (0.045 + 0.16 * y) + drift;
        float s2 = cos(y * 6.5 - uTime * 0.92 + 1.5) * (0.038 + 0.18 * y) + drift * 0.78 - 0.06;
        float s3 = sin(y * 11.2 - uTime * 1.40 + 2.8) * (0.025 + 0.12 * y) + drift * 1.12 + 0.05;
        float w1 = mix(0.012, 0.095, pow(y, 0.95));
        float w2 = mix(0.014, 0.115, pow(y, 0.90));
        float w3 = mix(0.010, 0.075, pow(y, 0.85));
        float n = fbm(vec2(vUv.x * 5.2 + s1 * 2.4, y * 6.0 - uTime * 0.56));
        float d1 = (vUv.x - 0.44 - s1) / max(w1, 0.006);
        float d2 = (vUv.x - 0.48 - s2) / max(w2, 0.006);
        float d3 = (vUv.x - 0.40 - s3) / max(w3, 0.006);
        float f1 = exp(-(d1 * d1));
        float f2 = exp(-(d2 * d2)) * 0.68;
        float f3 = exp(-(d3 * d3)) * 0.45;
        float core = (f1 + f2 + f3) * smoothstep(0.18, 0.85, n);
        float edgeX = smoothstep(0.02, 0.18, vUv.x) * smoothstep(0.02, 0.18, 1.0 - vUv.x);
        float vertFade = smoothstep(0.02, 0.22, y) * (1.0 - smoothstep(0.45, 0.98, y));
        float alpha = core * edgeX * vertFade * (0.14 + 0.28 * uBoost) * uOpacity;
        if (!(alpha >= 0.005)) discard;
        vec3 col = mix(vec3(0.84, 0.89, 0.94), vec3(1.0, 0.92, 0.76), 0.34 + 0.48 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const wispA = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.1), incenseMat);
  wispA.position.set(0.28, 3.65, 0);
  wispA.renderOrder = 5;
  const wispB = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.1), incenseMat);
  wispB.position.set(0.28, 3.65, 0);
  wispB.rotation.y = Math.PI * 0.42;
  wispB.renderOrder = 5;
  group.add(wispA, wispB);

  // Invisible click hitbox for bronze censer (引香祈福!)
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.96, 2.85, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 1.45;
  hitMesh.userData = { kind: 'zixiao_censer', info: censerInfo };
  group.add(hitMesh);
  if (Array.isArray(interactables)) interactables.push(hitMesh);

  return { group, incenseMat, emberMat, hitMesh };
}

/* ============================================================================
   6. MINIMALIST ARCHITECTURAL MING COURTYARD BOLLARD LANTERN (极简铜框宫灯)
      Matches v7-acts34.js luxury minimalism — ZERO Roblox cone hats!
   ============================================================================ */
export function buildMingCourtyardLantern({ darkBronzeMat, bronzeMat, basaltMat, amberMat }) {
  const grp = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.38), basaltMat);
  plinth.position.y = 0.07;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), darkBronzeMat);
  stem.position.y = 0.52;
  stem.castShadow = true;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.036, 0.26), bronzeMat);
  tray.position.y = 0.92;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), amberMat);
  core.position.y = 1.075;
  // 4 slender vertical bronze corner mullions framing the warm paper core
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.30, 0.022), darkBronzeMat);
      m.position.set(sx * 0.095, 1.075, sz * 0.095);
      grp.add(m);
    }
  }
  const capLower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.32), darkBronzeMat);
  capLower.position.y = 1.235;
  const capUpper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.22), darkBronzeMat);
  capUpper.position.y = 1.268;
  const capFinial = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.08), bronzeMat);
  capFinial.position.y = 1.295;
  grp.add(plinth, stem, tray, core, capLower, capUpper, capFinial);
  return grp;
}

/* ============================================================================
   7. OPEN-AIR EAST & WEST MING CLOISTER COLONNADE WINGS (东西配殿通透游廊)
   ============================================================================ */
export function buildMingCloisterWings({
  plazaGroup,
  TERRACE2_Y,
  wingLen,
  wingMidZ,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat
}) {
  const { redWallMat, slateWallMat, stoneMat, bronzeMat, timberMat, redPillarMat, glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo } = materials;
  // Terminate cloister wings cleanly at z = -84.3, flush in front of the 3-tier Sumeru terrace (z = -85.45)!
  const cloisterZList = [-69.6, -74.5, -79.4, -84.3];

  for (const sd of [-1, 1]) {
    const sideDeck = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.36, wingLen + 0.7), stoneMat);
    sideDeck.position.set(sd * 11.30, TERRACE2_Y - 0.14, wingMidZ);
    sideDeck.receiveShadow = true;
    // Sleek bluestone deck apron seating the terrace cleanly onto the sculpted Blender floating cliff island below!
    const retain = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.38, wingLen + 0.7), basaltMat);
    retain.position.set(sd * 11.35, TERRACE2_Y - 0.32, wingMidZ);
    plazaGroup.add(sideDeck, retain);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, wingLen + 0.25), basaltMat);
    curb.position.set(sd * 7.22, TERRACE2_Y + 0.05, wingMidZ);
    curb.receiveShadow = true;
    const curbGold = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, wingLen + 0.2), bronzeMat);
    curbGold.position.set(sd * 7.03, TERRACE2_Y + 0.125, wingMidZ);
    plazaGroup.add(curb, curbGold);

    for (const lz of [-72.6, -83.8]) {
      const lan = buildMingCourtyardLantern({ darkBronzeMat, bronzeMat, basaltMat, amberMat: amberLanternMat });
      lan.position.set(sd * 7.82, TERRACE2_Y + 0.04, lz);
      plazaGroup.add(lan);
    }

    const clX = sd * 13.55;
    const clLen = 15.8;
    const clMidZ = -76.95;
    const stylobate = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, clLen + 0.6), slateWallMat);
    stylobate.position.set(sd * 14.35, TERRACE2_Y + 0.12, clMidZ);
    stylobate.receiveShadow = true;
    const dadoBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, clLen), basaltMat);
    dadoBase.position.set(clX, TERRACE2_Y + 0.34, clMidZ);
    const dadoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, clLen), carvedBalMat);
    dadoPanel.position.set(clX, TERRACE2_Y + 0.64, clMidZ);
    const dadoCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, clLen), basaltMat);
    dadoCap.position.set(clX, TERRACE2_Y + 0.88, clMidZ);
    plazaGroup.add(stylobate, dadoBase, dadoPanel, dadoCap);

    for (const cz of cloisterZList) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.28, 14), basaltMat);
      plinth.position.set(clX, TERRACE2_Y + 0.38, cz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.146, 3.68, 16), redPillarMat || redWallMat);
      col.position.set(clX, TERRACE2_Y + 2.34, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.08, 14), bronzeMat);
      collar.position.set(clX, TERRACE2_Y + 4.16, cz);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.15, 0.28), timberMat);
      bracket.position.set(clX - sd * 0.12, TERRACE2_Y + 4.26, cz);
      plazaGroup.add(plinth, col, collar, bracket);
    }

    const clBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, clLen + 0.4), timberMat);
    clBeam.position.set(clX, TERRACE2_Y + 4.44, clMidZ);
    clBeam.castShadow = true;
    const clGold = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, clLen + 0.4), bronzeMat);
    clGold.position.set(clX - sd * 0.20, TERRACE2_Y + 4.02, clMidZ);
    plazaGroup.add(clBeam, clGold);

    if (typeof makeMingCurvedEaveGeo === 'function') {
      const eaveIn = new THREE.Mesh(makeMingCurvedEaveGeo(clLen + 0.96, 1.88, 0.66, 0.08, 0.095, -sd), glazedEaveMats || glazedTileMat);
      eaveIn.position.set(clX + sd * 0.18, TERRACE2_Y + 4.56, clMidZ);
      eaveIn.castShadow = true;
      eaveIn.receiveShadow = true;
      const eaveOut = new THREE.Mesh(makeMingCurvedEaveGeo(clLen + 0.96, 1.15, 0.66, 0.06, 0.095, sd), glazedEaveMats || glazedTileMat);
      eaveOut.position.set(clX + sd * 0.18, TERRACE2_Y + 4.56, clMidZ);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, clLen + 1.04), bronzeMat);
      ridge.position.set(clX + sd * 0.18, TERRACE2_Y + 5.26, clMidZ);
      plazaGroup.add(eaveIn, eaveOut, ridge);
    }
  }
}
