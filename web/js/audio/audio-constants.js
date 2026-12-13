/**
 * Wudang Qingyun — Audio Engine Constants, Scales, Math & Procedural Buffers
 * ==========================================================================
 * Pure leaf module (zero engine imports): URL registries, pentatonic pitch
 * tables, math utilities, deterministic PRNG, procedural 3.2s Mountain/Hall
 * impulse response, pink-noise buffer builder, and act crossfade curves.
 */

export const CACHE_VER = 'v=7';

export const SOUNDTRACK_URLS = {
  prologue: `/soundtrack/oss_prologue_meditation01_62s.mp3?${CACHE_VER}`,
  act1: `/soundtrack/oss_act1_ripples.mp3?${CACHE_VER}`,
  act23: `/soundtrack/oss_act23_meditation02.mp3?${CACHE_VER}`,
  act3: `/soundtrack/oss_act3_eastern_thought.mp3?${CACHE_VER}`,
  act4: `/soundtrack/oss_act4_waterlily.mp3?${CACHE_VER}`
};

export const AMBIENCE_URLS = {
  stream: `/opening_candidates/audio_lite/stream_lite.mp3?${CACHE_VER}`,
  wind: `/opening_candidates/audio_lite/wind_lite.mp3?${CACHE_VER}`
};

export const SFX_URLS = {
  bell: `/opening_candidates/audio_lite/bell_lite.mp3?${CACHE_VER}`,
  qing: `/opening_candidates/audio_lite/chime_lite.mp3?${CACHE_VER}`,
  wood: `/opening_candidates/audio_lite/wood_mortise.mp3?${CACHE_VER}`,
  seal: `/opening_candidates/audio_lite/seal_stamp.mp3?${CACHE_VER}`,
  paper: `/opening_candidates/audio_lite/paper_flip.mp3?${CACHE_VER}`
};

export const ALL_URLS = { ...SOUNDTRACK_URLS, ...AMBIENCE_URLS, ...SFX_URLS };

// Harmonically unified pentatonic palettes matched to remastered C/Am (Acts 1-3) & Dm (Act 4)
export const SCALE_C_PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5 D5 E5 G5 A5 C6
export const SCALE_D_MINOR_PENT_HZ = [587.33, 698.46, 783.99, 880.00, 1046.50, 1174.66]; // D5 F5 G5 A5 C6 D6

// Exact 12-TET pentatonic playbackRate ratios for bell (C3 root) & qing (G4 root) — zero microtonal drift!
export const PENTATONIC_RATES = Object.freeze({
  BELL_G2: 0.74915, // -5 st (G2)
  BELL_A2: 0.84090, // -3 st (A2)
  BELL_C3: 1.00000, //  0 st (C3)
  BELL_D3: 1.12246, // +2 st (D3)
  QING_E4: 0.84090, // -3 st (E4)
  QING_G4: 1.00000, //  0 st (G4)
  QING_A4: 1.12246, // +2 st (A4)
  QING_C5: 1.33484  // +5 st (C5)
});

export const BELL_ALLOWED_RATES = [0.74915, 0.84090, 1.00000, 1.12246];
export const QING_ALLOWED_RATES = [0.74915, 0.84090, 1.00000, 1.12246, 1.33484];

export const EPS_FLOOR = 0.0001;
export const MASTER_NOMINAL_GAIN = 0.78;
export const PARAM_MIN_INTERVAL_MS = 45; // <= ~22 Hz AudioParam updates (no 60fps spam)
export const WATER_DROP_COOLDOWN_MS = 75;
export const MAX_WATER_VOICES = 5;

export const AUDIO_NODE_FIELDS = [
  'masterGain',
  'masterLimiter',
  'dryBus',
  'reverbSendHPF',
  'reverbConvolver',
  'reverbReturnGain',
  'musicBus',
  'musicDuckBus',
  'inspectDuckGain',
  'inspectLpf',
  'musicReverbSend',
  'ambienceBus',
  'ambienceReverbSend',
  'sfxBus',
  'sfxReverbSend'
];

