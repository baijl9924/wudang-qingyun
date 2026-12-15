/**
 * Wudang Shichen 3D Exhibit — Procedural Walnut Wood-Grain, Cotton Paper Tooth & Foil Roughness Maps
 */

import * as THREE from 'three';
import {
  computePostcardFrontLayout,
  drawFourCornerFrets,
  tracePalaceWindowPath,
} from '../lib/canvas-primitives';

export interface EaselAndPaperMaps {
  readonly walnutBump: THREE.CanvasTexture | null;
  readonly walnutRough: THREE.CanvasTexture | null;
  readonly paperBump: THREE.CanvasTexture | null;
  readonly frontFoilRough: THREE.CanvasTexture | null;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

/**
 * Generate lightweight self-contained procedural walnut wood-grain, cotton-paper tooth,
 * and postcard front foil-zone roughness maps (safe in headless and mock-canvas tests).
 */
export function createEaselAndPaperMaps(): EaselAndPaperMaps {
  if (typeof document === 'undefined') {
    return { walnutBump: null, walnutRough: null, paperBump: null, frontFoilRough: null };
  }

  const mkTex = (
    w: number,
    h: number,
    repeatX: number,
    repeatY: number,
    paint: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  ): THREE.CanvasTexture | null => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    paint(ctx, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  };

  // 1. Hand-rubbed American Black Walnut paired bump + roughness maps
  let walnutBump: THREE.CanvasTexture | null = null;
  let walnutRough: THREE.CanvasTexture | null = null;
  {
    const size = 256;
    const bCv = document.createElement('canvas');
    bCv.width = size;
    bCv.height = size;
    const bCtx = bCv.getContext('2d');
    const rCv = document.createElement('canvas');
    rCv.width = size;
    rCv.height = size;
    const rCtx = rCv.getContext('2d');

    if (bCtx && rCtx) {
      const bImg = bCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);
      const TWO_PI = Math.PI * 2;
      let seed = 7331;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let y = 0; y < size; y++) {
        const v = y / size;
        const row = y * size * 4;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const i = row + x * 4;
          const warp = Math.sin(u * TWO_PI * 2.0 + Math.cos(v * TWO_PI) * 1.4) * 0.42;
          const ring = Math.sin((v * 9.0 + warp) * TWO_PI) * 0.5 + 0.5;
          const fiber = Math.sin(v * 82.0 + Math.cos(u * 14.0) * 1.8) * 0.5 + 0.5;
          const n = rnd();
          const pore = n < 0.08 ? (0.08 - n) * 5.0 : 0;

          const bVal = clampByte(
            (0.52 + (ring - 0.5) * 0.26 + (fiber - 0.5) * 0.14 - pore * 0.4) * 255,
          );
          const rVal = clampByte(
            Math.min(
              0.76,
              Math.max(0.32, 0.36 + (1 - ring) * 0.15 + pore * 0.34 + (1 - fiber) * 0.08),
            ) * 255,
          );
          bImg.data[i] = bVal;
          bImg.data[i + 1] = bVal;
          bImg.data[i + 2] = bVal;
          bImg.data[i + 3] = 255;

          rImg.data[i] = rVal;
          rImg.data[i + 1] = rVal;
          rImg.data[i + 2] = rVal;
          rImg.data[i + 3] = 255;
        }
      }
      bCtx.putImageData(bImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      walnutBump = new THREE.CanvasTexture(bCv);
      walnutBump.wrapS = THREE.RepeatWrapping;
      walnutBump.wrapT = THREE.RepeatWrapping;
      walnutBump.repeat.set(2, 2);
      walnutBump.anisotropy = 4;

      walnutRough = new THREE.CanvasTexture(rCv);
      walnutRough.wrapS = THREE.RepeatWrapping;
      walnutRough.wrapT = THREE.RepeatWrapping;
      walnutRough.repeat.set(2, 2);
      walnutRough.anisotropy = 4;
    }
  }

  // 2. 800g Heavy Cotton / Xuan Art Paper micro-tooth bump texture
  const paperBump = mkTex(256, 256, 4, 3, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    let seed = 104729;
    const rnd = (): number => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        const laid = Math.sin(y * 0.55 + Math.sin(x * 0.12) * 1.4) * 10;
        const grain = (rnd() - 0.5) * 44;
        const v = clampByte(128 + laid + grain);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // 3. Front lacquer-brocade + gilded foil-zone roughness map (exact 3:2 shared layout)
  const frontFoilRough = mkTex(720, 480, 1, 1, (ctx, w, h) => {
    const { sc, m, fSize, fOff, wx, wy, ww, wh, wCut, cartX, cartY, cartW, cartH } =
      computePostcardFrontLayout(w, h);

    // Velvety damask cotton brocade base (~0.61 roughness)
    ctx.fillStyle = 'rgb(156,156,156)';
    ctx.fillRect(0, 0, w, h);

    // Satin photographic palace window zone on left (~0.36 roughness, exact chamfered path)
    ctx.fillStyle = 'rgb(92,92,92)';
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.fill();

    // Brushed gold-foil outer frame & palace window bezel (~0.27 roughness, no dark studio blotches)
    const foilStroke = 'rgb(68,68,68)';
    ctx.strokeStyle = foilStroke;
    ctx.lineWidth = Math.max(1.5, 3.0 * sc);
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);

    ctx.lineWidth = Math.max(1.8, 3.6 * sc);
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.stroke();

    // Vertical embossed gold title plaque border (aligned pixel-for-pixel with renderPostcardFront)
    ctx.strokeStyle = 'rgb(64,64,64)';
    ctx.lineWidth = Math.max(1.6, 3.2 * sc);
    ctx.strokeRect(cartX, cartY, cartW, cartH);

    // Four corner frets traced as crisp hairlines (never solid corner fill squares)
    drawFourCornerFrets(
      ctx,
      fOff,
      fOff,
      w - fOff,
      h - fOff,
      fSize,
      foilStroke,
      Math.max(1.2, 2.2 * sc),
    );
  });

  return { walnutBump, walnutRough, paperBump, frontFoilRough };
}
