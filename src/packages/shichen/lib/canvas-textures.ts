/**
 * Wudang Shichen Postcard — 2D Canvas Surface, Brocade/Xuan Paper Tiles & Decorative Geometry
 * (Offscreen canvas factory, cropped artwork blit, gold-foil gradients, damask brocade &
 *  Xuan paper caches, palace window path, Ming corner frets, clouds, Xuanwu watermark,
 *  and Qinglv mineral-pigment landscape)
 */

import { resolveLacquerPalette } from './shichen-data';
import { hashString, makeRng } from './daoist-calendar';
import type {
  Canvas2DContextLike,
  CanvasGradientLike,
  CanvasSurfaceLike,
  CropRect,
  GoldFoilPalette,
  LacquerPalette,
} from './types';

export function createOffscreenCanvas(
  width: number,
  height: number,
): { canvas: CanvasSurfaceLike; ctx: Canvas2DContextLike } | null {
  if (typeof document === 'undefined') return null;
  const canvas: CanvasSurfaceLike = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

export function drawCroppedArtworkImage(
  ctx: Canvas2DContextLike,
  img: HTMLImageElement,
  crop: CropRect | undefined,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filter = 'contrast(1.08) saturate(1.18)',
): void {
  const nw = img.naturalWidth || img.width || 1;
  const nh = img.naturalHeight || img.height || 1;
  const [cx, cy, cwR, chR] = crop ?? [0, 0, 1, 1];
  const sx = nw * cx;
  const sy = nh * cy;
  const sw = nw * cwR;
  const sh = nh * chR;
  const srcAR = sw / sh;
  const dstAR = dw / dh;
  let fx = sx;
  let fy = sy;
  let fw = sw;
  let fh = sh;
  if (srcAR > dstAR) {
    fw = sh * dstAR;
    fx = sx + (sw - fw) * 0.5;
  } else {
    fh = sw / dstAR;
    fy = sy + (sh - fh) * 0.5;
  }
  ctx.filter = filter;
  ctx.drawImage(img, fx, fy, fw, fh, dx, dy, dw, dh);
  ctx.filter = 'none';
}

// --- Metallic Gold-Foil Linear Gradient Helper ---
export function makeGoldFoilGradient(
  ctx: Canvas2DContextLike,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pal: GoldFoilPalette,
): CanvasGradientLike {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, pal.goldMid);
  g.addColorStop(0.28, pal.goldLight);
  g.addColorStop(0.54, pal.goldMid);
  g.addColorStop(0.78, pal.goldDeep);
  g.addColorStop(1.0, pal.goldLight);
  return g;
}

// --- Cached Imperial Gold Brocade Damask Tile ---
const brocadeCache = new Map<string, CanvasSurfaceLike>();

export function getBrocadeTile(palId: string): CanvasSurfaceLike | null {
  const cached = brocadeCache.get(palId);
  if (cached) return cached;

  const pal = resolveLacquerPalette(palId);
  const off = createOffscreenCanvas(128, 128);
  if (!off) return null;
  const { canvas: tile, ctx: c } = off;

  c.strokeStyle = 'rgba(255, 240, 200, 0.028)';
  c.lineWidth = 0.6;
  for (let i = 0; i < 128; i += 4) {
    c.beginPath();
    c.moveTo(0, i);
    c.lineTo(128, i);
    c.stroke();
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i, 128);
    c.stroke();
  }

  c.strokeStyle = pal.brocadeGold;
  c.lineWidth = 1.05;
  const drawMotif = (cx: number, cy: number) => {
    c.beginPath();
    c.arc(cx, cy, 24, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, 17, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - 13);
    c.quadraticCurveTo(cx + 5, cy - 5, cx + 13, cy);
    c.quadraticCurveTo(cx + 5, cy + 5, cx, cy + 13);
    c.quadraticCurveTo(cx - 5, cy + 5, cx - 13, cy);
    c.quadraticCurveTo(cx - 5, cy - 5, cx, cy - 13);
    c.stroke();
    c.fillStyle = pal.brocadeGold;
    c.beginPath();
    c.arc(cx, cy, 2.1, 0, Math.PI * 2);
    c.fill();
  };
  drawMotif(64, 64);
  drawMotif(0, 0);
  drawMotif(128, 0);
  drawMotif(0, 128);
  drawMotif(128, 128);

  c.strokeStyle = 'rgba(235, 198, 122, 0.08)';
  c.beginPath();
  c.moveTo(24, 64);
  c.lineTo(40, 64);
  c.moveTo(88, 64);
  c.lineTo(104, 64);
  c.moveTo(64, 24);
  c.lineTo(64, 40);
  c.moveTo(64, 88);
  c.lineTo(64, 104);
  c.stroke();

  brocadeCache.set(palId, tile);
  return tile;
}

