/**
 * Adaptive 3-Tier Runtime Quality Controller (`high` | `balanced` | `saver`)
 *
 * Aesthetic Iron Law:
 * - High-end desktops start and stay at `high` (full DPR <= 2, 8-tap Vogel silk-water
 *   reflection, 4x MSAA Half-Float EffectComposer, every-frame shadows).
 * - Only sustained frame-time pressure steps down gracefully; sustained fast frames
 *   recover back up with hysteresis so transient spikes never degrade visual craft.
 */

import { resolveAncientMirrorModeForTier } from './ancient-water-mirror.js?v=1';

const TIER_ORDER = ['saver', 'balanced', 'high'];

export function createAdaptiveQualityController({
  isMobile = false,
  maxDpr = 1.5,
  renderer = null,
  postFx = null,
  mirrorWater = null
} = {}) {
  const initialTier = isMobile ? 'balanced' : 'high';
  let tierIdx = TIER_ORDER.indexOf(initialTier);
  let curDpr = maxDpr;
  let emaMs = 16.6;
  let slowFrames = 0;
  let fastFrames = 0;
  let shadowFrameCounter = 0;
  let shadowInterval = 1;
  let vogelTaps = isMobile ? 5 : 8;
  let activeRenderer = renderer;
  let activePostFx = postFx;
  let activeMirrorWater = mirrorWater;

  function computeTierConfig(tierName) {
    if (tierName === 'high') {
      return {
        dpr: maxDpr,
        vogelTaps: 8,
        shadowInterval: 1,
        reflSize: isMobile ? 512 : 1024
      };
    }
    if (tierName === 'balanced') {
      return {
        dpr: isMobile ? maxDpr : Math.max(1.25, Math.min(maxDpr, maxDpr - 0.35)),
        vogelTaps: 5,
        shadowInterval: 1,
        reflSize: isMobile ? 512 : 768
      };
    }
    return {
      dpr: isMobile ? Math.min(maxDpr, 1.05) : Math.max(1.0, Math.min(1.15, maxDpr)),
      vogelTaps: 4,
      shadowInterval: 2,
      reflSize: isMobile ? 384 : 512
    };
  }

  function applyCurrentTier() {
    const tierName = TIER_ORDER[tierIdx];
    const cfg = computeTierConfig(tierName);
    curDpr = Number(cfg.dpr.toFixed(2));
    vogelTaps = cfg.vogelTaps;
    shadowInterval = cfg.shadowInterval;

    if (activeRenderer) {
      activeRenderer.setPixelRatio(curDpr);
      if (activeRenderer.shadowMap) {
        activeRenderer.shadowMap.autoUpdate = shadowInterval <= 1;
        if (shadowInterval > 1) activeRenderer.shadowMap.needsUpdate = true;
      }
    }
    if (activePostFx && typeof activePostFx.setPixelRatio === 'function') {
      activePostFx.setPixelRatio(curDpr);
    }
    if (activeMirrorWater && typeof activeMirrorWater.setVogelTaps === 'function') {
      activeMirrorWater.setVogelTaps(vogelTaps);
    }
    if (activeMirrorWater && typeof activeMirrorWater.setReflectionResolution === 'function') {
      activeMirrorWater.setReflectionResolution(cfg.reflSize);
    }
    if (activeMirrorWater && typeof activeMirrorWater.setAncientMirrorMode === 'function') {
      activeMirrorWater.setAncientMirrorMode(resolveAncientMirrorModeForTier(tierName, isMobile));
    }
  }

  function attachTargets({ renderer: r, postFx: pf, mirrorWater: mw } = {}) {
    if (r) activeRenderer = r;
    if (pf) activePostFx = pf;
    if (mw) activeMirrorWater = mw;
    applyCurrentTier();
  }

  function stepShadowSchedule() {
    if (!activeRenderer?.shadowMap || shadowInterval <= 1) return;
    shadowFrameCounter = (shadowFrameCounter + 1) % shadowInterval;
    if (shadowFrameCounter === 0) {
      activeRenderer.shadowMap.needsUpdate = true;
    }
  }

  function sampleFrame(rawDtSec) {
    stepShadowSchedule();
    // Ignore tab-resume or one-off compile/GC stalls (>120ms) so transient hiccups don't downgrade
    if (!Number.isFinite(rawDtSec) || rawDtSec <= 0.001 || rawDtSec > 0.12) return curDpr;
    const ms = rawDtSec * 1000;
    emaMs = emaMs * 0.94 + ms * 0.06;

    const downThreshold = isMobile ? 33.5 : (tierIdx === 2 ? 28.5 : 34.5);
    const upThreshold = isMobile ? 21.0 : 18.0;
    const downFramesNeeded = isMobile ? 60 : 90;
    const upFramesNeeded = 180;
    const maxTierIdx = TIER_ORDER.indexOf(initialTier);

    if (emaMs > downThreshold && tierIdx > 0) {
      slowFrames += 1;
      fastFrames = 0;
      if (slowFrames >= downFramesNeeded) {
        tierIdx -= 1;
        slowFrames = 0;
        applyCurrentTier();
      }
    } else if (emaMs < upThreshold && tierIdx < maxTierIdx) {
      fastFrames += 1;
      slowFrames = 0;
      if (fastFrames >= upFramesNeeded) {
        tierIdx += 1;
        fastFrames = 0;
        applyCurrentTier();
      }
    } else {
      slowFrames = Math.max(0, slowFrames - 1);
      fastFrames = Math.max(0, fastFrames - 1);
    }
    return curDpr;
  }

  function getDiagnostics() {
    return {
      tier: TIER_ORDER[tierIdx],
      initialTier,
      isMobile,
      curDpr,
      maxDpr,
      vogelTaps,
      shadowInterval,
      ancientMirrorMode: resolveAncientMirrorModeForTier(TIER_ORDER[tierIdx], isMobile),
      emaMs: Number(emaMs.toFixed(2))
    };
  }

  if (typeof window !== 'undefined') {
    window.__WUDANG_PERF__ = { getDiagnostics };
  }

  return {
    attachTargets,
    sampleFrame,
    getCurDpr: () => curDpr,
    getTier: () => TIER_ORDER[tierIdx],
    getDiagnostics
  };
}
