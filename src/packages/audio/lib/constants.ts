/**
 * Wudang Qingyun — Audio Engine Constants, Scales, Math & Pure Mix Curves.
 * Pure leaf module: URL registries, pentatonic pitch tables, math utilities,
 * deterministic PRNG, spatial pan math, and act crossfade curves.
 */
import type {
  AmbienceTrackKey,
  AudioCameraLike,
  AudioTrackKey,
  LoopEntry,
  MusicTrackKey,
  PentatonicRates,
  PrologueMixCurve,
  Scene3DMixWeights,
  SceneMode,
  SfxTrackKey,
  ZeroDeadAirGuardResult,
} from './types';

export const MUSIC_TRACK_KEYS: readonly MusicTrackKey[] = [
  'prologue',
  'act1',
  'act23',
  'act3',
  'act4',
];

export function isMusicTrackKey(key: AudioTrackKey | null | undefined): key is MusicTrackKey {
  return (
    key === 'prologue' || key === 'act1' || key === 'act23' || key === 'act3' || key === 'act4'
  );
}

/**
 * Determine which heavy long-form BGM AudioBuffers must stay resident in RAM for the current
 * scene mode and route progress. Keeps active + immediate crossfade neighbor (<= 2 tracks during
 * ascent, 1 track at Summit / Epilogue) while releasing distant ~40–90 MB decoded PCM buffers.
 */
function addRetainedForScene3DProgress(p: number, out: Set<MusicTrackKey>): void {
  if (p < 0.16) {
    out.add('act1');
  } else if (p < 0.48) {
    out.add('act1');
    out.add('act23');
  } else if (p < 0.65) {
    out.add('act23');
    out.add('act3');
  } else if (p < 0.86) {
    out.add('act3');
    out.add('act4');
  } else {
    out.add('act4');
  }
}

export function getRetainedMusicBuffers(
  sceneMode: SceneMode,
  currentP: number,
  targetMusicKey: AudioTrackKey | null,
  preloadP?: number,
  outSet?: Set<MusicTrackKey>,
): ReadonlySet<MusicTrackKey> {
  const keep = outSet ?? new Set<MusicTrackKey>();
  keep.clear();
  if (isMusicTrackKey(targetMusicKey)) {
    keep.add(targetMusicKey);
  }
  if (sceneMode === 'idle') {
    for (const k of MUSIC_TRACK_KEYS) keep.add(k);
    return keep;
  }
  if (sceneMode === 'prologue') {
    keep.add('prologue');
    keep.add('act1');
    return keep;
  }
  if (sceneMode === 'epilogue') {
    if (keep.size === 0) {
      keep.add(currentP >= 0.76 ? 'act4' : 'act23');
    }
    return keep;
  }
  // scene3d: retain active act + immediate crossfade neighbor, plus active lookahead preload target
  // so syncAudioStemsForProgress(targetP) and evictDistantMusicBuffers(currentP) never thrash fetches!
  addRetainedForScene3DProgress(currentP, keep);
  if (
    typeof preloadP === 'number' &&
    Number.isFinite(preloadP) &&
    Math.abs(preloadP - currentP) > 0.001 &&
    Math.abs(preloadP - currentP) <= 0.36
  ) {
    addRetainedForScene3DProgress(preloadP, keep);
  }
  return keep;
}

export const SOUNDTRACK_URLS: Readonly<Record<MusicTrackKey, string>> = {
  prologue: '/soundtrack/oss_prologue_meditation01_62s.mp3',
  act1: '/soundtrack/oss_act1_ripples.mp3',
  act23: '/soundtrack/oss_act23_meditation02.mp3',
  act3: '/soundtrack/oss_act3_eastern_thought.mp3',
  act4: '/soundtrack/oss_act4_waterlily.mp3',
};

export const AMBIENCE_URLS: Readonly<Record<AmbienceTrackKey, string>> = {
  stream: '/opening_candidates/audio_lite/stream_lite.mp3',
  wind: '/opening_candidates/audio_lite/wind_lite.mp3',
};