export const DISPOSE_RESET_STATE = Object.freeze({
  activeOneShotCount: 0,
  activeWaterVoices: 0,
  midRequested: false,
  act3Requested: false,
  summitRequested: false,
  sfxRequested: false,
  inspectDuckActive: false,
  nextEcologyAtSec: 16.0,
  _lastEcoUpdateSec: -1,
  lastZixiaoClimaxTs: -999,
  lastSummitClimaxTs: -999,
  _pinkNoiseBuffer: null,
  _wasRunningBeforeHidden: false,
  soundOn: false,
  initialized: false,
  sceneMode: 'idle'
});

export function quantizePentatonicRate(rate, allowed) {
  const r = Number.isFinite(rate) && rate > 0 ? rate : 1.0;
  let best = allowed[0];
  let bestDist = Infinity;
  for (let i = 0; i < allowed.length; i++) {
    const cand = allowed[i];
    if (Math.abs(r - cand) < 1e-4) return cand;
    const d = Math.abs(Math.log2(r / cand));
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(x, edge0, edge1) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

/**
 * Deterministic PRNG (Mulberry32) so procedural reverb IR & pink noise are reproducible & warm.
 */
export function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6D2B79F5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute gentle headphone-friendly stereo pan [-0.68, +0.68] from 3D world position.
 */
export function computePanFrom3D(worldX, worldZ, camera) {
  if (!camera || typeof worldX !== 'number') return 0;
  try {
    const dx = worldX - camera.position.x;
    const dz = (typeof worldZ === 'number' ? worldZ : camera.position.z - 6) - camera.position.z;
    const dist = Math.hypot(dx, dz) + 0.001;
    // Camera right vector from matrixWorld columns (col 0 = right)
    const e = camera.matrixWorld?.elements;
    if (e && e.length >= 12) {
      const rx = e[0];
      const rz = e[2];
      const dot = (dx * rx + dz * rz) / dist;
      return clamp(dot * 0.72, -0.68, 0.68);
    }
    return clamp((dx / Math.max(6, dist)) * 0.68, -0.68, 0.68);
  } catch (_) {
    return 0;
  }
}

/**
 * Generate a 3.2-second stereo decorrelated mountain-courtyard / cloud-sea impulse response.
 * Early reflections emulate stone palace walls; late diffuse tail uses progressive air damping.
 */
export function buildMountainHallIR(ctx, durationSec = 3.2) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const ir = ctx.createBuffer(2, len, sr);
  const chL = ir.getChannelData(0);
  const chR = ir.getChannelData(1);
  const rng = createRng(14122026);

  // 1. Stone courtyard & eaves early reflections (t_sec, gainL, gainR)
  const earlyTaps = [
    [0.014, 0.42, 0.24],
    [0.023, 0.22, 0.39],
    [0.037, 0.31, 0.19],
    [0.052, 0.18, 0.29],
    [0.071, 0.21, 0.15],
    [0.094, 0.14, 0.18],
    [0.122, 0.11, 0.09]
  ];
  for (const [sec, gl, gr] of earlyTaps) {
    const idx = Math.floor(sec * sr);
    if (idx < len) {
      chL[idx] += gl;
      chR[idx] += gr;
    }
  }

  // 2. Smooth frequency-damped diffuse canyon tail (progressive 1-pole lowpass)
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const attack = 1.0 - Math.exp(-t / 0.045);
    const decay = Math.exp(-t / 0.92);
    // Air absorption: brighter early (coeff ~0.48), warmer darker late (coeff ~0.07)
    const alpha = lerp(0.48, 0.07, clamp(t / durationSec, 0, 1));
    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    lpL += alpha * (nL - lpL);
    lpR += alpha * (nR - lpR);
    // Subtle cross-feed for natural spacious stereo bloom
    const env = attack * decay * 0.22;
    chL[i] += (lpL * 0.88 + lpR * 0.12) * env;
    chR[i] += (lpR * 0.88 + lpL * 0.12) * env;
  }

  // Normalize RMS energy so wet gain knob behaves consistently across sample rates
  let energy = 0;
  for (let i = 0; i < len; i++) {
    energy += chL[i] * chL[i] + chR[i] * chR[i];
  }
  const scale = 0.85 / Math.sqrt(energy / 2 + 1e-12);
  for (let i = 0; i < len; i++) {
    chL[i] *= scale;
    chR[i] *= scale;
  }
  return ir;
}

/**
 * Paul Kellet 7-pole pink-noise AudioBuffer (0 extra download bytes) for spatial wind/silk SFX.
 */
