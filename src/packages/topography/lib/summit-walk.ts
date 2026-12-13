/**
 * Summit Recall Walk Kinematics & Memory Selection (#32).
 * Route progress milestones for the unified Summit Twilight Prototype -> Starfall Recall ->
 * Memory-Stardust Cloud Break & Golden Solidification -> Finale Seal arc (85.5% -> 99.0%).
 * Route progress only — never altitude, camera position, or inspect `viewP`.
 */
import { clamp } from './math';

export const VIEW = 0.855;
export const HIT = 0.882;
export const RECALL = 0.904;
export const CONVERGE = 0.922;
export const CLEAR = 0.966;
export const SEAL = 0.99;

export const SUMMIT_STATIONS: readonly [number, number, number, number, number] = Object.freeze([
  VIEW,
  HIT,
  RECALL,
  CLEAR,
  SEAL,
]);
export const stations = SUMMIT_STATIONS;

export type MemoryKind = 'steps' | 'beams' | 'sleeve' | 'cloud' | 'wall' | 'roof';

export interface MemoryStopRef {
  readonly id: string;
  readonly motifId: string;
}

export interface MemoryStats {
  readonly stops: readonly MemoryStopRef[];
  readonly dwellByWindow: Readonly<Record<string, number>>;
  readonly unlockedWonders: readonly string[];
}

export interface MemoryFlags {
  readonly masterSeen?: boolean;
  readonly beamsOpened?: boolean;
  readonly beamsExploded?: boolean;
}

export interface MemorySelection {
  readonly kind: MemoryKind;
  readonly squirrel: boolean;
}

export interface SummitWalkStatePort {
  targetP: number;
  currentP: number;
  inspecting?: unknown;
}

export interface SummitWalkController {
  wheel(dy: number, now: number): boolean;
  key(direction: number, page: boolean, repeat: boolean): boolean;
  drive(delta: number, fresh: boolean, page?: boolean, instantExit?: boolean): boolean;
  tick(seconds: number): boolean;
  reset(now: number): void;
  getSealPull(): number;
}

const SEAL_PULL_WHEEL_PX = 460;
const SEAL_PULL_WHEEL_CAP = 76;
const SEAL_PULL_DRIVE_SPAN = 0.0095;
const SEAL_PULL_DRIVE_CAP = 0.0022;
const SEAL_PULL_DECAY_DELAY_SEC = 0.24;
const SEAL_PULL_DECAY_RATE = 1.85;

/**
 * Select the primary Summit Recall memory motif and squirrel apparition flag
 * from visitor dwell weights, unlocked wonders, and interactive flags.
 */
export function selectMemory(stats: MemoryStats, flags: MemoryFlags): MemorySelection {
  let wall = 0;
  let roof = 0;
  for (const stop of stats.stops) {
    const weight = stats.dwellByWindow[stop.id] || 0;
    if (stop.motifId === 'taizipo_redwall') wall += weight;
    if (stop.motifId === 'zixiao_music') roof += weight;
  }
  const wonders = stats.unlockedWonders;
  const taiji = Boolean(flags.masterSeen) || wonders.includes('taiji_cloud');
  const beamSec = stats.dwellByWindow['twelve_beams'] || 0;
  const taiSec =
    (stats.dwellByWindow['taiji_master'] || 0) + (stats.dwellByWindow['taiji_cloud'] || 0);
  let kind: MemoryKind = 'steps';
  if (flags.beamsOpened && (!taiji || beamSec >= taiSec)) kind = 'beams';
  else if (taiji) kind = flags.masterSeen ? 'sleeve' : 'cloud';
  else if (Math.max(wall, roof) > 0.6) kind = wall >= roof ? 'wall' : 'roof';
  return { kind, squirrel: wonders.includes('feishu_nanyan') };
}

/**
 * Shared by pointer, wheel and keyboard. Input beyond the lead cap is discarded.
 * Keys may aim for a station, but do not get an exemption from the speed limit.
 */
