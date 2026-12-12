/**
 * Wudang V9 「武当云海时辰笺 · 宫墙鎏金双面明信片」 Engine (Production Main-Site Edition)
 *
 * Visual & Craft Notes:
 * - Vivid real Wudang Mountain photography (Wikimedia Commons CC BY-SA / CC BY with explicit attribution on back)
 * - 4 Destined Imperial Lacquer & Gold-Brocade Editions automatically matched to visitor's longest 3D dwell scene:
 *     * Act 1 (600m  太子坡) -> 宫墙朱红漆金 · 《九曲丹壁》
 *     * Act 2 (780m  紫霄宫) -> 紫霄孔雀青釉 · 《紫霄福地》
 *     * Act 3 (1050m 南岩宫) -> 松石青绿描金 · 《南岩云崖》
 *     * Act 4 (1612m 天柱金顶) -> 玄墨鎏金御笺 · 《天柱金顶》
 * - Front (1440×960, 3:2): Imperial lacquer damask brocade + triple gold-foil chamfered palace window +
 *   embossed metallic gold-foil vertical plaque + oval gold lead seal + carved vermilion intaglio seal (朱砂白文方印)
 * - Back (1440×960, 3:2): Matching imperial trim + Qinglv mineral-pigment mountain-and-gold landscape +
 *   5-column Zhu-si-lan vertical Kaiti flower-letter + real Wudang postal code (442714) + full-color
 *   real-photo perforated commemorative stamp + rotated circular Wudang Shichen postmark (《黄帝内经》昼夜百刻制 · 1刻=135息)
 * - Exports:
 *     * 'postcard' / 'flatlay' (1200×1600): Dual-sided studio desk flatlay PNG (social sharing hero)
 *     * 'wallpaper'            (1080×1920): 9:16 imperial lacquer & gold lockscreen (clean top 27% clock zone)
 */

import {
  CURATED_SEAL_CHARS,
  CLOUD_WONDER_META,
  LACQUER_PALETTES,
  V7_MOTIFS,
  POSTCARD_STAMPS,
  FONT_SERIF,
  FONT_KAI,
  FONT_SANS,
  ensureArtworkImage,
  snapshotShichenConfig,
  getRequiredExportArtworks,
  getShichenMissingAssetHint,
  waitForShichenExportAssets,
  preloadShichenArtworks
} from './shichen/shichen-data.js?v=3';
import {
  computeDaoistTimestamp,
  resolveShichenDestiny,
  getCardSeed
} from './shichen/daoist-calendar.js?v=3';
import {
  makeGoldFoilGradient,
  getBrocadeTile,
  getBackPaperTile,
  tracePalaceWindowPath,
  drawCornerFret,
  drawAuspiciousCloud,
  drawXuanwuWatermark,
  drawCloudWonderCachets,
  drawImperialSeal,
  drawGoldLeadSeal,
  drawVerticalText,
  drawColorPhotoStamp,
  drawCircularPostmark,
  drawQinglvGoldLandscape,
  wrapCharsToLines
} from './shichen/canvas-primitives.js?v=3';

export {
  CURATED_SEAL_CHARS,
  CLOUD_WONDER_META,
  LACQUER_PALETTES,
  V7_MOTIFS,
  POSTCARD_STAMPS,
  ensureArtworkImage,
  snapshotShichenConfig,
  getRequiredExportArtworks,
  getShichenMissingAssetHint,
  waitForShichenExportAssets,
  preloadShichenArtworks,
  computeDaoistTimestamp,
  resolveShichenDestiny
};

/* ============================================================================
   1. RENDER FRONT SIDE (正面 · 宫墙漆金织锦 + 烫金雕花宫窗 + 实拍武当彩色大片)
   ============================================================================ */
