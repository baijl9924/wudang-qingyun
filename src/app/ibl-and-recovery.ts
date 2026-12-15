import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {
  stepSummitEnvSwap,
  type EnvKey,
  type EnvSlot,
  type MutableSummitEnvSwapResult,
  type SummitEnvSwapResult,
  type SummitEnvSwapState,
} from '../packages/topography';
import type { AppEventBus } from './event-bus';
import type { AppStore } from './store';

/**
 * Dual HDRI PMREM Manager & WebGL Context Recovery.
 *
 * Encapsulates:
 * - Immediate lightweight `RoomEnvironment` fallback IBL
 * - Lazy `/pbr/kiara_1_dawn_1k.hdr` (Dawn) + `/pbr/spruit_sunrise_1k.hdr` (Sunrise) loading
 * - Time-damped environment slot transitions via `stepSummitEnvSwap`
 * - Generation-guarded WebGL context lost/restored PMREM rebuilds with zero global state
 */

export const DAWN_HDRI_URL = '/pbr/kiara_1_dawn_1k.hdr';
export const SUNRISE_HDRI_URL = '/pbr/spruit_sunrise_1k.hdr';

export interface HdrLoaderLike {
  load(
    url: string,
    onLoad: (texture: THREE.DataTexture) => void,
    onProgress?: (event: ProgressEvent<EventTarget>) => void,
    onError?: (err: unknown) => void,
  ): unknown;
}

export interface PmremGeneratorLike {
  fromScene(scene: THREE.Scene, sigma?: number): THREE.WebGLRenderTarget;
  fromEquirectangular(equirectangular: THREE.Texture): THREE.WebGLRenderTarget;
  compileEquirectangularShader(): void;
  dispose(): void;
}

export interface IblManagerOptions {
  readonly renderer: THREE.WebGLRenderer | null;
  readonly scene: THREE.Scene | null;
  readonly isPageDisposed?: () => boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly hdrLoader?: HdrLoaderLike | null;
  readonly createPmremGenerator?: (renderer: THREE.WebGLRenderer) => PmremGeneratorLike;
}

export interface SyncEnvironmentSlotOptions {
  readonly dt?: number;
  readonly reducedMotion?: boolean;
}

export interface IblManager {
  ensureFallbackIbl(): void;
  ensureDawnHdri(): void;
  ensureSunriseHdri(): void;
  syncEnvironmentForSlot(
    slot: EnvSlot,
    targetRotationY?: number,
    options?: SyncEnvironmentSlotOptions,
  ): SummitEnvSwapResult;
  rebuildAfterContextRestore(): void;
  isDawnReady(): boolean;
  isSunriseReady(): boolean;
  getActiveKey(): EnvKey;
  dispose(): void;
}

export interface WebGLContextRecoveryOptions {
  readonly canvas: EventTarget | null | undefined;
  readonly store: AppStore;
  readonly eventBus?: AppEventBus | null;
  readonly iblManager: IblManager;
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
}

export interface WebGLContextRecoveryHandle {
  dispose(): void;
}

