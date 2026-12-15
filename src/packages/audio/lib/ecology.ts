/**
 * Wudang Qingyun — Signature Climax Instruments & Mountain Ecology Layer.
 * Strongly typed collaborators covering Guqin harmonics, Bamboo Xiao, Zixiao Reveal,
 * Summit Cloud-Break Climax, Feishu chirp, crane call, songbird, temple muyu, and pine swell.
 */
import { EPS_FLOOR, PENTATONIC_RATES, clamp } from './constants';
import {
  cancelPendingCues,
  registerActiveOneShot,
  scheduleCueTimer,
  type AudioEngineInternalState,
} from './context';
import { createPanner, getPinkNoiseBuffer, isStereoPanner } from './graph';
import { playDaoistQing, playTempleBell } from './sfx';
import type {
  AudioNodeLike,
  AudioScheduledSourceLike,
  BambooXiaoNoteOptions,
  BambooXiaoStep,
  CraneCallOptions,
  FeishuChirpOptions,
  GainNodeLike,
  GuqinPhraseOptions,
} from './types';

function disconnectAll(nodes: readonly AudioNodeLike[]): void {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
}

/**
 * 9. Zero-byte Physical-Modeled Nanyan Flying Squirrel Trill / Chirp (南岩小飞鼠清啼).
 */
export function playFeishuChirp(
  state: AudioEngineInternalState,
  panOrOpts: number | FeishuChirpOptions = {},
  intensityArg = 0.65,
  variantArg = 0,
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  let pan = -0.25;
  let intensity = 0.65;
  let variant = 0;
  if (typeof panOrOpts === 'object' && panOrOpts !== null) {
    pan = panOrOpts.pan ?? -0.25;
    intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.65;
    variant = panOrOpts.variant ?? 0;
  } else {
    pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : -0.25;
    intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.65;
    variant = variantArg || 0;
  }

  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const lvl = clamp(Number(intensity) || 0.65, 0.15, 1.0);
    const panner = createPanner(state, clamp(Number(pan) || 0, -0.72, 0.72));
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.Q.setValueAtTime(2.2, now);
    if (panner) {
      bp.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      bp.connect(state.nodes.sfxBus);
    }

    const chirps: readonly [number, number, number, number, number][] =
      variant % 2 === 0
        ? [
            [0.0, 0.085, 2350, 3650, 2900],
            [0.115, 0.095, 2650, 3980, 3250],
          ]
        : [[0.0, 0.11, 2550, 3820, 2750]];

    let lastOsc: AudioScheduledSourceLike | null = null;
    const allNodes: AudioNodeLike[] = [];
    for (const [t0, d, f0, fPeak, f1] of chirps) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now + t0);
      osc.frequency.exponentialRampToValueAtTime(fPeak, now + t0 + d * 0.42);
      osc.frequency.exponentialRampToValueAtTime(f1, now + t0 + d);
      g.gain.setValueAtTime(EPS_FLOOR, now + t0);
      g.gain.exponentialRampToValueAtTime(0.055 * lvl, now + t0 + d * 0.25);
      g.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + t0 + d);
      osc.connect(g);
      g.connect(bp);
      osc.start(now + t0);
      osc.stop(now + t0 + d + 0.02);
      allNodes.push(osc, g);
      lastOsc = osc;
    }
    if (lastOsc) {
      const regNodes: AudioNodeLike[] = [...allNodes, bp];
      if (panner) regNodes.push(panner);
      registerActiveOneShot(state, lastOsc, regNodes);
    }
  } catch {
    // Ignore playback errors
  }
}

/**
 * 10. Zero-byte Distant 1612m Auspicious Crane Call (金顶瑞鹤 · 鹤唳九霄).
 */
