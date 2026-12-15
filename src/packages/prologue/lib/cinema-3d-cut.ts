/**
 * Multi-Cut Live Real-Time 3D Cinema Fly-Through Renderer:
 *   - 'zixiao'  (Cut 3 · 780M): Sweeping crane skim over Zixiao Mirror Pool up past peacock-blue eaves
 *   - 'summit'  (Cut 4 · 1612M): Epic low-to-high orbit framing real 3D Tianzhu Golden Hall + Celestial Xuanwu
 *   - 'xuanyue' (Cut 5 · 180M): Smooth aerial descent landing 1:1 onto Act 0 (p=0.00) Xuanyue Mirror Pool
 *
 * Uses two reusable WebGLRenderTargets (`targets[0]` / `targets[1]`, 4x MSAA on hardware WebGL2
 * and 0x MSAA on software WebGL) so transitions between two live 3D cuts (Zixiao -> Summit -> Xuanyue)
 * composite cleanly via the injected `LiveCutPort` while restoring every camera & renderer property in `finally`.
 */

import * as THREE from 'three';
import { clamp01, easeInOut, easeOut } from './edit-timeline';
import type {
  Cinema3DCutCurveSample,
  Cinema3DCutOptions,
  Cinema3DCutRenderArgs,
  Cinema3DCutRenderer,
  CinemaLiveCutMode,
} from './types';

const SUMMIT_TERRACE_Y = 16.0;

function detectSoftwareRenderer(renderer: THREE.WebGLRenderer | null | undefined): boolean {
  try {
    const gl = renderer?.getContext?.();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rawInfo = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(String(rawInfo ?? ''));
  } catch {
    return false;
  }
}

/**
 * Sample the live 3D camera curve (`pos`, `look`, `fov`, `sunElev`) at progress `u` (`0..1`)
 * for `'zixiao'` (Cut 3), `'summit'` (Cut 4), or `'xuanyue'` (Cut 5, landing 1:1 onto Act 0 `p=0.00`).
 */
export function sampleCinema3DCutCurve(
  u: number,
  mode: CinemaLiveCutMode = 'zixiao',
): Cinema3DCutCurveSample {
  const clampedU = clamp01(u);

  if (mode === 'summit') {
    const s = easeInOut(clampedU);
    return {
      s,
      pos: [
        THREE.MathUtils.lerp(-5.2, 4.8, s),
        THREE.MathUtils.lerp(SUMMIT_TERRACE_Y + 2.8, SUMMIT_TERRACE_Y + 4.2, s),
        THREE.MathUtils.lerp(-196.5, -206.5, s),
      ],
      look: [
        THREE.MathUtils.lerp(0.4, -0.4, s),
        THREE.MathUtils.lerp(SUMMIT_TERRACE_Y + 5.6, SUMMIT_TERRACE_Y + 7.2, s),
        THREE.MathUtils.lerp(-234.0, -239.0, s),
      ],
      fov: THREE.MathUtils.lerp(52.0, 45.0, s),
      sunElev: 0.44,
    };
  }

  if (mode === 'xuanyue') {
    // Low water-skimming vista matching the ginkgo leaf mirror-water touchdown horizon,
    // gliding smoothly forward and rising into exact Act 0 p=0.00!
    const s = easeOut(clampedU);
    return {
      s,
      pos: [0.0, THREE.MathUtils.lerp(0.96, 1.42, s), THREE.MathUtils.lerp(10.6, 5.4, s)],
      look: [0.0, THREE.MathUtils.lerp(1.5, 1.72, s), THREE.MathUtils.lerp(-23.0, -26.0, s)],
      fov: THREE.MathUtils.lerp(49.5, 44.5, s),
      sunElev: 0.5,
    };
  }

  const s = easeInOut(clampedU);
  const arc = Math.sin(s * Math.PI);
  return {
    s,
    pos: [
      THREE.MathUtils.lerp(-4.6, 3.8, s),
      THREE.MathUtils.lerp(4.95, 9.85, s) - arc * 0.45,
      THREE.MathUtils.lerp(-68.0, -79.4, s),
    ],
    look: [THREE.MathUtils.lerp(0.65, -0.55, s), THREE.MathUtils.lerp(7.9, 10.9, s), -95.12],
    fov: THREE.MathUtils.lerp(56.0, 44.0, s),
    sunElev: THREE.MathUtils.lerp(0.62, 0.72, s),
  };
}

