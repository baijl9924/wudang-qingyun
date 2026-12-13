/**
 * Wudang Shichen Postcard — Reusable 2D Canvas Drawing Primitives
 * (Gold-foil gradients, brocade & Xuan paper tiles, palace window path, corner fret,
 *  clouds, Xuanwu watermark, collector cachets, imperial vermilion seal, gold lead seal,
 *  vertical East Asian typography, perforated photo stamp, circular postmark, Qinglv landscape)
 */

import {
  CLOUD_WONDER_META,
  LACQUER_PALETTES,
  V7_MOTIFS,
  FONT_SERIF,
  FONT_SANS,
  ensureArtworkImage
} from './shichen-data.js?v=3';
import { makeRng, hashString } from './daoist-calendar.js?v=3';

// --- Metallic Gold-Foil Linear Gradient Helper ---
export function makeGoldFoilGradient(ctx, x0, y0, x1, y1, pal) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, pal.goldMid);
  g.addColorStop(0.28, pal.goldLight);
  g.addColorStop(0.54, pal.goldMid);
  g.addColorStop(0.78, pal.goldDeep);
  g.addColorStop(1.0, pal.goldLight);
  return g;
}

// --- Cached Imperial Gold Brocade Damask Tile ---
const brocadeCache = new Map();
export function getBrocadeTile(palId) {
  if (brocadeCache.has(palId)) return brocadeCache.get(palId);
  const pal = LACQUER_PALETTES[palId] || LACQUER_PALETTES.crimson;
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const c = tile.getContext('2d');

  c.strokeStyle = 'rgba(255, 240, 200, 0.028)';
  c.lineWidth = 0.6;
  for (let i = 0; i < 128; i += 4) {
    c.beginPath(); c.moveTo(0, i); c.lineTo(128, i); c.stroke();
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.stroke();
  }

  c.strokeStyle = pal.brocadeGold;
  c.lineWidth = 1.05;
  const drawMotif = (cx, cy) => {
    c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, 17, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - 13);
    c.quadraticCurveTo(cx + 5, cy - 5, cx + 13, cy);
    c.quadraticCurveTo(cx + 5, cy + 5, cx, cy + 13);
    c.quadraticCurveTo(cx - 5, cy + 5, cx - 13, cy);
    c.quadraticCurveTo(cx - 5, cy - 5, cx, cy - 13);
    c.stroke();
    c.fillStyle = pal.brocadeGold;
    c.beginPath(); c.arc(cx, cy, 2.1, 0, Math.PI * 2); c.fill();
  };
  drawMotif(64, 64);
  drawMotif(0, 0); drawMotif(128, 0); drawMotif(0, 128); drawMotif(128, 128);

  c.strokeStyle = 'rgba(235, 198, 122, 0.08)';
  c.beginPath();
  c.moveTo(24, 64); c.lineTo(40, 64); c.moveTo(88, 64); c.lineTo(104, 64);
  c.moveTo(64, 24); c.lineTo(64, 40); c.moveTo(64, 88); c.lineTo(64, 104);
  c.stroke();

  brocadeCache.set(palId, tile);
  return tile;
}

