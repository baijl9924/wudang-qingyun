import { SEAL, VIEW } from '../packages/topography';

/**
 * Pure scroll-damping, summit-recall boundary, and Act 4 -> Act 5 Epilogue transition logic
 * extracted from `src/app/journey-controller.ts` for deterministic unit testing.
 */

export const SUMMIT_FINALE_TRIGGER_P = 0.968;
export const SUMMIT_FINALE_TRIGGER_MAX_P = 0.992;
export const EPILOGUE_FADE_VIEWPORT_RATIO = 0.85;
export const EPILOGUE_ENTER_RAW_FRAC = 0.35;
export const EPILOGUE_PAUSE_FRAC = 0.96;
export const POSTCARD_EPILOGUE_SEAM_RATIO = 0.36;
export const INSPECT_WHEEL_EXIT_COOLDOWN_MS = 450;
export const INSPECT_WHEEL_EXIT_MIN_DELTA = 12;
export const DWELL_TOP_ARTWORK_MIN_SEC = 0.6;
export const EPILOGUE_LOAD_MAX_PASSIVE_RETRIES = 2;
export const EPILOGUE_LOAD_RETRY_COOLDOWN_MS = 4_000;

export interface EpilogueLoadGateInput {
  readonly disposed: boolean;
  readonly mounted: boolean;
  readonly inFlight: boolean;
  readonly failedAttempts: number;
  readonly retryAfterMs: number;
  readonly nowMs: number;
  readonly force: boolean;
}

/**
 * Decides whether a lazy `import('../packages/epilogue')` attempt should start.
 * Prevents 60-180fps duplicate `.then/.catch` chaining while in flight, caps passive
 * retries after transient failures to avoid infinite polling loops, and lets explicit
 * user clicks (`force: true`) retry immediately once no load is in flight.
 */
