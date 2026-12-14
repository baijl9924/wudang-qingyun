/**
 * Wudang Qingyun — Unified Spatial Web Audio Engine.
 * Composes typed internal collaborators (context, graph, sfx, ecology) behind
 * a clean factory (`createSpatialAudioEngine`) without prototype mixins or `this._*` fields.
 */
import { computeRouteAudioState, sampleRoute } from '../../topography';
import {
  EPS_FLOOR,
  MASTER_NOMINAL_GAIN,
  MUSIC_TRACK_KEYS,
  PENTATONIC_RATES,
  applyZeroDeadAirGuard,
  clamp,
  computePanFrom3D,
  computePrologueMixCurve,
  computeScene3DMixWeights,
  getRetainedMusicBuffers,
  lerp,
} from './constants';
import {
  cancelPendingCues,
  clearPrologueWarmTimer,
  createAudioEngineState,
  getNowMs,
  isContextPaused,
  resetRuntimeStateOnDispose,
  type AudioEngineInternalState,
} from './context';
import {
  playBambooXiaoNote,
  playCraneCall,
  playFeishuChirp,
  playGuqinPhrase,
  playSummitCloudBreakClimax,
  playZixiaoRevealChord,
  tickMountainEcology,
} from './ecology';
import {
  connectLoopChain,
  createPanner,
  disconnectLoopEntry,
  duckMusic,
  ensureContext,
  holdParam,
  isStereoPanner,
  loadBuffer,
  loadBuffers,
  resumeIfNeeded,
  setAltitudeAcoustics,
  setInspectDucking,
  setSmoothParam,
  unlockFromGesture,
} from './graph';
import {
  ensureTactileFoley,
  playCelestialSubBreath,
  playDaoistQing,
  playIncenseCrackle,
  playPaperFlip,
  playSampleOneShot,
  playSealStamp,
  playSilkWindSwish,
  playTempleBell,
  playWaterDropChime,
  playWoodMortise,
  releaseSealCharge,
  startSealCharge,
  updateSealCharge,
} from './sfx';
import type {
  AudioBufferLike,
  AudioCameraLike,
  AudioDiagnostics,
  AudioTrackKey,
  CreateSpatialAudioEngineOptions,
  EndPrologueOptions,
  EnsureActStemsOptions,
  EnsureMidTracksOptions,
  LoopEntry,
  MusicTrackKey,
  Scene3DMixInput,
  SceneMode,
  SpatialAudioEngine,
  StartPrologueOptions,
  StartScene3DOptions,
} from './types';

type WindowWithAudioDiagnostics = Window & {
  __WUDANG_AUDIO__?: {
    readonly getDiagnostics: () => AudioDiagnostics;
  };
};

function ensureLoop(
  state: AudioEngineInternalState,
  key: AudioTrackKey,
  initialGain = EPS_FLOOR,
): LoopEntry | null {
  if (!state.ctx || !state.buffers[key]) return state.loops[key] ?? null;
  const existing = state.loops[key];
  if (existing) return existing;

  try {
    const ctx = state.ctx;
    const buf = state.buffers[key];
    if (!buf || !state.nodes.musicBus || !state.nodes.ambienceBus) return null;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0.0;
    src.loopEnd = buf.duration;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(EPS_FLOOR, initialGain), ctx.currentTime);

    const { panner, filter, hallLpf } = connectLoopChain({
      ctx,
      key,
      src,
      gain,
      createPanner: (pan) => createPanner(state, pan),
      musicBus: state.nodes.musicBus,
      ambienceBus: state.nodes.ambienceBus,
    });

    src.start(0, 0);
    const genId = (state.loopGen[key] ?? 0) + 1;
    state.loopGen[key] = genId;
    const entry: LoopEntry = {
      key,
      genId,
      src,
      gain,
      panner,
      filter,
      hallLpf,
      cleanedUp: false,
    };
    state.loops[key] = entry;
    return entry;
  } catch {
    return null;
  }
}

const retainedScratch = new Set<MusicTrackKey>();

function releaseMusicBuffer(state: AudioEngineInternalState, key: MusicTrackKey): void {
  if (state.loops[key]) return;
  const ctrl = state.loadAbortControllers[key];
  if (ctrl) {
    try {
      ctrl.abort();
    } catch {
      // Ignore abort errors
    }
    delete state.loadAbortControllers[key];
  }
  const hadEntry = Boolean(state.buffers[key] || state.loadPromises[key]);
  delete state.buffers[key];
  delete state.loadPromises[key];
  if (!hadEntry) return;
  if (key === 'act23') {
    state.midRequested = false;
    state.midRetryAfter = 0;
  } else if (key === 'act3') {
    state.act3Requested = false;
    state.act3RetryAfter = 0;
  } else if (key === 'act4') {
    state.summitRequested = false;
    state.summitRetryAfter = 0;
  }
}

function evictDistantMusicBuffers(state: AudioEngineInternalState): void {
  const retained = getRetainedMusicBuffers(
    state.sceneMode,
    state.currentProgress,
    state.targetMusicKey,
    state.preloadProgress,
    retainedScratch,
  );
  for (const key of MUSIC_TRACK_KEYS) {
    if (!retained.has(key) && !state.loops[key]) {
      releaseMusicBuffer(state, key);
    }
  }
}

function stopLoop(state: AudioEngineInternalState, key: AudioTrackKey, fadeSec = 0.6): void {
  const entry = state.loops[key];
  if (!entry || !state.ctx) return;
  const stopGen = entry.genId;
  state.loopGen[key] = (state.loopGen[key] ?? 0) + 1;
  delete state.loops[key];
  state.paramState.delete(`loop:${key}`);
  state.paramState.delete(`filter:${key}`);
  state.paramState.delete(`lpf:${key}`);
  state.paramState.delete(`pan:${key}`);

  if (fadeSec <= 0) {
    disconnectLoopEntry(entry, true);
    evictDistantMusicBuffers(state);
    return;
  }

  const now = state.ctx.currentTime;
  const stopAt = now + Math.max(0.06, fadeSec) + 0.04;
  try {
    holdParam(entry.gain.gain, now);
    entry.gain.gain.linearRampToValueAtTime(0.0, stopAt - 0.02);
  } catch {
    // Ignore AudioParam ramp errors
  }

  const cleanup = () => {
    if (entry.cleanedUp) return;
    entry.cleanedUp = true;
    const current = state.loops[key];
    if (current && current.genId !== stopGen && current.src === entry.src) {
      return;
    }
    if (current === entry) {
      delete state.loops[key];
    }
    disconnectLoopEntry(entry, false);
    evictDistantMusicBuffers(state);
  };

  try {
    entry.src.onended = cleanup;
    entry.src.stop(stopAt);
    return;
  } catch {
    // Fall through to immediate cleanup if stop fails
  }
  cleanup();
}