// --- Cached Luminous Xuan Gold-Fleck Paper Tile for Back ---
const backPaperCache = new Map<string, CanvasSurfaceLike>();

export function getBackPaperTile(palId: string): CanvasSurfaceLike | null {
  const cached = backPaperCache.get(palId);
  if (cached) return cached;

  const off = createOffscreenCanvas(256, 256);
  if (!off) return null;
  const { canvas: tile, ctx: tctx } = off;
  const rnd = makeRng(hashString(palId) ^ 0x89f1);

  if (typeof tctx.createImageData === 'function' && typeof tctx.putImageData === 'function') {
    const imgData = tctx.createImageData(256, 256);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rnd();
      const alpha = v > 0.7 ? Math.floor((v - 0.7) * 38) : 0;
      d[i] = 128;
      d[i + 1] = 114;
      d[i + 2] = 92;
      d[i + 3] = alpha;
    }
    tctx.putImageData(imgData, 0, 0);
  }

  tctx.strokeStyle = 'rgba(138, 112, 74, 0.032)';
  tctx.lineWidth = 0.7;
  for (let y = 0; y < 256; y += 8) {
    tctx.beginPath();
    tctx.moveTo(0, y);
    tctx.lineTo(256, y);
    tctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const w = 1.2 + rnd() * 3.0;
    const h = 0.9 + rnd() * 2.2;
    tctx.save();
    tctx.translate(x, y);
    tctx.rotate(rnd() * Math.PI);
    tctx.fillStyle = 'rgba(208, 166, 82, 0.36)';
    tctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    tctx.restore();
  }

  backPaperCache.set(palId, tile);
  return tile;
}

export interface PostcardFrontLayout {
  readonly sc: number;
  readonly m: number;
  readonly m2: number;
  readonly fSize: number;
  readonly fOff: number;
  readonly wx: number;
  readonly wy: number;
  readonly ww: number;
  readonly wh: number;
  readonly wCut: number;
  readonly rLeft: number;
  readonly rRight: number;
  readonly rCx: number;
  readonly cartW: number;
  readonly cartH: number;
  readonly cartX: number;
  readonly cartY: number;
  readonly sealSize: number;
  readonly sealX: number;
  readonly sealY: number;
}

/**
 * Single source of truth for the 3:2 postcard front geometry (shared by the 2D Canvas
 * renderer and the 3D Vitrine foil roughness mask so specular zones never drift).
 */
export function computePostcardFrontLayout(W: number, H: number): PostcardFrontLayout {
  const sc = W / 1440;
  const m = Math.round(30 * sc);
  const m2 = m + Math.round(10 * sc);
  const fSize = Math.round(44 * sc);
  const fOff = m + Math.round(14 * sc);
  const wx = m + Math.round(42 * sc);
  const wy = m + Math.round(44 * sc);
  const ww = Math.round(W * 0.678);
  const wh = H - m * 2 - Math.round(112 * sc);
  const wCut = Math.round(44 * sc);
  const rLeft = wx + ww + Math.round(36 * sc);
  const rRight = W - m - Math.round(32 * sc);
  const rCx = (rLeft + rRight) * 0.5;
  const cartW = Math.round(88 * sc);
  const cartH = Math.round(310 * sc);
  const cartX = rCx - cartW * 0.5;
  const cartY = wy + Math.round(52 * sc);
  const sealSize = Math.round(88 * sc);
  const sealX = rCx - sealSize * 0.5;
  const sealY = wy + wh - sealSize - Math.round(34 * sc);
  return {
    sc,
    m,
    m2,
    fSize,
    fOff,
    wx,
    wy,
    ww,
    wh,
    wCut,
    rLeft,
    rRight,
    rCx,
    cartW,
    cartH,
    cartX,
    cartY,
    sealSize,
    sealX,
    sealY,
  };
}

