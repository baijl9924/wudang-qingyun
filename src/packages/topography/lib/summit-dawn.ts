/**
 * Scroll-Driven 5-Stage Golden Summit Dawn & Starfall Recall Choreography (#34 + #32).
 *
 * Keeps scroll sovereignty 100% with the climber (no autoplay, no scroll lock).
 * Choreographs the cinematic Cold-Twilight Prototype -> Wide 44m Starfall Recall ->
 * Memory-Stardust Cloud Break & Molten Golden Solidification arc:
 *   72%-78%   : Cold mist along Three Heaven Gates (nearest treads clear; HDRI swap cushioned at 76%)
 *   78%-85.5% : Cool silver-blue pre-dawn rim -> upper cloud veil half-opens to reveal Golden Hall
 *               copper ridge prototype & misty Xuanwu cloud-silhouette -> Northern 7 Stars gather light
 *   85.5%-92% : Wide-open 44m Sky-Mirror twilight recall (Dual-Star fall + 44m Star-Abyss + Dual Veils
 *               + Real 3D Interlocking Twelve-Beams Phantom) while Golden Hall & Xuanwu remain veiled prototypes
 *   92%-96.6% : Memory stardust converges inward -> cloud curtains part wide -> molten dawn light pours
 *               onto Golden Hall bronze body & Sky-Mirror -> Xuanwu condenses into sculptural monument!
 *   96.6%-99% : Quiet majestic solidified Golden Summit framing for finale verse & Taiji seal.
 */
import { clamp01, smoothstep } from './math';

export const DAWN_MARKS = Object.freeze({
  MIST_IN_START: 0.72,
  RIM_GOLD_START: 0.78,
  RIDGE_REVEAL_START: 0.818,
  RECALL_VIEW_P: 0.855,
  HALL_LIT_START: 0.922,
  XUANWU_VIEW_START: 0.926,
  QUIET_VIEW_START: 0.962,
  DAWN_COMPLETE_P: 0.968,
} as const);

export type EnvSlot = 'dawn' | 'hold' | 'sunrise';
export type EnvKey = 'fallback' | 'dawn' | 'sunrise';
export type TerraceChimeCue = 'zixiao' | 'summit' | null;

export interface SummitDawnOptions {
  readonly reducedMotion?: boolean;
  readonly lowTier?: boolean;
}

export interface SummitDawnState {
  readonly p: number;
  readonly coldMistMix: number;
  readonly cloudRimMix: number;
  readonly curtainUpperOpen: number;
  readonly curtainLowerOpen: number;
  readonly ridgeGlintMix: number;
  readonly hallBodyMix: number;
  readonly xuanwuSilhouetteMix: number;
  readonly starChargeMix: number;
  readonly xuanwuMix: number;
  readonly quietSummitMix: number;
  readonly dawnProgress: number;
  readonly envSlot: EnvSlot;
  readonly envSwapDip: number;
  readonly windScale: number;
  readonly coldMistDensity: number;
  readonly portalMistCap: number;
  readonly reducedMotion: boolean;
  readonly lowTier: boolean;
  readonly settledAt92: boolean;
}

export type MutableSummitDawnState = { -readonly [K in keyof SummitDawnState]: SummitDawnState[K] };

export interface RouteAudioState {
  readonly currentP: number;
  readonly morningMix: number;
  readonly nanyanEnter: number;
  readonly nanyanMix: number;
  readonly mistGateMix: number;
  readonly summitMix: number;
  readonly ridgeGlintMix: number;
  readonly windScale: number;
}

export type MutableRouteAudioState = { -readonly [K in keyof RouteAudioState]: RouteAudioState[K] };

export interface TerraceChimeInput {
  readonly routeP?: number;
  readonly prevRouteP?: number;
  readonly morningMix?: number;
  readonly ridgeGlintMix?: number;
  readonly audioOn?: boolean;
  readonly inEpilogue?: boolean;
  readonly inspecting?: boolean;
  readonly programmaticJump?: boolean;
}

export interface TerraceChimeTransition {
  readonly nextTier: number;
  readonly cue: TerraceChimeCue;
}

export type MutableTerraceChimeTransition = {
  -readonly [K in keyof TerraceChimeTransition]: TerraceChimeTransition[K];
};

export interface SummitCameraFovOptions {
  readonly aspect?: number;
  readonly inspecting?: boolean;
  readonly sealChargeCur?: number;
  readonly vel?: number;
  readonly reducedMotion?: boolean;
}

export interface SummitEnvSwapState {
  activeKey: EnvKey;
  swapMul: number;
}