export function shouldStartEpilogueLoad({
  disposed,
  mounted,
  inFlight,
  failedAttempts,
  retryAfterMs,
  nowMs,
  force,
}: EpilogueLoadGateInput): boolean {
  if (disposed || mounted || inFlight) return false;
  if (force) return true;
  if (failedAttempts > EPILOGUE_LOAD_MAX_PASSIVE_RETRIES) return false;
  if (failedAttempts > 0 && nowMs < retryAfterMs) return false;
  return true;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function getSealScrollY(maxScroll: number): number {
  return Math.round(maxScroll * SEAL);
}

export interface PostcardEpilogueSeamInput {
  readonly maxScroll: number;
  readonly viewportHeight: number;
  readonly epilogueOffsetTop?: number | null;
}

/**
 * Computes the split Golden-Hall + Epilogue preview scroll position landed on right after
 * dismissing the summit Shichen postcard modal: deep enough that `inEpilogue` activates
 * cleanly (hiding duplicate 3D HUD & showing the scrollbar) while keeping the 3D Golden Hall
 * brightly framed in the upper half and the Epilogue header + kicker immediately visible below.
 */
export function computePostcardEpilogueSeamY({
  maxScroll,
  viewportHeight,
  epilogueOffsetTop = null,
}: PostcardEpilogueSeamInput): number {
  const safeWinH = Math.max(1, viewportHeight);
  const minEnteredOver =
    Math.ceil(safeWinH * EPILOGUE_FADE_VIEWPORT_RATIO * EPILOGUE_ENTER_RAW_FRAC) + 4;
  const desiredOver = Math.max(minEnteredOver, Math.round(safeWinH * POSTCARD_EPILOGUE_SEAM_RATIO));
  const rawY = maxScroll + desiredOver;
  if (
    typeof epilogueOffsetTop === 'number' &&
    Number.isFinite(epilogueOffsetTop) &&
    epilogueOffsetTop > maxScroll
  ) {
    const maxPreviewY = Math.max(
      maxScroll + minEnteredOver,
      epilogueOffsetTop - Math.round(safeWinH * 0.45),
    );
    return Math.min(rawY, maxPreviewY);
  }
  return rawY;
}

export interface PostcardAdvanceCheckInput {
  readonly disposed: boolean;
  readonly entered: boolean;
  readonly interludeActive: boolean;
  readonly inEpilogue: boolean;
  readonly fromSealBloom: boolean;
  readonly currentP: number;
}

export function shouldAdvanceToEpilogueSeamAfterPostcard({
  disposed,
  entered,
  interludeActive,
  inEpilogue,
  fromSealBloom,
  currentP,
}: PostcardAdvanceCheckInput): boolean {
  if (disposed || !entered || interludeActive || inEpilogue) return false;
  return fromSealBloom || currentP >= SUMMIT_FINALE_TRIGGER_P;
}

export interface SummitTriggerPolicyInput {
  readonly scrollY: number;
  readonly maxScroll: number;
  readonly entered: boolean;
  readonly currentP: number;
  readonly inspecting: boolean;
  readonly interludeActive: boolean;
  readonly inEpilogue: boolean;
}

export interface SummitTriggerPolicyResult {
  readonly shouldPreloadEpilogue: boolean;
  readonly triggerVisible: boolean;
  readonly sealY: number;
  readonly curtainMargin: number;
}

export function computeSummitTriggerPolicy({
  scrollY,
  maxScroll,
  entered,
  currentP,
  inspecting,
  interludeActive,
  inEpilogue,
}: SummitTriggerPolicyInput): SummitTriggerPolicyResult {
  const over = scrollY - maxScroll;
  const sealY = getSealScrollY(maxScroll);
  const curtainMargin = Math.max(24, Math.round((maxScroll - sealY) * 0.35));
  const shouldPreloadEpilogue =
    over <= 0 && entered && currentP >= VIEW && !interludeActive && !inEpilogue;
  const triggerVisible =
    over <= 0 &&
    scrollY <= sealY + curtainMargin &&
    entered &&
    currentP >= SUMMIT_FINALE_TRIGGER_P &&
    currentP < SUMMIT_FINALE_TRIGGER_MAX_P &&
    !inspecting &&
    !interludeActive &&
    !inEpilogue;

  return {
    shouldPreloadEpilogue,
    triggerVisible,
    sealY,
    curtainMargin,
  };
}

export interface EpilogueScrollPhaseInput {
  readonly scrollY: number;
  readonly maxScroll: number;
  readonly viewportHeight: number;
  readonly currentP: number;
  readonly targetP: number;
  readonly inEpilogue: boolean;
  readonly hasEpilogueTransition: boolean;
  readonly hasActiveScrollTween: boolean;
  readonly locked: boolean;
  readonly lastSyncedScrollY: number;
  readonly hasEpilogueVisualResidue: boolean;
}

export type EpilogueScrollPhaseDecision =
  | {
      readonly kind: 'clamp-summit-momentum';
      readonly skipSync: boolean;
      readonly clampTargetToView: boolean;
    }
  | {
      readonly kind: 'epilogue-fade';
      readonly over: number;
      readonly rawFrac: number;
      readonly frac: number;
      readonly hudAlpha: number;
      readonly enteredFull: boolean;
      readonly epiloguePaused: boolean;
      readonly fading: boolean;
    }
  | {
      readonly kind: 'return-to-3d';
      readonly snapToSeal: boolean;
    }
  | {
      readonly kind: 'preload-epilogue';
    }
  | {
      readonly kind: 'noop';
    };

export function evaluateEpilogueScrollPhase({
  scrollY,
  maxScroll,
  viewportHeight,
  currentP,
  targetP,
  inEpilogue,
  hasEpilogueTransition,
  hasActiveScrollTween,
  locked,
  lastSyncedScrollY,
  hasEpilogueVisualResidue,
}: EpilogueScrollPhaseInput): EpilogueScrollPhaseDecision {
  const sealY = getSealScrollY(maxScroll);
  const over = scrollY - maxScroll;

  // Catch native momentum only before SEAL so #32 summit recall stays paced;
  // once at SEAL (>= 0.99), native scrolling glides continuously into the Epilogue.
  if (!inEpilogue && !hasEpilogueTransition && currentP < SEAL && scrollY > maxScroll * VIEW + 1) {
    const skipSync = Math.abs(scrollY - lastSyncedScrollY) < 1 && over <= 0;
    const clampTargetToView = !skipSync && !hasActiveScrollTween && currentP < VIEW && !locked;
    return {
      kind: 'clamp-summit-momentum',
      skipSync,
      clampTargetToView,
    };
  }

  if (over > 0 || hasEpilogueTransition) {
    const rawFrac = clamp01(
      Math.max(0, over) / Math.max(1, viewportHeight * EPILOGUE_FADE_VIEWPORT_RATIO),
    );
    const frac = rawFrac * rawFrac * (3 - 2 * rawFrac);
    const hudAlpha = clamp01(1.0 - rawFrac / EPILOGUE_ENTER_RAW_FRAC);
    const enteredFull = rawFrac >= EPILOGUE_ENTER_RAW_FRAC || hasEpilogueTransition;
    return {
      kind: 'epilogue-fade',
      over,
      rawFrac,
      frac,
      hudAlpha,
      enteredFull,
      epiloguePaused: enteredFull && frac >= EPILOGUE_PAUSE_FRAC,
      fading: !enteredFull && over > 0,
    };
  }

  if (inEpilogue || hasEpilogueVisualResidue) {
    return {
      kind: 'return-to-3d',
      snapToSeal: inEpilogue && targetP > VIEW,
    };
  }

  if (currentP >= SEAL && scrollY > sealY) {
    return { kind: 'preload-epilogue' };
  }

  return { kind: 'noop' };
}

export interface WheelScrollDecisionInput {
  readonly scrollY: number;
  readonly maxScroll: number;
  readonly currentP: number;
  readonly inspecting: boolean;
  readonly deltaY: number;
  readonly deltaMode: number;
  readonly nowMs: number;
  readonly wheelExitGuardMs: number;
  readonly hasScrollableInspectPanel: boolean;
}

export type WheelScrollDecision =
  | { readonly kind: 'native' }
  | { readonly kind: 'native-into-epilogue' }
  | { readonly kind: 'inspect-close' }
  | { readonly kind: 'inspect-block' }
  | { readonly kind: 'walk-wheel'; readonly normalizedDeltaY: number };

export function normalizeWheelDeltaY(deltaY: number, deltaMode: number): number {
  if (deltaMode === 1) return deltaY * 26;
  if (deltaMode === 2) return deltaY * 240;
  return deltaY;
}

export function decideWheelScrollAction({
  scrollY,
  maxScroll,
  currentP,
  inspecting,
  deltaY,
  deltaMode,
  nowMs,
  wheelExitGuardMs,
  hasScrollableInspectPanel,
}: WheelScrollDecisionInput): WheelScrollDecision {
  const sealY = getSealScrollY(maxScroll);
  if (scrollY > maxScroll + 4) {
    return { kind: 'native' };
  }

  if (!inspecting) {
    // Inside the feathered mist-curtain band (sealY .. maxS): pure native scroll in both directions
    if (scrollY > sealY + 2) {
      return { kind: 'native' };
    }
    // At Act 4 SEAL scrolling downward: let native scroll transition gradually into Epilogue
    if (currentP >= SEAL && deltaY > 0) {
      return { kind: 'native-into-epilogue' };
    }
    return {
      kind: 'walk-wheel',
      normalizedDeltaY: normalizeWheelDeltaY(deltaY, deltaMode),
    };
  }

  if (hasScrollableInspectPanel) {
    return { kind: 'native' };
  }

  if (
    nowMs - wheelExitGuardMs > INSPECT_WHEEL_EXIT_COOLDOWN_MS &&
    Math.abs(normalizeWheelDeltaY(deltaY, deltaMode)) > INSPECT_WHEEL_EXIT_MIN_DELTA
  ) {
    return { kind: 'inspect-close' };
  }
  return { kind: 'inspect-block' };
}

export interface TouchStartCheckInput {
  readonly scrollY: number;
  readonly maxScroll: number;
  readonly currentP: number;
  readonly targetP: number;
}

export function shouldCaptureSummitTouch({
  scrollY,
  maxScroll,
  currentP,
  targetP,
}: TouchStartCheckInput): boolean {
  const sealY = getSealScrollY(maxScroll);
  if (scrollY > sealY + 2) return false;
  return currentP >= 0.81 || targetP >= VIEW;
}

export interface TouchMoveDecisionInput {
  readonly dy: number;
  readonly fresh: boolean;
  readonly currentP: number;
  readonly viewportHeight: number;
}

export type TouchMoveDecision =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'native-into-epilogue' }
  | { readonly kind: 'walk-drive'; readonly deltaP: number; readonly fresh: boolean };