export function tracePalaceWindowPath(
  ctx: Canvas2DContextLike,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.quadraticCurveTo(x + w - cut * 0.78, y + cut * 0.78, x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.quadraticCurveTo(x + w - cut * 0.78, y + h - cut * 0.78, x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.quadraticCurveTo(x + cut * 0.78, y + h - cut * 0.78, x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.quadraticCurveTo(x + cut * 0.78, y + cut * 0.78, x + cut, y);
  ctx.closePath();
}

export function drawCornerFret(
  ctx: Canvas2DContextLike,
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  size: number,
  strokeStyle: string | CanvasGradientLike | CanvasPattern,
  lw: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(size * 0.24, size * 0.76);
  ctx.lineTo(size * 0.24, size * 0.24);
  ctx.lineTo(size * 0.76, size * 0.24);
  ctx.lineTo(size * 0.76, size * 0.48);
  ctx.lineTo(size * 0.48, size * 0.48);
  ctx.lineTo(size * 0.48, size * 0.76);
  ctx.stroke();
  ctx.restore();
}

export function drawFourCornerFrets(
  ctx: Canvas2DContextLike,
  left: number,
  top: number,
  right: number,
  bottom: number,
  size: number,
  strokeStyle: string | CanvasGradientLike | CanvasPattern,
  lw: number,
): void {
  drawCornerFret(ctx, left, top, 1, 1, size, strokeStyle, lw);
  drawCornerFret(ctx, right, top, -1, 1, size, strokeStyle, lw);
  drawCornerFret(ctx, left, bottom, 1, -1, size, strokeStyle, lw);
  drawCornerFret(ctx, right, bottom, -1, -1, size, strokeStyle, lw);
}

export function drawAuspiciousCloud(
  ctx: Canvas2DContextLike,
  cx: number,
  cy: number,
  w: number,
  strokeStyle: string | CanvasGradientLike | CanvasPattern,
  lw: number,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.48, cy + w * 0.08);
  ctx.bezierCurveTo(
    cx - w * 0.42,
    cy - w * 0.08,
    cx - w * 0.26,
    cy - w * 0.06,
    cx - w * 0.2,
    cy + w * 0.02,
  );
  ctx.bezierCurveTo(
    cx - w * 0.14,
    cy - w * 0.18,
    cx + w * 0.14,
    cy - w * 0.18,
    cx + w * 0.2,
    cy + w * 0.02,
  );
  ctx.bezierCurveTo(
    cx + w * 0.26,
    cy - w * 0.06,
    cx + w * 0.42,
    cy - w * 0.08,
    cx + w * 0.48,
    cy + w * 0.08,
  );
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.3, cy + w * 0.1);
  ctx.quadraticCurveTo(cx, cy + w * 0.02, cx + w * 0.3, cy + w * 0.1);
  ctx.stroke();
  ctx.restore();
}

// Pure Canvas 2D Xuanwu Water-Fire Subtle Paper Watermark (玄武水火既济鎏金暗纹)
export function drawXuanwuWatermark(
  ctx: Canvas2DContextLike,
  cx: number,
  cy: number,
  r: number,
  pal: LacquerPalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = pal.goldDeep;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = Math.max(1.2, r * 0.015);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer celestial compass halo + Northern 7-mansion star ticks
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  // Domed tortoise carapace + hexagonal center scute
  ctx.beginPath();
  ctx.moveTo(-r * 0.46, r * 0.24);
  ctx.bezierCurveTo(-r * 0.36, -r * 0.34, r * 0.36, -r * 0.34, r * 0.46, r * 0.24);
  ctx.quadraticCurveTo(0, r * 0.38, -r * 0.46, r * 0.24);
  ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    const px = Math.cos(a) * r * 0.18;
    const py = r * 0.05 + Math.sin(a) * r * 0.14;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Coiling celestial serpent S-curve arching over shell
  ctx.beginPath();
  ctx.moveTo(r * 0.48, r * 0.18);
  ctx.bezierCurveTo(r * 0.64, -r * 0.04, r * 0.44, -r * 0.44, r * 0.1, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.18, -r * 0.5, -r * 0.26, -r * 0.22, -r * 0.06, -r * 0.16);
  ctx.bezierCurveTo(r * 0.12, -r * 0.1, -r * 0.16, -r * 0.38, -r * 0.42, -r * 0.2);
  ctx.stroke();

  // Subtle Bagua cardinal ticks
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
    ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    ctx.stroke();
  }
  ctx.restore();
}