export function buildPinkNoiseBuffer(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 1.8);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const rng = createRng(16122026);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
    b6 = white * 0.115926;
  }
  return buf;
}

/**
 * Pure elevation & crossfade weight curve across the 3 Prologue chapters + Act 1 dissolve.
 */
export function computePrologueMixCurve(pos, dissolveStart = 3.0, maxPos = 3.45) {
  const p = clamp(pos, 0, maxPos);
  // Smooth elevation arc across prologue chapters (600m -> 1050m -> 600m arrival)
  const alt = p < 1.0
    ? lerp(580, 740, p)
    : (p < 2.0 ? lerp(740, 1080, p - 1.0) : lerp(1080, 620, Math.min(1, p - 2.0)));

  let wTheme = 0.62;
  let wStream = 0.14;
  let wWind = 0.04;

  if (p < 1.0) {
    wTheme = 0.62;
    wStream = lerp(0.15, 0.09, p);
    wWind = lerp(0.03, 0.08, p);
  } else if (p < 2.0) {
    const f = p - 1.0;
    wTheme = 0.64;
    wStream = lerp(0.09, 0.04, f);
    wWind = lerp(0.08, 0.15, f);
  } else {
    const f = clamp(p - 2.0, 0, 1);
    // During dissolveStart -> maxPos, prologue music crossfades via cosine curve into Act 1
    // while the mountain brook STAYS ALIVE seamlessly into Terrace 1!
    const handoffU = p > dissolveStart ? clamp((p - dissolveStart) / (maxPos - dissolveStart), 0, 1) : 0;
    const musicFade = Math.cos(handoffU * Math.PI * 0.5);
    wTheme = lerp(0.64, 0.58, f) * musicFade;
    wStream = lerp(0.04, 0.14, handoffU); // Smoothly swells right back into Act 1 Mirror Pool!
    wWind = lerp(0.15, 0.06, f) * (1.0 - handoffU * 0.75);
  }
  return { alt, wTheme, wStream, wWind };
}

/**
 * Pure equal-power 4-Act crossfade & spatial ambience weights for the 3D Main Stage.
 */
export function computeScene3DMixWeights({
  currentP, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix = 0, hasAct3 = false, windScale = 1.0
}) {
  const hallMix = clamp(hallInteriorMix || 0, 0, 1);
  // Equal-power 4-Act crossfade weights (Act 1 Ripples -> Act 2 Zixiao -> Act 3 Nanyan Eastern Thought -> Act 4 Summit Water Lily)
  // Gracefully falls back to act23 during Act 3 if act3 is not yet decoded (zero dead air!)
  const MUSIC_LEVEL = 0.62;
  const u12 = clamp(morningMix, 0, 1);
  const u23 = hasAct3 ? clamp(nanyanEnter, 0, 1) : 0.0;
  const u34 = smoothstep(currentP, 0.73, 0.84);
  const eqAct1 = Math.cos(u12 * Math.PI * 0.5);
  const eqAct2Base = Math.sin(u12 * Math.PI * 0.5);
  const eqAct2Keep = Math.cos(u23 * Math.PI * 0.5);
  const eqAct3 = Math.sin(u23 * Math.PI * 0.5);
  const preSummitMask = Math.cos(u34 * Math.PI * 0.5);
  const eqAct4 = Math.sin(u34 * Math.PI * 0.5);

  const wAct1 = MUSIC_LEVEL * eqAct1 * (1.0 - nanyanEnter * 0.85) * preSummitMask;
  const wAct23 = MUSIC_LEVEL * eqAct2Base * eqAct2Keep * (hasAct3 ? 1.0 : (1.0 - mistGateMix * 0.35)) * preSummitMask;
  const wAct3 = hasAct3 ? MUSIC_LEVEL * eqAct3 * (1.0 - mistGateMix * 0.28) * preSummitMask : 0.0;
  const wAct4 = MUSIC_LEVEL * eqAct4;

  const desiredPrimary = (wAct4 >= wAct3 && wAct4 >= wAct23 && wAct4 >= wAct1)
    ? 'act4'
    : (wAct3 >= wAct23 && wAct3 >= wAct1 ? 'act3' : (wAct23 >= wAct1 ? 'act23' : 'act1'));

  // Natural spatial ambience (calibrated to mastered seamless stereo loops + Zixiao Hall interior acoustic shelter!)
  const hallWindDuck = 1.0 - hallMix * 0.62;
  const wStream = lerp(0.14, 0.022, u12) * (1.0 - nanyanEnter * 0.88) * (1.0 - u34 * 0.95) * (1.0 - hallMix * 0.75);
  const safeWindScale = Number.isFinite(windScale) ? clamp(windScale, 0.35, 1.45) : 1.0;
  const wWind = (0.008 + nanyanMix * 0.14 + mistGateMix * 0.17 + summitMix * 0.085) * hallWindDuck * safeWindScale;

  return { hallMix, wAct1, wAct23, wAct3, wAct4, desiredPrimary, wStream, wWind };
}

