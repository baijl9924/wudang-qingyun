/**
 * Wudang Craft Atelier — 1024×1024 Engraved Xiantian Bagua × 24 Solar Terms Plinth Dial Maps
 */

import * as THREE from 'three';

export interface PlinthTopMaps {
  readonly map: THREE.CanvasTexture | null;
  readonly roughnessMap: THREE.CanvasTexture | null;
  readonly bumpMap: THREE.CanvasTexture | null;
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

    rCtx.save();
    rCtx.strokeStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.lineWidth = lineWidth + 1.0;
    rCtx.lineCap = 'butt';
    rCtx.lineJoin = 'miter';
    drawPath(rCtx);
    rCtx.stroke();
    rCtx.restore();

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

  // 3. Outer 24 Solar Terms (`二十四节气`) & 72 Pentads (`七十二候`) Precision Compass Ring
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

  // Subtle geometric Ming cloud-fret border nestled between outer rim and compass ticks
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

  // 4. 8 Bagua Palace Divider Spokes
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

  // 5. Bold Brushed-Gold Xiantian Bagua (`先天八卦`) Trigrams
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
    ctx.fillRect(x0, yCenter - h * 0.5, w, h);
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

    drawTriSet(bCtx, 'rgb(64,64,64)', 2.4);
    drawTriSet(bCtx, 'rgb(214,214,214)', -0.6);
    drawTriSet(rCtx, 'rgb(42,42,42)', 1.2);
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

  cCtx.save();
  cCtx.translate(cx, cy);
  cCtx.rotate(taijiRot);
  cCtx.fillStyle = '#0f131b';
  cCtx.beginPath();
  cCtx.arc(0, 0, rTaiji, 0, Math.PI * 2);
  cCtx.fill();

  const goldGrad = cCtx.createLinearGradient(-rTaiji, -rTaiji, rTaiji, rTaiji);
  goldGrad.addColorStop(0, '#e2be76');
  goldGrad.addColorStop(0.5, '#caa054');
  goldGrad.addColorStop(1, '#dcba72');
  cCtx.fillStyle = goldGrad;
  traceYangHalf(cCtx);
  cCtx.fill();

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
