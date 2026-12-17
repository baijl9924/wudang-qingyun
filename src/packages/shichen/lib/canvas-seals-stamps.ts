/**
 * Wudang Shichen Postcard — Seals, Collector Cachets, Perforated Photo Stamps,
 * Circular Postmarks & Vertical East Asian Typography Helpers
 */

import {
  CLOUD_WONDER_META,
  DEFAULT_MOTIF,
  FONT_DISPLAY,
  FONT_SANS,
  FONT_SEAL,
  FONT_SERIF,
  ensureArtworkImage,
  isCloudWonderId,
} from './shichen-data';
import { computeDaoistTimestamp, makeRng } from './daoist-calendar';
import {
  createOffscreenCanvas,
  drawCroppedArtworkImage,
  makeGoldFoilGradient,
} from './canvas-textures';
import type {
  Canvas2DContextLike,
  CanvasSurfaceLike,
  GoldFoilPalette,
  LacquerPalette,
  PostcardStamp,
  ShichenConfig,
} from './types';

interface CachedSealEntry {
  readonly canvas: CanvasSurfaceLike;
  readonly tilt: number;
}

const MAX_SEAL_CACHE = 24;
const imperialSealCache = new Map<string, CachedSealEntry>();

const MAX_STAMP_CACHE = 16;
const photoStampCache = new Map<string, CanvasSurfaceLike>();

/**
 * Offscreen seal/stamp canvases bake text glyphs, so they may only enter the
 * cache once the font they were painted with is actually loaded (WudangSeal
 * for the imperial seal, WudangSerif for the photo stamp — separate files
 * that load independently). The modal and 3D exhibit paint immediately and
 * redraw after `document.fonts.load(...)` resolves, and the export path
 * waits for the same fonts — caching the first (fallback-font) paint would
 * pin the wrong glyphs for the whole session, exports included.
 * When the Font Loading API is unavailable there is no later redraw to wait
 * for, so caching proceeds as before.
 */