export function decideTouchMoveAction({
  dy,
  fresh,
  currentP,
  viewportHeight,
}: TouchMoveDecisionInput): TouchMoveDecision {
  if (Math.abs(dy) < (fresh ? 5 : 1)) {
    return { kind: 'ignore' };
  }
  if (currentP >= SEAL && dy > 0) {
    return { kind: 'native-into-epilogue' };
  }
  const d = dy / Math.max(1, viewportHeight);
  const local = currentP >= VIEW && !(currentP === VIEW && d < 0);
  const touchGain = local ? 0.036 * 0.9 : currentP >= 0.808 ? 0.092 * 0.9 : 0.092;
  return {
    kind: 'walk-drive',
    deltaP: d * touchGain,
    fresh,
  };
}

export interface ScrollTriggerUpdateInput {
  readonly progress: number;
  readonly scrollY: number;
  readonly maxScroll: number;
  readonly currentP: number;
  readonly inEpilogue: boolean;
  readonly holding: boolean;
}

export type ScrollTriggerUpdateDecision =
  | { readonly kind: 'sync-target' }
  | { readonly kind: 'sync-epilogue' }
  | { readonly kind: 'follow-back-into-act4'; readonly nextTargetP: number }
  | { readonly kind: 'update-route-target'; readonly nextTargetP: number | null };