function handleVisibilityChange(state: AudioEngineInternalState): void {
  if (typeof document === 'undefined' || !state.ctx) return;
  if (document.hidden) {
    if (state.ctx.state === 'running') {
      state.wasRunningBeforeHidden = true;
      try {
        if (state.nodes.masterGain) {
          const now = state.ctx.currentTime;
          holdParam(state.nodes.masterGain.gain, now);
          state.nodes.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.07);
        }
        if (state.visSuspendTimer !== null) {
          clearTimeout(state.visSuspendTimer);
        }
        state.visSuspendTimer = setTimeout(() => {
          state.visSuspendTimer = null;
          if (document.hidden && state.ctx && state.ctx.state === 'running') {
            state.ctx.suspend().catch(() => {});
          }
        }, 90);
      } catch {
        // Ignore visibility suspend errors
      }
    }
  } else {
    if (state.visSuspendTimer !== null) {
      clearTimeout(state.visSuspendTimer);
      state.visSuspendTimer = null;
    }
    const ctxPaused = isContextPaused(state.ctx);
    const shouldResume = state.soundOn && (state.wasRunningBeforeHidden || ctxPaused);
    state.wasRunningBeforeHidden = false;
    if (shouldResume) {
      try {
        if (state.nodes.masterGain) {
          const now = state.ctx.currentTime;
          holdParam(state.nodes.masterGain.gain, now);
          if (ctxPaused) {
            state.nodes.masterGain.gain.setValueAtTime(EPS_FLOOR, now);
          }
          state.nodes.masterGain.gain.setTargetAtTime(MASTER_NOMINAL_GAIN, now, 0.08);
        }
        state.ctx.resume().catch(() => {});
      } catch {
        // Ignore visibility resume errors
      }
    }
  }
}