// --- Cached Luminous Xuan Gold-Fleck Paper Tile for Back ---
const backPaperCache = new Map();
export function getBackPaperTile(palId) {
  if (backPaperCache.has(palId)) return backPaperCache.get(palId);
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const tctx = tile.getContext('2d');
  const rnd = makeRng(hashString(palId) ^ 0x89f1);

  const imgData = tctx.createImageData(256, 256);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = rnd();
    const alpha = v > 0.70 ? Math.floor((v - 0.70) * 38) : 0;
    d[i] = 128; d[i + 1] = 114; d[i + 2] = 92; d[i + 3] = alpha;
  }
  tctx.putImageData(imgData, 0, 0);

  tctx.strokeStyle = 'rgba(138, 112, 74, 0.032)';
  tctx.lineWidth = 0.7;
  for (let y = 0; y < 256; y += 8) {
    tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(256, y); tctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const w = 1.2 + rnd() * 3.0, h = 0.9 + rnd() * 2.2;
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

export function tracePalaceWindowPath(ctx, x, y, w, h, cut) {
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

export function drawCornerFret(ctx, cx, cy, sx, sy, size, strokeStyle, lw) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(0, size); ctx.lineTo(0, 0); ctx.lineTo(size, 0);
  ctx.moveTo(size * 0.24, size * 0.76); ctx.lineTo(size * 0.24, size * 0.24);
  ctx.lineTo(size * 0.76, size * 0.24); ctx.lineTo(size * 0.76, size * 0.48);
  ctx.lineTo(size * 0.48, size * 0.48); ctx.lineTo(size * 0.48, size * 0.76);
  ctx.stroke();
  ctx.restore();
}

export function drawAuspiciousCloud(ctx, cx, cy, w, strokeStyle, lw) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.48, cy + w * 0.08);
  ctx.bezierCurveTo(cx - w * 0.42, cy - w * 0.08, cx - w * 0.26, cy - w * 0.06, cx - w * 0.20, cy + w * 0.02);
  ctx.bezierCurveTo(cx - w * 0.14, cy - w * 0.18, cx + w * 0.14, cy - w * 0.18, cx + w * 0.20, cy + w * 0.02);
  ctx.bezierCurveTo(cx + w * 0.26, cy - w * 0.06, cx + w * 0.42, cy - w * 0.08, cx + w * 0.48, cy + w * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.30, cy + w * 0.10);
  ctx.quadraticCurveTo(cx, cy + w * 0.02, cx + w * 0.30, cy + w * 0.10);
  ctx.stroke();
  ctx.restore();
}