export interface SummitEnvSwapOptions {
  readonly envSlot?: EnvSlot;
  readonly hasSunrise?: boolean;
  readonly hasDawn?: boolean;
  readonly dt?: number;
  readonly reducedMotion?: boolean;
}

export interface SummitEnvSwapResult {
  readonly swapTo: EnvKey | null;
  readonly swapMul: number;
}

export type MutableSummitEnvSwapResult = {
  -readonly [K in keyof SummitEnvSwapResult]: SummitEnvSwapResult[K];
};

/**
 * Pure continuous dawn state evaluated from displayed route progress `p` (0..1).
 * Monotonic within each channel so slow scrolling reveals every beat, fast scrolling
 * lands cleanly at the destination, and scrolling back reverses light and mist smoothly.
 */
export function computeSummitDawnState(
  p: number,
  options: SummitDawnOptions = {},
  out?: MutableSummitDawnState,
): SummitDawnState {
  const { reducedMotion = false, lowTier = false } = options;
  const pc = Number.isFinite(p) ? clamp01(p) : 0;

  // Stage 1 (72%-78%): Cold alpine mist along Three Heaven Gates (bell peak at 75.8%, fades by ~83.5%)
  const mistRise = smoothstep(pc, 0.708, 0.754);
  const mistClear = 1.0 - smoothstep(pc, 0.772, 0.838);
  const coldMistMix = clamp01(mistRise * mistClear);

  // Stage 2 (78%-85.5%): Restrained twilight rim warming (0 -> 0.40) so recall stays cool-cyan;
  // surges to full 1.0 molten sunrise rim during memory-stardust cloud break (91.8%-95.8%)!
  const cloudRimMix = clamp01(
    smoothstep(pc, 0.776, 0.836) * 0.4 + smoothstep(pc, 0.918, 0.958) * 0.6,
  );

  // Stage 3 (81.5%-85.5%): Upper cloud curtain lifts halfway -> reveals Golden Hall copper ridge prototype
  // & misty Xuanwu cloud-silhouette prototype + Northern Seven Stars gathering light in cool twilight!
  // Then opens completely (0.48 -> 1.0) as memory stardust surges inward (91.6%-95.8%).
  const curtainUpperOpen = clamp01(
    smoothstep(pc, 0.812, 0.854) * 0.5 + smoothstep(pc, 0.916, 0.956) * 0.5,
  );
  const ridgeGlintMix = clamp01(
    smoothstep(pc, 0.816, 0.854) * 0.48 + smoothstep(pc, 0.918, 0.956) * 0.52,
  );
  // Distant misty Xuanwu cloud-silhouette stirs right after Golden Hall ridge prototype (82.2%-85.6%)
  const xuanwuSilhouetteMix = smoothstep(pc, 0.822, 0.856);
  // Northern Seven Mansions stars gather luminous frost-gold glow early in the cool twilight sky!
  const starChargeMix = smoothstep(pc, 0.826, 0.858);

  // Stage 4 (92.2%-96.6%): Memory stardust breaks the lower cloud curtains wide -> molten sunrise pours
  // onto bronze hall body & Sky-Mirror -> Xuanwu condenses from vapor silhouette into solid monument!
  const curtainLowerOpen = clamp01(
    smoothstep(pc, 0.84, 0.875) * 0.14 + smoothstep(pc, 0.92, 0.964) * 0.86,
  );
  const hallBodyMix = smoothstep(pc, 0.922, 0.966);
  const xuanwuMix = smoothstep(pc, 0.924, 0.968);

  // Stage 5 (96.2%-98.5%): Quiet majestic solidified Golden Summit viewing frame for verse & Taiji seal
  const quietSummitMix = smoothstep(pc, 0.962, 0.986);

  // Composite dawn scalar (0 -> ~0.16 cool twilight during recall -> 1.0 molten golden break at 96.6%!)
  const dawnProgress = clamp01(
    cloudRimMix * 0.14 + ridgeGlintMix * 0.22 + hallBodyMix * 0.56 + quietSummitMix * 0.08,
  );

  // Keep HDRI environment swap strictly inside thick cold-mist veil (74.5%-77.5%) with hysteresis
  const envSlot: EnvSlot = pc >= 0.775 ? 'sunrise' : pc < 0.745 ? 'dawn' : 'hold';
  const envDipDist = (pc - 0.76) / 0.022;
  const envSwapDip = reducedMotion ? 0.0 : Math.exp(-(envDipDist * envDipDist));

  // Restrained monotonic wind envelope across 72%-92%
  const windScale = 1.0 + coldMistMix * 0.18 - cloudRimMix * 0.22 - quietSummitMix * 0.17;

  // Mist-gate fog density: nearest 2-3 treads stay 98-99.5% clear, far peaks dissolve cleanly
  const coldMistDensity = lowTier ? 0.021 : 0.0235;

  // Screen-space mist veil strictly capped (zero whiteout; zero under reduced-motion or low-tier)
  const portalMistCap = reducedMotion || lowTier ? 0.0 : coldMistMix * 0.1;

  const clampedWind = Math.max(0.42, windScale);
  const rm = Boolean(reducedMotion);
  const lt = Boolean(lowTier);
  const settled = pc >= DAWN_MARKS.DAWN_COMPLETE_P;

  if (out) {
    out.p = pc;
    out.coldMistMix = coldMistMix;
    out.cloudRimMix = cloudRimMix;
    out.curtainUpperOpen = curtainUpperOpen;
    out.curtainLowerOpen = curtainLowerOpen;
    out.ridgeGlintMix = ridgeGlintMix;
    out.hallBodyMix = hallBodyMix;
    out.xuanwuSilhouetteMix = xuanwuSilhouetteMix;
    out.starChargeMix = starChargeMix;
    out.xuanwuMix = xuanwuMix;
    out.quietSummitMix = quietSummitMix;
    out.dawnProgress = dawnProgress;
    out.envSlot = envSlot;
    out.envSwapDip = envSwapDip;
    out.windScale = clampedWind;
    out.coldMistDensity = coldMistDensity;
    out.portalMistCap = portalMistCap;
    out.reducedMotion = rm;
    out.lowTier = lt;
    out.settledAt92 = settled;
    return out;
  }

  return {
    p: pc,
    coldMistMix,
    cloudRimMix,
    curtainUpperOpen,
    curtainLowerOpen,
    ridgeGlintMix,
    hallBodyMix,
    xuanwuSilhouetteMix,
    starChargeMix,
    xuanwuMix,
    quietSummitMix,
    dawnProgress,
    envSlot,
    envSwapDip,
    windScale: clampedWind,
    coldMistDensity,
    portalMistCap,
    reducedMotion: rm,
    lowTier: lt,
    settledAt92: settled,
  };
}

