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
 * - Lazy `/pbr/kiara_1_dawn_1k.hdr` (Dawn) + `/pbr/spruit_sunrise_1k.hdr` (Sunrise) loading,
 *   with bounded cooldown retries so transient fetch failures recover without latching fallback IBL
 * - Time-damped environment slot transitions via `stepSummitEnvSwap`
 * - Generation-guarded WebGL context lost/restored PMREM rebuilds with zero global state
 */

export const DAWN_HDRI_URL = '/pbr/kiara_1_dawn_1k.hdr';
export const SUNRISE_HDRI_URL = '/pbr/spruit_sunrise_1k.hdr';
/** Passive retries allowed after an initial HDRI load failure before settling on fallback IBL. */
export const HDRI_LOAD_MAX_RETRIES = 2;
/** Base cooldown before an HDRI retry; multiplied by the failed-attempt count. */
export const HDRI_LOAD_RETRY_COOLDOWN_MS = 5_000;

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
  readonly now?: () => number;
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
  now = () => Date.now(),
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

  let dawnHdriWanted = false;
  let dawnHdriInFlight = false;
  let dawnHdriSettled = false;
  let dawnHdriFailedAttempts = 0;
  let dawnHdriRetryAfterMs = 0;
  let sunriseHdriWanted = false;
  let sunriseHdriInFlight = false;
  let sunriseHdriSettled = false;
  let sunriseHdriFailedAttempts = 0;
  let sunriseHdriRetryAfterMs = 0;
  let iblGen = 0;

  function ensurePmremGen(): PmremGeneratorLike | null {
    if (!renderer) return null;
    if (!pmremGen) {
      pmremGen = createPmremGenerator(renderer);
    }
    return pmremGen;
  }

  function releaseCompletedGeneratorAndFallback(): void {
    if (dawnHdriSettled && sunriseHdriSettled && pmremGen) {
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
    if (
      isSoftwareWebGL ||
      dawnHdriInFlight ||
      envDawnTex ||
      dawnHdriFailedAttempts > HDRI_LOAD_MAX_RETRIES ||
      now() < dawnHdriRetryAfterMs ||
      isPageDisposed() ||
      !loader ||
      !renderer
    ) {
      return;
    }
    ensureFallbackIbl();
    const gen = ensurePmremGen();
    if (!gen) return;
    dawnHdriWanted = true;
    dawnHdriInFlight = true;
    gen.compileEquirectangularShader();
    const g = iblGen;
    loader.load(
      DAWN_HDRI_URL,
      (hdr) => {
        if (isPageDisposed() || g !== iblGen) {
          hdr.dispose();
          return;
        }
        dawnHdriInFlight = false;
        dawnHdriSettled = true;
        dawnHdriFailedAttempts = 0;
        dawnHdriRetryAfterMs = 0;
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
        dawnHdriInFlight = false;
        dawnHdriFailedAttempts += 1;
        dawnHdriRetryAfterMs = now() + HDRI_LOAD_RETRY_COOLDOWN_MS * dawnHdriFailedAttempts;
        if (dawnHdriFailedAttempts > HDRI_LOAD_MAX_RETRIES) {
          dawnHdriSettled = true;
          releaseCompletedGeneratorAndFallback();
        }
      },
    );
  }

  function ensureSunriseHdri(): void {
    if (
      isSoftwareWebGL ||
      sunriseHdriInFlight ||
      envSunriseTex ||
      sunriseHdriFailedAttempts > HDRI_LOAD_MAX_RETRIES ||
      now() < sunriseHdriRetryAfterMs ||
      isPageDisposed() ||
      !loader ||
      !renderer
    ) {
      return;
    }
    ensureFallbackIbl();
    const gen = ensurePmremGen();
    if (!gen) return;
    sunriseHdriWanted = true;
    sunriseHdriInFlight = true;
    gen.compileEquirectangularShader();
    const g = iblGen;
    loader.load(
      SUNRISE_HDRI_URL,
      (hdr) => {
        if (isPageDisposed() || g !== iblGen) {
          hdr.dispose();
          return;
        }
        sunriseHdriInFlight = false;
        sunriseHdriSettled = true;
        sunriseHdriFailedAttempts = 0;
        sunriseHdriRetryAfterMs = 0;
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
        sunriseHdriInFlight = false;
        sunriseHdriFailedAttempts += 1;
        sunriseHdriRetryAfterMs = now() + HDRI_LOAD_RETRY_COOLDOWN_MS * sunriseHdriFailedAttempts;
        if (sunriseHdriFailedAttempts > HDRI_LOAD_MAX_RETRIES) {
          sunriseHdriSettled = true;
          releaseCompletedGeneratorAndFallback();
        }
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
    const wantDawn = dawnHdriWanted;
    const wantSunrise = sunriseHdriWanted;
    disposeRts();
    dawnHdriInFlight = false;
    dawnHdriSettled = false;
    dawnHdriFailedAttempts = 0;
    dawnHdriRetryAfterMs = 0;
    sunriseHdriInFlight = false;
    sunriseHdriSettled = false;
    sunriseHdriFailedAttempts = 0;
    sunriseHdriRetryAfterMs = 0;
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
    dawnHdriWanted = false;
    dawnHdriInFlight = false;
    dawnHdriSettled = false;
    dawnHdriFailedAttempts = 0;
    dawnHdriRetryAfterMs = 0;
    sunriseHdriWanted = false;
    sunriseHdriInFlight = false;
    sunriseHdriSettled = false;
    sunriseHdriFailedAttempts = 0;
    sunriseHdriRetryAfterMs = 0;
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
    isDawnReady: () => Boolean(envDawnTex),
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
