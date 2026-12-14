import * as THREE from 'three';
import type { LandmarkInfo } from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';
import type { SanctuaryMaterials } from '../craft/materials';
import { onMingArchKitReady } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';

/**
 * Museum-Grade Procedural PBR Maps & Sculptural Ming Craftsmanship for Act 2 (紫霄崇台):
 *   1. Carved Ming Bluestone Imperial Cloud-Dragon Ramp (`云龙丹陛`) PBR diffuse/normal/rough
 *   2. Carved Bluestone Courtyard Balustrade Relief Panels (`须弥雕石栏板`) PBR
 *   3. Antique Ming Cast-Bronze Patina, Verdigris & Embossed 「紫霄宫」 Inscription PBR
 *   4. Sculpted 48-seg Lathe + Concave Curved 6-Sided Ming Pagoda Bronze Censer (`紫霄宝鼎`)
 *   5. Minimalist Rectilinear Ming Bronze-and-Amber Courtyard Bollard Lanterns
 */

export interface PbrThreeMapSet {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
}

export type CenserIncenseUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export type CenserEmberUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
};

export type CenserIncenseShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserIncenseUniforms;
};

export type CenserEmberShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserEmberUniforms;
};

export interface BuildMingBronzeCenserOptions {
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly slateMat: THREE.Material;
  readonly stoneMat: THREE.Material;
  readonly censerInfo: LandmarkInfo;
  readonly interactables?: THREE.Object3D[];
  readonly maxAniso?: number;
}

export interface MingBronzeCenserResult {
  readonly group: THREE.Group;
  readonly incenseMat: CenserIncenseShaderMat;
  readonly emberMat: CenserEmberShaderMat;
  readonly hitMesh: THREE.Mesh;
  disposeFallback(): void;
}

export interface BuildMingCourtyardLanternOptions {
  readonly darkBronzeMat: THREE.Material;
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly amberMat: THREE.Material;
}

export interface BuildMingCloisterWingsOptions {
  readonly plazaGroup: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly wingLen: number;
  readonly wingMidZ: number;
  readonly materials: SanctuaryMaterials;
  readonly basaltMat: THREE.Material;
  readonly darkBronzeMat: THREE.Material;
  readonly amberLanternMat: THREE.Material;
  readonly carvedBalMat: THREE.Material;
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

/* ============================================================================
   1. TRUE 3D SCULPTED HIGH-RELIEF MING CLOUD-DRAGON DANBI (`云龙丹陛`)
      Real 3D vertex-displaced carved relief heightfield + cool bluestone PBR!
   ============================================================================ */
function smoothBell(d: number, radius: number): number {
  const t = Math.min(1.0, Math.abs(d) / Math.max(radius, 0.0001));
  const s = 1.0 - t * t;
  return s * s;
}

export function evalDanbiReliefHeight(u: number, v: number): number {
  // Low flush stone edge curb (NEVER brighter than carved dragon relief -> ZERO white border line!)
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
    // Central triangular sacred cliff peak (寿山石崖)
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
    // Crisp sculpted dragon scales & raised dorsal spine (龙鳞背脊)
    const scales = 0.82 + 0.18 * Math.sin(v * 155.0 + du * 46.0);
    const dorsal = smoothBell(du, bodyW * 0.28) * bodyMask * 0.32;
    h = Math.max(h, 0.08 + (torso * 0.78 * scales + dorsal));

    // Dragon head medallion near upper center (龙头浮雕, u=0.5, v=0.22)
    const dh = Math.hypot((u - 0.5) * 1.15, (v - 0.22) * 2.35);
    const head = smoothBell(dh, 0.16);
    const brow = smoothBell(Math.hypot((u - 0.5) * 1.4, (v - 0.2) * 3.1), 0.08);
    h = Math.max(h, 0.1 + head * 0.84 + brow * 0.2);

    // Sacred Flaming Pearl (火珠, u=0.5, v=0.12)
    const dp = Math.hypot((u - 0.5) * 1.2, (v - 0.12) * 2.5);
    const pearl = smoothBell(dp, 0.078);
    const pearlHalo = smoothBell(Math.abs(dp - 0.108), 0.024) * 0.44;
    h = Math.max(h, 0.1 + pearl * 0.9 + pearlHalo);

    // 4 Outstretched Dragon Claws & Limbs
    const limbs: readonly (readonly [number, number, number, number])[] = [
      [0.33, 0.34, 0.105, 0.046],
      [0.67, 0.44, 0.105, 0.046],
      [0.33, 0.58, 0.105, 0.046],
      [0.67, 0.67, 0.105, 0.046],
    ];
    for (const [lu, lv, rx, ry] of limbs) {
      const ld = Math.hypot((u - lu) / rx, (v - lv) / ry);
      h = Math.max(h, 0.1 + smoothBell(ld, 1.0) * 0.64);
    }
  }

