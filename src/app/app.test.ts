// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAdaptiveQualityController } from './adaptive-quality';
import { createOpeningAudioAdapter, type SpatialAudioEngine } from '../packages/audio';
import type { EpilogueAtelierController } from '../packages/epilogue';
import { createBaguaCursorController } from './bagua-cursor';
import { createAppEventBus } from './event-bus';
import { createHeroCoverVideoController } from './hero-cover-video';
import type { MirrorWaterSystem } from '../packages/water';
import {
  DAWN_HDRI_URL,
  HDRI_LOAD_MAX_RETRIES,
  HDRI_LOAD_RETRY_COOLDOWN_MS,
  SUNRISE_HDRI_URL,
  bindWebGLContextRecovery,
  createIblManager,
  type HdrLoaderLike,
  type PmremGeneratorLike,
} from './ibl-and-recovery';
import {
  detectSoftwareWebGL,
  disposeSceneGpuResources,
  createUnblockedPreloader,
  scheduleBackgroundWarmup,
  warmUpCoreEntry,
  type PreloaderRendererPort,
} from './preloader';
import { createAppStore } from './store';

describe('src/app/store — AppStore', () => {
  it('seals state and every partition against accidental dynamic properties', () => {
    const store = createAppStore();
    const { state } = store;

    expect(Object.isSealed(state)).toBe(true);
    expect(Object.isSealed(state.route)).toBe(true);
    expect(Object.isSealed(state.interaction)).toBe(true);
    expect(Object.isSealed(state.camera)).toBe(true);
    expect(Object.isSealed(state.runtime)).toBe(true);
    expect(Object.isSealed(state.memory)).toBe(true);

    expect(() => {
      (state.route as unknown as Record<string, unknown>).dawnState = {};
    }).toThrow(TypeError);
    expect(() => {
      (state as unknown as Record<string, unknown>).extraField = 123;
    }).toThrow(TypeError);

    // Declared properties remain freely mutable
    state.route.targetP = 0.42;
    state.interaction.act2CurtainVis = 0.85;
    state.interaction.act4CurtainVis = 0.15;
    state.runtime.entered = true;
    expect(state.route.targetP).toBe(0.42);
    expect(state.interaction.act2CurtainVis).toBe(0.85);
    expect(state.runtime.entered).toBe(true);
  });

  it('tracks window/stage dwell, deduplicates unlocked wonders, resets dwell, and snapshots stats', () => {
    const store = createAppStore();
    store.state.route.lastKnownAlt = 1050;
    store.state.interaction.masterSeen = true;
    store.state.interaction.beamsOpened = true;

    store.recordWindowDwell('taizipo_wall', 1.25);
    store.recordWindowDwell('taizipo_wall', 0.75);
    store.recordWindowDwell('invalid_neg', -2);
    store.recordWindowDwell('__proto__', 5);
    store.recordStageDwell('3', 3.5);
    store.recordStageDwell('3', Number.NaN);

    expect(store.unlockWonder('taiji_cloud')).toBe(true);
    expect(store.unlockWonder('taiji_cloud')).toBe(false);
    expect(store.unlockWonder('feishu_nanyan')).toBe(true);

    const stats = store.getMemoryStats();
    expect(stats).toEqual({
      dwellByWindow: { taizipo_wall: 2.0 },
      dwellByStage: { '3': 3.5 },
      unlockedWonders: ['taiji_cloud', 'feishu_nanyan'],
      lastKnownAlt: 1050,
    });
    // Snapshot mutations do not leak back into store state
    stats.dwellByWindow.taizipo_wall = 999;
    expect(store.state.memory.dwellByWindow.taizipo_wall).toBe(2.0);

    expect(store.getMemoryFlags()).toEqual({
      masterSeen: true,
      beamsOpened: true,
      beamsExploded: false,
    });

    store.resetDwell();
    expect(store.getMemoryStats()).toEqual({
      dwellByWindow: {},
      dwellByStage: {},
      unlockedWonders: ['taiji_cloud', 'feishu_nanyan'],
      lastKnownAlt: 1050,
    });
  });
});

describe('src/app/event-bus — AppEventBus', () => {
  it('delivers typed payloads in registration order and supports once, off, unsubscribe, and clear', () => {
    const bus = createAppEventBus();
    const order: string[] = [];

    const unsubA = bus.on('journey:jump-requested', (payload) => {
      order.push(`a:${payload.source}:${payload.targetP}`);
    });
    const onceHandler = (payload: { targetP: number; source: string }): void => {
      order.push(`once:${payload.source}:${payload.targetP}`);
    };
    bus.once('journey:jump-requested', onceHandler);
    bus.on('journey:jump-requested', (payload) => {
      order.push(`b:${payload.source}:${payload.targetP}`);
    });

    bus.emit('journey:jump-requested', { targetP: 0.45, source: 'ruler' });
    expect(order).toEqual(['a:ruler:0.45', 'once:ruler:0.45', 'b:ruler:0.45']);

    order.length = 0;
    unsubA();
    bus.emit('journey:jump-requested', { targetP: 0.92, source: 'keyboard' });
    expect(order).toEqual(['b:keyboard:0.92']);

    // off() also cancels pending once() handlers before they fire
    const neverCalled = vi.fn();
    bus.once('wonder:unlocked', neverCalled);
    bus.off('wonder:unlocked', neverCalled);
    bus.emit('wonder:unlocked', { id: 'xuanwu_summit' });
    expect(neverCalled).not.toHaveBeenCalled();

    // Re-entrant once() does not double fire, and undefined-payload events emit cleanly
    const completedSpy = vi.fn(() => {
      bus.emit('prologue:completed');
    });
    bus.once('prologue:completed', completedSpy);
    bus.emit('prologue:completed');
    expect(completedSpy).toHaveBeenCalledTimes(1);

    // clear(event) leaves other channels intact; clear() removes everything
    const soundSpy = vi.fn();
    bus.on('prologue:sound-changed', soundSpy);
    bus.clear('journey:jump-requested');
    bus.emit('prologue:sound-changed', { soundOn: false });
    expect(soundSpy).toHaveBeenCalledWith({ soundOn: false });

    bus.clear();
    bus.emit('prologue:sound-changed', { soundOn: true });
    expect(soundSpy).toHaveBeenCalledTimes(1);
  });
});