export function playCraneCall(
  state: AudioEngineInternalState,
  panOrOpts: number | CraneCallOptions = {},
  intensityArg = 0.55,
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  let pan = 0.0;
  let intensity = 0.55;
  if (typeof panOrOpts === 'object' && panOrOpts !== null) {
    pan = panOrOpts.pan ?? 0.0;
    intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.55;
  } else {
    pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : 0.0;
    intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.55;
  }

  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const lvl = clamp(Number(intensity) || 0.55, 0.15, 1.0);
    const dur = 1.15;

    const panner = createPanner(state, clamp(Number(pan) || 0, -0.75, 0.75));
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1450, now);
    formant.Q.setValueAtTime(3.4, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(EPS_FLOOR, now);
    env.gain.exponentialRampToValueAtTime(0.062 * lvl, now + 0.16);
    env.gain.linearRampToValueAtTime(0.044 * lvl, now + 0.42);
    env.gain.setValueAtTime(0.044 * lvl, now + 0.42);
    env.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

    formant.connect(env);
    if (panner) {
      env.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      env.connect(state.nodes.sfxBus);
    }

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(880.0, now);
    osc1.frequency.exponentialRampToValueAtTime(1174.66, now + 0.26);
    osc1.frequency.exponentialRampToValueAtTime(1046.5, now + dur);

    const vib = ctx.createOscillator();
    const vibG = ctx.createGain();
    vib.frequency.setValueAtTime(6.2, now);
    vibG.gain.setValueAtTime(18.0, now);
    vib.connect(vibG);
    vibG.connect(osc1.frequency);

    osc1.connect(formant);
    const nodes: AudioNodeLike[] = [osc1, vib, vibG, formant, env];
    if (panner) nodes.push(panner);
    registerActiveOneShot(state, osc1, nodes, { fadeGain: env, oscs: [osc1, vib] });
    osc1.start(now);
    vib.start(now);
    osc1.stop(now + dur + 0.04);
    vib.stop(now + dur + 0.04);
  } catch {
    // Ignore playback errors
  }
}

export interface GuqinHarmonicNoteOptions {
  readonly delaySec?: number;
  readonly gain?: number;
  readonly pan?: number;
  readonly dur?: number;
  readonly trackAsCue?: boolean;
}

/**
 * Physically-modeled silk-string Guqin open harmonic (古琴泛音).
 */
export function playGuqinHarmonicNote(
  state: AudioEngineInternalState,
  freqHz: number,
  {
    delaySec = 0,
    gain = 0.14,
    pan = 0,
    dur = 3.2,
    trackAsCue = false,
  }: GuqinHarmonicNoteOptions = {},
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  const nodes: AudioNodeLike[] = [];
  const oscs: AudioScheduledSourceLike[] = [];
  let out: GainNodeLike | null = null;
  try {
    const ctx = state.ctx;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    out = ctx.createGain();
    out.gain.setValueAtTime(1.0, t0);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(Math.min(4800, freqHz * 4.5), t0);
    lpf.frequency.exponentialRampToValueAtTime(Math.max(680, freqHz * 1.45), t0 + dur * 0.85);
    lpf.Q.setValueAtTime(0.9, t0);
    const panner = createPanner(state, clamp(pan, -0.68, 0.68));
    out.connect(lpf);
    nodes.push(out, lpf);
    if (panner) {
      nodes.push(panner);
      lpf.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      lpf.connect(state.nodes.sfxBus);
    }

    const partials: readonly [number, number, number][] = [
      [1.0, 1.0, dur],
      [2.0012, 0.28, dur * 0.62],
      [3.0028, 0.08, dur * 0.36],
    ];
    let longestOsc: AudioScheduledSourceLike | null = null;
    let longestEnd = -Infinity;
    for (const [mul, amp, pdur] of partials) {
      const osc = ctx.createOscillator();
      const eg = ctx.createGain();
      nodes.push(osc, eg);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqHz * mul, t0);
      eg.gain.setValueAtTime(EPS_FLOOR, t0);
      eg.gain.linearRampToValueAtTime(gain * amp, t0 + 0.012);
      eg.gain.exponentialRampToValueAtTime(
        Math.max(EPS_FLOOR, gain * amp * 0.34),
        t0 + pdur * 0.28,
      );
      eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + pdur);
      osc.connect(eg);
      eg.connect(out);
      const stopAt = t0 + pdur + 0.04;
      osc.start(t0);
      oscs.push(osc);
      osc.stop(stopAt);
      if (stopAt > longestEnd) {
        longestEnd = stopAt;
        longestOsc = osc;
      }
    }

    const noiseBuf = getPinkNoiseBuffer(state);
    if (noiseBuf) {
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      const ng = ctx.createGain();
      nodes.push(ns, bp, ng);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clamp(freqHz * 2.1, 900, 3600), t0);
      bp.Q.setValueAtTime(2.6, t0);
      ng.gain.setValueAtTime(EPS_FLOOR, t0);
      ng.gain.linearRampToValueAtTime(gain * 0.22, t0 + 0.005);
      ng.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + 0.036);
      ns.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      ns.start(t0, Math.random() * 0.7, 0.045);
      oscs.push(ns);
    }

    if (longestOsc) {
      registerActiveOneShot(state, longestOsc, nodes, {
        startAt: trackAsCue ? t0 : -Infinity,
        fadeGain: out,
        oscs,
      });
    }
  } catch {
    for (const o of oscs) {
      try {
        o.stop();
      } catch {
        // Ignore already stopped
      }
    }
    disconnectAll(nodes);
  }
}