export function createSpatialAudioEngine(
  options: CreateSpatialAudioEngineOptions = {},
): SpatialAudioEngine {
  const state = createAudioEngineState(options);

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    const onVis = () => handleVisibilityChange(state);
    state.onVisibilityChange = onVis;
    document.addEventListener('visibilitychange', onVis);
    state.visibilityAttached = true;
  }

  async function setSoundEnabled(on: boolean, fadeSec = 0.35): Promise<boolean> {
    state.soundOn = Boolean(on);
    if (state.muteSuspendTimer !== null) {
      clearTimeout(state.muteSuspendTimer);
      state.muteSuspendTimer = null;
    }
    if (!state.soundOn) {
      cancelPendingCues(state, { stopActiveVoices: true });
      clearPrologueWarmTimer(state);
    }
    if (!state.ctx) {
      if (state.soundOn) ensureContext(state);
      else return false;
    }
    if (!state.ctx || !state.nodes.masterGain) return state.soundOn;
    if (state.soundOn) await resumeIfNeeded(state);
    if (!state.ctx || !state.nodes.masterGain) return state.soundOn;

    const now = state.ctx.currentTime;
    const target = state.soundOn ? MASTER_NOMINAL_GAIN : EPS_FLOOR;
    holdParam(state.nodes.masterGain.gain, now);
    state.nodes.masterGain.gain.setTargetAtTime(target, now, Math.max(0.06, fadeSec * 0.38));
    state.paramState.set('master', { val: target, ts: getNowMs() });

    if (!state.soundOn) {
      if (state.sealCharge) {
        releaseSealCharge(state, { completed: false, immediate: true });
      }
      if (state.muteSuspendTimer !== null) {
        clearTimeout(state.muteSuspendTimer);
        state.muteSuspendTimer = null;
      }
      state.muteSuspendTimer = setTimeout(
        () => {
          state.muteSuspendTimer = null;
          if (!state.soundOn && state.ctx && state.ctx.state === 'running') {
            try {
              state.ctx.suspend().catch(() => {});
            } catch {
              // Ignore suspend errors
            }
          }
        },
        Math.round((Math.max(0, fadeSec) + 0.16) * 1000),
      );
    }
    return state.soundOn;
  }

  function ensurePrologueLoaded(): Promise<(AudioBufferLike | null)[]> {
    return loadBuffers(state, ['prologue', 'stream', 'qing', 'bell']);
  }

  async function startPrologue({
    withSound = true,
    playWelcomeQing = true,
  }: StartPrologueOptions = {}): Promise<void> {
    cancelPendingCues(state, { stopActiveVoices: true });
    clearPrologueWarmTimer(state);
    state.sceneMode = 'prologue';
    state.targetMusicKey = 'prologue';
    state.actSwitchGen += 1;
    const switchGen = state.actSwitchGen;
    if (!withSound) {
      await setSoundEnabled(false, 0.25);
      for (const k of Object.keys(state.loops) as AudioTrackKey[]) {
        stopLoop(state, k, 0.25);
      }
      return;
    }
    ensureContext(state);
    setInspectDucking(state, false);
    await setSoundEnabled(true, 0.75);
    setAltitudeAcoustics(state, 600);

    await ensurePrologueLoaded();
    if (!state.soundOn || state.sceneMode !== 'prologue' || switchGen !== state.actSwitchGen) {
      return;
    }

    for (const k of ['act1', 'act23', 'act3', 'act4'] as const) {
      const loop = state.loops[k];
      if (loop) {
        setSmoothParam(state, `loop:${k}`, loop.gain.gain, EPS_FLOOR, 0.35, 0.001, true);
      }
    }

    const pLoop = ensureLoop(state, 'prologue', EPS_FLOOR);
    const sLoop = ensureLoop(state, 'stream', EPS_FLOOR);
    if (pLoop) setSmoothParam(state, 'loop:prologue', pLoop.gain.gain, 0.62, 0.45, 0.001, true);
    if (sLoop) {
      setSmoothParam(
        state,
        'loop:stream',
        sLoop.gain.gain,
        playWelcomeQing ? 0.14 : EPS_FLOOR,
        0.45,
        0.001,
        true,
      );
    }

    if (state.buffers.wind) {
      const wLoop = ensureLoop(state, 'wind', EPS_FLOOR);
      if (wLoop) setSmoothParam(state, 'loop:wind', wLoop.gain.gain, 0.04, 0.45, 0.001, true);
    }

    if (playWelcomeQing) {
      playDaoistQing(state, { gain: 0.24, rate: PENTATONIC_RATES.QING_G4, pan: 0.08 });
    }
  }

  async function ensurePrologueWind(): Promise<void> {
    await loadBuffer(state, 'wind');
    if (!state.soundOn || state.sceneMode !== 'prologue') return;
    ensureLoop(state, 'wind', EPS_FLOOR);
    clearPrologueWarmTimer(state);
    state.prologueWarmTimer = setTimeout(() => {
      state.prologueWarmTimer = null;
      if (state.ctx && state.soundOn && state.sceneMode === 'prologue' && !state.buffers.act1) {
        loadBuffer(state, 'act1');
      }
    }, 1800);
  }

  function updatePrologueMix(pos: number, dissolveStart = 3.0, maxPos = 3.45): void {
    if (!state.ctx || state.sceneMode !== 'prologue') return;
    const { alt, wTheme, wStream, wWind } = computePrologueMixCurve(pos, dissolveStart, maxPos);
    setAltitudeAcoustics(state, alt);
    if (state.loops.prologue) {
      setSmoothParam(
        state,
        'loop:prologue',
        state.loops.prologue.gain.gain,
        Math.max(EPS_FLOOR, wTheme),
        0.3,
        0.003,
      );
    }
    if (wStream > 0.008 && !state.loops.stream) {
      if (state.buffers.stream) {
        ensureLoop(state, 'stream', EPS_FLOOR);
      } else if (!state.streamRequested) {
        state.streamRequested = true;
        loadBuffer(state, 'stream').then((b) => {
          state.streamRequested = false;
          if (
            b &&
            state.ctx &&
            state.soundOn &&
            state.sceneMode === 'prologue' &&
            !state.loops.stream
          ) {
            ensureLoop(state, 'stream', EPS_FLOOR);
          }
        });
      }
    }
    if (state.loops.stream) {
      setSmoothParam(
        state,
        'loop:stream',
        state.loops.stream.gain.gain,
        Math.max(EPS_FLOOR, wStream),
        0.3,
        0.002,
      );
    }
    if (state.loops.wind) {
      setSmoothParam(
        state,
        'loop:wind',
        state.loops.wind.gain.gain,
        Math.max(EPS_FLOOR, wWind),
        0.3,
        0.002,
      );
    }
  }

  function endPrologue({ fadeSec = 0.85, keepStream = true }: EndPrologueOptions = {}): void {
    cancelPendingCues(state, { stopActiveVoices: true });
    clearPrologueWarmTimer(state);
    if (state.sceneMode === 'prologue') state.sceneMode = 'scene3d';
    if (state.targetMusicKey === 'prologue') state.targetMusicKey = 'act1';
    if (state.loops.prologue) stopLoop(state, 'prologue', fadeSec);
    if ((!keepStream || !state.soundOn) && state.loops.stream) stopLoop(state, 'stream', fadeSec);
    if (!state.soundOn && state.loops.wind) stopLoop(state, 'wind', fadeSec);
    evictDistantMusicBuffers(state);
  }

  function ensureMidTracks({
    inEpilogue = false,
    epilogueFrac = 0,
  }: EnsureMidTracksOptions = {}): Promise<(AudioBufferLike | null)[]> | void {
    if (!state.ctx || !state.soundOn) return;
    const epilogueNow = inEpilogue || state.sceneMode === 'epilogue';
    const summitHolding =
      !epilogueNow && (state.currentProgress >= 0.8 || state.targetMusicKey === 'act4');
    const needAct23 =
      epilogueNow ||
      (!summitHolding && state.currentProgress <= 0.71) ||
      (!state.loops.act3 && !state.loops.act4);
    if (state.buffers.act23 && (epilogueNow || state.buffers.wind)) {
      if (needAct23) ensureLoop(state, 'act23', EPS_FLOOR);
      if (!epilogueNow) ensureLoop(state, 'wind', EPS_FLOOR);
      return;
    }
    const nowMs = getNowMs();
    if (state.midRequested || nowMs < state.midRetryAfter) return;
    state.midRequested = true;
    const reqGen = state.actSwitchGen;
    return loadBuffers(state, ['act23', 'wind']).then((loaded) => {
      if (!state.ctx) return loaded;
      if (!state.buffers.act23 || !state.buffers.wind) {
        state.midRequested = false;
        state.midRetryAfter = getNowMs() + 4000;
      }
      if (!state.soundOn || (state.sceneMode !== 'scene3d' && state.sceneMode !== 'epilogue')) {
        return loaded;
      }
      const nowEpi =
        state.sceneMode === 'epilogue' || (inEpilogue && reqGen === state.actSwitchGen);
      const nowSummitHold =
        !nowEpi && (state.currentProgress >= 0.8 || state.targetMusicKey === 'act4');
      const nowNeedAct23 =
        nowEpi ||
        (!nowSummitHold && state.currentProgress <= 0.71) ||
        (!state.loops.act3 && !state.loops.act4);
      if (nowNeedAct23 && state.buffers.act23) ensureLoop(state, 'act23', EPS_FLOOR);
      if (!nowEpi && state.buffers.wind) ensureLoop(state, 'wind', EPS_FLOOR);
      if (nowEpi) {
        updateEpilogueMix(Math.max(0.5, state.lastEpilogueFrac || epilogueFrac));
      } else if (state.sceneMode === 'scene3d' && state.lastMixArgs) {
        updateScene3DMix(state.lastMixArgs);
      }
      return loaded;
    });
  }

  function ensureActTrack(
    key: 'act3' | 'act4',
    syncMinP: number,
    asyncMinP: number,
    blockAtSummit: boolean,
  ): Promise<AudioBufferLike | null> | void {
    if (!state.ctx || !state.soundOn) return;
    const isSummitHeld = () =>
      blockAtSummit && (state.currentProgress >= 0.8 || state.targetMusicKey === 'act4');
    if (state.buffers[key]) {
      if (
        !isSummitHeld() &&
        state.sceneMode === 'scene3d' &&
        state.currentProgress >= syncMinP &&
        !state.loops[key]
      ) {
        ensureLoop(state, key, EPS_FLOOR);
      }
      return;
    }
    const nowMs = getNowMs();
    const alreadyRequested = key === 'act3' ? state.act3Requested : state.summitRequested;
    const retryAfter = key === 'act3' ? state.act3RetryAfter : state.summitRetryAfter;
    if (alreadyRequested || nowMs < retryAfter) return;

    if (key === 'act3') state.act3Requested = true;
    else state.summitRequested = true;

    const reqGen = state.actSwitchGen;
    return loadBuffer(state, key).then((buf) => {
      if (!state.ctx) return buf;
      if (!buf) {
        if (key === 'act3') {
          state.act3Requested = false;
          state.act3RetryAfter = getNowMs() + 4000;
        } else {
          state.summitRequested = false;
          state.summitRetryAfter = getNowMs() + 4000;
        }
        return null;
      }
      if (!state.soundOn) return buf;
      if (
        !isSummitHeld() &&
        state.sceneMode === 'scene3d' &&
        state.currentProgress >= asyncMinP &&
        reqGen === state.actSwitchGen
      ) {
        ensureLoop(state, key, EPS_FLOOR);
        if (state.lastMixArgs) updateScene3DMix(state.lastMixArgs);
      }
      return buf;
    });
  }

  function ensureAct1Track(): void {
    if (!state.ctx || !state.soundOn || state.sceneMode !== 'scene3d') return;
    if (state.buffers.act1) {
      if (state.currentProgress < 0.38 && !state.loops.act1) {
        ensureLoop(state, 'act1', EPS_FLOOR);
      }
      return;
    }
    // act1 is the only primary stem without an ensure*/retry path: if its
    // landing fetch fails transiently, targetMusicKey already equals the
    // desired primary, so no later mix frame would ever retry and Act 1
    // stays music-silent until the visitor scrolls away or toggles sound.
    // Retry on later mix frames with the same 4s cooldown as act3/act4.
    if (state.loadPromises.act1 || getNowMs() < state.act1RetryAfter) return;
    void loadBuffer(state, 'act1').then((buf) => {
      if (!buf) {
        if (state.ctx) state.act1RetryAfter = getNowMs() + 4000;
        return;
      }
      if (
        !state.ctx ||
        !state.soundOn ||
        state.sceneMode !== 'scene3d' ||
        state.currentProgress >= 0.38 ||
        state.loops.act1
      ) {
        return;
      }
      ensureLoop(state, 'act1', EPS_FLOOR);
      if (state.lastMixArgs) updateScene3DMix(state.lastMixArgs);
    });
  }

  function ensureAct3Track(): Promise<AudioBufferLike | null> | void {
    return ensureActTrack('act3', 0.5, 0.48, true);
  }

  function ensureSummitTrack(): Promise<AudioBufferLike | null> | void {
    return ensureActTrack('act4', 0.72, 0.72, false);
  }

  async function ensureActStems(
    stemOpts?: EnsureActStemsOptions,
  ): Promise<(AudioBufferLike | null)[]> {
    if (
      !stemOpts ||
      (stemOpts.currentP === undefined && stemOpts.progress === undefined && !stemOpts.inEpilogue)
    ) {
      return loadBuffers(state, ['act1', 'act23', 'act3', 'act4']);
    }
    const progress = stemOpts.currentP ?? stemOpts.progress ?? state.currentProgress;
    const inEpilogue = Boolean(stemOpts.inEpilogue || state.sceneMode === 'epilogue');
    const atSummitDirectly = !inEpilogue && progress >= 0.8;
    const tasks: Promise<unknown>[] = [];

    if ((progress >= 0.16 && !atSummitDirectly) || inEpilogue) {
      const midTask = ensureMidTracks({
        inEpilogue,
        epilogueFrac: stemOpts.epilogueFrac ?? state.lastEpilogueFrac,
      });
      if (midTask) tasks.push(midTask);
    }
    if (progress >= 0.38 && !atSummitDirectly) {
      const act3Task = ensureAct3Track();
      if (act3Task) tasks.push(act3Task);
    }
    if (progress >= 0.6 || inEpilogue) {
      const summitTask = ensureSummitTrack();
      if (summitTask) tasks.push(summitTask);
    }
    await Promise.all(tasks);
    return (['act1', 'act23', 'act3', 'act4'] as const).map((k) => state.buffers[k] ?? null);
  }

  async function startScene3D({
    fadeSec = 1.4,
    playEntryBell = true,
    currentP = 0,
    inEpilogue = false,
  }: StartScene3DOptions = {}): Promise<void> {
    cancelPendingCues(state, { stopActiveVoices: true });
    state.sceneMode = inEpilogue ? 'epilogue' : 'scene3d';
    state.currentProgress = currentP;
    if (state.lastMixArgs && Math.abs(state.lastMixArgs.currentP - currentP) > 0.05) {
      state.lastMixArgs = null;
    }
    state.bootstrappingScene3D = true;
    state.actSwitchGen += 1;
    const switchGen = state.actSwitchGen;
    const resolvedMusicKey: MusicTrackKey = inEpilogue
      ? currentP >= 0.76
        ? 'act4'
        : 'act23'
      : currentP >= 0.75
        ? 'act4'
        : currentP >= 0.58
          ? 'act3'
          : currentP >= 0.4
            ? 'act23'
            : 'act1';
    state.targetMusicKey = resolvedMusicKey;

    try {
      ensureContext(state);
      await setSoundEnabled(true, fadeSec);
      if (
        !state.soundOn ||
        !state.ctx ||
        switchGen !== state.actSwitchGen ||
        (state.sceneMode !== 'scene3d' && state.sceneMode !== 'epilogue')
      ) {
        return;
      }

      const primaryMusic = resolvedMusicKey;
      const primaryAmb: AudioTrackKey | null = inEpilogue
        ? null
        : currentP >= 0.45
          ? 'wind'
          : 'stream';
      await loadBuffers(
        state,
        primaryAmb ? [primaryMusic, primaryAmb, 'bell', 'qing'] : [primaryMusic, 'bell', 'qing'],
      );
      if (
        !state.soundOn ||
        !state.ctx ||
        switchGen !== state.actSwitchGen ||
        (state.sceneMode !== 'scene3d' && state.sceneMode !== 'epilogue')
      ) {
        return;
      }

      const mainLoop = ensureLoop(state, primaryMusic, EPS_FLOOR);
      const ambLoop = primaryAmb ? ensureLoop(state, primaryAmb, EPS_FLOOR) : null;

      if (state.loops.prologue) stopLoop(state, 'prologue', Math.max(0.8, fadeSec));
      if ((inEpilogue || currentP >= 0.45) && state.loops.stream) {
        stopLoop(state, 'stream', Math.min(0.6, fadeSec));
      }
      evictDistantMusicBuffers(state);

      if (mainLoop) {
        setSmoothParam(
          state,
          `loop:${primaryMusic}`,
          mainLoop.gain.gain,
          inEpilogue ? 0.36 : 0.62,
          0.55,
          0.001,
          true,
        );
      }
      if (ambLoop && primaryAmb) {
        setSmoothParam(
          state,
          `loop:${primaryAmb}`,
          ambLoop.gain.gain,
          inEpilogue ? EPS_FLOOR : 0.14,
          0.5,
          0.001,
          true,
        );
      }
      if (playEntryBell && !inEpilogue) {
        playDaoistQing(state, { gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: -0.06 });
      }

      ensureTactileFoley(state);
    } finally {
      if (switchGen === state.actSwitchGen) state.bootstrappingScene3D = false;
    }

    if (state.sceneMode === 'scene3d' && state.lastMixArgs && state.soundOn) {
      updateScene3DMix(state.lastMixArgs);
    } else if (state.sceneMode === 'epilogue' && state.soundOn) {
      updateEpilogueMix(Math.max(0.5, state.lastEpilogueFrac || 1));
    }
  }

  function updateScene3DMix(input: Scene3DMixInput): void {
    const currentP = input.currentP;
    const needsRouteDefaults =
      input.morningMix === undefined ||
      input.nanyanEnter === undefined ||
      input.nanyanMix === undefined ||
      input.mistGateMix === undefined ||
      input.summitMix === undefined ||
      input.windScale === undefined;
    const routeDefaults = needsRouteDefaults ? computeRouteAudioState(currentP) : null;
    const altitudeM = input.altitudeM ?? sampleRoute(currentP).alt;
    const morningMix = input.morningMix ?? routeDefaults!.morningMix;
    const nanyanEnter = input.nanyanEnter ?? routeDefaults!.nanyanEnter;
    const nanyanMix = input.nanyanMix ?? routeDefaults!.nanyanMix;
    const mistGateMix = input.mistGateMix ?? routeDefaults!.mistGateMix;
    const summitMix = input.summitMix ?? routeDefaults!.summitMix;
    const hallInteriorMix = input.hallInteriorMix ?? 0;
    const windScale = input.windScale ?? routeDefaults!.windScale;
    const elapsedSec = input.elapsedSec ?? 0;

    state.currentProgress = currentP;
    state.preloadProgress = input.preloadP ?? currentP;
    state.lastMixArgs = {
      currentP,
      // Keep the lookahead target so internal replays of this mix (async stem
      // completions) retain the same preload set instead of evicting/aborting
      // the in-flight lookahead fetch they were meant to protect.
      preloadP: input.preloadP,
      altitudeM,
      morningMix,
      nanyanEnter,
      nanyanMix,
      mistGateMix,
      summitMix,
      hallInteriorMix,
      windScale,
      elapsedSec,
    };
    if (!state.ctx || !state.soundOn) return;
    const modeChanged = state.sceneMode !== 'scene3d';
    state.sceneMode = 'scene3d';

    if (!state.bootstrappingScene3D) {
      if (currentP >= 0.2 && currentP < 0.65) ensureMidTracks({ inEpilogue: false });
      if (currentP >= 0.48 && currentP < 0.8) ensureAct3Track();
      if (currentP >= 0.65) ensureSummitTrack();
    }

    const hasAct3 = Boolean(state.buffers.act3 || state.loops.act3);
    const { hallMix, wAct1, wAct23, wAct3, wAct4, desiredPrimary, wStream, wWind } =
      computeScene3DMixWeights({
        currentP,
        morningMix,
        nanyanEnter,
        nanyanMix,
        mistGateMix,
        summitMix,
        hallInteriorMix,
        hasAct3,
        windScale,
      });

    setAltitudeAcoustics(state, altitudeM, hallMix);

    if (!state.bootstrappingScene3D && (modeChanged || desiredPrimary !== state.targetMusicKey)) {
      state.targetMusicKey = desiredPrimary;
      state.actSwitchGen += 1;
      const switchGen = state.actSwitchGen;
      if (!state.loops[desiredPrimary]) {
        loadBuffer(state, desiredPrimary).then((buf) => {
          if (
            !buf ||
            !state.ctx ||
            !state.soundOn ||
            switchGen !== state.actSwitchGen ||
            state.sceneMode !== 'scene3d'
          ) {
            return;
          }
          if (desiredPrimary === 'act4' && state.currentProgress < 0.7) return;
          if (desiredPrimary === 'act3' && state.currentProgress < 0.48) return;
          ensureLoop(state, desiredPrimary, EPS_FLOOR);
          if (state.lastMixArgs) updateScene3DMix(state.lastMixArgs);
        });
      }
    }

    if (!state.bootstrappingScene3D && desiredPrimary === 'act1' && !state.loops.act1) {
      ensureAct1Track();
    }

    if (
      !state.bootstrappingScene3D &&
      currentP >= 0.5 &&
      currentP < 0.75 &&
      state.buffers.act3 &&
      !state.loops.act3
    ) {
      ensureLoop(state, 'act3', EPS_FLOOR);
    } else if (currentP < 0.38 && state.loops.act3 && (state.loops.act1 || state.loops.act23)) {
      stopLoop(state, 'act3', 0.9);
    }

    if (
      !state.bootstrappingScene3D &&
      currentP >= 0.72 &&
      state.buffers.act4 &&
      !state.loops.act4
    ) {
      ensureLoop(state, 'act4', EPS_FLOOR);
    } else if (
      currentP < 0.5 &&
      state.loops.act4 &&
      (state.loops[desiredPrimary] || state.loops.act1 || state.loops.act23 || state.loops.act3)
    ) {
      stopLoop(state, 'act4', 0.9);
    }

    const { outAct1, outAct23, outAct3, outAct4, prologueFallback } = applyZeroDeadAirGuard({
      loops: state.loops,
      desiredPrimary,
      wAct1,
      wAct23,
      wAct3,
      wAct4,
    });
    if (prologueFallback !== null && state.loops.prologue) {
      setSmoothParam(
        state,
        'loop:prologue',
        state.loops.prologue.gain.gain,
        prologueFallback,
        0.35,
        0.003,
      );
    }

    if (
      currentP > 0.48 &&
      state.loops.act1 &&
      outAct1 <= 0.004 &&
      (state.loops.act23 || state.loops.act3 || state.loops.act4)
    ) {
      stopLoop(state, 'act1', 0.8);
    }
    if (
      currentP > 0.66 &&
      state.loops.act23 &&
      outAct23 <= 0.004 &&
      (state.loops.act3 || state.loops.act4)
    ) {
      stopLoop(state, 'act23', 0.8);
    }
    if (currentP >= 0.86 && state.loops.act3 && outAct3 <= 0.004 && state.loops.act4) {
      stopLoop(state, 'act3', 0.8);
    }
    evictDistantMusicBuffers(state);

    if (state.loops.act1) {
      setSmoothParam(
        state,
        'loop:act1',
        state.loops.act1.gain.gain,
        Math.max(EPS_FLOOR, outAct1),
        0.45,
        0.003,
      );
    }
    if (state.loops.act23) {
      setSmoothParam(
        state,
        'loop:act23',
        state.loops.act23.gain.gain,
        Math.max(EPS_FLOOR, outAct23),
        0.45,
        0.003,
      );
      if (state.loops.act23.filter) {
        const outdoorCut = lerp(13200, 15800, clamp(nanyanEnter, 0, 1));
        setSmoothParam(
          state,
          'filter:act23',
          state.loops.act23.filter.frequency,
          lerp(outdoorCut, 6800, hallMix),
          0.45,
          120,
        );
      }
    }
    if (state.loops.act3) {
      setSmoothParam(
        state,
        'loop:act3',
        state.loops.act3.gain.gain,
        Math.max(EPS_FLOOR, outAct3),
        0.45,
        0.003,
      );
      if (state.loops.act3.filter) {
        setSmoothParam(
          state,
          'filter:act3',
          state.loops.act3.filter.frequency,
          lerp(14800, 17200, clamp(nanyanMix, 0, 1)),
          0.45,
          120,
        );
      }
    }
    if (state.loops.act4) {
      setSmoothParam(
        state,
        'loop:act4',
        state.loops.act4.gain.gain,
        Math.max(EPS_FLOOR, outAct4),
        0.45,
        0.003,
      );
    }

    const ensureAmb = (k: 'stream' | 'wind', w: number) => {
      if (state.bootstrappingScene3D || w <= 0.008 || state.loops[k]) return;
      if (state.buffers[k]) {
        ensureLoop(state, k, EPS_FLOOR);
        return;
      }
      const alreadyReq = k === 'stream' ? state.streamRequested : state.windRequested;
      if (alreadyReq) return;
      if (k === 'stream') state.streamRequested = true;
      else state.windRequested = true;
      loadBuffer(state, k).then((b) => {
        if (k === 'stream') state.streamRequested = false;
        else state.windRequested = false;
        if (b && state.ctx && state.soundOn && state.sceneMode === 'scene3d' && !state.loops[k]) {
          ensureLoop(state, k, EPS_FLOOR);
        }
      });
    };
    ensureAmb('stream', wStream);
    ensureAmb('wind', wWind);

    if (state.loops.stream) {
      setSmoothParam(
        state,
        'loop:stream',
        state.loops.stream.gain.gain,
        Math.max(EPS_FLOOR, wStream),
        0.4,
        0.002,
      );
      if (isStereoPanner(state.loops.stream.panner)) {
        setSmoothParam(
          state,
          'pan:stream',
          state.loops.stream.panner.pan,
          -0.34 + Math.sin(currentP * Math.PI * 3.0) * 0.12,
          0.45,
          0.015,
        );
      }
    }
    if (state.loops.wind) {
      setSmoothParam(
        state,
        'loop:wind',
        state.loops.wind.gain.gain,
        Math.max(EPS_FLOOR, wWind),
        0.4,
        0.002,
      );
      if (isStereoPanner(state.loops.wind.panner)) {
        setSmoothParam(
          state,
          'pan:wind',
          state.loops.wind.panner.pan,
          Math.sin(elapsedSec * 0.16) * 0.28,
          0.65,
          0.02,
        );
      }
      if (state.loops.wind.filter) {
        setSmoothParam(
          state,
          'filter:wind',
          state.loops.wind.filter.gain,
          lerp(-2.2, 0.2, clamp((altitudeM - 700) / 900, 0, 1)),
          0.65,
          0.15,
        );
      }
      if (state.loops.wind.hallLpf) {
        setSmoothParam(
          state,
          'lpf:wind',
          state.loops.wind.hallLpf.frequency,
          lerp(14000, 520, hallMix),
          0.35,
          60,
        );
      }
    }

    tickMountainEcology(state, { elapsedSec, altitudeM, hallMix, currentP });
  }

  function updateEpilogueMix(frac: number): void {
    state.lastEpilogueFrac = frac;
    if (frac > 0 && state.sceneMode !== 'epilogue') {
      cancelPendingCues(state, { stopActiveVoices: true });
    }
    if (!state.ctx || !state.soundOn) return;
    if (frac <= 0.02) {
      if (state.sceneMode === 'epilogue') state.sceneMode = 'scene3d';
      return;
    }

    const preferSummit =
      state.currentProgress >= 0.76 && Boolean(state.loops.act4 || state.buffers.act4);
    const epiKey: MusicTrackKey = preferSummit ? 'act4' : 'act23';
    if (state.sceneMode !== 'epilogue' || state.targetMusicKey !== epiKey) {
      cancelPendingCues(state, { stopActiveVoices: true });
      state.sceneMode = 'epilogue';
      state.targetMusicKey = epiKey;
      state.actSwitchGen += 1;
    }
    if (preferSummit) {
      if (!state.loops.act4 && state.buffers.act4) ensureLoop(state, 'act4', EPS_FLOOR);
    } else {
      ensureMidTracks({ inEpilogue: true, epilogueFrac: frac });
    }
    setAltitudeAcoustics(state, preferSummit ? 1612 : 780, 0);
    if (state.loops.act23?.filter) {
      setSmoothParam(state, 'filter:act23', state.loops.act23.filter.frequency, 14500, 0.45, 120);
    }
    if (state.loops.wind?.hallLpf) {
      setSmoothParam(state, 'lpf:wind', state.loops.wind.hallLpf.frequency, 14000, 0.45, 120);
    }

    const epiVol = 0.35 * Math.min(1, frac * 1.15);
    const quietLoop = (key: AudioTrackKey, allowStop: boolean, fadeSec: number, tau: number) => {
      const loop = state.loops[key];
      if (!loop) return;
      if (allowStop && frac >= 0.5) stopLoop(state, key, fadeSec);
      else setSmoothParam(state, `loop:${key}`, loop.gain.gain, EPS_FLOOR, tau, 0.002);
    };

    if (preferSummit && state.loops.act4) {
      setSmoothParam(state, 'loop:act4', state.loops.act4.gain.gain, epiVol, 0.55, 0.003);
      quietLoop('act1', true, 0.7, 0.5);
      quietLoop('act23', true, 0.7, 0.55);
      quietLoop('act3', true, 0.7, 0.55);
    } else if (state.loops.act23) {
      setSmoothParam(state, 'loop:act23', state.loops.act23.gain.gain, epiVol, 0.55, 0.003);
      quietLoop('act1', true, 0.7, 0.5);
      quietLoop('act3', true, 0.7, 0.55);
      quietLoop('act4', true, 0.7, 0.55);
    } else if (state.loops.act3) {
      setSmoothParam(state, 'loop:act3', state.loops.act3.gain.gain, epiVol * 0.92, 0.55, 0.003);
      quietLoop('act1', false, 0.7, 0.5);
      quietLoop('act4', false, 0.7, 0.55);
    } else if (state.loops.act1) {
      setSmoothParam(state, 'loop:act1', state.loops.act1.gain.gain, epiVol * 0.88, 0.55, 0.003);
      quietLoop('act4', false, 0.7, 0.55);
    } else if (state.loops.act4) {
      setSmoothParam(state, 'loop:act4', state.loops.act4.gain.gain, epiVol * 0.85, 0.55, 0.003);
    }
    quietLoop('wind', true, 0.65, 0.45);
    quietLoop('stream', true, 0.65, 0.45);
    if (frac >= 0.5) {
      evictDistantMusicBuffers(state);
    }
  }

  function getDiagnostics(): AudioDiagnostics {
    const reverbConvolver = state.nodes.reverbConvolver;
    const hasReverbIR = Boolean(reverbConvolver && reverbConvolver.buffer);
    const reverbDurationSec =
      reverbConvolver && reverbConvolver.buffer
        ? Number(reverbConvolver.buffer.duration.toFixed(2))
        : 0;

    return {
      initialized: state.initialized,
      contextState: state.ctx ? state.ctx.state : 'uninitialized',
      sampleRate: state.ctx ? state.ctx.sampleRate : 0,
      soundOn: state.soundOn,
      sceneMode: state.sceneMode,
      targetMusicKey: state.targetMusicKey,
      actSwitchGen: state.actSwitchGen,
      pentatonicQuantized: true,
      currentAltitudeM: Math.round(state.currentAltitudeM),
      currentReverbWet: Number(state.currentReverbWet.toFixed(3)),
      hasReverbIR,
      reverbDurationSec,
      hasMasterLimiter: Boolean(state.nodes.masterLimiter),
      hasMusicDuckBus: Boolean(state.nodes.musicDuckBus),
      hasInspectDuckBus: Boolean(state.nodes.inspectDuckGain),
      inspectDuckActive: state.inspectDuckActive,
      sealChargeActive: state.sealChargeActive,
      hasDedicatedAct3Stem: true,
      loadedBuffers: (Object.keys(state.buffers) as AudioTrackKey[]).sort(),
      activeLoops: (Object.keys(state.loops) as AudioTrackKey[]).sort(),
      spatialLoopPanners: Object.values(state.loops)
        .filter((l): l is LoopEntry => Boolean(l && l.panner))
        .map((l) => l.key)
        .sort(),
      activeWaterVoices: state.activeWaterVoices,
      activeOneShotCount: state.activeOneShotCount,
    };
  }

  function dispose(): void {
    cancelPendingCues(state, { stopActiveVoices: true });
    clearPrologueWarmTimer(state);
    if (state.muteSuspendTimer !== null) {
      clearTimeout(state.muteSuspendTimer);
      state.muteSuspendTimer = null;
    }
    if (state.visSuspendTimer !== null) {
      clearTimeout(state.visSuspendTimer);
      state.visSuspendTimer = null;
    }
    if (state.sfxTimers.size > 0) {
      for (const tid of state.sfxTimers) clearTimeout(tid);
      state.sfxTimers.clear();
    }
    state.streamRequested = false;
    state.windRequested = false;

    if (
      state.visibilityAttached &&
      state.onVisibilityChange &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', state.onVisibilityChange);
      state.visibilityAttached = false;
      state.onVisibilityChange = null;
    }

    state.actSwitchGen += 1;
    releaseSealCharge(state, { completed: false, immediate: true });
    for (const key of Object.keys(state.loops) as AudioTrackKey[]) {
      const entry = state.loops[key];
      state.loopGen[key] = (state.loopGen[key] ?? 0) + 1;
      delete state.loops[key];
      disconnectLoopEntry(entry, true);
    }

    state.paramState.clear();
    for (const key of Object.keys(state.loadAbortControllers) as AudioTrackKey[]) {
      try {
        state.loadAbortControllers[key]?.abort();
      } catch {
        // Ignore abort errors during teardown
      }
      delete state.loadAbortControllers[key];
    }
    state.buffers = Object.create(null) as Partial<Record<AudioTrackKey, AudioBufferLike>>;
    state.loadPromises = Object.create(null) as Partial<
      Record<AudioTrackKey, Promise<AudioBufferLike | null>>
    >;
    state.loadAbortControllers = Object.create(null) as Partial<
      Record<AudioTrackKey, AbortController>
    >;
    resetRuntimeStateOnDispose(state);

    if (state.ctx) {
      const ctx = state.ctx;
      state.ctx = null;
      try {
        ctx.close().catch(() => {});
      } catch {
        // Ignore close failures
      }
    }
  }

  const engine: SpatialAudioEngine = {
    PENTATONIC_RATES,
    get buffers() {
      return state.buffers;
    },
    get loops() {
      return state.loops;
    },
    get bootstrappingScene3D() {
      return state.bootstrappingScene3D;
    },
    get currentProgress() {
      return state.currentProgress;
    },
    get targetMusicKey(): AudioTrackKey | null {
      return state.targetMusicKey;
    },
    set targetMusicKey(val: AudioTrackKey | null) {
      state.targetMusicKey = val;
    },
    get sceneMode(): SceneMode {
      return state.sceneMode;
    },
    set sceneMode(val: SceneMode) {
      state.sceneMode = val;
    },
    init: () => ensureContext(state),
    resume: () => resumeIfNeeded(state),
    hasContext: () => Boolean(state.ctx),
    ensureContext: () => ensureContext(state),
    unlockFromGesture: () => unlockFromGesture(state),
    resumeIfNeeded: () => resumeIfNeeded(state),
    setSoundEnabled,
    isSoundOn: () => state.soundOn,
    cancelPendingCues: (cancelOpts) => cancelPendingCues(state, cancelOpts),
    setSmoothParam: (key, param, target, tau, eps, force) =>
      setSmoothParam(state, key, param, target, tau, eps, force),
    createPanner: (initialPan) => createPanner(state, initialPan),
    loadBuffer: (key) => loadBuffer(state, key),
    loadBuffers: (keys) => loadBuffers(state, keys),
    ensurePrologueLoaded,
    ensureActStems,
    ensureLoop: (key, initialGain) => ensureLoop(state, key, initialGain),
    playLoop: (key, initialGain) => ensureLoop(state, key, initialGain),
    stopLoop: (key, fadeSec) => stopLoop(state, key, fadeSec),
    setAltitudeAcoustics: (altitudeM, hallMix) => setAltitudeAcoustics(state, altitudeM, hallMix),
    duckMusic: (duckDb, holdSec, releaseSec) => duckMusic(state, duckDb, holdSec, releaseSec),
    setInspectDucking: (active, duckOpts) => setInspectDucking(state, active, duckOpts),
    startPrologue,
    ensurePrologueWind,
    updatePrologueMix,
    endPrologue,
    startScene3D,
    ensureMidTracks,
    ensureAct3Track,
    ensureSummitTrack,
    updateScene3DMix,
    updateEpilogueMix,
    computePanFrom3D: (worldX: number, worldZ?: number, camera?: AudioCameraLike | null) =>
      computePanFrom3D(worldX, worldZ, camera),
    ensureTactileFoley: () => ensureTactileFoley(state),
    playSampleOneShot: (key, oneShotOpts) => playSampleOneShot(state, key, oneShotOpts),
    playTempleBell: (bellOpts) => playTempleBell(state, bellOpts),
    playDaoistQing: (qingOpts) => playDaoistQing(state, qingOpts),
    playWoodMortise: (woodOpts) => playWoodMortise(state, woodOpts),
    playSealStamp: (sealOpts) => playSealStamp(state, sealOpts),
    playPaperFlip: (paperOpts) => playPaperFlip(state, paperOpts),
    playSilkWindSwish: (panOrOpts, intensity) => playSilkWindSwish(state, panOrOpts, intensity),
    playWaterDropChime: (wx, wz, camera) => playWaterDropChime(state, wx, wz, camera),
    playZixiaoRevealChord: () => playZixiaoRevealChord(state),
    playSummitCloudBreakClimax: () => playSummitCloudBreakClimax(state),
    playSummitArrivalClimax: () => playSummitCloudBreakClimax(state),
    playGuqinPhrase: (guqinOpts) => playGuqinPhrase(state, guqinOpts),
    playBambooXiaoNote: (optionsOrHz, xiaoOpts) => playBambooXiaoNote(state, optionsOrHz, xiaoOpts),
    playFeishuChirp: (panOrOpts, intensityArg, variantArg) =>
      playFeishuChirp(state, panOrOpts, intensityArg, variantArg),
    playFeishuGlideWhoosh: (panOrOpts, intensity) => playSilkWindSwish(state, panOrOpts, intensity),
    playXuanwuBreath: (intensityOrOpts) => playCelestialSubBreath(state, intensityOrOpts),
    playCelestialSubBreath: (intensityOrOpts) => playCelestialSubBreath(state, intensityOrOpts),
    playIncenseCrackle: (panOrOpts, intensityArg) =>
      playIncenseCrackle(state, panOrOpts, intensityArg),
    playCraneCall: (panOrOpts, intensityArg) => playCraneCall(state, panOrOpts, intensityArg),
    startSealCharge: () => startSealCharge(state),
    updateSealCharge: (progress) => updateSealCharge(state, progress),
    releaseSealCharge: (releaseOpts) => releaseSealCharge(state, releaseOpts),
    getDiagnostics,
    dispose,
  };

  if (options.exposeGlobalDiagnostics && typeof window !== 'undefined') {
    (window as WindowWithAudioDiagnostics).__WUDANG_AUDIO__ = {
      getDiagnostics: () => engine.getDiagnostics(),
    };
  }

  return engine;
}