describe('src/app/preloader — UnblockedPreloader & Two-Tier Warmup', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('unlocks within < 0.5s of simulated 0.016s frames after markReadyForReveal() with zero 3.4s forced wait', () => {
    const enterBtn = document.createElement('button');
    enterBtn.disabled = true;
    const enterMutedBtn = document.createElement('button');
    enterMutedBtn.disabled = true;
    const odoNumEl = document.createElement('span');
    const odoFillEl = document.createElement('div');
    const onComplete = vi.fn();

    const preloader = createUnblockedPreloader({
      odoNumEl,
      odoFillEl,
      enterBtn,
      enterMutedBtn,
      onComplete,
    });

    // Advance to ~20% before readiness unlocks (build=0.8 -> target=21.1%)
    preloader.setPhase('build', 0.8);
    for (let i = 0; i < 80; i += 1) {
      preloader.tick(0.016);
    }
    expect(preloader.isCompleted()).toBe(false);
    expect(preloader.getProgress()).toBeGreaterThanOrEqual(20);
    expect(preloader.getProgress()).toBeLessThanOrEqual(21.15);

    preloader.markReadyForReveal();
    let elapsedAfterReady = 0;
    while (!preloader.isCompleted() && elapsedAfterReady < 1.0) {
      preloader.tick(0.016);
      elapsedAfterReady += 0.016;
    }

    expect(preloader.isCompleted()).toBe(true);
    expect(elapsedAfterReady).toBeLessThanOrEqual(0.36);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(enterBtn.disabled).toBe(false);
    expect(enterMutedBtn.disabled).toBe(false);
    expect(odoNumEl.textContent).toBe('100');
    expect(odoFillEl.style.transform).toBe('scaleX(1.0000)');

    // Also proves zero 3.4s forced lock even starting directly from 0%
    const coldStart = createUnblockedPreloader();
    coldStart.markReadyForReveal();
    let coldElapsed = 0;
    while (!coldStart.isCompleted() && coldElapsed < 1.0) {
      coldStart.tick(0.016);
      coldElapsed += 0.016;
    }
    expect(coldStart.isCompleted()).toBe(true);
    expect(coldElapsed).toBeLessThan(0.5);
  });

  it('displays smooth slow-network staged progress capped below 97.5% before markReadyForReveal()', () => {
    const loadNoteEl = document.createElement('p');
    const preloader = createUnblockedPreloader({ loadNoteEl });

    preloader.setPhase('build', 0.5, '正在凝塑青石丹墙……');
    preloader.setPhase('assets', 0.5);
    for (let i = 0; i < 60; i += 1) {
      preloader.tick(0.016);
    }
    const midPct = preloader.getProgress();
    expect(midPct).toBeGreaterThan(20);
    expect(midPct).toBeLessThan(40);
    expect(loadNoteEl.textContent).toBe('正在凝塑青石丹墙……');

    // Even if all phases reach 1.0 manually, progress caps smoothly at 97.5% until markReadyForReveal()
    preloader.setPhase('build', 1);
    preloader.setPhase('assets', 1);
    preloader.setPhase('interlude', 1);
    preloader.setPhase('warmup', 1);
    for (let i = 0; i < 200; i += 1) {
      preloader.tick(0.016);
    }
    expect(preloader.isCompleted()).toBe(false);
    expect(preloader.getProgress()).toBeCloseTo(97.5, 2);
  });

  it('completes immediately on markReadyForReveal() when prefersReduced is true', () => {
    const onComplete = vi.fn();
    const preloader = createUnblockedPreloader({ prefersReduced: true, onComplete });
    preloader.markReadyForReveal();
    expect(preloader.isCompleted()).toBe(true);
    expect(preloader.getProgress()).toBe(100);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('detects software WebGL renderers and executes Tier 1 vs Tier 2 warmup appropriately', async () => {
    const makeRendererWithName = (name: string): PreloaderRendererPort => ({
      getContext: () => ({
        RENDERER: 0x1f01,
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 0x9246 }),
        getParameter: () => name,
      }),
    });

    expect(detectSoftwareWebGL(makeRendererWithName('Google SwiftShader'))).toBe(true);
    expect(detectSoftwareWebGL(makeRendererWithName('llvmpipe (LLVM 15.0)'))).toBe(true);
    expect(detectSoftwareWebGL(makeRendererWithName('Mesa Offscreen'))).toBe(true);
    expect(detectSoftwareWebGL(makeRendererWithName('ANGLE (Apple, Apple M2 Pro)'))).toBe(false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();

    const act1Tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    act1Tex.needsUpdate = true;
    const act1Mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ map: act1Tex }),
    );
    scene.add(act1Mesh);

    const hiddenGroup = new THREE.Group();
    hiddenGroup.visible = false;
    const hiddenMesh1 = new THREE.Mesh(
      new THREE.SphereGeometry(1),
      new THREE.MeshStandardMaterial({ color: 0xffaa00 }),
    );
    const hiddenMesh2 = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshPhongMaterial({ color: 0x112233 }),
    );
    const hiddenMesh3 = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.2),
      new THREE.MeshLambertMaterial({ color: 0x445566 }),
    );
    hiddenGroup.add(hiddenMesh1, hiddenMesh2, hiddenMesh3);
    scene.add(hiddenGroup);

    // Software WebGL: warmUpCoreEntry skips compileAsync loop
    const swCompileAsync = vi.fn(() => Promise.resolve(scene));
    const swInitTexture = vi.fn();
    const swRenderOne = vi.fn();
    await warmUpCoreEntry({
      renderer: {
        getContext: () => ({
          RENDERER: 0x1f01,
          getExtension: () => null,
          getParameter: () => 'SwiftShader',
        }),
        initTexture: swInitTexture,
        compileAsync: swCompileAsync,
      },
      scene,
      camera,
      beforeCompile: vi.fn(),
      renderOneFrame: swRenderOne,
    });
    expect(swInitTexture).not.toHaveBeenCalled();
    expect(swCompileAsync).not.toHaveBeenCalled();
    expect(swRenderOne).not.toHaveBeenCalled();

    // Hardware WebGL: Tier 1 compiles ONLY visible Act 1; Tier 2 compiles hidden Acts 2-4 incrementally
    const hwCompileAsync = vi.fn((obj: THREE.Object3D) => {
      // Ensure hidden ancestors were temporarily revealed synchronously for Three.js compile
      expect(obj.visible).toBe(true);
      if (obj.parent && obj.parent !== scene) {
        expect(obj.parent.visible).toBe(true);
      }
      return Promise.resolve(obj);
    });
    const hwInitTexture = vi.fn();
    const hwRenderer: PreloaderRendererPort = {
      getContext: () => ({
        RENDERER: 0x1f01,
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 0x9246 }),
        getParameter: () => 'ANGLE (NVIDIA RTX 4080)',
      }),
      initTexture: hwInitTexture,
      compileAsync: hwCompileAsync,
      dispose: vi.fn(),
    };

    await warmUpCoreEntry({
      renderer: hwRenderer,
      scene,
      camera,
      renderOneFrame: vi.fn(),
    });
    expect(hwCompileAsync).toHaveBeenCalledTimes(1);
    expect(hwCompileAsync).toHaveBeenCalledWith(act1Mesh, camera, scene);

    vi.useFakeTimers();
    let paused = true;
    const onBgComplete = vi.fn();
    hwCompileAsync.mockClear();

    const bgHandle = scheduleBackgroundWarmup({
      renderer: hwRenderer,
      scene,
      camera,
      shouldPause: () => paused,
      onComplete: onBgComplete,
      materialsPerSlice: 2,
    });

    // While paused, no background shader compilation occurs
    await vi.advanceTimersByTimeAsync(150);
    expect(hwCompileAsync).not.toHaveBeenCalled();
    expect(hiddenGroup.visible).toBe(false);

    // Unpause -> compiles in slices of <= 2 while keeping hiddenGroup.visible === false after call
    paused = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(bgHandle.isDone()).toBe(true);
    expect(onBgComplete).toHaveBeenCalledTimes(1);
    expect(hwCompileAsync).toHaveBeenCalledTimes(3);
    expect(hiddenGroup.visible).toBe(false);

    // Cancel handle aborts cleanly
    const disposedHandle = scheduleBackgroundWarmup({
      renderer: hwRenderer,
      scene,
      camera,
      shouldPause: () => false,
    });
    disposedHandle.cancel();
    expect(disposedHandle.isCancelled()).toBe(true);

    // Dual-overload GPU resource disposal
    disposeSceneGpuResources(scene, hwRenderer);
    expect(hwRenderer.dispose).toHaveBeenCalledTimes(1);
  });
});

