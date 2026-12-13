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
import type { AppStore } from './store';

gsap.registerPlugin(ScrollTrigger);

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
  ensureEpilogueLoaded(): void;
  syncSummitTriggerVisibility(): void;
  cancelEntryGlide(): void;
  cancelScrollTween(): void;
  syncWindowScroll(y: number, guardMs?: number): void;
  getTrackMaxScroll(): number;
  syncEpilogueScrollState(force?: boolean): void;
  scrollToProgress(p: number, dur?: number): void;
  scrollToEpilogue(instant?: boolean): void;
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
    let topArtworkId: string | null = null;
    let topSec = 0;
    for (const [wid, sec] of Object.entries(mem.dwellByWindow)) {
      if (sec > topSec) {
        topSec = sec;
        topArtworkId = wid;
      }
    }
    return {
      topArtworkId: topSec > 0.6 ? topArtworkId : null,
      topStopId: topSec > 0.6 ? topArtworkId : null,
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

  const EPILOGUE_RETURN_PULL_PX = 360;
  const EPILOGUE_RETURN_PULL_CAP = 72;
  const EPILOGUE_RETURN_DECAY_DELAY_MS = 240;
  const EPILOGUE_RETURN_DECAY_RATE = 1.85;
  const EPILOGUE_TRANSITION_ENTER_SEC = 1.15;
  const EPILOGUE_TRANSITION_EXIT_SEC = 1.1;

  let isVirtualScrollSync = false;
  let virtualSyncUntil = 0;
  let lastSyncedScrollY = -9999;
  let activeScrollTween: gsap.core.Tween | null = null;
  let epilogueTransitionTween: gsap.core.Tween | null = null;
  let epilogueTransitionDir: 'enter' | 'exit' | null = null;
  let portalTween: gsap.core.Tween | null = null;
  let entryGlideTween: gsap.core.Tween | null = null;
  let entryRippleTimer = 0;
  let limboSnapTimer = 0;
  let preReplayP: number | null = null;
  let epilogueHandoffUntil = 0;
  let inspectCloseGuardUntil = 0;
  let virtualSyncRaf = 0;
  let epilogueReturnPull = 0;
  let epilogueReturnPullAt = 0;
  let lastPullCueTickMs = 0;
  let lastPublishedEnterPull = -1;
  let lastPublishedReturnPull = -1;
  let finger: { y: number; fresh: boolean } | null = null;
  let epilogueFinger: { y: number } | null = null;
  let frozen = false;
  let inspectSessionActive = false;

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
    epilogueTransitionDir = null;
    if (limboSnapTimer) {
      clearTimeout(limboSnapTimer);
      limboSnapTimer = 0;
    }
  }

  function publishPullCues(nowMs: number): void {
    if (typeof document === 'undefined') return;
    const dtSec =
      lastPullCueTickMs > 0 ? Math.min(0.1, Math.max(0, (nowMs - lastPullCueTickMs) / 1000)) : 0;
    lastPullCueTickMs = nowMs;

    if (
      epilogueReturnPull > 0 &&
      dtSec > 0 &&
      nowMs - epilogueReturnPullAt > EPILOGUE_RETURN_DECAY_DELAY_MS
    ) {
      epilogueReturnPull = Math.max(0, epilogueReturnPull - dtSec * EPILOGUE_RETURN_DECAY_RATE);
    }

    const enterPull =
      state.runtime.inEpilogue || locked() || epilogueTransitionTween ? 0 : walk.getSealPull();
    const returnPull =
      !state.runtime.inEpilogue || isModalOpen() || epilogueTransitionTween
        ? 0
        : epilogueReturnPull;

    if (Math.abs(enterPull - lastPublishedEnterPull) > 0.002) {
      lastPublishedEnterPull = enterPull;
      document.documentElement.style.setProperty('--epilogue-pull', enterPull.toFixed(4));
      document.body.classList.toggle('epilogue-pulling', enterPull > 0.01);
    }
    if (Math.abs(returnPull - lastPublishedReturnPull) > 0.002) {
      lastPublishedReturnPull = returnPull;
      document.documentElement.style.setProperty('--epilogue-return-pull', returnPull.toFixed(4));
      document.body.classList.toggle('epilogue-returning', returnPull > 0.01);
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

  function getTrackMaxScroll(): number {
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    return trackEl ? Math.max(1, trackEl.offsetHeight - winH) : 1;
  }

  function ensureEpilogueLoaded(): void {
    if (disposed || realEpilogue) return;
    if (!epilogueModPromise) {
      epilogueModPromise = import('../packages/epilogue');
    }
    void epilogueModPromise
      .then((mod) => {
        if (disposed || realEpilogue) return;
        realEpilogue = mod.mountEpilogueAtelier({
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
          getBehaviorStats,
          audio: wudangAudio,
        });
        if (pendTrig) realEpilogue.setSummitTriggerVisible(true);
        if (pendScroll) {
          pendScroll = false;
          if (epilogueSectionEl) {
            realEpilogue.ensureEpiloguePreloaded();
          } else {
            realEpilogue.scrollToEpilogue();
          }
        }
      })
      .catch((err: unknown) => {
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
    const over = (window.scrollY || window.pageYOffset || 0) - getTrackMaxScroll();
    setSummitTriggerVisible(
      over <= 0 &&
        state.runtime.entered &&
        state.route.currentP >= 0.855 &&
        state.route.currentP < 0.992 &&
        !state.interaction.inspecting &&
        !state.runtime.interludeActive &&
        !state.runtime.inEpilogue,
    );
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
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    publishPullCues(now);
    if (gallery && epilogueSectionEl) {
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

  function scheduleLimboSnap(): void {
    if (
      typeof window === 'undefined' ||
      prefersReduced ||
      epilogueTransitionTween ||
      !epilogueSectionEl
    ) {
      return;
    }
    if (limboSnapTimer) clearTimeout(limboSnapTimer);
    limboSnapTimer = window.setTimeout(() => {
      limboSnapTimer = 0;
      if (
        disposed ||
        epilogueTransitionTween ||
        !state.runtime.entered ||
        state.runtime.interludeActive ||
        state.route.portalZooming
      ) {
        return;
      }
      const maxS = getTrackMaxScroll();
      const epiTop = epilogueSectionEl.offsetTop;
      const sy = window.scrollY || window.pageYOffset || 0;
      if (sy > maxS + 2 && sy < epiTop - 4) {
        const mid = maxS + (epiTop - maxS) * 0.45;
        if (sy < mid) {
          scrollFromEpilogueTo3D(0.972, false);
        } else {
          scrollToEpilogue(false);
        }
      }
    }, 220);
  }

  function syncEpilogueScrollState(force = false): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    publishPullCues(now);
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
    const over = sy - maxS;

    // Catch native momentum before it can hide the stage or cancel a seal
    if (!state.runtime.inEpilogue && !epilogueTransitionDir && sy > maxS * VIEW + 1) {
      if (Math.abs(sy - lastSyncedScrollY) < 1 && over <= 0) return;
      if (!activeScrollTween && state.route.currentP < VIEW && !locked()) {
        state.route.targetP = VIEW;
      }
      syncTarget();
      return;
    }

    if (over > 0 || epilogueTransitionDir === 'enter' || epilogueTransitionDir === 'exit') {
      const wasInEpilogue = state.runtime.inEpilogue;
      if (!wasInEpilogue && epilogueTransitionDir !== 'exit') {
        wudangAudio.cancelPendingCues({ stopActiveVoices: true });
      }
      ensureEpilogueLoaded();
      const rawFrac = THREE.MathUtils.clamp(
        Math.max(0, over) / Math.max(1, window.innerHeight * 0.92),
        0,
        1,
      );
      const frac = rawFrac * rawFrac * (3 - 2 * rawFrac);
      state.runtime.inEpilogue = true;
      state.runtime.epiloguePaused = epilogueTransitionDir === 'exit' ? false : frac >= 0.99;
      document.body.classList.add('in-epilogue');
      if (epilogueSectionEl) epilogueSectionEl.inert = false;
      clear3DHoverChrome();
      state.interaction.bgVisible = false;
      stageEl.style.opacity = (1.0 - frac).toFixed(3);
      stageEl.style.pointerEvents = 'none';
      if (altRulerEl) altRulerEl.style.opacity = '0';
      if (stageCaption) stageCaption.style.opacity = '0';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '0';
      scrollCue?.classList.remove('show');
      setSummitTriggerVisible(false);
      audioAdapter.updateEpilogueAudio(frac);
      if (!wasInEpilogue && epilogueTransitionDir !== 'exit') {
        eventBus.emit('journey:epilogue-entered');
      }
      if (!epilogueTransitionTween && epilogueSectionEl && sy < epilogueSectionEl.offsetTop - 4) {
        scheduleLimboSnap();
      } else if (limboSnapTimer && (!epilogueSectionEl || sy >= epilogueSectionEl.offsetTop - 4)) {
        clearTimeout(limboSnapTimer);
        limboSnapTimer = 0;
      }
    } else if (
      state.runtime.inEpilogue ||
      state.runtime.epiloguePaused ||
      stageEl.style.opacity !== '' ||
      document.body.classList.contains('in-epilogue')
    ) {
      const wasInEpilogue = state.runtime.inEpilogue;
      epilogueReturnPull = 0;
      state.runtime.inEpilogue = false;
      state.runtime.epiloguePaused = false;
      if (wasInEpilogue && state.route.targetP > VIEW) {
        state.route.currentP = state.route.targetP = 0.972;
        state.route.jumpTargetP = 0.972;
        stopSummit();
        syncTarget();
      }
      audioAdapter.updateEpilogueAudio(0);
      document.body.classList.remove('in-epilogue');
      syncLayerInert();
      stageEl.style.opacity = '';
      stageEl.style.pointerEvents = '';
      if (altRulerEl) altRulerEl.style.opacity = '';
      if (stageCaption) stageCaption.style.opacity = '';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '';
    }
  }

  function scrollFromEpilogueTo3D(targetP = 0.972, instant = false): void {
    cancelEpilogueTransition();
    epilogueReturnPull = 0;
    if (instant || prefersReduced || !epilogueSectionEl || typeof window === 'undefined') {
      restore3DFromEpilogue(targetP);
      return;
    }
    stopSummit();
    cancelEntryGlide();
    cancelScrollTween();
    const clamped = THREE.MathUtils.clamp(targetP, 0, SEAL);
    state.route.targetP = clamped;
    state.route.currentP = clamped;
    state.route.prevP = clamped;
    state.route.atmoP = clamped;
    state.route.jumpTargetP = clamped;
    state.runtime.epiloguePaused = false;
    const s = sampleRoute(clamped);
    state.camera.curPos.set(s.pos[0], s.pos[1], s.pos[2]);
    state.camera.curLook.set(s.look[0], s.look[1], s.look[2]);
    camera.position.copy(state.camera.curPos);
    camera.lookAt(state.camera.curLook);
    setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
    updateStageUI(clamped, s.alt);

    const maxS = getTrackMaxScroll();
    const epiTop = epilogueSectionEl.offsetTop;
    const startY = THREE.MathUtils.clamp(window.scrollY || epiTop, maxS, epiTop);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    epilogueHandoffUntil = now + EPILOGUE_TRANSITION_EXIT_SEC * 1000 + 240;
    virtualSyncUntil = Math.max(virtualSyncUntil, epilogueHandoffUntil);
    epilogueTransitionDir = 'exit';
    publishPullCues(now);

    const obj = { y: startY };
    epilogueTransitionTween = gsap.to(obj, {
      y: maxS,
      duration: EPILOGUE_TRANSITION_EXIT_SEC,
      ease: 'power3.inOut',
      onUpdate: () => {
        syncWindowScroll(obj.y, 180);
        syncEpilogueScrollState(true);
      },
      onComplete: () => {
        epilogueTransitionTween = null;
        epilogueTransitionDir = null;
        restore3DFromEpilogue(clamped);
      },
    });
  }

  function restore3DFromEpilogue(p = 0.88): void {
    cancelEpilogueTransition();
    epilogueReturnPull = 0;
    stopSummit();
    if (!state.runtime.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    const clamped = THREE.MathUtils.clamp(p, 0, 1);
    state.runtime.inEpilogue = false;
    state.runtime.epiloguePaused = false;
    audioAdapter.updateEpilogueAudio(0);
    if (typeof document !== 'undefined') document.body.classList.remove('in-epilogue');
    syncLayerInert();
    clear3DHoverChrome();
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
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
      (typeof document !== 'undefined' && document.body.classList.contains('in-epilogue'))
    ) {
      state.runtime.inEpilogue = false;
      state.runtime.epiloguePaused = false;
      if (typeof document !== 'undefined') document.body.classList.remove('in-epilogue');
      syncLayerInert();
      clear3DHoverChrome();
      stageEl.style.opacity = '';
      stageEl.style.pointerEvents = '';
      if (altRulerEl) altRulerEl.style.opacity = '';
      if (stageCaption) stageCaption.style.opacity = '';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '';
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

    const pStart = 0.0;
    syncWindowScroll(0, 260);
    ScrollTrigger.refresh();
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
    camera.position.copy(state.camera.curPos);
    camera.lookAt(state.camera.curLook);

    setActiveTerrace(1, camera.position.z);
    mirrorWater.ancientMirror?.onTerrace1Prepare?.();
    if (!mirrorWater.ancientMirror && !prefersReduced) {
      triggerRipple(mirrorTerrace1, 0.0, -3.5, 0.72, state.camera.simTime);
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
      }
      if (gateLayer) {
        gateLayer.hidden = true;
        gateLayer.style.opacity = '';
      }
      if (typeof document !== 'undefined') document.body.classList.remove('interlude-active');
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
      if (typeof document !== 'undefined') document.body.classList.remove('interlude-active');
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
    epilogueReturnPull = 0;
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
    ensureEpilogueLoaded();
    setSummitTriggerVisible(false);
    ScrollTrigger.refresh();
    const maxS = getTrackMaxScroll();
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    const thresholdY = maxS + Math.max(48, Math.round(winH * 0.14));
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    publishPullCues(now);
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
        epilogueTransitionDir = 'enter';
        state.runtime.epiloguePaused = false;
        if ((window.scrollY || 0) < startY) {
          syncWindowScroll(startY, 180);
        }
        syncEpilogueScrollState(true);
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
            epilogueTransitionDir = null;
            state.route.targetP = 1.0;
            state.route.currentP = 1.0;
            state.route.prevP = 1.0;
            state.route.atmoP = 1.0;
            state.route.jumpTargetP = 1.0;
            syncWindowScroll(destY, 320);
            syncEpilogueScrollState(true);
          },
        });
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
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    preReplayP = state.runtime.entered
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
        if (targetEl?.closest('.paper-drawer, #shichenModal, #epiLightbox')) {
          return;
        }
        if (isModalOpen()) return;
        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 26;
        else if (e.deltaMode === 2) dy *= 240;
        const maxS = getTrackMaxScroll();
        const sy = window.scrollY || window.pageYOffset || 0;
        const epiTop = epilogueSectionEl ? epilogueSectionEl.offsetTop : maxS + window.innerHeight;
        if (state.runtime.inEpilogue) {
          if (sy <= epiTop + 6) {
            if (dy < 0) {
              e.preventDefault();
              if (prefersReduced) {
                scrollFromEpilogueTo3D(0.972, true);
                return;
              }
              epilogueReturnPullAt = now;
              const step =
                Math.min(EPILOGUE_RETURN_PULL_CAP, Math.abs(dy)) / EPILOGUE_RETURN_PULL_PX;
              epilogueReturnPull = THREE.MathUtils.clamp(epilogueReturnPull + step, 0, 1);
              publishPullCues(now);
              if (epilogueReturnPull >= 1) {
                epilogueReturnPull = 0;
                scrollFromEpilogueTo3D(0.972, false);
              }
              return;
            }
            if (dy > 0 && epilogueReturnPull > 0) {
              epilogueReturnPull = 0;
              publishPullCues(now);
            }
          }
          return;
        }
        if (targetEl?.closest('#epilogueSection')) {
          return;
        }
        if (sy > maxS + 4) return;
        cancelEntryGlide();
        cancelScrollTween();
        mirrorWater.ancientMirror?.cancelDemo?.(true);
        if (state.interaction.inspecting) {
          const insRight = targetEl?.closest('.inspect-right');
          if (insRight && insRight.scrollHeight > insRight.clientHeight + 2) return;
          e.preventDefault();
          if (now - state.route.wheelExitGuard > 450 && Math.abs(e.deltaY) > 12) {
            inspectCloseGuardUntil = now + 420;
            closeDrawer();
          }
          return;
        }
        e.preventDefault();
        finishInput(walk.wheel(dy, now));
      },
      { passive: false },
    );
    listen(
      window,
      'touchstart',
      (ev) => {
        const e = ev as TouchEvent;
        finger = null;
        epilogueFinger = null;
        if (!state.runtime.entered) return;
        mirrorWater.ancientMirror?.markUserInteracted?.();
        if (e.touches.length !== 1) return;
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl?.closest('.paper-drawer, #shichenModal, #epiLightbox, #shichenHoldBtn')) {
          return;
        }
        const firstTouch = e.touches[0];
        if (state.runtime.inEpilogue) {
          if (
            firstTouch &&
            !isModalOpen() &&
            !epilogueTransitionTween &&
            !targetEl?.closest('.wcat-stage, .wcat-ruler, .fig-shop-section')
          ) {
            const sy = window.scrollY || window.pageYOffset || 0;
            const epiTop = epilogueSectionEl
              ? epilogueSectionEl.offsetTop
              : getTrackMaxScroll() + window.innerHeight;
            if (sy <= epiTop + 6) {
              epilogueFinger = { y: firstTouch.clientY };
            }
          }
          return;
        }
        if (locked() || targetEl?.closest('#epilogueSection')) {
          return;
        }
        cancelEntryGlide();
        cancelScrollTween();
        if (firstTouch && (state.route.currentP >= 0.81 || state.route.targetP >= VIEW)) {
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
        if (
          epilogueFinger &&
          state.runtime.inEpilogue &&
          !isModalOpen() &&
          e.touches.length === 1
        ) {
          const firstTouch = e.touches[0];
          if (!firstTouch) return;
          const pullDy = firstTouch.clientY - epilogueFinger.y;
          if (pullDy < -4) {
            epilogueFinger = null;
            epilogueReturnPull = 0;
            publishPullCues(typeof performance !== 'undefined' ? performance.now() : Date.now());
            return;
          }
          if (pullDy > 4 && e.cancelable) {
            e.preventDefault();
            epilogueFinger.y = firstTouch.clientY;
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            epilogueReturnPullAt = now;
            const step = Math.min(pullDy, 56) / Math.max(120, window.innerHeight * 0.24);
            epilogueReturnPull = THREE.MathUtils.clamp(epilogueReturnPull + step, 0, 1);
            publishPullCues(now);
            if (epilogueReturnPull >= 1) {
              epilogueFinger = null;
              epilogueReturnPull = 0;
              scrollFromEpilogueTo3D(0.972, false);
            }
          }
          return;
        }
        if (!finger || locked() || e.touches.length !== 1 || !e.cancelable) return;
        const firstTouch = e.touches[0];
        if (!firstTouch) return;
        e.preventDefault();
        const y = firstTouch.clientY;
        const dy = finger.y - y;
        if (Math.abs(dy) < (finger.fresh ? 5 : 1)) return;
        finger.y = y;
        const fresh = finger.fresh;
        finger.fresh = false;
        const d = dy / Math.max(1, window.innerHeight);
        const local = state.route.currentP >= VIEW && !(state.route.currentP === VIEW && d < 0);
        finishInput(walk.drive(d * (local ? 0.036 : 0.092), fresh));
      },
      { passive: false },
    );
    for (const eventName of ['touchend', 'touchcancel']) {
      listen(
        window,
        eventName,
        () => {
          finger = null;
          epilogueFinger = null;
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
        if (holding()) {
          syncTarget();
          return;
        }
        if (!state.runtime.inEpilogue && self.progress > VIEW && state.route.currentP >= VIEW) {
          syncTarget();
          return;
        }
        if (!state.runtime.inEpilogue) state.route.targetP = Math.min(VIEW, self.progress);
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
      document.documentElement.style.removeProperty('--epilogue-pull');
      document.documentElement.style.removeProperty('--epilogue-return-pull');
      document.body.classList.remove('epilogue-pulling', 'epilogue-returning');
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
    restore3DFromEpilogue,
    reveal3DTerrace1,
    startPortalToInterlude,
    replayInterlude,
    enterExperience,
    dispose,
  };
}