export const SFX_URLS: Readonly<Record<SfxTrackKey, string>> = {
  bell: '/opening_candidates/audio_lite/bell_lite.mp3',
  qing: '/opening_candidates/audio_lite/chime_lite.mp3',
  wood: '/opening_candidates/audio_lite/wood_mortise.mp3',
  seal: '/opening_candidates/audio_lite/seal_stamp.mp3',
  paper: '/opening_candidates/audio_lite/paper_flip.mp3',
};

export const ALL_URLS: Readonly<Record<AudioTrackKey, string>> = {
  ...SOUNDTRACK_URLS,
  ...AMBIENCE_URLS,
  ...SFX_URLS,
};

/** Harmonically unified pentatonic palettes matched to remastered C/Am (Acts 1-3) & Dm (Act 4). */
export const SCALE_C_PENTATONIC_HZ: readonly number[] = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5,
];
export const SCALE_D_MINOR_PENT_HZ: readonly number[] = [
  587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66,
];

/** Exact 12-TET pentatonic playbackRate ratios for bell (C3 root) & qing (G4 root). */
export const PENTATONIC_RATES: PentatonicRates = Object.freeze({
  BELL_G2: 0.74915, // -5 st (G2)
  BELL_A2: 0.8409, // -3 st (A2)
  BELL_C3: 1.0, //  0 st (C3)
  BELL_D3: 1.12246, // +2 st (D3)
  QING_E4: 0.8409, // -3 st (E4)
  QING_G4: 1.0, //  0 st (G4)
  QING_A4: 1.12246, // +2 st (A4)
  QING_C5: 1.33484, // +5 st (C5)
});

export const BELL_ALLOWED_RATES: readonly number[] = [0.74915, 0.8409, 1.0, 1.12246];
export const QING_ALLOWED_RATES: readonly number[] = [0.74915, 0.8409, 1.0, 1.12246, 1.33484];

export const EPS_FLOOR = 0.0001;
export const MASTER_NOMINAL_GAIN = 0.78;
export const PARAM_MIN_INTERVAL_MS = 45;
export const WATER_DROP_COOLDOWN_MS = 75;
export const MAX_WATER_VOICES = 5;
export const REVERB_DURATION_SEC = 3.2;