/**
 * Play a pentatonic Guqin open-harmonic phrase matched to the current act key.
 */
export function playGuqinPhrase(
  state: AudioEngineInternalState,
  options: GuqinPhraseOptions = {},
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  const { notes, gain = 0.12, pan = 0, dur = 3.2, trackAsCue = false } = options;
  if (notes && notes.length > 0) {
    for (const note of notes) {
      playGuqinHarmonicNote(state, note.hz, {
        delaySec: note.delaySec ?? 0,
        gain: note.gain ?? gain,
        pan: note.pan ?? pan,
        dur: note.dur ?? dur,
        trackAsCue,
      });
    }
    return;
  }

  const isDm = state.targetMusicKey === 'act4' || state.currentProgress >= 0.75;
  const phrase: readonly [number, number, number][] = isDm
    ? [
        [587.33, 0.0, -0.26],
        [880.0, 0.28, 0.04],
        [1174.66, 0.58, 0.28],
      ]
    : [
        [523.25, 0.0, -0.26],
        [783.99, 0.26, 0.0],
        [880.0, 0.52, 0.24],
      ];

  for (const [hz, delaySec, notePan] of phrase) {
    playGuqinHarmonicNote(state, hz, {
      delaySec,
      gain,
      pan: pan !== 0 ? pan : notePan,
      dur,
      trackAsCue,
    });
  }
}

export interface BambooXiaoPhraseOptions {
  readonly baseGain?: number;
  readonly pan?: number;
  readonly trackAsCue?: boolean;
}

/**
 * Physically-modeled high-mountain Chinese Bamboo Xiao (洞箫长吟).
 */
