/**
 * summit-dawn.js — Scroll-Driven 5-Stage Golden Summit Dawn & Starfall Recall Choreography (#34 + #32)
 *
 * Keeps scroll sovereignty 100% with the climber (no autoplay, no scroll lock).
 * Choreographs the cinematic Cold-Twilight Prototype -> Wide 44m Starfall Recall ->
 * Memory-Stardust Cloud Break & Molten Golden Solidification arc:
 *   72%–78%   : Cold mist along Three Heaven Gates (nearest treads clear; HDRI swap cushioned at 76%)
 *   78%–85.5% : Cool silver-blue pre-dawn rim -> upper cloud veil half-opens to reveal Golden Hall
 *               copper ridge prototype & misty Xuanwu cloud-silhouette -> Northern 7 Stars gather light
 *   85.5%–92% : Wide-open 44m Sky-Mirror twilight recall (Dual-Star fall + 44m Star-Abyss + Dual Veils
 *               + Real 3D Interlocking Twelve-Beams Phantom) while Golden Hall & Xuanwu remain veiled prototypes
 *   92%–96.6% : Memory stardust converges inward -> cloud curtains part wide -> molten dawn light pours
 *               onto Golden Hall bronze body & Sky-Mirror -> Xuanwu condenses into sculptural monument!
 *   96.6%–99% : Quiet majestic solidified Golden Summit framing for finale verse & Taiji seal.
 */

export const DAWN_MARKS = Object.freeze({
  MIST_IN_START: 0.72,
  RIM_GOLD_START: 0.78,
  RIDGE_REVEAL_START: 0.818,
  RECALL_VIEW_P: 0.855,
  HALL_LIT_START: 0.922,
  XUANWU_VIEW_START: 0.926,
  QUIET_VIEW_START: 0.962,
  DAWN_COMPLETE_P: 0.968
});

function clamp01(v) {
  return v <= 0 ? 0 : (v >= 1 ? 1 : v);
}

