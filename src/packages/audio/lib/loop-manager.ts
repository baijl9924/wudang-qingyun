/**
 * Continuous music/ambience loop lifecycle, distant-act buffer eviction, and
 * document visibility suspend/resume coordinator for the Spatial Audio Engine.
 */
import {
  EPS_FLOOR,
  MASTER_NOMINAL_GAIN,
  MUSIC_TRACK_KEYS,
  getRetainedMusicBuffers,
} from './constants';
import { isContextPaused, type AudioEngineInternalState } from './context';
import { connectLoopChain, createPanner, disconnectLoopEntry, holdParam } from './graph';
import type { AudioTrackKey, LoopEntry, MusicTrackKey } from './types';

const retainedScratch = new Set<MusicTrackKey>();

export function ensureLoop(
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

export function releaseMusicBuffer(state: AudioEngineInternalState, key: MusicTrackKey): void {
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

export function evictDistantMusicBuffers(state: AudioEngineInternalState): void {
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

export function stopLoop(state: AudioEngineInternalState, key: AudioTrackKey, fadeSec = 0.6): void {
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

export function handleVisibilityChange(state: AudioEngineInternalState): void {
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