function traceSmoothPeakCurve(
  ctx: Canvas2DContextLike,
  pts: readonly (readonly [number, number])[],
): void {
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return;
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    if (!prev || !curr) continue;
    ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + curr[0]) * 0.5, (prev[1] + curr[1]) * 0.5);
  }
  ctx.lineTo(last[0], last[1]);
}

export function drawQinglvGoldLandscape(
  ctx: Canvas2DContextLike,
  W: number,
  H: number,
  pal: LacquerPalette,
  sc: number,
): void {
  ctx.save();
  const clipM = Math.round(32 * sc);
  ctx.beginPath();
  ctx.rect(clipM, H * 0.58, W - clipM * 2, H - clipM - H * 0.58);
  ctx.clip();

  const drawPeakLayer = (
    pts: readonly (readonly [number, number])[],
    topCol: string,
    botCol: string,
    goldRimAlpha: number,
    alpha: number,
  ) => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (!first || !last) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    const minY = Math.min(...pts.map((p) => p[1]));
    const grad = ctx.createLinearGradient(0, minY, 0, H - clipM);
    grad.addColorStop(0, topCol);
    grad.addColorStop(0.68, botCol);
    grad.addColorStop(1, 'rgba(249, 243, 230, 0.05)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(first[0], H);
    traceSmoothPeakCurve(ctx, pts);
    ctx.lineTo(last[0], H);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = goldRimAlpha;
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.1, 1.5 * sc);
    ctx.beginPath();
    traceSmoothPeakCurve(ctx, pts);
    ctx.stroke();
    ctx.restore();
  };

  drawPeakLayer(
    [
      [0, H * 0.89],
      [W * 0.14, H * 0.78],
      [W * 0.28, H * 0.85],
      [W * 0.45, H * 0.76],
      [W * 0.62, H * 0.82],
      [W * 0.76, H * 0.68],
      [W * 0.87, H * 0.74],
      [W, H * 0.83],
    ],
    pal.qinglvPeak1,
    pal.qinglvPeak2,
    0.45,
    0.24,
  );
  drawPeakLayer(
    [
      [0, H * 0.93],
      [W * 0.1, H * 0.84],
      [W * 0.24, H * 0.89],
      [W * 0.4, H * 0.83],
      [W * 0.56, H * 0.88],
      [W * 0.71, H * 0.75],
      [W * 0.84, H * 0.79],
      [W * 0.93, H * 0.73],
      [W, H * 0.86],
    ],
    pal.qinglvPeak2,
    pal.qinglvPeak3,
    0.65,
    0.3,
  );
  drawPeakLayer(
    [
      [0, H * 0.96],
      [W * 0.22, H * 0.9],
      [W * 0.52, H * 0.92],
      [W * 0.74, H * 0.84],
      [W * 0.9, H * 0.88],
      [W, H * 0.94],
    ],
    pal.qinglvPeak3,
    '#D4B06A',
    0.55,
    0.22,
  );

  const gx = W * 0.762;
  const gy = H * 0.708;
  ctx.save();
  ctx.fillStyle = pal.goldDeep;
  ctx.globalAlpha = 0.68;
  ctx.beginPath();
  ctx.moveTo(gx - 22 * sc, gy + 6 * sc);
  ctx.quadraticCurveTo(gx, gy - 11 * sc, gx + 22 * sc, gy + 6 * sc);
  ctx.lineTo(gx + 15 * sc, gy + 12 * sc);
  ctx.lineTo(gx - 15 * sc, gy + 12 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(gx - 10 * sc, gy + 12 * sc, 20 * sc, 10 * sc);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.65)';
  ctx.lineWidth = Math.max(2, 3.2 * sc);
  ctx.beginPath();
  ctx.moveTo(W * 0.54, H * 0.845);
  ctx.bezierCurveTo(W * 0.65, H * 0.81, W * 0.76, H * 0.86, W * 0.92, H * 0.82);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
