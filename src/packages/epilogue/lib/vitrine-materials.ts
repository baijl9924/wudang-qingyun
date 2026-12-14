/**
 * Wudang Craft Atelier — Procedural PBR Maps, Engraved Bagua Dial, Figurine Materials & Disposal
 * Pure 3D Vitrine Material Library for the Cultural Vitrine Stage.
 */

import * as THREE from 'three';
import type { VitrineMaterialPicker, VitrinePbrMaps } from './types';

type TexturePropKey =
  'map' | 'normalMap' | 'roughnessMap' | 'metalnessMap' | 'emissiveMap' | 'alphaMap' | 'bumpMap';

interface OwnedMaterialUserData {
  shopOwned?: boolean;
}

interface SharedTextureUserData {
  sharedVitrineMap?: boolean;
}

export interface PlinthTopMaps {
  readonly map: THREE.CanvasTexture | null;
  readonly roughnessMap: THREE.CanvasTexture | null;
  readonly bumpMap: THREE.CanvasTexture | null;
}

export function markOwned<T extends THREE.Material>(mat: T): T {
  const prev = (mat.userData ?? {}) as Record<string, unknown>;
  mat.userData = { ...prev, shopOwned: true };
  return mat;
}

function roughScale(
  withMap: number,
  fallback: number,
  map: THREE.CanvasTexture | null | undefined,
): number {
  return map ? withMap : fallback;
}

