/**
 * Strongly typed internal state container, lifecycle helpers, and cue/voice registry
 * for the Spatial Audio Engine (replaces legacy prototype mixins and `this._*` fields).
 */
import { EPS_FLOOR, WATER_DROP_COOLDOWN_MS } from './constants';
import type {
  ActiveCueStop,
  AudioBufferLike,
  AudioBusNodes,
  AudioContextLike,
  AudioFetchFn,
  AudioNodeLike,
  AudioScheduledSourceLike,
  AudioTrackKey,
  CancelPendingCuesOptions,
  CreateSpatialAudioEngineOptions,
  GainNodeLike,
  LoopEntry,
  ParamSample,
  Scene3DMixInput,
  SceneMode,
  SealChargeState,
} from './types';

export interface AudioEngineInternalState {
  ctx: AudioContextLike | null;
  nodes: AudioBusNodes;
  buffers: Partial<Record<AudioTrackKey, AudioBufferLike>>;
  loadPromises: Partial<Record<AudioTrackKey, Promise<AudioBufferLike | null>>>;
  loadAbortControllers: Partial<Record<AudioTrackKey, AbortController>>;
  loops: Partial<Record<AudioTrackKey, LoopEntry>>;
  loopGen: Partial<Record<AudioTrackKey, number>>;
  actSwitchGen: number;
  targetMusicKey: AudioTrackKey | null;
  lastMixArgs: Scene3DMixInput | null;
  lastEpilogueFrac: number;
  paramState: Map<string, ParamSample>;

  activeOneShotCount: number;
  activeWaterVoices: number;
  midRequested: boolean;
  act3Requested: boolean;
  summitRequested: boolean;
  sfxRequested: boolean;
  streamRequested: boolean;
  windRequested: boolean;
  inspectDuckActive: boolean;
  nextEcologyAtSec: number;
  lastEcoUpdateSec: number;
  lastZixiaoClimaxTs: number;
  lastSummitClimaxTs: number;
  pinkNoiseBuffer: AudioBufferLike | null;
  wasRunningBeforeHidden: boolean;
  soundOn: boolean;
  initialized: boolean;
  sceneMode: SceneMode;

  currentAltitudeM: number;
  currentProgress: number;
  preloadProgress: number;
  currentReverbWet: number;
  lastWaterDropTs: number;
  lastWaterNoteIdx: number;
  lastWaterHashIdx: number;
  act1RetryAfter: number;
  act1RetryAttempts: number;
  midRetryAfter: number;
  act3RetryAfter: number;
  summitRetryAfter: number;
  streamRetryAfter: number;
  windRetryAfter: number;
  lastDuckUntil: number;
  ecoStep: number;
  sealCharge: SealChargeState | null;
  sealChargeActive: boolean;
  bootstrappingScene3D: boolean;

  sfxTimers: Set<ReturnType<typeof setTimeout>>;
  cueTimers: Set<ReturnType<typeof setTimeout>>;
  cueGen: number;
  activeCueStops: Set<ActiveCueStop>;
  activeWaterStops: Set<ActiveCueStop>;
  prologueWarmTimer: ReturnType<typeof setTimeout> | null;
  muteSuspendTimer: ReturnType<typeof setTimeout> | null;
  visSuspendTimer: ReturnType<typeof setTimeout> | null;
  visibilityAttached: boolean;
  onVisibilityChange: (() => void) | null;

  readonly createAudioContext?: () => AudioContextLike | null;
  readonly fetchFn?: AudioFetchFn;
}

export function createInitialBusNodes(): AudioBusNodes {
  return {
    masterGain: null,
    masterLimiter: null,
    dryBus: null,
    reverbSendHPF: null,
    reverbConvolver: null,
    reverbReturnGain: null,
    musicBus: null,
    musicDuckBus: null,
    inspectDuckGain: null,
    inspectLpf: null,
    musicReverbSend: null,
    ambienceBus: null,
    ambienceReverbSend: null,
    sfxBus: null,
    sfxReverbSend: null,
  };
}