// Pure Canvas 2D Xuanwu Water-Fire Subtle Paper Watermark (玄武水火既济鎏金暗纹)
export function drawXuanwuWatermark(ctx, cx, cy, r, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = pal.goldDeep;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = Math.max(1.2, r * 0.015);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer celestial compass halo + Northern 7-mansion star ticks
  ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();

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
  ctx.bezierCurveTo(r * 0.64, -r * 0.04, r * 0.44, -r * 0.44, r * 0.10, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.18, -r * 0.50, -r * 0.26, -r * 0.22, -r * 0.06, -r * 0.16);
  ctx.bezierCurveTo(r * 0.12, -r * 0.10, -r * 0.16, -r * 0.38, -r * 0.42, -r * 0.20);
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

// Unlocked Cloud-Sea IP Collector Cachets (太极拨云 / 福鼠临崖 / 玄武既济)
export function drawCloudWonderCachets(ctx, startX, cy, sc, unlockedIds) {
  if (!Array.isArray(unlockedIds) || !unlockedIds.length) return;
  const r = Math.round(31 * sc);
  const gap = Math.round(74 * sc);
  unlockedIds.slice(0, 3).forEach((id, idx) => {
    const meta = CLOUD_WONDER_META[id];
    if (!meta) return;
    const cx = startX + idx * gap;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((idx - 1) * 0.07);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.84;
    ctx.strokeStyle = meta.color;
    ctx.fillStyle = meta.color;
    ctx.lineWidth = Math.max(1.3, 1.5 * sc);

    // Double vintage postal cachet ring
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 0.85 * sc);
    ctx.beginPath(); ctx.arc(0, 0, r - Math.round(3.5 * sc), 0, Math.PI * 2); ctx.stroke();

    // Minimalist vector emblem in upper half of cachet
    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
    ctx.lineCap = 'round';
    if (id === 'feishu_nanyan') {
      // Gliding flying squirrel silhouette (winged diamond + curled tail!)
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.36, -r * 0.30, r * 0.40, -r * 0.04);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.06, 0, r * 0.08);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.06, -r * 0.40, -r * 0.04);
      ctx.quadraticCurveTo(-r * 0.36, -r * 0.30, 0, -r * 0.46);
      ctx.stroke();
    } else if (id === 'taiji_cloud') {
      const tr = r * 0.25;
      ctx.beginPath(); ctx.arc(0, -r * 0.22, tr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.22 - tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, -r * 0.22 + tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, true);
      ctx.stroke();
    } else {
      // Xuanwu star-arc + carapace curve
      ctx.beginPath();
      ctx.arc(0, -r * 0.06, r * 0.30, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      for (const [sx, sy] of [[-r * 0.22, -r * 0.38], [0, -r * 0.46], [r * 0.22, -r * 0.38]]) {
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.3, 1.5 * sc), 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.font = `700 ${Math.round(10.5 * sc)}px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.label, 0, r * 0.36);
    ctx.restore();
  });
}

// 朱砂白文方印（阴文：朱红印底 + 浅色/留白文字，符合传统篆刻白文规制）
export function drawImperialSeal(ctx, x, y, size, ch, pal, seed = 42, onDark = false) {
  const charClean = String(ch || '道').trim().slice(0, 1) || '道';
  const rnd = makeRng((seed >>> 0) ^ charClean.charCodeAt(0) * 9973);
  const px = Math.max(96, Math.ceil(size * 2.2));
  const off = document.createElement('canvas');
  off.width = px;
  off.height = px;
  const octx = off.getContext('2d');
  const pad = px * 0.055;
  const inner = px - pad * 2;
  const sealBg = onDark ? '#A5291E' : '#94281E';

  octx.save();
  octx.fillStyle = sealBg;
  octx.beginPath();
  const segs = 12;
  const jit = () => (rnd() - 0.5) * px * 0.018;
  octx.moveTo(pad + jit(), pad + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + (inner * i) / segs + jit(), pad + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + inner + jit(), pad + (inner * i) / segs + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + inner - (inner * i) / segs + jit(), pad + inner + jit());
  for (let i = 1; i < segs; i++) octx.lineTo(pad + jit(), pad + inner - (inner * i) / segs + jit());
  octx.closePath();
  octx.fill();

  const bPad = px * 0.135;
  if (onDark) {
    octx.strokeStyle = '#F9E6B3';
    octx.lineWidth = Math.max(2.2, px * 0.030);
    octx.strokeRect(bPad, bPad, px - bPad * 2, px - bPad * 2);
    octx.fillStyle = '#FDF2D2';
    octx.font = `700 ${Math.round(px * 0.54)}px ${FONT_SERIF}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(charClean, px * 0.5, px * 0.535);
  } else {
    octx.globalCompositeOperation = 'destination-out';
    octx.strokeStyle = 'rgba(0,0,0,0.92)';
    octx.lineWidth = Math.max(2, px * 0.026);
    octx.strokeRect(bPad, bPad, px - bPad * 2, px - bPad * 2);
    octx.fillStyle = 'rgba(0,0,0,0.97)';
    octx.font = `700 ${Math.round(px * 0.54)}px ${FONT_SERIF}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(charClean, px * 0.5, px * 0.535);
    for (let i = 0; i < 46; i++) {
      const sx = pad + rnd() * inner, sy = pad + rnd() * inner;
      octx.fillStyle = `rgba(0,0,0,${(0.14 + rnd() * 0.36).toFixed(2)})`;
      octx.beginPath(); octx.arc(sx, sy, (0.007 + rnd() * 0.018) * px, 0, Math.PI * 2); octx.fill();
    }
  }
  octx.restore();

  ctx.save();
  ctx.translate(x + size * 0.5, y + size * 0.5);
  if (onDark) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = size * 0.16;
    ctx.shadowOffsetY = size * 0.06;
    ctx.drawImage(off, -size * 0.5, -size * 0.5, size, size);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.2, size * 0.025);
    ctx.strokeRect(-size * 0.53, -size * 0.53, size * 1.06, size * 1.06);
  } else {
    ctx.rotate((rnd() - 0.5) * 0.04);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(off, -size * 0.5, -size * 0.5, size, size);
  }
  ctx.restore();
}

export function drawGoldLeadSeal(ctx, cx, cy, w, h, text, pal) {
  const chars = Array.from(String(text || '太和')).slice(0, 2);
  ctx.save();
  ctx.translate(cx, cy);
  const g = makeGoldFoilGradient(ctx, -w * 0.5, -h * 0.5, w * 0.5, h * 0.5, pal);
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(1.4, w * 0.085);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, w * 0.46);
  } else {
    const x = -w * 0.5, y = -h * 0.5, r = Math.min(w * 0.46, w * 0.5, h * 0.5);
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.fillStyle = g;
  ctx.font = `700 ${Math.round(w * 0.52)}px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chars[0] || '太', 0, -h * 0.19);
  ctx.fillText(chars[1] || '和', 0, h * 0.21);
  ctx.restore();
}

