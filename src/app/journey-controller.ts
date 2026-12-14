import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import {
  PENTATONIC_RATES,
  type AudioTrackKey,
  type OpeningAudioAdapter,
  type SpatialAudioEngine,
} from '../packages/audio';
import type {
  EpilogueAtelierController,
  EpilogueBehaviorStats,
  mountEpilogueAtelier,
} from '../packages/epilogue';
import {
  createPrologueDirector,
  type Cinema3DCutRenderer,
  type PrologueAudioPort,
  type PrologueDirector,
} from '../packages/prologue';
import {
  SEAL,
  STOP_CATALOG,
  VIEW,
  computeSummitCameraFov,
  createSummitWalk,
  sampleRoute,
  selectMemory,
  type MemorySelection,
  type StopCatalogEntry,
  type SummitWalkStatePort,
} from '../packages/topography';
import type { MirrorWaterSystem } from '../packages/water';
import type { AppEventBus } from './event-bus';
import {
  EPILOGUE_LOAD_RETRY_COOLDOWN_MS,
  computePostcardEpilogueSeamY,
  computeSummitTriggerPolicy,
  decideScrollTriggerUpdate,
  decideTouchMoveAction,
  decideWheelScrollAction,
  evaluateEpilogueScrollPhase,
  selectTopArtworkFromDwell,
  shouldAdvanceToEpilogueSeamAfterPostcard,
  shouldCaptureSummitTouch,
  shouldStartEpilogueLoad,
} from './journey-scroll-logic';
import type { AppStore } from './store';

gsap.registerPlugin(ScrollTrigger);
if (typeof window !== 'undefined' && typeof ScrollTrigger.clearScrollMemory === 'function') {
  ScrollTrigger.clearScrollMemory('manual');
}
// Navigation/curtain transitions must track wall-clock time even when slow GPUs or
// software WebGL frames exceed GSAP's default 500ms lagSmoothing threshold.
gsap.ticker.lagSmoothing(0);

const AUDIO_TRACK_KEYS: ReadonlySet<string> = new Set<AudioTrackKey>([
  'prologue',
  'act1',
  'act23',
  'act3',
  'act4',
  'stream',
  'wind',
  'bell',
  'qing',
  'wood',
  'seal',
  'paper',
]);

function isAudioTrackKey(key: string): key is AudioTrackKey {
  return AUDIO_TRACK_KEYS.has(key);
}

export interface JourneyHudPort {
  readonly gateLayer: HTMLElement | null;
  readonly gatePeaks: HTMLElement | null;
  readonly altRulerEl: HTMLElement | null;
  readonly stageCaption: HTMLElement | null;
  readonly scrollCue: HTMLElement | null;
  readonly floatLabelsEl: HTMLElement | null;
  wakeAltRuler(): void;
  closeDrawer(): void;
  clear3DHoverChrome(): void;
  updateStageUI(p: number, alt: number): void;
}

export interface JourneyDeps {
  readonly store: AppStore;
  readonly eventBus: AppEventBus;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly stageEl: HTMLElement;
  readonly prefersReduced: boolean;
  readonly hud: JourneyHudPort;
  readonly mirrorWater: MirrorWaterSystem;
  readonly wudangAudio: SpatialAudioEngine;
  readonly audioAdapter: OpeningAudioAdapter;
  readonly cinema3D: Cinema3DCutRenderer | null;
  readonly matchPostFx?: boolean;
  readonly renderOne3DFrame: () => void;
  readonly completeHeroPreloader: () => void;
  readonly onPrologueReady?: () => void;
}

export interface BehaviorSnapshot extends EpilogueBehaviorStats {
  readonly topArtworkId: string | null;
  readonly topStopId: string | null;
  readonly dwellByWindow: Record<string, number>;
  readonly dwellByStage: Record<string, number>;
  readonly unlockedWonders: string[];
  readonly currentAlt: number;
  readonly stops: readonly StopCatalogEntry[];
}

export interface JourneyController {
  readonly interlude: PrologueDirector;
  readonly epilogueSectionEl: HTMLElement | null;
  tickSummit(dt: number): boolean;
  stopSummit(): void;
  holding(): boolean;
  isModalOpen(): boolean;
  getMemory(): MemorySelection | null;
  getBehaviorStats(): BehaviorSnapshot;
  ensureEpilogueLoaded(opts?: { readonly force?: boolean }): void;
  syncSummitTriggerVisibility(): void;
  cancelEntryGlide(): void;
  cancelScrollTween(): void;
  syncWindowScroll(y: number, guardMs?: number): void;
  getTrackMaxScroll(): number;
  syncEpilogueScrollState(force?: boolean): void;
  scrollToProgress(p: number, dur?: number): void;
  scrollToEpilogue(instant?: boolean): void;
  scrollToEpilogueSeam(instant?: boolean): void;
  restore3DFromEpilogue(p?: number): void;
  reveal3DTerrace1(opts?: {
    readonly glide?: boolean;
    readonly keepInterludeLayer?: boolean;
  }): void;
  startPortalToInterlude(opts?: { readonly withSound?: boolean }): void;
  replayInterlude(): void;
  enterExperience(autoGlide?: boolean, opts?: { readonly silent?: boolean }): void;
  dispose(): void;
}

function createPrologueAudioPort(wudangAudio: SpatialAudioEngine): PrologueAudioPort {
  const buffersView: Readonly<Record<string, unknown>> = wudangAudio.buffers;
  const loopsView: Readonly<Record<string, unknown>> = wudangAudio.loops;
  return {
    buffers: buffersView,
    loops: loopsView,
    hasBuffer: (key: string) => Boolean(Object.hasOwn(buffersView, key) && buffersView[key]),
    hasLoop: (key: string) => Boolean(Object.hasOwn(loopsView, key) && loopsView[key]),
    unlockFromGesture: () => wudangAudio.unlockFromGesture(),
    loadBuffer: (key: string) =>
      isAudioTrackKey(key) ? wudangAudio.loadBuffer(key) : Promise.resolve(null),
    startPrologue: (opts) => wudangAudio.startPrologue(opts),
    ensurePrologueWind: () => wudangAudio.ensurePrologueWind(),
    updatePrologueMix: (pos, dissolveStart, maxPos) =>
      wudangAudio.updatePrologueMix(pos, dissolveStart, maxPos),
    endPrologue: (opts) => wudangAudio.endPrologue(opts),
    setSoundEnabled: (on, fadeSec) => wudangAudio.setSoundEnabled(on, fadeSec),
    stopLoop: (key, fadeSec) => {
      if (isAudioTrackKey(key)) wudangAudio.stopLoop(key, fadeSec);
    },
    playTempleBell: (opts) => wudangAudio.playTempleBell(opts),
    playSilkWindSwish: (opts) => wudangAudio.playSilkWindSwish(opts),
    playDaoistQing: (opts) => wudangAudio.playDaoistQing(opts),
    playZixiaoRevealChord: () => wudangAudio.playZixiaoRevealChord(),
    playSummitCloudBreakClimax: () => wudangAudio.playSummitCloudBreakClimax(),
    playCelestialSubBreath: (opts) => wudangAudio.playCelestialSubBreath(opts),
    playWaterDropChime: (wx, wz) => wudangAudio.playWaterDropChime(wx, wz),
  };
}

/**
 * Single-Source-of-Truth ScrollTrigger / Wheel / Native Touch Engine,
 * Portal -> Prologue Director Orchestration, Lazy Act 5 Epilogue Handoff,
 * and Silent Personal Dwell Memory for 「武当云海时辰笺」.
 */