/** Deterministic Park-Miller LCG returning [0, 1). */
function createRng(initialSeed: number): () => number {
  let seed = initialSeed % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** Build a power-of-two tileable value-noise grid for seamless 512px procedural maps. */
function buildTileableGrid(gridSize: number, seed: number): Float32Array {
  const rnd = createRng(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rnd();
  }
  return grid;
}

function sampleTileable(grid: Float32Array, gridSize: number, u: number, v: number): number {
  const mask = gridSize - 1;
  const fx = u * gridSize;
  const fy = v * gridSize;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x0 = ix & mask;
  const x1 = (ix + 1) & mask;
  const y0 = iy & mask;
  const y1 = (iy + 1) & mask;
  const r0 = y0 * gridSize;
  const r1 = y1 * gridSize;
  const a = grid[r0 + x0] ?? 0;
  const b = grid[r0 + x1] ?? 0;
  const c = grid[r1 + x0] ?? 0;
  const d = grid[r1 + x1] ?? 0;
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

/**
 * Fuxi Xiantian Bagua (`伏羲先天八卦`):
 * Ordered around the dial (top = South = 乾, opposite pairs sum to 111).
 * Each trigram is [bottomYao (innermost), middleYao, topYao (outermost)]: 1 = solid Yang, 0 = broken Yin.
 */
const XIANTIAN_BAGUA: ReadonlyArray<{
  readonly angle: number;
  readonly yaos: readonly [0 | 1, 0 | 1, 0 | 1];
}> = [
  { angle: -Math.PI * 0.5, yaos: [1, 1, 1] }, // 乾 South
  { angle: -Math.PI * 0.25, yaos: [0, 1, 1] }, // 巽 Southwest
  { angle: 0, yaos: [0, 1, 0] }, // 坎 West
  { angle: Math.PI * 0.25, yaos: [0, 0, 1] }, // 艮 Northwest
  { angle: Math.PI * 0.5, yaos: [0, 0, 0] }, // 坤 North
  { angle: Math.PI * 0.75, yaos: [1, 0, 0] }, // 震 Northeast
  { angle: Math.PI, yaos: [1, 0, 1] }, // 离 East
  { angle: -Math.PI * 0.75, yaos: [1, 1, 0] }, // 兑 Southeast
];

/**
 * Paint 1024×1024 Wudang Xiantian Bagua × 24 Solar Terms engraved push-lacquer plinth dial
 * with pixel-aligned albedo, roughness, and chiseled-inlay bump maps.
 */
export function createPlinthTopMaps(): PlinthTopMaps {
  if (typeof document === 'undefined') {
    return { map: null, roughnessMap: null, bumpMap: null };
  }
  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const mkCanvas = (): { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null => {
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    return ctx ? { cv, ctx } : null;
  };

  const colTarget = mkCanvas();
  const roughTarget = mkCanvas();
  const bumpTarget = mkCanvas();
  if (!colTarget || !roughTarget || !bumpTarget) {
    return { map: null, roughnessMap: null, bumpMap: null };
  }

  const cCtx = colTarget.ctx;
  const rCtx = roughTarget.ctx;
  const bCtx = bumpTarget.ctx;

  // 1. Ming Obsidian-Ebony Push-Lacquer base (`玄黑推光大漆`)
  const bg = cCtx.createRadialGradient(cx, cy, size * 0.03, cx, cy, size * 0.5);
  bg.addColorStop(0, '#191e27');
  bg.addColorStop(0.54, '#131720');
  bg.addColorStop(0.84, '#0e1118');
  bg.addColorStop(1, '#080b10');
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  // Satin-matte lacquer roughness base (0.48..0.55 so lacquer never acts like plastic mirror)
  const rBg = rCtx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.5);
  rBg.addColorStop(0, 'rgb(126,126,126)');
  rBg.addColorStop(0.65, 'rgb(136,136,136)');
  rBg.addColorStop(1, 'rgb(144,144,144)');
  rCtx.fillStyle = rBg;
  rCtx.fillRect(0, 0, size, size);

  // Mid-height lacquer bump base
  bCtx.fillStyle = 'rgb(150,150,150)';
  bCtx.fillRect(0, 0, size, size);

  // Subtle concentric hand-rubbed lacquer polish rings & fine warmth variation
  const rnd = createRng(1412);
  for (let k = 0; k < 56; k++) {
    const rad = size * (0.04 + (k / 56) * 0.45);
    const alpha = 0.015 + rnd() * 0.02;
    cCtx.strokeStyle =
      k % 3 === 0 ? `rgba(212, 175, 106, ${alpha * 0.6})` : `rgba(255, 250, 240, ${alpha})`;
    cCtx.lineWidth = 1.2 + rnd() * 2.2;
    cCtx.beginPath();
    cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    cCtx.stroke();

    const rv = Math.round(122 + rnd() * 24);
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rCtx.lineWidth = 2.0 + rnd() * 3.0;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.stroke();

    const bv = Math.round(145 + rnd() * 11);
    bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    bCtx.stroke();
  }

  // Helper to stroke an engraved gold-wire inlay across all three maps simultaneously
  const strokeEngraved = (
    drawPath: (ctx: CanvasRenderingContext2D) => void,
    color: string,
    lineWidth: number,
    roughVal = 50,
    bumpRaise = 198,
  ): void => {
    // Chiseled trench border in bump map
    bCtx.save();
    bCtx.strokeStyle = 'rgb(74,74,74)';
    bCtx.lineWidth = lineWidth + 3.0;
    bCtx.lineCap = 'butt';
    bCtx.lineJoin = 'miter';
    drawPath(bCtx);
    bCtx.stroke();
    bCtx.strokeStyle = `rgb(${bumpRaise},${bumpRaise},${bumpRaise})`;
    bCtx.lineWidth = Math.max(1.0, lineWidth * 0.85);
    drawPath(bCtx);
    bCtx.stroke();
    bCtx.restore();

    // Low roughness burnished gold in roughness map
    rCtx.save();
    rCtx.strokeStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.lineWidth = lineWidth + 1.0;
    rCtx.lineCap = 'butt';
    rCtx.lineJoin = 'miter';
    drawPath(rCtx);
    rCtx.stroke();
    rCtx.restore();

    // Rich antique gold in albedo map
    cCtx.save();
    cCtx.strokeStyle = color;
    cCtx.lineWidth = lineWidth;
    cCtx.lineCap = 'butt';
    cCtx.lineJoin = 'miter';
    drawPath(cCtx);
    cCtx.stroke();
    cCtx.restore();
  };

  // 2. Subtle Imperial Cinnabar recessed lacquer ring (`#6B1F18`) framing outer rim
  cCtx.save();
  cCtx.strokeStyle = 'rgba(136, 44, 34, 0.56)';
  cCtx.lineWidth = 7.5;
  cCtx.beginPath();
  cCtx.arc(cx, cy, size * 0.472, 0, Math.PI * 2);
  cCtx.stroke();
  cCtx.restore();
  bCtx.save();
  bCtx.strokeStyle = 'rgb(112,112,112)';
  bCtx.lineWidth = 8.5;
  bCtx.beginPath();
  bCtx.arc(cx, cy, size * 0.472, 0, Math.PI * 2);
  bCtx.stroke();
  bCtx.restore();
  rCtx.save();
  rCtx.strokeStyle = 'rgb(108,108,108)';
  rCtx.lineWidth = 8.0;
  rCtx.beginPath();
  rCtx.arc(cx, cy, size * 0.472, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.restore();

  // Concentric Ming brushed-brass chapter rings matching Palace Museum bronze astrolabe dial
  const rings: ReadonlyArray<readonly [number, string, number, number]> = [
    [0.474, 'rgba(222, 186, 114, 0.72)', 3.0, 46],
    [0.456, 'rgba(214, 178, 108, 0.48)', 1.8, 56],
    [0.394, 'rgba(224, 188, 116, 0.64)', 2.4, 48],
    [0.244, 'rgba(220, 184, 112, 0.60)', 2.2, 50],
    [0.23, 'rgba(226, 192, 118, 0.74)', 2.8, 44],
  ];
  for (const [rFrac, col, lw, rv] of rings) {
    strokeEngraved(
      (ctx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, size * rFrac, 0, Math.PI * 2);
      },
      col,
      lw,
      rv,
    );
  }

  // 3. Outer 24 Solar Terms (`二十四节气`) & 72 Pentads (`七十二候`) Precision Compass Ring (R=0.396..0.454)
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2 - Math.PI * 0.5;
    const isSolarTerm = i % 3 === 0;
    const isCardinal = i % 9 === 0;
    const r0 = isCardinal ? size * 0.396 : isSolarTerm ? size * 0.408 : size * 0.426;
    const r1 = size * 0.453;
    const col = isCardinal
      ? 'rgba(234, 200, 126, 0.80)'
      : isSolarTerm
        ? 'rgba(218, 182, 110, 0.56)'
        : 'rgba(238, 224, 194, 0.24)';
    const lw = isCardinal ? 2.6 : isSolarTerm ? 1.8 : 1.1;
    const rv = isCardinal ? 42 : isSolarTerm ? 56 : 84;
    strokeEngraved(
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
        ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      },
      col,
      lw,
      rv,
      isCardinal ? 208 : 188,
    );
  }

  // Subtle geometric Ming cloud-fret border nestled between outer rim and compass ticks (R=0.458..0.471)
  const fretCount = 36;
  const rFretIn = size * 0.459;
  const rFretMid = size * 0.465;
  const rFretOut = size * 0.471;
  strokeEngraved(
    (ctx) => {
      ctx.beginPath();
      for (let i = 0; i < fretCount; i++) {
        const a0 = (i / fretCount) * Math.PI * 2 + 0.015;
        const a1 = ((i + 0.78) / fretCount) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        const aInnerEnd = a0 + (a1 - a0) * 0.72;
        ctx.moveTo(cx + Math.cos(a0) * rFretIn, cy + Math.sin(a0) * rFretIn);
        ctx.lineTo(cx + Math.cos(a0) * rFretOut, cy + Math.sin(a0) * rFretOut);
        ctx.lineTo(cx + Math.cos(a1) * rFretOut, cy + Math.sin(a1) * rFretOut);
        ctx.lineTo(cx + Math.cos(a1) * rFretIn, cy + Math.sin(a1) * rFretIn);
        ctx.lineTo(cx + Math.cos(aMid) * rFretIn, cy + Math.sin(aMid) * rFretIn);
        ctx.lineTo(cx + Math.cos(aMid) * rFretMid, cy + Math.sin(aMid) * rFretMid);
        ctx.lineTo(cx + Math.cos(aInnerEnd) * rFretMid, cy + Math.sin(aInnerEnd) * rFretMid);
      }
    },
    'rgba(216, 180, 110, 0.42)',
    1.5,
    58,
    184,
  );

  // 4. 8 Bagua Palace Divider Spokes (between the 8 trigrams)
  for (let i = 0; i < 8; i++) {
    const divAngle = (i + 0.5) * (Math.PI / 4);
    strokeEngraved(
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(divAngle) * size * 0.246, cy + Math.sin(divAngle) * size * 0.246);
        ctx.lineTo(cx + Math.cos(divAngle) * size * 0.392, cy + Math.sin(divAngle) * size * 0.392);
      },
      'rgba(218, 182, 110, 0.52)',
      1.9,
      52,
      192,
    );
  }

  // 5. Bold Brushed-Gold Xiantian Bagua (`先天八卦`) Trigrams (R=0.282..0.354)
  const yaoRadii = [size * 0.284, size * 0.318, size * 0.352] as const;
  const halfSpan = size * 0.068;
  const yinGap = size * 0.013;
  const barThick = size * 0.0155;

  const paintTrigramBar = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    yCenter: number,
    w: number,
    h: number,
  ): void => {
    const y0 = yCenter - h * 0.5;
    ctx.fillRect(x0, y0, w, h);
  };

  for (const trigram of XIANTIAN_BAGUA) {
    const drawTriSet = (ctx: CanvasRenderingContext2D, fillStyle: string, pad: number): void => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(trigram.angle + Math.PI * 0.5);
      ctx.fillStyle = fillStyle;
      for (let yi = 0; yi < 3; yi++) {
        const yPos = -yaoRadii[yi]!;
        const solid = trigram.yaos[yi] === 1;
        const h = barThick + pad * 2;
        if (solid) {
          paintTrigramBar(ctx, -halfSpan - pad, yPos, (halfSpan + pad) * 2, h);
        } else {
          const segW = halfSpan - yinGap + pad;
          paintTrigramBar(ctx, -halfSpan - pad, yPos, segW, h);
          paintTrigramBar(ctx, yinGap, yPos, segW, h);
        }
      }
      ctx.restore();
    };

    // Chiseled outer recess + raised brushed-gold inlay in bump map
    drawTriSet(bCtx, 'rgb(64,64,64)', 2.4);
    drawTriSet(bCtx, 'rgb(214,214,214)', -0.6);

    // Bright specular low-roughness inlaid gold in roughness map
    drawTriSet(rCtx, 'rgb(42,42,42)', 1.2);

    // Rich brushed antique gold in albedo map
    drawTriSet(cCtx, 'rgba(92, 68, 30, 0.78)', 1.6);
    drawTriSet(cCtx, 'rgba(222, 186, 110, 0.92)', 0);
  }

  // 6. Noble Brushed-Gold & Matte-Obsidian Inlaid Central Taiji Medallion (`太极阴阳嵌金盘`)
  const rTaiji = size * 0.212;
  const taijiRot = -Math.PI * 0.42;

  const traceYangHalf = (ctx: CanvasRenderingContext2D): void => {
    ctx.beginPath();
    ctx.arc(0, 0, rTaiji, -Math.PI * 0.5, Math.PI * 0.5, false);
    ctx.arc(0, rTaiji * 0.5, rTaiji * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.arc(0, -rTaiji * 0.5, rTaiji * 0.5, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.closePath();
  };

  // Paint solid matte-obsidian Yin disc underneath
  cCtx.save();
  cCtx.translate(cx, cy);
  cCtx.rotate(taijiRot);
  cCtx.fillStyle = '#0f131b';
  cCtx.beginPath();
  cCtx.arc(0, 0, rTaiji, 0, Math.PI * 2);
  cCtx.fill();

  // Solid brushed-gold Yang half with subtle warm metallic sheen gradient
  const goldGrad = cCtx.createLinearGradient(-rTaiji, -rTaiji, rTaiji, rTaiji);
  goldGrad.addColorStop(0, '#e2be76');
  goldGrad.addColorStop(0.5, '#caa054');
  goldGrad.addColorStop(1, '#dcba72');
  cCtx.fillStyle = goldGrad;
  traceYangHalf(cCtx);
  cCtx.fill();

  // Contrasting Yin/Yang inlaid eyes (`鱼眼`)
  const eyeR = rTaiji * 0.145;
  cCtx.fillStyle = '#0f131b';
  cCtx.beginPath();
  cCtx.arc(0, -rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  cCtx.fill();

  cCtx.fillStyle = goldGrad;
  cCtx.beginPath();
  cCtx.arc(0, rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.restore();

  // Paired roughnessMap for central Taiji: matte obsidian (138) vs brushed gold (46)
  rCtx.save();
  rCtx.translate(cx, cy);
  rCtx.rotate(taijiRot);
  rCtx.fillStyle = 'rgb(138,138,138)';
  rCtx.beginPath();
  rCtx.arc(0, 0, rTaiji, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.fillStyle = 'rgb(46,46,46)';
  traceYangHalf(rCtx);
  rCtx.fill();
  rCtx.fillStyle = 'rgb(138,138,138)';
  rCtx.beginPath();
  rCtx.arc(0, -rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.fillStyle = 'rgb(46,46,46)';
  rCtx.beginPath();
  rCtx.arc(0, rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.restore();

  // Paired bumpMap for central Taiji: subtle raised gold inlay & chiseled S-curve groove
  bCtx.save();
  bCtx.translate(cx, cy);
  bCtx.rotate(taijiRot);
  bCtx.fillStyle = 'rgb(144,144,144)';
  bCtx.beginPath();
  bCtx.arc(0, 0, rTaiji, 0, Math.PI * 2);
  bCtx.fill();
  bCtx.fillStyle = 'rgb(200,200,200)';
  traceYangHalf(bCtx);
  bCtx.fill();
  bCtx.strokeStyle = 'rgb(70,70,70)';
  bCtx.lineWidth = 3.2;
  traceYangHalf(bCtx);
  bCtx.stroke();
  bCtx.fillStyle = 'rgb(132,132,132)';
  bCtx.beginPath();
  bCtx.arc(0, -rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  bCtx.fill();
  bCtx.fillStyle = 'rgb(202,202,202)';
  bCtx.beginPath();
  bCtx.arc(0, rTaiji * 0.5, eyeR, 0, Math.PI * 2);
  bCtx.fill();
  bCtx.restore();

  // Crisp outer brushed-gold bezel line framing the Taiji medallion cleanly
  strokeEngraved(
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, rTaiji + 1.5, 0, Math.PI * 2);
    },
    'rgba(228, 194, 122, 0.85)',
    3.0,
    44,
    210,
  );

  const map = new THREE.CanvasTexture(colTarget.cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughTarget.cv);
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpTarget.cv);
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

/** Legacy single-texture accessor preserving backwards compatibility. */
export function createPlinthTopTexture(): THREE.CanvasTexture | null {
  const { map, roughnessMap, bumpMap } = createPlinthTopMaps();
  roughnessMap?.dispose();
  bumpMap?.dispose();
  return map;
}

/**
 * Generate a 512×512 paired procedural PBR micro-texture suite (bump + roughness)
 * with seamless tileable value-noise in under ~15ms.
 */
export function createVitrinePbrMaps(): VitrinePbrMaps {
  if (typeof document === 'undefined') return {};

  const finalizeSharedTex = (
    cv: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.userData = { sharedVitrineMap: true } satisfies SharedTextureUserData;
    return tex;
  };

  const makePairedMaps = (
    size: number,
    repeatX: number,
    repeatY: number,
    fillPixels: (bumpData: Uint8ClampedArray, roughData: Uint8ClampedArray, s: number) => void,
  ): { bump?: THREE.CanvasTexture; rough?: THREE.CanvasTexture } => {
    const bumpCv = document.createElement('canvas');
    bumpCv.width = size;
    bumpCv.height = size;
    const bumpCtx = bumpCv.getContext('2d');

    const roughCv = document.createElement('canvas');
    roughCv.width = size;
    roughCv.height = size;
    const roughCtx = roughCv.getContext('2d');

    if (!bumpCtx || !roughCtx) return {};

    const bumpImg = bumpCtx.createImageData(size, size);
    const roughImg = roughCtx.createImageData(size, size);
    fillPixels(bumpImg.data, roughImg.data, size);
    bumpCtx.putImageData(bumpImg, 0, 0);
    roughCtx.putImageData(roughImg, 0, 0);

    return {
      bump: finalizeSharedTex(bumpCv, repeatX, repeatY),
      rough: finalizeSharedTex(roughCv, repeatX, repeatY),
    };
  };

  const SIZE = 512;

  // 1. Lost-wax Cast Bronze: hammered micro-pitting + hand-chased patina roughness (0.25..0.58)
  const bronzeCoarse = buildTileableGrid(16, 1337);
  const bronzeMid = buildTileableGrid(64, 2719);
  const bronzeFine = buildTileableGrid(128, 4127);
  const bronze = makePairedMaps(SIZE, 4, 4, (bData, rData, s) => {
    const invS = 1 / s;
    for (let y = 0; y < s; y++) {
      const v = y * invS;
      const rowOff = y * s * 4;
      for (let x = 0; x < s; x++) {
        const u = x * invS;
        const i = rowOff + x * 4;
        const n0 = sampleTileable(bronzeCoarse, 16, u, v);
        const n1 = sampleTileable(bronzeMid, 64, u, v);
        const n2 = sampleTileable(bronzeFine, 128, u, v);
        // Subtle anisotropic horizontal chase-brush grain
        const brush = sampleTileable(bronzeMid, 64, (u * 0.5) % 1, (v * 3.0) % 1);
        // Cast micro-pit cavities when fine noise dips low
        const pit = n2 < 0.24 ? (0.24 - n2) * 2.2 : 0;
        const h = 0.52 + (n0 - 0.5) * 0.28 + (n1 - 0.5) * 0.22 + (brush - 0.5) * 0.16 - pit * 0.45;
        const bVal = clampByte(h * 255);
        // Crevices/pits hold oxidized matte patina (~0.56); high burnished spots stay ~0.26
        const rough = 0.25 + (1 - n0) * 0.14 + (1 - brush) * 0.08 + pit * 0.34 + (1 - n1) * 0.08;
        const rVal = clampByte(Math.min(0.62, Math.max(0.24, rough)) * 255);

        bData[i] = bVal;
        bData[i + 1] = bVal;
        bData[i + 2] = bVal;
        bData[i + 3] = 255;

        rData[i] = rVal;
        rData[i + 1] = rVal;
        rData[i + 2] = rVal;
        rData[i + 3] = 255;
      }
    }
  });

  // 2. Aged Nanmu & Black Walnut: organic cathedral growth rings + open hardwood pores
  const woodWarp = buildTileableGrid(8, 5309);
  const woodPore = buildTileableGrid(64, 6733);
  const woodFine = buildTileableGrid(128, 7919);
  const wood = makePairedMaps(SIZE, 3, 3, (bData, rData, s) => {
    const invS = 1 / s;
    const TWO_PI = Math.PI * 2;
    for (let y = 0; y < s; y++) {
      const v = y * invS;
      const rowOff = y * s * 4;
      for (let x = 0; x < s; x++) {
        const u = x * invS;
        const i = rowOff + x * 4;
        const warp = sampleTileable(woodWarp, 8, u, v);
        const ringPhase = (u * 10.0 + (warp - 0.5) * 1.65) * TWO_PI;
        const ring = Math.sin(ringPhase) * 0.5 + 0.5;
        // Sharp latewood bands
        const latewood = ring * ring;
        // Elongated vertical vessel pores (`导管`)
        const poreNoise = sampleTileable(woodPore, 64, (u * 2.0) % 1, (v * 0.5) % 1);
        const pore = poreNoise < 0.19 ? (0.19 - poreNoise) * 3.4 : 0;
        const fiber = sampleTileable(woodFine, 128, (u * 2.0) % 1, (v * 0.5) % 1);

        const h = 0.54 + (latewood - 0.5) * 0.24 + (fiber - 0.5) * 0.14 - pore * 0.42;
        const bVal = clampByte(h * 255);
        // Open pores are matte (~0.74); hand-rubbed wax-oiled hardwood ridges are silky (~0.36..0.52)
        const rough = 0.35 + (1 - latewood) * 0.15 + pore * 0.38 + (1 - fiber) * 0.08;
        const rVal = clampByte(Math.min(0.78, Math.max(0.32, rough)) * 255);

        bData[i] = bVal;
        bData[i + 1] = bVal;
        bData[i + 2] = bVal;
        bData[i + 3] = 255;

        rData[i] = rVal;
        rData[i + 1] = rVal;
        rData[i + 2] = rVal;
        rData[i + 3] = 255;
      }
    }
  });

  // 3. Wudang Quartzite & Bluestone: axe-cut facets (`斧劈皴`) + matte mineral crevices
  const stoneBroad = buildTileableGrid(16, 4242);
  const stoneStrata = buildTileableGrid(32, 8111);
  const stoneGrit = buildTileableGrid(128, 9437);
  const stone = makePairedMaps(SIZE, 4, 4, (bData, rData, s) => {
    const invS = 1 / s;
    for (let y = 0; y < s; y++) {
      const v = y * invS;
      const rowOff = y * s * 4;
      for (let x = 0; x < s; x++) {
        const u = x * invS;
        const i = rowOff + x * 4;
        const n0 = sampleTileable(stoneBroad, 16, u, v);
        // Directional oblique strata ridges
        const strata = sampleTileable(stoneStrata, 32, (u + v * 0.5) % 1, (v * 2.0) % 1);
        const ridge = 1.0 - Math.abs(strata * 2.0 - 1.0);
        const grit = sampleTileable(stoneGrit, 128, u, v);
        const micaSpark = grit > 0.88 ? (grit - 0.88) * 2.5 : 0;

        const h = 0.48 + (n0 - 0.5) * 0.36 + (ridge - 0.5) * 0.3 + (grit - 0.5) * 0.24;
        const bVal = clampByte(h * 255);
        // Dusty matte stone crevices (~0.88), tiny quartzite mineral flecks (~0.48)
        const rough = 0.62 + (1 - ridge) * 0.2 + (1 - n0) * 0.12 - micaSpark * 0.24;
        const rVal = clampByte(Math.min(0.92, Math.max(0.44, rough)) * 255);

        bData[i] = bVal;
        bData[i + 1] = bVal;
        bData[i + 2] = bVal;
        bData[i + 3] = 255;

        rData[i] = rVal;
        rData[i + 1] = rVal;
        rData[i + 2] = rVal;
        rData[i + 3] = 255;
      }
    }
  });

  // 4. Song Ru-Ware Celadon Ice-Crackle Glaze (`开片冰裂纹`) — seamless toroidal crack network
  let celadonCrackleBump: THREE.CanvasTexture | undefined;
  let celadonCrackleRough: THREE.CanvasTexture | undefined;
  {
    const bCv = document.createElement('canvas');
    bCv.width = SIZE;
    bCv.height = SIZE;
    const bCtx = bCv.getContext('2d');

    const rCv = document.createElement('canvas');
    rCv.width = SIZE;
    rCv.height = SIZE;
    const rCtx = rCv.getContext('2d');

    if (bCtx && rCtx) {
      bCtx.fillStyle = 'rgb(142,142,142)';
      bCtx.fillRect(0, 0, SIZE, SIZE);
      // Glassy celadon glaze base (~0.11 roughness)
      rCtx.fillStyle = 'rgb(28,28,28)';
      rCtx.fillRect(0, 0, SIZE, SIZE);

      const rnd = createRng(9001);
      // Subtle kiln glaze orange-peel undulation (`橘皮纹`)
      for (let m = 0; m < 120; m++) {
        const mx = rnd() * SIZE;
        const my = rnd() * SIZE;
        const mr = 14 + rnd() * 26;
        const shade = Math.round(134 + rnd() * 16);
        bCtx.fillStyle = `rgba(${shade},${shade},${shade},0.16)`;
        bCtx.beginPath();
        bCtx.arc(mx, my, mr, 0, Math.PI * 2);
        bCtx.fill();
      }

      const drawWrappedSegment = (
        ctx: CanvasRenderingContext2D,
        x0: number,
        y0: number,
        x1: number,
        y1: number,
      ): void => {
        for (let ox = -SIZE; ox <= SIZE; ox += SIZE) {
          for (let oy = -SIZE; oy <= SIZE; oy += SIZE) {
            ctx.beginPath();
            ctx.moveTo(x0 + ox, y0 + oy);
            ctx.lineTo(x1 + ox, y1 + oy);
            ctx.stroke();
          }
        }
      };

      // Primary & secondary Ru-ware thermal crackle veins
      for (let k = 0; k < 68; k++) {
        let x = rnd() * SIZE;
        let y = rnd() * SIZE;
        let a = rnd() * Math.PI * 2;
        const primary = k < 28;
        bCtx.strokeStyle = primary ? 'rgba(34,34,34,0.82)' : 'rgba(72,72,72,0.52)';
        bCtx.lineWidth = primary ? 1.5 : 0.9;
        rCtx.strokeStyle = primary ? 'rgba(138,138,138,0.86)' : 'rgba(92,92,92,0.58)';
        rCtx.lineWidth = primary ? 2.2 : 1.2;

        const steps = primary ? 7 : 4;
        for (let step = 0; step < steps; step++) {
          a += (rnd() - 0.5) * 1.05;
          const len = (primary ? 24 : 14) + rnd() * 28;
          const nx = x + Math.cos(a) * len;
          const ny = y + Math.sin(a) * len;
          drawWrappedSegment(bCtx, x, y, nx, ny);
          drawWrappedSegment(rCtx, x, y, nx, ny);
          x = ((nx % SIZE) + SIZE) % SIZE;
          y = ((ny % SIZE) + SIZE) % SIZE;
        }
      }

      celadonCrackleBump = finalizeSharedTex(bCv, 3, 3);
      celadonCrackleRough = finalizeSharedTex(rCv, 3, 3);
    }
  }

  // 5. Daoist Robe Twill Silk Weave (`斜纹道袍丝绸`)
  const silkSlub = buildTileableGrid(32, 31415);
  const silk = makePairedMaps(SIZE, 8, 8, (bData, rData, s) => {
    const invS = 1 / s;
    const TWO_PI = Math.PI * 2;
    for (let y = 0; y < s; y++) {
      const v = y * invS;
      const rowOff = y * s * 4;
      for (let x = 0; x < s; x++) {
        const u = x * invS;
        const i = rowOff + x * 4;
        const slub = sampleTileable(silkSlub, 32, u, v);
        // Fine 2/2 diagonal silk twill weave
        const warp = Math.sin((u * 64 + v * 64) * TWO_PI) * 0.5 + 0.5;
        const weft = Math.sin((u * 64 - v * 32) * TWO_PI) * 0.5 + 0.5;
        const weave = warp * 0.65 + weft * 0.35;

        const h = 0.5 + (weave - 0.5) * 0.34 + (slub - 0.5) * 0.14;
        const bVal = clampByte(h * 255);
        const rough = 0.4 + (1 - weave) * 0.18 + (slub - 0.5) * 0.08;
        const rVal = clampByte(Math.min(0.68, Math.max(0.36, rough)) * 255);

        bData[i] = bVal;
        bData[i + 1] = bVal;
        bData[i + 2] = bVal;
        bData[i + 3] = 255;

        rData[i] = rVal;
        rData[i + 1] = rVal;
        rData[i + 2] = rVal;
        rData[i + 3] = 255;
      }
    }
  });

  // 6. Ming Push-Lacquer Micro-Grain (`推光漆微肌理`) for sculpted turntable walls
  let lacquerGrainBump: THREE.CanvasTexture | undefined;
  {
    const lCv = document.createElement('canvas');
    lCv.width = 256;
    lCv.height = 256;
    const lCtx = lCv.getContext('2d');
    if (lCtx) {
      const lImg = lCtx.createImageData(256, 256);
      const lGrid = buildTileableGrid(32, 6011);
      const lFine = buildTileableGrid(128, 7013);
      for (let y = 0; y < 256; y++) {
        const v = y / 256;
        const rowOff = y * 256 * 4;
        for (let x = 0; x < 256; x++) {
          const u = x / 256;
          const i = rowOff + x * 4;
          const streak = sampleTileable(lGrid, 32, (u * 0.5) % 1, (v * 2.0) % 1);
          const dust = sampleTileable(lFine, 128, u, v);
          const val = clampByte((0.5 + (streak - 0.5) * 0.14 + (dust - 0.5) * 0.08) * 255);
          lImg.data[i] = val;
          lImg.data[i + 1] = val;
          lImg.data[i + 2] = val;
          lImg.data[i + 3] = 255;
        }
      }
      lCtx.putImageData(lImg, 0, 0);
      lacquerGrainBump = finalizeSharedTex(lCv, 3, 3);
    }
  }

  return {
    bronzeBump: bronze.bump,
    bronzeRough: bronze.rough,
    woodGrainBump: wood.bump,
    woodGrainRough: wood.rough,
    stoneChiselBump: stone.bump,
    stoneChiselRough: stone.rough,
    celadonCrackleBump,
    celadonCrackleRough,
    silkWeaveBump: silk.bump,
    silkWeaveRough: silk.rough,
    lacquerGrainBump,
  };
}

/**
 * Dedicated museum PBR material set for `/models/vitrine_feishu_stand.glb`
 * (Stand_Cliff_Rock, Stand_Cloud_Stem, Stand_Pine_Accent, Stand_Brass_Crest),
 * harmonizing with Feishu's selected finish.
 */
export function buildFeishuStandMaterials(
  finishId: string,
  pbrMaps: VitrinePbrMaps = {},
): VitrineMaterialPicker {
  const mkPhys = (opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    markOwned(new THREE.MeshPhysicalMaterial(opts));

  const bronzeBump = pbrMaps.bronzeBump ?? null;
  const bronzeRough = pbrMaps.bronzeRough ?? null;
  const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
  const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
  const woodGrainBump = pbrMaps.woodGrainBump ?? null;
  const woodGrainRough = pbrMaps.woodGrainRough ?? null;
  const celadonCrackleBump = pbrMaps.celadonCrackleBump ?? null;
  const celadonCrackleRough = pbrMaps.celadonCrackleRough ?? null;

  const isCeladon = finishId === 'celadon_glaze';
  const isCinnabar = finishId === 'cinnabar_blessing';

  const cliffMat = isCeladon
    ? mkPhys({
        vertexColors: true,
        color: 0xb6ccd0,
        roughness: roughScale(1.0, 0.24, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.06,
        clearcoat: 0.78,
        clearcoatRoughness: 0.12,
        bumpMap: celadonCrackleBump ?? stoneChiselBump,
        bumpScale: 0.012,
        envMapIntensity: 1.24,
      })
    : mkPhys({
        vertexColors: true,
        color: isCinnabar ? 0xbcb6ae : 0xc0c7ce,
        roughness: roughScale(1.12, 0.84, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.04,
        bumpMap: stoneChiselBump,
        bumpScale: 0.026,
        envMapIntensity: 0.9,
      });

  const stemMat = mkPhys({
    vertexColors: true,
    color: isCeladon ? 0xd8cab0 : isCinnabar ? 0xf2d49a : 0xf6e6c6,
    roughness: roughScale(0.9, 0.36, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.86,
    clearcoat: 0.14,
    clearcoatRoughness: 0.3,
    emissive: 0x1c1205,
    emissiveIntensity: 0.06,
    bumpMap: bronzeBump,
    bumpScale: 0.009,
    envMapIntensity: 1.28,
  });

  const pineMat = isCeladon
    ? mkPhys({
        vertexColors: false,
        color: 0x4b8085,
        roughness: roughScale(1.0, 0.16, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.007,
        envMapIntensity: 1.28,
      })
    : mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: roughScale(1.18, 0.74, woodGrainRough),
        roughnessMap: woodGrainRough,
        metalness: 0.03,
        sheen: 0.36,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0x7fa68e),
        bumpMap: woodGrainBump,
        bumpScale: 0.014,
        envMapIntensity: 1.02,
      });

  const crestMat = mkPhys({
    vertexColors: true,
    color: isCeladon ? 0xefe3c2 : 0xffffff,
    roughness: roughScale(0.72, 0.28, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.84,
    clearcoat: 0.16,
    clearcoatRoughness: 0.26,
    emissive: 0x1e1405,
    emissiveIntensity: 0.06,
    bumpMap: bronzeBump,
    bumpScale: 0.005,
    envMapIntensity: 1.32,
  });

  return (name: string) => {
    if (name.includes('Cliff') || name.includes('Rock')) return cliffMat;
    if (name.includes('Pine')) return pineMat;
    if (name.includes('Crest') || name.includes('Brass') || name.includes('Cradle')) {
      return crestMat;
    }
    return stemMat;
  };
}

export function buildFigurineMaterials(
  itemId: string,
  finishId: string,
  pbrMaps: VitrinePbrMaps = {},
): VitrineMaterialPicker {
  const mkPhys = (opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    markOwned(new THREE.MeshPhysicalMaterial(opts));
  const mkStd = (opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    markOwned(new THREE.MeshStandardMaterial(opts));

  const bronzeBump = pbrMaps.bronzeBump ?? null;
  const bronzeRough = pbrMaps.bronzeRough ?? null;
  const woodGrainBump = pbrMaps.woodGrainBump ?? null;
  const woodGrainRough = pbrMaps.woodGrainRough ?? null;
  const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
  const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
  const celadonCrackleBump = pbrMaps.celadonCrackleBump ?? null;
  const celadonCrackleRough = pbrMaps.celadonCrackleRough ?? null;
  const silkWeaveBump = pbrMaps.silkWeaveBump ?? null;
  const silkWeaveRough = pbrMaps.silkWeaveRough ?? null;
  const lacquerGrainBump = pbrMaps.lacquerGrainBump ?? null;

  if (itemId === 'feishu_plush') {
    const eyeMat = mkPhys({
      vertexColors: true,
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.42,
    });
    const catchMat = markOwned(new THREE.MeshBasicMaterial({ color: 0xfffdf6 }));
    const noseMat = mkStd({ vertexColors: true, roughness: 0.36, metalness: 0.0 });
    const goldMat = mkPhys({
      color: 0xf0c96c,
      roughness: roughScale(0.58, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.24,
      clearcoatRoughness: 0.22,
      emissive: 0x382408,
      emissiveIntensity: 0.16,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.42,
    });
    const cordMat = mkStd({
      vertexColors: true,
      color: finishId === 'celadon_glaze' ? 0xdcc27c : 0xffffff,
      roughness: 0.58,
      metalness: 0.04,
      bumpMap: silkWeaveBump,
      bumpScale: 0.004,
    });
    const robeMat =
      finishId === 'celadon_glaze'
        ? mkPhys({
            vertexColors: true,
            color: 0x9ad0d8,
            roughness: roughScale(1.0, 0.13, celadonCrackleRough),
            roughnessMap: celadonCrackleRough,
            metalness: 0.05,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            bumpMap: celadonCrackleBump,
            bumpScale: 0.006,
            envMapIntensity: 1.32,
          })
        : mkPhys({
            vertexColors: true,
            color: 0xffffff,
            roughness: roughScale(0.98, 0.5, silkWeaveRough),
            roughnessMap: silkWeaveRough,
            metalness: 0.03,
            sheen: 0.86,
            sheenRoughness: 0.38,
            sheenColor: new THREE.Color(0xd6e8fb),
            bumpMap: silkWeaveBump,
            bumpScale: 0.006,
            envMapIntensity: 1.12,
          });

    let furMat: THREE.MeshPhysicalMaterial;
    if (finishId === 'cinnabar_blessing') {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        sheen: 0.92,
        sheenRoughness: 0.56,
        sheenColor: new THREE.Color(0xffe0c4),
        bumpMap: silkWeaveBump,
        bumpScale: 0.0035,
      });
      // Shift ONLY russet dorsal fur toward imperial Ming cinnabar while preserving pure ivory-jade cream belly!
      furMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float _isRusset = smoothstep(0.08, 0.32, diffuseColor.r - diffuseColor.b);
           vec3 _cinnabar = vec3(diffuseColor.r * 0.92, diffuseColor.g * 0.36, diffuseColor.b * 0.30);
           vec3 _warmIvory = mix(diffuseColor.rgb, vec3(0.96, 0.92, 0.84), 0.24);
           diffuseColor.rgb = mix(_warmIvory, _cinnabar, _isRusset);`,
        );
      };
      furMat.customProgramCacheKey = () => 'feishu_cinnabar_blessing_v3';
    } else if (finishId === 'celadon_glaze') {
      furMat = mkPhys({
        vertexColors: false,
        color: 0x3f8490,
        roughness: roughScale(1.0, 0.12, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.007,
        envMapIntensity: 1.36,
      });
    } else {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        sheen: 0.62,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffe2be),
        bumpMap: silkWeaveBump,
        bumpScale: 0.0035,
      });
    }

    return (name: string) => {
      if (name === 'Eyes_Obsidian' || name.includes('Eye_Obsidian')) return eyeMat;
      if (name === 'Eye_Catchlights' || name.includes('Catchlight')) return catchMat;
      if (name === 'Nose_And_Whiskers' || name.includes('Whisker')) return noseMat;
      if (name === 'Daoist_Robe' || name.includes('Robe')) return robeMat;
      if (name === 'Wudang_Charm_Cord' || name.includes('Charm_Cord')) return cordMat;
      if (name === 'Wudang_Charm_Gold' || name.includes('Charm_Gold')) return goldMat;
      return furMat;
    };
  }

  if (itemId === 'taiji_master') {
    const plinthMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.1,
      clearcoat: 0.54,
      clearcoatRoughness: 0.24,
      bumpMap: lacquerGrainBump,
      bumpScale: 0.0035,
      envMapIntensity: 1.05,
    });
    const giltMat = mkPhys({
      color: 0xf0c96d,
      roughness: roughScale(0.56, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      emissive: 0x352207,
      emissiveIntensity: 0.15,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.4,
    });

    if (finishId === 'ming_gilded_bronze') {
      const figMat = mkPhys({
        vertexColors: true,
        color: 0xd8ae64,
        roughness: roughScale(0.92, 0.36, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.86,
        clearcoat: 0.14,
        clearcoatRoughness: 0.32,
        emissive: 0x201304,
        emissiveIntensity: 0.1,
        bumpMap: bronzeBump,
        bumpScale: 0.011,
        envMapIntensity: 1.28,
      });
      const sashMat = mkPhys({
        vertexColors: true,
        color: 0xe4be6c,
        roughness: roughScale(0.76, 0.3, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.9,
        clearcoat: 0.16,
        clearcoatRoughness: 0.28,
        emissive: 0x281905,
        emissiveIntensity: 0.14,
        bumpMap: bronzeBump,
        bumpScale: 0.007,
        envMapIntensity: 1.34,
      });
      const cliffMat = mkPhys({
        vertexColors: true,
        color: 0x625a4e,
        roughness: roughScale(0.96, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.54,
        bumpMap: stoneChiselBump,
        bumpScale: 0.018,
        envMapIntensity: 1.15,
      });
      const trunkMat = mkPhys({
        vertexColors: true,
        color: 0x765e42,
        roughness: roughScale(0.98, 0.48, woodGrainRough),
        roughnessMap: woodGrainRough,
        metalness: 0.66,
        bumpMap: woodGrainBump,
        bumpScale: 0.015,
        envMapIntensity: 1.16,
      });
      const canopyMat = mkPhys({
        vertexColors: true,
        color: 0x869e74,
        roughness: roughScale(0.98, 0.44, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.56,
        clearcoat: 0.14,
        bumpMap: bronzeBump,
        bumpScale: 0.01,
        envMapIntensity: 1.18,
      });
      const qiMat = mkPhys({
        color: 0xf6d582,
        roughness: roughScale(0.56, 0.2, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.92,
        clearcoat: 0.32,
        emissive: 0x744f10,
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide,
        envMapIntensity: 1.46,
      });
      return (name: string) => {
        if (name === 'Plinth_Base') return plinthMat;
        if (name === 'Gilt_Accents') return giltMat;
        if (name === 'Taiji_Qi_Ribbons') return qiMat;
        if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffMat;
        if (name === 'Pine_Trunk') return trunkMat;
        if (name === 'Pine_Canopy') return canopyMat;
        if (name === 'Master_Sashes') return sashMat;
        return figMat;
      };
    }

    if (finishId === 'ru_porcelain') {
      const porc = mkPhys({
        vertexColors: false,
        color: 0x8eb6bc,
        roughness: roughScale(1.0, 0.12, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.04,
        clearcoat: 0.98,
        clearcoatRoughness: 0.06,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.36,
      });
      const cliffPorc = mkPhys({
        vertexColors: false,
        color: 0x5c7f88,
        roughness: roughScale(1.08, 0.17, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.011,
        envMapIntensity: 1.28,
      });
      const pinePorc = mkPhys({
        vertexColors: false,
        color: 0x457378,
        roughness: roughScale(1.04, 0.15, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.28,
      });
      const qiMat = mkPhys({
        color: 0xf4dca4,
        roughness: roughScale(0.58, 0.2, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.84,
        clearcoat: 0.28,
        emissive: 0x543d12,
        emissiveIntensity: 0.26,
        side: THREE.DoubleSide,
        envMapIntensity: 1.38,
      });
      return (name: string) => {
        if (name === 'Plinth_Base') return plinthMat;
        if (name === 'Gilt_Accents') return giltMat;
        if (name === 'Taiji_Qi_Ribbons') return qiMat;
        if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffPorc;
        if (name === 'Pine_Trunk' || name === 'Pine_Canopy') return pinePorc;
        return porc;
      };
    }

    // Default: Song Ink-Wash & Celadon Silk Gallery Edition (velvety mineral pigment + twill robe!)
    const figMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.96, 0.48, silkWeaveRough),
      roughnessMap: silkWeaveRough,
      metalness: 0.03,
      sheen: 0.82,
      sheenRoughness: 0.46,
      sheenColor: new THREE.Color(0xc8dce8),
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      bumpMap: silkWeaveBump,
      bumpScale: 0.007,
      envMapIntensity: 1.1,
    });
    const sashMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.88, 0.42, silkWeaveRough),
      roughnessMap: silkWeaveRough,
      metalness: 0.04,
      sheen: 0.9,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(0xeef5fb),
      bumpMap: silkWeaveBump,
      bumpScale: 0.005,
      side: THREE.DoubleSide,
      envMapIntensity: 1.12,
    });
    const cliffMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.06, 0.78, stoneChiselRough),
      roughnessMap: stoneChiselRough,
      metalness: 0.05,
      bumpMap: stoneChiselBump,
      bumpScale: 0.022,
      envMapIntensity: 1.02,
    });
    const trunkMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.22, 0.8, woodGrainRough),
      roughnessMap: woodGrainRough,
      metalness: 0.02,
      bumpMap: woodGrainBump,
      bumpScale: 0.022,
      envMapIntensity: 0.98,
    });
    const canopyMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.02,
      sheen: 0.42,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x7ca692),
      bumpMap: stoneChiselBump,
      bumpScale: 0.008,
      envMapIntensity: 1.0,
    });
    const qiMat = mkPhys({
      color: 0xf2cf78,
      roughness: roughScale(0.56, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.88,
      clearcoat: 0.3,
      emissive: 0x6a4a12,
      emissiveIntensity: 0.3,
      side: THREE.DoubleSide,
      envMapIntensity: 1.44,
    });
    return (name: string) => {
      if (name === 'Plinth_Base') return plinthMat;
      if (name === 'Gilt_Accents') return giltMat;
      if (name === 'Taiji_Qi_Ribbons') return qiMat;
      if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffMat;
      if (name === 'Pine_Trunk') return trunkMat;
      if (name === 'Pine_Canopy') return canopyMat;
      if (name === 'Master_Sashes') return sashMat;
      return figMat;
    };
  }

  if (itemId === 'xuanwu_bronze') {
    const plinthMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.24,
      clearcoatRoughness: 0.36,
      bumpMap: lacquerGrainBump,
      bumpScale: 0.004,
      envMapIntensity: 0.94,
    });
    const giltMat = mkPhys({
      color: 0xeec66b,
      roughness: roughScale(0.56, 0.22, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      emissive: 0x352206,
      emissiveIntensity: 0.15,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.42,
    });

    if (finishId === 'yongle_gilt') {
      const goldShell = mkPhys({
        vertexColors: true,
        color: 0xfad886,
        roughness: roughScale(0.68, 0.26, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.91,
        clearcoat: 0.2,
        clearcoatRoughness: 0.26,
        emissive: 0x322106,
        emissiveIntensity: 0.12,
        bumpMap: bronzeBump,
        bumpScale: 0.013,
        envMapIntensity: 1.38,
      });
      const goldBody = mkPhys({
        vertexColors: true,
        color: 0xebc26c,
        roughness: roughScale(0.8, 0.31, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.87,
        clearcoat: 0.14,
        clearcoatRoughness: 0.3,
        emissive: 0x261805,
        emissiveIntensity: 0.11,
        bumpMap: bronzeBump,
        bumpScale: 0.011,
        envMapIntensity: 1.34,
      });
      const goldSerp = mkPhys({
        vertexColors: true,
        color: 0xfce096,
        roughness: roughScale(0.62, 0.24, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.93,
        clearcoat: 0.24,
        clearcoatRoughness: 0.22,
        emissive: 0x382508,
        emissiveIntensity: 0.16,
        bumpMap: bronzeBump,
        bumpScale: 0.012,
        envMapIntensity: 1.42,
      });
      const ironCloud = mkPhys({
        vertexColors: true,
        color: 0x58606d,
        roughness: roughScale(1.04, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.58,
        bumpMap: stoneChiselBump,
        bumpScale: 0.014,
        envMapIntensity: 1.15,
      });
      return (name: string) =>
        name === 'Plinth_Base'
          ? plinthMat
          : name === 'Gilt_Accents'
            ? giltMat
            : name === 'Cloud_Throne'
              ? ironCloud
              : name === 'Serpent_Coil'
                ? goldSerp
                : name === 'Tortoise_Body_Head'
                  ? goldBody
                  : goldShell;
    }

    if (finishId === 'qinglv_mineral') {
      const jadeShell = mkPhys({
        vertexColors: true,
        color: 0x5cc4c4,
        roughness: roughScale(1.05, 0.16, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.16,
        clearcoat: 0.9,
        clearcoatRoughness: 0.09,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.009,
        envMapIntensity: 1.32,
      });
      const jadeBody = mkPhys({
        vertexColors: true,
        color: 0x6ab4a2,
        roughness: roughScale(1.24, 0.24, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.18,
        clearcoat: 0.68,
        clearcoatRoughness: 0.14,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.24,
      });
      const jadeSerp = mkPhys({
        vertexColors: true,
        color: 0x76dcb8,
        roughness: roughScale(1.0, 0.15, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.24,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        emissive: 0x103026,
        emissiveIntensity: 0.15,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.36,
      });
      const stoneCloud = mkPhys({
        vertexColors: true,
        color: 0xa4bac6,
        roughness: roughScale(0.9, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.12,
        clearcoat: 0.24,
        clearcoatRoughness: 0.28,
        bumpMap: stoneChiselBump,
        bumpScale: 0.015,
        envMapIntensity: 1.12,
      });
      return (name: string) =>
        name === 'Plinth_Base'
          ? plinthMat
          : name === 'Gilt_Accents'
            ? giltMat
            : name === 'Cloud_Throne'
              ? stoneCloud
              : name === 'Serpent_Coil'
                ? jadeSerp
                : name === 'Tortoise_Body_Head'
                  ? jadeBody
                  : jadeShell;
    }

    // Default: Palace Museum Matte-Satin Antique Verdigris-Bronze (calibrated to ref_01_xuanwu!)
    const bronzeShell = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.12, 0.44, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.8,
      clearcoat: 0.08,
      clearcoatRoughness: 0.42,
      emissive: 0x0f0c08,
      emissiveIntensity: 0.06,
      bumpMap: bronzeBump,
      bumpScale: 0.017,
      envMapIntensity: 1.18,
    });
    const bronzeBody = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.16, 0.46, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.78,
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      emissive: 0x100d09,
      emissiveIntensity: 0.05,
      bumpMap: bronzeBump,
      bumpScale: 0.015,
      envMapIntensity: 1.15,
    });
    const serpMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.06, 0.42, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.76,
      clearcoat: 0.09,
      clearcoatRoughness: 0.38,
      emissive: 0x0a1814,
      emissiveIntensity: 0.07,
      bumpMap: bronzeBump,
      bumpScale: 0.016,
      envMapIntensity: 1.2,
    });
    const cloudMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.84, 0.54, stoneChiselRough),
      roughnessMap: stoneChiselRough,
      metalness: 0.56,
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      bumpMap: stoneChiselBump,
      bumpScale: 0.017,
      envMapIntensity: 1.1,
    });
    return (name: string) =>
      name === 'Plinth_Base'
        ? plinthMat
        : name === 'Gilt_Accents'
          ? giltMat
          : name === 'Cloud_Throne'
            ? cloudMat
            : name === 'Serpent_Coil'
              ? serpMat
              : name === 'Tortoise_Body_Head'
                ? bronzeBody
                : bronzeShell;
  }

  // Exhibit 03: Palace Museum Twelve Beams Carpentry
  interface BeamsPaletteSpec {
    readonly timber: number;
    readonly timberCoat: number;
    readonly timberCoatRough: number;
    readonly timberBump: THREE.CanvasTexture | null;
    readonly timberRough: THREE.CanvasTexture | null;
    readonly timberRoughScale: number;
    readonly timberRoughFallback: number;
    readonly wedge: number;
    readonly stone: number;
    readonly crown: number;
    readonly crownCoat: number;
    readonly crownCoatRough: number;
    readonly crownRoughScale: number;
    readonly crownRoughFallback: number;
    readonly crownBump: THREE.CanvasTexture | null;
    readonly crownRough: THREE.CanvasTexture | null;
  }

  const palettes: Record<'aged_nanmu' | 'dark_walnut' | 'imperial_vermilion', BeamsPaletteSpec> = {
    aged_nanmu: {
      timber: 0xf4e4d0,
      timberCoat: 0.26,
      timberCoatRough: 0.34,
      timberBump: woodGrainBump,
      timberRough: woodGrainRough,
      timberRoughScale: 0.94,
      timberRoughFallback: 0.44,
      wedge: 0xdcc0a8,
      stone: 0xffffff,
      crown: 0xffffff,
      crownCoat: 0.56,
      crownCoatRough: 0.2,
      crownRoughScale: 0.72,
      crownRoughFallback: 0.28,
      crownBump: lacquerGrainBump ?? woodGrainBump,
      crownRough: woodGrainRough,
    },
    dark_walnut: {
      timber: 0x76543e,
      timberCoat: 0.32,
      timberCoatRough: 0.3,
      timberBump: woodGrainBump,
      timberRough: woodGrainRough,
      timberRoughScale: 0.88,
      timberRoughFallback: 0.4,
      wedge: 0xedc66e,
      stone: 0x7a8490,
      crown: 0x8c6444,
      crownCoat: 0.38,
      crownCoatRough: 0.28,
      crownRoughScale: 0.84,
      crownRoughFallback: 0.34,
      crownBump: woodGrainBump,
      crownRough: woodGrainRough,
    },
    imperial_vermilion: {
      timber: 0xd04232,
      timberCoat: 0.62,
      timberCoatRough: 0.22,
      timberBump: lacquerGrainBump ?? woodGrainBump,
      timberRough: woodGrainRough,
      timberRoughScale: 0.68,
      timberRoughFallback: 0.3,
      wedge: 0xf0c76a,
      stone: 0xffffff,
      crown: 0x268292,
      crownCoat: 0.94,
      crownCoatRough: 0.08,
      crownRoughScale: 1.0,
      crownRoughFallback: 0.14,
      crownBump: celadonCrackleBump,
      crownRough: celadonCrackleRough,
    },
  };
  const pal =
    finishId === 'dark_walnut'
      ? palettes.dark_walnut
      : finishId === 'imperial_vermilion'
        ? palettes.imperial_vermilion
        : palettes.aged_nanmu;

  const timberMat = mkPhys({
    vertexColors: true,
    color: pal.timber,
    roughness: roughScale(pal.timberRoughScale, pal.timberRoughFallback, pal.timberRough),
    roughnessMap: pal.timberRough,
    metalness: 0.02,
    clearcoat: pal.timberCoat,
    clearcoatRoughness: pal.timberCoatRough,
    bumpMap: pal.timberBump,
    bumpScale: 0.016,
    envMapIntensity: 1.14,
  });
  const isMetallicWedge = finishId !== 'aged_nanmu';
  const wedgeMat = mkPhys({
    vertexColors: true,
    color: pal.wedge,
    roughness: isMetallicWedge
      ? roughScale(0.76, 0.28, bronzeRough)
      : roughScale(0.84, 0.38, woodGrainRough),
    roughnessMap: isMetallicWedge ? bronzeRough : woodGrainRough,
    metalness: isMetallicWedge ? 0.78 : 0.04,
    clearcoat: isMetallicWedge ? 0.22 : 0.34,
    clearcoatRoughness: 0.26,
    bumpMap: isMetallicWedge ? bronzeBump : woodGrainBump,
    bumpScale: 0.011,
    envMapIntensity: 1.24,
  });
  const stoneMat = mkPhys({
    vertexColors: true,
    color: pal.stone,
    roughness: roughScale(1.02, 0.72, stoneChiselRough),
    roughnessMap: stoneChiselRough,
    metalness: 0.05,
    clearcoat: 0.08,
    clearcoatRoughness: 0.42,
    bumpMap: stoneChiselBump,
    bumpScale: 0.018,
    envMapIntensity: 1.04,
  });
  const brassMat = mkPhys({
    color: 0xf0c96d,
    roughness: roughScale(0.58, 0.2, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.95,
    clearcoat: 0.24,
    clearcoatRoughness: 0.22,
    emissive: 0x342106,
    emissiveIntensity: 0.14,
    bumpMap: bronzeBump,
    bumpScale: 0.005,
    envMapIntensity: 1.42,
  });
  const mortiseMat = mkStd({
    vertexColors: true,
    color: 0x120c08,
    roughness: 0.94,
    metalness: 0.0,
  });
  const crownMat = mkPhys({
    vertexColors: finishId === 'aged_nanmu',
    color: pal.crown,
    roughness: roughScale(pal.crownRoughScale, pal.crownRoughFallback, pal.crownRough),
    roughnessMap: pal.crownRough,
    metalness: 0.05,
    clearcoat: pal.crownCoat,
    clearcoatRoughness: pal.crownCoatRough,
    bumpMap: pal.crownBump,
    bumpScale: 0.009,
    envMapIntensity: 1.24,
  });

  return (name: string, origMatName = '') => {
    const k = `${name} ${origMatName}`;
    if (k.includes('Brass')) return brassMat;
    if (k.includes('Stone') || k.includes('Pedestal')) return stoneMat;
    if (k.includes('Mortise')) return mortiseMat;
    if (k.includes('Wedge') || k.includes('Collar') || k.includes('Hardwood')) return wedgeMat;
    if (k.includes('Dougong') || k.includes('Vermilion')) return crownMat;
    return timberMat;
  };
}

const DISPOSE_TEXTURE_KEYS: readonly TexturePropKey[] = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
];

export function disposeObjectResources(
  root: THREE.Object3D,
  {
    disposeGeometry = false,
    onlyShopOwned = true,
  }: { readonly disposeGeometry?: boolean; readonly onlyShopOwned?: boolean } = {},
): void {
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (disposeGeometry && mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      try {
        mesh.geometry.dispose();
      } catch {
        // Ignore geometry disposal errors.
      }
    }
    if (!mesh.material) return;
    const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of arr) {
      if (!mat || seenMat.has(mat)) continue;
      const matUserData = mat.userData as OwnedMaterialUserData | undefined;
      if (onlyShopOwned && !matUserData?.shopOwned) continue;
      seenMat.add(mat);
      const texHolder = mat as unknown as Partial<Record<TexturePropKey, THREE.Texture | null>>;
      for (const texKey of DISPOSE_TEXTURE_KEYS) {
        const tx = texHolder[texKey];
        const txData = tx?.userData as SharedTextureUserData | undefined;
        if (tx && tx.isTexture && !txData?.sharedVitrineMap && !seenTex.has(tx)) {
          seenTex.add(tx);
          try {
            tx.dispose();
          } catch {
            // Ignore texture disposal errors.
          }
        }
      }
      try {
        mat.dispose();
      } catch {
        // Ignore material disposal errors.
      }
    }
  });
}