function isSealFontReady(spec: string): boolean {
  try {
    if (typeof document === 'undefined' || typeof document.fonts?.check !== 'function') {
      return true;
    }
    return document.fonts.check(spec);
  } catch {
    return true;
  }
}

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T, limit: number): void {
  if (map.size >= limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

// Unlocked Cloud-Sea IP Collector Cachets (太极拨云 / 福鼠临崖 / 玄武既济)
export function drawCloudWonderCachets(
  ctx: Canvas2DContextLike,
  startX: number,
  cy: number,
  sc: number,
  unlockedIds: readonly string[],
): void {
  if (!Array.isArray(unlockedIds) || !unlockedIds.length) return;
  const r = Math.round(31 * sc);
  const gap = Math.round(74 * sc);
  unlockedIds.slice(0, 3).forEach((id, idx) => {
    if (!isCloudWonderId(id)) return;
    const meta = CLOUD_WONDER_META[id];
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
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 0.85 * sc);
    ctx.beginPath();
    ctx.arc(0, 0, r - Math.round(3.5 * sc), 0, Math.PI * 2);
    ctx.stroke();

    // Minimalist vector emblem in upper half of cachet
    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
    ctx.lineCap = 'round';
    if (id === 'feishu_nanyan') {
      // Gliding flying squirrel silhouette (winged diamond + tiny ear notches + curled S-tail)
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.36, -r * 0.3, r * 0.4, -r * 0.04);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.06, 0, r * 0.08);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.06, -r * 0.4, -r * 0.04);
      ctx.quadraticCurveTo(-r * 0.36, -r * 0.3, 0, -r * 0.46);
      // Tiny ear notches flanking the head
      ctx.moveTo(-r * 0.09, -r * 0.41);
      ctx.lineTo(-r * 0.15, -r * 0.54);
      ctx.lineTo(-r * 0.04, -r * 0.45);
      ctx.moveTo(r * 0.09, -r * 0.41);
      ctx.lineTo(r * 0.15, -r * 0.54);
      ctx.lineTo(r * 0.04, -r * 0.45);
      // Curled S-tail trailing beneath the right wing
      ctx.moveTo(0, r * 0.08);
      ctx.bezierCurveTo(r * 0.07, r * 0.17, r * 0.22, r * 0.16, r * 0.28, r * 0.08);
      ctx.bezierCurveTo(r * 0.33, r * 0.01, r * 0.26, -r * 0.03, r * 0.22, r * 0.03);
      ctx.stroke();
    } else if (id === 'taiji_cloud') {
      const tr = r * 0.25;
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, tr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.22 - tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, -r * 0.22 + tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, true);
      ctx.stroke();
    } else {
      // Xuanwu star-arc + carapace curve
      ctx.beginPath();
      ctx.arc(0, -r * 0.06, r * 0.3, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      const stars: readonly [number, number][] = [
        [-r * 0.22, -r * 0.38],
        [0, -r * 0.46],
        [r * 0.22, -r * 0.38],
      ];
      for (const [sx, sy] of stars) {
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.3, 1.5 * sc), 0, Math.PI * 2);
        ctx.fill();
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
export function drawImperialSeal(
  ctx: Canvas2DContextLike,
  x: number,
  y: number,
  size: number,
  ch: string,
  pal: LacquerPalette,
  seed = 42,
  onDark = false,
): void {
  const charClean =
    String(ch || '道')
      .trim()
      .slice(0, 1) || '道';
  const px = Math.max(96, Math.ceil(size * 2.2));
  const cacheKey = `${px}|${charClean}|${seed >>> 0}|${onDark ? 1 : 0}`;

  let entry = imperialSealCache.get(cacheKey);
  if (!entry) {
    const rnd = makeRng((seed >>> 0) ^ (charClean.charCodeAt(0) * 9973));
    const off = createOffscreenCanvas(px, px);
    if (!off) return;
    const { canvas: offCanvas, ctx: octx } = off;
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
    for (let i = 1; i <= segs; i++) {
      octx.lineTo(pad + inner + jit(), pad + (inner * i) / segs + jit());
    }
    for (let i = 1; i <= segs; i++) {
      octx.lineTo(pad + inner - (inner * i) / segs + jit(), pad + inner + jit());
    }
    for (let i = 1; i < segs; i++) {
      octx.lineTo(pad + jit(), pad + inner - (inner * i) / segs + jit());
    }
    octx.closePath();
    octx.fill();

    const bPad = px * 0.135;
    if (!onDark) {
      octx.globalCompositeOperation = 'destination-out';
    }
    octx.strokeStyle = onDark ? '#F9E6B3' : 'rgba(0,0,0,0.92)';
    octx.lineWidth = Math.max(onDark ? 2.2 : 2, px * (onDark ? 0.03 : 0.026));
    octx.strokeRect(bPad, bPad, px - bPad * 2, px - bPad * 2);
    octx.fillStyle = onDark ? '#FDF2D2' : 'rgba(0,0,0,0.97)';
    octx.font = `400 ${Math.round(px * 0.58)}px ${FONT_SEAL}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(charClean, px * 0.5, px * 0.52);
    if (!onDark) {
      for (let i = 0; i < 46; i++) {
        const sx = pad + rnd() * inner;
        const sy = pad + rnd() * inner;
        octx.fillStyle = `rgba(0,0,0,${(0.14 + rnd() * 0.36).toFixed(2)})`;
        octx.beginPath();
        octx.arc(sx, sy, (0.007 + rnd() * 0.018) * px, 0, Math.PI * 2);
        octx.fill();
      }
    }
    octx.restore();

    const tilt = onDark ? 0 : (rnd() - 0.5) * 0.04;
    entry = { canvas: offCanvas, tilt };
    if (isSealFontReady('400 48px "WudangSeal"')) {
      setBoundedCache(imperialSealCache, cacheKey, entry, MAX_SEAL_CACHE);
    }
  }

  ctx.save();
  ctx.translate(x + size * 0.5, y + size * 0.5);
  if (onDark) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = size * 0.16;
    ctx.shadowOffsetY = size * 0.06;
    ctx.drawImage(entry.canvas, -size * 0.5, -size * 0.5, size, size);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.2, size * 0.025);
    ctx.strokeRect(-size * 0.53, -size * 0.53, size * 1.06, size * 1.06);
  } else {
    ctx.rotate(entry.tilt);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(entry.canvas, -size * 0.5, -size * 0.5, size, size);
  }
  ctx.restore();
}

export function drawGoldLeadSeal(
  ctx: Canvas2DContextLike,
  cx: number,
  cy: number,
  w: number,
  h: number,
  text: string,
  pal: GoldFoilPalette,
): void {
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
    const x = -w * 0.5;
    const y = -h * 0.5;
    const r = Math.min(w * 0.46, w * 0.5, h * 0.5);
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.fillStyle = g;
  ctx.font = `400 ${Math.round(w * 0.56)}px ${FONT_SEAL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chars[0] ?? '太', 0, -h * 0.19);
  ctx.fillText(chars[1] ?? '和', 0, h * 0.2);
  ctx.restore();
}

const VERT_PUNCT_TOP_RIGHT = new Set(['，', '。', '、', '；', '：', '！', '？']);
const VERT_PUNCT_ROTATE = new Set(['「', '」', '『', '』', '《', '》', '（', '）', '—', '…']);

export function drawVerticalText(
  ctx: Canvas2DContextLike,
  text: string,
  cx: number,
  topY: number,
  stepY: number,
): number {
  const chars = Array.from(String(text || ''));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const y = topY + idx * stepY;
    if (VERT_PUNCT_TOP_RIGHT.has(ch)) {
      // Authentic traditional East Asian vertical typography: place commas & periods in upper-right cell corner.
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
  ctx.restore();
  return topY + chars.length * stepY;
}

export function drawColorPhotoStamp(
  ctx: Canvas2DContextLike,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  stamp: PostcardStamp,
  onAsyncReady: ((img: HTMLImageElement | null) => void) | null = null,
): void {
  const scale = 2;
  const cw = Math.ceil(sw * scale);
  const ch = Math.ceil(sh * scale);
  const img = stamp.img ? ensureArtworkImage(stamp.img, onAsyncReady) : null;
  const cacheKey = img ? `${cw}x${ch}|${stamp.id}|${stamp.name}|${stamp.value}` : '';
  let offCanvas = cacheKey ? photoStampCache.get(cacheKey) : undefined;

  if (!offCanvas) {
    const off = createOffscreenCanvas(cw, ch);
    if (!off) return;
    offCanvas = off.canvas;
    const octx = off.ctx;

    octx.fillStyle = '#FCF7EC';
    octx.fillRect(0, 0, cw, ch);

    const pad = Math.round(cw * 0.082);
    const ix = pad;
    const iy = pad;
    const iw = cw - pad * 2;
    const ih = ch - pad * 2;

    octx.save();
    octx.beginPath();
    octx.rect(ix, iy, iw, ih);
    octx.clip();

    octx.fillStyle = stamp.bandColor;
    octx.fillRect(ix, iy, iw, ih);

    if (img) {
      drawCroppedArtworkImage(
        octx,
        img,
        stamp.crop ?? [0.05, 0.05, 0.9, 0.9],
        ix,
        iy,
        iw,
        ih * 0.77,
        'contrast(1.10) saturate(1.18)',
      );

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
    const stepX = cw / 10;
    const stepY = ch / 12;
    for (let i = 1; i < 10; i++) {
      octx.beginPath();
      octx.arc(i * stepX, 0, toothR, 0, Math.PI * 2);
      octx.fill();
      octx.beginPath();
      octx.arc(i * stepX, ch, toothR, 0, Math.PI * 2);
      octx.fill();
    }
    for (let j = 1; j < 12; j++) {
      octx.beginPath();
      octx.arc(0, j * stepY, toothR, 0, Math.PI * 2);
      octx.fill();
      octx.beginPath();
      octx.arc(cw, j * stepY, toothR, 0, Math.PI * 2);
      octx.fill();
    }

    if (cacheKey && isSealFontReady('600 32px "WudangSerif"')) {
      setBoundedCache(photoStampCache, cacheKey, offCanvas, MAX_STAMP_CACHE);
    }
  }

  ctx.save();
  ctx.shadowColor = 'rgba(24, 18, 12, 0.26)';
  ctx.shadowBlur = Math.max(6, sw * 0.075);
  ctx.shadowOffsetX = Math.max(1, sw * 0.015);
  ctx.shadowOffsetY = Math.max(3, sw * 0.028);
  ctx.drawImage(offCanvas, sx, sy, sw, sh);
  ctx.restore();
}

export function drawCircularPostmark(
  ctx: Canvas2DContextLike,
  cx: number,
  cy: number,
  radius: number,
  config: ShichenConfig,
  pal: LacquerPalette,
  seed: number,
): void {
  const ed = config.motif ?? config.edition ?? DEFAULT_MOTIF;
  const daoist = config.daoist ?? computeDaoistTimestamp(new Date(), ed.hexChar);
  const rnd = makeRng((seed || 101) ^ 0x3b81);
  const tilt = config.postmarkTilt ?? -0.17;

  const bufW = Math.ceil(radius * 4.4);
  const bufH = Math.ceil(radius * 2.7);
  const off = createOffscreenCanvas(bufW, bufH);
  if (!off) return;
  const { canvas: offCanvas, ctx: octx } = off;
  const ox = radius * 1.32;
  const oy = bufH * 0.5;
  const ink = pal.id === 'crimson' ? 'rgba(130, 34, 26, 0.84)' : 'rgba(26, 52, 62, 0.84)';

  octx.save();
  octx.strokeStyle = ink;
  octx.fillStyle = ink;

  octx.lineWidth = Math.max(2.3, radius * 0.042);
  octx.beginPath();
  octx.arc(ox, oy, radius, 0, Math.PI * 2);
  octx.stroke();

  octx.lineWidth = Math.max(1.0, radius * 0.017);
  octx.beginPath();
  octx.arc(ox, oy, radius * 0.89, 0, Math.PI * 2);
  octx.stroke();

  const railY = radius * 0.255;
  const railX = Math.sqrt(Math.max(0, (radius * 0.88) ** 2 - railY ** 2));
  octx.lineWidth = Math.max(1.2, radius * 0.02);
  octx.beginPath();
  octx.moveTo(ox - railX, oy - railY);
  octx.lineTo(ox + railX, oy - railY);
  octx.moveTo(ox - railX, oy + railY);
  octx.lineTo(ox + railX, oy + railY);
  octx.stroke();

  const topChars = Array.from('中国·湖北武当山');
  octx.font = `600 ${Math.round(radius * 0.165)}px ${FONT_SERIF}`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  const topSpan = Math.PI * 0.64;
  topChars.forEach((ch, idx) => {
    const a = -Math.PI / 2 - topSpan / 2 + (topSpan * idx) / Math.max(1, topChars.length - 1);
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a + Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  const botChars = Array.from(`ALT ${ed.alt}M · ${daoist.hexChar}`);
  const botPx = Math.round(radius * 0.148);
  octx.font = `600 ${botPx}px ${FONT_DISPLAY}`;
  const botSpan = Math.PI * 0.58;
  const botWeights = botChars.map((ch) => {
    if (ch === ' ') return botPx * 0.34;
    if (ch === '·') return botPx * 0.52;
    const measured = octx.measureText(ch).width;
    return measured > 0 ? Math.max(botPx * 0.45, measured) : botPx * 0.72;
  });
  const botTotalW = botWeights.reduce((acc, w) => acc + w, 0) || 1;
  let botAcc = 0;
  botChars.forEach((ch, idx) => {
    const w = botWeights[idx] ?? botPx * 0.7;
    const frac = (botAcc + w * 0.5) / botTotalW;
    botAcc += w;
    const a = Math.PI / 2 + botSpan / 2 - botSpan * frac;
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a - Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  octx.font = `700 ${Math.round(radius * 0.128)}px ${FONT_SERIF}`;
  octx.fillText(
    `${daoist.shortBand}·${daoist.shichenHalf}第${daoist.ke100Num}刻`,
    ox,
    oy - radius * 0.058,
    radius * 1.16,
  );
  octx.font = `500 ${Math.round(radius * 0.112)}px ${FONT_SANS}`;
  octx.fillText(
    `${daoist.isoDateStr}·${daoist.breathText}`,
    ox,
    oy + radius * 0.115,
    radius * 1.16,
  );

  octx.lineWidth = Math.max(1.3, radius * 0.023);
  const waveStart = ox + radius * 1.08;
  const waveLen = radius * 1.66;
  [-0.34, 0, 0.34].forEach((offsetFrac) => {
    const baseY = oy + offsetFrac * radius;
    octx.beginPath();
    for (let x = 0; x <= waveLen; x += 3) {
      const y = baseY + Math.sin((x / waveLen) * Math.PI * 4.2) * radius * 0.085;
      if (x === 0) octx.moveTo(waveStart + x, y);
      else octx.lineTo(waveStart + x, y);
    }
    octx.stroke();
  });

  octx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 110; i++) {
    const gx = rnd() * bufW;
    const gy = rnd() * bufH;
    octx.fillStyle = `rgba(0,0,0,${(0.12 + rnd() * 0.34).toFixed(2)})`;
    octx.beginPath();
    octx.arc(gx, gy, 0.7 + rnd() * (radius * 0.02), 0, Math.PI * 2);
    octx.fill();
  }
  octx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(offCanvas, -ox, -oy);
  ctx.restore();
}

export const NO_HEAD_PUNCT: ReadonlySet<string> = new Set([
  '，',
  '。',
  '、',
  '；',
  '：',
  '！',
  '？',
  '”',
  '’',
  '」',
  '』',
  '》',
  '）',
]);
const WRAP_NO_TAIL = new Set(['“', '‘', '「', '『', '《', '（']);

export function wrapCharsToLines(
  ctx: Canvas2DContextLike,
  text: string,
  maxW: number,
  maxLines = 4,
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of Array.from(String(text || ''))) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      const chars = Array.from(cur);
      const lastChar = chars[chars.length - 1];
      if (
        lastChar !== undefined &&
        (NO_HEAD_PUNCT.has(ch) || WRAP_NO_TAIL.has(lastChar)) &&
        chars.length > 1
      ) {
        let carry = chars.pop() ?? '';
        let prevChar = chars[chars.length - 1];
        while (
          chars.length > 1 &&
          prevChar !== undefined &&
          (NO_HEAD_PUNCT.has(carry.charAt(0)) || WRAP_NO_TAIL.has(prevChar))
        ) {
          carry = (chars.pop() ?? '') + carry;
          prevChar = chars[chars.length - 1];
        }
        lines.push(chars.join(''));
        cur = carry + ch;
      } else {
        lines.push(cur);
        cur = ch;
      }
      if (lines.length >= maxLines) return lines;
    } else {
      cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}
