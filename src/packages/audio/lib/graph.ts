/**
 * Spatial Web Audio bus graph, procedural 3.2s Mountain/Hall impulse response,
 * Paul Kellet 7-pole pink-noise buffer, loop routing, and buffer loader.
 */
import {
  ALL_URLS,
  EPS_FLOOR,
  PARAM_MIN_INTERVAL_MS,
  REVERB_DURATION_SEC,
  clamp,
  createRng,
  dbToLinear,
  lerp,
} from './constants';
import { getNowMs, isContextPaused, type AudioEngineInternalState } from './context';
import type {
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioBusNodes,
  AudioContextLike,
  AudioParamLike,
  AudioTrackKey,
  BiquadFilterNodeLike,
  GainNodeLike,
  LoopEntry,
  SetInspectDuckingOptions,
  StereoPannerNodeLike,
} from './types';

type WindowWithAudioConstructors = Window & {
  AudioContext?: new () => AudioContextLike;
  webkitAudioContext?: new () => AudioContextLike;
};

/**
 * Generate a 3.2-second stereo decorrelated mountain-courtyard / cloud-sea impulse response.
 * Early reflections emulate stone palace walls; late diffuse tail uses progressive air damping.
 */
export function buildMountainHallIR(
  ctx: AudioContextLike,
  durationSec = REVERB_DURATION_SEC,
): AudioBufferLike {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const ir = ctx.createBuffer(2, len, sr);
  const chL = ir.getChannelData(0);
  const chR = ir.getChannelData(1);
  const rng = createRng(14122026);

  // 1. Stone courtyard & eaves early reflections (t_sec, gainL, gainR)
  const earlyTaps: readonly [number, number, number][] = [
    [0.014, 0.42, 0.24],
    [0.023, 0.22, 0.39],
    [0.037, 0.31, 0.19],
    [0.052, 0.18, 0.29],
    [0.071, 0.21, 0.15],
    [0.094, 0.14, 0.18],
    [0.122, 0.11, 0.09],
  ];
  for (const [sec, gl, gr] of earlyTaps) {
    const idx = Math.floor(sec * sr);
    if (idx < len) {
      chL[idx] = (chL[idx] ?? 0) + gl;
      chR[idx] = (chR[idx] ?? 0) + gr;
    }
  }

  // 2. Smooth frequency-damped diffuse canyon tail (progressive 1-pole lowpass)
  // Uses exact multiplicative recurrence instead of 2*len Math.exp() evaluations (~10x faster, ~1e-13 parity).
  let lpL = 0;
  let lpR = 0;
  const attMul = Math.exp(-1 / (0.045 * sr));
  const decMul = Math.exp(-1 / (0.92 * sr));
  const invLen = len > 0 ? 1 / (sr * durationSec) : 0;
  let attPow = 1.0;
  let decay = 1.0;
  for (let i = 0; i < len; i++) {
    const attack = 1.0 - attPow;
    const alpha = lerp(0.48, 0.07, clamp(i * invLen, 0, 1));
    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    lpL += alpha * (nL - lpL);
    lpR += alpha * (nR - lpR);
    const env = attack * decay * 0.22;
    chL[i] = (chL[i] ?? 0) + (lpL * 0.88 + lpR * 0.12) * env;
    chR[i] = (chR[i] ?? 0) + (lpR * 0.88 + lpL * 0.12) * env;
    attPow *= attMul;
    decay *= decMul;
  }

  // Normalize RMS energy so wet gain knob behaves consistently across sample rates
  let energy = 0;
  for (let i = 0; i < len; i++) {
    const l = chL[i] ?? 0;
    const r = chR[i] ?? 0;
    energy += l * l + r * r;
  }
  const scale = 0.85 / Math.sqrt(energy / 2 + 1e-12);
  for (let i = 0; i < len; i++) {
    chL[i] = (chL[i] ?? 0) * scale;
    chR[i] = (chR[i] ?? 0) * scale;
  }
  return ir;
}

/**
 * Paul Kellet 7-pole pink-noise AudioBuffer (0 extra download bytes) for spatial wind/silk SFX.
 */
export function buildPinkNoiseBuffer(ctx: AudioContextLike): AudioBufferLike {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 1.8);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const rng = createRng(16122026);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
    b6 = white * 0.115926;
  }
  return buf;
}