export function renderPostcardFront(canvas, config, onAsyncReady = null) {
  if (!canvas || !config) return null;
  if (canvas.width !== 1440) canvas.width = 1440;
  if (canvas.height !== 960) canvas.height = 960;
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const sc = W / 1440;

  const bg = ctx.createRadialGradient(W * 0.34, H * 0.38, W * 0.06, W * 0.52, H * 0.50, W * 0.82);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(0.58, pal.bgMid);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const pat = ctx.createPattern(getBrocadeTile(pal.id), 'repeat');
  if (pat) {
    ctx.save(); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  const m = Math.round(30 * sc);
  const goldGrad = makeGoldFoilGradient(ctx, 0, 0, W, H, pal);
  ctx.save();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2.0, 2.6 * sc);
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  const m2 = m + Math.round(10 * sc);
  ctx.strokeStyle = 'rgba(235, 198, 122, 0.45)';
  ctx.lineWidth = Math.max(1.0, 1.1 * sc);
  ctx.strokeRect(m2, m2, W - m2 * 2, H - m2 * 2);

  const fSize = Math.round(44 * sc);
  const fOff = m + Math.round(14 * sc);
  drawCornerFret(ctx, fOff, fOff, 1, 1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, W - fOff, fOff, -1, 1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, fOff, H - fOff, 1, -1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, W - fOff, H - fOff, -1, -1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  ctx.restore();

  const wx = m + Math.round(42 * sc);
  const wy = m + Math.round(44 * sc);
  const ww = Math.round(W * 0.678);
  const wh = H - m * 2 - Math.round(112 * sc);
  const wCut = Math.round(44 * sc);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.56)';
  ctx.shadowBlur = Math.round(28 * sc);
  ctx.shadowOffsetY = Math.round(10 * sc);
  tracePalaceWindowPath(ctx, wx - Math.round(10 * sc), wy - Math.round(10 * sc), ww + Math.round(20 * sc), wh + Math.round(20 * sc), wCut + Math.round(4 * sc));
  ctx.fillStyle = pal.bgBot;
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.clip();

  const srcImg = ed.img ? ensureArtworkImage(ed.img, onAsyncReady) : null;
  if (srcImg) {
    const iw = srcImg.naturalWidth || srcImg.width || 1;
    const ih = srcImg.naturalHeight || srcImg.height || 1;
    const [cx, cy, cwR, chR] = ed.crop || [0, 0, 1, 1];
    const sx = iw * cx, sy = ih * cy, sw = iw * cwR, sh = ih * chR;
    const srcAR = sw / sh, dstAR = ww / wh;
    let fx = sx, fy = sy, fw = sw, fh = sh;
    if (srcAR > dstAR) { fw = sh * dstAR; fx = sx + (sw - fw) * 0.5; }
    else { fh = sw / dstAR; fy = sy + (sh - fh) * 0.5; }
    ctx.filter = 'contrast(1.08) saturate(1.18)';
    ctx.drawImage(srcImg, fx, fy, fw, fh, wx, wy, ww, wh);
    ctx.filter = 'none';

    const glow = ctx.createRadialGradient(wx + ww * 0.32, wy + wh * 0.22, ww * 0.05, wx + ww * 0.5, wy + wh * 0.5, ww * 0.72);
    glow.addColorStop(0, 'rgba(255, 232, 178, 0.14)');
    glow.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
    glow.addColorStop(1, 'rgba(10, 8, 6, 0.34)');
    ctx.fillStyle = glow;
    ctx.fillRect(wx, wy, ww, wh);
  } else {
    ctx.fillStyle = '#18202A';
    ctx.fillRect(wx, wy, ww, wh);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.lineWidth = Math.round(14 * sc);
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  const winGold = makeGoldFoilGradient(ctx, wx, wy, wx + ww, wy + wh, pal);
  ctx.strokeStyle = winGold;
  ctx.lineWidth = Math.max(2.6, 3.4 * sc);
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 242, 200, 0.62)';
  ctx.lineWidth = Math.max(1.1, 1.4 * sc);
  tracePalaceWindowPath(ctx, wx - Math.round(9 * sc), wy - Math.round(9 * sc), ww + Math.round(18 * sc), wh + Math.round(18 * sc), wCut + Math.round(3 * sc));
  ctx.stroke();
  ctx.restore();

  const capY = wy + wh + Math.round(38 * sc);
  ctx.save();
  ctx.fillStyle = 'rgba(246, 224, 170, 0.84)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`大岳太和 · 太极武当  ｜  ${ed.placeTag}`, wx + Math.round(28 * sc), capY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(246, 224, 170, 0.68)';
  ctx.fillText(`ALT ${ed.alt}M  ·  ${ed.coords}`, wx + ww - Math.round(14 * sc), capY);
  ctx.restore();

  const rLeft = wx + ww + Math.round(36 * sc);
  const rRight = W - m - Math.round(32 * sc);
  const rCx = (rLeft + rRight) * 0.5;

  ctx.save();
  const haloY = wy + Math.round(230 * sc);
  const haloR = Math.round(132 * sc);
  ctx.strokeStyle = 'rgba(235, 198, 122, 0.22)';
  ctx.lineWidth = Math.max(1, 1.3 * sc);
  ctx.beginPath(); ctx.arc(rCx, haloY, haloR, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([4 * sc, 5 * sc]);
  ctx.beginPath(); ctx.arc(rCx, haloY, haloR - Math.round(11 * sc), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const cartW = Math.round(88 * sc);
  const cartH = Math.round(310 * sc);
  const cartX = rCx - cartW * 0.5;
  const cartY = wy + Math.round(52 * sc);
  const plaqueGold = makeGoldFoilGradient(ctx, cartX, cartY, cartX + cartW, cartY + cartH, pal);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.50)';
  ctx.shadowBlur = Math.round(22 * sc);
  ctx.shadowOffsetY = Math.round(8 * sc);
  ctx.fillStyle = pal.bgBot;
  ctx.fillRect(cartX, cartY, cartW, cartH);
  ctx.restore();

  ctx.save();
  const innerGlow = ctx.createLinearGradient(cartX, cartY, cartX + cartW, cartY + cartH);
  innerGlow.addColorStop(0, 'rgba(255, 240, 196, 0.14)');
  innerGlow.addColorStop(0.5, 'rgba(212, 175, 106, 0.04)');
  innerGlow.addColorStop(1, 'rgba(255, 240, 196, 0.10)');
  ctx.fillStyle = innerGlow;
  ctx.fillRect(cartX, cartY, cartW, cartH);

  ctx.strokeStyle = plaqueGold;
  ctx.lineWidth = Math.max(2.2, 2.8 * sc);
  ctx.strokeRect(cartX, cartY, cartW, cartH);
  ctx.strokeStyle = 'rgba(255, 243, 204, 0.55)';
  ctx.lineWidth = Math.max(0.9, 1.1 * sc);
  ctx.strokeRect(cartX + Math.round(7 * sc), cartY + Math.round(7 * sc), cartW - Math.round(14 * sc), cartH - Math.round(14 * sc));

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = Math.round(6 * sc);
  ctx.shadowOffsetY = Math.round(2.5 * sc);
  ctx.fillStyle = plaqueGold;
  ctx.font = `700 ${Math.round(48 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.verticalTitle, cartX + cartW * 0.5, cartY + Math.round(62 * sc), Math.round(62 * sc));
  ctx.restore();

  drawGoldLeadSeal(ctx, cartX + cartW + Math.round(32 * sc), cartY + Math.round(32 * sc), Math.round(28 * sc), Math.round(58 * sc), ed.leadSeal, pal);
  ctx.save();
  ctx.fillStyle = 'rgba(248, 228, 176, 0.78)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.eraYear, cartX + cartW + Math.round(32 * sc), cartY + Math.round(88 * sc), Math.round(22 * sc));

  const subX = cartX - Math.round(34 * sc);
  ctx.fillStyle = 'rgba(252, 240, 212, 0.85)';
  ctx.font = `400 ${Math.round(16.5 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.verticalSub, subX, cartY + Math.round(28 * sc), Math.round(24 * sc));

  ctx.fillStyle = pal.goldMid;
  ctx.font = `500 ${Math.round(14 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, `${daoist.ganzhiYear}${daoist.solarTerm}${daoist.shichenHalf}第${daoist.ke100Num}刻`, subX, cartY + Math.round(256 * sc), Math.round(21 * sc));
  ctx.restore();

  const sealSize = Math.round(88 * sc);
  const sealX = rCx - sealSize * 0.5;
  const sealY = wy + wh - sealSize - Math.round(34 * sc);
  drawAuspiciousCloud(ctx, rCx, sealY - Math.round(44 * sc), Math.round(108 * sc), plaqueGold, Math.max(1.4, 1.8 * sc));
  drawImperialSeal(ctx, sealX, sealY, sealSize, config.sealChar || ed.hexChar, pal, seed, true);

  ctx.save();
  ctx.fillStyle = 'rgba(246, 224, 170, 0.84)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${ed.mountainTitle}典藏印`, rCx, sealY + sealSize + Math.round(30 * sc));
  ctx.restore();

  return { sealBox: { x: sealX, y: sealY, size: sealSize }, fingerprintHex: seed.toString(16).toUpperCase().padStart(8, '0') };
}

/* ============================================================================
   2. RENDER BACK SIDE (背面 · 漆金包边 + 千里江山青绿描金 + 5栏朱丝栏花笺 + 真彩齿孔邮票)
   ============================================================================ */
export function renderPostcardBack(canvas, config, onAsyncReady = null) {
  if (!canvas || !config) return null;
  if (canvas.width !== 1440) canvas.width = 1440;
  if (canvas.height !== 960) canvas.height = 960;
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const stamp = POSTCARD_STAMPS[config.stampId || ed.stampId] || POSTCARD_STAMPS.jinding_gold;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const sc = W / 1440;

  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, pal.backTint);
  bg.addColorStop(1, pal.backTintBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const bPat = ctx.createPattern(getBackPaperTile(pal.id), 'repeat');
  if (bPat) {
    ctx.save(); ctx.fillStyle = bPat; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  drawQinglvGoldLandscape(ctx, W, H, pal, sc);

  const trim = Math.round(14 * sc);
  ctx.save();
  ctx.strokeStyle = pal.trimColor;
  ctx.lineWidth = trim * 2;
  ctx.strokeRect(0, 0, W, H);

  const m = Math.round(30 * sc);
  const goldGrad = makeGoldFoilGradient(ctx, m, m, W - m, H - m, pal);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(1.5, 2.0 * sc);
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  const cf = Math.round(28 * sc);
  drawCornerFret(ctx, m + Math.round(7 * sc), m + Math.round(7 * sc), 1, 1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, W - m - Math.round(7 * sc), m + Math.round(7 * sc), -1, 1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, m + Math.round(7 * sc), H - m - Math.round(7 * sc), 1, -1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, W - m - Math.round(7 * sc), H - m - Math.round(7 * sc), -1, -1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));

  const zipX = m + Math.round(44 * sc);
  const zipY = m + Math.round(34 * sc);
  const boxW = Math.round(38 * sc);
  const boxH = Math.round(44 * sc);
  const boxGap = Math.round(10 * sc);
  ['4', '4', '2', '7', '1', '4'].forEach((d, idx) => {
    const bx = zipX + idx * (boxW + boxGap);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
    ctx.fillRect(bx, zipY, boxW, boxH);
    ctx.strokeStyle = 'rgba(148, 40, 30, 0.56)';
    ctx.lineWidth = Math.max(1.3, 1.6 * sc);
    ctx.strokeRect(bx, zipY, boxW, boxH);
    ctx.fillStyle = '#8E261C';
    ctx.font = `700 ${Math.round(23 * sc)}px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d, bx + boxW * 0.5, zipY + boxH * 0.54);
  });

  ctx.fillStyle = '#6B6256';
  ctx.font = `500 ${Math.round(13.5 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('武当山时辰纪念笺  ·  湖北十堰', zipX, zipY + boxH + Math.round(25 * sc));

  const midX = Math.round(W * 0.538);
  const divTop = m + Math.round(48 * sc);
  const divBot = H - m - Math.round(62 * sc);
  const divMidY = (divTop + divBot) * 0.5;
  const medR = Math.round(13 * sc);

  ctx.strokeStyle = 'rgba(166, 130, 64, 0.42)';
  ctx.lineWidth = Math.max(1.1, 1.3 * sc);
  ctx.beginPath();
  ctx.moveTo(midX, divTop); ctx.lineTo(midX, divMidY - medR - Math.round(14 * sc));
  ctx.moveTo(midX, divMidY + medR + Math.round(14 * sc)); ctx.lineTo(midX, divBot);
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = pal.goldDeep;
  ctx.lineWidth = Math.max(1.3, 1.6 * sc);
  ctx.beginPath(); ctx.arc(midX, divMidY, medR, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, divMidY - medR * 0.5, medR * 0.5, -Math.PI / 2, Math.PI / 2);
  ctx.arc(midX, divMidY + medR * 0.5, medR * 0.5, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#6A5126';
  ctx.font = `600 ${Math.round(13 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('POSTCARD  ·  武当云海时辰笺', midX, m + Math.round(28 * sc));

  const fLeft = zipX;
  const fRight = midX - Math.round(44 * sc);
  const fW = fRight - fLeft;
  const fTop = zipY + boxH + Math.round(54 * sc);
  const fBot = H - m - Math.round(78 * sc);
  const fH = fBot - fTop;

  const colCount = 5;
  const colW = fW / colCount;

  ctx.fillStyle = 'rgba(252, 247, 238, 0.56)';
  ctx.fillRect(fLeft, fTop, fW, fH);

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 40, 30, 0.48)';
  ctx.lineWidth = Math.max(1.3, 1.6 * sc);
  ctx.strokeRect(fLeft, fTop, fW, fH);

  const railGap = Math.round(7 * sc);
  ctx.lineWidth = Math.max(0.8, 0.95 * sc);
  ctx.beginPath();
  ctx.moveTo(fLeft, fTop + railGap); ctx.lineTo(fRight, fTop + railGap);
  ctx.moveTo(fLeft, fBot - railGap); ctx.lineTo(fRight, fBot - railGap);
  for (let i = 1; i < colCount; i++) {
    const lx = fLeft + i * colW;
    ctx.moveTo(lx, fTop + railGap);
    ctx.lineTo(lx, fBot - railGap);
  }
  ctx.stroke();

  const fyX = fLeft + fW * 0.5;
  ctx.fillStyle = 'rgba(148, 40, 30, 0.56)';
  ctx.beginPath();
  ctx.moveTo(fyX - 20 * sc, fTop); ctx.lineTo(fyX + 20 * sc, fTop);
  ctx.lineTo(fyX + 12 * sc, fTop + railGap); ctx.lineTo(fyX - 12 * sc, fTop + railGap);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const rColX = fLeft + (colCount - 0.5) * colW;
  ctx.fillStyle = '#1C222B';
  ctx.font = `700 ${Math.round(31 * sc)}px ${FONT_KAI}`;
  drawVerticalText(ctx, ed.salutation, rColX, fTop + Math.round(62 * sc), Math.round(42 * sc));

  ctx.fillStyle = '#735520';
  ctx.font = `600 ${Math.round(16.5 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, `${daoist.ganzhiYear}${daoist.solarTerm}`, rColX, fBot - Math.round(146 * sc), Math.round(24 * sc));

  const NO_HEAD_PUNCT = new Set(['，', '。', '、', '；', '：', '！', '？', '”', '’', '》', '）']);
  const msgChars = Array.from(ed.letter.replace(/\s+/g, ''));
  const targetPerCol = Math.ceil(msgChars.length / 3);
  const stepV = Math.min(Math.round(38 * sc), Math.floor((fH - Math.round(92 * sc)) / Math.max(10, targetPerCol + 1)));

  ctx.fillStyle = '#242B34';
  ctx.font = `400 ${Math.round(29 * sc)}px ${FONT_KAI}`;
  let idx = 0;
  for (let col = colCount - 2; col >= 1 && idx < msgChars.length; col--) {
    const cx = fLeft + (col + 0.5) * colW;
    let end = Math.min(msgChars.length, idx + targetPerCol);
    if (end < msgChars.length && NO_HEAD_PUNCT.has(msgChars[end])) end = Math.min(msgChars.length, end + 1);
    drawVerticalText(ctx, msgChars.slice(idx, end).join(''), cx, fTop + Math.round(58 * sc), stepV);
    idx = end;
  }

  const lColX = fLeft + 0.5 * colW;
  const sealSize = Math.round(64 * sc);
  const sealBox = {
    x: lColX - sealSize * 0.5,
    y: fBot - railGap - sealSize - Math.round(22 * sc),
    size: sealSize
  };
  ctx.fillStyle = '#4A5058';
  ctx.font = `500 ${Math.round(23.5 * sc)}px ${FONT_KAI}`;
  const sigText = `${ed.mountainTitle}寄于武当`;
  const sigStep = Math.round(31 * sc);
  const sigTop = sealBox.y - Math.round(24 * sc) - (sigText.length - 1) * sigStep;
  drawVerticalText(ctx, sigText, lColX, Math.max(fTop + Math.round(52 * sc), sigTop), sigStep);
  drawImperialSeal(ctx, sealBox.x, sealBox.y, sealBox.size, config.sealChar || ed.hexChar, pal, seed, false);

  const stampW = Math.round(170 * sc);
  const stampH = Math.round(204 * sc);
  const stampX = W - m - Math.round(44 * sc) - stampW;
  const stampY = m + Math.round(34 * sc);
  drawColorPhotoStamp(ctx, stampX, stampY, stampW, stampH, stamp, onAsyncReady);

  const pmR = Math.round(78 * sc);
  const pmCx = stampX - Math.round(62 * sc);
  const pmCy = stampY + stampH - Math.round(64 * sc);
  drawCircularPostmark(ctx, pmCx, pmCy, pmR, config, pal, seed);

  const rLeft = midX + Math.round(46 * sc);
  const rRight = W - m - Math.round(44 * sc);
  const unlockedWonders = Array.isArray(config.unlockedWonders) ? config.unlockedWonders : [];
  const rTopY = stampY + stampH + Math.round((unlockedWonders.length ? 196 : 138) * sc);
  const rStep = Math.round((unlockedWonders.length ? 68 : 76) * sc);

  if (ed.id === 'jinding_dawn' || unlockedWonders.includes('xuanwu_summit')) {
    drawXuanwuWatermark(ctx, (rLeft + rRight) * 0.5 + Math.round(92 * sc), rTopY + Math.round(88 * sc), Math.round(112 * sc), pal);
  }
  if (unlockedWonders.length) {
    // Dedicated collector cachet row strictly below postmark/stamp with generous clearance above FROM header!
    drawCloudWonderCachets(ctx, rLeft + Math.round(38 * sc), stampY + stampH + Math.round(48 * sc), sc, unlockedWonders);
  }

  ctx.fillStyle = pal.accentColor;
  ctx.font = `700 ${Math.round(14.5 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('FROM  ·  湖北十堰武当山', rLeft, rTopY - Math.round(62 * sc));

  const postalLines = [
    { label: '此行驻足', text: `${ed.placeTag} · ALT ${ed.alt}M`, font: `700 ${Math.round(23 * sc)}px ${FONT_SERIF}`, color: '#1A2029' },
    { label: '四重纪时（武当 111°E 真太阳时 · 明百刻制 1刻=135息）', text: `${daoist.ganzhiYear}年 · ${daoist.solarTerm} · ${daoist.shichenHalf} · 百刻第${daoist.ke100Num}刻${daoist.breathText}`, font: `400 ${Math.round(18.5 * sc)}px ${FONT_SERIF}`, color: '#2B323C' },
    { label: '山赐雅号', text: `${ed.mountainTitle}  ｜  本卦 · ${ed.hexName}`, font: `400 ${Math.round(20.5 * sc)}px ${FONT_SERIF}`, color: '#2B323C' }
  ];

  postalLines.forEach((row, i) => {
    const ry = rTopY + i * rStep;
    ctx.strokeStyle = 'rgba(140, 112, 68, 0.34)';
    ctx.lineWidth = Math.max(0.9, 1.1 * sc);
    ctx.beginPath(); ctx.moveTo(rLeft, ry); ctx.lineTo(rRight, ry); ctx.stroke();

    ctx.fillStyle = '#5C5449';
    ctx.font = `500 ${Math.round(12.5 * sc)}px ${FONT_SANS}`;
    ctx.fillText(row.label, rLeft, ry - Math.round(40 * sc));

    ctx.fillStyle = row.color;
    ctx.font = row.font;
    ctx.fillText(row.text, rLeft, ry - Math.round(12 * sc));
  });

  const mottoY = rTopY + 3 * rStep - Math.round(4 * sc);
  drawAuspiciousCloud(ctx, rLeft + Math.round(36 * sc), mottoY - Math.round(2 * sc), Math.round(68 * sc), pal.goldDeep, Math.max(1.2, 1.5 * sc));
  ctx.fillStyle = '#4B4338';
  ctx.font = `500 ${Math.round(17.5 * sc)}px ${FONT_KAI}`;
  ctx.fillText('一轴青云道 · 步步见武当', rLeft + Math.round(80 * sc), mottoY + Math.round(6 * sc));

  const footY = H - m - Math.round(18 * sc);
  const fp = seed.toString(16).toUpperCase().padStart(8, '0');
  ctx.fillStyle = '#5C5449';
  ctx.font = `400 ${Math.round(13 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(`青云问道 · 数字武当文创  ｜  ${ed.photoCredit}`, zipX, footY);
  ctx.textAlign = 'right';
  ctx.fillText(`时辰印记 #${fp}`, rRight, footY);

  ctx.restore();
  return { sealBox, fingerprintHex: fp };
}

// Backwards-compatible alias
export function renderShichenCanvas(canvas, config, format = 'preview', onAsyncReady = null) {
  return format === 'back'
    ? renderPostcardBack(canvas, config, onAsyncReady)
    : renderPostcardFront(canvas, config, onAsyncReady);
}

/* ============================================================================
   3. EXPORTS ('postcard'/'flatlay' 1200×1600 dual-sided + 'wallpaper' 1080×1920)
   ============================================================================ */
export function renderShichenExport(config, format = 'postcard', { includeDataUrl = true } = {}) {
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const fp = seed.toString(16).toUpperCase().padStart(8, '0');

  if (format === 'wallpaper') {
    const W = 1080, H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.5, H * 0.72);
    bg.addColorStop(0, pal.bgTop);
    bg.addColorStop(0.6, pal.bgMid);
    bg.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const pat = ctx.createPattern(getBrocadeTile(pal.id), 'repeat');
    if (pat) { ctx.save(); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore(); }

    const m = 48;
    const goldG = makeGoldFoilGradient(ctx, m, m, W - m, H - m, pal);
    ctx.strokeStyle = goldG;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);

    const cf = 42;
    drawCornerFret(ctx, m + 12, m + 12, 1, 1, cf, goldG, 1.8);
    drawCornerFret(ctx, W - m - 12, m + 12, -1, 1, cf, goldG, 1.8);
    drawCornerFret(ctx, m + 12, H - m - 12, 1, -1, cf, goldG, 1.8);
    drawCornerFret(ctx, W - m - 12, H - m - 12, -1, -1, cf, goldG, 1.8);

    // 9:20 mobile lockscreen safe content corridor (1080×1920 centered fill crops to x ∈ [108, 972]; reserve margin for OS zoom -> [132, 948])
    const safeX = 132;
    const safeRight = W - safeX;
    const safeW = safeRight - safeX;

    ctx.fillStyle = 'rgba(248, 228, 176, 0.72)';
    ctx.font = `500 20px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText('大岳太和 · 太极武当', safeX, m + 54);
    ctx.textAlign = 'right';
    ctx.fillText(`ALT ${ed.alt}M`, safeRight, m + 54);

    const wx = safeX, wy = Math.round(H * 0.278), ww = safeW, wh = Math.round(ww * 0.78), wCut = 34;
    ctx.save();
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.clip();
    const img = ed.img ? ensureArtworkImage(ed.img) : null;
    if (img) {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const [cx, cy, cwR, chR] = ed.crop || [0, 0, 1, 1];
      const sx = iw * cx, sy = ih * cy, sw = iw * cwR, sh = ih * chR;
      const srcAR = sw / sh, dstAR = ww / wh;
      let fx = sx, fy = sy, fw = sw, fh = sh;
      if (srcAR > dstAR) { fw = sh * dstAR; fx = sx + (sw - fw) * 0.5; }
      else { fh = sw / dstAR; fy = sy + (sh - fh) * 0.5; }
      ctx.filter = 'contrast(1.08) saturate(1.18)';
      ctx.drawImage(img, fx, fy, fw, fh, wx, wy, ww, wh);
      ctx.filter = 'none';
    }
    ctx.restore();

    ctx.strokeStyle = goldG;
    ctx.lineWidth = 3.2;
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 243, 204, 0.52)';
    ctx.lineWidth = 1.2;
    tracePalaceWindowPath(ctx, wx - 8, wy - 8, ww + 16, wh + 16, wCut + 3);
    ctx.stroke();

    const cy = wy + wh + 78;
    ctx.fillStyle = pal.goldMid;
    ctx.font = `600 21px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${daoist.code} · ${ed.hexName}`, safeX, cy, safeW);

    ctx.fillStyle = goldG;
    ctx.font = `700 46px ${FONT_SERIF}`;
    ctx.fillText(ed.fullTitle, safeX, cy + 66, safeW);

    ctx.fillStyle = 'rgba(248, 232, 194, 0.64)';
    ctx.font = `400 19px ${FONT_SANS}`;
    ctx.fillText(`${ed.placeTag}  ·  ${ed.photoCredit}`, safeX, cy + 106, safeW);

    ctx.strokeStyle = 'rgba(235, 198, 122, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(safeX, cy + 134); ctx.lineTo(safeRight, cy + 134); ctx.stroke();

    const sealSize = 108;
    const sealOuterPad = Math.ceil(sealSize * 0.05); // Accounts for drawImperialSeal's 1.06x gold outer border + half stroke
    const sealX = safeRight - sealSize - sealOuterPad;
    const maxTextW = sealX - safeX - 30;
    ctx.fillStyle = '#F9F0DD';
    ctx.font = `400 30px ${FONT_KAI}`;
    const lines = wrapCharsToLines(ctx, `“${ed.letter}”`, maxTextW, 4);
    lines.forEach((ln, idx) => ctx.fillText(ln, safeX, cy + 190 + idx * 48));

    ctx.fillStyle = 'rgba(235, 198, 122, 0.85)';
    ctx.font = `500 22px ${FONT_KAI}`;
    ctx.fillText(`—— ${ed.mountainTitle} · 寄自武当云海`, safeX, cy + 190 + lines.length * 48 + 18, maxTextW);

    drawImperialSeal(ctx, sealX, cy + 164, sealSize, config.sealChar || ed.hexChar, pal, seed, true);

    const fy = H - m - 34;
    ctx.fillStyle = 'rgba(246, 224, 170, 0.56)';
    ctx.font = `400 17.5px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(`青云问道 · 武当云海时辰笺  ｜  ${daoist.isoDateStr} ${daoist.clockStr}`, safeX, fy, safeW - 140);
    ctx.textAlign = 'right';
    ctx.fillText(`#${fp}`, safeRight, fy);

    return {
      canvas,
      width: W, height: H, fingerprintHex: fp,
      filename: `武当鎏金锁屏壁纸_${daoist.ganzhiYear}_${ed.shortTitle}.png`,
      dataUrl: includeDataUrl ? canvas.toDataURL('image/png') : null
    };
  }

  // Default: 1200×1600 Dual-Sided Studio Flatlay PNG!
  const W = 1200, H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 90, W * 0.5, H * 0.5, H * 0.80);
  bg.addColorStop(0, '#222832');
  bg.addColorStop(0.56, '#131820');
  bg.addColorStop(1, '#090C11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = pal.goldMid;
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('青云问道 · 武当云海时辰笺', W * 0.5, 72);

  ctx.fillStyle = 'rgba(246, 241, 231, 0.58)';
  ctx.font = `400 15px ${FONT_SERIF}`;
  ctx.fillText(`${daoist.code}  ·  ${ed.shortTitle}`, W * 0.5, 104);

  const cardW = 972, cardH = 648;
  const frontBuf = document.createElement('canvas');
  frontBuf.width = 1440; frontBuf.height = 960;
  renderPostcardFront(frontBuf, config);

  const backBuf = document.createElement('canvas');
  backBuf.width = 1440; backBuf.height = 960;
  renderPostcardBack(backBuf, config);

  const layCard = (buf, cx, cy, angle) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 26;
    ctx.drawImage(buf, -cardW * 0.5, -cardH * 0.5, cardW, cardH);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(246, 224, 170, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
    ctx.restore();
  };

  layCard(frontBuf, W * 0.49, 488, -0.024);
  layCard(backBuf, W * 0.51, 1148, 0.020);
  frontBuf.width = frontBuf.height = 0;
  backBuf.width = backBuf.height = 0;

  ctx.fillStyle = 'rgba(246, 241, 231, 0.46)';
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`大岳太和 · 武当云海时辰笺  ｜  ${pal.name}`, W * 0.5, H - 40);

  return {
    canvas,
    width: W, height: H, fingerprintHex: fp,
    filename: `武当云海时辰笺_鎏金双面_${daoist.ganzhiYear}_${ed.shortTitle}.png`,
    dataUrl: includeDataUrl ? canvas.toDataURL('image/png') : null
  };
}