const VERT_PUNCT_TOP_RIGHT = new Set(['，', '。', '、', '；', '：', '！', '？']);
const VERT_PUNCT_ROTATE = new Set(['「', '」', '『', '』', '《', '》', '（', '）', '—', '…']);

export function drawVerticalText(ctx, text, cx, topY, stepY) {
  const chars = Array.from(String(text || ''));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const y = topY + idx * stepY;
    if (VERT_PUNCT_TOP_RIGHT.has(ch)) {
      // Authentic traditional East Asian vertical typography: place commas & periods in upper-right cell corner!
      ctx.fillText(ch, cx + stepY * 0.28, y - stepY * 0.22);
    } else if (VERT_PUNCT_ROTATE.has(ch)) {
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(ch, cx, y);
    }
  });
  return topY + chars.length * stepY;
}

export function drawColorPhotoStamp(ctx, sx, sy, sw, sh, stamp, onAsyncReady) {
  ctx.save();
  ctx.shadowColor = 'rgba(24, 18, 12, 0.26)';
  ctx.shadowBlur = Math.max(6, sw * 0.075);
  ctx.shadowOffsetX = Math.max(1, sw * 0.015);
  ctx.shadowOffsetY = Math.max(3, sw * 0.028);

  const scale = 2;
  const cw = Math.ceil(sw * scale);
  const ch = Math.ceil(sh * scale);
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const octx = off.getContext('2d');

  octx.fillStyle = '#FCF7EC';
  octx.fillRect(0, 0, cw, ch);

  const pad = Math.round(cw * 0.082);
  const ix = pad, iy = pad, iw = cw - pad * 2, ih = ch - pad * 2;

  octx.save();
  octx.beginPath();
  octx.rect(ix, iy, iw, ih);
  octx.clip();

  octx.fillStyle = stamp.bandColor;
  octx.fillRect(ix, iy, iw, ih);

  const img = stamp.img ? ensureArtworkImage(stamp.img, onAsyncReady) : null;
  if (img) {
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const [cx, cy, cwR, chR] = stamp.crop || [0.05, 0.05, 0.9, 0.9];
    const srcW = nw * cwR, srcH = nh * chR;
    const dstH = ih * 0.77;
    const srcAR = srcW / srcH, dstAR = iw / dstH;
    let fx = nw * cx, fy = nh * cy, fw = srcW, fh = srcH;
    if (srcAR > dstAR) { fw = srcH * dstAR; fx += (srcW - fw) * 0.5; }
    else { fh = srcW / dstAR; fy += (srcH - fh) * 0.5; }
    octx.filter = 'contrast(1.10) saturate(1.18)';
    octx.drawImage(img, fx, fy, fw, fh, ix, iy, iw, dstH);
    octx.filter = 'none';

    const tg = octx.createLinearGradient(ix, iy, ix, iy + ih * 0.22);
    tg.addColorStop(0, 'rgba(18, 14, 10, 0.48)');
    tg.addColorStop(1, 'rgba(18, 14, 10, 0)');
    octx.fillStyle = tg;
    octx.fillRect(ix, iy, iw, ih * 0.22);
  }

  octx.fillStyle = stamp.bandColor;
  octx.fillRect(ix, iy + ih * 0.76, iw, ih * 0.24);

  octx.strokeStyle = stamp.goldColor;
  octx.lineWidth = Math.max(1.8, cw * 0.008);
  octx.strokeRect(ix + 5, iy + 5, iw - 10, ih - 10);

  octx.fillStyle = '#FCF7EC';
  octx.font = `600 ${Math.round(cw * 0.088)}px ${FONT_SERIF}`;
  octx.textAlign = 'left';
  octx.textBaseline = 'bottom';
  octx.fillText(stamp.name, ix + iw * 0.08, iy + ih * 0.945);

  octx.fillStyle = stamp.goldColor;
  octx.font = `600 ${Math.round(cw * 0.068)}px ${FONT_SERIF}`;
  octx.textAlign = 'right';
  octx.fillText(stamp.value, ix + iw * 0.92, iy + ih * 0.945);

  octx.fillStyle = 'rgba(255, 248, 232, 0.95)';
  octx.font = `500 ${Math.round(cw * 0.056)}px ${FONT_SERIF}`;
  octx.textAlign = 'left';
  octx.textBaseline = 'top';
  octx.fillText('武当邮驿 · 仙山', ix + iw * 0.08, iy + ih * 0.06);

  octx.restore();

  octx.globalCompositeOperation = 'destination-out';
  const toothR = cw * 0.028;
  const stepX = cw / 10, stepY = ch / 12;
  for (let i = 1; i < 10; i++) {
    octx.beginPath(); octx.arc(i * stepX, 0, toothR, 0, Math.PI * 2); octx.fill();
    octx.beginPath(); octx.arc(i * stepX, ch, toothR, 0, Math.PI * 2); octx.fill();
  }
  for (let j = 1; j < 12; j++) {
    octx.beginPath(); octx.arc(0, j * stepY, toothR, 0, Math.PI * 2); octx.fill();
    octx.beginPath(); octx.arc(cw, j * stepY, toothR, 0, Math.PI * 2); octx.fill();
  }

  ctx.drawImage(off, sx, sy, sw, sh);
  ctx.restore();
}

