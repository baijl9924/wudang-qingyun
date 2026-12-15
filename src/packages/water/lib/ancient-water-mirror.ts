import * as THREE from 'three';
import { isPointInTerrace1Water } from '../../topography';
import type {
  AncientCropRect,
  AncientMirrorMode,
  AncientRevealSource,
  AncientWaterMirrorController,
  CreateAncientWaterMirrorOptions,
  PointerLikeEvent,
  TapConsumeResult,
  WaterQualityTier,
} from './types';

/**
 * Issue #33 — 虚实天镜 · 镜照真武当 (Terrace 1: 玄岳门 → 太子坡)
 *
 * Inside Terrace 1 mirror-water ripples, seamlessly transitions the 3D stylized
 * reflection into an optically true reflected real photograph of Wudang Mountain
 * (天柱峰 · 太和宫云海实景) via reflection-ray coordinates R = reflect(-V, N) —
 * zero grazing-angle floor smearing, zero muddy paper grain, zero extra Reflector
 * passes, zero idle texture sampling, zero impact on Terraces 2/3/4, non-blocking
 * on-demand load with clean offscreen crop, priority-safe slot allocation,
 * window-level pointer/touch guards, and automatic quality/reduced-motion degradation.
 *
 * Asset provenance (preserved):
 *   武当山天柱金顶与太和宫云海实景
 *   /real_v7/official/wudang_xianshan_panorama.webp
 */
export const ANCIENT_MAP_URL = '/real_v7/official/wudang_xianshan_panorama.webp';
export const ANCIENT_REVEAL_SLOTS = 6;
export const ANCIENT_REVEAL_EXPIRE_SEC = 6.8;
export const ANCIENT_CLICK_MIX = 0.92;
export const ANCIENT_HOVER_MIX = 0.0;
export const ANCIENT_DEMO_MIX = 0.82;
export const CLICK_AUDIO_COOLDOWN_SEC = 0.15;

const LOAD_RETRY_MAX = 2;
const LOAD_RETRY_COOLDOWN_MS = 10000;

/** Clean sky-to-cloudsea crop framing Tianzhu Peak, crimson Taihe Palace & white cloud sea. */
export const RAW_PAINTING_CROP: AncientCropRect = Object.freeze({
  uMin: 0.28,
  vMin: 0.22,
  uSpan: 0.7,
  vSpan: 0.76,
});

/**
 * Adaptive-quality tier -> ancient water mirror capability:
 *   - high     -> 'full'     (desktop hover + click/tap + first-entry demo)
 *   - balanced -> 'tap-only' (low-end / mobile: hover disabled, active tap kept)
 *   - saver    -> 'off'      (fallback cleanly to original mirror reflection)
 */
export function resolveAncientMirrorModeForTier(
  tierName: WaterQualityTier | string,
  isMobile = false,
): AncientMirrorMode {
  if (tierName === 'saver') return 'off';
  if (tierName === 'balanced' || isMobile) return 'tap-only';
  return 'full';
}

interface ImageWithDimensions {
  readonly naturalWidth: number;
  readonly naturalHeight: number;
}

function hasImageDimensions(img: unknown): img is ImageWithDimensions {
  if (typeof img !== 'object' || img === null) return false;
  const candidate = img as { naturalWidth?: unknown; naturalHeight?: unknown };
  return (
    typeof candidate.naturalWidth === 'number' &&
    typeof candidate.naturalHeight === 'number' &&
    candidate.naturalWidth > 64 &&
    candidate.naturalHeight > 64
  );
}