export function createAudioEngineState(
  options: CreateSpatialAudioEngineOptions = {},
): AudioEngineInternalState {
  return {
    ctx: null,
    nodes: createInitialBusNodes(),
    buffers: Object.create(null) as Partial<Record<AudioTrackKey, AudioBufferLike>>,
    loadPromises: Object.create(null) as Partial<
      Record<AudioTrackKey, Promise<AudioBufferLike | null>>
    >,
    loadAbortControllers: Object.create(null) as Partial<Record<AudioTrackKey, AbortController>>,
    loops: Object.create(null) as Partial<Record<AudioTrackKey, LoopEntry>>,
    loopGen: Object.create(null) as Partial<Record<AudioTrackKey, number>>,
    actSwitchGen: 0,
    targetMusicKey: null,
    lastMixArgs: null,
    lastEpilogueFrac: 0,
    paramState: new Map(),

    activeOneShotCount: 0,
    activeWaterVoices: 0,
    midRequested: false,
    act3Requested: false,
    summitRequested: false,
    sfxRequested: false,
    streamRequested: false,
    windRequested: false,
    inspectDuckActive: false,
    nextEcologyAtSec: 16.0,
    lastEcoUpdateSec: -1,
    lastZixiaoClimaxTs: -999,
    lastSummitClimaxTs: -999,
    pinkNoiseBuffer: null,
    wasRunningBeforeHidden: false,
    soundOn: false,
    initialized: false,
    sceneMode: 'idle',

    currentAltitudeM: 600,
    currentProgress: 0,
    preloadProgress: 0,
    currentReverbWet: 0.22,
    lastWaterDropTs: -WATER_DROP_COOLDOWN_MS,
    lastWaterNoteIdx: -1,
    lastWaterHashIdx: -1,
    act1RetryAfter: 0,
    act1RetryAttempts: 0,
    midRetryAfter: 0,
    act3RetryAfter: 0,
    summitRetryAfter: 0,
    streamRetryAfter: 0,
    windRetryAfter: 0,
    lastDuckUntil: 0,
    ecoStep: 0,
    sealCharge: null,
    sealChargeActive: false,
    bootstrappingScene3D: false,

    sfxTimers: new Set(),
    cueTimers: new Set(),
    cueGen: 0,
    activeCueStops: new Set(),
    activeWaterStops: new Set(),
    prologueWarmTimer: null,
    muteSuspendTimer: null,
    visSuspendTimer: null,
    visibilityAttached: false,
    onVisibilityChange: null,

    createAudioContext: options.createAudioContext,
    fetchFn: options.fetchFn,
  };
}

export function resetRuntimeStateOnDispose(state: AudioEngineInternalState): void {
  state.activeOneShotCount = 0;
  state.activeWaterVoices = 0;
  state.midRequested = false;
  state.act3Requested = false;
  state.summitRequested = false;
  state.sfxRequested = false;
  state.streamRequested = false;
  state.windRequested = false;
  state.inspectDuckActive = false;
  state.nextEcologyAtSec = 16.0;
  state.lastEcoUpdateSec = -1;
  state.lastZixiaoClimaxTs = -999;
  state.lastSummitClimaxTs = -999;
  state.pinkNoiseBuffer = null;
  state.wasRunningBeforeHidden = false;
  state.soundOn = false;
  state.initialized = false;
  state.sceneMode = 'idle';
  state.targetMusicKey = null;
  state.lastMixArgs = null;
  state.lastEpilogueFrac = 0;
  state.currentAltitudeM = 600;
  state.currentProgress = 0;
  state.currentReverbWet = 0.22;
  state.lastWaterDropTs = -WATER_DROP_COOLDOWN_MS;
  state.lastWaterNoteIdx = -1;
  state.lastWaterHashIdx = -1;
  state.act1RetryAfter = 0;
  state.act1RetryAttempts = 0;
  state.midRetryAfter = 0;
  state.act3RetryAfter = 0;
  state.summitRetryAfter = 0;
  state.streamRetryAfter = 0;
  state.windRetryAfter = 0;
  state.lastDuckUntil = 0;
  state.ecoStep = 0;
  state.sealCharge = null;
  state.sealChargeActive = false;
  state.bootstrappingScene3D = false;
  state.nodes = createInitialBusNodes();
}

