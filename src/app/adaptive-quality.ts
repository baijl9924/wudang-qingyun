import {
  resolveAncientMirrorModeForTier,
  type AncientMirrorMode,
  type WaterQualityTier,
} from '../packages/water';

/**
 * Adaptive 3-Tier Runtime Quality Controller (`high` | `balanced` | `saver`).
 *
 * Aesthetic Iron Law:
 * - High-end desktops start and stay at `high` (full DPR <= 2, 8-tap Vogel silk-water
 *   reflection, 4x MSAA Half-Float EffectComposer, every-frame shadows).
 * - Only sustained frame-time pressure steps down gracefully; sustained fast frames
 *   recover back up with hysteresis so transient spikes never degrade visual craft.
 */

const TIER_ORDER: readonly WaterQualityTier[] = ['saver', 'balanced', 'high'];

export interface AdaptiveQualityRendererPort {
  setPixelRatio(value: number): void;
  shadowMap?: {
    autoUpdate: boolean;
    needsUpdate: boolean;
  };
}

export interface AdaptiveQualityPostFxPort {
  setPixelRatio(dpr: number): void;
}

export interface AdaptiveQualityMirrorWaterPort {
  setVogelTaps?(taps: number): void;
  setReflectionResolution?(size: number): void;
  setAncientMirrorMode?(mode: AncientMirrorMode | string): void;
}

export interface AdaptiveQualityTargets {
  readonly renderer?: AdaptiveQualityRendererPort | null;
  readonly postFx?: AdaptiveQualityPostFxPort | null;
  readonly mirrorWater?: AdaptiveQualityMirrorWaterPort | null;
  readonly isSoftwareWebGL?: boolean;
}

export interface AdaptiveQualityOptions extends AdaptiveQualityTargets {
  readonly isMobile?: boolean;
  readonly maxDpr?: number;
}

export interface AdaptiveQualityDiagnostics {
  readonly tier: WaterQualityTier;
  readonly initialTier: WaterQualityTier;
  readonly isMobile: boolean;
  readonly curDpr: number;
  readonly maxDpr: number;
  readonly vogelTaps: number;
  readonly shadowInterval: number;
  readonly ancientMirrorMode: AncientMirrorMode;
  readonly emaMs: number;
}

export interface AdaptiveQualityController {
  attachTargets(targets?: AdaptiveQualityTargets): void;
  sampleFrame(rawDtSec: number): number;
  getCurDpr(): number;
  getTier(): WaterQualityTier;
  getDiagnostics(): AdaptiveQualityDiagnostics;
}

interface TierConfig {
  readonly dpr: number;
  readonly vogelTaps: number;
  readonly shadowInterval: number;
  readonly reflSize: number;
}

declare global {
  interface Window {
    __WUDANG_PERF__?: {
      getDiagnostics: () => AdaptiveQualityDiagnostics;
    };
  }
}

export function createAdaptiveQualityController({
  isMobile = false,
  isSoftwareWebGL = false,
  maxDpr = 1.5,
  renderer = null,
  postFx = null,
  mirrorWater = null,
}: AdaptiveQualityOptions = {}): AdaptiveQualityController {
  let softwareMode = Boolean(isSoftwareWebGL);
  let initialTier: WaterQualityTier = softwareMode ? 'saver' : isMobile ? 'balanced' : 'high';
  let tierIdx = TIER_ORDER.indexOf(initialTier);
  let curDpr = softwareMode ? Math.min(maxDpr, 0.75) : maxDpr;
  let emaMs = 16.6;
  let slowFrames = 0;
  let fastFrames = 0;
  let shadowFrameCounter = 0;
  let shadowInterval = softwareMode ? 4 : 1;
  let vogelTaps = softwareMode ? 4 : isMobile ? 5 : 8;
  let activeRenderer: AdaptiveQualityRendererPort | null = renderer;
  let activePostFx: AdaptiveQualityPostFxPort | null = postFx;
  let activeMirrorWater: AdaptiveQualityMirrorWaterPort | null = mirrorWater;

  function currentTierName(): WaterQualityTier {
    return TIER_ORDER[tierIdx] ?? initialTier;
  }

  function computeTierConfig(tierName: WaterQualityTier): TierConfig {
    if (softwareMode) {
      return {
        dpr: Math.min(maxDpr, 0.75),
        vogelTaps: 4,
        shadowInterval: 4,
        reflSize: 256,
      };
    }
    if (tierName === 'high') {
      return {
        dpr: maxDpr,
        vogelTaps: 8,
        shadowInterval: 1,
        reflSize: isMobile ? 512 : 1024,
      };
    }
    if (tierName === 'balanced') {
      return {
        dpr: isMobile ? maxDpr : Math.min(maxDpr, Math.max(1.25, maxDpr - 0.35)),
        vogelTaps: 5,
        shadowInterval: 1,
        reflSize: isMobile ? 512 : 768,
      };
    }
    return {
      dpr: isMobile
        ? Math.min(maxDpr, 1.05)
        : Math.min(maxDpr, Math.max(1.0, Math.min(1.15, maxDpr))),
      vogelTaps: 4,
      shadowInterval: 2,
      reflSize: isMobile ? 384 : 512,
    };
  }

  function applyCurrentTier(): void {
    const tierName = currentTierName();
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

  function attachTargets({
    renderer: r,
    postFx: pf,
    mirrorWater: mw,
    isSoftwareWebGL: sw,
  }: AdaptiveQualityTargets = {}): void {
    if (r) activeRenderer = r;
    if (pf) activePostFx = pf;
    if (mw) activeMirrorWater = mw;
    if (typeof sw === 'boolean' && sw !== softwareMode) {
      softwareMode = sw;
      initialTier = softwareMode ? 'saver' : isMobile ? 'balanced' : 'high';
      tierIdx = TIER_ORDER.indexOf(initialTier);
    }
    applyCurrentTier();
  }

  function stepShadowSchedule(): void {
    if (!activeRenderer?.shadowMap || shadowInterval <= 1) return;
    shadowFrameCounter = (shadowFrameCounter + 1) % shadowInterval;
    if (shadowFrameCounter === 0) {
      activeRenderer.shadowMap.needsUpdate = true;
    }
  }

  function sampleFrame(rawDtSec: number): number {
    stepShadowSchedule();
    if (!Number.isFinite(rawDtSec) || rawDtSec <= 0.001) return curDpr;
    // Clamp tab-resume/compile stalls to 120ms instead of discarding them: a single
    // hiccup barely moves the EMA, but sustained >120ms frames (the weakest devices,
    // below ~8.3fps) must still accumulate pressure and step quality down.
    const ms = Math.min(rawDtSec * 1000, 120);
    emaMs = emaMs * 0.94 + ms * 0.06;

    const downThreshold = isMobile ? 33.5 : tierIdx === 2 ? 28.5 : 34.5;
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

  function getDiagnostics(): AdaptiveQualityDiagnostics {
    const tierName = currentTierName();
    return {
      tier: tierName,
      initialTier,
      isMobile,
      curDpr,
      maxDpr,
      vogelTaps,
      shadowInterval,
      ancientMirrorMode: resolveAncientMirrorModeForTier(tierName, isMobile),
      emaMs: Number(emaMs.toFixed(2)),
    };
  }

  if (typeof window !== 'undefined') {
    window.__WUDANG_PERF__ = { getDiagnostics };
  }

  return {
    attachTargets,
    sampleFrame,
    getCurDpr: () => curDpr,
    getTier: currentTierName,
    getDiagnostics,
  };
}