export function getPinkNoiseBuffer(state: AudioEngineInternalState): AudioBufferLike | null {
  if (!state.ctx) return null;
  if (state.pinkNoiseBuffer && state.pinkNoiseBuffer.sampleRate === state.ctx.sampleRate) {
    return state.pinkNoiseBuffer;
  }
  state.pinkNoiseBuffer = buildPinkNoiseBuffer(state.ctx);
  return state.pinkNoiseBuffer;
}

/**
 * Construct the full spatial Web Audio bus graph (master limiter, dry/reverb, music, ambience, SFX).
 */
export function createAudioBusGraph(ctx: AudioContextLike): AudioBusNodes {
  const t0 = ctx.currentTime;

  // 1. Master Soft Limiter (transparent headroom protection, zero digital clipping)
  const masterLimiter = ctx.createDynamicsCompressor();
  masterLimiter.threshold.setValueAtTime(-3.5, t0);
  masterLimiter.knee.setValueAtTime(6.0, t0);
  masterLimiter.ratio.setValueAtTime(8.0, t0);
  masterLimiter.attack.setValueAtTime(0.003, t0);
  masterLimiter.release.setValueAtTime(0.18, t0);
  masterLimiter.connect(ctx.destination);

  // 2. Master Gain
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(EPS_FLOOR, t0);
  masterGain.connect(masterLimiter);

  // 3. Dry mix bus & Shared Mountain/Hall ConvolverNode Reverb Return
  const dryBus = ctx.createGain();
  dryBus.gain.setValueAtTime(1.0, t0);
  dryBus.connect(masterGain);

  const reverbSendHPF = ctx.createBiquadFilter();
  reverbSendHPF.type = 'highpass';
  reverbSendHPF.frequency.setValueAtTime(165, t0);
  reverbSendHPF.Q.setValueAtTime(0.707, t0);

  const reverbConvolver = ctx.createConvolver();
  reverbConvolver.normalize = false;
  reverbConvolver.buffer = buildMountainHallIR(ctx, REVERB_DURATION_SEC);
  reverbSendHPF.connect(reverbConvolver);

  const reverbReturnGain = ctx.createGain();
  reverbReturnGain.gain.setValueAtTime(0.22, t0);
  reverbConvolver.connect(reverbReturnGain);
  reverbReturnGain.connect(masterGain);

  // 4. Music Bus -> MusicDuckBus (one-shot bells) -> InspectDuckGain -> InspectLpf -> Dry + Subtle Reverb Send
  const musicBus = ctx.createGain();
  musicBus.gain.setValueAtTime(1.0, t0);
  const musicDuckBus = ctx.createGain();
  musicDuckBus.gain.setValueAtTime(1.0, t0);
  const inspectDuckGain = ctx.createGain();
  inspectDuckGain.gain.setValueAtTime(1.0, t0);
  const inspectLpf = ctx.createBiquadFilter();
  inspectLpf.type = 'lowpass';
  inspectLpf.frequency.setValueAtTime(18000, t0);
  inspectLpf.Q.setValueAtTime(0.55, t0);
  const musicReverbSend = ctx.createGain();
  musicReverbSend.gain.setValueAtTime(0.06, t0);

  musicBus.connect(musicDuckBus);
  musicDuckBus.connect(inspectDuckGain);
  inspectDuckGain.connect(inspectLpf);
  inspectLpf.connect(dryBus);
  inspectLpf.connect(musicReverbSend);
  musicReverbSend.connect(reverbSendHPF);

  // 5. Ambience Bus -> Dry + Natural Glue Reverb Send
  const ambienceBus = ctx.createGain();
  ambienceBus.gain.setValueAtTime(1.0, t0);
  const ambienceReverbSend = ctx.createGain();
  ambienceReverbSend.gain.setValueAtTime(0.16, t0);

  ambienceBus.connect(dryBus);
  ambienceBus.connect(ambienceReverbSend);
  ambienceReverbSend.connect(reverbSendHPF);

  // 6. SFX / Foley Bus -> Dry + Lush Altitude-Responsive HPF Reverb Send (zero sub-bass reverb mud!)
  const sfxBus = ctx.createGain();
  sfxBus.gain.setValueAtTime(1.0, t0);
  const sfxReverbSend = ctx.createGain();
  sfxReverbSend.gain.setValueAtTime(0.36, t0);

  sfxBus.connect(dryBus);
  sfxBus.connect(sfxReverbSend);
  sfxReverbSend.connect(reverbSendHPF);

  return {
    masterLimiter,
    masterGain,
    dryBus,
    reverbSendHPF,
    reverbConvolver,
    reverbReturnGain,
    musicBus,
    musicDuckBus,
    inspectDuckGain,
    inspectLpf,
    musicReverbSend,
    ambienceBus,
    ambienceReverbSend,
    sfxBus,
    sfxReverbSend,
  };
}

