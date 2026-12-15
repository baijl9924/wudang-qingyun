import { describe, expect, it } from 'vitest';
import { SEAL, VIEW } from '../packages/topography';
import {
  DWELL_TOP_ARTWORK_MIN_SEC,
  EPILOGUE_ENTER_RAW_FRAC,
  EPILOGUE_FADE_VIEWPORT_RATIO,
  EPILOGUE_LOAD_MAX_PASSIVE_RETRIES,
  EPILOGUE_LOAD_RETRY_COOLDOWN_MS,
  EPILOGUE_PAUSE_FRAC,
  INSPECT_WHEEL_EXIT_COOLDOWN_MS,
  INSPECT_WHEEL_EXIT_MIN_DELTA,
  POSTCARD_EPILOGUE_SEAM_RATIO,
  SUMMIT_FINALE_TRIGGER_MAX_P,
  SUMMIT_FINALE_TRIGGER_P,
  computePostcardEpilogueSeamY,
  computeSummitTriggerPolicy,
  decideScrollTriggerUpdate,
  decideTouchMoveAction,
  decideWheelScrollAction,
  evaluateEpilogueScrollPhase,
  getSealScrollY,
  normalizeWheelDeltaY,
  selectTopArtworkFromDwell,
  shouldAdvanceToEpilogueSeamAfterPostcard,
  shouldCaptureSummitTouch,
  shouldStartEpilogueLoad,
} from './journey-scroll-logic';