export function playBambooXiaoPhrase(
  state: AudioEngineInternalState,
  steps: readonly BambooXiaoStep[],
  { baseGain = 0.095, pan = -0.1, trackAsCue = false }: BambooXiaoPhraseOptions = {},
): void {
  const firstStep = steps[0];
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus || !firstStep) return;
  const nodes: AudioNodeLike[] = [];
  const oscs: AudioScheduledSourceLike[] = [];
  try {
    const ctx = state.ctx;
    const t0 = ctx.currentTime + 0.14;
    const totalDur = steps.reduce((acc, s) => acc + s.dur, 0);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.16, t0);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.5, t0);
    lfoGain.gain.setValueAtTime(0.0, t0);
    lfoGain.gain.linearRampToValueAtTime(3.2, t0 + 0.9);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const bodyLpf = ctx.createBiquadFilter();
    bodyLpf.type = 'lowpass';
    bodyLpf.frequency.setValueAtTime(1650, t0);
    bodyLpf.Q.setValueAtTime(0.7, t0);

    const env = ctx.createGain();
    env.gain.setValueAtTime(EPS_FLOOR, t0);

    const panner = createPanner(state, clamp(pan, -0.65, 0.65));
    osc1.connect(bodyLpf);
    osc2.connect(g2);
    g2.connect(bodyLpf);
    bodyLpf.connect(env);
    nodes.push(osc1, osc2, g2, lfo, lfoGain, bodyLpf, env);
    if (panner) {
      nodes.push(panner);
      env.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      env.connect(state.nodes.sfxBus);
    }

    let cursor = t0;
    let prevFreq = firstStep.hz;
    let prevLvl = baseGain * (firstStep.vel ?? 1.0);
    oscs.push(lfo, osc1, osc2);

    steps.forEach((st, idx) => {
      const f = st.hz;
      const lvl = baseGain * (st.vel ?? 1.0);
      if (idx === 0) {
        osc1.frequency.setValueAtTime(f * 0.975, cursor);
        osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.28);
        osc2.frequency.setValueAtTime(f * 2.0, cursor);
        env.gain.linearRampToValueAtTime(lvl, cursor + 0.42);
      } else {
        osc1.frequency.setValueAtTime(prevFreq, cursor);
        osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.16);
        osc2.frequency.setValueAtTime(prevFreq * 2.0, cursor);
        osc2.frequency.exponentialRampToValueAtTime(f * 2.0, cursor + 0.16);
        env.gain.setValueAtTime(prevLvl, cursor);
        env.gain.linearRampToValueAtTime(lvl, cursor + 0.22);
      }
      prevFreq = f;
      prevLvl = lvl;
      cursor += st.dur;
    });
    env.gain.setValueAtTime(prevLvl, t0 + totalDur);
    env.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + totalDur + 0.85);

    const noiseBuf = getPinkNoiseBuffer(state);
    if (noiseBuf) {
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      ns.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(firstStep.hz * 1.9, t0);
      bp.Q.setValueAtTime(4.2, t0);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(EPS_FLOOR, t0);
      ng.gain.linearRampToValueAtTime(baseGain * 0.16, t0 + 0.45);
      ng.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + totalDur + 0.65);
      ns.connect(bp);
      bp.connect(ng);
      if (panner) {
        ng.connect(panner);
      } else {
        ng.connect(state.nodes.sfxBus);
      }
      ns.start(t0);
      ns.stop(t0 + totalDur + 0.9);
      oscs.push(ns);
      nodes.push(ns, bp, ng);
    }

    registerActiveOneShot(state, osc1, nodes, {
      startAt: trackAsCue ? t0 : -Infinity,
      fadeGain: env,
      oscs,
    });
    lfo.start(t0);
    osc1.start(t0);
    osc2.start(t0);
    lfo.stop(t0 + totalDur + 0.92);
    osc1.stop(t0 + totalDur + 0.92);
    osc2.stop(t0 + totalDur + 0.92);
  } catch {
    disconnectAll(nodes);
  }
}

/**
 * Play a single bamboo xiao note or phrase using the physical-modeled bamboo xiao voice.
 */
export function playBambooXiaoNote(
  state: AudioEngineInternalState,
  optionsOrHz: number | BambooXiaoNoteOptions = {},
  opts: BambooXiaoNoteOptions = {},
): void {
  const resolved: BambooXiaoNoteOptions =
    typeof optionsOrHz === 'number' ? { ...opts, hz: optionsOrHz } : optionsOrHz;
  const steps = resolved.steps?.length
    ? resolved.steps
    : [{ hz: resolved.hz ?? 587.33, dur: resolved.dur ?? 1.4, vel: resolved.vel ?? 0.9 }];
  playBambooXiaoPhrase(state, steps, {
    baseGain: resolved.baseGain ?? resolved.gain ?? 0.095,
    pan: resolved.pan ?? -0.1,
    trackAsCue: resolved.trackAsCue ?? false,
  });
}

/**
 * Act 2 Signature Climax Cue (推雾见宫 · 紫霄清韵).
 */
export function playZixiaoRevealChord(state: AudioEngineInternalState): void {
  if (!state.ctx || !state.soundOn) return;
  const now = state.ctx.currentTime;
  if (now - state.lastZixiaoClimaxTs < 9.0) return;
  state.lastZixiaoClimaxTs = now;
  cancelPendingCues(state);

  playTempleBell(state, { gain: 0.34, rate: PENTATONIC_RATES.BELL_C3, pan: 0, duckDb: -2.0 });
  playGuqinHarmonicNote(state, 523.25, {
    delaySec: 0.1,
    gain: 0.13,
    pan: -0.3,
    dur: 3.4,
    trackAsCue: true,
  });
  playGuqinHarmonicNote(state, 783.99, {
    delaySec: 0.3,
    gain: 0.14,
    pan: -0.08,
    dur: 3.2,
    trackAsCue: true,
  });
  playGuqinHarmonicNote(state, 880.0, {
    delaySec: 0.52,
    gain: 0.12,
    pan: 0.14,
    dur: 3.0,
    trackAsCue: true,
  });
  playGuqinHarmonicNote(state, 1174.66, {
    delaySec: 0.78,
    gain: 0.1,
    pan: 0.32,
    dur: 3.6,
    trackAsCue: true,
  });
  scheduleCueTimer(state, 460, () => {
    if (state.currentProgress < 0.72) {
      playDaoistQing(state, { gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: 0.12 });
    }
  });
}