  // Crisp High-Relief Ruyi Cloud Scrolls (高浮雕祥云卷草) flanking left & right
  const clouds: readonly (readonly [number, number, number])[] = [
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
  for (const [cu, cv, cr] of clouds) {
    const dc = Math.hypot((u - cu) * 1.05, (v - cv) * 2.15);
    const puff = smoothBell(dc, cr * 1.4);
    const swirl = 0.68 + 0.32 * Math.sin(Math.atan2((v - cv) * 2.0, u - cu) * 3.0 + dc * 30.0);
    h = Math.max(h, 0.1 + puff * 0.62 * swirl);
  }

  // Chiseled limestone surface micro-grain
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
         // World-space weathered mossy grey Wudang bluestone ashlar blocks, dark mortar seams & damp base patina (ZERO pinkish lavender!)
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
         // Neutral-cool aged granite-limestone tint + subtle damp olive-moss weathering along terrace bases
         diffuseColor.rgb *= vec3(0.96, 0.98, 0.94) * blockVar * mortar;
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.64, 0.52), baseDamp * uStoneParams.z * (0.55 + 0.45 * mossNoise));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         // Crisp morning golden-sun vs cool mountain-shadow balustrade/step contrast (matches act2_target_b!)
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
    // Flip v so v=0 is TOP of ramp (-Z) and v=1 is BOTTOM (+Z, facing camera!)
    const v = 1.0 - uv.getY(i);
    const h = evalDanbiReliefHeight(u, v);
    pos.setY(i, h * reliefDepth);
    // Balanced warm-grey chiseled limestone cavity shading (avoid double AO squaring -> ZERO dark purple-indigo slab!)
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

      // Unified weathered warm-grey Wudang bluestone matching flanking steps seamlessly (ZERO purple-indigo cast & ZERO glaring white rim!)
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

/* ============================================================================
   2. CARVED MING BLUESTONE BALUSTRADE PANEL (`须弥雕石栏板`) PBR MAPS
   ============================================================================ */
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

/* ============================================================================
   3. ANTIQUE CAST MING BRONZE PATINA + EMBOSSED 「紫霄宫」 INSCRIPTION PBR
   ============================================================================ */
