import * as THREE from 'three';

/**
 * Procedural PBR Relief Maps & Bluestone Craft Shaders for Act 2 (紫霄崇台):
 *  - Sculpted 3D Cloud-Dragon Danbi (`云龙丹陛`) heightfield + geometry + PBR maps
 *  - Carved Bluestone Courtyard Balustrade (`须弥雕石栏板`) PBR maps
 *  - Antique Cast Ming Bronze Patina & Embossed 「紫霄宫」 Inscription PBR maps
 *  - World-space weathered Wudang bluestone ashlar shader patch
 */

export interface PbrThreeMapSet {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
}

function hash2(x: number, y: number): number {
  let h = Math.imul((x * 1024) | 0, 374761393) ^ Math.imul((y * 1024) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function vnoise(x: number, y: number, px: number, py: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((iy % py) + py) % py;
  const y1 = (y0 + 1) % py;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy;
}

function buildNormalCanvasFromHeight(
  hBuf: Float32Array,
  W: number,
  H: number,
  strength: number,
  wrapX = true,
  wrapY = true,
  targetCanvas?: HTMLCanvasElement,
): HTMLCanvasElement {
  const cv = targetCanvas ?? document.createElement('canvas');
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const ym = wrapY ? (y - 1 + H) % H : Math.max(0, y - 1);
    const yp = wrapY ? (y + 1) % H : Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xm = wrapX ? (x - 1 + W) % W : Math.max(0, x - 1);
      const xp = wrapX ? (x + 1) % W : Math.min(W - 1, x + 1);
      const dx = ((hBuf[y * W + xp] ?? 0) - (hBuf[y * W + xm] ?? 0)) * strength;
      const dy = ((hBuf[yp * W + x] ?? 0) - (hBuf[ym * W + x] ?? 0)) * strength;
      const inv = 1.0 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * W + x) * 4;
      img.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function toTex(
  cv: HTMLCanvasElement,
  srgb: boolean,
  maxAniso = 4,
  repeat = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = maxAniso;
  return t;
}

function createBlankMapSet(srgbColor: [number, number, number]): PbrThreeMapSet {
  const mk = (rgba: [number, number, number, number], srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: mk([...srgbColor, 255], true),
    normalMap: mk([128, 128, 255, 255], false),
    roughnessMap: mk([220, 220, 220, 255], false),
  };
}

function smoothBell(d: number, radius: number): number {
  const t = Math.min(1.0, Math.abs(d) / Math.max(radius, 0.0001));
  const s = 1.0 - t * t;
  return s * s;
}

const DANBI_LIMBS: readonly (readonly [number, number, number, number])[] = [
  [0.33, 0.34, 0.105, 0.046],
  [0.67, 0.44, 0.105, 0.046],
  [0.33, 0.58, 0.105, 0.046],
  [0.67, 0.67, 0.105, 0.046],
];

const DANBI_CLOUDS: readonly (readonly [number, number, number])[] = [
  [0.24, 0.17, 0.092],
  [0.76, 0.17, 0.092],
  [0.22, 0.31, 0.1],
  [0.78, 0.31, 0.1],
  [0.24, 0.46, 0.096],
  [0.76, 0.46, 0.096],
  [0.22, 0.61, 0.1],
  [0.78, 0.61, 0.1],
  [0.25, 0.73, 0.092],
  [0.75, 0.73, 0.092],
];

export function evalDanbiReliefHeight(u: number, v: number): number {
  const bx = Math.min(u, 1.0 - u);
  const by = Math.min(v, 1.0 - v);
  const bDist = Math.min(bx * 2.0, by * 4.0);
  if (bDist < 0.072) {
    const ridge = smoothBell(bDist - 0.036, 0.032);
    return 0.22 + 0.14 * ridge;
  }
  const innerFrame = smoothBell(bDist - 0.098, 0.016) * 0.16;

  let h = 0.12 + innerFrame;

  // Crisp deeply carved sea waves & sacred cliff peak at bottom (海水江崖, v in [0.74, 0.96])
  if (v > 0.74 && v < 0.96) {
    const waveEnv = Math.min(1.0, (v - 0.74) / 0.05) * Math.min(1.0, (0.96 - v) / 0.035);
    const waveX = (u * 5.0) % 1.0;
    const waveY = ((v - 0.74) * 18.0) % 1.0;
    const arch = Math.sqrt(Math.max(0.0, 1.0 - Math.pow((waveX - 0.5) * 2.0, 2)));
    const crest = smoothBell(waveY - arch * 0.65, 0.28);
    h = Math.max(h, 0.12 + crest * 0.58 * waveEnv);
    const peakW = 0.145 * Math.max(0.0, (v - 0.76) / 0.18);
    if (Math.abs(u - 0.5) < peakW) {
      const pf = 1.0 - Math.abs(u - 0.5) / Math.max(peakW, 0.001);
      h = Math.max(h, 0.26 + 0.62 * pf * waveEnv);
    }
  }

  // Sculpted S-Coiled Imperial Ming Cloud Dragon (高浮雕盘龙, v in [0.11, 0.84])
  if (v > 0.11 && v < 0.84) {
    const bodyT = (v - 0.21) / 0.57;
    const bodyMask = bodyT >= 0.0 && bodyT <= 1.0 ? Math.sin(bodyT * Math.PI) ** 0.32 : 0.0;
    const spineU = 0.5 + 0.2 * Math.sin(bodyT * Math.PI * 2.55 + 0.35);
    const du = u - spineU;
    const bodyW = 0.088 + 0.024 * Math.sin(bodyT * Math.PI);
    const torso = smoothBell(du, bodyW) * bodyMask;
    const scales = 0.82 + 0.18 * Math.sin(v * 155.0 + du * 46.0);
    const dorsal = smoothBell(du, bodyW * 0.28) * bodyMask * 0.32;
    h = Math.max(h, 0.08 + (torso * 0.78 * scales + dorsal));

    const dh = Math.hypot((u - 0.5) * 1.15, (v - 0.22) * 2.35);
    const head = smoothBell(dh, 0.16);
    const brow = smoothBell(Math.hypot((u - 0.5) * 1.4, (v - 0.2) * 3.1), 0.08);
    h = Math.max(h, 0.1 + head * 0.84 + brow * 0.2);

    const dp = Math.hypot((u - 0.5) * 1.2, (v - 0.12) * 2.5);
    const pearl = smoothBell(dp, 0.078);
    const pearlHalo = smoothBell(Math.abs(dp - 0.108), 0.024) * 0.44;
    h = Math.max(h, 0.1 + pearl * 0.9 + pearlHalo);

    for (let i = 0; i < DANBI_LIMBS.length; i++) {
      const limb = DANBI_LIMBS[i]!;
      const ld = Math.hypot((u - limb[0]) / limb[2], (v - limb[1]) / limb[3]);
      h = Math.max(h, 0.1 + smoothBell(ld, 1.0) * 0.64);
    }
  }

  // Crisp High-Relief Ruyi Cloud Scrolls (高浮雕祥云卷草)
  for (let i = 0; i < DANBI_CLOUDS.length; i++) {
    const cloud = DANBI_CLOUDS[i]!;
    const du = u - cloud[0];
    const dv = v - cloud[1];
    const dc = Math.hypot(du * 1.05, dv * 2.15);
    const puff = smoothBell(dc, cloud[2] * 1.4);
    const swirl = 0.68 + 0.32 * Math.sin(Math.atan2(dv * 2.0, du) * 3.0 + dc * 30.0);
    h = Math.max(h, 0.1 + puff * 0.62 * swirl);
  }

  const grain =
    vnoise(u * 24.0, v * 48.0, 24, 48) * 0.6 + vnoise(u * 68.0, v * 136.0, 68, 136) * 0.4;
  return Math.min(1.0, Math.max(0.0, h * 0.9 + grain * 0.1));
}

export function applyWudangBluestoneCraftShader(
  mat: THREE.MeshStandardMaterial,
  {
    cacheKey: _cacheKey,
    baseY,
    indirectScale = 0.5,
    directScale = 1.3,
    mossGain = 0.24,
    mortarGain = 0.2,
  }: {
    readonly cacheKey: string;
    readonly baseY: number;
    readonly indirectScale?: number;
    readonly directScale?: number;
    readonly mossGain?: number;
    readonly mortarGain?: number;
  },
): THREE.MeshStandardMaterial {
  void _cacheKey;
  const uStoneBaseY = { value: baseY };
  const uStoneParams = {
    value: new THREE.Vector4(indirectScale, directScale, mossGain, mortarGain),
  };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStoneBaseY = uStoneBaseY;
    shader.uniforms.uStoneParams = uStoneParams;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vStoneW;\nvarying vec3 vStoneWN;',
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vStoneWN = normalize(mat3(modelMatrix) * objectNormal);`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vStoneW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uStoneBaseY;
         uniform vec4 uStoneParams;
         varying vec3 vStoneW;
         varying vec3 vStoneWN;
         float stHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec2 blockCoord = vec2(vStoneW.x * 1.15 + vStoneW.z * 0.95, (vStoneW.y - uStoneBaseY) * 2.65);
         float rowIdx = floor(blockCoord.y);
         vec2 ashCell = vec2(blockCoord.x + mod(rowIdx, 2.0) * 0.5, blockCoord.y);
         vec2 cellId = floor(ashCell);
         vec2 cellF = fract(ashCell);
         float blockVar = 0.88 + 0.24 * stHash(cellId);
         float mortarH = smoothstep(0.0, 0.055, cellF.y) * (1.0 - smoothstep(0.945, 1.0, cellF.y));
         float mortarV = smoothstep(0.0, 0.032, cellF.x) * (1.0 - smoothstep(0.968, 1.0, cellF.x));
         float mortar = mix(1.0 - uStoneParams.w, 1.0, mortarH * mortarV);
         float baseDamp = 1.0 - smoothstep(-0.08, 0.88, vStoneW.y - uStoneBaseY);
         float mossNoise = stHash(floor(vStoneW.xz * 2.2) + floor(vStoneW.y * 2.0));
         diffuseColor.rgb *= vec3(0.96, 0.98, 0.94) * blockVar * mortar;
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.64, 0.52), baseDamp * uStoneParams.z * (0.55 + 0.45 * mossNoise));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         reflectedLight.indirectDiffuse *= vec3(0.76, 0.84, 0.96) * uStoneParams.x;
         reflectedLight.directDiffuse *= vec3(1.16, 1.07, 0.92) * uStoneParams.y;`,
      );
  };
  mat.customProgramCacheKey = () => 'wudang_bluestone_craft_unified_v1';
  mat.needsUpdate = true;
  return mat;
}