export function createIblManager({
  renderer,
  scene,
  isPageDisposed = () => false,
  isSoftwareWebGL = false,
  hdrLoader = null,
  createPmremGenerator = (r) => new THREE.PMREMGenerator(r),
}: IblManagerOptions): IblManager {
  const loader: HdrLoaderLike | null = hdrLoader ?? (renderer ? new HDRLoader() : null);

  let pmremGen: PmremGeneratorLike | null = null;
  let envFallbackRt: THREE.WebGLRenderTarget | null = null;
  let envDawnRt: THREE.WebGLRenderTarget | null = null;
  let envSunriseRt: THREE.WebGLRenderTarget | null = null;
  let envFallbackTex: THREE.Texture | null = null;
  let envDawnTex: THREE.Texture | null = null;
  let envSunriseTex: THREE.Texture | null = null;

  const envSwapState: SummitEnvSwapState = {
    activeKey: 'fallback',
    swapMul: 1.0,
  };
  const envSwapOut: MutableSummitEnvSwapResult = {
    swapTo: null,
    swapMul: 1.0,
  };

  let dawnHdriRequested = false;
  let dawnHdriReady = false;
  let sunriseHdriRequested = false;
  let sunriseHdriDone = false;
  let iblGen = 0;

  function ensurePmremGen(): PmremGeneratorLike | null {
    if (!renderer) return null;
    if (!pmremGen) {
      pmremGen = createPmremGenerator(renderer);
    }
    return pmremGen;
  }

  function releaseCompletedGeneratorAndFallback(): void {
    if (dawnHdriReady && sunriseHdriDone && pmremGen) {
      pmremGen.dispose();
      pmremGen = null;
    }
    if (envSwapState.activeKey !== 'fallback' && envFallbackRt) {
      envFallbackRt.dispose();
      envFallbackRt = null;
      envFallbackTex = null;
    }
  }

  function ensureFallbackIbl(): void {
    if (
      isSoftwareWebGL ||
      isPageDisposed() ||
      !renderer ||
      !scene ||
      envFallbackTex ||
      envDawnTex
    ) {
      return;
    }
    const gen = ensurePmremGen();
    if (!gen) return;
    const roomEnv = new RoomEnvironment();
    envFallbackRt = gen.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    envFallbackTex = envFallbackRt.texture;
    if (envSwapState.activeKey === 'fallback') {
      scene.environment = envFallbackTex;
    }
  }

  function ensureDawnHdri(): void {
    if (isSoftwareWebGL || dawnHdriRequested || isPageDisposed() || !loader || !renderer) return;
    ensureFallbackIbl();
    const gen = ensurePmremGen();
    if (!gen) return;
    dawnHdriRequested = true;
    gen.compileEquirectangularShader();
    const g = iblGen;
    loader.load(
      DAWN_HDRI_URL,
      (hdr) => {
        if (isPageDisposed() || g !== iblGen) {
          hdr.dispose();
          return;
        }
        dawnHdriReady = true;
        const activeGen = ensurePmremGen();
        if (!activeGen) {
          hdr.dispose();
          return;
        }
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        envDawnRt = activeGen.fromEquirectangular(hdr);
        envDawnTex = envDawnRt.texture;
        hdr.dispose();
        if (envSwapState.activeKey === 'fallback' && scene) {
          scene.environment = envDawnTex;
          scene.environmentRotation.y = 0.0;
          envSwapState.activeKey = 'dawn';
        }
        releaseCompletedGeneratorAndFallback();
      },
      undefined,
      () => {
        if (isPageDisposed() || g !== iblGen) return;
        dawnHdriReady = true;
        releaseCompletedGeneratorAndFallback();
      },
    );
  }

  function ensureSunriseHdri(): void {
    if (isSoftwareWebGL || sunriseHdriRequested || isPageDisposed() || !loader || !renderer) return;
    ensureFallbackIbl();
    const gen = ensurePmremGen();
    if (!gen) return;
    sunriseHdriRequested = true;
    gen.compileEquirectangularShader();
    const g = iblGen;
    loader.load(
      SUNRISE_HDRI_URL,
      (hdr) => {
        if (isPageDisposed() || g !== iblGen) {
          hdr.dispose();
          return;
        }
        sunriseHdriDone = true;
        const activeGen = ensurePmremGen();
        if (!activeGen) {
          hdr.dispose();
          return;
        }
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        envSunriseRt = activeGen.fromEquirectangular(hdr);
        envSunriseTex = envSunriseRt.texture;
        hdr.dispose();
        releaseCompletedGeneratorAndFallback();
      },
      undefined,
      () => {
        if (isPageDisposed() || g !== iblGen) return;
        sunriseHdriDone = true;
        releaseCompletedGeneratorAndFallback();
      },
    );
  }

  function syncEnvironmentForSlot(
    slot: EnvSlot,
    targetRotationY?: number,
    options: SyncEnvironmentSlotOptions = {},
  ): SummitEnvSwapResult {
    const result = stepSummitEnvSwap(
      envSwapState,
      {
        envSlot: slot,
        hasSunrise: Boolean(envSunriseTex),
        hasDawn: Boolean(envDawnTex),
        dt: options.dt ?? 0.016,
        reducedMotion: options.reducedMotion ?? false,
      },
      envSwapOut,
    );
    if (result.swapTo === 'sunrise' && envSunriseTex && scene) {
      scene.environment = envSunriseTex;
      scene.environmentRotation.y = targetRotationY ?? 2.38;
      releaseCompletedGeneratorAndFallback();
    } else if (result.swapTo === 'dawn' && envDawnTex && scene) {
      scene.environment = envDawnTex;
      scene.environmentRotation.y = targetRotationY ?? 0.0;
      releaseCompletedGeneratorAndFallback();
    }
    return result;
  }

  function disposeRts(): void {
    envFallbackRt?.dispose();
    envDawnRt?.dispose();
    envSunriseRt?.dispose();
    pmremGen?.dispose();
    pmremGen = null;
    envFallbackRt = null;
    envDawnRt = null;
    envSunriseRt = null;
    envFallbackTex = null;
    envDawnTex = null;
    envSunriseTex = null;
  }

  function rebuildAfterContextRestore(): void {
    iblGen += 1;
    const wantDawn = dawnHdriRequested;
    const wantSunrise = sunriseHdriRequested;
    disposeRts();
    dawnHdriRequested = false;
    dawnHdriReady = false;
    sunriseHdriRequested = false;
    sunriseHdriDone = false;
    envSwapState.activeKey = 'fallback';
    envSwapState.swapMul = 1.0;
    if (scene) scene.environmentRotation.y = 0.0;
    ensureFallbackIbl();
    if (wantDawn) ensureDawnHdri();
    if (wantSunrise) ensureSunriseHdri();
  }

  function dispose(): void {
    iblGen += 1;
    disposeRts();
    dawnHdriRequested = false;
    dawnHdriReady = false;
    sunriseHdriRequested = false;
    sunriseHdriDone = false;
    envSwapState.activeKey = 'fallback';
    envSwapState.swapMul = 1.0;
    if (scene) {
      scene.environment = null;
    }
  }

  return {
    ensureFallbackIbl,
    ensureDawnHdri,
    ensureSunriseHdri,
    syncEnvironmentForSlot,
    rebuildAfterContextRestore,
    isDawnReady: () => dawnHdriReady,
    isSunriseReady: () => Boolean(envSunriseTex),
    getActiveKey: () => envSwapState.activeKey,
    dispose,
  };
}

/**
 * Binds `webglcontextlost` and `webglcontextrestored` handlers to the WebGL canvas,
 * updating `store.state.runtime.glPaused`, rebuilding PMREM IBLs, and emitting bus signals.
 */
export function bindWebGLContextRecovery({
  canvas,
  store,
  eventBus = null,
  iblManager,
  onContextLost,
  onContextRestored,
}: WebGLContextRecoveryOptions): WebGLContextRecoveryHandle {
  if (!canvas) {
    return { dispose: () => {} };
  }

  const handleLost = (e: Event): void => {
    e.preventDefault();
    store.state.runtime.glPaused = true;
    onContextLost?.();
    eventBus?.emit('webgl:context-lost');
  };

  const handleRestored = (): void => {
    iblManager.rebuildAfterContextRestore();
    if (!store.state.runtime.interludeActive) {
      store.state.runtime.glPaused = false;
    }
    onContextRestored?.();
    eventBus?.emit('webgl:context-restored');
  };

  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return {
    dispose(): void {
      canvas.removeEventListener('webglcontextlost', handleLost, false);
      canvas.removeEventListener('webglcontextrestored', handleRestored, false);
    },
  };
}