function cropPaintingTextureIfPossible(
  tex: THREE.Texture,
  isMobile: boolean,
): THREE.CanvasTexture | null {
  const img: unknown = tex?.image;
  if (!hasImageDimensions(img)) return null;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

  try {
    const sw = Math.round(img.naturalWidth * RAW_PAINTING_CROP.uSpan);
    const sh = Math.round(img.naturalHeight * RAW_PAINTING_CROP.vSpan);
    const sx = Math.round(img.naturalWidth * RAW_PAINTING_CROP.uMin);
    // Canvas y=0 is top; WebGL v_gl=1 is top -> sy corresponds to 1 - (vMin + vSpan)
    const sy = Math.round(
      img.naturalHeight * (1.0 - (RAW_PAINTING_CROP.vMin + RAW_PAINTING_CROP.vSpan)),
    );
    const maxDim = isMobile ? 640 : 1280;
    const scale = Math.min(1.0, maxDim / Math.max(sw, sh));
    const dw = Math.max(64, Math.round(sw * scale));
    const dh = Math.max(64, Math.round(sh * scale));

    const cv = document.createElement('canvas');
    cv.width = dw;
    cv.height = dh;
    const ctx = cv.getContext?.('2d');
    if (!ctx || typeof ctx.drawImage !== 'function') return null;

    ctx.drawImage(img as unknown as CanvasImageSource, sx, sy, sw, sh, 0, 0, dw, dh);
    const cropped = new THREE.CanvasTexture(cv);
    cropped.colorSpace = THREE.SRGBColorSpace;
    cropped.wrapS = THREE.ClampToEdgeWrapping;
    cropped.wrapT = THREE.ClampToEdgeWrapping;
    cropped.minFilter = THREE.LinearMipmapLinearFilter;
    cropped.magFilter = THREE.LinearFilter;
    cropped.generateMipmaps = true;
    cropped.anisotropy = 4;
    cropped.needsUpdate = true;
    return cropped;
  } catch {
    return null;
  }
}

interface PrimaryPointerState {
  id: number;
  x: number;
  y: number;
  maxDist: number;
  type: string;
  onCanvas: boolean;
}

/**
 * Create the Terrace 1 Ancient Water Mirror (#33) controller managing lazy panorama
 * texture loading, offscreen crop, priority-safe reveal slots, welcome demo drop,
 * window-capture pointer guards, and click audio cooldown.
 */