export interface ConnectLoopChainParams {
  readonly ctx: AudioContextLike;
  readonly key: AudioTrackKey;
  readonly src: AudioBufferSourceNodeLike;
  readonly gain: GainNodeLike;
  readonly createPanner: (initialPan: number) => StereoPannerNodeLike | GainNodeLike | null;
  readonly musicBus: GainNodeLike;
  readonly ambienceBus: GainNodeLike;
}

export interface LoopChainNodes {
  readonly panner: StereoPannerNodeLike | GainNodeLike | null;
  readonly filter: BiquadFilterNodeLike | null;
  readonly hallLpf: BiquadFilterNodeLike | null;
}

/**
 * Wire per-stem spatial filter/panner routing chain for continuous music & ambience loops.
 */
export function connectLoopChain({
  ctx,
  key,
  src,
  gain,
  createPanner: makePanner,
  musicBus,
  ambienceBus,
}: ConnectLoopChainParams): LoopChainNodes {
  let panner: StereoPannerNodeLike | GainNodeLike | null = null;
  let filter: BiquadFilterNodeLike | null = null;
  let hallLpf: BiquadFilterNodeLike | null = null;

  if (key === 'stream') {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(9800, ctx.currentTime);
    filter.Q.setValueAtTime(0.6, ctx.currentTime);
    panner = makePanner(-0.34);
    src.connect(filter);
    filter.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(ambienceBus);
    } else {
      gain.connect(ambienceBus);
    }
  } else if (key === 'wind') {
    filter = ctx.createBiquadFilter();
    filter.type = 'highshelf';
    filter.frequency.setValueAtTime(3600, ctx.currentTime);
    filter.gain.setValueAtTime(-1.8, ctx.currentTime);
    hallLpf = ctx.createBiquadFilter();
    hallLpf.type = 'lowpass';
    hallLpf.frequency.setValueAtTime(14000, ctx.currentTime);
    hallLpf.Q.setValueAtTime(0.55, ctx.currentTime);
    panner = makePanner(0.18);
    src.connect(filter);
    filter.connect(hallLpf);
    hallLpf.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(ambienceBus);
    } else {
      gain.connect(ambienceBus);
    }
  } else if (key === 'act23' || key === 'act3') {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(key === 'act3' ? 16000 : 14000, ctx.currentTime);
    filter.Q.setValueAtTime(0.5, ctx.currentTime);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(musicBus);
  } else {
    src.connect(gain);
    gain.connect(musicBus);
  }

  return { panner, filter, hallLpf };
}