export function drawCircularPostmark(ctx, cx, cy, radius, config, pal, seed) {
  const daoist = config.daoist;
  const ed = config.motif || config.edition || V7_MOTIFS[0];
  const rnd = makeRng((seed || 101) ^ 0x3b81);
  const tilt = config.postmarkTilt ?? -0.17;

  const bufW = Math.ceil(radius * 4.4);
  const bufH = Math.ceil(radius * 2.7);
  const off = document.createElement('canvas');
  off.width = bufW;
  off.height = bufH;
  const octx = off.getContext('2d');
  const ox = radius * 1.32;
  const oy = bufH * 0.5;
  const ink = pal.id === 'crimson' ? 'rgba(130, 34, 26, 0.84)' : 'rgba(26, 52, 62, 0.84)';

  octx.save();
  octx.strokeStyle = ink;
  octx.fillStyle = ink;

  octx.lineWidth = Math.max(2.3, radius * 0.042);
  octx.beginPath(); octx.arc(ox, oy, radius, 0, Math.PI * 2); octx.stroke();

  octx.lineWidth = Math.max(1.0, radius * 0.017);
  octx.beginPath(); octx.arc(ox, oy, radius * 0.89, 0, Math.PI * 2); octx.stroke();

  const railY = radius * 0.255;
  const railX = Math.sqrt(Math.max(0, (radius * 0.88) ** 2 - railY ** 2));
  octx.lineWidth = Math.max(1.2, radius * 0.02);
  octx.beginPath();
  octx.moveTo(ox - railX, oy - railY); octx.lineTo(ox + railX, oy - railY);
  octx.moveTo(ox - railX, oy + railY); octx.lineTo(ox + railX, oy + railY);
  octx.stroke();

  const topChars = Array.from('中国·湖北武当山');
  octx.font = `600 ${Math.round(radius * 0.165)}px ${FONT_SERIF}`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  const topSpan = Math.PI * 0.64;
  topChars.forEach((ch, idx) => {
    const a = -Math.PI / 2 - topSpan / 2 + (topSpan * idx) / (topChars.length - 1);
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a + Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  const botChars = Array.from(`ALT ${ed.alt}M·${daoist.hexChar}`);
  octx.font = `600 ${Math.round(radius * 0.134)}px ${FONT_SANS}`;
  const botSpan = Math.PI * 0.54;
  botChars.forEach((ch, idx) => {
    const a = Math.PI / 2 + botSpan / 2 - (botSpan * idx) / (botChars.length - 1);
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a - Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  octx.font = `700 ${Math.round(radius * 0.128)}px ${FONT_SERIF}`;
  octx.fillText(`${daoist.shortBand}·${daoist.shichenHalf}第${daoist.ke100Num}刻`, ox, oy - radius * 0.058, radius * 1.16);
  octx.font = `500 ${Math.round(radius * 0.112)}px ${FONT_SANS}`;
  octx.fillText(`${daoist.isoDateStr}·${daoist.breathText}`, ox, oy + radius * 0.115, radius * 1.16);

  octx.lineWidth = Math.max(1.3, radius * 0.023);
  const waveStart = ox + radius * 1.08;
  const waveLen = radius * 1.66;
  [-0.34, 0, 0.34].forEach((offsetFrac) => {
    const baseY = oy + offsetFrac * radius;
    octx.beginPath();
    for (let x = 0; x <= waveLen; x += 3) {
      const y = baseY + Math.sin((x / waveLen) * Math.PI * 4.2) * radius * 0.085;
      if (x === 0) octx.moveTo(waveStart + x, y); else octx.lineTo(waveStart + x, y);
    }
    octx.stroke();
  });

  octx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 110; i++) {
    const gx = rnd() * bufW, gy = rnd() * bufH;
    octx.fillStyle = `rgba(0,0,0,${(0.12 + rnd() * 0.34).toFixed(2)})`;
    octx.beginPath(); octx.arc(gx, gy, 0.7 + rnd() * (radius * 0.020), 0, Math.PI * 2); octx.fill();
  }
  octx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(off, -ox, -oy);
  ctx.restore();
}

export function drawQinglvGoldLandscape(ctx, W, H, pal, sc) {
  ctx.save();
  const clipM = Math.round(32 * sc);
  ctx.beginPath();
  ctx.rect(clipM, H * 0.58, W - clipM * 2, H - clipM - H * 0.58);
  ctx.clip();

  const drawPeakLayer = (pts, topCol, botCol, goldRimAlpha, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const minY = Math.min(...pts.map((p) => p[1]));
    const grad = ctx.createLinearGradient(0, minY, 0, H - clipM);
    grad.addColorStop(0, topCol);
    grad.addColorStop(0.68, botCol);
    grad.addColorStop(1, 'rgba(249, 243, 230, 0.05)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(pts[0][0], H);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [nx, ny] = pts[i];
      ctx.quadraticCurveTo(px, py, (px + nx) * 0.5, (py + ny) * 0.5);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.lineTo(last[0], H);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = goldRimAlpha;
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.1, 1.5 * sc);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [nx, ny] = pts[i];
      ctx.quadraticCurveTo(px, py, (px + nx) * 0.5, (py + ny) * 0.5);
    }
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
    ctx.restore();
  };

  drawPeakLayer(
    [
      [0, H * 0.89], [W * 0.14, H * 0.78], [W * 0.28, H * 0.85], [W * 0.45, H * 0.76],
      [W * 0.62, H * 0.82], [W * 0.76, H * 0.68], [W * 0.87, H * 0.74], [W, H * 0.83]
    ],
    pal.qinglvPeak1, pal.qinglvPeak2, 0.45, 0.24
  );
  drawPeakLayer(
    [
      [0, H * 0.93], [W * 0.10, H * 0.84], [W * 0.24, H * 0.89], [W * 0.40, H * 0.83],
      [W * 0.56, H * 0.88], [W * 0.71, H * 0.75], [W * 0.84, H * 0.79], [W * 0.93, H * 0.73], [W, H * 0.86]
    ],
    pal.qinglvPeak2, pal.qinglvPeak3, 0.65, 0.30
  );
  drawPeakLayer(
    [
      [0, H * 0.96], [W * 0.22, H * 0.90], [W * 0.52, H * 0.92],
      [W * 0.74, H * 0.84], [W * 0.90, H * 0.88], [W, H * 0.94]
    ],
    pal.qinglvPeak3, '#D4B06A', 0.55, 0.22
  );

  const gx = W * 0.762, gy = H * 0.708;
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

const WRAP_NO_HEAD = new Set(['，', '。', '、', '；', '：', '！', '？', '”', '’', '》', '）']);
const WRAP_NO_TAIL = new Set(['“', '‘', '《', '（']);

export function wrapCharsToLines(ctx, text, maxW, maxLines = 4) {
  const lines = [];
  let cur = '';
  for (const ch of Array.from(String(text || ''))) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      const chars = Array.from(cur);
      if ((WRAP_NO_HEAD.has(ch) || WRAP_NO_TAIL.has(chars[chars.length - 1])) && chars.length > 1) {
        let carry = chars.pop();
        while (chars.length > 1 && (WRAP_NO_HEAD.has(carry[0]) || WRAP_NO_TAIL.has(chars[chars.length - 1]))) {
          carry = chars.pop() + carry;
        }
        lines.push(chars.join(''));
        cur = carry + ch;
      } else {
        lines.push(cur);
        cur = ch;
      }
      if (lines.length >= maxLines) return lines;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}