describe('src/app/adaptive-quality — AdaptiveQualityController', () => {
  it('starts at high on desktop and balanced on mobile, applies hysteresis step-down/step-up, and exposes diagnostics', () => {
    const mirrorWater = {
      setVogelTaps: vi.fn(),
      setReflectionResolution: vi.fn(),
      setAncientMirrorMode: vi.fn(),
    };
    const renderer = {
      setPixelRatio: vi.fn(),
      shadowMap: { autoUpdate: true, needsUpdate: false },
    };
    const postFx = { setPixelRatio: vi.fn() };

    const mobileCtrl = createAdaptiveQualityController({ isMobile: true, maxDpr: 1.5 });
    expect(mobileCtrl.getTier()).toBe('balanced');
    expect(mobileCtrl.getDiagnostics().ancientMirrorMode).toBe('tap-only');

    const ctrl = createAdaptiveQualityController({
      isMobile: false,
      maxDpr: 2.0,
      renderer,
      postFx,
      mirrorWater,
    });
    ctrl.attachTargets();
    expect(ctrl.getTier()).toBe('high');
    expect(ctrl.getCurDpr()).toBe(2.0);
    expect(mirrorWater.setAncientMirrorMode).toHaveBeenLastCalledWith('full');
    expect(window.__WUDANG_PERF__?.getDiagnostics().tier).toBe('high');

    // A few transient >120ms tab-resume hiccups must not downgrade
    for (let i = 0; i < 3; i += 1) {
      ctrl.sampleFrame(0.25);
    }
    expect(ctrl.getTier()).toBe('high');

    // Sustained slow frames (>35ms) step down high -> balanced -> saver
    for (let i = 0; i < 120; i += 1) {
      ctrl.sampleFrame(0.042);
    }
    expect(ctrl.getTier()).toBe('balanced');
    expect(mirrorWater.setAncientMirrorMode).toHaveBeenLastCalledWith('tap-only');

    for (let i = 0; i < 120; i += 1) {
      ctrl.sampleFrame(0.045);
    }
    expect(ctrl.getTier()).toBe('saver');
    expect(mirrorWater.setAncientMirrorMode).toHaveBeenLastCalledWith('off');
    expect(renderer.shadowMap.autoUpdate).toBe(false);

    // Sustained fast frames (14ms) recover upward with hysteresis (180 frames per step)
    for (let i = 0; i < 240; i += 1) {
      ctrl.sampleFrame(0.014);
    }
    expect(ctrl.getTier()).toBe('balanced');

    for (let i = 0; i < 240; i += 1) {
      ctrl.sampleFrame(0.014);
    }
    expect(ctrl.getTier()).toBe('high');
    expect(ctrl.getDiagnostics()).toMatchObject({
      tier: 'high',
      initialTier: 'high',
      isMobile: false,
      curDpr: 2,
      maxDpr: 2,
      vogelTaps: 8,
      shadowInterval: 1,
      ancientMirrorMode: 'full',
    });

    // Software WebGL starts directly in lightweight saver profile while hardware stays high
    const swMirrorWater = {
      setVogelTaps: vi.fn(),
      setReflectionResolution: vi.fn(),
      setAncientMirrorMode: vi.fn(),
    };
    const swCtrl = createAdaptiveQualityController({
      isMobile: false,
      maxDpr: 2.0,
      isSoftwareWebGL: true,
      mirrorWater: swMirrorWater,
    });
    swCtrl.attachTargets();
    expect(swCtrl.getTier()).toBe('saver');
    expect(swCtrl.getCurDpr()).toBe(0.75);
    expect(swMirrorWater.setReflectionResolution).toHaveBeenLastCalledWith(256);
    expect(swMirrorWater.setVogelTaps).toHaveBeenLastCalledWith(4);
  });
  it('never raises pixel ratio above maxDpr when stepping down on low-DPR desktops', () => {
    const renderer = {
      setPixelRatio: vi.fn(),
      shadowMap: { autoUpdate: true, needsUpdate: false },
    };
    // Standard 1.0-DPR desktop display: maxDpr = 1.
    const ctrl = createAdaptiveQualityController({
      isMobile: false,
      maxDpr: 1.0,
      renderer,
    });
    ctrl.attachTargets();
    expect(ctrl.getTier()).toBe('high');
    expect(ctrl.getCurDpr()).toBe(1.0);

    // Sustained slow frames step down high -> balanced -> saver; the pixel
    // ratio must never exceed the display maximum while degrading quality.
    for (let i = 0; i < 240; i += 1) {
      ctrl.sampleFrame(0.045);
      expect(ctrl.getCurDpr()).toBeLessThanOrEqual(1.0);
    }
    expect(ctrl.getTier()).toBe('saver');
    for (const call of renderer.setPixelRatio.mock.calls) {
      expect(call[0]).toBeLessThanOrEqual(1.0);
    }
  });
  it('steps down under sustained >120ms frames instead of ignoring them forever', () => {
    const ctrl = createAdaptiveQualityController({ isMobile: false, maxDpr: 2.0 });
    ctrl.attachTargets();
    expect(ctrl.getTier()).toBe('high');

    // Weakest devices sustain ~250ms frames (4fps): every frame used to be
    // discarded as a "hiccup", so quality never stepped down where it was
    // needed most.
    for (let i = 0; i < 150; i += 1) {
      ctrl.sampleFrame(0.25);
    }
    expect(ctrl.getTier()).toBe('balanced');

    for (let i = 0; i < 150; i += 1) {
      ctrl.sampleFrame(0.25);
    }
    expect(ctrl.getTier()).toBe('saver');
  });
});