export function createAncientWaterMirrorController({
  mirrorTerrace1,
  isMobile = false,
  prefersReduced = false,
  state,
  triggerRipple,
  getActiveTerraceIdx,
  getCameraZ,
  textureLoaderFactory = null,
}: CreateAncientWaterMirrorOptions): AncientWaterMirrorController {
  const uniforms = mirrorTerrace1?.refl?.material?.uniforms ?? null;
  let mode: AncientMirrorMode = isMobile ? 'tap-only' : 'full';
  let loadInFlight = false;
  let loadAttempts = 0;
  let nextRetryAtMs = 0;
  let texLoaded = false;
  let loadedTex: THREE.Texture | null = null;
  let disposed = false;

  // First-entry single demo drop state (at most once per journey, never queued/replayed)
  let demoConsumed = false;
  let demoTimer: ReturnType<typeof setTimeout> | null = null;
  let demoPendingOnLoadUntil = 0;
  let userActed = false;

  // Click audio cooldown
  let lastClickAudioTs = -99.0;

  // Window-scoped pointer/touch tracking (prevents leaked pointerIds on off-canvas release/cancel/blur)
  const activePointers = new Set<number>();
  let multiTouchCancelled = false;
  let primaryDown: PrimaryPointerState | null = null;
  let boundCanvas: EventTarget | null = null;
  let winBound = false;

  function clearActiveReveals(): void {
    if (!uniforms) return;
    uniforms.uLastRevealTime.value = -99.0;
    const arr = uniforms.uRevealWaves.value;
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        arr[i]?.set(0, 0, -99, 0);
      }
    }
  }

  function syncShaderReady(): void {
    if (!uniforms) return;
    const enabled = Boolean(!disposed && texLoaded && mode !== 'off');
    uniforms.uAncientReady.value = enabled ? 1.0 : 0.0;
    uniforms.uAncientReduced.value = prefersReduced ? 1.0 : 0.0;
    if (!enabled) clearActiveReveals();
  }

  function releaseLoadedTexture(): void {
    texLoaded = false;
    syncShaderReady();
    if (uniforms) uniforms.uAncientMap.value = null;
    if (loadedTex) {
      try {
        loadedTex.dispose();
      } catch {
        // Ignore dispose failure on stub/context-lost textures
      }
      loadedTex = null;
    }
  }

  function isOnLiveTerrace1(): boolean {
    if (!state?.entered || state.interludeActive || state.inEpilogue) return false;
    const camZ = typeof getCameraZ === 'function' ? getCameraZ() : 5.4;
    return typeof getActiveTerraceIdx === 'function'
      ? getActiveTerraceIdx(camZ) === 1
      : camZ > -58.5;
  }

  function ensureLoaded(): void {
    if (disposed || texLoaded || loadInFlight || mode === 'off' || !uniforms) return;
    if (loadAttempts > LOAD_RETRY_MAX) return;
    const nowMs = Date.now();
    if (nextRetryAtMs > nowMs) return;

    loadInFlight = true;
    loadAttempts += 1;
    try {
      const loader =
        typeof textureLoaderFactory === 'function'
          ? textureLoaderFactory()
          : new THREE.TextureLoader();
      loader.load(
        ANCIENT_MAP_URL,
        (tex) => {
          loadInFlight = false;
          if (disposed || (mode === 'off' && isMobile)) {
            if (!disposed) loadAttempts = Math.max(0, loadAttempts - 1);
            try {
              tex?.dispose?.();
            } catch {
              // Ignore dispose failure
            }
            return;
          }
          const cropped = cropPaintingTextureIfPossible(tex, isMobile);
          if (cropped) {
            try {
              tex?.dispose?.();
            } catch {
              // Ignore dispose failure
            }
            loadedTex = cropped;
            uniforms.uAncientCrop.value.set(0.0, 0.0, 1.0, 1.0);
          } else {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.anisotropy = 4;
            tex.needsUpdate = true;
            loadedTex = tex;
            uniforms.uAncientCrop.value.set(
              RAW_PAINTING_CROP.uMin,
              RAW_PAINTING_CROP.vMin,
              RAW_PAINTING_CROP.uSpan,
              RAW_PAINTING_CROP.vSpan,
            );
          }
          texLoaded = true;
          uniforms.uAncientMap.value = loadedTex;
          syncShaderReady();
          if (demoPendingOnLoadUntil && Date.now() <= demoPendingOnLoadUntil) {
            demoPendingOnLoadUntil = 0;
            fireFirstEntryDemoDrop();
          } else {
            demoPendingOnLoadUntil = 0;
          }
        },
        undefined,
        () => {
          loadInFlight = false;
          texLoaded = false;
          nextRetryAtMs = Date.now() + LOAD_RETRY_COOLDOWN_MS;
          syncShaderReady();
        },
      );
    } catch {
      loadInFlight = false;
      texLoaded = false;
      nextRetryAtMs = Date.now() + LOAD_RETRY_COOLDOWN_MS;
      syncShaderReady();
    }
  }

  function setMode(nextMode: AncientMirrorMode | string): void {
    const normalized: AncientMirrorMode =
      nextMode === 'off' ? 'off' : nextMode === 'tap-only' ? 'tap-only' : 'full';
    const prev = mode;
    if (normalized === prev) return;
    mode = normalized;
    if (mode === 'off') {
      cancelDemo(true);
      // On low-memory mobile saver tier, reclaim VRAM immediately; allow reload if tier recovers
      if (isMobile && loadedTex) {
        releaseLoadedTexture();
        loadAttempts = 0;
        nextRetryAtMs = 0;
      }
    } else if (prev === 'off' && isOnLiveTerrace1()) {
      ensureLoaded();
    }
    syncShaderReady();
  }

  function pickRevealSlot(
    arr: THREE.Vector4[],
    tSec: number,
    wx: number,
    wz: number,
    maxMix: number,
    source: AncientRevealSource,
  ): number {
    // 0. Coalesce rapid repeated clicks at the same spot so distant live click reveals stay intact
    if (source === 'click') {
      for (let i = 0; i < arr.length; i++) {
        const slot = arr[i];
        if (!slot) continue;
        if (
          slot.w >= maxMix - 0.001 &&
          tSec - slot.z < 0.38 &&
          Math.hypot(slot.x - wx, slot.y - wz) < 0.85
        ) {
          return i;
        }
      }
    }
    // 1. Prefer an expired slot so no live reveal is ever prematurely cut off
    for (let i = 0; i < arr.length; i++) {
      const slot = arr[i];
      if (!slot) continue;
      if (tSec - slot.z >= ANCIENT_REVEAL_EXPIRE_SEC || slot.w <= 0.005) return i;
    }
    // 2. Otherwise evict the oldest slot with equal or lower priority (demo/hover NEVER clobbers a live click!)
    let bestIdx = -1;
    let oldestTs = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const slot = arr[i];
      if (!slot) continue;
      if (slot.w <= maxMix + 0.001 && slot.z < oldestTs) {
        oldestTs = slot.z;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function emitReveal(
    wx: number,
    wz: number,
    nowSec: number,
    source: AncientRevealSource | string,
  ): boolean {
    if (disposed || mode === 'off' || !texLoaded || !uniforms) return false;
    // Deliberate ceremony: ONLY intentional click/tap and the single welcoming entry demo open real Wudang reflection
    if (source !== 'click' && source !== 'demo') return false;
    if (source === 'demo' && prefersReduced) return false;
    if (!isPointInTerrace1Water(wx, wz)) return false;

    const maxMix = source === 'click' ? ANCIENT_CLICK_MIX : ANCIENT_DEMO_MIX;
    const arr = uniforms.uRevealWaves.value;
    if (!Array.isArray(arr) || arr.length === 0) return false;

    const tSec = Number.isFinite(nowSec) ? nowSec : (state?.simTime ?? 0);
    const slotIdx = pickRevealSlot(arr, tSec, wx, wz, maxMix, source);
    if (slotIdx < 0) return false;
    const slot = arr[slotIdx];
    if (!slot) return false;
    slot.set(wx, wz, tSec, maxMix);
    uniforms.uLastRevealTime.value = Math.max(uniforms.uLastRevealTime.value, tSec);
    uniforms.uAncientReduced.value = prefersReduced ? 1.0 : 0.0;
    return true;
  }

  function cancelDemo(markConsumed = true): void {
    if (demoTimer !== null) {
      clearTimeout(demoTimer);
      demoTimer = null;
    }
    demoPendingOnLoadUntil = 0;
    if (markConsumed) demoConsumed = true;
  }

  function markUserInteracted(): void {
    userActed = true;
    cancelDemo(true);
  }

  function resetPointerState(): void {
    activePointers.clear();
    multiTouchCancelled = false;
    primaryDown = null;
  }

  function fireFirstEntryDemoDrop(): boolean {
    if (disposed || userActed || prefersReduced || mode === 'off') return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (
      !state?.entered ||
      state.interludeActive ||
      state.portalZooming ||
      state.inspecting ||
      state.inEpilogue ||
      state.glPaused
    ) {
      return false;
    }
    const camZ = typeof getCameraZ === 'function' ? getCameraZ() : 5.4;
    if (typeof getActiveTerraceIdx === 'function' && getActiveTerraceIdx(camZ) !== 1) return false;
    if (camZ < -18.0) return false;
    if (!texLoaded) {
      demoPendingOnLoadUntil = Date.now() + 2800;
      return false;
    }
    const dropX = 0.0;
    const dropZ = -2.6;
    const nowSec = state.simTime ?? 0;
    if (mirrorTerrace1 && typeof triggerRipple === 'function') {
      // Gentle welcoming ripple so Act 1 entry reveals real Wudang reflection smoothly without jarring reflection distortion
      triggerRipple(mirrorTerrace1, dropX, dropZ, 0.38, nowSec);
    }
    return emitReveal(dropX, dropZ, nowSec, 'demo');
  }

  function scheduleFirstEntryDemo(): void {
    resetPointerState();
    ensureLoaded();
    if (typeof document !== 'undefined' && document.hidden) {
      cancelDemo(true);
      return;
    }
    if (disposed || demoConsumed || userActed || prefersReduced || mode === 'off') {
      demoConsumed = true;
      return;
    }
    if (demoTimer !== null) {
      clearTimeout(demoTimer);
      demoTimer = null;
    }
    demoTimer = setTimeout(() => {
      demoTimer = null;
      demoConsumed = true;
      fireFirstEntryDemoDrop();
    }, 480);
  }

  function onTerrace1Prepare(): void {
    ensureLoaded();
  }

  function onLeaveTerrace1(): void {
    cancelDemo(true);
  }

  function onVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.hidden) {
      resetPointerState();
      // Only consume first-entry demo if it is already armed or Terrace 1 is live (never kill during Hero/Prologue!)
      if (demoTimer !== null || (state?.entered && !state.interludeActive)) {
        cancelDemo(true);
      }
    }
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function handlePointerDown(e?: PointerLikeEvent | null, domElement?: EventTarget | null): void {
    if (!e) return;
    const pType = e.pointerType || 'mouse';
    if (pType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
    const pid = e.pointerId ?? 0;
    // Self-heal orphaned touch IDs if OS intercepted a prior edge gesture (pinch secondary fingers have isPrimary === false)
    if (
      pType === 'touch' &&
      e.isPrimary === true &&
      activePointers.size > 0 &&
      !activePointers.has(pid)
    ) {
      activePointers.clear();
      multiTouchCancelled = false;
      primaryDown = null;
    }
    activePointers.add(pid);
    if (state?.entered && !state.interludeActive && !state.inEpilogue) {
      markUserInteracted();
    }
    if (activePointers.size > 1) {
      multiTouchCancelled = true;
      primaryDown = null;
      return;
    }
    if (e.isPrimary === false) {
      primaryDown = null;
      return;
    }
    const targetEl = domElement ?? boundCanvas;
    primaryDown = {
      id: pid,
      x: e.clientX ?? 0,
      y: e.clientY ?? 0,
      maxDist: 0,
      type: pType,
      onCanvas: !targetEl || e.target === targetEl,
    };
  }

  function handlePointerMove(e?: PointerLikeEvent | null): void {
    if (!e) return;
    const pid = e.pointerId ?? 0;
    // Prune abandoned off-viewport mouse press if pointer returns with no buttons pressed
    if (
      e.pointerType === 'mouse' &&
      typeof e.buttons === 'number' &&
      e.buttons === 0 &&
      activePointers.has(pid)
    ) {
      activePointers.delete(pid);
      if (primaryDown && primaryDown.id === pid) primaryDown = null;
      if (activePointers.size === 0) multiTouchCancelled = false;
      return;
    }
    if (!primaryDown || pid !== primaryDown.id) return;
    const d = Math.hypot((e.clientX ?? 0) - primaryDown.x, (e.clientY ?? 0) - primaryDown.y);
    if (d > primaryDown.maxDist) primaryDown.maxDist = d;
  }

  function handlePointerCancel(e?: PointerLikeEvent | null): void {
    const pid = e?.pointerId ?? 0;
    activePointers.delete(pid);
    multiTouchCancelled = true;
    if (primaryDown && primaryDown.id === pid) primaryDown = null;
    if (activePointers.size === 0) multiTouchCancelled = false;
  }

  function consumeValidTap(
    e?: PointerLikeEvent | null,
    domElement?: EventTarget | null,
  ): TapConsumeResult {
    const pid = e?.pointerId ?? 0;
    const pType = e?.pointerType || 'mouse';
    if (pType === 'mouse' && typeof e?.button === 'number' && e.button !== 0) {
      // Chorded button release when no buttons remain held must still release tracked pointerId
      if ((e.buttons ?? 0) === 0 && activePointers.has(pid)) {
        activePointers.delete(pid);
        if (primaryDown && primaryDown.id === pid) primaryDown = null;
        if (activePointers.size === 0) multiTouchCancelled = false;
      }
      return { valid: false, pointerType: pType };
    }
    activePointers.delete(pid);
    const down = primaryDown;
    const wasMulti = multiTouchCancelled;
    if (down && down.id === pid) primaryDown = null;
    if (activePointers.size === 0) multiTouchCancelled = false;

    if (wasMulti || activePointers.size > 0 || !down || down.id !== pid) {
      return { valid: false, pointerType: pType };
    }
    const targetEl = domElement ?? boundCanvas;
    if (!down.onCanvas || (targetEl && e?.target !== targetEl)) {
      return { valid: false, pointerType: down.type };
    }
    const endDist = Math.hypot((e?.clientX ?? 0) - down.x, (e?.clientY ?? 0) - down.y);
    const maxExcursion = Math.max(down.maxDist || 0, endDist);
    return { valid: maxExcursion <= 6, pointerType: down.type };
  }

  const onWinDown = (e: Event): void => {
    handlePointerDown(e as unknown as PointerLikeEvent, boundCanvas);
  };
  const onWinMove = (e: Event): void => {
    handlePointerMove(e as unknown as PointerLikeEvent);
  };
  const onWinUp = (e: Event): void => {
    if (boundCanvas && e?.target === boundCanvas) return;
    consumeValidTap(e as unknown as PointerLikeEvent, boundCanvas);
  };
  const onWinCancel = (e: Event): void => {
    handlePointerCancel(e as unknown as PointerLikeEvent);
  };

  function bindPointerGuards(domElement?: EventTarget | null): void {
    boundCanvas = domElement ?? null;
    if (
      winBound ||
      typeof window === 'undefined' ||
      typeof window.addEventListener !== 'function'
    ) {
      return;
    }
    winBound = true;
    window.addEventListener('pointerdown', onWinDown, true);
    window.addEventListener('pointermove', onWinMove, { capture: true, passive: true });
    window.addEventListener('pointerup', onWinUp, true);
    window.addEventListener('pointercancel', onWinCancel, true);
    window.addEventListener('blur', resetPointerState);
    window.addEventListener('contextmenu', resetPointerState);
  }

  // Hover on water keeps purely delicate physical ripples — never reveals real Wudang without intentional click
  function canHoverReveal(): boolean {
    return false;
  }

  function triggerHoverReveal(): boolean {
    return false;
  }

  function triggerClickReveal(wx: number, wz: number, nowSec = Number.NaN): boolean {
    ensureLoaded();
    markUserInteracted();
    return emitReveal(wx, wz, nowSec, 'click');
  }

  function shouldPlayClickAudio(nowSec = Number.NaN): boolean {
    const tSec = Number.isFinite(nowSec) ? nowSec : (state?.simTime ?? 0);
    if (tSec - lastClickAudioTs < CLICK_AUDIO_COOLDOWN_SEC) return false;
    lastClickAudioTs = tSec;
    return true;
  }

  function dispose(): void {
    disposed = true;
    cancelDemo(true);
    resetPointerState();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (
      winBound &&
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      winBound = false;
      window.removeEventListener('pointerdown', onWinDown, true);
      window.removeEventListener('pointermove', onWinMove, true);
      window.removeEventListener('pointerup', onWinUp, true);
      window.removeEventListener('pointercancel', onWinCancel, true);
      window.removeEventListener('blur', resetPointerState);
      window.removeEventListener('contextmenu', resetPointerState);
    }
    releaseLoadedTexture();
    boundCanvas = null;
  }

  syncShaderReady();

  return {
    ensureLoaded,
    setMode,
    getMode: () => mode,
    isLoaded: () => texLoaded,
    isDemoConsumed: () => demoConsumed,
    onTerrace1Prepare,
    scheduleFirstEntryDemo,
    cancelDemo,
    markUserInteracted,
    onLeaveTerrace1,
    resetPointerState,
    bindPointerGuards,
    handlePointerDown,
    handlePointerMove,
    handlePointerCancel,
    consumeValidTap,
    canHoverReveal,
    triggerHoverReveal,
    triggerClickReveal,
    shouldPlayClickAudio,
    emitReveal,
    dispose,
  };
}
