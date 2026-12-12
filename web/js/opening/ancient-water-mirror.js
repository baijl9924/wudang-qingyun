import * as THREE from 'three';

/**
 * Issue #33 — 古今水镜 (Terrace 1: 玄岳门 → 太子坡)
 *
 * Reveals fixed world-anchored Ming dynasty Song Xu《武当山图》ink ridges inside
 * Terrace 1 mirror-water ripples only — zero extra Reflector passes, zero idle
 * texture sampling, zero impact on Terraces 2/3/4, non-blocking on-demand load
 * with offscreen painting-panel crop (saves ~69% VRAM & eliminates mip gutter bleed),
 * priority-safe slot allocation, window-level touch/pointer leak prevention, and
 * automatic quality/reduced-motion/visibility graceful degradation.
 *
 * Asset provenance (preserved):
 *   明 · 宋旭《武当山图》（PD 公有领域）
 *   /opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp
 */
export const ANCIENT_MAP_URL = '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp';
export const ANCIENT_REVEAL_SLOTS = 6;
export const ANCIENT_REVEAL_EXPIRE_SEC = 2.61;
export const ANCIENT_CLICK_MIX = 0.40;
export const ANCIENT_HOVER_MIX = 0.20;
export const ANCIENT_DEMO_MIX = 0.20;
export const HOVER_REVEAL_MIN_INTERVAL_SEC = 0.46;
export const HOVER_REVEAL_FAST_FLOOR_SEC = 0.44;
export const HOVER_REVEAL_MIN_MOVE_DIST = 0.85;
export const CLICK_AUDIO_COOLDOWN_SEC = 0.15;
const LOAD_RETRY_MAX = 2;
const LOAD_RETRY_COOLDOWN_MS = 10000;

// Clean right-panel painting crop (u in [0.553, 0.927], v_gl in [0.080, 0.800] -> zero calligraphy/seal/white border!)
export const RAW_PAINTING_CROP = Object.freeze({
  uMin: 0.553,
  vMin: 0.080,
  uSpan: 0.374,
  vSpan: 0.720
});

export const TERRACE1_WATER_BOUNDS = Object.freeze({
  minX: -4.2,
  maxX: 5.4,
  minZ: -50.0,
  maxZ: 5.5
});

export function isPointInTerrace1Water(x, z) {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x > TERRACE1_WATER_BOUNDS.minX &&
    x < TERRACE1_WATER_BOUNDS.maxX &&
    z < TERRACE1_WATER_BOUNDS.maxZ &&
    z > TERRACE1_WATER_BOUNDS.minZ
  );
}

/**
 * Adaptive-quality tier -> ancient water mirror capability:
 *   - high     -> 'full'     (desktop hover + click/tap + first-entry demo)
 *   - balanced -> 'tap-only' (low-end / mobile: hover disabled, active tap kept)
 *   - saver    -> 'off'      (fallback cleanly to original mirror reflection)
 */
export function resolveAncientMirrorModeForTier(tierName, isMobile = false) {
  if (tierName === 'saver') return 'off';
  if (tierName === 'balanced' || isMobile) return 'tap-only';
  return 'full';
}

function cropPaintingTextureIfPossible(tex, isMobile) {
  const img = tex?.image;
  if (!img || !(img.naturalWidth > 64) || !(img.naturalHeight > 64)) return null;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  try {
    const sw = Math.round(img.naturalWidth * RAW_PAINTING_CROP.uSpan);
    const sh = Math.round(img.naturalHeight * RAW_PAINTING_CROP.vSpan);
    const sx = Math.round(img.naturalWidth * RAW_PAINTING_CROP.uMin);
    // Canvas y=0 is top; WebGL v_gl=1 is top -> sy corresponds to 1 - (vMin + vSpan)
    const sy = Math.round(img.naturalHeight * (1.0 - (RAW_PAINTING_CROP.vMin + RAW_PAINTING_CROP.vSpan)));
    const scale = isMobile ? Math.min(1.0, 512 / Math.max(sw, sh)) : 1.0;
    const dw = Math.max(64, Math.round(sw * scale));
    const dh = Math.max(64, Math.round(sh * scale));
    const cv = document.createElement('canvas');
    cv.width = dw;
    cv.height = dh;
    const ctx = cv.getContext?.('2d');
    if (!ctx || typeof ctx.drawImage !== 'function') return null;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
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
  } catch (_) {
    return null;
  }
}