export function createJourneyController({
  store,
  eventBus,
  camera,
  renderer,
  stageEl,
  prefersReduced,
  hud,
  mirrorWater,
  wudangAudio,
  audioAdapter,
  cinema3D,
  matchPostFx,
  renderOne3DFrame,
  completeHeroPreloader,
  onPrologueReady,
}: JourneyDeps): JourneyController {
  const { state } = store;
  const {
    gateLayer,
    gatePeaks,
    altRulerEl,
    stageCaption,
    scrollCue,
    floatLabelsEl,
    wakeAltRuler,
    closeDrawer,
    clear3DHoverChrome,
    updateStageUI,
  } = hud;
  const { mirrorTerrace1, getActiveTerraceIdx, setActiveTerrace, triggerRipple } = mirrorWater;

  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const trackEl = byId('openingTrack');
  const epilogueSectionEl = byId('epilogueSection');
  const heroVeilEl = byId('heroVeil');
  const entryMistVeilEl = byId('entryMistVeil');
  const portalFlashVeilEl = byId('portalFlashVeil');
  const enterBtn = byId<HTMLButtonElement>('enterBtn');
  const enterMutedBtn = byId<HTMLButtonElement>('enterMutedBtn');
  const replayIntroBtn = byId<HTMLButtonElement>('replayIntroBtn');
  const routeBtn = byId<HTMLButtonElement>('routeBtn');
  const shichenEpilogueBtn = byId<HTMLButtonElement>('shichenEpilogueBtn');

  let disposed = false;
  let epilogueModPromise: Promise<{
    readonly mountEpilogueAtelier: typeof mountEpilogueAtelier;
  }> | null = null;
  let epilogueFailedAttempts = 0;
  let epilogueRetryAfterMs = 0;
  let realEpilogue: EpilogueAtelierController | null = null;
  let pendTrig = false;
  let pendScroll = false;

  let snapshot: BehaviorSnapshot | null = null;
  let memory: MemorySelection | null = null;

  const walkStatePort: SummitWalkStatePort = {
    get targetP() {
      return state.route.targetP;
    },
    set targetP(v: number) {
      state.route.targetP = v;
    },
    get currentP() {
      return state.route.currentP;
    },
    set currentP(v: number) {
      state.route.currentP = v;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
  };
  const walk = createSummitWalk(walkStatePort, prefersReduced);

  function readBehavior(): BehaviorSnapshot {
    const mem = store.getMemoryStats();
    const { topArtworkId } = selectTopArtworkFromDwell(mem.dwellByWindow);
    return {
      topArtworkId,
      topStopId: topArtworkId,
      dwellByWindow: mem.dwellByWindow,
      dwellByStage: mem.dwellByStage,
      unlockedWonders: mem.unlockedWonders,
      currentAlt: mem.lastKnownAlt,
      stops: STOP_CATALOG,
    };
  }

  function getBehaviorStats(): BehaviorSnapshot {
    return snapshot
      ? { ...snapshot, unlockedWonders: store.getMemoryStats().unlockedWonders }
      : readBehavior();
  }

  const EPILOGUE_TRANSITION_ENTER_SEC = 1.15;
  const POSTCARD_EPILOGUE_SEAM_SEC = 0.85;

  let isVirtualScrollSync = false;
  let virtualSyncUntil = 0;
  let lastSyncedScrollY = -9999;
  let activeScrollTween: gsap.core.Tween | null = null;
  let epilogueTransitionTween: gsap.core.Tween | null = null;
  let portalTween: gsap.core.Tween | null = null;
  let entryGlideTween: gsap.core.Tween | null = null;
  let entryRippleTimer = 0;
  let preReplayP: number | null = null;
  let epilogueHandoffUntil = 0;
  let inspectCloseGuardUntil = 0;
  let virtualSyncRaf = 0;
  let finger: { y: number; fresh: boolean } | null = null;
  let frozen = false;
  let inspectSessionActive = false;
  let pendingEpilogueAction: 'shichen' | 'shop' | 'routes' | null = null;

  const cleanups: Array<() => void> = [];
  const listen = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  function cancelEpilogueTransition(): void {
    if (epilogueTransitionTween) {
      epilogueTransitionTween.kill();
      epilogueTransitionTween = null;
    }
  }

  function cancelScrollTween(): void {
    if (activeScrollTween) {
      activeScrollTween.kill();
      activeScrollTween = null;
    }
    state.route.jumpTargetP = null;
  }

  function cancelEntryGlide(): void {
    if (entryGlideTween) {
      entryGlideTween.kill();
      entryGlideTween = null;
    }
    if (entryRippleTimer) {
      clearTimeout(entryRippleTimer);
      entryRippleTimer = 0;
    }
  }

  function syncWindowScroll(y: number, guardMs = 360): void {
    if (typeof window === 'undefined') return;
    isVirtualScrollSync = true;
    lastSyncedScrollY = Math.round(y);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    virtualSyncUntil = Math.max(virtualSyncUntil, now + guardMs);
    window.scrollTo(0, y);
    if (typeof cancelAnimationFrame === 'function' && virtualSyncRaf) {
      cancelAnimationFrame(virtualSyncRaf);
    }
    if (typeof requestAnimationFrame === 'function') {
      virtualSyncRaf = requestAnimationFrame(() => {
        virtualSyncRaf = 0;
        isVirtualScrollSync = false;
      });
    } else {
      isVirtualScrollSync = false;
    }
  }

  let cachedTrackMaxScroll = 0;
  let cachedTrackWinH = 0;

  function invalidateTrackMaxScroll(): void {
    cachedTrackMaxScroll = 0;
    cachedTrackWinH = 0;
  }

  function getTrackMaxScroll(): number {
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    if (cachedTrackMaxScroll > 0 && cachedTrackWinH === winH) {
      return cachedTrackMaxScroll;
    }
    const next = trackEl ? Math.max(1, trackEl.offsetHeight - winH) : 1;
    if (next > 1) {
      cachedTrackMaxScroll = next;
      cachedTrackWinH = winH;
    }
    return next;
  }

  listen(typeof window !== 'undefined' ? window : null, 'resize', invalidateTrackMaxScroll, {
    passive: true,
  });

  function ensureEpilogueLoaded({ force = false }: { readonly force?: boolean } = {}): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (
      !shouldStartEpilogueLoad({
        disposed,
        mounted: Boolean(realEpilogue),
        inFlight: Boolean(epilogueModPromise),
        failedAttempts: epilogueFailedAttempts,
        retryAfterMs: epilogueRetryAfterMs,
        nowMs: now,
        force,
      })
    ) {
      return;
    }

    const pending = import('../packages/epilogue');
    epilogueModPromise = pending;
    void pending
      .then((mod) => {
        if (disposed || realEpilogue) {
          if (epilogueModPromise === pending) epilogueModPromise = null;
          return;
        }
        const mounted = mod.mountEpilogueAtelier({
          onReturnTo3D: () => restore3DFromEpilogue(0.88),
          onReturnToGate: () => restore3DFromEpilogue(0.0),
          onToggleAudio: () => audioAdapter.toggleAudio(),
          onPlayBell: () =>
            wudangAudio.playTempleBell({
              gain: 0.54,
              rate: PENTATONIC_RATES.BELL_C3,
              pan: 0,
              duckDb: -3.0,
            }),
          onSealChargeChange: (u) => {
            state.interaction.sealCharge = u;
            eventBus.emit('seal:charge-updated', { charge: u });
          },
          onModalOpened: () => closeDrawer(),
          onModalClosed: ({ fromSealBloom }) => {
            if (
              shouldAdvanceToEpilogueSeamAfterPostcard({
                disposed,
                entered: state.runtime.entered,
                interludeActive: state.runtime.interludeActive,
                inEpilogue: state.runtime.inEpilogue,
                fromSealBloom,
                currentP: state.route.currentP,
              })
            ) {
              scrollToEpilogueSeam(false);
            }
          },
          getBehaviorStats,
          audio: wudangAudio,
        });
        realEpilogue = mounted;
        if (epilogueModPromise === pending) epilogueModPromise = null;
        epilogueFailedAttempts = 0;
        epilogueRetryAfterMs = 0;
        if (pendTrig) realEpilogue.setSummitTriggerVisible(true);
        if (pendScroll) {
          pendScroll = false;
          if (epilogueSectionEl) {
            realEpilogue.ensureEpiloguePreloaded();
          } else {
            realEpilogue.scrollToEpilogue();
          }
        }
        if (pendingEpilogueAction === 'shichen') {
          pendingEpilogueAction = null;
          realEpilogue.openShichenModal();
        } else if (pendingEpilogueAction === 'shop') {
          pendingEpilogueAction = null;
          void realEpilogue.gotoShop();
        } else if (pendingEpilogueAction === 'routes') {
          pendingEpilogueAction = null;
          void realEpilogue.gotoRoutes();
        }
      })
      .catch((err: unknown) => {
        if (epilogueModPromise === pending) {
          epilogueModPromise = null;
          epilogueFailedAttempts += 1;
          const failNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
          epilogueRetryAfterMs = failNow + EPILOGUE_LOAD_RETRY_COOLDOWN_MS;
        }
        console.error('[epilogue lazy load]', err);
      });
  }

  function getEpilogueState(): { readonly modalOpen: boolean; readonly holdPhase: string } {
    if (!realEpilogue) return { modalOpen: false, holdPhase: 'idle' };
    const st = realEpilogue.getState();
    return { modalOpen: st.modalOpen, holdPhase: st.holdPhase };
  }

  function setSummitTriggerVisible(visible: boolean): void {
    pendTrig = Boolean(visible);
    if (pendTrig) ensureEpilogueLoaded();
    realEpilogue?.setSummitTriggerVisible(pendTrig);
  }

  function syncSummitTriggerVisibility(): void {
    if (typeof window === 'undefined') return;
    const policy = computeSummitTriggerPolicy({
      scrollY: window.scrollY || window.pageYOffset || 0,
      maxScroll: getTrackMaxScroll(),
      entered: state.runtime.entered,
      currentP: state.route.currentP,
      inspecting: Boolean(state.interaction.inspecting),
      interludeActive: state.runtime.interludeActive,
      inEpilogue: state.runtime.inEpilogue,
    });
    if (policy.shouldPreloadEpilogue) {
      ensureEpilogueLoaded();
    }
    setSummitTriggerVisible(policy.triggerVisible);
  }

  function holding(): boolean {
    const phase = getEpilogueState().holdPhase;
    return phase !== 'idle';
  }

  function isModalOpen(): boolean {
    const open = getEpilogueState().modalOpen;
    state.runtime.modalOpen = open;
    return open;
  }

  function locked(): boolean {
    const lbOpen =
      typeof document !== 'undefined' && document.body.classList.contains('lightbox-open');
    return Boolean(
      state.interaction.inspecting ||
      state.runtime.inEpilogue ||
      state.route.portalZooming ||
      state.runtime.interludeActive ||
      isModalOpen() ||
      holding() ||
      lbOpen,
    );
  }

  function stopSummit(): void {
    finger = null;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    walk.reset(now);
  }

  function syncTarget(): void {
    if (typeof window === 'undefined') return;
    const y = Math.round(state.route.targetP * getTrackMaxScroll());
    if (Math.abs(window.scrollY - y) >= 1) syncWindowScroll(y, 120);
  }

  function tickSummit(dt: number): boolean {
    if (state.runtime.inEpilogue || !state.runtime.entered) return false;
    if (snapshot && state.route.currentP < 0.8) {
      snapshot = null;
      memory = null;
    }
    if (state.route.currentP < 0.81 && state.route.targetP < VIEW) {
      frozen = false;
      return false;
    }
    if (activeScrollTween && !holding()) return false;
    if (activeScrollTween) cancelScrollTween();
    const paused = Boolean(locked() || (typeof document !== 'undefined' && document.hidden));
    if (paused !== frozen) {
      stopSummit();
      frozen = paused;
    }
    if (paused) {
      state.route.targetP = state.route.currentP;
      syncTarget();
      return true;
    }
    const goal = state.route.targetP;
    if (!walk.tick(dt)) return false;
    if (!snapshot && state.route.currentP > VIEW) {
      snapshot = readBehavior();
      memory = selectMemory(snapshot, store.getMemoryFlags());
    }
    if (state.route.targetP !== goal) syncTarget();
    return true;
  }

  function finishInput(gallery: boolean): void {
    if (gallery && epilogueSectionEl) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      epilogueHandoffUntil = now + EPILOGUE_TRANSITION_ENTER_SEC * 1000 + 260;
      scrollToEpilogue(false);
      return;
    }
    syncTarget();
    wakeAltRuler();
  }

  function keyStepFromDirection(direction: 1 | -1, page: boolean, repeat: boolean): void {
    if (locked()) return;
    cancelEntryGlide();
    cancelScrollTween();
    finishInput(walk.key(direction, page, repeat));
  }

  function syncLayerInert({
    entered = state.runtime.entered,
    interludeActive = state.runtime.interludeActive,
    inEpilogue = state.runtime.inEpilogue,
  } = {}): void {
    if (heroVeilEl) heroVeilEl.inert = Boolean(entered || interludeActive);
    if (altRulerEl) altRulerEl.inert = Boolean(!entered || interludeActive || inEpilogue);
    if (epilogueSectionEl) epilogueSectionEl.inert = Boolean(!entered || interludeActive);
  }

  function clearEpilogueOverlayState(): void {
    state.runtime.inEpilogue = false;
    state.runtime.epiloguePaused = false;
    audioAdapter.updateEpilogueAudio(0);
    if (typeof document !== 'undefined') {
      document.documentElement.style.removeProperty('--epilogue-hud-alpha');
      document.body.classList.remove('epilogue-fading', 'in-epilogue');
    }
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
  }

  function syncEpilogueScrollState(force = false): void {
    if (
      typeof window === 'undefined' ||
      !state.runtime.entered ||
      state.runtime.interludeActive ||
      state.route.portalZooming ||
      (isVirtualScrollSync && force !== true)
    ) {
      return;
    }
    const maxS = getTrackMaxScroll();
    const sy = window.scrollY || window.pageYOffset || 0;
    const hasEpilogueVisualResidue = Boolean(
      state.runtime.epiloguePaused ||
      stageEl.style.opacity !== '' ||
      document.body.classList.contains('in-epilogue') ||
      document.body.classList.contains('epilogue-fading'),
    );
    const phase = evaluateEpilogueScrollPhase({
      scrollY: sy,
      maxScroll: maxS,
      viewportHeight: window.innerHeight,
      currentP: state.route.currentP,
      targetP: state.route.targetP,
      inEpilogue: state.runtime.inEpilogue,
      hasEpilogueTransition: Boolean(epilogueTransitionTween),
      hasActiveScrollTween: Boolean(activeScrollTween),
      locked: locked(),
      lastSyncedScrollY,
      hasEpilogueVisualResidue,
    });

    if (phase.kind === 'clamp-summit-momentum') {
      if (phase.skipSync) return;
      if (phase.clampTargetToView) {
        state.route.targetP = VIEW;
      }
      syncTarget();
      return;
    }

    if (phase.kind === 'epilogue-fade') {
      ensureEpilogueLoaded();
      const wasInEpilogue = state.runtime.inEpilogue;

      if (typeof document !== 'undefined') {
        document.documentElement.style.setProperty(
          '--epilogue-hud-alpha',
          phase.hudAlpha.toFixed(3),
        );
        if (phase.enteredFull) {
          document.body.classList.add('in-epilogue');
        }
        document.body.classList.toggle('epilogue-fading', phase.fading);
      }

      if (epilogueSectionEl) epilogueSectionEl.inert = false;
      clear3DHoverChrome();
      state.interaction.bgVisible = false;
      stageEl.style.opacity = (1.0 - phase.frac).toFixed(3);
      stageEl.style.pointerEvents = 'none';
      scrollCue?.classList.remove('show');
      audioAdapter.updateEpilogueAudio(phase.frac);

      if (phase.enteredFull) {
        if (!wasInEpilogue) {
          wudangAudio.cancelPendingCues({ stopActiveVoices: true });
        }
        state.runtime.inEpilogue = true;
        state.runtime.epiloguePaused = phase.epiloguePaused;
        if (altRulerEl) altRulerEl.style.opacity = '0';
        if (stageCaption) stageCaption.style.opacity = '0';
        if (floatLabelsEl) floatLabelsEl.style.opacity = '0';
        setSummitTriggerVisible(false);
        if (!wasInEpilogue) eventBus.emit('journey:epilogue-entered');
      } else {
        if (wasInEpilogue) {
          state.runtime.inEpilogue = false;
          state.runtime.epiloguePaused = false;
          document.body.classList.remove('in-epilogue');
          syncLayerInert();
        }
        if (altRulerEl) altRulerEl.style.opacity = '';
        if (stageCaption) stageCaption.style.opacity = '';
        if (floatLabelsEl) floatLabelsEl.style.opacity = '';
      }
    } else if (phase.kind === 'return-to-3d') {
      if (phase.snapToSeal) {
        state.route.currentP = SEAL;
        state.route.targetP = SEAL;
        state.route.prevP = SEAL;
        stopSummit();
      }
      clearEpilogueOverlayState();
      syncLayerInert();
    } else if (phase.kind === 'preload-epilogue') {
      ensureEpilogueLoaded();
    }
  }

  function restore3DFromEpilogue(p = 0.88): void {
    cancelEpilogueTransition();
    stopSummit();
    // Release the Epilogue Vitrine's 2nd WebGLRenderer & VRAM when returning to the main 3D sanctuary
    realEpilogue?.releaseVitrine?.();
    if (!state.runtime.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    const clamped = THREE.MathUtils.clamp(p, 0, 1);
    clearEpilogueOverlayState();
    syncLayerInert();
    clear3DHoverChrome();
    const maxS = getTrackMaxScroll();
    syncWindowScroll(clamped * maxS, 420);
    state.route.targetP = clamped;
    state.route.currentP = clamped;
    state.route.prevP = clamped;
    state.route.atmoP = clamped;
    state.route.jumpTargetP = clamped;
    const s = sampleRoute(clamped);
    state.camera.curPos.set(s.pos[0], s.pos[1], s.pos[2]);
    state.camera.curLook.set(s.look[0], s.look[1], s.look[2]);
    camera.position.copy(state.camera.curPos);
    camera.lookAt(state.camera.curLook);
    camera.fov = computeSummitCameraFov(clamped, {
      aspect: camera.aspect,
      inspecting: false,
      sealChargeCur: 0,
      vel: 0,
      reducedMotion: prefersReduced,
    });
    camera.updateProjectionMatrix();
    setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
    updateStageUI(clamped, s.alt);
    wakeAltRuler();
    eventBus.emit('journey:returned-to-3d', { targetP: clamped });
  }

  function scrollToProgress(p: number, dur = 1.75): void {
    cancelEpilogueTransition();
    stopSummit();
    if (!state.runtime.entered) enterExperience(false);
    cancelEntryGlide();
    cancelScrollTween();
    const scrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    if (
      state.runtime.inEpilogue ||
      state.runtime.epiloguePaused ||
      scrollY > getTrackMaxScroll() ||
      (typeof document !== 'undefined' &&
        (document.body.classList.contains('in-epilogue') ||
          document.body.classList.contains('epilogue-fading')))
    ) {
      clearEpilogueOverlayState();
      syncLayerInert();
      clear3DHoverChrome();
      syncWindowScroll(THREE.MathUtils.clamp(p, 0, 1) * getTrackMaxScroll(), 260);
    }
    const clamped = THREE.MathUtils.clamp(p, 0, 1);
    const prevP = state.route.currentP;
    if (Math.abs(clamped - prevP) > 0.02) {
      state.route.jumpTargetP = clamped;
    }
    wakeAltRuler();
    if (prefersReduced) {
      state.route.targetP = clamped;
      state.route.currentP = clamped;
      state.route.prevP = clamped;
      state.route.atmoP = clamped;
      syncWindowScroll(clamped * getTrackMaxScroll(), 260);
      return;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    virtualSyncUntil = Math.max(virtualSyncUntil, now + dur * 1000 + 280);
    const obj = { v: state.route.targetP };
    activeScrollTween = gsap.to(obj, {
      v: clamped,
      duration: dur,
      ease: 'power2.inOut',
      onUpdate: () => {
        state.route.targetP = obj.v;
        syncWindowScroll(state.route.targetP * getTrackMaxScroll(), 180);
      },
      onComplete: () => {
        activeScrollTween = null;
        state.route.targetP = clamped;
        syncWindowScroll(clamped * getTrackMaxScroll(), 240);
      },
    });
  }

  function reveal3DTerrace1({
    glide = true,
    keepInterludeLayer = false,
  }: { readonly glide?: boolean; readonly keepInterludeLayer?: boolean } = {}): void {
    if (state.runtime.revealed3DForRun) return;
    state.runtime.revealed3DForRun = true;
    cancelEntryGlide();
    cancelScrollTween();
    state.runtime.glPaused = Boolean(keepInterludeLayer);
    state.runtime.entered = true;
    if (typeof document !== 'undefined') {
      document.body.classList.remove('locked');
      if (!keepInterludeLayer) document.body.classList.remove('interlude-active');
    }
    heroVeilEl?.classList.add('entered');
    entryMistVeilEl?.classList.add('cleared');
    if (!keepInterludeLayer) {
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (gateLayer) {
        gateLayer.hidden = true;
        gateLayer.style.opacity = '';
      }
    }

    const pStart = 0.0;
    ScrollTrigger.refresh();
    invalidateTrackMaxScroll();
    const maxScroll = getTrackMaxScroll();
    const useGlide = glide && !prefersReduced;
    syncWindowScroll(pStart * maxScroll, 240);

    state.route.targetP = pStart;
    state.route.currentP = pStart;
    state.route.prevP = pStart;
    state.route.atmoP = pStart;

    const s0 = sampleRoute(pStart);
    state.camera.curPos.set(s0.pos[0], s0.pos[1], s0.pos[2]);
    state.camera.curLook.set(s0.look[0], s0.look[1], s0.look[2]);
    state.camera.entrySettleAt = state.camera.simTime;
    state.interaction.mouseSmooth.set(0, 0);
    camera.position.copy(state.camera.curPos);
    camera.lookAt(state.camera.curLook);
    camera.fov = computeSummitCameraFov(pStart, {
      aspect: camera.aspect,
      inspecting: false,
      sealChargeCur: 0,
      vel: 0,
      reducedMotion: prefersReduced,
    });
    camera.updateProjectionMatrix();

    setActiveTerrace(1, camera.position.z);
    mirrorWater.ancientMirror?.onTerrace1Prepare?.();
    const hasAncientDemo = Boolean(
      mirrorWater.ancientMirror && mirrorWater.ancientMirror.getMode() !== 'off',
    );
    if (!prefersReduced && !hasAncientDemo) {
      // Soft fallback welcome ripple only when the Terrace 1 Ancient Water Mirror demo is disabled
      triggerRipple(mirrorTerrace1, 0.12, -4.4, 0.36, state.camera.simTime);
    }
    updateStageUI(pStart, s0.alt);
    wakeAltRuler();
    if (keepInterludeLayer) renderOne3DFrame();
    syncLayerInert();

    if (useGlide && !keepInterludeLayer && !mirrorWater.ancientMirror) {
      entryRippleTimer = window.setTimeout(() => {
        entryRippleTimer = 0;
        if (!state.runtime.interludeActive && !state.runtime.glPaused) {
          triggerRipple(mirrorTerrace1, -0.35, -7.2, 0.54, state.camera.simTime);
        }
      }, 680);
    }
  }

  function restoreProgressAfterReplay(
    p: number,
    { keepInterludeLayer = false }: { readonly keepInterludeLayer?: boolean } = {},
  ): void {
    if (state.runtime.revealed3DForRun) return;
    state.runtime.revealed3DForRun = true;
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    state.runtime.glPaused = Boolean(keepInterludeLayer);
    state.runtime.entered = true;
    if (typeof document !== 'undefined') document.body.classList.remove('locked');
    heroVeilEl?.classList.add('entered');
    entryMistVeilEl?.classList.add('cleared');
    if (!keepInterludeLayer) {
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (gateLayer) {
        gateLayer.hidden = true;
        gateLayer.style.opacity = '';
      }
    }

    ScrollTrigger.refresh();
    invalidateTrackMaxScroll();
    const maxScroll = getTrackMaxScroll();
    const clamped = THREE.MathUtils.clamp(p, 0, SEAL);
    syncWindowScroll(clamped * maxScroll, 240);

    state.route.targetP = clamped;
    state.route.currentP = clamped;
    state.route.prevP = clamped;
    state.route.atmoP = clamped;

    const s0 = sampleRoute(clamped);
    state.camera.curPos.set(s0.pos[0], s0.pos[1], s0.pos[2]);
    state.camera.curLook.set(s0.look[0], s0.look[1], s0.look[2]);
    camera.position.copy(state.camera.curPos);
    camera.lookAt(state.camera.curLook);
    camera.fov = computeSummitCameraFov(clamped, {
      aspect: camera.aspect,
      inspecting: false,
      sealChargeCur: 0,
      vel: 0,
      reducedMotion: prefersReduced,
    });
    camera.updateProjectionMatrix();
    setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
    updateStageUI(clamped, s0.alt);
    if (keepInterludeLayer) renderOne3DFrame();
    syncLayerInert();
  }

  function killPortalTween(): void {
    if (portalTween) {
      portalTween.kill();
      portalTween = null;
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    }
  }

  const interlude = createPrologueDirector({
    renderer,
    cinema3D,
    audioPort: createPrologueAudioPort(wudangAudio),
    gateLayer,
    prefersReduced,
    matchPostFx,
    onReveal3D: () => {
      killPortalTween();
      const keepInterludeLayer = Boolean(interlude.getState().crossing);
      if (preReplayP !== null) {
        restoreProgressAfterReplay(preReplayP, { keepInterludeLayer });
      } else {
        reveal3DTerrace1({ glide: true, keepInterludeLayer });
      }
      if (state.runtime.preferredSound) {
        void audioAdapter.initAudio({ fadeSec: 1.6, playEntryBell: false });
      }
      eventBus.emit('prologue:reveal-3d');
    },
    onComplete: () => {
      killPortalTween();
      state.runtime.interludeActive = false;
      state.route.portalZooming = false;
      state.runtime.glPaused = false;
      const replayP = preReplayP;
      const wasReplay = replayP !== null;
      preReplayP = null;
      if (replayP !== null) {
        restoreProgressAfterReplay(replayP, { keepInterludeLayer: false });
      } else {
        reveal3DTerrace1({ glide: false, keepInterludeLayer: false });
        state.camera.entrySettleAt = state.camera.simTime;
        state.interaction.mouseSmooth.set(0, 0);
      }
      if (gateLayer) {
        gateLayer.hidden = true;
        gateLayer.style.opacity = '';
      }
      if (typeof document !== 'undefined') {
        if (!prefersReduced && typeof window !== 'undefined') {
          document.body.classList.add('hud-stagger-in');
          window.setTimeout(() => {
            document.body.classList.remove('hud-stagger-in');
          }, 1100);
        }
        document.body.classList.remove('interlude-active');
      }
      syncLayerInert({
        entered: true,
        interludeActive: false,
        inEpilogue: state.runtime.inEpilogue,
      });
      altRulerEl?.classList.add('visible');
      stageCaption?.classList.add('visible');
      scrollCue?.classList.add('show');
      if (replayIntroBtn) replayIntroBtn.hidden = false;
      if (!wasReplay && !state.runtime.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
        mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
      }
      if (state.runtime.preferredSound && !wudangAudio.isSoundOn()) {
        void audioAdapter.initAudio({ fadeSec: 1.2, playEntryBell: false });
      } else if (!state.runtime.preferredSound) {
        state.runtime.audioOn = false;
        void wudangAudio.setSoundEnabled(false, 0.3);
        audioAdapter.syncAudioUI();
      }
      eventBus.emit('prologue:completed');
    },
    onSoundChange: (on) => {
      state.runtime.preferredSound = Boolean(on);
      state.runtime.audioOn = Boolean(on);
      audioAdapter.syncAudioUI();
      eventBus.emit('prologue:sound-changed', { soundOn: Boolean(on) });
    },
  });

  void interlude.preloadPass1().then(() => {
    onPrologueReady?.();
  });

  function skipInterludeImmediate(): void {
    if (portalTween) {
      portalTween.kill();
      portalTween = null;
      state.route.portalZooming = false;
    }
    if (state.runtime.interludeActive) {
      interlude.skip();
    } else {
      reveal3DTerrace1({ glide: false, keepInterludeLayer: false });
      if (typeof document !== 'undefined') {
        if (!prefersReduced && typeof window !== 'undefined') {
          document.body.classList.add('hud-stagger-in');
          window.setTimeout(() => {
            document.body.classList.remove('hud-stagger-in');
          }, 1100);
        }
        document.body.classList.remove('interlude-active');
      }
      syncLayerInert({
        entered: true,
        interludeActive: false,
        inEpilogue: state.runtime.inEpilogue,
      });
      altRulerEl?.classList.add('visible');
      stageCaption?.classList.add('visible');
      scrollCue?.classList.add('show');
      if (replayIntroBtn) replayIntroBtn.hidden = false;
      if (!state.runtime.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
        mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
      }
    }
  }

  function scrollToEpilogue(instant = false): void {
    cancelEpilogueTransition();
    stopSummit();
    if (state.route.portalZooming || state.runtime.interludeActive) {
      skipInterludeImmediate();
    }
    if (!state.runtime.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    clear3DHoverChrome();
    if (gateLayer) {
      gateLayer.hidden = true;
      gateLayer.style.opacity = '';
    }
    wudangAudio.cancelPendingCues({ stopActiveVoices: true });
    const wasInEpilogue = state.runtime.inEpilogue;
    state.interaction.bgVisible = false;
    state.runtime.inEpilogue = true;
    if (typeof document !== 'undefined') document.body.classList.add('in-epilogue');
    syncLayerInert({ entered: true, interludeActive: false, inEpilogue: true });
    ensureEpilogueLoaded({ force: true });
    setSummitTriggerVisible(false);
    ScrollTrigger.refresh();
    invalidateTrackMaxScroll();
    const maxS = getTrackMaxScroll();
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    const thresholdY = maxS + Math.max(48, Math.round(winH * 0.14));
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (epilogueSectionEl) {
      const destY = Math.max(epilogueSectionEl.offsetTop, thresholdY);
      if (realEpilogue) {
        realEpilogue.ensureEpiloguePreloaded();
      } else {
        pendScroll = true;
      }
      if (instant || prefersReduced || typeof window === 'undefined') {
        state.route.targetP = 1.0;
        state.route.currentP = 1.0;
        state.route.prevP = 1.0;
        state.route.atmoP = 1.0;
        state.route.jumpTargetP = 1.0;
        syncWindowScroll(destY, 320);
        syncEpilogueScrollState(true);
      } else {
        const startY = Math.min(destY, Math.max(window.scrollY || 0, maxS));
        epilogueHandoffUntil = now + EPILOGUE_TRANSITION_ENTER_SEC * 1000 + 260;
        virtualSyncUntil = Math.max(virtualSyncUntil, epilogueHandoffUntil);
        state.runtime.epiloguePaused = false;
        if ((window.scrollY || 0) < startY) {
          syncWindowScroll(startY, 180);
        }
        const obj = { y: startY };
        epilogueTransitionTween = gsap.to(obj, {
          y: destY,
          duration: EPILOGUE_TRANSITION_ENTER_SEC,
          ease: 'power3.inOut',
          onUpdate: () => {
            syncWindowScroll(obj.y, 180);
            syncEpilogueScrollState(true);
          },
          onComplete: () => {
            epilogueTransitionTween = null;
            state.route.targetP = 1.0;
            state.route.currentP = 1.0;
            state.route.prevP = 1.0;
            state.route.atmoP = 1.0;
            state.route.jumpTargetP = 1.0;
            syncWindowScroll(destY, 320);
            syncEpilogueScrollState(true);
          },
        });
        syncEpilogueScrollState(true);
      }
    } else if (realEpilogue) {
      state.route.targetP = 1.0;
      state.route.currentP = 1.0;
      state.route.prevP = 1.0;
      state.route.atmoP = 1.0;
      state.route.jumpTargetP = 1.0;
      realEpilogue.scrollToEpilogue();
    } else {
      pendScroll = true;
    }
    if (!wasInEpilogue) eventBus.emit('journey:epilogue-entered');
  }

  function scrollToEpilogueSeam(instant = false): void {
    cancelEpilogueTransition();
    stopSummit();
    if (state.route.portalZooming || state.runtime.interludeActive) {
      skipInterludeImmediate();
    }
    if (!state.runtime.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    clear3DHoverChrome();
    if (gateLayer) {
      gateLayer.hidden = true;
      gateLayer.style.opacity = '';
    }
    wudangAudio.cancelPendingCues({ stopActiveVoices: true });
    const wasInEpilogue = state.runtime.inEpilogue;
    state.interaction.bgVisible = false;
    state.runtime.inEpilogue = true;
    state.runtime.epiloguePaused = false;
    if (typeof document !== 'undefined') document.body.classList.add('in-epilogue');
    syncLayerInert({ entered: true, interludeActive: false, inEpilogue: true });
    ensureEpilogueLoaded({ force: true });
    setSummitTriggerVisible(false);

    const summitP = Math.max(state.route.currentP, SEAL);
    const movedToSummit = summitP > state.route.currentP + 1e-4;
    state.route.targetP = summitP;
    state.route.currentP = summitP;
    state.route.prevP = summitP;
    state.route.atmoP = Math.max(state.route.atmoP, summitP);
    state.route.jumpTargetP = null;
    if (movedToSummit) {
      const s = sampleRoute(summitP);
      state.camera.curPos.set(s.pos[0], s.pos[1], s.pos[2]);
      state.camera.curLook.set(s.look[0], s.look[1], s.look[2]);
      camera.position.copy(state.camera.curPos);
      camera.lookAt(state.camera.curLook);
      setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
      updateStageUI(summitP, s.alt);
    }

    ScrollTrigger.refresh();
    invalidateTrackMaxScroll();
    const maxS = getTrackMaxScroll();
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (epilogueSectionEl) {
      const seamY = computePostcardEpilogueSeamY({
        maxScroll: maxS,
        viewportHeight: winH,
        epilogueOffsetTop: epilogueSectionEl.offsetTop,
      });
      if (realEpilogue) {
        realEpilogue.ensureEpiloguePreloaded();
      } else {
        pendScroll = true;
      }
      if (instant || prefersReduced || typeof window === 'undefined') {
        syncWindowScroll(seamY, 320);
        syncEpilogueScrollState(true);
      } else {
        const startY = Math.min(seamY, Math.max(window.scrollY || 0, maxS));
        epilogueHandoffUntil = now + POSTCARD_EPILOGUE_SEAM_SEC * 1000 + 180;
        virtualSyncUntil = Math.max(virtualSyncUntil, epilogueHandoffUntil);
        if ((window.scrollY || 0) < startY) {
          syncWindowScroll(startY, 180);
        }
        const obj = { y: startY };
        epilogueTransitionTween = gsap.to(obj, {
          y: seamY,
          duration: POSTCARD_EPILOGUE_SEAM_SEC,
          ease: 'power3.out',
          onUpdate: () => {
            syncWindowScroll(obj.y, 180);
            syncEpilogueScrollState(true);
          },
          onComplete: () => {
            epilogueTransitionTween = null;
            state.route.targetP = summitP;
            state.route.currentP = summitP;
            state.route.prevP = summitP;
            state.route.atmoP = Math.max(state.route.atmoP, summitP);
            syncWindowScroll(seamY, 320);
            syncEpilogueScrollState(true);
          },
        });
        syncEpilogueScrollState(true);
      }
    } else if (realEpilogue) {
      realEpilogue.scrollToEpilogue();
    } else {
      pendScroll = true;
    }
    if (!wasInEpilogue) eventBus.emit('journey:epilogue-entered');
  }

  function startPortalToInterlude({
    withSound = true,
  }: { readonly withSound?: boolean } = {}): void {
    if (state.runtime.interludeActive) return;
    killPortalTween();
    cancelEntryGlide();
    if (!state.runtime.heroReady) completeHeroPreloader();
    closeDrawer();

    state.runtime.preferredSound = Boolean(withSound);
    wudangAudio.unlockFromGesture();
    state.runtime.revealed3DForRun = false;
    state.route.portalZooming = false;
    state.route.portalProgress = 1.0;
    state.runtime.glPaused = true;
    state.runtime.interludeActive = true;
    heroVeilEl?.classList.add('entered');
    entryMistVeilEl?.classList.add('cleared');
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    if (gatePeaks) gatePeaks.style.transform = '';
    if (typeof document !== 'undefined') document.body.classList.add('interlude-active');
    syncLayerInert({
      entered: state.runtime.entered,
      interludeActive: true,
      inEpilogue: false,
    });
    mirrorWater.ancientMirror?.onTerrace1Prepare?.();
    eventBus.emit('journey:enter-requested', { withSound: Boolean(withSound) });
    void interlude.play({ withSound: state.runtime.preferredSound, replay: false });
  }

  function replayInterlude(): void {
    stopSummit();
    if (state.runtime.interludeActive || state.route.portalZooming) return;
    const fromEpilogue = Boolean(
      state.runtime.inEpilogue ||
      state.runtime.epiloguePaused ||
      stageEl.style.opacity !== '' ||
      (typeof document !== 'undefined' &&
        (document.body.classList.contains('in-epilogue') ||
          document.body.classList.contains('epilogue-fading'))),
    );
    if (fromEpilogue) {
      cancelEpilogueTransition();
      realEpilogue?.releaseVitrine?.();
      clearEpilogueOverlayState();
      clear3DHoverChrome();
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        syncWindowScroll(0, 260);
      }
    }
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    preReplayP = fromEpilogue
      ? 0
      : state.runtime.entered
        ? THREE.MathUtils.clamp(state.route.currentP, 0, SEAL)
        : null;
    state.runtime.revealed3DForRun = false;
    state.runtime.interludeActive = true;
    state.runtime.glPaused = true;
    if (typeof document !== 'undefined') document.body.classList.add('interlude-active');
    syncLayerInert({
      entered: state.runtime.entered,
      interludeActive: true,
      inEpilogue: false,
    });
    eventBus.emit('journey:replay-requested');
    void interlude.play({ withSound: state.runtime.preferredSound, replay: true });
  }

  function enterExperience(
    autoGlide = true,
    { silent = false }: { readonly silent?: boolean } = {},
  ): void {
    if (!state.runtime.heroReady) completeHeroPreloader();
    killPortalTween();
    cancelEntryGlide();
    state.route.portalZooming = false;
    if (state.runtime.interludeActive) {
      interlude.skip();
      return;
    }
    if (state.runtime.entered) return;
    state.runtime.entered = true;
    state.runtime.glPaused = false;
    if (typeof document !== 'undefined') {
      document.body.classList.remove('locked');
      document.body.classList.remove('interlude-active');
    }
    heroVeilEl?.classList.add('entered');
    entryMistVeilEl?.classList.add('cleared');
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    if (gateLayer) {
      gateLayer.hidden = true;
      gateLayer.style.opacity = '';
    }
    syncLayerInert({
      entered: true,
      interludeActive: false,
      inEpilogue: state.runtime.inEpilogue,
    });
    altRulerEl?.classList.add('visible');
    stageCaption?.classList.add('visible');
    scrollCue?.classList.add('show');
    if (replayIntroBtn) replayIntroBtn.hidden = false;
    if (!silent && state.runtime.preferredSound) void audioAdapter.initAudio();
    syncWindowScroll(0, 260);
    ScrollTrigger.refresh();
    invalidateTrackMaxScroll();
    if (autoGlide) {
      scrollToProgress(0.0, 0.8);
    }
    if (!silent && !state.runtime.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
      mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
    }
  }

  // Event listeners & ScrollTrigger binding
  if (typeof document !== 'undefined') {
    listen(document, 'visibilitychange', stopSummit);
  }
  if (typeof window !== 'undefined') {
    listen(window, 'resize', () => {
      if (state.route.currentP >= VIEW && !state.runtime.inEpilogue && !activeScrollTween) {
        stopSummit();
        syncTarget();
      }
    });
    listen(window, 'scroll', () => syncEpilogueScrollState(false), { passive: true });
    listen(
      window,
      'wheel',
      (ev) => {
        const e = ev as WheelEvent;
        if (!state.runtime.entered || state.runtime.interludeActive || state.route.portalZooming) {
          return;
        }
        const lbOpen =
          typeof document !== 'undefined' && document.body.classList.contains('lightbox-open');
        if (e.ctrlKey || lbOpen) return;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (holding() || now < epilogueHandoffUntil || now < inspectCloseGuardUntil) {
          e.preventDefault();
          return;
        }
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl?.closest('#epilogueSection, #shichenModal, #epiLightbox')) {
          return;
        }
        if (isModalOpen()) return;
        const maxS = getTrackMaxScroll();
        const sy = window.scrollY || window.pageYOffset || 0;
        const insRight = state.interaction.inspecting ? targetEl?.closest('.inspect-right') : null;
        const hasScrollableInspectPanel = Boolean(
          insRight && insRight.scrollHeight > insRight.clientHeight + 2,
        );
        const decision = decideWheelScrollAction({
          scrollY: sy,
          maxScroll: maxS,
          currentP: state.route.currentP,
          inspecting: Boolean(state.interaction.inspecting),
          deltaY: e.deltaY,
          deltaMode: e.deltaMode,
          nowMs: now,
          wheelExitGuardMs: state.route.wheelExitGuard,
          hasScrollableInspectPanel,
        });
        if (decision.kind === 'native') {
          if (state.interaction.inspecting && hasScrollableInspectPanel) {
            cancelEntryGlide();
            cancelScrollTween();
            mirrorWater.ancientMirror?.cancelDemo?.(true);
          }
          return;
        }
        if (decision.kind === 'native-into-epilogue') {
          cancelEntryGlide();
          cancelScrollTween();
          ensureEpilogueLoaded();
          return;
        }
        cancelEntryGlide();
        cancelScrollTween();
        mirrorWater.ancientMirror?.cancelDemo?.(true);
        e.preventDefault();
        if (decision.kind === 'inspect-close') {
          inspectCloseGuardUntil = now + 420;
          closeDrawer();
          return;
        }
        if (decision.kind === 'inspect-block') {
          return;
        }
        finishInput(walk.wheel(decision.normalizedDeltaY, now));
      },
      { passive: false },
    );
    listen(
      window,
      'touchstart',
      (ev) => {
        const e = ev as TouchEvent;
        finger = null;
        if (!state.runtime.entered || locked()) return;
        mirrorWater.ancientMirror?.markUserInteracted?.();
        if (e.touches.length !== 1) return;
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl?.closest('#epilogueSection, #shichenModal, #epiLightbox, #shichenHoldBtn')) {
          return;
        }
        cancelEntryGlide();
        cancelScrollTween();
        const maxS = getTrackMaxScroll();
        const sy = window.scrollY || window.pageYOffset || 0;
        const firstTouch = e.touches[0];
        if (
          firstTouch &&
          shouldCaptureSummitTouch({
            scrollY: sy,
            maxScroll: maxS,
            currentP: state.route.currentP,
            targetP: state.route.targetP,
          })
        ) {
          finger = { y: firstTouch.clientY, fresh: true };
        }
      },
      { passive: true },
    );
    listen(
      window,
      'touchmove',
      (ev) => {
        const e = ev as TouchEvent;
        if (!finger || locked() || e.touches.length !== 1 || !e.cancelable) return;
        const firstTouch = e.touches[0];
        if (!firstTouch) return;
        const y = firstTouch.clientY;
        const dy = finger.y - y;
        const decision = decideTouchMoveAction({
          dy,
          fresh: finger.fresh,
          currentP: state.route.currentP,
          viewportHeight: window.innerHeight,
        });
        if (decision.kind === 'ignore') return;
        if (decision.kind === 'native-into-epilogue') {
          finger = null;
          ensureEpilogueLoaded();
          return;
        }
        e.preventDefault();
        finger.y = y;
        finger.fresh = false;
        finishInput(walk.drive(decision.deltaP, decision.fresh));
      },
      { passive: false },
    );
    for (const eventName of ['touchend', 'touchcancel']) {
      listen(
        window,
        eventName,
        () => {
          finger = null;
        },
        { passive: true },
      );
    }
  }

  let scrollTriggerInst: ScrollTrigger | null = null;
  if (trackEl) {
    scrollTriggerInst = ScrollTrigger.create({
      trigger: trackEl,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const sy = typeof window !== 'undefined' ? window.scrollY || window.pageYOffset || 0 : 0;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (
          !state.runtime.entered ||
          state.runtime.interludeActive ||
          state.route.portalZooming ||
          state.interaction.inspecting ||
          isVirtualScrollSync ||
          now < virtualSyncUntil
        ) {
          return;
        }
        if (isModalOpen()) return;
        if (typeof document !== 'undefined' && document.body.classList.contains('lightbox-open')) {
          return;
        }
        if (Math.abs(sy - lastSyncedScrollY) <= 10) return;
        cancelEntryGlide();
        cancelScrollTween();
        if (Math.abs(self.progress - state.route.targetP) > 0.002) {
          mirrorWater.ancientMirror?.markUserInteracted?.();
        }
        const decision = decideScrollTriggerUpdate({
          progress: self.progress,
          scrollY: sy,
          maxScroll: getTrackMaxScroll(),
          currentP: state.route.currentP,
          inEpilogue: state.runtime.inEpilogue,
          holding: holding(),
        });
        if (decision.kind === 'sync-target') {
          syncTarget();
          return;
        }
        if (decision.kind === 'sync-epilogue') {
          syncEpilogueScrollState();
          return;
        }
        if (decision.kind === 'follow-back-into-act4') {
          state.route.targetP = decision.nextTargetP;
          syncEpilogueScrollState();
          return;
        }
        if (decision.nextTargetP !== null) {
          state.route.targetP = decision.nextTargetP;
        }
        wakeAltRuler();
        syncEpilogueScrollState();
      },
    });
  }

  listen(enterBtn, 'click', () => startPortalToInterlude({ withSound: true }));
  listen(enterMutedBtn, 'click', () => startPortalToInterlude({ withSound: false }));
  listen(replayIntroBtn, 'click', () => replayInterlude());
  listen(routeBtn, 'click', () => scrollToEpilogue(false));
  listen(shichenEpilogueBtn, 'click', () => scrollToEpilogue(false));

  if (typeof document !== 'undefined') {
    document.querySelectorAll('.brand-mark').forEach((link) => {
      listen(link, 'click', (e) => {
        e.preventDefault();
        if (state.runtime.entered && !state.runtime.interludeActive && !state.runtime.inEpilogue) {
          mirrorWater.ancientMirror?.markUserInteracted?.();
        }
        if (state.runtime.interludeActive || state.route.portalZooming) return;
        if (state.interaction.inspecting) closeDrawer();
        if (state.runtime.inEpilogue) {
          restore3DFromEpilogue(0.0);
        } else if (state.runtime.entered) {
          scrollToProgress(0.0, 1.6);
        }
      });
    });
  }

  // Delegate clicks on Epilogue CTA buttons during the lazy chunk download window
  // so early clicks never drop silently before `mountEpilogueAtelier` finishes binding.
  listen(epilogueSectionEl, 'click', (ev) => {
    if (realEpilogue) return;
    const target = ev.target instanceof Element ? ev.target.closest('button') : null;
    if (!target) return;
    const id = target.id;
    if (id === 'epiOpenShichenBtn' || id === 'epiTopShichenBtn' || id === 'epiFinShichenBtn') {
      pendingEpilogueAction = 'shichen';
      ensureEpilogueLoaded({ force: true });
    } else if (id === 'epiGotoShopBtn' || id === 'epiTopShopBtn' || id === 'epiFinShopBtn') {
      pendingEpilogueAction = 'shop';
      ensureEpilogueLoaded({ force: true });
    } else if (id === 'epiTopRoutesBtn') {
      pendingEpilogueAction = 'routes';
      ensureEpilogueLoaded({ force: true });
    } else if (id === 'epiReturn3DBtn' || id === 'epiTopReturnBtn') {
      restore3DFromEpilogue(0.88);
    } else if (id === 'epiFinGateBtn') {
      restore3DFromEpilogue(0.0);
    } else if (id === 'epiAudioBtn') {
      audioAdapter.toggleAudio();
    }
  });

  // Decoupled AppEventBus subscriptions
  const unsubInspectOpen = eventBus.on('inspect:opened', () => {
    if (inspectSessionActive) return;
    inspectSessionActive = true;
    stopSummit();
    cancelEntryGlide();
    cancelScrollTween();
    state.route.targetP = state.route.currentP;
    syncWindowScroll(state.route.currentP * getTrackMaxScroll(), 180);
  });
  const unsubInspectClose = eventBus.on('inspect:closed', () => {
    if (!inspectSessionActive) return;
    inspectSessionActive = false;
    stopSummit();
  });
  const unsubKeyStep = eventBus.on('journey:key-step', ({ direction, page, repeat }) => {
    keyStepFromDirection(direction, page, repeat);
  });
  const unsubJump = eventBus.on('journey:jump-requested', ({ targetP, source }) => {
    if (source === 'route-btn') {
      scrollToEpilogue(false);
    } else if (source === 'ruler') {
      if (!state.runtime.entered || state.runtime.interludeActive || state.route.portalZooming) {
        return;
      }
      if (targetP >= 0.995 && epilogueSectionEl) {
        scrollToEpilogue(false);
      } else {
        scrollToProgress(targetP, 2.05);
      }
    } else if (source === 'epilogue') {
      restore3DFromEpilogue(targetP);
    }
  });

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    unsubInspectOpen();
    unsubInspectClose();
    unsubKeyStep();
    unsubJump();
    cancelEntryGlide();
    cancelScrollTween();
    cancelEpilogueTransition();
    killPortalTween();
    if (typeof document !== 'undefined') {
      document.documentElement.style.removeProperty('--epilogue-hud-alpha');
      document.body.classList.remove('epilogue-fading');
    }
    if (typeof cancelAnimationFrame === 'function' && virtualSyncRaf) {
      cancelAnimationFrame(virtualSyncRaf);
      virtualSyncRaf = 0;
    }
    scrollTriggerInst?.kill();
    scrollTriggerInst = null;
    for (const cleanup of cleanups) cleanup();
    cleanups.length = 0;
    interlude.dispose();
    realEpilogue?.dispose();
    realEpilogue = null;
  }

  return {
    interlude,
    epilogueSectionEl,
    tickSummit,
    stopSummit,
    holding,
    isModalOpen,
    getMemory: () => memory,
    getBehaviorStats,
    ensureEpilogueLoaded,
    syncSummitTriggerVisibility,
    cancelEntryGlide,
    cancelScrollTween,
    syncWindowScroll,
    getTrackMaxScroll,
    syncEpilogueScrollState,
    scrollToProgress,
    scrollToEpilogue,
    scrollToEpilogueSeam,
    restore3DFromEpilogue,
    reveal3DTerrace1,
    startPortalToInterlude,
    replayInterlude,
    enterExperience,
    dispose,
  };
}