/**
 * Act 4 Signature Climax Cue (破云见金殿 · 大岳破晓).
 */
export function playSummitCloudBreakClimax(state: AudioEngineInternalState): void {
  if (!state.ctx || !state.soundOn || state.sceneMode !== 'scene3d') return;
  const now = state.ctx.currentTime;
  if (now - state.lastSummitClimaxTs < 12.0) return;
  state.lastSummitClimaxTs = now;
  cancelPendingCues(state);
  state.nextEcologyAtSec = Math.max(
    state.nextEcologyAtSec || 0,
    Math.max(0, state.lastEcoUpdateSec || 0) + 18.0,
  );

  playTempleBell(state, { gain: 0.5, rate: PENTATONIC_RATES.BELL_G2, pan: -0.05, duckDb: -3.2 });
  scheduleCueTimer(state, 640, () => {
    if (state.currentProgress >= 0.76) {
      playTempleBell(state, { gain: 0.25, rate: PENTATONIC_RATES.BELL_D3, pan: 0.18, duckDb: 0 });
    }
  });

  playGuqinHarmonicNote(state, 587.33, {
    delaySec: 0.22,
    gain: 0.12,
    pan: -0.34,
    dur: 3.8,
    trackAsCue: true,
  });
  playGuqinHarmonicNote(state, 880.0, {
    delaySec: 0.56,
    gain: 0.13,
    pan: 0.04,
    dur: 3.6,
    trackAsCue: true,
  });
  playGuqinHarmonicNote(state, 1174.66, {
    delaySec: 0.94,
    gain: 0.11,
    pan: 0.34,
    dur: 4.0,
    trackAsCue: true,
  });
  playBambooXiaoPhrase(
    state,
    [
      { hz: 587.33, dur: 1.45, vel: 0.86 },
      { hz: 880.0, dur: 1.35, vel: 1.0 },
      { hz: 1046.5, dur: 1.15, vel: 0.92 },
      { hz: 1174.66, dur: 1.85, vel: 0.96 },
    ],
    { baseGain: 0.088, pan: -0.1, trackAsCue: true },
  );

  scheduleCueTimer(state, 1850, () => {
    if (state.currentProgress >= 0.78) {
      playCraneCall(state, { pan: 0.46, intensity: 0.34 });
    }
  });
}

const MOUNTAIN_BIRD_MOTIFS: ReadonlyArray<
  ReadonlyArray<{
    readonly dt: number;
    readonly f0: number;
    readonly f1: number;
    readonly dur: number;
    readonly g: number;
  }>
> = [
  [
    { dt: 0.0, f0: 2920, f1: 3680, dur: 0.12, g: 0.036 },
    { dt: 0.16, f0: 3420, f1: 2740, dur: 0.16, g: 0.032 },
    { dt: 0.38, f0: 3060, f1: 3820, dur: 0.14, g: 0.028 },
  ],
  [
    { dt: 0.0, f0: 2580, f1: 3340, dur: 0.15, g: 0.034 },
    { dt: 0.22, f0: 3180, f1: 2480, dur: 0.18, g: 0.03 },
  ],
  [
    { dt: 0.0, f0: 3180, f1: 3920, dur: 0.09, g: 0.03 },
    { dt: 0.12, f0: 3360, f1: 4080, dur: 0.09, g: 0.033 },
    { dt: 0.25, f0: 3780, f1: 2960, dur: 0.16, g: 0.029 },
    { dt: 0.46, f0: 2880, f1: 3520, dur: 0.13, g: 0.024 },
  ],
  [
    { dt: 0.0, f0: 3560, f1: 2840, dur: 0.14, g: 0.032 },
    { dt: 0.19, f0: 2720, f1: 3480, dur: 0.13, g: 0.035 },
    { dt: 0.37, f0: 3360, f1: 2620, dur: 0.17, g: 0.026 },
  ],
];