export function quantizePentatonicRate(rate: number, allowed: readonly number[]): number {
  const fallback = allowed[0] ?? 1.0;
  const r = Number.isFinite(rate) && rate > 0 ? rate : 1.0;
  let best = fallback;
  let bestDist = Infinity;
  for (const cand of allowed) {
    if (Math.abs(r - cand) < 1e-4) return cand;
    const d = Math.abs(Math.log2(r / cand));
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(x: number, edge0: number, edge1: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Deterministic PRNG (Mulberry32) so procedural reverb IR & pink noise are reproducible & warm.
 */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute gentle headphone-friendly stereo pan [-0.68, +0.68] from 3D world position.
 */
export function computePanFrom3D(
  worldX: number,
  worldZ?: number,
  camera?: AudioCameraLike | null,
): number {
  if (!camera || typeof worldX !== 'number') return 0;
  try {
    const dx = worldX - camera.position.x;
    const dz = (typeof worldZ === 'number' ? worldZ : camera.position.z - 6) - camera.position.z;
    const dist = Math.hypot(dx, dz) + 0.001;
    const e = camera.matrixWorld?.elements;
    if (e && e.length >= 12) {
      const rx = e[0] ?? 1;
      const rz = e[2] ?? 0;
      const dot = (dx * rx + dz * rz) / dist;
      return clamp(dot * 0.72, -0.68, 0.68);
    }
    return clamp((dx / Math.max(6, dist)) * 0.68, -0.68, 0.68);
  } catch {
    return 0;
  }
}

/**
 * Pure elevation & crossfade weight curve across the 3 Prologue chapters + Act 1 dissolve.
 */
export function computePrologueMixCurve(
  pos: number,
  dissolveStart = 3.0,
  maxPos = 3.45,
): PrologueMixCurve {
  const p = clamp(pos, 0, maxPos);
  const alt =
    p < 1.0
      ? lerp(580, 740, p)
      : p < 2.0
        ? lerp(740, 1080, p - 1.0)
        : lerp(1080, 620, Math.min(1, p - 2.0));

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
    const handoffU =
      p > dissolveStart ? clamp((p - dissolveStart) / (maxPos - dissolveStart), 0, 1) : 0;
    const musicFade = Math.cos(handoffU * Math.PI * 0.5);
    wTheme = lerp(0.64, 0.58, f) * musicFade;
    wStream = lerp(0.04, 0.14, handoffU);
    wWind = lerp(0.15, 0.06, f) * (1.0 - handoffU * 0.75);
  }
  return { alt, wTheme, wStream, wWind };
}

export interface Scene3DMixWeightsInput {
  readonly currentP: number;
  readonly morningMix: number;
  readonly nanyanEnter: number;
  readonly nanyanMix: number;
  readonly mistGateMix: number;
  readonly summitMix: number;
  readonly hallInteriorMix?: number;
  readonly hasAct3?: boolean;
  readonly windScale?: number;
}

/**
 * Pure equal-power 4-Act crossfade & spatial ambience weights for the 3D Main Stage.
 */
export function computeScene3DMixWeights({
  currentP,
  morningMix,
  nanyanEnter,
  nanyanMix,
  mistGateMix,
  summitMix,
  hallInteriorMix = 0,
  hasAct3 = false,
  windScale = 1.0,
}: Scene3DMixWeightsInput): Scene3DMixWeights {
  const hallMix = clamp(hallInteriorMix || 0, 0, 1);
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
  const wAct23 =
    MUSIC_LEVEL *
    eqAct2Base *
    eqAct2Keep *
    (hasAct3 ? 1.0 : 1.0 - mistGateMix * 0.35) *
    preSummitMask;
  const wAct3 = hasAct3 ? MUSIC_LEVEL * eqAct3 * (1.0 - mistGateMix * 0.28) * preSummitMask : 0.0;
  const wAct4 = MUSIC_LEVEL * eqAct4;

  const desiredPrimary: MusicTrackKey =
    wAct4 >= wAct3 && wAct4 >= wAct23 && wAct4 >= wAct1
      ? 'act4'
      : wAct3 >= wAct23 && wAct3 >= wAct1
        ? 'act3'
        : wAct23 >= wAct1
          ? 'act23'
          : 'act1';

  const hallWindDuck = 1.0 - hallMix * 0.62;
  const wStream =
    lerp(0.14, 0.022, u12) *
    (1.0 - nanyanEnter * 0.88) *
    (1.0 - u34 * 0.95) *
    (1.0 - hallMix * 0.75);
  const safeWindScale = Number.isFinite(windScale) ? clamp(windScale, 0.35, 1.45) : 1.0;
  const wWind =
    (0.008 + nanyanMix * 0.14 + mistGateMix * 0.17 + summitMix * 0.085) *
    hallWindDuck *
    safeWindScale;

  return { hallMix, wAct1, wAct23, wAct3, wAct4, desiredPrimary, wStream, wWind };
}

export interface ZeroDeadAirGuardInput {
  readonly loops: Readonly<Partial<Record<AudioTrackKey, LoopEntry>>>;
  readonly desiredPrimary: MusicTrackKey;
  readonly wAct1: number;
  readonly wAct23: number;
  readonly wAct3: number;
  readonly wAct4: number;
}

/**
 * Zero dead-air fast act-jump guard: keep outgoing track alive until incoming track decodes.
 */
export function applyZeroDeadAirGuard({
  loops,
  desiredPrimary,
  wAct1,
  wAct23,
  wAct3,
  wAct4,
}: ZeroDeadAirGuardInput): ZeroDeadAirGuardResult {
  let outAct1 = wAct1;
  let outAct23 = wAct23;
  let outAct3 = wAct3;
  let outAct4 = wAct4;
  let prologueFallback: number | null = null;

  if (!loops[desiredPrimary]) {
    const desiredEnergy = Math.hypot(wAct1, wAct23, wAct3, wAct4);
    const availEnergy = Math.hypot(
      loops.act1 ? outAct1 : 0,
      loops.act23 ? outAct23 : 0,
      loops.act3 ? outAct3 : 0,
      loops.act4 ? outAct4 : 0,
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