export function getNowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function isContextPaused(ctx: AudioContextLike | null): boolean {
  return Boolean(ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted'));
}

export function clearPrologueWarmTimer(state: AudioEngineInternalState): void {
  if (state.prologueWarmTimer !== null) {
    clearTimeout(state.prologueWarmTimer);
    state.prologueWarmTimer = null;
  }
}

export interface RegisterOneShotOptions {
  readonly startAt?: number;
  readonly fadeGain?: GainNodeLike | null;
  readonly oscs?: readonly AudioScheduledSourceLike[] | null;
}

function isScheduledSource(node: AudioNodeLike): node is AudioScheduledSourceLike {
  return typeof (node as Partial<AudioScheduledSourceLike>).stop === 'function';
}

export function registerActiveOneShot(
  state: AudioEngineInternalState,
  endNode: AudioScheduledSourceLike | null | undefined,
  nodes: readonly AudioNodeLike[] = [],
  options: RegisterOneShotOptions = {},
): void {
  if (!endNode) return;
  const { startAt = -Infinity, fadeGain = null, oscs = null } = options;
  const stopTargets = oscs ?? nodes;

  const stopEntry: ActiveCueStop = {
    startAt,
    done: false,
    stop: () => {
      if (stopEntry.done) return;
      stopEntry.done = true;
      state.activeCueStops.delete(stopEntry);
      state.activeOneShotCount = Math.max(0, state.activeOneShotCount - 1);
      const now = state.ctx ? state.ctx.currentTime : 0;
      if (fadeGain) {
        try {
          fadeGain.gain.cancelScheduledValues(now);
          fadeGain.gain.setValueAtTime(EPS_FLOOR, now);
        } catch {
          // Ignore AudioParam cleanup errors on closed/mocked nodes
        }
      }
      for (const n of stopTargets) {
        if (isScheduledSource(n)) {
          try {
            n.stop(now);
          } catch {
            // Node may already be stopped
          }
        }
      }
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    },
  };

  state.activeCueStops.add(stopEntry);
  state.activeOneShotCount += 1;
  endNode.onended = () => {
    if (stopEntry.done) return;
    stopEntry.done = true;
    state.activeCueStops.delete(stopEntry);
    state.activeOneShotCount = Math.max(0, state.activeOneShotCount - 1);
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
  };
}

export function registerActiveWaterVoice(
  state: AudioEngineInternalState,
  longestOsc: AudioScheduledSourceLike | null,
  oscNodes: readonly AudioScheduledSourceLike[],
  allNodes: readonly AudioNodeLike[],
): void {
  if (!longestOsc) return;
  const stopEntry: ActiveCueStop = {
    startAt: -Infinity,
    done: false,
    stop: () => {
      if (stopEntry.done) return;
      stopEntry.done = true;
      state.activeWaterStops.delete(stopEntry);
      state.activeWaterVoices = Math.max(0, state.activeWaterVoices - 1);
      const now = state.ctx ? state.ctx.currentTime : 0;
      for (const osc of oscNodes) {
        try {
          osc.stop(now);
        } catch {
          // Node may already be stopped
        }
      }
      for (const node of allNodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    },
  };

  state.activeWaterStops.add(stopEntry);
  state.activeWaterVoices += 1;
  longestOsc.onended = () => {
    if (stopEntry.done) return;
    stopEntry.done = true;
    state.activeWaterStops.delete(stopEntry);
    state.activeWaterVoices = Math.max(0, state.activeWaterVoices - 1);
    for (const node of allNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
  };
}

export function scheduleCueTimer(
  state: AudioEngineInternalState,
  delayMs: number,
  fn: () => void,
): ReturnType<typeof setTimeout> {
  const gen = state.cueGen;
  const id = setTimeout(() => {
    state.cueTimers.delete(id);
    if (gen !== state.cueGen || !state.soundOn || state.sceneMode !== 'scene3d') return;
    try {
      fn();
    } catch {
      // Cue callbacks must never crash animation frame
    }
  }, delayMs);
  state.cueTimers.add(id);
  return id;
}

export function cancelPendingCues(
  state: AudioEngineInternalState,
  { stopActiveVoices = false }: CancelPendingCuesOptions = {},
): void {
  state.cueGen += 1;
  for (const id of state.cueTimers) {
    clearTimeout(id);
  }
  state.cueTimers.clear();

  if (state.activeCueStops.size > 0) {
    const now = state.ctx ? state.ctx.currentTime : Infinity;
    for (const entry of [...state.activeCueStops]) {
      if (stopActiveVoices || now < entry.startAt) {
        try {
          entry.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }

  if (stopActiveVoices && state.activeWaterStops.size > 0) {
    for (const entry of [...state.activeWaterStops]) {
      try {
        entry.stop();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