export function buildSculpted3DDanbiGeometry(
  width: number,
  length: number,
  reliefDepth = 0.115,
): THREE.BufferGeometry {
  const segX = 80;
  const segZ = 160;
  const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = 1.0 - uv.getY(i);
    const h = evalDanbiReliefHeight(u, v);
    pos.setY(i, h * reliefDepth);
    const cavity = 0.72 + 0.28 * h;
    cols[i * 3] = Math.min(1.0, cavity * 1.0);
    cols[i * 3 + 1] = Math.min(1.0, cavity * 0.99);
    cols[i * 3 + 2] = Math.min(1.0, cavity * 0.93);
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

export function makeDanbiDragonReliefMaps(maxAniso = 4): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([146, 148, 144]);
  }
  const W = 512;
  const H = 1024;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([146, 148, 144]);

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const idx = (y * W + x) * 4;
      const h = evalDanbiReliefHeight(u, v);
      const micro = vnoise(u * 32, v * 64, 32, 64) * 0.55 + vnoise(u * 96, v * 192, 96, 192) * 0.45;
      hBuf[y * W + x] = h * 0.86 + micro * 0.14;

      const ao = 0.54 + 0.46 * h;
      const weather = 0.92 + (micro - 0.5) * 0.18;
      const tone = ao * weather;
      dImg.data[idx] = Math.min(255, Math.max(0, Math.round(216 * tone)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(209 * tone)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(192 * tone)));
      dImg.data[idx + 3] = 255;

      const rv = Math.min(
        255,
        Math.max(204, Math.round((0.97 - h * 0.1 + (0.5 - micro) * 0.05) * 255)),
      );
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 13.0, false, false);

  return {
    map: toTex(diffCv, true, maxAniso, false),
    normalMap: toTex(norCv, false, maxAniso, false),
    roughnessMap: toTex(rghCv, false, maxAniso, false),
  };
}