/**
 * Pure route-driven audio mix parameters strictly decoupled from inspect `viewP`.
 * Ensures inspecting a distant window or Golden Hall never leaks into live BGM stems or chimes.
 */
export function computeRouteAudioState(
  routeP: number,
  dawn: SummitDawnState | null = null,
  out?: MutableRouteAudioState,
): RouteAudioState {
  const pc = Number.isFinite(routeP) ? clamp01(routeP) : 0;
  const d = dawn ?? computeSummitDawnState(pc);
  const morningMix = smoothstep(pc, 0.34, 0.48);
  const nanyanEnter = smoothstep(pc, 0.54, 0.64);
  const summitMix = d.dawnProgress;
  const nanyanMix = nanyanEnter * (1.0 - summitMix);
  if (out) {
    out.currentP = pc;
    out.morningMix = morningMix;
    out.nanyanEnter = nanyanEnter;
    out.nanyanMix = nanyanMix;
    out.mistGateMix = d.coldMistMix;
    out.summitMix = summitMix;
    out.ridgeGlintMix = d.ridgeGlintMix;
    out.windScale = d.windScale;
    return out;
  }
  return {
    currentP: pc,
    morningMix,
    nanyanEnter,
    nanyanMix,
    mistGateMix: d.coldMistMix,
    summitMix,
    ridgeGlintMix: d.ridgeGlintMix,
    windScale: d.windScale,
  };
}

/**
 * Pure terrace chime transition resolver honoring both #34 and #22:
 * - Never replays Zixiao Palace chord if the visitor arrives at the summit muted and unmutes later.
 * - Fires the summit cloud-break bell AT MOST ONCE when crossing into ridge visibility (~83.5%).
 * - Suppresses mid-route cues during programmatic jumps or inspect views.
 */