function playMountainBirdCall(state: AudioEngineInternalState, pan = 0.45): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  try {
    const ctx = state.ctx;
    const t0 = ctx.currentTime;
    const panner = createPanner(state, clamp(pan, -0.65, 0.65));
    const nodes: AudioNodeLike[] = [];
    if (panner) {
      panner.connect(state.nodes.sfxBus);
      nodes.push(panner);
    }
    const targetDest = panner ?? state.nodes.sfxBus;
    const step = state.ecoStep;
    const motif = MOUNTAIN_BIRD_MOTIFS[step % MOUNTAIN_BIRD_MOTIFS.length]!;
    const pitchScale = (0.9 + ((step * 0.073) % 0.18)) * (0.97 + Math.random() * 0.06);
    const tempoScale = 0.92 + ((step * 0.059) % 0.16);
    let lastOsc: AudioScheduledSourceLike | null = null;
    for (const nt of motif) {
      const startAt = t0 + nt.dt * tempoScale;
      const dur = nt.dur * tempoScale;
      const osc = ctx.createOscillator();
      const eg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(nt.f0 * pitchScale, startAt);
      osc.frequency.exponentialRampToValueAtTime(nt.f1 * pitchScale, startAt + dur);
      eg.gain.setValueAtTime(EPS_FLOOR, startAt);
      eg.gain.linearRampToValueAtTime(nt.g, startAt + dur * 0.32);
      eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, startAt + dur);
      osc.connect(eg);
      eg.connect(targetDest);
      osc.start(startAt);
      osc.stop(startAt + dur + 0.02);
      nodes.push(osc, eg);
      lastOsc = osc;
    }
    if (lastOsc) registerActiveOneShot(state, lastOsc, nodes);
  } catch {
    // Ignore playback errors
  }
}

function playDistantTempleMuyu(state: AudioEngineInternalState, pan = -0.46): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  try {
    const ctx = state.ctx;
    const t0 = ctx.currentTime;
    const panner = createPanner(state, clamp(pan, -0.65, 0.65));
    const nodes: AudioNodeLike[] = [];
    if (panner) {
      panner.connect(state.nodes.sfxBus);
      nodes.push(panner);
    }
    const targetDest = panner ?? state.nodes.sfxBus;
    const hits = [0.0, 0.62];
    let lastOsc: AudioScheduledSourceLike | null = null;
    for (let i = 0; i < hits.length; i++) {
      const dt = hits[i] ?? 0;
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const eg = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 392 : 330, t0 + dt);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 294 : 262, t0 + dt + 0.09);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, t0 + dt);
      bp.Q.setValueAtTime(2.8, t0 + dt);
      eg.gain.setValueAtTime(EPS_FLOOR, t0 + dt);
      eg.gain.linearRampToValueAtTime(0.055 * (i === 0 ? 1.0 : 0.78), t0 + dt + 0.006);
      eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + dt + 0.16);
      osc.connect(bp);
      bp.connect(eg);
      eg.connect(targetDest);
      osc.start(t0 + dt);
      osc.stop(t0 + dt + 0.19);
      nodes.push(osc, bp, eg);
      lastOsc = osc;
    }
    if (lastOsc) registerActiveOneShot(state, lastOsc, nodes);
  } catch {
    // Ignore playback errors
  }
}