export interface DanbiAsyncBakeHandle {
  /** Synchronously finishes any remaining rows if Act 2 enters view before idle slices complete. */
  flushNow(): void;
  /** Cancels pending async slices safely on disposal. */
  cancel(): void;
}

/**
 * Non-blocking time-sliced version of `makeDanbiDragonReliefMaps`: produces the exact
 * bit-identical 512x1024 diffuse, roughness, and Sobel normal maps while capping each
 * main-thread slice to `budgetMs` (~4.5ms) so Act 1 never drops a frame.
 */
export function createDanbiDragonReliefMapsAsync(
  maxAniso = 4,
  onReady: (maps: PbrThreeMapSet) => void,
  { budgetMs = 4.5 }: { readonly budgetMs?: number } = {},
): DanbiAsyncBakeHandle {
  if (typeof document === 'undefined') {
    onReady(createBlankMapSet([146, 148, 144]));
    return { flushNow: () => {}, cancel: () => {} };
  }

  const W = 512;
  const H = 1024;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  diffCv.width = rghCv.width = norCv.width = W;
  diffCv.height = rghCv.height = norCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  const nCtx = norCv.getContext('2d');
  if (!dCtx || !gCtx || !nCtx) {
    onReady(createBlankMapSet([146, 148, 144]));
    return { flushNow: () => {}, cancel: () => {} };
  }

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);
  const nImg = nCtx.createImageData(W, H);

  let phase: 0 | 1 | 2 = 0; // 0 = height+diff+rough, 1 = normal Sobel, 2 = done
  let row = 0;
  let cancelled = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  function stepHeightRow(y: number): void {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const idx = (y * W + x) * 4;
      const h = evalDanbiReliefHeight(u, v);
      const micro = vnoise(u * 32, v * 64, 32, 64) * 0.55 + vnoise(u * 96, v * 192, 96, 192) * 0.45;
      hBuf[y * W + x] = h * 0.86 + micro * 0.14;

      const ao = 0.54 + 0.46 * h;
      const weather = 0.92 + (micro - 0.5) * 0.18;
      const tone = ao * weather;
      dImg.data[idx] = Math.min(255, Math.max(0, Math.round(216 * tone)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(209 * tone)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(192 * tone)));
      dImg.data[idx + 3] = 255;

      const rv = Math.min(
        255,
        Math.max(204, Math.round((0.97 - h * 0.1 + (0.5 - micro) * 0.05) * 255)),
      );
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }

  function stepNormalRow(y: number): void {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(W - 1, x + 1);
      const dx = ((hBuf[y * W + xp] ?? 0) - (hBuf[y * W + xm] ?? 0)) * 13.0;
      const dy = ((hBuf[yp * W + x] ?? 0) - (hBuf[ym * W + x] ?? 0)) * 13.0;
      const inv = 1.0 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * W + x) * 4;
      nImg.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }

  function finalize(): void {
    if (phase === 2 || cancelled) return;
    phase = 2;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    dCtx!.putImageData(dImg, 0, 0);
    gCtx!.putImageData(gImg, 0, 0);
    nCtx!.putImageData(nImg, 0, 0);
    onReady({
      map: toTex(diffCv, true, maxAniso, false),
      normalMap: toTex(norCv, false, maxAniso, false),
      roughnessMap: toTex(rghCv, false, maxAniso, false),
    });
  }

  function runWork(maxMs: number): void {
    if (cancelled || phase === 2) return;
    const now = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
    const deadline = maxMs > 0 ? now() + maxMs : Number.POSITIVE_INFINITY;
    while (phase < 2) {
      if (phase === 0) {
        stepHeightRow(row);
        row += 1;
        if (row >= H) {
          phase = 1;
          row = 0;
        }
      } else {
        stepNormalRow(row);
        row += 1;
        if (row >= H) {
          finalize();
          return;
        }
      }
      if ((row & 7) === 0 && now() >= deadline) break;
    }
    if (phase < 2 && !cancelled) {
      timerId = setTimeout(() => {
        timerId = null;
        runWork(budgetMs);
      }, 18);
    }
  }

  timerId = setTimeout(() => {
    timerId = null;
    runWork(budgetMs);
  }, 16);

  return {
    flushNow(): void {
      if (cancelled || phase === 2) return;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      runWork(0);
    },
    cancel(): void {
      cancelled = true;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
  };
}