/**
 * Zero dead-air fast act-jump guard: keep outgoing track alive until incoming track decodes.
 */
export function applyZeroDeadAirGuard({ loops, desiredPrimary, wAct1, wAct23, wAct3, wAct4 }) {
  let outAct1 = wAct1, outAct23 = wAct23, outAct3 = wAct3, outAct4 = wAct4;
  let prologueFallback = null;
  if (!loops[desiredPrimary]) {
    const desiredEnergy = Math.hypot(wAct1, wAct23, wAct3, wAct4);
    const availEnergy = Math.hypot(
      loops.act1 ? outAct1 : 0,
      loops.act23 ? outAct23 : 0,
      loops.act3 ? outAct3 : 0,
      loops.act4 ? outAct4 : 0
    );
    if (desiredEnergy > 0.05 && availEnergy < desiredEnergy * 0.55) {
      if (loops.act3) outAct3 = Math.max(outAct3, desiredEnergy);
      else if (loops.act23) outAct23 = Math.max(outAct23, desiredEnergy);
      else if (loops.act1) outAct1 = Math.max(outAct1, desiredEnergy);
      else if (loops.act4) outAct4 = Math.max(outAct4, desiredEnergy);
      else if (loops.prologue) prologueFallback = desiredEnergy;
    }
  }
  return { outAct1, outAct23, outAct3, outAct4, prologueFallback };
}

/**
 * Construct the full spatial Web Audio bus graph (master limiter, dry/reverb, music, ambience, SFX).
 */
export function createAudioBusGraph(ctx) {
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
  reverbConvolver.buffer = buildMountainHallIR(ctx, 3.2);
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
    masterLimiter, masterGain, dryBus, reverbSendHPF, reverbConvolver, reverbReturnGain,
    musicBus, musicDuckBus, inspectDuckGain, inspectLpf, musicReverbSend,
    ambienceBus, ambienceReverbSend, sfxBus, sfxReverbSend
  };
}

/**
 * Wire per-stem spatial filter/panner routing chain for continuous music & ambience loops.
 */
export function connectLoopChain({ ctx, key, src, gain, createPanner, musicBus, ambienceBus }) {
  let panner = null;
  let filter = null;
  let hallLpf = null;

  if (key === 'stream') {
    // Silky warm mountain brook LPF + off-axis stereo brook placement
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(9800, ctx.currentTime);
    filter.Q.setValueAtTime(0.6, ctx.currentTime);
    panner = createPanner(-0.34);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(ambienceBus);
  } else if (key === 'wind') {
    // Warm Wudang pine-wind (松涛) shelf + interior hall occlusion LPF + gently drifting stereo field
    filter = ctx.createBiquadFilter();
    filter.type = 'highshelf';
    filter.frequency.setValueAtTime(3600, ctx.currentTime);
    filter.gain.setValueAtTime(-1.8, ctx.currentTime);
    hallLpf = ctx.createBiquadFilter();
    hallLpf.type = 'lowpass';
    hallLpf.frequency.setValueAtTime(14000, ctx.currentTime);
    hallLpf.Q.setValueAtTime(0.55, ctx.currentTime);
    panner = createPanner(0.18);
    src.connect(filter);
    filter.connect(hallLpf);
    hallLpf.connect(gain);
    gain.connect(panner);
    panner.connect(ambienceBus);
  } else if (key === 'act23' || key === 'act3') {
    // Gentle sheen filter opening with elevation & warming slightly inside Zixiao Hall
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