function playPineSwell(state: AudioEngineInternalState, dir = 1): void {
  const noiseBuf = getPinkNoiseBuffer(state);
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus || !noiseBuf) return;
  try {
    const ctx = state.ctx;
    const t0 = ctx.currentTime;
    const dur = 4.4;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, t0);
    bp.frequency.exponentialRampToValueAtTime(760, t0 + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(310, t0 + dur);
    bp.Q.setValueAtTime(1.15, t0);
    const env = ctx.createGain();
    env.gain.setValueAtTime(EPS_FLOOR, t0);
    env.gain.linearRampToValueAtTime(0.044, t0 + dur * 0.42);
    env.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + dur);
    const panner = createPanner(state, -0.48 * dir);
    if (isStereoPanner(panner)) {
      panner.pan.linearRampToValueAtTime(0.48 * dir, t0 + dur);
    }
    const nodes: AudioNodeLike[] = [src, bp, env];
    src.connect(bp);
    bp.connect(env);
    if (panner) {
      nodes.push(panner);
      env.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      env.connect(state.nodes.sfxBus);
    }
    registerActiveOneShot(state, src, nodes, { fadeGain: env, oscs: [src] });
    src.start(t0, Math.random() * 0.8, dur + 0.05);
  } catch {
    // Ignore playback errors
  }
}

export interface MountainEcologyTickInput {
  readonly elapsedSec?: number;
  readonly altitudeM?: number;
  readonly hallMix?: number;
  readonly currentP?: number;
}

/**
 * Sparse, non-intrusive living mountain ecology scheduler (1 subtle breath every 14-23s).
 * Automatically silent during inspect mode, epilogue, or muted state.
 */
export function tickMountainEcology(
  state: AudioEngineInternalState,
  { elapsedSec = 0, altitudeM = 600, hallMix = 0, currentP = 0 }: MountainEcologyTickInput,
): void {
  if (!state.ctx || !state.soundOn || state.sceneMode !== 'scene3d' || state.inspectDuckActive) {
    return;
  }
  if (
    state.lastEcoUpdateSec < 0 ||
    elapsedSec - state.lastEcoUpdateSec > 3.0 ||
    elapsedSec < state.lastEcoUpdateSec
  ) {
    state.lastEcoUpdateSec = elapsedSec;
    state.nextEcologyAtSec = elapsedSec + 15.0;
    return;
  }
  state.lastEcoUpdateSec = elapsedSec;
  if (elapsedSec < state.nextEcologyAtSec) return;
  state.ecoStep += 1;
  const jitter = 14.0 + ((state.ecoStep * 3.7) % 8.5);
  state.nextEcologyAtSec = elapsedSec + jitter;
  if (state.activeOneShotCount > 5) return;

  const side = state.ecoStep % 2 === 0 ? 1 : -1;
  if (altitudeM < 720 || currentP < 0.35) {
    // Act 1 Taizipo: varied mountain songbird phrases
    playMountainBirdCall(state, side * 0.5);
  } else if (altitudeM < 940 || currentP < 0.55) {
    // Act 2 Zixiao Plaza: distant temple muyu & cliffside birds (muted inside hall)
    if (hallMix > 0.45) return;
    if (state.ecoStep % 2 === 0) playDistantTempleMuyu(state, side * 0.48);
    else playMountainBirdCall(state, side * 0.54);
  } else if (altitudeM < 1590 || currentP < 0.82) {
    // Act 3 Nanyan & Three Heaven Gates: pine canyon wind & subtle cliff bird (ZERO summit cranes here!)
    if (state.ecoStep % 2 === 0) playPineSwell(state, side);
    else if (altitudeM < 1320) playMountainBirdCall(state, side * 0.54);
    else playPineSwell(state, -side);
  } else if (currentP < 0.92) {
    // Act 4 Cool Twilight & Starfall Recall: hushed alpine wind & sparse harmonic (respect twilight crane suppression!)
    if (state.ecoStep % 2 === 0) playPineSwell(state, side);
    else {
      playGuqinHarmonicNote(state, side > 0 ? 880.0 : 587.33, {
        gain: 0.055,
        pan: side * 0.46,
        dur: 3.6,
      });
    }
  } else if (state.ecoStep % 2 === 0) {
    // Act 4 Sunlit Golden Summit: ceremonial temple bell & guqin harmonics (spatial crane calls owned by act4-jinding.ts)
    playTempleBell(state, {
      gain: 0.15,
      rate: PENTATONIC_RATES.BELL_D3,
      pan: side * 0.5,
      duckDb: 0,
    });
  } else {
    playGuqinHarmonicNote(state, side > 0 ? 880.0 : 587.33, {
      gain: 0.065,
      pan: side * 0.46,
      dur: 3.6,
    });
  }
}