export function makeCarvedBalustradeMaps(maxAniso = 4): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([76, 90, 100]);
  }
  const W = 256;
  const H = 128;
  const relCv = document.createElement('canvas');
  relCv.width = W;
  relCv.height = H;
  const ctx = relCv.getContext('2d');
  if (!ctx) return createBlankMapSet([76, 90, 100]);

  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = '#9c9c9c';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.5, 42, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34, H * 0.5);
  ctx.lineTo(W * 0.5 - 48, H * 0.5);
  ctx.moveTo(W * 0.5 + 48, H * 0.5);
  ctx.lineTo(W - 34, H * 0.5);
  ctx.stroke();

  const relData = ctx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([76, 90, 100]);

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const carve = (relData[idx] ?? 0) / 255.0;
      const grain = vnoise(u * 16, v * 8, 16, 8) * 0.6 + vnoise(u * 48, v * 24, 48, 24) * 0.4;
      hBuf[y * W + x] = carve * 0.74 + grain * 0.26;
      const ao = 0.52 + 0.48 * carve;
      const t = (0.88 + (grain - 0.5) * 0.14) * ao;
      dImg.data[idx] = Math.min(255, Math.round(218 * t));
      dImg.data[idx + 1] = Math.min(255, Math.round(211 * t));
      dImg.data[idx + 2] = Math.min(255, Math.round(198 * t));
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
    roughnessMap: toTex(rghCv, false, maxAniso, true),
  };
}