export function createSummitWalk(
  state: SummitWalkStatePort,
  reduced = false,
): SummitWalkController {
  let station: number | null = null;
  let lastWheel = -Infinity;
  let wheelStarted = 0;
  let strength = 0;
  let ignoreWheel = false;
  let sealPull = 0;
  let sealIdleSec = 0;
  let sealLockedUntilFresh = false;

  function clearSealPull(): void {
    sealPull = 0;
    sealIdleSec = 0;
  }

  function accumulateSealPull(step: number, fresh: boolean, allowInstant: boolean): boolean {
    if (allowInstant) {
      if (!fresh) return false;
      clearSealPull();
      sealLockedUntilFresh = false;
      return true;
    }
    if (sealLockedUntilFresh) {
      if (!fresh) return false;
      sealLockedUntilFresh = false;
    }
    sealIdleSec = 0;
    sealPull = clamp(sealPull + step, 0, 1);
    if (sealPull >= 1) {
      clearSealPull();
      sealLockedUntilFresh = true;
      return true;
    }
    return false;
  }

  function reset(now: number): void {
    station = null;
    clearSealPull();
    sealLockedUntilFresh = false;
    if (state.currentP >= VIEW && state.currentP <= SEAL) state.targetP = state.currentP;
    lastWheel = now;
    ignoreWheel = true;
  }

  function drive(delta: number, fresh: boolean, page = false, instantExit = false): boolean {
    const p = state.currentP;
    const forward = delta > 0;
    if (delta === 0) return false;
    if (p >= SEAL && forward) {
      const step = clamp(delta, 0, SEAL_PULL_DRIVE_CAP) / SEAL_PULL_DRIVE_SPAN;
      return accumulateSealPull(step, fresh, Boolean(reduced || page || instantExit));
    }
    if (!forward && sealPull > 0) clearSealPull();
    if (p === VIEW && forward && !fresh && station === null && state.targetP <= VIEW) return false;
    if (reduced && !fresh) return false;
    station = null;
    if (p <= VIEW && (!forward || p < VIEW)) {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, 0, VIEW);
      return false;
    }
    if (page || reduced) {
      const list = forward ? SUMMIT_STATIONS : [...SUMMIT_STATIONS].reverse();
      station = list.find((n) => (forward ? n > p : n < p)) ?? null;
      state.targetP = reduced ? (station ?? p) : p;
    } else {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, Math.max(VIEW, p - 0.011), Math.min(SEAL, p + 0.0065));
    }
    return false;
  }

  function wheel(dy: number, now: number): boolean {
    const fresh = now - lastWheel >= 180;
    const amount = Math.abs(dy);
    if (fresh) {
      ignoreWheel = false;
      wheelStarted = now;
      strength = amount;
    }
    lastWheel = now;
    if (!dy || ignoreWheel) return false;
    if (state.currentP < VIEW || (state.currentP === VIEW && dy < 0)) {
      if (sealPull > 0) clearSealPull();
      strength = Math.max(strength, amount);
      const lead = 0.024;
      const d = clamp(dy, -90, 90) * 0.000115;
      const goal =
        state.currentP >= 0.83 && (state.targetP - state.currentP) * d < 0
          ? state.currentP
          : state.targetP;
      state.targetP = clamp(
        goal + d,
        Math.max(0, state.currentP - lead),
        Math.min(VIEW, state.currentP + lead),
      );
      return false;
    }
    if (state.currentP >= SEAL && dy > 0) {
      strength = Math.max(strength, amount);
      const step = clamp(dy, 0, SEAL_PULL_WHEEL_CAP) / SEAL_PULL_WHEEL_PX;
      return accumulateSealPull(step, fresh, reduced);
    }
    if (dy < 0 && sealPull > 0) clearSealPull();
    const pushing =
      !reduced &&
      state.currentP === VIEW &&
      now - wheelStarted >= 280 &&
      amount >= Math.max(12, strength * 0.85);
    strength = Math.max(strength, amount);
    return drive(clamp(dy, -90, 90) * 0.000095, fresh || pushing);
  }

  function key(direction: number, page: boolean, repeat: boolean): boolean {
    if (repeat && (page || reduced || state.currentP === VIEW || state.currentP === SEAL)) {
      return false;
    }
    const local = state.currentP >= VIEW && !(state.currentP === VIEW && direction < 0);
    return drive(direction * (local ? 0.0065 : page ? 0.068 : 0.026), !repeat, page, !repeat);
  }

  function tick(seconds: number): boolean {
    const p = state.currentP;
    const landing = state.targetP === VIEW && p >= VIEW - 0.005;
    if ((!landing && p < VIEW) || p > SEAL || state.targetP < VIEW) {
      station = null;
      if (sealPull > 0) clearSealPull();
      sealLockedUntilFresh = false;
      return false;
    }
    if (reduced) {
      state.currentP = state.targetP;
      station = null;
      if (sealPull > 0) clearSealPull();
      return true;
    }
    if (station !== null) state.targetP = clamp(station, p - 0.011, p + 0.0065);
    const dt = clamp(seconds, 0, 0.1);
    if (p >= SEAL && sealPull > 0) {
      sealIdleSec += dt;
      if (sealIdleSec > SEAL_PULL_DECAY_DELAY_SEC) {
        sealPull = Math.max(0, sealPull - dt * SEAL_PULL_DECAY_RATE);
      }
    }
    // Paced per narrative beat: serene starfall -> spacious recall & 3D beam lock -> sweeping dawn break -> calm seal
    const maxRate = p < HIT ? 0.027 : p < CONVERGE ? 0.018 : p < CLEAR ? 0.023 : 0.021;
    const next =
      p + clamp((state.targetP - p) * (1 - Math.exp(-14 * dt)), -0.052 * dt, maxRate * dt);
    state.currentP = Math.abs(next - state.targetP) < 0.0001 ? state.targetP : next;
    if (p < SEAL && state.currentP >= SEAL) {
      sealLockedUntilFresh = true;
      clearSealPull();
    } else if (state.currentP < SEAL) {
      sealLockedUntilFresh = false;
    }
    if (state.currentP === station) station = null;
    return true;
  }

  return {
    wheel,
    key,
    drive,
    tick,
    reset,
    getSealPull: () => sealPull,
  };
}