describe('src/app/bagua-cursor & ibl-and-recovery', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    vi.unstubAllGlobals();
  });

  it('drives Taiji-Bagua counter-rotation and reads store.state flags cleanly without getScrollCtrl()', () => {
    document.body.innerHTML = `
      <div id="baguaCursor">
        <div id="bgCore"><svg></svg></div>
        <div id="bgRing"><svg></svg></div>
        <div id="bgPulse"></div>
      </div>
      <button id="actionBtn" type="button">Action</button>
    `;
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('hover: hover'),
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const store = createAppStore();
    store.state.runtime.entered = true;
    const cursor = createBaguaCursorController({ store });

    // Invariant: body.bagua-on must NOT be added at constructor boot before pointer activity
    expect(document.body.classList.contains('bagua-on')).toBe(false);
    expect(store.state.interaction.bgVisible).toBe(false);

    // Simulate fine mouse pointer move over canvas
    const moveEv = new Event('pointermove') as PointerEvent;
    Object.defineProperty(moveEv, 'pointerType', { value: 'mouse' });
    Object.defineProperty(moveEv, 'clientX', { value: 240 });
    Object.defineProperty(moveEv, 'clientY', { value: 180 });
    window.dispatchEvent(moveEv);

    expect(store.state.interaction.bgVisible).toBe(true);
    expect(document.body.classList.contains('bagua-on')).toBe(true);
    // Immediate transform positioning on first show eliminates (0, 0) 1-frame flash
    expect(document.getElementById('bgCore')?.style.transform).toBe(
      'translate3d(240.0px, 180.0px, 0)',
    );
    expect(document.getElementById('bgRing')?.style.transform).toBe(
      'translate3d(240.0px, 180.0px, 0)',
    );

    cursor.update(0.016);
    const diag1 = cursor.getDiagnostics();
    // Core spins counter-clockwise (negative) while Bagua ring spins clockwise (positive)
    expect(diag1.coreAngle).toBeLessThan(0);
    expect(diag1.ringAngle).toBeGreaterThan(0);

    // 3D hover activates hot3d mode
    store.state.interaction.hoveredObj = new THREE.Object3D();
    cursor.update(0.016);
    expect(cursor.getDiagnostics().cursorMode).toBe('hot3d');
    expect(document.getElementById('baguaCursor')?.classList.contains('is-hot')).toBe(true);

    // modalOpen hides custom cursor and clears body.bagua-on on next update
    store.state.runtime.modalOpen = true;
    cursor.update(0.016);
    expect(store.state.interaction.bgVisible).toBe(false);
    expect(document.body.classList.contains('bagua-on')).toBe(false);

    cursor.dispose();
  });

  it('enforces bagua-on invariant across epilogue-fading, dark sky, wheel wake, fl-tag hot3d, seal-tuck, WAAPI pulse, fine-pointer change, and reduced motion', () => {
    document.body.innerHTML = `
      <div id="baguaCursor">
        <div id="bgCore"><svg></svg></div>
        <div id="bgRing"><svg></svg></div>
        <div id="bgPulse"></div>
      </div>
      <div class="wdi-root"></div>
      <button id="actionBtn" type="button">Action</button>
      <button id="disabledBtn" type="button" disabled>Disabled</button>
      <button id="liveTag" class="fl-tag is-live" type="button">Tag</button>
      <button id="shichenHoldBtn" type="button">Seal</button>
      <div class="sh-qi-stage" id="shichenQiStage"></div>
      <div id="wonderToast" class="wonder-toast">Toast</div>
    `;

    let fineMatches = true;
    let reducedMatches = false;
    const fineHandlers: Array<(e: MediaQueryListEvent) => void> = [];
    const fineRemoveSpy = vi.fn((_ev: string, fn: (e: MediaQueryListEvent) => void) => {
      const idx = fineHandlers.indexOf(fn);
      if (idx >= 0) fineHandlers.splice(idx, 1);
    });
    vi.stubGlobal('matchMedia', (q: string) => {
      if (q.includes('hover: hover')) {
        return {
          get matches() {
            return fineMatches;
          },
          media: q,
          addEventListener: vi.fn((_ev: string, fn: (e: MediaQueryListEvent) => void) => {
            fineHandlers.push(fn);
          }),
          removeEventListener: fineRemoveSpy,
        };
      }
      return {
        get matches() {
          return reducedMatches;
        },
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
    });

    const pulseEl = document.getElementById('bgPulse')!;
    const cancelMock = vi.fn();
    const animateMock = vi.fn(() => ({ cancel: cancelMock }) as unknown as Animation);
    pulseEl.animate = animateMock;

    let nowVal = 1000;
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => nowVal);

    const store = createAppStore();
    store.state.runtime.entered = true;
    const cursor = createBaguaCursorController({ store });
    const cursorEl = document.getElementById('baguaCursor')!;

    const dispatchPointer = (
      type: 'pointermove' | 'pointerdown',
      x: number,
      y: number,
      opts: {
        target?: EventTarget;
        button?: number;
        isPrimary?: boolean;
        pointerType?: string;
      } = {},
    ): void => {
      const ev = new Event(type, { bubbles: true }) as PointerEvent;
      Object.defineProperty(ev, 'pointerType', { value: opts.pointerType ?? 'mouse' });
      Object.defineProperty(ev, 'clientX', { value: x });
      Object.defineProperty(ev, 'clientY', { value: y });
      Object.defineProperty(ev, 'button', { value: opts.button ?? 0 });
      Object.defineProperty(ev, 'isPrimary', { value: opts.isPrimary ?? true });
      (opts.target ?? window).dispatchEvent(ev);
    };

    // Right-click or non-primary pointerdown must be ignored
    dispatchPointer('pointerdown', 120, 140, { button: 2 });
    expect(store.state.interaction.bgVisible).toBe(false);
    expect(animateMock).not.toHaveBeenCalled();

    // Primary click after cold/blur state reveals cursor immediately at click coords & fires WAAPI pulse
    dispatchPointer('pointerdown', 310, 220, { button: 0 });
    expect(store.state.interaction.bgVisible).toBe(true);
    expect(document.body.classList.contains('bagua-on')).toBe(true);
    expect(document.getElementById('bgCore')?.style.transform).toBe(
      'translate3d(310.0px, 220.0px, 0)',
    );
    expect(animateMock).toHaveBeenCalledTimes(1);

    // contextmenu clears stuck pointerIsDown so idle timer can trigger
    window.dispatchEvent(new Event('contextmenu'));
    nowVal += 2500;
    cursor.update(0.016);
    expect(cursor.getDiagnostics().isIdle).toBe(true);

    // Wheel movement wakes cursor from idle
    const wheelEv = new Event('wheel') as WheelEvent;
    Object.defineProperty(wheelEv, 'deltaY', { value: 40 });
    window.dispatchEvent(wheelEv);
    expect(cursor.getDiagnostics().isIdle).toBe(false);

    // .fl-tag.is-live maps to hot3d (not uiAction); disabled button stays normal
    const liveTag = document.getElementById('liveTag')!;
    dispatchPointer('pointermove', 200, 200, { target: liveTag });
    expect(cursor.getDiagnostics().cursorMode).toBe('hot3d');
    expect(cursorEl.classList.contains('is-hot')).toBe(true);

    const disabledBtn = document.getElementById('disabledBtn')!;
    dispatchPointer('pointermove', 205, 205, { target: disabledBtn });
    expect(cursor.getDiagnostics().cursorMode).toBe('normal');

    // Hovering #shichenHoldBtn or active sealCharge tucks cursor softly
    const sealBtn = document.getElementById('shichenHoldBtn')!;
    dispatchPointer('pointermove', 210, 210, { target: sealBtn });
    expect(cursorEl.classList.contains('is-seal-tuck')).toBe(true);
    dispatchPointer('pointermove', 220, 220);
    expect(cursorEl.classList.contains('is-seal-tuck')).toBe(false);
    store.state.interaction.sealCharge = 0.25;
    cursor.update(0.016);
    expect(cursorEl.classList.contains('is-seal-tuck')).toBe(true);
    store.state.interaction.sealCharge = 0;

    // Dark sky adaptation: sky-dark, summit-recall, and interlude vs .wdi-root.is-landing
    document.body.classList.add('sky-dark');
    cursor.update(0.016);
    expect(cursorEl.classList.contains('is-dark-bg')).toBe(true);
    document.body.classList.remove('sky-dark');
    document.body.classList.add('summit-recall');
    cursor.update(0.016);
    expect(cursorEl.classList.contains('is-dark-bg')).toBe(true);
    document.body.classList.remove('summit-recall');
    store.state.runtime.interludeActive = true;
    cursor.update(0.016);
    expect(cursorEl.classList.contains('is-dark-bg')).toBe(true);
    document.querySelector('.wdi-root')?.classList.add('is-landing');
    cursor.update(0.016);
    expect(cursorEl.classList.contains('is-dark-bg')).toBe(false);
    store.state.runtime.interludeActive = false;

    // epilogue-fading & webgl-context-lost act cleanly as native cursor states
    document.body.classList.add('epilogue-fading');
    cursor.update(0.016);
    expect(store.state.interaction.bgVisible).toBe(false);
    expect(document.body.classList.contains('bagua-on')).toBe(false);
    dispatchPointer('pointermove', 250, 250);
    expect(store.state.interaction.bgVisible).toBe(false);
    document.body.classList.remove('epilogue-fading');

    // Re-probe elementFromPoint clears stale uiAction on click transition
    const actionBtn = document.getElementById('actionBtn')!;
    dispatchPointer('pointermove', 260, 260, { target: actionBtn });
    expect(cursor.getDiagnostics().cursorMode).toBe('uiAction');
    const origElemFromPoint = document.elementFromPoint;
    document.elementFromPoint = vi.fn(() => document.body);
    try {
      window.dispatchEvent(new Event('click'));
      expect(cursor.getDiagnostics().cursorMode).toBe('normal');
    } finally {
      document.elementFromPoint = origElemFromPoint;
    }

    // Reduced motion snaps ring & scales immediately and suppresses pulse
    reducedMatches = true;
    dispatchPointer('pointermove', 412, 333);
    cursor.update(0.016);
    expect(document.getElementById('bgRing')?.style.transform).toBe(
      'translate3d(412.0px, 333.0px, 0)',
    );
    animateMock.mockClear();
    dispatchPointer('pointerdown', 412, 333, { button: 0 });
    expect(animateMock).not.toHaveBeenCalled();

    // Dynamic fine-pointer MQ change detaches cleanly and removes listener on dispose
    fineMatches = false;
    for (const fn of [...fineHandlers]) {
      fn({ matches: false } as MediaQueryListEvent);
    }
    expect(store.state.interaction.bgVisible).toBe(false);
    expect(document.body.classList.contains('bagua-on')).toBe(false);

    nowSpy.mockRestore();
    cursor.dispose();
    expect(fineRemoveSpy).toHaveBeenCalledTimes(1);
  });

  it('manages fallback IBL, lazy Dawn/Sunrise HDRIs, slot rotation sync, and WebGL context recovery', () => {
    const callbacks = new Map<string, (tex: THREE.DataTexture) => void>();
    const mockLoader: HdrLoaderLike = {
      load(url, onLoad) {
        callbacks.set(url, onLoad);
      },
    };
    const fakeFallbackTex = new THREE.Texture();
    const fakeDawnTex = new THREE.Texture();
    const fakeSunriseTex = new THREE.Texture();
    const makeRt = (tex: THREE.Texture): THREE.WebGLRenderTarget =>
      ({ texture: tex, dispose: vi.fn() }) as unknown as THREE.WebGLRenderTarget;

    const mockPmrem: PmremGeneratorLike = {
      fromScene: vi.fn(() => makeRt(fakeFallbackTex)),
      fromEquirectangular: vi.fn((hdr) =>
        makeRt(hdr.name === 'sunrise' ? fakeSunriseTex : fakeDawnTex),
      ),
      compileEquirectangularShader: vi.fn(),
      dispose: vi.fn(),
    };

    const scene = new THREE.Scene();
    const fakeRenderer = {} as THREE.WebGLRenderer;
    const ibl = createIblManager({
      renderer: fakeRenderer,
      scene,
      hdrLoader: mockLoader,
      createPmremGenerator: () => mockPmrem,
    });

    ibl.ensureFallbackIbl();
    expect(scene.environment).toBe(fakeFallbackTex);

    ibl.ensureDawnHdri();
    expect(ibl.isDawnReady()).toBe(false);
    const dawnHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    dawnHdr.name = 'dawn';
    callbacks.get(DAWN_HDRI_URL)?.(dawnHdr);
    expect(ibl.isDawnReady()).toBe(true);
    expect(scene.environment).toBe(fakeDawnTex);
    expect(ibl.getActiveKey()).toBe('dawn');

    ibl.ensureSunriseHdri();
    const sunriseHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    sunriseHdr.name = 'sunrise';
    callbacks.get(SUNRISE_HDRI_URL)?.(sunriseHdr);
    expect(ibl.isSunriseReady()).toBe(true);

    // Step through damped slot transition into sunrise with rotation 2.38
    for (let i = 0; i < 30; i += 1) {
      ibl.syncEnvironmentForSlot('sunrise', 2.38, { dt: 0.016 });
    }
    expect(scene.environment).toBe(fakeSunriseTex);
    expect(scene.environmentRotation.y).toBeCloseTo(2.38, 4);

    // Bind WebGL context recovery
    const canvas = document.createElement('canvas');
    const store = createAppStore();
    const bus = createAppEventBus();
    const lostSpy = vi.fn();
    const restoredSpy = vi.fn();
    bus.on('webgl:context-lost', lostSpy);
    bus.on('webgl:context-restored', restoredSpy);

    const recovery = bindWebGLContextRecovery({
      canvas,
      store,
      eventBus: bus,
      iblManager: ibl,
    });

    const lostEvent = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lostEvent);
    expect(lostEvent.defaultPrevented).toBe(true);
    expect(store.state.runtime.glPaused).toBe(true);
    expect(lostSpy).toHaveBeenCalledTimes(1);

    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(store.state.runtime.glPaused).toBe(false);
    expect(restoredSpy).toHaveBeenCalledTimes(1);
    expect(scene.environment).toBe(fakeFallbackTex);

    recovery.dispose();
    ibl.dispose();

    // Software WebGL IBL manager skips heavy CPU PMREM generation cleanly
    const swPmremSpy = vi.fn(() => mockPmrem);
    const swIbl = createIblManager({
      renderer: fakeRenderer,
      scene: new THREE.Scene(),
      isSoftwareWebGL: true,
      hdrLoader: mockLoader,
      createPmremGenerator: swPmremSpy,
    });
    swIbl.ensureFallbackIbl();
    swIbl.ensureDawnHdri();
    swIbl.ensureSunriseHdri();
    expect(swPmremSpy).not.toHaveBeenCalled();
    swIbl.dispose();
  });
});