function makeMingBronzeCenserMaps(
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
      ctx.fillText('紫  霄  宮', cx, 128);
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

/* ============================================================================
   4. TRUE CONCAVE CURVED 6-SIDED MING PAGODA ROOF GEOMETRY (六角反宇起翘炉顶)
   ============================================================================ */
function makeCurvedHexPagodaRoofGeo(
  rTop: number,
  rBot: number,
  height: number,
  upkick = 0.085,
  thick = 0.032,
  sides = 6,
): THREE.BufferGeometry {
  const rings = 8;
  const subPerSide = 4;
  const totalCols = sides * subPerSide;
  const pos: number[] = [];
  const idx: number[] = [];

  const evalPt = (col: number, s: number, isBottom: boolean): readonly [number, number, number] => {
    const sideIdx = Math.floor(col / subPerSide);
    const frac = (col % subPerSide) / subPerSide;
    const a0 = (sideIdx / sides) * Math.PI * 2;
    const a1 = ((sideIdx + 1) / sides) * Math.PI * 2;
    const rBase = THREE.MathUtils.lerp(rTop, rBot, s);
    const cornerWeight = Math.pow(Math.abs(frac * 2.0 - 1.0), 1.85);
    const lipT = Math.max(0, (s - 0.58) / 0.42);
    const flare = 1.0 + cornerWeight * lipT * lipT * 0.14;
    const x0 = Math.cos(a0) * rBase * flare;
    const z0 = Math.sin(a0) * rBase * flare;
    const x1 = Math.cos(a1) * rBase * flare;
    const z1 = Math.sin(a1) * rBase * flare;
    const x = x0 + (x1 - x0) * frac;
    const z = z0 + (z1 - z0) * frac;
    const y =
      Math.pow(1.0 - s, 1.85) * height +
      lipT * lipT * upkick * (0.35 + 0.65 * cornerWeight) -
      (isBottom ? thick : 0);
    return [x, y, z];
  };

  const stride = totalCols + 1;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, false));
    }
  }
  const botOff = (rings + 1) * stride;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, true));
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < totalCols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, b, e, a, e, d);
      const ba = botOff + a;
      const bb = botOff + b;
      const bd = botOff + d;
      const be = botOff + e;
      idx.push(ba, be, bb, ba, bd, be);
    }
  }
  for (let c = 0; c < totalCols; c++) {
    const t0 = rings * stride + c;
    const t1 = t0 + 1;
    const b0 = botOff + t0;
    const b1 = botOff + t1;
    idx.push(t0, t1, b1, t0, b1, b0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   5. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`) + INCENSE WISPS
   ============================================================================ */
export function buildMingBronzeCenser({
  bronzeMat,
  basaltMat,
  slateMat,
  stoneMat,
  censerInfo,
  interactables,
  maxAniso = 4,
}: BuildMingBronzeCenserOptions): MingBronzeCenserResult {
  const group = new THREE.Group();
  group.name = 'ZixiaoBronzeCenser';

  let fallbackDisposed = false;
  const bronzeMaps = makeMingBronzeCenserMaps(maxAniso, () => fallbackDisposed);
  const castBronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeMaps.map,
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0xffffff,
    roughness: 0.7,
    metalness: 0.76,
    envMapIntensity: 0.78,
  });
  const darkCastMat = new THREE.MeshStandardMaterial({
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0x4b3722,
    roughness: 0.54,
    metalness: 0.72,
    envMapIntensity: 0.45,
  });

  // Pale weathered Hanbaiyu square island pedestal jutting into the mirror pool (kept visible under Blender censer too — ZERO gold rim!)
  const altarPedestal = new THREE.Group();
  altarPedestal.name = 'Censer_Island_Pedestal';
  const altarSquare = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 2.86), stoneMat);
  altarSquare.position.set(0, -0.04, 0.14);
  altarSquare.receiveShadow = true;
  const altarSub = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.16, 2.98), slateMat);
  altarSub.position.set(0, -0.18, 0.14);
  altarSub.receiveShadow = true;
  altarPedestal.add(altarSquare, altarSub);
  freezeStaticSubtree(altarPedestal);
  group.add(altarPedestal);

  // Batch all procedural fallback meshes (~60 -> ~5 draws) into a disposable subgroup replaced by zixiao_censer.glb
  const fallbackGroup = new THREE.Group();
  fallbackGroup.name = 'Censer_Procedural_Fallback';
  const censerShadowParts: THREE.Mesh[] = [];
  const censerStaticParts: THREE.Mesh[] = [];

  const octBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.15, 8), stoneMat);
  octBase.rotation.y = Math.PI / 8;
  octBase.position.y = 0.15;
  censerShadowParts.push(octBase);
  const octWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.09, 8), slateMat);
  octWaist.rotation.y = Math.PI / 8;
  octWaist.position.y = 0.265;
  censerStaticParts.push(octWaist);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const legPts = [
      new THREE.Vector3(ca * 0.46, 0.32, sa * 0.46),
      new THREE.Vector3(ca * 0.5, 0.46, sa * 0.5),
      new THREE.Vector3(ca * 0.44, 0.68, sa * 0.44),
      new THREE.Vector3(ca * 0.38, 0.86, sa * 0.38),
    ];
    const legMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(legPts), 14, 0.072, 10, false),
      darkCastMat,
    );
    censerShadowParts.push(legMesh);
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.08, 10), basaltMat);
    paw.position.set(ca * 0.46, 0.34, sa * 0.46);
    const kneeRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 14), bronzeMat);
    kneeRing.position.set(ca * 0.47, 0.62, sa * 0.47);
    kneeRing.rotation.x = Math.PI / 2;
    censerStaticParts.push(paw, kneeRing);
  }

  const latheProfile = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.28, 0.74),
    new THREE.Vector2(0.46, 0.84),
    new THREE.Vector2(0.55, 0.98),
    new THREE.Vector2(0.57, 1.12),
    new THREE.Vector2(0.53, 1.24),
    new THREE.Vector2(0.45, 1.32),
    new THREE.Vector2(0.43, 1.4),
    new THREE.Vector2(0.51, 1.46),
    new THREE.Vector2(0.49, 1.5),
    new THREE.Vector2(0.41, 1.48),
    new THREE.Vector2(0.39, 1.34),
  ];
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry(latheProfile, 48), castBronzeMat);
  cauldron.rotation.y = Math.PI * 0.5;
  censerShadowParts.push(cauldron);
  const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 10, 36), bronzeMat);
  mouthRing.rotation.x = Math.PI / 2;
  mouthRing.position.y = 1.485;
  const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.018, 8, 36), bronzeMat);
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = 1.22;
  censerStaticParts.push(mouthRing, shoulderRing);

  for (const sd of [-1, 1] as const) {
    const earPts = [
      new THREE.Vector3(sd * 0.54, 1.06, 0),
      new THREE.Vector3(sd * 0.74, 1.12, 0),
      new THREE.Vector3(sd * 0.76, 1.36, 0),
      new THREE.Vector3(sd * 0.68, 1.54, 0),
      new THREE.Vector3(sd * 0.5, 1.46, 0),
    ];
    const ear = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(earPts), 18, 0.034, 8, false),
      darkCastMat,
    );
    censerShadowParts.push(ear);
    const earBoss = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bronzeMat);
    earBoss.position.set(sd * 0.74, 1.5, 0);
    censerStaticParts.push(earBoss);
  }

  const balRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingBot.rotation.x = Math.PI / 2;
  balRingBot.position.y = 1.53;
  const balRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingTop.rotation.x = Math.PI / 2;
  balRingTop.position.y = 1.66;
  censerStaticParts.push(balRingBot, balRingTop);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), darkCastMat);
    sp.position.set(Math.cos(a) * 0.41, 1.595, Math.sin(a) * 0.41);
    censerStaticParts.push(sp);
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8), darkCastMat);
    col.position.set(cx * 0.38, 1.76, cz * 0.38);
    const ribPts = [
      new THREE.Vector3(cx * 0.24, 2.2, cz * 0.24),
      new THREE.Vector3(cx * 0.48, 2.05, cz * 0.48),
      new THREE.Vector3(cx * 0.72, 2.09, cz * 0.72),
    ];
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 8, 0.013, 6, false),
      bronzeMat,
    );
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), bronzeMat);
    bell.position.set(cx * 0.68, 1.97, cz * 0.68);
    censerStaticParts.push(col, rib, bell);
  }
  const roof1 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.24, 0.66, 0.24, 0.075, 0.028, 6),
    darkCastMat,
  );
  roof1.position.y = 1.99;
  censerShadowParts.push(roof1);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 6), darkCastMat);
    c2.position.set(cx * 0.21, 2.3, cz * 0.21);
    const rib2Pts = [
      new THREE.Vector3(cx * 0.08, 2.6, cz * 0.08),
      new THREE.Vector3(cx * 0.26, 2.46, cz * 0.26),
      new THREE.Vector3(cx * 0.45, 2.49, cz * 0.45),
    ];
    const rib2 = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib2Pts), 8, 0.01, 6, false),
      bronzeMat,
    );
    censerStaticParts.push(c2, rib2);
  }
  const roof2 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.07, 0.41, 0.19, 0.062, 0.022, 6),
    darkCastMat,
  );
  roof2.position.y = 2.42;
  censerShadowParts.push(roof2);
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 12), bronzeMat);
  finialBase.position.y = 2.62;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), bronzeMat);
  finialOrb.scale.set(1.0, 1.45, 1.0);
  finialOrb.position.y = 2.71;
  censerStaticParts.push(finialBase, finialOrb);

  addMergedByMaterial(fallbackGroup, censerShadowParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(fallbackGroup, censerStaticParts);
  freezeStaticSubtree(fallbackGroup);
  group.add(fallbackGroup);

  const emberUniforms: CenserEmberUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
  };
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: emberUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float breath = 0.72 + 0.28 * sin(uTime * 1.65) + uBoost * 0.6;
        float glow = exp(-r * r * 2.8) * breath;
        vec3 col = mix(vec3(0.86, 0.30, 0.08), vec3(1.0, 0.74, 0.34), glow * 0.7);
        gl_FragColor = vec4(col, clamp(glow * 0.78, 0.0, 0.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as CenserEmberShaderMat;

  const emberMesh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), emberMat);
  emberMesh.rotation.x = -Math.PI / 2;
  emberMesh.position.y = 1.44;
  emberMesh.matrixAutoUpdate = false;
  emberMesh.updateMatrix();
  fallbackGroup.add(emberMesh);

  const incenseUniforms: CenserIncenseUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uOpacity: { value: 1.0 },
  };
  const incenseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: incenseUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.04 + vec2(1.7, 3.2); a *= 0.5; }
        return v;
      }
      void main() {
        if (vUv.y <= 0.002 || vUv.y >= 0.998 || vUv.x <= 0.002 || vUv.x >= 0.998) discard;
        // View-angle grazing attenuation: GUARANTEES zero vertical edge-on quad seam from any camera angle!
        vec3 V = normalize(cameraPosition - vW);
        float faceFade = smoothstep(0.24, 0.68, abs(dot(normalize(vN), V)));
        if (faceFade < 0.01) discard;

        float y = clamp(vUv.y, 0.0001, 1.0);
        // Whisper-thin delicate translucent curling sandalwood incense silk drifting softly rightward (NEVER obscuring 都清外雲 plaque!)
        float drift = y * y * 0.22 + y * 0.16;
        float s1 = sin(y * 10.8 - uTime * 1.02 + 0.4) * (0.018 + 0.08 * y) + drift;
        float s2 = cos(y * 8.2 - uTime * 0.82 + 2.3) * (0.015 + 0.09 * y) + drift * 0.78 - 0.03;
        float s3 = sin(y * 14.2 - uTime * 1.24 + 3.9) * (0.012 + 0.06 * y) + drift * 1.05 + 0.02;
        float w1 = mix(0.008, 0.038, y);
        float w2 = mix(0.010, 0.048, y);
        float w3 = mix(0.008, 0.034, y);
        float n1 = fbm(vec2(vUv.x * 6.2 + s1 * 3.1, y * 7.2 - uTime * 0.44));
        float n2 = fbm(vec2(vUv.x * 11.8 - s2 * 2.6, y * 11.4 - uTime * 0.64));
        float d1 = (vUv.x - 0.49 - s1) / max(w1, 0.005);
        float d2 = (vUv.x - 0.52 - s2) / max(w2, 0.005);
        float d3 = (vUv.x - 0.47 - s3) / max(w3, 0.005);
        float f1 = exp(-(d1 * d1));
        float f2 = exp(-(d2 * d2)) * 0.64;
        float f3 = exp(-(d3 * d3)) * 0.42;
        float wispMask = smoothstep(0.32, 0.88, n1 * 0.60 + n2 * 0.40);
        float core = (f1 + f2 + f3) * wispMask;
        float edgeX = smoothstep(0.0, 0.26, vUv.x) * smoothstep(0.0, 0.26, 1.0 - vUv.x);
        float vertFade = smoothstep(0.06, 0.18, y) * (1.0 - smoothstep(0.36, 0.78, y));
        float alpha = core * edgeX * vertFade * faceFade * (0.13 + 0.18 * uBoost) * uOpacity;
        if (!(alpha >= 0.004)) discard;
        float rimLit = smoothstep(0.24, 0.84, n2);
        vec3 col = mix(vec3(0.80, 0.85, 0.90), vec3(0.98, 0.95, 0.89), 0.40 + 0.38 * rimLit + 0.16 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.24));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as CenserIncenseShaderMat;

  // Dual softly angled smoke planes rising directly from inside cauldron mouth beneath pagoda eaves (ZERO finial-chimney look!)
  const wispA = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 3.2), incenseMat);
  wispA.position.set(0.1, 3.28, 0.02);
  wispA.renderOrder = 5;
  const wispB = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.05), incenseMat);
  wispB.position.set(0.05, 3.38, -0.08);
  wispB.rotation.y = 0.34;
  wispB.renderOrder = 5;
  group.add(wispA, wispB);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.96, 2.85, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.45;
  hitMesh.userData = { kind: 'zixiao_censer', info: censerInfo };
  group.add(hitMesh);
  if (Array.isArray(interactables)) interactables.push(hitMesh);

  const disposeFallback = (): void => {
    if (fallbackDisposed) return;
    fallbackDisposed = true;
    fallbackGroup.visible = false;
    fallbackGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    fallbackGroup.parent?.remove(fallbackGroup);
    castBronzeMat.dispose();
    darkCastMat.dispose();
    bronzeMaps.map.dispose();
    bronzeMaps.normalMap.dispose();
    bronzeMaps.roughnessMap.dispose();
  };

  return { group, incenseMat, emberMat, hitMesh, disposeFallback };
}

/* ============================================================================
   6. MINIMALIST ARCHITECTURAL MING COURTYARD BOLLARD LANTERN (极简铜框宫灯)
   ============================================================================ */
const lanternHaloMatShared = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vec2 c = (vUv - 0.5) * 2.0;
      float r2 = dot(c, c);
      if (r2 > 1.0) discard;
      float g = exp(-r2 * 3.4) * (1.0 - smoothstep(0.16, 1.0, r2));
      gl_FragColor = vec4(vec3(1.0, 0.64, 0.22), g * 0.34);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

const lanternCedarMatShared = new THREE.MeshStandardMaterial({
  color: 0x5c271a,
  roughness: 0.72,
  metalness: 0.06,
  envMapIntensity: 0.24,
});

export function buildMingCourtyardLantern({
  darkBronzeMat,
  bronzeMat,
  amberMat,
}: BuildMingCourtyardLanternOptions): THREE.Group {
  const grp = new THREE.Group();
  const baseParts: THREE.Mesh[] = [];
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), lanternCedarMatShared);
  plinth.position.y = 0.07;
  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), darkBronzeMat);
  plinthCap.position.y = 0.16;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.86, 0.12), lanternCedarMatShared);
  stem.position.y = 0.6;
  baseParts.push(plinth, plinthCap, stem);
  addMergedByMaterial(grp, baseParts);

  const headFallback = new THREE.Group();
  const headParts: THREE.Mesh[] = [];
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), darkBronzeMat);
  tray.position.y = 1.04;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), amberMat);
  core.position.y = 1.23;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.024), lanternCedarMatShared);
      m.position.set(sx * 0.112, 1.23, sz * 0.112);
      headParts.push(m);
    }
  }
  const capLower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), darkBronzeMat);
  capLower.position.y = 1.42;
  const capUpper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), darkBronzeMat);
  capUpper.position.y = 1.465;
  const capFinial = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.08), bronzeMat);
  capFinial.position.y = 1.505;
  headParts.push(tray, core, capLower, capUpper, capFinial);
  addMergedByMaterial(headFallback, headParts);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternHaloMatShared);
  halo.position.set(0, 1.24, 0);
  const haloCross = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternHaloMatShared);
  haloCross.position.set(0, 1.24, 0);
  haloCross.rotation.y = Math.PI * 0.5;
  const haloMerged = addMergedByMaterial(grp, [halo, haloCross]);
  for (const hm of haloMerged) hm.renderOrder = 4;
  grp.add(headFallback);

  onMingArchKitReady((kit) => {
    headFallback.visible = false;
    headFallback.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    headFallback.parent?.remove(headFallback);
    const sculpted = new THREE.Group();
    sculpted.position.y = 1.24;
    sculpted.scale.setScalar(1.14);
    const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
    const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberMat);
    sculpted.add(frameMesh, coreMesh);
    grp.add(sculpted);
    freezeStaticSubtree(sculpted);
  });
  return grp;
}

/* ============================================================================
   7. OPEN-AIR EAST & WEST MING COURTYARD PAVING, ENCLOSURE WALLS & LANTERNS
   ============================================================================ */
export function buildMingCloisterWings({
  plazaGroup,
  TERRACE2_Y,
  wingLen,
  wingMidZ,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat,
}: BuildMingCloisterWingsOptions): void {
  const { stoneMat, bronzeMat, glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo } = materials;
  const eaveMats: THREE.Material[] = [...glazedEaveMats];

  // Cool weathered grey Wudang bluestone ashlar courtyard walls & pool curbs (matching act2_target_a!)
  const wallDiff = materials.stoneDiff.clone();
  wallDiff.repeat.set(9, 1.6);
  wallDiff.needsUpdate = true;
  const wallNor = materials.stoneNor.clone();
  wallNor.repeat.set(9, 1.6);
  wallNor.needsUpdate = true;
  const wallRough = materials.stoneRough.clone();
  wallRough.repeat.set(9, 1.6);
  wallRough.needsUpdate = true;

  const courtyardWallMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: wallDiff,
      normalMap: wallNor,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: wallRough,
      color: 0x9c988e,
      roughness: 0.91,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    {
      cacheKey: 'wudang_act2_courtyard_wall_v1',
      baseY: TERRACE2_Y,
      indirectScale: 0.52,
      directScale: 1.28,
      mossGain: 0.3,
      mortarGain: 0.24,
    },
  );
  const poolCurbMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: materials.stoneDiff,
      normalMap: materials.stoneNor,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: materials.stoneRough,
      color: 0x959994,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    {
      cacheKey: 'wudang_act2_pool_curb_v1',
      baseY: TERRACE2_Y,
      indirectScale: 0.52,
      directScale: 1.28,
      mossGain: 0.28,
      mortarGain: 0.2,
    },
  );

  const wingCastRecvParts: THREE.Mesh[] = [];
  const wingRecvParts: THREE.Mesh[] = [];
  const wingNoShadowParts: THREE.Mesh[] = [];

  for (const sd of [-1, 1] as const) {
    const sideDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.36, wingLen + 0.7), stoneMat);
    sideDeck.position.set(sd * 11.45, TERRACE2_Y - 0.14, wingMidZ);
    wingRecvParts.push(sideDeck);
    const retain = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.38, wingLen + 0.7), poolCurbMat);
    retain.position.set(sd * 11.45, TERRACE2_Y - 0.32, wingMidZ);
    wingNoShadowParts.push(retain);

    // Clean weathered grey bluestone pool curb (16cm tall curb receives shadows; no shadow cast needed)
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, wingLen + 0.25), poolCurbMat);
    curb.position.set(sd * 7.22, TERRACE2_Y + 0.05, wingMidZ);
    wingRecvParts.push(curb);

    // Warm glowing wooden/bronze Ming courtyard bollard lanterns reflecting in the mirror pool (matching act2_target_a!)
    for (const lz of [-76.8, -83.4]) {
      const lan = buildMingCourtyardLantern({
        darkBronzeMat,
        bronzeMat,
        basaltMat,
        amberMat: amberLanternMat,
      });
      lan.position.set(sd * 7.32, TERRACE2_Y + 0.04, lz);
      plazaGroup.add(lan);
    }

    // Continuous receding weathered bluestone courtyard enclosure wall anchored strictly behind
    // Zixiao Gatehouse wing-walls (z = -67.4..-96.5) so it never protrudes into mid-air over Act 1!
    const clX = sd * 12.65;
    const clLen = 29.1;
    const clMidZ = -81.95;
    const wallH = 2.65;
    const wallPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, clLen + 0.4), poolCurbMat);
    wallPlinth.position.set(clX, TERRACE2_Y + 0.28, clMidZ);
    const encWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, wallH, clLen), courtyardWallMat);
    encWall.position.set(clX, TERRACE2_Y + wallH * 0.5 + 0.2, clMidZ);
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, clLen + 0.2), poolCurbMat);
    wallCap.position.set(clX, TERRACE2_Y + wallH + 0.22, clMidZ);
    wingCastRecvParts.push(wallPlinth, encWall, wallCap);

    // Subtle carved dado panels along lower enclosure wall inner face
    const dadoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, clLen - 0.6), carvedBalMat);
    dadoPanel.position.set(clX - sd * 0.24, TERRACE2_Y + 0.62, clMidZ);
    wingRecvParts.push(dadoPanel);

    // Peacock-turquoise glazed Ming coping eaves crowning the continuous courtyard walls
    const eaveIn = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, -sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveIn.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    eaveIn.castShadow = true;
    eaveIn.receiveShadow = true;
    const eaveOut = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveOut.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, clLen + 0.86), glazedTileMat);
    ridge.position.set(clX, TERRACE2_Y + wallH + 0.66, clMidZ);
    plazaGroup.add(eaveIn, eaveOut);
    wingNoShadowParts.push(ridge);
  }
  addMergedByMaterial(plazaGroup, wingCastRecvParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(plazaGroup, wingRecvParts, { castShadow: false, receiveShadow: true });
  addMergedByMaterial(plazaGroup, wingNoShadowParts, { castShadow: false, receiveShadow: false });
}
