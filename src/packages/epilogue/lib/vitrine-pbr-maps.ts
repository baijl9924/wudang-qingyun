/**
 * Wudang Craft Atelier — Lazy On-Demand Procedural Micro-PBR Texture Suite (256×256 Seamless Tiles)
 * Generates each material family (bronze, wood, stone, celadon, silk, lacquer) lazily on first use
 * so initial vitrine mount never wastes CPU/VRAM baking unused material sets.
 */

import * as THREE from 'three';
import type { VitrinePbrMaps } from './types';

interface SharedTextureUserData {
  sharedVitrineMap?: boolean;
}

interface PairedMaps {
  readonly bump?: THREE.CanvasTexture;
  readonly rough?: THREE.CanvasTexture;
}

const DISPOSE_POOL_SYM = Symbol('disposeVitrinePbrMaps');

interface DisposableVitrinePbrMaps extends VitrinePbrMaps {
  readonly [DISPOSE_POOL_SYM]?: () => void;
}

function createRng(initialSeed: number): () => number {
  let seed = initialSeed % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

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
 * Create a lazy procedural PBR micro-texture suite (256×256 seamless tiles) where each
 * material family is baked once on first property read and tracked for clean disposal.
 */
export function createVitrinePbrMaps(): VitrinePbrMaps {
  if (typeof document === 'undefined') return {};

  const createdTextures: THREE.CanvasTexture[] = [];
  const TILE_SIZE = 256;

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
    createdTextures.push(tex);
    return tex;
  };

  const makePairedMaps = (
    size: number,
    repeatX: number,
    repeatY: number,
    fillPixels: (bumpData: Uint8ClampedArray, roughData: Uint8ClampedArray, s: number) => void,
  ): PairedMaps => {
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

  let bronzeCache: PairedMaps | null = null;
  const getBronze = (): PairedMaps => {
    if (bronzeCache) return bronzeCache;
    const bronzeCoarse = buildTileableGrid(16, 1337);
    const bronzeMid = buildTileableGrid(64, 2719);
    const bronzeFine = buildTileableGrid(128, 4127);
    bronzeCache = makePairedMaps(TILE_SIZE, 4, 4, (bData, rData, s) => {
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
          const brush = sampleTileable(bronzeMid, 64, (u * 0.5) % 1, (v * 3.0) % 1);
          const pit = n2 < 0.24 ? (0.24 - n2) * 2.2 : 0;
          const h =
            0.52 + (n0 - 0.5) * 0.28 + (n1 - 0.5) * 0.22 + (brush - 0.5) * 0.16 - pit * 0.45;
          const bVal = clampByte(h * 255);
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
    return bronzeCache;
  };

  let woodCache: PairedMaps | null = null;
  const getWood = (): PairedMaps => {
    if (woodCache) return woodCache;
    const woodWarp = buildTileableGrid(8, 5309);
    const woodPore = buildTileableGrid(64, 6733);
    const woodFine = buildTileableGrid(128, 7919);
    woodCache = makePairedMaps(TILE_SIZE, 3, 3, (bData, rData, s) => {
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
          const latewood = ring * ring;
          const poreNoise = sampleTileable(woodPore, 64, (u * 2.0) % 1, (v * 0.5) % 1);
          const pore = poreNoise < 0.19 ? (0.19 - poreNoise) * 3.4 : 0;
          const fiber = sampleTileable(woodFine, 128, (u * 2.0) % 1, (v * 0.5) % 1);

          const h = 0.54 + (latewood - 0.5) * 0.24 + (fiber - 0.5) * 0.14 - pore * 0.42;
          const bVal = clampByte(h * 255);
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
    return woodCache;
  };

  let stoneCache: PairedMaps | null = null;
  const getStone = (): PairedMaps => {
    if (stoneCache) return stoneCache;
    const stoneBroad = buildTileableGrid(16, 4242);
    const stoneStrata = buildTileableGrid(32, 8111);
    const stoneGrit = buildTileableGrid(128, 9437);
    stoneCache = makePairedMaps(TILE_SIZE, 4, 4, (bData, rData, s) => {
      const invS = 1 / s;
      for (let y = 0; y < s; y++) {
        const v = y * invS;
        const rowOff = y * s * 4;
        for (let x = 0; x < s; x++) {
          const u = x * invS;
          const i = rowOff + x * 4;
          const n0 = sampleTileable(stoneBroad, 16, u, v);
          const strata = sampleTileable(stoneStrata, 32, (u + v * 0.5) % 1, (v * 2.0) % 1);
          const ridge = 1.0 - Math.abs(strata * 2.0 - 1.0);
          const grit = sampleTileable(stoneGrit, 128, u, v);
          const micaSpark = grit > 0.88 ? (grit - 0.88) * 2.5 : 0;

          const h = 0.48 + (n0 - 0.5) * 0.36 + (ridge - 0.5) * 0.3 + (grit - 0.5) * 0.24;
          const bVal = clampByte(h * 255);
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
    return stoneCache;
  };

  let celadonCache: PairedMaps | null = null;
  const getCeladon = (): PairedMaps => {
    if (celadonCache) return celadonCache;
    const bCv = document.createElement('canvas');
    bCv.width = TILE_SIZE;
    bCv.height = TILE_SIZE;
    const bCtx = bCv.getContext('2d');

    const rCv = document.createElement('canvas');
    rCv.width = TILE_SIZE;
    rCv.height = TILE_SIZE;
    const rCtx = rCv.getContext('2d');

    if (!bCtx || !rCtx) {
      celadonCache = {};
      return celadonCache;
    }

    bCtx.fillStyle = 'rgb(142,142,142)';
    bCtx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    rCtx.fillStyle = 'rgb(28,28,28)';
    rCtx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    const rnd = createRng(9001);
    for (let m = 0; m < 120; m++) {
      const mx = rnd() * TILE_SIZE;
      const my = rnd() * TILE_SIZE;
      const mr = 7 + rnd() * 13;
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
      for (let ox = -TILE_SIZE; ox <= TILE_SIZE; ox += TILE_SIZE) {
        for (let oy = -TILE_SIZE; oy <= TILE_SIZE; oy += TILE_SIZE) {
          ctx.beginPath();
          ctx.moveTo(x0 + ox, y0 + oy);
          ctx.lineTo(x1 + ox, y1 + oy);
          ctx.stroke();
        }
      }
    };

    for (let k = 0; k < 68; k++) {
      let x = rnd() * TILE_SIZE;
      let y = rnd() * TILE_SIZE;
      let a = rnd() * Math.PI * 2;
      const primary = k < 28;
      bCtx.strokeStyle = primary ? 'rgba(34,34,34,0.82)' : 'rgba(72,72,72,0.52)';
      bCtx.lineWidth = primary ? 1.0 : 0.6;
      rCtx.strokeStyle = primary ? 'rgba(138,138,138,0.86)' : 'rgba(92,92,92,0.58)';
      rCtx.lineWidth = primary ? 1.4 : 0.85;

      const steps = primary ? 7 : 4;
      for (let step = 0; step < steps; step++) {
        a += (rnd() - 0.5) * 1.05;
        const len = (primary ? 12 : 7) + rnd() * 14;
        const nx = x + Math.cos(a) * len;
        const ny = y + Math.sin(a) * len;
        drawWrappedSegment(bCtx, x, y, nx, ny);
        drawWrappedSegment(rCtx, x, y, nx, ny);
        x = ((nx % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
        y = ((ny % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
      }
    }

    celadonCache = {
      bump: finalizeSharedTex(bCv, 3, 3),
      rough: finalizeSharedTex(rCv, 3, 3),
    };
    return celadonCache;
  };

  let silkCache: PairedMaps | null = null;
  const getSilk = (): PairedMaps => {
    if (silkCache) return silkCache;
    const silkSlub = buildTileableGrid(32, 31415);
    silkCache = makePairedMaps(TILE_SIZE, 8, 8, (bData, rData, s) => {
      const invS = 1 / s;
      const TWO_PI = Math.PI * 2;
      for (let y = 0; y < s; y++) {
        const v = y * invS;
        const rowOff = y * s * 4;
        for (let x = 0; x < s; x++) {
          const u = x * invS;
          const i = rowOff + x * 4;
          const slub = sampleTileable(silkSlub, 32, u, v);
          const warp = Math.sin((u * 32 + v * 32) * TWO_PI) * 0.5 + 0.5;
          const weft = Math.sin((u * 32 - v * 16) * TWO_PI) * 0.5 + 0.5;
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
    return silkCache;
  };

  let lacquerBuilt = false;
  let lacquerGrainBump: THREE.CanvasTexture | undefined;
  const getLacquer = (): THREE.CanvasTexture | undefined => {
    if (lacquerBuilt) return lacquerGrainBump;
    lacquerBuilt = true;
    const lCv = document.createElement('canvas');
    lCv.width = TILE_SIZE;
    lCv.height = TILE_SIZE;
    const lCtx = lCv.getContext('2d');
    if (lCtx) {
      const lImg = lCtx.createImageData(TILE_SIZE, TILE_SIZE);
      const lGrid = buildTileableGrid(32, 6011);
      const lFine = buildTileableGrid(128, 7013);
      const invS = 1 / TILE_SIZE;
      for (let y = 0; y < TILE_SIZE; y++) {
        const v = y * invS;
        const rowOff = y * TILE_SIZE * 4;
        for (let x = 0; x < TILE_SIZE; x++) {
          const u = x * invS;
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
    return lacquerGrainBump;
  };

  const maps: DisposableVitrinePbrMaps = {
    get bronzeBump() {
      return getBronze().bump;
    },
    get bronzeRough() {
      return getBronze().rough;
    },
    get woodGrainBump() {
      return getWood().bump;
    },
    get woodGrainRough() {
      return getWood().rough;
    },
    get stoneChiselBump() {
      return getStone().bump;
    },
    get stoneChiselRough() {
      return getStone().rough;
    },
    get celadonCrackleBump() {
      return getCeladon().bump;
    },
    get celadonCrackleRough() {
      return getCeladon().rough;
    },
    get silkWeaveBump() {
      return getSilk().bump;
    },
    get silkWeaveRough() {
      return getSilk().rough;
    },
    get lacquerGrainBump() {
      return getLacquer();
    },
    [DISPOSE_POOL_SYM]() {
      for (const tx of createdTextures) {
        try {
          tx.dispose();
        } catch {
          // Ignore texture disposal errors.
        }
      }
      createdTextures.length = 0;
      bronzeCache = null;
      woodCache = null;
      stoneCache = null;
      celadonCache = null;
      silkCache = null;
      lacquerGrainBump = undefined;
      lacquerBuilt = false;
    },
  };

  return maps;
}

/** Dispose only PBR maps that were actually materialized, without triggering lazy getters. */
export function disposeVitrinePbrMaps(maps: VitrinePbrMaps): void {
  const disposable = maps as DisposableVitrinePbrMaps;
  if (typeof disposable[DISPOSE_POOL_SYM] === 'function') {
    disposable[DISPOSE_POOL_SYM]();
    return;
  }
  for (const tx of Object.values(maps)) {
    if (tx && typeof tx.dispose === 'function') {
      try {
        tx.dispose();
      } catch {
        // Ignore texture disposal errors.
      }
    }
  }
}