export function createCinema3DCutRenderer({
  renderer,
  scene,
  camera,
  liveCutPort = null,
  isSoftwareWebGL,
}: Cinema3DCutOptions): Cinema3DCutRenderer {
  const softwareGL = isSoftwareWebGL ?? detectSoftwareRenderer(renderer);
  const targets: [THREE.WebGLRenderTarget | null, THREE.WebGLRenderTarget | null] = [null, null];
  let rtW = 0;
  let rtH = 0;

  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();
  const sizeScratch = new THREE.Vector2();
  const curPos = new THREE.Vector3();
  const curLook = new THREE.Vector3();

  function ensureTarget(slot: 0 | 1): THREE.WebGLRenderTarget | null {
    if (!renderer) return null;
    const size = renderer.getDrawingBufferSize(sizeScratch);
    // Preserve exact viewport aspect ratio via uniform scaling (eliminates handoff aspect snap!)
    const maxDim = Math.max(1, size.x, size.y);
    const scale = maxDim > 1600 ? 1600 / maxDim : 1.0;
    const w = Math.max(320, Math.round(size.x * scale));
    const h = Math.max(180, Math.round(size.y * scale));
    if (targets[slot] && rtW === w && rtH === h) return targets[slot];
    if (rtW !== w || rtH !== h) {
      targets[0]?.dispose();
      targets[1]?.dispose();
      targets[0] = null;
      targets[1] = null;
      rtW = w;
      rtH = h;
    }
    const hasHalfFloatRT =
      !softwareGL &&
      Boolean(
        renderer.extensions?.has?.('EXT_color_buffer_half_float') ||
        renderer.extensions?.has?.('EXT_color_buffer_float'),
      );
    targets[slot] = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: hasHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
      colorSpace: THREE.LinearSRGBColorSpace,
      samples: renderer.capabilities?.isWebGL2 && !softwareGL ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: false,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false,
      storeMultisampledDepthBuffer: false,
    });
    return targets[slot];
  }

  function warm(mode?: CinemaLiveCutMode): void {
    liveCutPort?.ensureReady?.(mode);
    // Pre-allocate slot-0 MSAA render target ahead of live_xuanyue_3d overlap so frame 556 has zero RT allocation stall
    if (renderer && typeof renderer.getDrawingBufferSize === 'function') {
      try {
        ensureTarget(0);
      } catch {
        // Non-fatal in headless mocks without full WebGL context
      }
    }
  }

  function renderCut({
    slot = 0,
    mode = 'zixiao',
    u,
    t,
    dt,
  }: Cinema3DCutRenderArgs): THREE.Texture | null {
    if (!renderer || !scene || !camera) return null;
    const slotIdx: 0 | 1 = slot === 1 ? 1 : 0;
    const cutMode: CinemaLiveCutMode = mode === 'summit' || mode === 'xuanyue' ? mode : 'zixiao';
    const target = ensureTarget(slotIdx);
    if (!target) return null;

    liveCutPort?.ensureReady?.(cutMode);

    const clampedU = clamp01(u);
    const sample = sampleCinema3DCutCurve(clampedU, cutMode);
    curPos.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    curLook.set(sample.look[0], sample.look[1], sample.look[2]);

    // Snapshot full camera and renderer framebuffer state prior to live-cut override
    savedPos.copy(camera.position);
    savedQuat.copy(camera.quaternion);
    const savedFov = camera.fov;
    const savedAspect = camera.aspect;
    const prevTarget = renderer.getRenderTarget();
    renderer.getViewport(savedViewport);
    renderer.getScissor(savedScissor);
    const savedScissorTest = renderer.getScissorTest();

    try {
      camera.aspect = rtW / Math.max(1, rtH);
      camera.position.copy(curPos);
      camera.lookAt(curLook);
      camera.fov = sample.fov;
      camera.updateProjectionMatrix();

      liveCutPort?.prepareFrame({
        mode: cutMode,
        u: clampedU,
        t,
        dt: Math.min(0.05, dt || 0.016),
        pos: curPos,
        look: curLook,
        fov: sample.fov,
        sunElev: sample.sunElev,
      });

      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, rtW, rtH);
      renderer.clear();
      renderer.render(scene, camera);
      return target.texture;
    } catch {
      return null;
    } finally {
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.aspect = savedAspect;
      camera.updateProjectionMatrix();

      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(savedViewport);
      renderer.setScissor(savedScissor);
      renderer.setScissorTest(savedScissorTest);

      try {
        liveCutPort?.restoreFrame(cutMode);
      } catch {
        // Never allow port cleanup failure to prevent camera/renderer restoration.
      }
    }
  }

  function dispose(): void {
    targets[0]?.dispose();
    targets[1]?.dispose();
    targets[0] = null;
    targets[1] = null;
    rtW = 0;
    rtH = 0;
  }

  return { warm, renderCut, dispose };
}