describe('src/app/journey-scroll-logic — summit & epilogue transitions', () => {
  describe('computeSummitTriggerPolicy', () => {
    it('preloads epilogue past VIEW while keeping Taiji seal hidden until finale verse (>= 0.968)', () => {
      const maxScroll = 10_000;
      const atArrival = computeSummitTriggerPolicy({
        scrollY: Math.round(maxScroll * VIEW),
        maxScroll,
        entered: true,
        currentP: VIEW,
        inspecting: false,
        interludeActive: false,
        inEpilogue: false,
      });
      expect(atArrival.shouldPreloadEpilogue).toBe(true);
      expect(atArrival.triggerVisible).toBe(false);

      const justBeforeFinale = computeSummitTriggerPolicy({
        scrollY: Math.round(maxScroll * (SUMMIT_FINALE_TRIGGER_P - 0.001)),
        maxScroll,
        entered: true,
        currentP: SUMMIT_FINALE_TRIGGER_P - 0.001,
        inspecting: false,
        interludeActive: false,
        inEpilogue: false,
      });
      expect(justBeforeFinale.triggerVisible).toBe(false);

      const atFinale = computeSummitTriggerPolicy({
        scrollY: Math.round(maxScroll * SUMMIT_FINALE_TRIGGER_P),
        maxScroll,
        entered: true,
        currentP: SUMMIT_FINALE_TRIGGER_P,
        inspecting: false,
        interludeActive: false,
        inEpilogue: false,
      });
      expect(atFinale.shouldPreloadEpilogue).toBe(true);
      expect(atFinale.triggerVisible).toBe(true);
    });

    it('hides Taiji seal once entering mist curtain past margin, past 0.992, inspecting, or in epilogue', () => {
      const maxScroll = 10_000;
      const sealY = getSealScrollY(maxScroll);
      const base = {
        scrollY: sealY,
        maxScroll,
        entered: true,
        currentP: SEAL,
        inspecting: false,
        interludeActive: false,
        inEpilogue: false,
      };
      const visible = computeSummitTriggerPolicy(base);
      expect(visible.triggerVisible).toBe(true);
      expect(visible.curtainMargin).toBeGreaterThanOrEqual(24);

      expect(
        computeSummitTriggerPolicy({
          ...base,
          scrollY: sealY + visible.curtainMargin + 1,
        }).triggerVisible,
      ).toBe(false);
      expect(
        computeSummitTriggerPolicy({
          ...base,
          currentP: SUMMIT_FINALE_TRIGGER_MAX_P,
        }).triggerVisible,
      ).toBe(false);
      expect(computeSummitTriggerPolicy({ ...base, scrollY: maxScroll + 1 }).triggerVisible).toBe(
        false,
      );
      expect(computeSummitTriggerPolicy({ ...base, inspecting: true }).triggerVisible).toBe(false);
      expect(computeSummitTriggerPolicy({ ...base, interludeActive: true }).triggerVisible).toBe(
        false,
      );
      expect(computeSummitTriggerPolicy({ ...base, inEpilogue: true }).triggerVisible).toBe(false);
      expect(computeSummitTriggerPolicy({ ...base, entered: false }).triggerVisible).toBe(false);
    });

    it('clamps curtainMargin to at least 24px on very short scroll tracks', () => {
      const policy = computeSummitTriggerPolicy({
        scrollY: 99,
        maxScroll: 100,
        entered: true,
        currentP: SEAL,
        inspecting: false,
        interludeActive: false,
        inEpilogue: false,
      });
      expect(policy.curtainMargin).toBe(24);
      expect(policy.triggerVisible).toBe(true);
    });
  });

  describe('evaluateEpilogueScrollPhase', () => {
    const baseInput = {
      scrollY: 5_000,
      maxScroll: 10_000,
      viewportHeight: 1_000,
      currentP: 0.5,
      targetP: 0.5,
      inEpilogue: false,
      hasEpilogueTransition: false,
      hasActiveScrollTween: false,
      locked: false,
      lastSyncedScrollY: 5_000,
      hasEpilogueVisualResidue: false,
    };

    it('catches native scroll momentum before SEAL to protect #32 Summit Recall pacing', () => {
      const hitBeforeView = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: Math.round(baseInput.maxScroll * VIEW) + 50,
        currentP: 0.82,
        targetP: 0.82,
      });
      expect(hitBeforeView).toEqual({
        kind: 'clamp-summit-momentum',
        skipSync: false,
        clampTargetToView: true,
      });

      // When already past VIEW but below SEAL, clamp momentum without resetting targetP back to VIEW
      const midSummit = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: 9_200,
        currentP: 0.92,
        targetP: 0.92,
        lastSyncedScrollY: 9_100,
      });
      expect(midSummit).toEqual({
        kind: 'clamp-summit-momentum',
        skipSync: false,
        clampTargetToView: false,
      });

      // Skips redundant sync when virtual scroll already matches within <1px and over <= 0
      const alreadySynced = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: 9_200,
        currentP: 0.92,
        targetP: 0.92,
        lastSyncedScrollY: 9_200,
      });
      expect(alreadySynced).toEqual({
        kind: 'clamp-summit-momentum',
        skipSync: true,
        clampTargetToView: false,
      });
    });

    it('glides smoothly into Epilogue once at SEAL without momentum clamp', () => {
      const maxScroll = 10_000;
      const sealY = getSealScrollY(maxScroll);

      // Inside curtain band (sealY .. maxScroll): preloads epilogue cleanly
      expect(
        evaluateEpilogueScrollPhase({
          ...baseInput,
          scrollY: sealY + 10,
          currentP: SEAL,
          targetP: SEAL,
        }),
      ).toEqual({ kind: 'preload-epilogue' });

      // Early fade past maxScroll (below 0.35 rawFrac): epilogue-fading, not yet inEpilogue
      const earlyOver = Math.round(
        baseInput.viewportHeight * EPILOGUE_FADE_VIEWPORT_RATIO * (EPILOGUE_ENTER_RAW_FRAC * 0.5),
      );
      const earlyFade = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: maxScroll + earlyOver,
        currentP: SEAL,
        targetP: SEAL,
      });
      expect(earlyFade.kind).toBe('epilogue-fade');
      if (earlyFade.kind === 'epilogue-fade') {
        expect(earlyFade.enteredFull).toBe(false);
        expect(earlyFade.fading).toBe(true);
        expect(earlyFade.epiloguePaused).toBe(false);
        expect(earlyFade.hudAlpha).toBeGreaterThan(0.4);
        expect(earlyFade.hudAlpha).toBeLessThan(0.6);
        expect(earlyFade.frac).toBeGreaterThan(0);
        expect(earlyFade.frac).toBeLessThan(earlyFade.rawFrac);
      }

      // Past 0.35 rawFrac: enters Epilogue full state, HUD alpha reaches 0
      const enterOver = Math.ceil(
        baseInput.viewportHeight * EPILOGUE_FADE_VIEWPORT_RATIO * EPILOGUE_ENTER_RAW_FRAC,
      );
      const entered = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: maxScroll + enterOver,
        currentP: SEAL,
        targetP: SEAL,
      });
      expect(entered.kind).toBe('epilogue-fade');
      if (entered.kind === 'epilogue-fade') {
        expect(entered.enteredFull).toBe(true);
        expect(entered.fading).toBe(false);
        expect(entered.hudAlpha).toBe(0);
        expect(entered.epiloguePaused).toBe(false);
      }

      // Deep in Epilogue (frac >= 0.96): pauses 3D render loop cleanly
      const deep = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: maxScroll + baseInput.viewportHeight,
        currentP: SEAL,
        targetP: SEAL,
      });
      expect(deep.kind).toBe('epilogue-fade');
      if (deep.kind === 'epilogue-fade') {
        expect(deep.frac).toBe(1);
        expect(deep.frac).toBeGreaterThanOrEqual(EPILOGUE_PAUSE_FRAC);
        expect(deep.epiloguePaused).toBe(true);
      }
    });

    it('snaps back to SEAL when returning upward from Epilogue above VIEW, and clears residue otherwise', () => {
      const fromEpilogue = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: baseInput.maxScroll - 5,
        currentP: 1.0,
        targetP: 1.0,
        inEpilogue: true,
        hasEpilogueVisualResidue: true,
      });
      expect(fromEpilogue).toEqual({ kind: 'return-to-3d', snapToSeal: true });

      const fromResidueOnly = evaluateEpilogueScrollPhase({
        ...baseInput,
        scrollY: baseInput.maxScroll - 5,
        currentP: SEAL,
        targetP: SEAL,
        inEpilogue: false,
        hasEpilogueVisualResidue: true,
      });
      expect(fromResidueOnly).toEqual({ kind: 'return-to-3d', snapToSeal: false });
    });
  });

  describe('decideWheelScrollAction & normalizeWheelDeltaY', () => {
    it('normalizes pixel, line, and page wheel delta modes accurately', () => {
      expect(normalizeWheelDeltaY(120, 0)).toBe(120);
      expect(normalizeWheelDeltaY(3, 1)).toBe(78);
      expect(normalizeWheelDeltaY(-1, 2)).toBe(-240);
    });

    it('preserves native scroll in epilogue and mist curtain, and hands off downward scroll at SEAL', () => {
      const maxScroll = 10_000;
      const sealY = getSealScrollY(maxScroll);
      const base = {
        scrollY: 5_000,
        maxScroll,
        currentP: 0.5,
        inspecting: false,
        deltaY: 80,
        deltaMode: 0,
        nowMs: 2_000,
        wheelExitGuardMs: 0,
        hasScrollableInspectPanel: false,
      };

      expect(decideWheelScrollAction({ ...base, scrollY: maxScroll + 10 })).toEqual({
        kind: 'native',
      });
      // Inside mist curtain (sealY + 2 .. maxScroll): pure native scroll in both directions
      expect(decideWheelScrollAction({ ...base, scrollY: sealY + 10, deltaY: 60 })).toEqual({
        kind: 'native',
      });
      expect(decideWheelScrollAction({ ...base, scrollY: sealY + 10, deltaY: -60 })).toEqual({
        kind: 'native',
      });
      // At SEAL scrolling down -> gradual native transition into Epilogue
      expect(
        decideWheelScrollAction({ ...base, scrollY: sealY, currentP: SEAL, deltaY: 40 }),
      ).toEqual({ kind: 'native-into-epilogue' });
      // At SEAL scrolling up -> paced walk-wheel back into Act 4
      expect(
        decideWheelScrollAction({ ...base, scrollY: sealY, currentP: SEAL, deltaY: -40 }),
      ).toEqual({ kind: 'walk-wheel', normalizedDeltaY: -40 });
    });

    it('respects inspect drawer scrollable panels, exit cooldown, and minimum wheel threshold', () => {
      const base = {
        scrollY: 2_000,
        maxScroll: 10_000,
        currentP: 0.2,
        inspecting: true,
        deltaY: 40,
        deltaMode: 0,
        nowMs: 1_000,
        wheelExitGuardMs: 200,
        hasScrollableInspectPanel: false,
      };

      expect(decideWheelScrollAction({ ...base, hasScrollableInspectPanel: true })).toEqual({
        kind: 'native',
      });
      expect(
        decideWheelScrollAction({
          ...base,
          nowMs: 200 + INSPECT_WHEEL_EXIT_COOLDOWN_MS,
        }),
      ).toEqual({ kind: 'inspect-block' });
      expect(
        decideWheelScrollAction({
          ...base,
          deltaY: INSPECT_WHEEL_EXIT_MIN_DELTA,
        }),
      ).toEqual({ kind: 'inspect-block' });
      expect(
        decideWheelScrollAction({
          ...base,
          nowMs: 200 + INSPECT_WHEEL_EXIT_COOLDOWN_MS + 1,
          deltaY: -(INSPECT_WHEEL_EXIT_MIN_DELTA + 1),
        }),
      ).toEqual({ kind: 'inspect-close' });

      // Line-mode (Firefox, deltaY=3 lines = 78px) and page-mode (deltaY=1 page = 240px)
      // wheels must clear the same pixel threshold as pixel-mode wheels (#63)
      expect(
        decideWheelScrollAction({
          ...base,
          nowMs: 200 + INSPECT_WHEEL_EXIT_COOLDOWN_MS + 1,
          deltaY: 3,
          deltaMode: 1,
        }),
      ).toEqual({ kind: 'inspect-close' });
      expect(
        decideWheelScrollAction({
          ...base,
          nowMs: 200 + INSPECT_WHEEL_EXIT_COOLDOWN_MS + 1,
          deltaY: -1,
          deltaMode: 2,
        }),
      ).toEqual({ kind: 'inspect-close' });
      // A sub-threshold line-mode nudge (0.4 lines = 10.4px) still blocks
      expect(
        decideWheelScrollAction({
          ...base,
          nowMs: 200 + INSPECT_WHEEL_EXIT_COOLDOWN_MS + 1,
          deltaY: 0.4,
          deltaMode: 1,
        }),
      ).toEqual({ kind: 'inspect-block' });
    });
  });

  describe('shouldCaptureSummitTouch & decideTouchMoveAction', () => {
    it('captures touch only in summit band and below mist curtain threshold', () => {
      const maxScroll = 10_000;
      const sealY = getSealScrollY(maxScroll);
      expect(
        shouldCaptureSummitTouch({ scrollY: 4_000, maxScroll, currentP: 0.4, targetP: 0.4 }),
      ).toBe(false);
      expect(
        shouldCaptureSummitTouch({ scrollY: 8_200, maxScroll, currentP: 0.81, targetP: 0.81 }),
      ).toBe(true);
      expect(
        shouldCaptureSummitTouch({ scrollY: sealY + 3, maxScroll, currentP: SEAL, targetP: SEAL }),
      ).toBe(false);
    });

    it('enforces touch deadzones, hands off downward swipe at SEAL, and scales touch gain by zone', () => {
      expect(
        decideTouchMoveAction({ dy: 4, fresh: true, currentP: 0.9, viewportHeight: 800 }),
      ).toEqual({ kind: 'ignore' });
      expect(
        decideTouchMoveAction({ dy: 0.5, fresh: false, currentP: 0.9, viewportHeight: 800 }),
      ).toEqual({ kind: 'ignore' });
      expect(
        decideTouchMoveAction({ dy: 20, fresh: false, currentP: SEAL, viewportHeight: 800 }),
      ).toEqual({ kind: 'native-into-epilogue' });

      // Local summit recall gain: 0.036 * 0.9
      const localStep = decideTouchMoveAction({
        dy: 80,
        fresh: true,
        currentP: 0.9,
        viewportHeight: 800,
      });
      expect(localStep.kind).toBe('walk-drive');
      if (localStep.kind === 'walk-drive') {
        expect(localStep.deltaP).toBeCloseTo(0.1 * 0.036 * 0.9, 6);
        expect(localStep.fresh).toBe(true);
      }

      // Retreating downward from exact VIEW uses Act 4 approach gain (0.092 * 0.9)
      const retreatAtView = decideTouchMoveAction({
        dy: -80,
        fresh: false,
        currentP: VIEW,
        viewportHeight: 800,
      });
      expect(retreatAtView.kind).toBe('walk-drive');
      if (retreatAtView.kind === 'walk-drive') {
        expect(retreatAtView.deltaP).toBeCloseTo(-0.1 * 0.092 * 0.9, 6);
      }

      // Below 0.808 uses full 0.092 gain
      const preSummit = decideTouchMoveAction({
        dy: 80,
        fresh: false,
        currentP: 0.75,
        viewportHeight: 800,
      });
      expect(preSummit.kind).toBe('walk-drive');
      if (preSummit.kind === 'walk-drive') {
        expect(preSummit.deltaP).toBeCloseTo(0.1 * 0.092, 6);
      }
    });
  });

  describe('decideScrollTriggerUpdate', () => {
    it('freezes scroll target while holding seal, paces summit recall, and follows upward return from SEAL', () => {
      const maxScroll = 10_000;
      const sealY = getSealScrollY(maxScroll);

      expect(
        decideScrollTriggerUpdate({
          progress: 0.95,
          scrollY: 9_500,
          maxScroll,
          currentP: 0.95,
          inEpilogue: false,
          holding: true,
        }),
      ).toEqual({ kind: 'sync-target' });

      // Below SEAL while past VIEW -> keeps #32 paced
      expect(
        decideScrollTriggerUpdate({
          progress: 0.94,
          scrollY: 9_400,
          maxScroll,
          currentP: 0.9,
          inEpilogue: false,
          holding: false,
        }),
      ).toEqual({ kind: 'sync-target' });

      // At SEAL inside curtain band -> sync epilogue state without snapping back
      expect(
        decideScrollTriggerUpdate({
          progress: 0.995,
          scrollY: sealY,
          maxScroll,
          currentP: SEAL,
          inEpilogue: false,
          holding: false,
        }),
      ).toEqual({ kind: 'sync-epilogue' });

      // Native momentum crossed upward past SEAL -> smoothly follow back into Act 4 (floored at VIEW)
      expect(
        decideScrollTriggerUpdate({
          progress: 0.93,
          scrollY: sealY - 20,
          maxScroll,
          currentP: SEAL,
          inEpilogue: false,
          holding: false,
        }),
      ).toEqual({ kind: 'follow-back-into-act4', nextTargetP: 0.93 });

      // Below VIEW -> update route target capped at VIEW
      expect(
        decideScrollTriggerUpdate({
          progress: 0.92,
          scrollY: 9_200,
          maxScroll,
          currentP: 0.5,
          inEpilogue: false,
          holding: false,
        }),
      ).toEqual({ kind: 'update-route-target', nextTargetP: VIEW });

      // In epilogue -> do not mutate route targetP
      expect(
        decideScrollTriggerUpdate({
          progress: 0.99,
          scrollY: 9_900,
          maxScroll,
          currentP: 1.0,
          inEpilogue: true,
          holding: false,
        }),
      ).toEqual({ kind: 'update-route-target', nextTargetP: null });
    });
  });

  describe('selectTopArtworkFromDwell', () => {
    it('ignores sub-threshold dwell (<= 0.6s) and picks the longest dwelled window above threshold', () => {
      expect(selectTopArtworkFromDwell({})).toEqual({ topArtworkId: null, topSec: 0 });
      expect(selectTopArtworkFromDwell({ taizipo_wall: DWELL_TOP_ARTWORK_MIN_SEC })).toEqual({
        topArtworkId: null,
        topSec: DWELL_TOP_ARTWORK_MIN_SEC,
      });
      expect(
        selectTopArtworkFromDwell({
          taizipo_wall: 1.2,
          zixiao_palace: 3.8,
          nanyan_cliff: 2.1,
        }),
      ).toEqual({ topArtworkId: 'zixiao_palace', topSec: 3.8 });
    });
  });

  describe('shouldStartEpilogueLoad', () => {
    const baseGate = {
      disposed: false,
      mounted: false,
      inFlight: false,
      failedAttempts: 0,
      retryAfterMs: 0,
      nowMs: 1_000,
      force: false,
    };

    it('allows initial load and blocks whenever disposed, mounted, or in flight (even with force)', () => {
      expect(shouldStartEpilogueLoad(baseGate)).toBe(true);
      expect(shouldStartEpilogueLoad({ ...baseGate, disposed: true, force: true })).toBe(false);
      expect(shouldStartEpilogueLoad({ ...baseGate, mounted: true, force: true })).toBe(false);
      expect(shouldStartEpilogueLoad({ ...baseGate, inFlight: true, force: true })).toBe(false);
    });

    it('enforces cooldown and bounded passive retries after failure while allowing explicit force retries', () => {
      const retryAfterMs = 1_000 + EPILOGUE_LOAD_RETRY_COOLDOWN_MS;

      // During cooldown: passive scroll retries are blocked, explicit user action is allowed
      expect(
        shouldStartEpilogueLoad({
          ...baseGate,
          failedAttempts: 1,
          retryAfterMs,
          nowMs: retryAfterMs - 1,
          force: false,
        }),
      ).toBe(false);
      expect(
        shouldStartEpilogueLoad({
          ...baseGate,
          failedAttempts: 1,
          retryAfterMs,
          nowMs: retryAfterMs - 1,
          force: true,
        }),
      ).toBe(true);

      // Once cooldown expires: passive retries allowed up to EPILOGUE_LOAD_MAX_PASSIVE_RETRIES
      expect(
        shouldStartEpilogueLoad({
          ...baseGate,
          failedAttempts: EPILOGUE_LOAD_MAX_PASSIVE_RETRIES,
          retryAfterMs,
          nowMs: retryAfterMs,
          force: false,
        }),
      ).toBe(true);

      // Exceeding passive cap stops automatic polling loops, but explicit user action still retries
      expect(
        shouldStartEpilogueLoad({
          ...baseGate,
          failedAttempts: EPILOGUE_LOAD_MAX_PASSIVE_RETRIES + 1,
          retryAfterMs,
          nowMs: retryAfterMs + 60_000,
          force: false,
        }),
      ).toBe(false);
      expect(
        shouldStartEpilogueLoad({
          ...baseGate,
          failedAttempts: EPILOGUE_LOAD_MAX_PASSIVE_RETRIES + 1,
          retryAfterMs,
          nowMs: retryAfterMs + 60_000,
          force: true,
        }),
      ).toBe(true);
    });
  });

  describe('computePostcardEpilogueSeamY & shouldAdvanceToEpilogueSeamAfterPostcard', () => {
    it('lands in the active Epilogue seam with the 3D Golden Hall still live across desktop & mobile heights', () => {
      for (const viewportHeight of [680, 720, 900, 1080, 844]) {
        const trackHeight = viewportHeight * 26;
        const maxScroll = trackHeight - viewportHeight;
        const seamY = computePostcardEpilogueSeamY({
          maxScroll,
          viewportHeight,
          epilogueOffsetTop: trackHeight,
        });
        expect(seamY).toBeGreaterThan(maxScroll);
        expect(seamY).toBeLessThan(trackHeight);
        expect(seamY - maxScroll).toBeGreaterThanOrEqual(
          Math.round(viewportHeight * POSTCARD_EPILOGUE_SEAM_RATIO) - 1,
        );

        const phase = evaluateEpilogueScrollPhase({
          scrollY: seamY,
          maxScroll,
          viewportHeight,
          currentP: SEAL,
          targetP: SEAL,
          inEpilogue: true,
          hasEpilogueTransition: false,
          hasActiveScrollTween: false,
          locked: false,
          lastSyncedScrollY: seamY,
          hasEpilogueVisualResidue: true,
        });
        expect(phase.kind).toBe('epilogue-fade');
        if (phase.kind === 'epilogue-fade') {
          expect(phase.enteredFull).toBe(true);
          expect(phase.epiloguePaused).toBe(false);
          expect(phase.hudAlpha).toBe(0);
          expect(1 - phase.frac).toBeGreaterThan(0.5);
          expect(1 - phase.frac).toBeLessThan(0.75);
        }
      }
    });

    it('advances only when closing a postcard obtained at the summit, never when already in Epilogue', () => {
      const base = {
        disposed: false,
        entered: true,
        interludeActive: false,
        inEpilogue: false,
        fromSealBloom: true,
        currentP: SEAL,
      };
      expect(shouldAdvanceToEpilogueSeamAfterPostcard(base)).toBe(true);
      expect(
        shouldAdvanceToEpilogueSeamAfterPostcard({
          ...base,
          fromSealBloom: false,
          currentP: SUMMIT_FINALE_TRIGGER_P,
        }),
      ).toBe(true);
      expect(
        shouldAdvanceToEpilogueSeamAfterPostcard({
          ...base,
          fromSealBloom: false,
          currentP: SUMMIT_FINALE_TRIGGER_P - 0.01,
        }),
      ).toBe(false);
      // Already inside Epilogue (e.g., opened from Epilogue poem/footer/3D shop) -> never yank backwards
      expect(shouldAdvanceToEpilogueSeamAfterPostcard({ ...base, inEpilogue: true })).toBe(false);
      expect(shouldAdvanceToEpilogueSeamAfterPostcard({ ...base, entered: false })).toBe(false);
      expect(shouldAdvanceToEpilogueSeamAfterPostcard({ ...base, interludeActive: true })).toBe(
        false,
      );
      expect(shouldAdvanceToEpilogueSeamAfterPostcard({ ...base, disposed: true })).toBe(false);
    });
  });
});
