/**
 * Wudang Shichen 3D Exhibit — Procedural Walnut Wood-Grain, Cotton Paper Tooth & Foil Roughness Maps
 */

import * as THREE from 'three';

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

  // 3. Front lacquer-brocade + gilded foil-zone roughness map (3:2 matching 1440×960 layout)
  const frontFoilRough = mkTex(360, 240, 1, 1, (ctx, w, h) => {
    // Velvety damask cotton brocade base (~0.56 roughness)
    ctx.fillStyle = 'rgb(144,144,144)';
    ctx.fillRect(0, 0, w, h);

    // Satin photographic palace window zone on left (~0.28 roughness)
    ctx.fillStyle = 'rgb(72,72,72)';
    ctx.fillRect(w * 0.058, h * 0.09, w * 0.628, h * 0.81);

    // Gleaming hot-stamped gold-foil borders, palace window bezel & right plaque (~0.16 roughness)
    ctx.strokeStyle = 'rgb(40,40,40)';
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.026, h * 0.038, w * 0.948, h * 0.924);
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.056, h * 0.088, w * 0.632, h * 0.814);

    // Vertical embossed gold title plaque & cloud emblem on right panel
    ctx.strokeStyle = 'rgb(38,38,38)';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.768, h * 0.145, w * 0.072, h * 0.36);

    // Corner fret gold accents
    ctx.fillStyle = 'rgb(42,42,42)';
    const cw = w * 0.048;
    const ch = h * 0.072;
    ctx.fillRect(w * 0.022, h * 0.032, cw, ch);
    ctx.fillRect(w * 0.978 - cw, h * 0.032, cw, ch);
    ctx.fillRect(w * 0.022, h * 0.968 - ch, cw, ch);
    ctx.fillRect(w * 0.978 - cw, h * 0.968 - ch, cw, ch);
  });

  return { walnutBump, walnutRough, paperBump, frontFoilRough };
}