export function makeMingBronzeCenserMaps(
  maxAniso = 4,
  isDisposed: () => boolean = () => false,
): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([64, 50, 34]);
  }
  const W = 512;
  const H = 256;
  const relCv = document.createElement('canvas');
  relCv.width = W;
  relCv.height = H;
  const ctx = relCv.getContext('2d');
  if (!ctx) return createBlankMapSet([64, 50, 34]);

  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  diffCv.width = rghCv.width = norCv.width = W;
  diffCv.height = rghCv.height = norCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([64, 50, 34]);

  const bake = (): void => {
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(0, 0, W, H);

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
    ctx.fillStyle = '#d8d8d8';
    for (let x = 12; x < W; x += 24) {
      ctx.beginPath();
      ctx.arc(x, 224, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f0f0f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px "WudangSerif", "Noto Serif SC", "Songti SC", Georgia, serif';
    for (const cx of [W * 0.25, W * 0.75]) {
      ctx.fillText('紫  霄  宫', cx, 128);
    }

    const relData = ctx.getImageData(0, 0, W, H).data;
    const dImg = dCtx.createImageData(W, H);
    const gImg = gCtx.createImageData(W, H);

    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const idx = (y * W + x) * 4;
        const rel = (relData[idx] ?? 0) / 255.0;
        const castGrain =
          vnoise(u * 24, v * 12, 24, 12) * 0.55 + vnoise(u * 64, v * 32, 64, 32) * 0.45;
        const patinaNoise = vnoise(u * 10 + 3.1, v * 6 + 1.7, 10, 6);
        hBuf[y * W + x] = rel * 0.8 + castGrain * 0.2;

        const isRelief = Math.max(0, Math.min(1, (rel - 0.42) / 0.48));
        const verdigris =
          (1.0 - isRelief) * Math.max(0, patinaNoise - 0.52) * 1.45 * (0.45 + 0.55 * v);

        let r = 64 + (castGrain - 0.5) * 16;
        let g = 50 + (castGrain - 0.5) * 14;
        let b = 34 + (castGrain - 0.5) * 10;
        r = r * (1 - verdigris) + 62 * verdigris;
        g = g * (1 - verdigris) + 98 * verdigris;
        b = b * (1 - verdigris) + 86 * verdigris;
        r = r * (1 - isRelief) + 188 * isRelief;
        g = g * (1 - isRelief) + 150 * isRelief;
        b = b * (1 - isRelief) + 86 * isRelief;

        dImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
        dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
        dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
        dImg.data[idx + 3] = 255;

        const rough = Math.min(
          0.92,
          Math.max(0.24, 0.58 - isRelief * 0.28 + verdigris * 0.26 + (0.5 - castGrain) * 0.12),
        );
        const rv = Math.round(rough * 255);
        gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
        gImg.data[idx + 3] = 255;
      }
    }
    dCtx.putImageData(dImg, 0, 0);
    gCtx.putImageData(gImg, 0, 0);
    buildNormalCanvasFromHeight(hBuf, W, H, 5.2, true, false, norCv);
  };

  bake();
  const map = toTex(diffCv, true, maxAniso, true);
  const normalMap = toTex(norCv, false, maxAniso, true);
  const roughnessMap = toTex(rghCv, false, maxAniso, true);
  if (document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        if (isDisposed()) return;
        bake();
        map.needsUpdate = true;
        normalMap.needsUpdate = true;
        roughnessMap.needsUpdate = true;
      })
      .catch(() => {});
  }
  return { map, normalMap, roughnessMap };
}