export function disconnectLoopEntry(entry: LoopEntry | null | undefined, stopSource = false): void {
  if (!entry) return;
  entry.src.onended = null;
  if (stopSource) {
    try {
      entry.src.stop();
    } catch {
      // Source may already be stopped
    }
  }
  try {
    entry.src.disconnect();
  } catch {
    // Ignore disconnect errors
  }
  try {
    entry.gain.disconnect();
  } catch {
    // Ignore disconnect errors
  }
  if (entry.filter) {
    try {
      entry.filter.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
  if (entry.hallLpf) {
    try {
      entry.hallLpf.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
  if (entry.panner) {
    try {
      entry.panner.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
}

export function holdParam(param: AudioParamLike | null | undefined, now: number): void {
  if (!param) return;
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(now);
  } else {
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
  }
}

/**
 * Initialize the SINGLE shared AudioContext & full spatial bus graph.
 */
export function ensureContext(state: AudioEngineInternalState): AudioContextLike | null {
  if (state.ctx) return state.ctx;

  let ctx: AudioContextLike | null = null;
  if (state.createAudioContext) {
    try {
      ctx = state.createAudioContext();
    } catch {
      return null;
    }
  } else if (typeof window !== 'undefined') {
    const win = window as WindowWithAudioConstructors;
    const AudioCtor = win.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  }

  if (!ctx) return null;
  try {
    state.ctx = ctx;
    state.nodes = createAudioBusGraph(ctx);
    state.initialized = true;
    return ctx;
  } catch {
    // Close the orphaned context: ensureContext is retried on every gesture /
    // sound toggle, so leaking one live AudioContext per failed graph build
    // would exhaust the browser's concurrent-context cap and kill audio for
    // the rest of the session.
    state.ctx = null;
    try {
      ctx.close().catch(() => {});
    } catch {
      // Ignore close failures on partially-constructed contexts
    }
    return null;
  }
}

export function unlockFromGesture(state: AudioEngineInternalState): void {
  const ctx = ensureContext(state);
  if (!ctx) return;
  if (isContextPaused(ctx)) {
    try {
      ctx.resume().catch(() => {});
    } catch {
      // Ignore synchronous resume errors
    }
  }
}

export async function resumeIfNeeded(state: AudioEngineInternalState): Promise<boolean> {
  if (!state.ctx) return false;
  if (isContextPaused(state.ctx)) {
    try {
      await state.ctx.resume();
    } catch {
      // Keep running state check below
    }
  }
  return state.ctx.state === 'running';
}

/**
 * Throttled, epsilon-guarded AudioParam smoothing (eliminates 60fps scheduling spam).
 */
export function setSmoothParam(
  state: AudioEngineInternalState,
  key: string,
  param: AudioParamLike | null | undefined,
  target: number,
  tau = 0.35,
  eps = 0.002,
  force = false,
): void {
  if (!state.ctx || !param) return;
  const nowMs = getNowMs();
  const prev = state.paramState.get(key);
  if (!force && prev) {
    if (Math.abs(target - prev.val) < eps) return;
    if (nowMs - prev.ts < PARAM_MIN_INTERVAL_MS && Math.abs(target - prev.val) < eps * 8) return;
  }
  if (prev) {
    prev.val = target;
    prev.ts = nowMs;
  } else {
    state.paramState.set(key, { val: target, ts: nowMs });
  }
  try {
    param.setTargetAtTime(target, state.ctx.currentTime, tau);
  } catch {
    // Ignore AudioParam scheduling error on disposed contexts
  }
}

/**
 * Create a StereoPannerNode (or graceful Unity GainNode fallback on exotic browsers).
 */
export function createPanner(
  state: AudioEngineInternalState,
  initialPan = 0,
): StereoPannerNodeLike | GainNodeLike | null {
  if (!state.ctx) return null;
  if (typeof state.ctx.createStereoPanner === 'function') {
    const p = state.ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(initialPan, -1, 1), state.ctx.currentTime);
    return p;
  }
  const g = state.ctx.createGain();
  g.gain.setValueAtTime(1.0, state.ctx.currentTime);
  return g;
}

export function isStereoPanner(
  node: StereoPannerNodeLike | GainNodeLike | null | undefined,
): node is StereoPannerNodeLike {
  return Boolean(node && 'pan' in node);
}

/**
 * Load & decode an audio buffer once (deduplicated across prologue/3D/epilogue).
 */
export function loadBuffer(
  state: AudioEngineInternalState,
  key: AudioTrackKey,
): Promise<AudioBufferLike | null> {
  const url = ALL_URLS[key];
  if (!url) return Promise.resolve(null);
  const existing = state.buffers[key];
  if (existing) return Promise.resolve(existing);
  const inFlight = state.loadPromises[key];
  if (inFlight) return inFlight;

  const ctx = ensureContext(state);
  if (!ctx) return Promise.resolve(null);

  const customFetcher = state.fetchFn;
  const nativeFetch = !customFetcher && typeof fetch === 'function' ? fetch : undefined;
  if (!customFetcher && !nativeFetch) return Promise.resolve(null);

  const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  if (abortCtrl) {
    state.loadAbortControllers[key] = abortCtrl;
  }

  const fetchPromise = customFetcher
    ? customFetcher(url)
    : nativeFetch!(url, abortCtrl ? { signal: abortCtrl.signal } : undefined);

  const p: Promise<AudioBufferLike | null> = fetchPromise
    .then((r) => (r.ok && !abortCtrl?.signal.aborted ? r.arrayBuffer() : null))
    .then((arr) =>
      arr && state.ctx && !abortCtrl?.signal.aborted && state.loadPromises[key] === p
        ? state.ctx.decodeAudioData(arr)
        : null,
    )
    .then((buf) => {
      if (state.loadAbortControllers[key] === abortCtrl) {
        delete state.loadAbortControllers[key];
      }
      if (state.loadPromises[key] !== p || abortCtrl?.signal.aborted) {
        return null;
      }
      if (buf) {
        state.buffers[key] = buf;
      } else {
        delete state.loadPromises[key];
      }
      return buf ?? null;
    })
    .catch(() => {
      if (state.loadAbortControllers[key] === abortCtrl) {
        delete state.loadAbortControllers[key];
      }
      if (state.loadPromises[key] === p) {
        delete state.loadPromises[key];
      }
      return null;
    });

  state.loadPromises[key] = p;
  return p;
}

export function loadBuffers(
  state: AudioEngineInternalState,
  keys: readonly AudioTrackKey[],
): Promise<(AudioBufferLike | null)[]> {
  return Promise.all(keys.map((k) => loadBuffer(state, k)));
}

/**
 * Smoothly adapt shared mountain/hall reverb tail with elevation (180m -> 1612m) & interior shelter.
 */
export function setAltitudeAcoustics(
  state: AudioEngineInternalState,
  altitudeM: number,
  hallMix = 0.0,
): void {
  state.currentAltitudeM = altitudeM;
  if (!state.ctx || !state.nodes.reverbReturnGain) return;
  const elevFrac = clamp((altitudeM - 450) / (1612 - 450), 0, 1);
  const wet = lerp(lerp(0.18, 0.4, elevFrac), 0.34, clamp(hallMix, 0, 1));
  state.currentReverbWet = wet;
  setSmoothParam(state, 'reverb:return', state.nodes.reverbReturnGain.gain, wet, 0.55, 0.004);
  if (state.nodes.sfxReverbSend) {
    setSmoothParam(
      state,
      'reverb:sfxSend',
      state.nodes.sfxReverbSend.gain,
      lerp(0.28, 0.5, elevFrac),
      0.55,
      0.005,
    );
  }
  if (state.nodes.musicReverbSend) {
    setSmoothParam(
      state,
      'reverb:musicSend',
      state.nodes.musicReverbSend.gain,
      lerp(0.045, 0.095, elevFrac),
      0.55,
      0.003,
    );
  }
}

/**
 * Subtle smooth sidechain duck on MusicDuckBus for grand ceremonial bells & stone seals.
 */
export function duckMusic(
  state: AudioEngineInternalState,
  duckDb = -3.0,
  holdSec = 0.14,
  releaseSec = 0.55,
): void {
  if (!state.ctx || !state.nodes.musicDuckBus || !state.soundOn) return;
  const now = state.ctx.currentTime;
  const duckLin = clamp(dbToLinear(duckDb), 0.45, 1.0);
  try {
    const g = state.nodes.musicDuckBus.gain;
    holdParam(g, now);
    g.setTargetAtTime(duckLin, now, 0.035);
    g.setTargetAtTime(1.0, now + holdSec, releaseSec * 0.45);
    state.lastDuckUntil = now + holdSec + releaseSec;
  } catch {
    // Ignore AudioParam errors
  }
}

/**
 * Sustained museum-vitrine acoustic focus ducking when inspecting artworks, 3D relics, or figurines.
 * Uses dedicated inspectDuckGain + inspectLpf nodes so one-shot bell/qing ducks never collide.
 */
export function setInspectDucking(
  state: AudioEngineInternalState,
  active: boolean,
  { duckDb = -3.8, lpfHz = 7200 }: SetInspectDuckingOptions = {},
): void {
  const on = Boolean(active);
  state.inspectDuckActive = on;
  if (!state.ctx || !state.nodes.inspectDuckGain) return;
  const targetGain = on ? clamp(dbToLinear(duckDb), 0.45, 0.95) : 1.0;
  const targetLpf = on ? clamp(lpfHz, 2800, 14000) : 18000;
  const tc = on ? 0.16 : 0.28;
  setSmoothParam(
    state,
    'inspect:gain',
    state.nodes.inspectDuckGain.gain,
    targetGain,
    tc,
    0.002,
    true,
  );
  if (state.nodes.inspectLpf) {
    setSmoothParam(state, 'inspect:lpf', state.nodes.inspectLpf.frequency, targetLpf, tc, 40, true);
  }
}