function smoothstep(x, edge0, edge1) {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Pure continuous dawn state evaluated from displayed route progress `p` (0..1).
 * Monotonic within each channel so slow scrolling reveals every beat, fast scrolling
 * lands cleanly at the destination, and scrolling back reverses light & mist smoothly.
 */
export function computeSummitDawnState(p, { reducedMotion = false, lowTier = false } = {}) {
  const pc = Number.isFinite(p) ? clamp01(p) : 0;

  // Stage 1 (72%–78%): Cold alpine mist along Three Heaven Gates (bell peak at 75.8%, fades by ~83.5%)
  const mistRise = smoothstep(pc, 0.708, 0.754);
  const mistClear = 1.0 - smoothstep(pc, 0.772, 0.838);
  const coldMistMix = clamp01(mistRise * mistClear);

  // Stage 2 (78%–85.5%): Restrained twilight rim warming (0 -> 0.40) so recall stays cool-cyan;
  // surges to full 1.0 molten sunrise rim during memory-stardust cloud break (91.8%–95.8%)!
  const cloudRimMix = clamp01(
    smoothstep(pc, 0.776, 0.836) * 0.40 +
    smoothstep(pc, 0.918, 0.958) * 0.60
  );

  // Stage 3 (81.5%–85.5%): Upper cloud curtain lifts halfway -> reveals Golden Hall copper ridge prototype
  // & misty Xuanwu cloud-silhouette prototype + Northern Seven Stars gathering light in cool twilight!
  // Then opens completely (0.48 -> 1.0) as memory stardust surges inward (91.6%–95.8%).
  const curtainUpperOpen = clamp01(
    smoothstep(pc, 0.812, 0.854) * 0.50 +
    smoothstep(pc, 0.916, 0.956) * 0.50
  );
  const ridgeGlintMix = clamp01(
    smoothstep(pc, 0.816, 0.854) * 0.48 +
    smoothstep(pc, 0.918, 0.956) * 0.52
  );
  // Distant misty Xuanwu cloud-silhouette stirs right after Golden Hall ridge prototype (82.2%–85.6%)
  const xuanwuSilhouetteMix = smoothstep(pc, 0.822, 0.856);
  // Northern Seven Mansions stars gather luminous frost-gold glow early in the cool twilight sky!
  const starChargeMix = smoothstep(pc, 0.826, 0.858);

  // Stage 4 (92.2%–96.6%): Memory stardust breaks the lower cloud curtains wide -> molten sunrise pours
  // onto bronze hall body & Sky-Mirror -> Xuanwu condenses from vapor silhouette into solid monument!
  const curtainLowerOpen = clamp01(
    smoothstep(pc, 0.840, 0.875) * 0.14 +
    smoothstep(pc, 0.920, 0.964) * 0.86
  );
  const hallBodyMix = smoothstep(pc, 0.922, 0.966);
  const xuanwuMix = smoothstep(pc, 0.924, 0.968);

  // Stage 5 (96.2%–98.5%): Quiet majestic solidified Golden Summit viewing frame for verse & Taiji seal
  const quietSummitMix = smoothstep(pc, 0.962, 0.986);

  // Composite dawn scalar (0 -> ~0.16 cool twilight during recall -> 1.0 molten golden break at 96.6%!)
  const dawnProgress = clamp01(
    cloudRimMix * 0.14 +
    ridgeGlintMix * 0.22 +
    hallBodyMix * 0.56 +
    quietSummitMix * 0.08
  );

  // Keep HDRI environment swap strictly inside the thick cold-mist veil (74.5%–77.5%) with hysteresis
  // plus a smooth intensity dip centered at 76.0% -> zero single-frame bright pop on foreground rails/roofs!
  // Under reducedMotion, disable the dip so environment light stays calm with zero 83% plunge/rebound!
  const envSlot = pc >= 0.775 ? 'sunrise' : (pc < 0.745 ? 'dawn' : 'hold');
  const envDipDist = (pc - 0.760) / 0.022;
  const envSwapDip = reducedMotion ? 0.0 : Math.exp(-(envDipDist * envDipDist));

  // Restrained monotonic wind envelope across 72%–92%:
  // slightly closer in 72%–78% cold mist (1.18), eases in 78%–82% before hall (0.78), calms at 90%–92% (0.61)
  const windScale = 1.0 + coldMistMix * 0.18 - cloudRimMix * 0.22 - quietSummitMix * 0.17;

  // Mist-gate fog density: nearest 2–3 treads (d=3..6m) stay 98–99.5% clear, far peaks (>35m) dissolve cleanly
  const coldMistDensity = lowTier ? 0.0210 : 0.0235;

  // Screen-space mist veil strictly capped (zero whiteout; zero under reduced-motion or low-tier)
  const portalMistCap = (reducedMotion || lowTier) ? 0.0 : (coldMistMix * 0.10);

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
    windScale: Math.max(0.42, windScale),
    coldMistDensity,
    portalMistCap,
    reducedMotion: Boolean(reducedMotion),
    lowTier: Boolean(lowTier),
    settledAt92: pc >= DAWN_MARKS.DAWN_COMPLETE_P
  };
}

/**
 * Pure route-driven audio mix parameters strictly decoupled from inspect `viewP` (`state.atmoP`).
 * Ensures inspecting a distant window or Golden Hall never leaks into live BGM stems or chimes.
 */
export function computeRouteAudioState(routeP, dawn = null) {
  const pc = Number.isFinite(routeP) ? clamp01(routeP) : 0;
  const d = dawn || computeSummitDawnState(pc);
  const morningMix = smoothstep(pc, 0.34, 0.48);
  const nanyanEnter = smoothstep(pc, 0.54, 0.64);
  const summitMix = d.dawnProgress;
  const nanyanMix = nanyanEnter * (1.0 - summitMix);
  return {
    currentP: pc,
    morningMix,
    nanyanEnter,
    nanyanMix,
    mistGateMix: d.coldMistMix,
    summitMix,
    ridgeGlintMix: d.ridgeGlintMix,
    windScale: d.windScale
  };
}

/**
 * Pure terrace chime transition resolver honoring both #34 and #22:
 * - Never replays Zixiao Palace chord if the visitor arrives at the summit muted and unmutes later.
 * - Fires the summit cloud-break bell AT MOST ONCE when crossing into ridge visibility (~83.5%),
 *   and does not re-trigger on back-and-forth scrubbing inside 70%–92%.
 * - Suppresses mid-route cues during programmatic jumps (alt-ruler / epilogue restore) or inspect views.
 */