export function createAncientWaterMirrorController({
  mirrorTerrace1,
  isMobile = false,
  prefersReduced = false,
  state,
  triggerRipple,
  getActiveTerraceIdx,
  getCameraZ,
  textureLoaderFactory = null
}) {
  const uniforms = mirrorTerrace1?.refl?.material?.uniforms || null;
  let mode = isMobile ? 'tap-only' : 'full';
  let loadInFlight = false;
  let loadAttempts = 0;
  let nextRetryAtMs = 0;
  let texLoaded = false;
  let loadedTex = null;
  let disposed = false;

  // First-entry single demo drop state (at most once per journey, never queued/replayed)
  let demoConsumed = false;
  let demoTimer = 0;
  let userActed = false;

  // Hover reveal cadence + click audio cooldown
  let lastHoverRevealTs = -99.0;
  let lastHoverX = 999.0;
  let lastHoverZ = 999.0;
  let lastClickAudioTs = -99.0;

  // Window-scoped pointer/touch tracking (prevents leaked pointerIds on off-canvas release/cancel/blur)
  const activePointers = new Set();
  let multiTouchCancelled = false;
  let primaryDown = null;
  let boundCanvas = null;
  let winBound = false;

  function clearActiveReveals() {
    if (!uniforms) return;
    if (uniforms.uLastRevealTime) uniforms.uLastRevealTime.value = -99.0;
    const arr = uniforms.uRevealWaves?.value;
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) arr[i].set(0, 0, -99, 0);
    }
  }

  function syncShaderReady() {
    if (!uniforms) return;
    const enabled = Boolean(!disposed && texLoaded && mode !== 'off');
    if (uniforms.uAncientReady) uniforms.uAncientReady.value = enabled ? 1.0 : 0.0;
    if (uniforms.uAncientReduced) uniforms.uAncientReduced.value = prefersReduced ? 1.0 : 0.0;
    if (!enabled) clearActiveReveals();
  }

  function releaseLoadedTexture() {
    texLoaded = false;
    syncShaderReady();
    if (uniforms?.uAncientMap) uniforms.uAncientMap.value = null;
    if (loadedTex) {
      try { loadedTex.dispose(); } catch (_) {}
      loadedTex = null;
    }
  }

  function isOnLiveTerrace1() {
    if (!state?.entered || state.interludeActive || state.inEpilogue) return false;
    const camZ = typeof getCameraZ === 'function' ? getCameraZ() : 5.4;
    return typeof getActiveTerraceIdx === 'function' ? getActiveTerraceIdx(camZ) === 1 : camZ > -58.5;
  }

  function ensureLoaded() {
    if (disposed || texLoaded || loadInFlight || mode === 'off' || !uniforms) return;
    if (loadAttempts > LOAD_RETRY_MAX) return;
    const nowMs = Date.now();
    if (nextRetryAtMs > nowMs) return;
    loadInFlight = true;
    loadAttempts += 1;
    try {
      const loader = typeof textureLoaderFactory === 'function'
        ? textureLoaderFactory()
        : new THREE.TextureLoader();
      loader.load(
        ANCIENT_MAP_URL,
        (tex) => {
          loadInFlight = false;
          if (disposed || (mode === 'off' && isMobile)) {
            if (!disposed) loadAttempts = Math.max(0, loadAttempts - 1);
            try { tex?.dispose?.(); } catch (_) {}
            return;
          }
          const cropped = cropPaintingTextureIfPossible(tex, isMobile);
          if (cropped) {
            try { tex?.dispose?.(); } catch (_) {}
            loadedTex = cropped;
            if (uniforms.uAncientCrop) uniforms.uAncientCrop.value.set(0.0, 0.0, 1.0, 1.0);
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
            if (uniforms.uAncientCrop) {
              uniforms.uAncientCrop.value.set(
                RAW_PAINTING_CROP.uMin,
                RAW_PAINTING_CROP.vMin,
                RAW_PAINTING_CROP.uSpan,
                RAW_PAINTING_CROP.vSpan
              );
            }
          }
          texLoaded = true;
          if (uniforms.uAncientMap) uniforms.uAncientMap.value = loadedTex;
          syncShaderReady();
        },
        undefined,
        () => {
          loadInFlight = false;
          texLoaded = false;
          nextRetryAtMs = Date.now() + LOAD_RETRY_COOLDOWN_MS;
          syncShaderReady();
        }
      );
    } catch (_) {
      loadInFlight = false;
      texLoaded = false;
      nextRetryAtMs = Date.now() + LOAD_RETRY_COOLDOWN_MS;
      syncShaderReady();
    }
  }

  function setMode(nextMode) {
    const normalized = nextMode === 'off' ? 'off' : (nextMode === 'tap-only' ? 'tap-only' : 'full');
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

  function pickRevealSlot(arr, tSec, wx, wz, maxMix, source) {
    // 0. Coalesce rapid repeated clicks at the same spot so distant live click reveals stay intact
    if (source === 'click') {
      for (let i = 0; i < arr.length; i++) {
        if (arr[i].w >= maxMix - 0.001 && (tSec - arr[i].z) < 0.38 && Math.hypot(arr[i].x - wx, arr[i].y - wz) < 0.85) {
          return i;
        }
      }
    }
    // 1. Prefer an expired slot so no live reveal is ever prematurely cut off
    for (let i = 0; i < arr.length; i++) {
      if (tSec - arr[i].z >= ANCIENT_REVEAL_EXPIRE_SEC || arr[i].w <= 0.005) return i;
    }
    // 2. Otherwise evict the oldest slot with equal or lower priority (hover NEVER clobbers a live click!)
    let bestIdx = -1;
    let oldestTs = Infinity;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].w <= maxMix + 0.001 && arr[i].z < oldestTs) {
        oldestTs = arr[i].z;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function emitReveal(wx, wz, nowSec, source) {
    if (disposed || mode === 'off' || !texLoaded || !uniforms) return false;
    if (source !== 'click' && source !== 'hover' && source !== 'demo') return false;
    if (source === 'hover' && (mode !== 'full' || prefersReduced)) return false;
    if (source === 'demo' && prefersReduced) return false;
    if (!isPointInTerrace1Water(wx, wz)) return false;

    const maxMix = source === 'click'
      ? ANCIENT_CLICK_MIX
      : (source === 'demo' ? ANCIENT_DEMO_MIX : ANCIENT_HOVER_MIX);
    const arr = uniforms.uRevealWaves?.value;
    if (!Array.isArray(arr) || !arr.length) return false;

    const tSec = Number.isFinite(nowSec) ? nowSec : (state?.simTime || 0);
    const slot = pickRevealSlot(arr, tSec, wx, wz, maxMix, source);
    if (slot < 0) return false;
    arr[slot].set(wx, wz, tSec, maxMix);
    if (uniforms.uLastRevealTime) uniforms.uLastRevealTime.value = Math.max(uniforms.uLastRevealTime.value, tSec);
    if (uniforms.uAncientReduced) uniforms.uAncientReduced.value = prefersReduced ? 1.0 : 0.0;
    return true;
  }

  function cancelDemo(markConsumed = true) {
    if (demoTimer) {
      clearTimeout(demoTimer);
      demoTimer = 0;
    }
    if (markConsumed) demoConsumed = true;
  }

  function markUserInteracted() {
    userActed = true;
    cancelDemo(true);
  }

  function resetPointerState() {
    activePointers.clear();
    multiTouchCancelled = false;
    primaryDown = null;
  }

  function scheduleFirstEntryDemo() {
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
    if (demoTimer) {
      clearTimeout(demoTimer);
      demoTimer = 0;
    }
    demoTimer = setTimeout(() => {
      demoTimer = 0;
      demoConsumed = true;
      if (disposed || userActed || prefersReduced || mode === 'off') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!state?.entered || state.interludeActive || state.portalZooming || state.inspecting || state.inEpilogue || state.glPaused) return;
      const camZ = typeof getCameraZ === 'function' ? getCameraZ() : 5.4;
      if (typeof getActiveTerraceIdx === 'function' && getActiveTerraceIdx(camZ) !== 1) return;
      if (camZ < -18.0) return;

      const dropX = -0.35;
      const dropZ = -6.2;
      const nowSec = state.simTime || 0;
      triggerRipple(mirrorTerrace1, dropX, dropZ, 0.62, nowSec);
      if (texLoaded) emitReveal(dropX, dropZ, nowSec, 'demo');
    }, 440);
  }

  function onTerrace1Prepare() {
    ensureLoaded();
  }

  function onLeaveTerrace1() {
    cancelDemo(true);
  }

  function onVisibilityChange() {
    if (typeof document !== 'undefined' && document.hidden) {
      resetPointerState();
      // Only consume first-entry demo if it is already armed or Terrace 1 is live (never kill during Hero/Prologue!)
      if (demoTimer || (state?.entered && !state.interludeActive)) {
        cancelDemo(true);
      }
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function handlePointerDown(e, domElement) {
    if (!e) return;
    const pType = e.pointerType || 'mouse';
    if (pType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
    const pid = e.pointerId ?? 0;
    // Self-heal orphaned touch IDs if OS intercepted a prior edge gesture (pinch secondary fingers have isPrimary === false)
    if (pType === 'touch' && e.isPrimary === true && activePointers.size > 0 && !activePointers.has(pid)) {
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
    const targetEl = domElement || boundCanvas;
    primaryDown = {
      id: pid,
      x: e.clientX,
      y: e.clientY,
      maxDist: 0,
      type: pType,
      onCanvas: !targetEl || e.target === targetEl
    };
  }

  function handlePointerMove(e) {
    if (!e) return;
    const pid = e.pointerId ?? 0;
    // Prune abandoned off-viewport mouse press if pointer returns with no buttons pressed
    if (e.pointerType === 'mouse' && typeof e.buttons === 'number' && e.buttons === 0 && activePointers.has(pid)) {
      activePointers.delete(pid);
      if (primaryDown && primaryDown.id === pid) primaryDown = null;
      if (activePointers.size === 0) multiTouchCancelled = false;
      return;
    }
    if (!primaryDown || pid !== primaryDown.id) return;
    const d = Math.hypot((e.clientX ?? 0) - primaryDown.x, (e.clientY ?? 0) - primaryDown.y);
    if (d > primaryDown.maxDist) primaryDown.maxDist = d;
  }

  function handlePointerCancel(e) {
    const pid = e?.pointerId ?? 0;
    activePointers.delete(pid);
    multiTouchCancelled = true;
    if (primaryDown && primaryDown.id === pid) primaryDown = null;
    if (activePointers.size === 0) multiTouchCancelled = false;
  }

  function consumeValidTap(e, domElement) {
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
    const targetEl = domElement || boundCanvas;
    if (!down.onCanvas || (targetEl && e?.target !== targetEl)) {
      return { valid: false, pointerType: down.type };
    }
    const endDist = Math.hypot((e?.clientX ?? 0) - down.x, (e?.clientY ?? 0) - down.y);
    const maxExcursion = Math.max(down.maxDist || 0, endDist);
    return { valid: maxExcursion <= 6, pointerType: down.type };
  }

  function onWinDown(e) { handlePointerDown(e, boundCanvas); }
  function onWinMove(e) { handlePointerMove(e); }
  function onWinUp(e) {
    if (boundCanvas && e?.target === boundCanvas) return;
    consumeValidTap(e, boundCanvas);
  }
  function onWinCancel(e) { handlePointerCancel(e); }

  function bindPointerGuards(domElement) {
    boundCanvas = domElement || null;
    if (winBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    winBound = true;
    window.addEventListener('pointerdown', onWinDown, true);
    window.addEventListener('pointermove', onWinMove, { capture: true, passive: true });
    window.addEventListener('pointerup', onWinUp, true);
    window.addEventListener('pointercancel', onWinCancel, true);
    window.addEventListener('blur', resetPointerState);
    window.addEventListener('contextmenu', resetPointerState);
  }

  function canHoverReveal({ tIdx, pt, dist, firstHit, modalOpen, onCanvas, pointerType }) {
    if (disposed || mode !== 'full' || prefersReduced) return false;
    if (tIdx !== 1 || !onCanvas || pointerType === 'touch') return false;
    if (firstHit || state?.inspecting || modalOpen) return false;
    if (!pt || !(dist < 48)) return false;
    return isPointInTerrace1Water(pt.x, pt.z);
  }

  function triggerHoverReveal(wx, wz, nowSec) {
    ensureLoaded();
    markUserInteracted();
    const tSec = Number.isFinite(nowSec) ? nowSec : (state?.simTime || 0);
    const dt = tSec - lastHoverRevealTs;
    const moved = Math.hypot(wx - lastHoverX, wz - lastHoverZ);
    // Keep 6-slot window spanning >= 2.64s > 2.61s so hover patches fade completely without popping!
    if (dt < HOVER_REVEAL_MIN_INTERVAL_SEC && !(dt >= HOVER_REVEAL_FAST_FLOOR_SEC && moved >= HOVER_REVEAL_MIN_MOVE_DIST)) {
      return false;
    }
    const ok = emitReveal(wx, wz, tSec, 'hover');
    if (ok) {
      lastHoverRevealTs = tSec;
      lastHoverX = wx;
      lastHoverZ = wz;
    }
    return ok;
  }

  function triggerClickReveal(wx, wz, nowSec) {
    ensureLoaded();
    markUserInteracted();
    return emitReveal(wx, wz, nowSec, 'click');
  }

  function shouldPlayClickAudio(nowSec) {
    const tSec = Number.isFinite(nowSec) ? nowSec : (state?.simTime || 0);
    if (tSec - lastClickAudioTs < CLICK_AUDIO_COOLDOWN_SEC) return false;
    lastClickAudioTs = tSec;
    return true;
  }

  function dispose() {
    disposed = true;
    cancelDemo(true);
    resetPointerState();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (winBound && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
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
    dispose
  };
}
