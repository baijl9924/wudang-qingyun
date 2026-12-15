/**
 * Wudang Craft Atelier — Cached Palace Museum Dark-Gallery Feathered Softbox PMREM Environments
 * Builds `'warm'` and `'cool'` PMREM render targets lazily and caches both so lighting toggles
 * switch instantaneously without recreating softbox geometry or re-filtering cubemaps.
 */

import * as THREE from 'three';
import type { VitrineLightMode } from './types';

export interface VitrineEnvCache {
  readonly apply: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mode: VitrineLightMode,
  ) => void;
  readonly invalidate: () => void;
  readonly dispose: () => void;
}

/** Smooth radial feathered diffuser map so PMREM softboxes never cast sharp mirror stripes. */
function createFeatheredSoftboxTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.5);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.76, 'rgba(255,255,255,0.20)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStudioPmrem(
  renderer: THREE.WebGLRenderer,
  mode: VitrineLightMode,
): THREE.WebGLRenderTarget {
  const cool = mode === 'cool';
  const pmremGen = new THREE.PMREMGenerator(renderer);
  const studioScene = new THREE.Scene();
  studioScene.background = new THREE.Color(cool ? 0x090f17 : 0x0b0e14);
  const softboxTex = createFeatheredSoftboxTexture();

  const addSoftbox = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: readonly [number, number, number],
    lookAtTarget: readonly [number, number, number],
  ): void => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(intensity),
        map: softboxTex,
        side: THREE.DoubleSide,
        transparent: Boolean(softboxTex),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(lookAtTarget[0], lookAtTarget[1], lookAtTarget[2]);
    studioScene.add(m);
  };

  // 1. Broad architectural overhead gallery skylight strip
  addSoftbox(
    11.0,
    7.5,
    cool ? 0xdcf0ff : 0xf7eee0,
    cool ? 2.75 : 2.6,
    [0.0, 9.2, 0.8],
    [0, 0.5, 0],
  );
  // 2. Feathered primary key softbox (warm ivory-gold vs crisp Qinglan mountain daylight)
  addSoftbox(5.4, 9.5, cool ? 0xd8ecff : 0xffeccf, cool ? 4.4 : 4.8, [6.8, 5.4, 5.4], [0, 0.75, 0]);
  // 3. Sculpting back-rim diffuser (burnished gold kick vs celadon mountain rim)
  addSoftbox(
    4.0,
    8.8,
    cool ? 0x7ac5e0 : 0xffcb72,
    cool ? 5.2 : 5.6,
    [-6.2, 4.4, -5.6],
    [0, 0.75, 0],
  );
  // 4. Elevated gentle celadon shadow fill
  addSoftbox(
    5.6,
    5.8,
    cool ? 0x8cc8e0 : 0x7daec6,
    cool ? 2.1 : 1.3,
    [-6.4, 4.2, 4.4],
    [0, 0.85, 0],
  );
  // 5. Subtle museum dark-wood floor bounce
  addSoftbox(14.0, 14.0, cool ? 0x162432 : 0x261f18, 0.55, [0, -5.2, 0], [0, 0, 0]);

  const rt = pmremGen.fromScene(studioScene, 0.044);
  studioScene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
  });
  if (softboxTex) softboxTex.dispose();
  pmremGen.dispose();
  return rt;
}

export function createVitrineEnvCache(): VitrineEnvCache {
  const cached: Partial<Record<VitrineLightMode, THREE.WebGLRenderTarget>> = {};

  const disposeAll = (): void => {
    for (const mode of ['warm', 'cool'] as const) {
      const rt = cached[mode];
      if (rt) {
        try {
          rt.dispose();
        } catch {
          // Ignore PMREM disposal errors.
        }
        delete cached[mode];
      }
    }
  };

  return {
    apply(renderer, scene, mode) {
      let rt = cached[mode];
      if (!rt) {
        rt = buildStudioPmrem(renderer, mode);
        cached[mode] = rt;
      }
      scene.environment = rt.texture;
      scene.environmentIntensity = mode === 'cool' ? 1.04 : 1.02;
    },
    invalidate: disposeAll,
    dispose: disposeAll,
  };
}
