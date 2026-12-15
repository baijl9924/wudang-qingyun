/**
 * Unblocked Ceremonial Preloader Controller & GPU Warmup Facade.
 *
 * - Eliminates the legacy 3.4s forced settle lock (`minDurationSec = 0` by default).
 * - Smoothly tracks real staged readiness during slow network loads, then glides
 *   rapidly (`<= 0.35s`) to 100% as soon as `markReadyForReveal()` fires.
 * - Re-exports the two-tier incremental GPU warmup & disposal pipeline from `./gpu-warmup`.
 */

export {
  collectVisibleWarmupTargets,
  detectSoftwareWebGL,
  disposeSceneGpuResources,
  scheduleBackgroundWarmup,
  warmUpCoreEntry,
  yieldToPaint,
  type BackgroundWarmupHandle,
  type BackgroundWarmupOptions,
  type DisposableLike,
  type DisposeSceneGpuResourcesOptions,
  type PreloaderRendererPort,
  type WarmUpCoreEntryOptions,
  type WarmupTargetsResult,
} from './gpu-warmup';

export type PreloaderPhase = 'build' | 'assets' | 'interlude' | 'warmup';

export interface PreloaderPhaseMap {
  build: number;
  assets: number;
  interlude: number;
  warmup: number;
}

export interface PreloaderElementLike {
  textContent: string | null;
  style?: {
    transform: string;
  };
  classList?: {
    add(token: string): void;
  };
}

export interface PreloaderButtonLike {
  disabled: boolean;
}

export interface UnblockedPreloaderOptions {
  readonly odoNumEl?: PreloaderElementLike | null;
  readonly odoFillEl?: PreloaderElementLike | null;
  readonly odoTagEl?: PreloaderElementLike | null;
  readonly loadNoteEl?: PreloaderElementLike | null;
  readonly enterBtn?: PreloaderButtonLike | null;
  readonly enterMutedBtn?: PreloaderButtonLike | null;
  readonly heroVeilEl?: PreloaderElementLike | null;
  readonly entryMistVeilEl?: PreloaderElementLike | null;
  readonly prefersReduced?: boolean;
  readonly minDurationSec?: number | null;
  readonly onComplete?: (() => void) | null;
}

export interface PreloaderDiagnostics {
  readonly pct: number;
  readonly readyForReveal: boolean;
  readonly completed: boolean;
  readonly ticks: number;
  readonly phases: PreloaderPhaseMap;
}

export interface UnblockedPreloader {
  setPhase(name: PreloaderPhase, frac: number, note?: string): void;
  setNote(text: string): void;
  markReadyForReveal(): void;
  completeNow(): void;
  tick(rawDt: number): boolean;
  isCompleted(): boolean;
  isReadyForReveal(): boolean;
  getProgress(): number;
  getDiagnostics(): PreloaderDiagnostics;
}