export function resolveTerraceChimeTransition(lastTier, {
  routeP = 0,
  prevRouteP = routeP,
  morningMix = 0,
  ridgeGlintMix = 0,
  audioOn = false,
  inEpilogue = false,
  inspecting = false,
  programmaticJump = false
} = {}) {
  const p = Number.isFinite(routeP) ? clamp01(routeP) : 0;
  const prevP = Number.isFinite(prevRouteP) ? clamp01(prevRouteP) : p;
  const isTeleport = programmaticJump || Math.abs(p - prevP) > 0.14;

  // Determine the silent/resting tier corresponding to the current route position
  let currentTier = lastTier;
  if (p < 0.20) {
    currentTier = 0;
  } else if (p < 0.68 && lastTier >= 2) {
    currentTier = 1;
  }

  // While muted, in epilogue, inspecting, or jumping programmatically across acts, silently sync tier
  // so unmuting at the summit or jumping straight to 1612M never replays skipped terrace cues!
  if (!audioOn || inEpilogue || inspecting || isTeleport) {
    if (p >= 0.928 || ridgeGlintMix >= 0.64) return { nextTier: 2, cue: null };
    if (p >= 0.42 || morningMix > 0.52) return { nextTier: Math.max(1, currentTier), cue: null };
    return { nextTier: currentTier, cue: null };
  }

  // Only fire summit cloud-break climax chord ONCE when memory stardust breaks clouds into molten dawn (>= 93.2%)
  if (p < prevP) return { nextTier: currentTier, cue: null };
  if (morningMix > 0.52 && p < 0.68 && currentTier < 1) {
    return { nextTier: 1, cue: 'zixiao' };
  }
  if (ridgeGlintMix >= 0.64 && p >= 0.928 && currentTier < 2) {
    return { nextTier: 2, cue: 'summit' };
  }
  return { nextTier: currentTier, cue: null };
}

/**
 * Pure camera FOV framing curve with 9:20 portrait summit compensation so Golden Hall,
 * Sky-Mirror reflection, Xuanwu, and Northern Seven Stars stay cleanly inside both
 * 16:9 landscape and 9:20 portrait viewports without altering Acts 1–3 framing.
 */
export function computeSummitCameraFov(currentP, {
  aspect = 16 / 9,
  inspecting = false,
  sealChargeCur = 0,
  vel = 0,
  reducedMotion = false
} = {}) {
  const pc = Number.isFinite(currentP) ? clamp01(currentP) : 0;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.1 ? aspect : (16 / 9);
  const rawPortrait = safeAspect < 0.85 ? Math.min(24.0, (0.85 - safeAspect) * 58.0) : 0.0;
  // Ramp portrait FOV widening gently entering the wide 1612m summit vista (preserves narrow Acts 1–3 corridors & inspects)
  const portraitFov = rawPortrait * smoothstep(pc, 0.78, 0.90);
  if (inspecting) return 38.0 + portraitFov * 0.45;
  const cliffFovBoost = reducedMotion
    ? 0.0
    : (smoothstep(pc, 0.54, 0.64) * (1.0 - smoothstep(pc, 0.73, 0.80)) * 2.4);
  const summitFovBoost = smoothstep(pc, 0.80, 0.92) * 9.0 - (reducedMotion ? 0.0 : sealChargeCur * 2.6);
  const velKick = reducedMotion ? 0.0 : Math.min(vel * 6.5, 2.0);
  return Math.min(76.0, 44.5 + cliffFovBoost + summitFovBoost + portraitFov + velKick);
}

/**
 * Time-damped HDRI environment swapper preventing single-frame specular brightness pops
 * across forward/reverse scrubbing, teleports, AND late asynchronous sunrise HDRI loads.
 */
export function stepSummitEnvSwap(envState, {
  envSlot = 'hold',
  hasSunrise = false,
  hasDawn = false,
  dt = 0.016,
  reducedMotion = false
} = {}) {
  if (reducedMotion) {
    // Under prefers-reduced-motion, upgrade fallback -> dawn once and avoid abrupt dawn <-> sunrise HDRI snaps
    if (envState.activeKey === 'fallback' && hasDawn) {
      envState.activeKey = 'dawn';
      envState.swapMul = 1.0;
      return { swapTo: 'dawn', swapMul: 1.0 };
    }
    envState.swapMul = 1.0;
    return { swapTo: null, swapMul: 1.0 };
  }
  const desiredKey = (envSlot === 'sunrise' && hasSunrise)
    ? 'sunrise'
    : ((envSlot === 'dawn' && hasDawn) ? 'dawn' : envState.activeKey);
  let swapTo = null;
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
  return { swapTo, swapMul: clamp01(envState.swapMul) };
}