export function decideScrollTriggerUpdate({
  progress,
  scrollY,
  maxScroll,
  currentP,
  inEpilogue,
  holding,
}: ScrollTriggerUpdateInput): ScrollTriggerUpdateDecision {
  if (holding) {
    return { kind: 'sync-target' };
  }
  if (!inEpilogue && progress > VIEW && currentP >= VIEW) {
    if (currentP >= SEAL) {
      const sealY = getSealScrollY(maxScroll);
      if (scrollY >= sealY - 2) {
        return { kind: 'sync-epilogue' };
      }
      // Native scroll momentum crossed upward past SEAL: follow smoothly back into Act 4
      return {
        kind: 'follow-back-into-act4',
        nextTargetP: Math.max(VIEW, progress),
      };
    }
    return { kind: 'sync-target' };
  }
  return {
    kind: 'update-route-target',
    nextTargetP: inEpilogue ? null : Math.min(VIEW, progress),
  };
}

export function selectTopArtworkFromDwell(dwellByWindow: Readonly<Record<string, number>>): {
  readonly topArtworkId: string | null;
  readonly topSec: number;
} {
  let topArtworkId: string | null = null;
  let topSec = 0;
  for (const [wid, sec] of Object.entries(dwellByWindow)) {
    if (sec > topSec) {
      topSec = sec;
      topArtworkId = wid;
    }
  }
  return {
    topArtworkId: topSec > DWELL_TOP_ARTWORK_MIN_SEC ? topArtworkId : null,
    topSec,
  };
}