const PHASE_WEIGHTS: Readonly<PreloaderPhaseMap> = {
  build: 0.25,
  assets: 0.35,
  interlude: 0.2,
  warmup: 0.2,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

/**
 * Creates the unblocked staged preloader controller with zero forced minimum settle lock by default.
 */
export function createUnblockedPreloader({
  odoNumEl = null,
  odoFillEl = null,
  odoTagEl = null,
  loadNoteEl = null,
  enterBtn = null,
  enterMutedBtn = null,
  heroVeilEl = null,
  entryMistVeilEl = null,
  prefersReduced = false,
  minDurationSec = 0,
  onComplete = null,
}: UnblockedPreloaderOptions = {}): UnblockedPreloader {
  const phases: PreloaderPhaseMap = {
    build: 0,
    assets: 0,
    interlude: 0,
    warmup: 0,
  };

  const settleSec = prefersReduced ? 0 : Math.max(0, Number(minDurationSec ?? 0) || 0);
  let pct = 0;
  let elapsedSec = 0;
  let readyForReveal = false;
  let completed = false;
  let lastShownInt = -1;
  let lastScaleStr = '';
  let lastNoteStr = '';
  let ticks = 0;

  function setNote(text: string): void {
    if (!loadNoteEl || !text || text === lastNoteStr || completed) return;
    lastNoteStr = text;
    loadNoteEl.textContent = text;
  }

  function syncDom(val: number): void {
    const clamped = Math.max(0, Math.min(100, val));
    const shown = Math.min(100, Math.floor(clamped));
    if (odoNumEl && shown !== lastShownInt) {
      lastShownInt = shown;
      odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
    }
    if (odoFillEl?.style) {
      const scaleStr = `scaleX(${(clamped / 100).toFixed(4)})`;
      if (scaleStr !== lastScaleStr) {
        lastScaleStr = scaleStr;
        odoFillEl.style.transform = scaleStr;
      }
    }
  }

  function computeTargetPct(): number {
    if (readyForReveal) {
      if (settleSec > 0 && elapsedSec < settleSec) {
        return Math.min(96.0, 6.0 + (elapsedSec / settleSec) * 90.0);
      }
      return 100.0;
    }
    const weighted =
      phases.build * PHASE_WEIGHTS.build +
      phases.assets * PHASE_WEIGHTS.assets +
      phases.interlude * PHASE_WEIGHTS.interlude +
      phases.warmup * PHASE_WEIGHTS.warmup;
    return Math.min(97.5, 2.0 + weighted * 95.5);
  }

  function setPhase(name: PreloaderPhase, frac: number, note?: string): void {
    if (completed) return;
    const next = clamp01(frac);
    if (next > phases[name]) phases[name] = next;
    if (note) setNote(note);
  }

  function completeNow(): void {
    if (completed) return;
    completed = true;
    readyForReveal = true;
    phases.build = phases.assets = phases.interlude = phases.warmup = 1;
    pct = 100.0;
    syncDom(100.0);
    if (odoTagEl) odoTagEl.textContent = '云台已备';
    if (loadNoteEl) {
      lastNoteStr = '云开雾散，山门已启';
      loadNoteEl.textContent = lastNoteStr;
    }
    if (enterBtn) enterBtn.disabled = false;
    if (enterMutedBtn) enterMutedBtn.disabled = false;
    heroVeilEl?.classList?.add('ready');
    entryMistVeilEl?.classList?.add('cleared');
    onComplete?.();
  }

  function markReadyForReveal(): void {
    if (completed) return;
    phases.build = 1;
    phases.assets = 1;
    phases.interlude = 1;
    phases.warmup = 1;
    readyForReveal = true;
    if (prefersReduced) {
      completeNow();
    }
  }

  function tick(rawDt: number): boolean {
    if (completed) return true;
    ticks += 1;
    const dt = Math.max(0.001, Math.min(0.034, Number.isFinite(rawDt) ? rawDt : 0.016));
    elapsedSec += dt;
    const target = computeTargetPct();
    const gap = Math.max(0, target - pct);
    const settling = readyForReveal && elapsedSec >= settleSec;
    if (gap > 0.001) {
      const minRate = settling ? 180.0 : 14.0;
      const maxRate = settling ? 320.0 : 48.0;
      const gain = settling ? 6.0 : 2.4;
      const rate = Math.max(minRate, Math.min(maxRate, gap * gain));
      pct = Math.min(target, pct + rate * dt);
    }
    if (readyForReveal && !completed) {
      setNote(pct < 82 ? '正在预热五幕云岚光影与着色管线……' : '云台初成，正在静候第一缕晓雾……');
    }
    syncDom(pct);
    if (settling && pct >= 99.6) {
      completeNow();
      return true;
    }
    return false;
  }

  syncDom(0);

  return {
    setPhase,
    setNote,
    markReadyForReveal,
    completeNow,
    tick,
    isCompleted: () => completed,
    isReadyForReveal: () => readyForReveal,
    getProgress: () => pct,
    getDiagnostics: () => ({
      pct,
      readyForReveal,
      completed,
      ticks,
      phases: { ...phases },
    }),
  };
}