export function resolveTerraceChimeTransition(
  lastTier: number,
  options: TerraceChimeInput = {},
  out?: MutableTerraceChimeTransition,
): TerraceChimeTransition {
  const {
    routeP = 0,
    prevRouteP = routeP,
    morningMix = 0,
    ridgeGlintMix = 0,
    audioOn = false,
    inEpilogue = false,
    inspecting = false,
    programmaticJump = false,
  } = options;
  const p = Number.isFinite(routeP) ? clamp01(routeP) : 0;
  const prevP = Number.isFinite(prevRouteP) ? clamp01(prevRouteP) : p;
  const isTeleport = programmaticJump || Math.abs(p - prevP) > 0.14;

  let currentTier = lastTier;
  if (p < 0.2) {
    currentTier = 0;
  } else if (p < 0.68 && lastTier >= 2) {
    currentTier = 1;
  }

  let nextTier = currentTier;
  let cue: TerraceChimeCue = null;

  // While muted, in epilogue, inspecting, or jumping programmatically across acts, silently sync tier
  if (!audioOn || inEpilogue || inspecting || isTeleport) {
    if (p >= 0.928 || ridgeGlintMix >= 0.64) {
      nextTier = 2;
    } else if (p >= 0.42 || morningMix > 0.52) {
      nextTier = Math.max(1, currentTier);
    }
  } else if (p >= prevP) {
    // Only fire summit cloud-break climax chord ONCE when memory stardust breaks clouds into molten dawn (>= 93.2%)
    if (morningMix > 0.52 && p < 0.68 && currentTier < 1) {
      nextTier = 1;
      cue = 'zixiao';
    } else if (ridgeGlintMix >= 0.64 && p >= 0.928 && currentTier < 2) {
      nextTier = 2;
      cue = 'summit';
    }
  }

  if (out) {
    out.nextTier = nextTier;
    out.cue = cue;
    return out;
  }
  return { nextTier, cue };
}

/**
 * Pure camera FOV framing curve with 9:20 portrait summit compensation so Golden Hall,
 * Sky-Mirror reflection, Xuanwu, and Northern Seven Stars stay cleanly inside both
 * 16:9 landscape and 9:20 portrait viewports without altering Acts 1-3 framing.
 */
export function computeSummitCameraFov(
  currentP: number,
  options: SummitCameraFovOptions = {},
): number {
  const {
    aspect = 16 / 9,
    inspecting = false,
    sealChargeCur = 0,
    vel = 0,
    reducedMotion = false,
  } = options;
  const pc = Number.isFinite(currentP) ? clamp01(currentP) : 0;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.1 ? aspect : 16 / 9;
  const rawPortrait = safeAspect < 0.85 ? Math.min(24.0, (0.85 - safeAspect) * 58.0) : 0.0;
  const portraitFov = rawPortrait * smoothstep(pc, 0.78, 0.9);
  if (inspecting) return 38.0 + portraitFov * 0.45;
  const cliffFovBoost = reducedMotion
    ? 0.0
    : smoothstep(pc, 0.54, 0.64) * (1.0 - smoothstep(pc, 0.73, 0.8)) * 2.4;
  const summitFovBoost =
    smoothstep(pc, 0.8, 0.92) * 9.0 - (reducedMotion ? 0.0 : sealChargeCur * 2.6);
  const velKick = reducedMotion ? 0.0 : Math.min(vel * 6.5, 2.0);
  return Math.min(76.0, 44.5 + cliffFovBoost + summitFovBoost + portraitFov + velKick);
}

/**
 * Time-damped HDRI environment swapper preventing single-frame specular brightness pops
 * across forward/reverse scrubbing, teleports, and late asynchronous sunrise HDRI loads.
 */
export function stepSummitEnvSwap(
  envState: SummitEnvSwapState,
  options: SummitEnvSwapOptions = {},
  out?: MutableSummitEnvSwapResult,
): SummitEnvSwapResult {
  const {
    envSlot = 'hold',
    hasSunrise = false,
    hasDawn = false,
    dt = 0.016,
    reducedMotion = false,
  } = options;

  let swapTo: EnvKey | null = null;
  let swapMul = 1.0;

  if (reducedMotion) {
    // Under prefers-reduced-motion, upgrade fallback -> dawn once and avoid abrupt HDRI snaps
    if (envState.activeKey === 'fallback' && hasDawn) {
      envState.activeKey = 'dawn';
      swapTo = 'dawn';
    }
    envState.swapMul = 1.0;
    swapMul = 1.0;
  } else {
    const desiredKey: EnvKey =
      envSlot === 'sunrise' && hasSunrise
        ? 'sunrise'
        : envSlot === 'dawn' && hasDawn
          ? 'dawn'
          : envState.activeKey;
    if (desiredKey !== envState.activeKey) {
      envState.swapMul += (0.04 - envState.swapMul) * (1.0 - Math.exp(-15.0 * Math.max(0.001, dt)));
      if (envState.swapMul <= 0.12) {
        envState.activeKey = desiredKey;
        swapTo = desiredKey;
      }
    } else if (envState.swapMul < 0.999) {
      envState.swapMul += (1.0 - envState.swapMul) * (1.0 - Math.exp(-6.5 * Math.max(0.001, dt)));
      if (envState.swapMul > 0.995) envState.swapMul = 1.0;
    }
    swapMul = clamp01(envState.swapMul);
  }

  if (out) {
    out.swapTo = swapTo;
    out.swapMul = swapMul;
    return out;
  }
  return { swapTo, swapMul };
}