describe('src/app/journey-controller & opening-adapter — Epilogue regressions', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    document.documentElement.style.removeProperty('--epilogue-hud-alpha');
    vi.restoreAllMocks();
  });

  it('resets epilogue paused state, 3D stage opacity/pointer-events, HUD chrome, and audio when replaying intro from Epilogue', async () => {
    const originalMatchMedia = window.matchMedia;
    if (typeof window.matchMedia !== 'function') {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: vi.fn((query: string) => ({
          matches: false,
          media: query,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }
    try {
      const { createJourneyController } = await import('./journey-controller');
      document.body.innerHTML = `
      <div id="openingTrack"></div>
      <section id="epilogueSection"></section>
      <section id="heroVeil"></section>
      <div id="entryMistVeil"></div>
      <div id="portalFlashVeil"></div>
      <div id="gateLayer"></div>
      <div id="gatePeaks"></div>
      <nav id="altRuler"></nav>
      <div id="stageCaption"></div>
      <div id="scrollCue"></div>
      <div id="floatLabels"></div>
      <div id="gl-stage"></div>
      <button id="replayIntroBtn" type="button">重温序幕</button>
    `;
      const stageEl = document.getElementById('gl-stage')!;
      const altRulerEl = document.getElementById('altRuler')!;
      const stageCaption = document.getElementById('stageCaption')!;
      const floatLabelsEl = document.getElementById('floatLabels')!;

      // Simulate deep-in-epilogue visual & runtime lockout state
      document.body.classList.add('in-epilogue', 'epilogue-fading');
      document.documentElement.style.setProperty('--epilogue-hud-alpha', '0');
      stageEl.style.opacity = '0';
      stageEl.style.pointerEvents = 'none';
      altRulerEl.style.opacity = '0';
      stageCaption.style.opacity = '0';
      floatLabelsEl.style.opacity = '0';

      const store = createAppStore();
      store.state.runtime.entered = true;
      store.state.runtime.inEpilogue = true;
      store.state.runtime.epiloguePaused = true;
      store.state.route.currentP = 1.0;

      const eventBus = createAppEventBus();
      const updateEpilogueAudio = vi.fn();
      const clear3DHoverChrome = vi.fn();
      const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

      const journey = createJourneyController({
        store,
        eventBus,
        camera: new THREE.PerspectiveCamera(),
        renderer: {} as THREE.WebGLRenderer,
        stageEl,
        prefersReduced: true,
        hud: {
          gateLayer: document.getElementById('gateLayer'),
          gatePeaks: document.getElementById('gatePeaks'),
          altRulerEl,
          stageCaption,
          scrollCue: document.getElementById('scrollCue'),
          floatLabelsEl,
          wakeAltRuler: vi.fn(),
          closeDrawer: vi.fn(),
          clear3DHoverChrome,
          updateStageUI: vi.fn(),
        },
        mirrorWater: {
          mirrorTerrace1: null,
          getActiveTerraceIdx: () => 1,
          setActiveTerrace: vi.fn(),
          triggerRipple: vi.fn(),
          ancientMirror: { cancelDemo: vi.fn() },
        } as unknown as MirrorWaterSystem,
        wudangAudio: {
          unlockFromGesture: vi.fn(),
          isSoundOn: vi.fn(() => false),
          setSoundEnabled: vi.fn(),
          playPrologue: vi.fn(),
          stopPrologue: vi.fn(),
        } as unknown as SpatialAudioEngine,
        audioAdapter: {
          initAudio: vi.fn(async () => {}),
          toggleAudio: vi.fn(),
          syncAudioUI: vi.fn(),
          syncAudioStemsForProgress: vi.fn(),
          updateEpilogueAudio,
          playWaterDropChime: vi.fn(),
          dispose: vi.fn(),
        },
        cinema3D: null,
        renderOne3DFrame: vi.fn(),
        completeHeroPreloader: vi.fn(),
      });

      const playSpy = vi.spyOn(journey.interlude, 'play').mockResolvedValue();
      document.getElementById('replayIntroBtn')!.click();

      expect(playSpy).toHaveBeenCalledWith({ withSound: true, replay: true });
      expect(store.state.runtime.inEpilogue).toBe(false);
      expect(store.state.runtime.epiloguePaused).toBe(false);
      expect(store.state.runtime.interludeActive).toBe(true);
      expect(document.body.classList.contains('in-epilogue')).toBe(false);
      expect(document.body.classList.contains('epilogue-fading')).toBe(false);
      expect(document.documentElement.style.getPropertyValue('--epilogue-hud-alpha')).toBe('');
      expect(stageEl.style.opacity).toBe('');
      expect(stageEl.style.pointerEvents).toBe('');
      expect(altRulerEl.style.opacity).toBe('');
      expect(stageCaption.style.opacity).toBe('');
      expect(floatLabelsEl.style.opacity).toBe('');
      expect(clear3DHoverChrome).toHaveBeenCalledTimes(1);
      expect(updateEpilogueAudio).toHaveBeenCalledWith(0);
      expect(scrollToSpy).toHaveBeenCalledWith(0, 0);

      journey.dispose();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('syncs aria-pressed on #epiAudioBtn alongside #audioBtn in syncAudioUI()', () => {
    document.body.innerHTML = `
      <button id="audioBtn" type="button" aria-pressed="false"></button>
      <span id="audioTxt"></span>
      <button id="epiAudioBtn" type="button" aria-pressed="false">声景 · 静</button>
    `;
    const state = {
      audioOn: false,
      preferredSound: false,
      interludeActive: false,
      currentP: 0,
      targetP: 0,
      inEpilogue: true,
    };
    const adapter = createOpeningAudioAdapter({
      wudangAudio: {
        hasContext: () => false,
      } as unknown as SpatialAudioEngine,
      state,
    });

    adapter.syncAudioUI();
    const epiBtn = document.getElementById('epiAudioBtn')!;
    expect(epiBtn.getAttribute('aria-pressed')).toBe('false');
    expect(epiBtn.classList.contains('is-on')).toBe(false);

    state.audioOn = true;
    adapter.syncAudioUI();
    expect(epiBtn.getAttribute('aria-pressed')).toBe('true');
    expect(epiBtn.classList.contains('is-on')).toBe(true);
    expect(epiBtn.textContent).toBe('声景 · 开');

    adapter.dispose();
  });

  it('activates No-WebGL 2D epilogue fallback cleanly without dead 3D controls and disposes on teardown', async () => {
    const { activateNoWebGLEpilogueFallback } = await import('./no-webgl-fallback');
    document.body.className = 'locked';
    document.body.innerHTML = `
      <div id="gl-stage"></div>
      <div id="openingTrack"></div>
      <div id="gateLayer"></div>
      <section id="heroVeil"></section>
      <div id="entryMistVeil"></div>
      <nav id="altRuler"></nav>
      <section id="epilogueSection" inert>
        <button id="epiAudioBtn" type="button" aria-pressed="false">声景 · 静</button>
        <button id="epiTopReturnBtn" type="button">重返云端 ↑</button>
        <button id="epiReturn3DBtn" type="button">重返天柱云端 ↑</button>
        <button id="replayIntroBtn" type="button">重温序幕</button>
        <button id="epiFinGateBtn" type="button">重返玄岳山门 ↑</button>
      </section>
    `;

    const store = createAppStore();
    const audioState = {
      get audioOn() {
        return store.state.runtime.audioOn;
      },
      set audioOn(v: boolean) {
        store.state.runtime.audioOn = v;
      },
      get preferredSound() {
        return store.state.runtime.preferredSound;
      },
      set preferredSound(v: boolean) {
        store.state.runtime.preferredSound = v;
      },
      get interludeActive() {
        return store.state.runtime.interludeActive;
      },
      get currentP() {
        return store.state.route.currentP;
      },
      get targetP() {
        return store.state.route.targetP;
      },
      get inEpilogue() {
        return store.state.runtime.inEpilogue;
      },
    };
    const stubWudangAudio = {
      buffers: {},
      loops: {},
      bootstrappingScene3D: false,
      targetMusicKey: null,
      hasContext: vi.fn(() => false),
      unlockFromGesture: vi.fn(),
      startScene3D: vi.fn(() => Promise.resolve()),
      setSoundEnabled: vi.fn(() => Promise.resolve()),
      ensureMidTracks: vi.fn(),
      ensureAct3Track: vi.fn(),
      ensureSummitTrack: vi.fn(),
      updateEpilogueMix: vi.fn(),
      playWaterDropChime: vi.fn(),
      playTempleBell: vi.fn(),
    } as unknown as SpatialAudioEngine;

    const fakeDispose = vi.fn();
    let capturedOnToggleAudio: (() => void) | null = null;
    const mountEpilogueAtelierMock = vi.fn(
      (opts?: { readonly onToggleAudio?: (() => void) | null }) => {
        capturedOnToggleAudio = opts?.onToggleAudio ?? null;
        return { dispose: fakeDispose } as unknown as EpilogueAtelierController;
      },
    );

    const handle = activateNoWebGLEpilogueFallback({
      store,
      audioState,
      wudangAudio: stubWudangAudio,
      loadEpilogue: () => Promise.resolve({ mountEpilogueAtelier: mountEpilogueAtelierMock }),
    });

    expect(store.state.runtime.entered).toBe(true);
    expect(store.state.runtime.inEpilogue).toBe(true);
    expect(store.state.runtime.epiloguePaused).toBe(true);
    expect(store.state.runtime.glPaused).toBe(true);

    expect(document.body.classList.contains('locked')).toBe(false);
    expect(document.body.classList.contains('in-epilogue')).toBe(true);
    expect(document.getElementById('epilogueSection')!.inert).toBe(false);
    expect(document.getElementById('heroVeil')!.classList.contains('entered')).toBe(true);
    expect(document.getElementById('heroVeil')!.inert).toBe(true);
    expect(document.getElementById('altRuler')!.inert).toBe(true);
    expect(document.getElementById('entryMistVeil')!.classList.contains('cleared')).toBe(true);
    expect(document.getElementById('gl-stage')!.hidden).toBe(true);
    expect(document.getElementById('gateLayer')!.hidden).toBe(true);
    expect(document.getElementById('openingTrack')!.hidden).toBe(true);
    expect(document.getElementById('epiTopReturnBtn')!.hidden).toBe(true);
    expect(document.getElementById('epiReturn3DBtn')!.hidden).toBe(true);
    expect(document.getElementById('replayIntroBtn')!.hidden).toBe(true);
    expect(document.getElementById('epiFinGateBtn')!.hidden).toBe(true);

    await handle.ready;
    expect(mountEpilogueAtelierMock).toHaveBeenCalledTimes(1);
    expect(typeof capturedOnToggleAudio).toBe('function');

    // Audio toggle in 2D fallback mode updates state & aria-pressed cleanly
    capturedOnToggleAudio!();
    expect(store.state.runtime.audioOn).toBe(true);
    expect(document.getElementById('epiAudioBtn')!.getAttribute('aria-pressed')).toBe('true');

    handle.dispose();
    expect(fakeDispose).toHaveBeenCalledTimes(1);
  });

  it('transitions to the split Golden-Hall + Epilogue seam without pausing WebGL in scrollToEpilogueSeam()', async () => {
    const originalMatchMedia = window.matchMedia;
    if (typeof window.matchMedia !== 'function') {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: vi.fn((query: string) => ({
          matches: false,
          media: query,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }
    const origInnerH = window.innerHeight;
    let fakeScrollY = 0;
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const origPageYDesc = Object.getOwnPropertyDescriptor(window, 'pageYOffset');

    try {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 720 });
      Object.defineProperty(window, 'scrollY', {
        configurable: true,
        get: () => fakeScrollY,
      });
      Object.defineProperty(window, 'pageYOffset', {
        configurable: true,
        get: () => fakeScrollY,
      });

      const { createJourneyController } = await import('./journey-controller');
      document.body.innerHTML = `
        <div id="openingTrack"></div>
        <section id="epilogueSection" inert></section>
        <section id="heroVeil" class="entered"></section>
        <div id="entryMistVeil" class="cleared"></div>
        <div id="portalFlashVeil"></div>
        <div id="gateLayer" hidden></div>
        <div id="gatePeaks"></div>
        <nav id="altRuler"></nav>
        <div id="stageCaption"></div>
        <div id="scrollCue"></div>
        <div id="floatLabels"></div>
        <div id="gl-stage"></div>
      `;
      const trackEl = document.getElementById('openingTrack')!;
      const epilogueEl = document.getElementById('epilogueSection')!;
      const stageEl = document.getElementById('gl-stage')!;
      Object.defineProperty(trackEl, 'offsetHeight', { configurable: true, value: 18_720 });
      Object.defineProperty(epilogueEl, 'offsetTop', { configurable: true, value: 18_720 });

      const store = createAppStore();
      store.state.runtime.entered = true;
      store.state.runtime.heroReady = true;
      store.state.route.currentP = 0.972;
      store.state.route.targetP = 0.972;

      const eventBus = createAppEventBus();
      const enteredSpy = vi.fn();
      eventBus.on('journey:epilogue-entered', enteredSpy);

      const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation((_x, y) => {
        fakeScrollY = typeof y === 'number' ? y : 0;
      });

      const journey = createJourneyController({
        store,
        eventBus,
        camera: new THREE.PerspectiveCamera(),
        renderer: {} as THREE.WebGLRenderer,
        stageEl,
        prefersReduced: true,
        hud: {
          gateLayer: document.getElementById('gateLayer'),
          gatePeaks: document.getElementById('gatePeaks'),
          altRulerEl: document.getElementById('altRuler'),
          stageCaption: document.getElementById('stageCaption'),
          scrollCue: document.getElementById('scrollCue'),
          floatLabelsEl: document.getElementById('floatLabels'),
          wakeAltRuler: vi.fn(),
          closeDrawer: vi.fn(),
          clear3DHoverChrome: vi.fn(),
          updateStageUI: vi.fn(),
        },
        mirrorWater: {
          mirrorTerrace1: null,
          getActiveTerraceIdx: () => 4,
          setActiveTerrace: vi.fn(),
          triggerRipple: vi.fn(),
          ancientMirror: { cancelDemo: vi.fn() },
        } as unknown as MirrorWaterSystem,
        wudangAudio: {
          unlockFromGesture: vi.fn(),
          isSoundOn: vi.fn(() => false),
          setSoundEnabled: vi.fn(),
          cancelPendingCues: vi.fn(),
        } as unknown as SpatialAudioEngine,
        audioAdapter: {
          initAudio: vi.fn(async () => {}),
          toggleAudio: vi.fn(),
          syncAudioUI: vi.fn(),
          syncAudioStemsForProgress: vi.fn(),
          updateEpilogueAudio: vi.fn(),
          playWaterDropChime: vi.fn(),
          dispose: vi.fn(),
        },
        cinema3D: null,
        renderOne3DFrame: vi.fn(),
        completeHeroPreloader: vi.fn(),
      });

      journey.scrollToEpilogueSeam(true);

      expect(scrollToSpy).toHaveBeenCalled();
      expect(fakeScrollY).toBeGreaterThan(18_000);
      expect(fakeScrollY).toBeLessThan(18_720);
      expect(store.state.runtime.inEpilogue).toBe(true);
      expect(store.state.runtime.epiloguePaused).toBe(false);
      expect(store.state.route.currentP).toBeCloseTo(0.99, 4);
      expect(document.body.classList.contains('in-epilogue')).toBe(true);
      expect(epilogueEl.inert).toBe(false);
      const stageOpacity = Number.parseFloat(stageEl.style.opacity);
      expect(stageOpacity).toBeGreaterThan(0.5);
      expect(stageOpacity).toBeLessThan(0.75);
      expect(enteredSpy).toHaveBeenCalledTimes(1);

      journey.dispose();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origInnerH });
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
      if (origPageYDesc) Object.defineProperty(window, 'pageYOffset', origPageYDesc);
    }
  });

  it('prevents Hero gate from ever overlapping Epilogue after scroll-restored reloads', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(here, '../..');
    const prologueCss = fs.readFileSync(path.join(repoRoot, 'src/styles/prologue.css'), 'utf8');
    const epilogueCss = fs.readFileSync(
      path.join(repoRoot, 'src/styles/epilogue-shichen.css'),
      'utf8',
    );
    const baseHudCss = fs.readFileSync(path.join(repoRoot, 'src/styles/base-hud.css'), 'utf8');
    const mainTs = fs.readFileSync(path.join(repoRoot, 'src/app/main.ts'), 'utf8');

    const gateZ = Number(prologueCss.match(/\.gate-layer\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
    const epilogueZ = Number(
      epilogueCss.match(/\.epilogue-section\s*\{[^}]*z-index:\s*(\d+)/)?.[1],
    );
    const heroZ = Number(prologueCss.match(/\.hero-veil\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);

    expect(gateZ).toBeGreaterThan(epilogueZ);
    expect(gateZ).toBeLessThan(heroZ);
    expect(prologueCss).toContain('body.locked #openingTrack');
    expect(prologueCss).toContain('body.locked #epilogueSection');
    expect(prologueCss).toContain('body.interlude-active #epilogueSection');
    expect(baseHudCss).toContain('html:has(body.locked)');
    expect(mainTs).toContain("history.scrollRestoration = 'manual'");
  });

  it('disposes PMREMGenerator and fallback RT once Dawn and Sunrise HDRIs complete, and avoids onBeforeCompile key collisions', () => {
    const callbacks = new Map<string, (tex: THREE.DataTexture) => void>();
    const mockLoader: HdrLoaderLike = {
      load(url, onLoad) {
        callbacks.set(url, onLoad);
      },
    };
    const fallbackDispose = vi.fn();
    const dawnDispose = vi.fn();
    const sunriseDispose = vi.fn();
    const pmremDispose = vi.fn();
    const mockPmrem: PmremGeneratorLike = {
      fromScene: vi.fn(
        () =>
          ({
            texture: new THREE.Texture(),
            dispose: fallbackDispose,
          }) as unknown as THREE.WebGLRenderTarget,
      ),
      fromEquirectangular: vi.fn(
        (hdr) =>
          ({
            texture: new THREE.Texture(),
            dispose: hdr.name === 'sunrise' ? sunriseDispose : dawnDispose,
          }) as unknown as THREE.WebGLRenderTarget,
      ),
      compileEquirectangularShader: vi.fn(),
      dispose: pmremDispose,
    };

    const scene = new THREE.Scene();
    const ibl = createIblManager({
      renderer: {} as THREE.WebGLRenderer,
      scene,
      hdrLoader: mockLoader,
      createPmremGenerator: () => mockPmrem,
    });
    ibl.ensureFallbackIbl();
    ibl.ensureDawnHdri();
    ibl.ensureSunriseHdri();
    expect(pmremDispose).not.toHaveBeenCalled();

    const dawnHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    dawnHdr.name = 'dawn';
    callbacks.get(DAWN_HDRI_URL)?.(dawnHdr);
    expect(fallbackDispose).toHaveBeenCalledTimes(1);
    expect(pmremDispose).not.toHaveBeenCalled();

    const sunriseHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    sunriseHdr.name = 'sunrise';
    callbacks.get(SUNRISE_HDRI_URL)?.(sunriseHdr);
    expect(pmremDispose).toHaveBeenCalledTimes(1);
    ibl.dispose();

    // Two distinct onBeforeCompile callbacks with identical source string length must both compile
    const matA = new THREE.MeshStandardMaterial();
    matA.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '/* AAA */');
    };
    const matB = new THREE.MeshStandardMaterial();
    matB.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '/* BBB */');
    };
    expect(String(matA.onBeforeCompile).length).toBe(String(matB.onBeforeCompile).length);
    const compileScene = new THREE.Scene();
    compileScene.add(
      new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matA),
      new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matB),
    );
    const warmupTargets = scheduleBackgroundWarmup({
      renderer: null,
      scene: compileScene,
      camera: new THREE.PerspectiveCamera(),
    });
    expect(warmupTargets.isDone()).toBe(true);
    const visibleTargets = (async () => {
      const { collectVisibleWarmupTargets } = await import('./preloader');
      return collectVisibleWarmupTargets(compileScene);
    })();
    return visibleTargets.then((res) => {
      expect(res.compileTargets).toHaveLength(2);
      matA.dispose();
      matB.dispose();
    });
  });

  it('defers HUD quiet-zone layout reads out of pointermove into rAF update()', () => {
    document.body.innerHTML = `
      <div id="baguaCursor">
        <div id="bgCore"><svg></svg></div>
        <div id="bgRing"><svg></svg></div>
        <div id="bgPulse"></div>
      </div>
      <div class="top-bar"><div class="top-actions"></div></div>
    `;
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('hover: hover'),
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const computedSpy = vi.spyOn(window, 'getComputedStyle');
    const store = createAppStore();
    store.state.runtime.entered = true;
    const cursor = createBaguaCursorController({ store });

    const moveEv = new Event('pointermove') as PointerEvent;
    Object.defineProperty(moveEv, 'pointerType', { value: 'mouse' });
    Object.defineProperty(moveEv, 'clientX', { value: 120 });
    Object.defineProperty(moveEv, 'clientY', { value: 120 });
    window.dispatchEvent(moveEv);

    expect(computedSpy).not.toHaveBeenCalled();
    cursor.dispose();
    computedSpy.mockRestore();
  });

  it('ignores stale HDRI onLoad and onError callbacks from an older WebGL context generation', () => {
    const loads: Array<{
      url: string;
      onLoad: (hdr: THREE.DataTexture) => void;
      onError?: (err: unknown) => void;
    }> = [];
    const mockLoader: HdrLoaderLike = {
      load: (url, onLoad, _onProgress, onError) => {
        loads.push({ url, onLoad, onError });
      },
    };
    const pmremDisposes: Array<ReturnType<typeof vi.fn>> = [];
    const fallbackDisposes: Array<ReturnType<typeof vi.fn>> = [];
    const createPmrem = (): PmremGeneratorLike => {
      const pDispose = vi.fn();
      pmremDisposes.push(pDispose);
      return {
        fromScene: vi.fn(() => {
          const fDispose = vi.fn();
          fallbackDisposes.push(fDispose);
          return {
            texture: new THREE.Texture(),
            dispose: fDispose,
          } as unknown as THREE.WebGLRenderTarget;
        }),
        fromEquirectangular: vi.fn(
          () =>
            ({
              texture: new THREE.Texture(),
              dispose: vi.fn(),
            }) as unknown as THREE.WebGLRenderTarget,
        ),
        compileEquirectangularShader: vi.fn(),
        dispose: pDispose,
      };
    };

    const scene = new THREE.Scene();
    const ibl = createIblManager({
      renderer: {} as THREE.WebGLRenderer,
      scene,
      hdrLoader: mockLoader,
      createPmremGenerator: createPmrem,
    });

    // Generation 1 kicks off both HDRIs
    ibl.ensureDawnHdri();
    ibl.ensureSunriseHdri();
    expect(loads).toHaveLength(2);
    const [gen1Dawn, gen1Sunrise] = loads;

    // Context restore increments generation to 2 and restarts HDRI loads
    ibl.rebuildAfterContextRestore();
    expect(loads).toHaveLength(4);
    expect(ibl.isDawnReady()).toBe(false);
    expect(ibl.isSunriseReady()).toBe(false);

    // Late-arriving Generation 1 callbacks (both success & error) must NOT poison Generation 2
    const staleHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const staleHdrDispose = vi.spyOn(staleHdr, 'dispose');
    gen1Dawn!.onLoad(staleHdr);
    gen1Sunrise!.onError?.(new Error('aborted'));

    expect(staleHdrDispose).toHaveBeenCalledTimes(1);
    expect(ibl.isDawnReady()).toBe(false);
    expect(ibl.isSunriseReady()).toBe(false);
    expect(pmremDisposes[1]).not.toHaveBeenCalled();
    expect(fallbackDisposes[1]).not.toHaveBeenCalled();

    ibl.dispose();
  });

  it('retries failed HDRI loads with bounded backoff, keeps isDawnReady() false on failure, and releases PMREM when settled', () => {
    type LoadAttempt = {
      onLoad: (tex: THREE.DataTexture) => void;
      onError?: (err: unknown) => void;
    };
    const attempts = new Map<string, LoadAttempt[]>();
    const mockLoader: HdrLoaderLike = {
      load(url, onLoad, _onProgress, onError) {
        const list = attempts.get(url) ?? [];
        list.push({ onLoad, onError });
        attempts.set(url, list);
      },
    };
    const fakeFallbackTex = new THREE.Texture();
    const fakeDawnTex = new THREE.Texture();
    const pmremDispose = vi.fn();
    const makeRt = (tex: THREE.Texture): THREE.WebGLRenderTarget =>
      ({ texture: tex, dispose: vi.fn() }) as unknown as THREE.WebGLRenderTarget;
    const mockPmrem: PmremGeneratorLike = {
      fromScene: vi.fn(() => makeRt(fakeFallbackTex)),
      fromEquirectangular: vi.fn(() => makeRt(fakeDawnTex)),
      compileEquirectangularShader: vi.fn(),
      dispose: pmremDispose,
    };

    let nowMs = 1_000;
    const scene = new THREE.Scene();
    const ibl = createIblManager({
      renderer: {} as THREE.WebGLRenderer,
      scene,
      hdrLoader: mockLoader,
      createPmremGenerator: () => mockPmrem,
      now: () => nowMs,
    });
    const dawnAttempts = () => attempts.get(DAWN_HDRI_URL) ?? [];
    const sunriseAttempts = () => attempts.get(SUNRISE_HDRI_URL) ?? [];

    // Dawn fails twice, respects growing cooldown (5s, 10s), then lands on attempt 3
    ibl.ensureDawnHdri();
    expect(dawnAttempts()).toHaveLength(1);
    dawnAttempts()[0]?.onError?.(new Error('transient CDN failure'));
    expect(ibl.isDawnReady()).toBe(false);
    expect(scene.environment).toBe(fakeFallbackTex);

    nowMs += HDRI_LOAD_RETRY_COOLDOWN_MS - 1;
    ibl.ensureDawnHdri();
    expect(dawnAttempts()).toHaveLength(1);

    nowMs += 1;
    ibl.ensureDawnHdri();
    expect(dawnAttempts()).toHaveLength(2);
    dawnAttempts()[1]?.onError?.(new Error('still failing'));

    nowMs += HDRI_LOAD_RETRY_COOLDOWN_MS * 2 - 1;
    ibl.ensureDawnHdri();
    expect(dawnAttempts()).toHaveLength(2);

    nowMs += 1;
    ibl.ensureDawnHdri();
    expect(dawnAttempts()).toHaveLength(3);
    const dawnHdr = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    dawnAttempts()[2]?.onLoad(dawnHdr);
    expect(ibl.isDawnReady()).toBe(true);
    expect(ibl.getActiveKey()).toBe('dawn');
    expect(scene.environment).toBe(fakeDawnTex);
    expect(pmremDispose).not.toHaveBeenCalled();

    // Sunrise exhausts retries -> stops requesting, stays isSunriseReady() === false, and releases PMREM
    ibl.ensureSunriseHdri();
    for (let i = 0; i <= HDRI_LOAD_MAX_RETRIES; i += 1) {
      sunriseAttempts().at(-1)?.onError?.(new Error('permanent failure'));
      nowMs += HDRI_LOAD_RETRY_COOLDOWN_MS * 10;
      ibl.ensureSunriseHdri();
    }
    expect(sunriseAttempts()).toHaveLength(1 + HDRI_LOAD_MAX_RETRIES);
    expect(ibl.isSunriseReady()).toBe(false);
    expect(pmremDispose).toHaveBeenCalledTimes(1);

    ibl.dispose();

    // Verify Dawn also keeps isDawnReady() === false even after exhausting retries
    attempts.clear();
    const iblFailDawn = createIblManager({
      renderer: {} as THREE.WebGLRenderer,
      scene: new THREE.Scene(),
      hdrLoader: mockLoader,
      createPmremGenerator: () => mockPmrem,
      now: () => nowMs,
    });
    iblFailDawn.ensureDawnHdri();
    for (let i = 0; i <= HDRI_LOAD_MAX_RETRIES; i += 1) {
      dawnAttempts().at(-1)?.onError?.(new Error('permanent dawn failure'));
      nowMs += HDRI_LOAD_RETRY_COOLDOWN_MS * 10;
      iblFailDawn.ensureDawnHdri();
    }
    expect(dawnAttempts()).toHaveLength(1 + HDRI_LOAD_MAX_RETRIES);
    expect(iblFailDawn.isDawnReady()).toBe(false);
    iblFailDawn.dispose();
  });

  it('keeps Hero bell cover video alive during scheduled entry fade and releases buffers once elapsed or stopped early', () => {
    vi.useFakeTimers();
    try {
      const videoEl = document.createElement('video');
      const playSpy = vi.spyOn(videoEl, 'play').mockImplementation(() => Promise.resolve());
      const pauseSpy = vi.spyOn(videoEl, 'pause').mockImplementation(() => {});
      const loadSpy = vi.spyOn(videoEl, 'load').mockImplementation(() => {});
      vi.spyOn(videoEl, 'canPlayType').mockImplementation((t) =>
        t.includes('vp9') ? 'probably' : '',
      );

      const store = createAppStore();
      const cover = createHeroCoverVideoController({
        videoEl,
        prefersReduced: false,
        runtime: store.state.runtime,
      });
      cover.start();
      videoEl.dispatchEvent(new Event('playing'));
      expect(playSpy).toHaveBeenCalledTimes(1);
      expect(videoEl.classList.contains('is-playing')).toBe(true);

      // Scheduling teardown keeps the live bell frame painted while .gate-peaks fades out
      cover.scheduleStop(950);
      expect(pauseSpy).not.toHaveBeenCalled();
      expect(videoEl.getAttribute('src')).toContain('hero-bell-loop');
      expect(videoEl.classList.contains('is-playing')).toBe(true);

      vi.advanceTimersByTime(950);
      expect(pauseSpy).toHaveBeenCalledTimes(1);
      expect(loadSpy).toHaveBeenCalledTimes(1);
      expect(videoEl.hasAttribute('src')).toBe(false);
      expect(videoEl.classList.contains('is-playing')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
