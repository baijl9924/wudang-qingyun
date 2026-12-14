/**
 * Cinema Audio Choreography for the Prologue Cinema × Live 3D Xuanyue Landing.
 *
 * - In active `ginkgo-cinema-3d` mode, drives `startPrologue` + mountain wind bed, bronze bell /
 *   Yunshou silk swish / Ch 3 Taiji brush-arc sub-breath, and Terrace 1 `mirror_drop` + `gate_qing`
 *   cues (skipping legacy Zixiao/Summit fly-through chords to preserve the Act 4 reveal).
 * - In compatibility `videoBacked` (`rift-film-3d`) mode, the Rift video carries the beat-synced score
 *   (`0..14.8s`) so we unlock Web Audio on gesture, warm `act1`, and fire `mirror_drop` + `gate_qing`
 *   + mountain wind bed during the 1.5s mist-dissolve handoff into Terrace 1 (`180M` Xuanyue Gate).
 * - In legacy `anime-cinema-3d` mode (or video-decode fallback), drives all 7 cues + `startPrologue`.
 */

import { DISSOLVE_START, MAX_POS } from './edit-timeline';
import type { PrologueAudioPort, PrologueMode } from './types';

export const PROLOGUE_AUDIO_CUES = Object.freeze({
  bell_open: 0.09,
  wipe_master: 0.72,
  qi_arc: 1.08,
  zixiao_3d: 1.48,
  summit_climax: 2.2,
  mirror_drop: 2.66,
  gate_qing: 2.78,
} as const);

const PROLOGUE_RATES = Object.freeze({
  BELL_C3: 1.0,
  QING_E4: 0.8409,
  QING_G4: 1.0,
} as const);

const VIDEO_REPLAY_STOP_LOOPS = [
  'prologue',
  'act1',
  'act23',
  'act3',
  'act4',
  'stream',
  'wind',
] as const;

export interface InterludeAudioController {
  start(withSound: boolean, repeat: boolean, videoBacked?: boolean, mode?: PrologueMode): void;
  update(pos: number, scrubbing?: boolean): void;
  stop(fadeSec?: number, handoff?: boolean): void;
  isSoundOn(): boolean;
  setSound(on: boolean): void;
  pause(value: boolean): void;
  touch(x: number, y: number): void;
}

function hasAudioBuffer(audio: PrologueAudioPort, key: string): boolean {
  if (typeof audio.hasBuffer === 'function') return audio.hasBuffer(key);
  if (audio.buffers !== undefined) return Boolean(audio.buffers[key]);
  return true;
}

function hasAudioLoop(audio: PrologueAudioPort, key: string): boolean {
  if (typeof audio.hasLoop === 'function') return audio.hasLoop(key);
  return Boolean(audio.loops?.[key]);
}

export function createInterludeAudio(
  audio: PrologueAudioPort | null = null,
): InterludeAudioController {
  let playing = false;
  let enabled = false;
  let held = false;
  let replay = false;
  let videoBacked = false;
  let activeMode: PrologueMode = 'anime-cinema-3d';
  let last = 0;
  let warmed = false;
  let handoffWindStarted = false;
  let run = 0;
  const heard = new Set<string>();

  function cue(id: string, at: number, pos: number, play: () => void, sample?: string): void {
    if (!audio || heard.has(id) || pos < at) return;
    if (pos > at + 0.19 || pos - last > 0.14) {
      heard.add(id);
      return;
    }
    if (sample && !hasAudioBuffer(audio, sample)) return;
    heard.add(id);
    play();
  }

  function update(pos: number, scrubbing = false): void {
    if (!playing) return;
    if (audio && enabled && !held) {
      if (!videoBacked) {
        audio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);
      } else if (pos >= 2.52 && !handoffWindStarted) {
        // Begin gentle mountain wind crossfade ~1.5s before Act 1 Xuanyue landing
        handoffWindStarted = true;
        if (!hasAudioLoop(audio, 'wind')) {
          void audio.ensurePrologueWind();
        }
      }
      if (pos > 0.45 && !warmed && !replay) {
        warmed = true;
        void audio.loadBuffer?.('act1');
      }
      if (!scrubbing && pos >= last) {
        if (!videoBacked) {
          // Legacy Cut 1 (Peaks Dawn): deep bell opening
          cue(
            'bell_open',
            PROLOGUE_AUDIO_CUES.bell_open,
            pos,
            () =>
              audio.playTempleBell({
                gain: 0.48,
                rate: PROLOGUE_RATES.BELL_C3,
                pan: 0.18,
                duckDb: -2.8,
              }),
            'bell',
          );
          // Legacy Cut 1 -> Cut 2 Ink-Splash Wipe (Master): crisp silk wind slash
          cue('wipe_master', PROLOGUE_AUDIO_CUES.wipe_master, pos, () =>
            audio.playSilkWindSwish({ intensity: 0.74, pan: -0.35 }),
          );
          // Legacy Cut 2 Mid-Beat (Fly-Whisk Qi Arc): reverse silk rush + resonant qing
          cue('qi_arc', PROLOGUE_AUDIO_CUES.qi_arc, pos, () => {
            audio.playSilkWindSwish({ intensity: 0.64, pan: 0.4 });
            audio.playDaoistQing({ gain: 0.24, rate: PROLOGUE_RATES.QING_E4, pan: 0.22 });
          });
          // Legacy Cut 2 -> Cut 3 Live 3D Zixiao Hall & Cut 4 Summit Climax (skipped in serene ginkgo-cinema-3d)
          if (activeMode !== 'ginkgo-cinema-3d') {
            cue('zixiao_3d', PROLOGUE_AUDIO_CUES.zixiao_3d, pos, () => {
              audio.playZixiaoRevealChord?.();
              audio.playSilkWindSwish({ intensity: 0.56, pan: 0.0 });
            });
            cue('summit_climax', PROLOGUE_AUDIO_CUES.summit_climax, pos, () => {
              audio.playSummitCloudBreakClimax?.();
              audio.playCelestialSubBreath?.({ intensity: 0.5, pan: 0.0 });
            });
          } else {
            // Ch 3 (叁 · 画圆) Taiji circle brush-arc silk swoosh & subtle sub-breath
            cue('taiji_circle_swish', 1.62, pos, () => {
              audio.playSilkWindSwish({ intensity: 0.58, pan: 0.14 });
              audio.playCelestialSubBreath?.({ intensity: 0.34, pan: 0.0 });
            });
          }
        }
        // Xuanyue Gate Arrival (shared across both Rift video handoff and legacy 5-cut):
        // pure mirror-water drop + clear Daoist qing gliding into Terrace 1
        cue('mirror_drop', PROLOGUE_AUDIO_CUES.mirror_drop, pos, () =>
          audio.playWaterDropChime(-0.8, -3.2),
        );
        cue(
          'gate_qing',
          PROLOGUE_AUDIO_CUES.gate_qing,
          pos,
          () => audio.playDaoistQing({ gain: 0.24, rate: PROLOGUE_RATES.QING_G4, pan: -0.08 }),
          'qing',
        );
      }
    }
    last = pos;
  }

  function sync(first = false): void {
    const token = ++run;
    if (!playing || !audio) return;
    if (videoBacked) {
      if (first && replay) {
        // Silence any active 3D act stems/ambience so replaying the Rift video soundtrack never double-plays.
        for (const key of VIDEO_REPLAY_STOP_LOOPS) {
          if (hasAudioLoop(audio, key)) {
            audio.stopLoop(key, 0.35);
          }
        }
      }
      if (enabled && !held) {
        audio.unlockFromGesture();
        if (first && !replay) {
          warmed = true;
          void audio.loadBuffer?.('act1');
        }
      } else if (!enabled && hasAudioLoop(audio, 'wind')) {
        audio.stopLoop('wind', 0.25);
      }
      return;
    }

    if (!enabled || held) {
      if (first) void audio.startPrologue({ withSound: false });
      else void audio.setSoundEnabled(false, 0.24);
      return;
    }

    audio.unlockFromGesture();
    const prepare = (): void => {
      if (token !== run || !playing || !enabled || held) return;
      audio.updatePrologueMix(last, DISSOLVE_START, MAX_POS);
      if (!hasAudioLoop(audio, 'wind')) {
        void audio.ensurePrologueWind();
      }
    };

    if (!first && hasAudioLoop(audio, 'prologue')) {
      Promise.resolve(audio.setSoundEnabled(true, 0.36))
        .then(prepare)
        .catch(() => {});
    } else {
      Promise.resolve(audio.startPrologue({ withSound: true, playWelcomeQing: false }))
        .then(prepare)
        .catch(() => {});
      if (first) audio.playCelestialSubBreath?.({ intensity: 0.4, pan: -0.06 });
    }
  }

  function start(
    withSound: boolean,
    repeat: boolean,
    nextVideoBacked = false,
    mode: PrologueMode = 'anime-cinema-3d',
  ): void {
    replay = repeat;
    videoBacked = nextVideoBacked;
    activeMode = mode;
    playing = true;
    enabled = withSound;
    held = false;
    warmed = false;
    handoffWindStarted = false;
    last = 0;
    heard.clear();
    sync(true);
  }

  function stop(fadeSec = 0.5, handoff = false): void {
    if (!playing) return;
    playing = false;
    run += 1;
    if (!audio) return;
    if (handoff && enabled) return;
    audio.endPrologue({ fadeSec, keepStream: false });
    if (hasAudioLoop(audio, 'wind')) audio.stopLoop('wind', fadeSec);
    if (!enabled || !handoff) void audio.setSoundEnabled(false, fadeSec);
  }

  return {
    start,
    update,
    stop,
    isSoundOn: () => enabled,
    setSound(on: boolean): void {
      enabled = Boolean(on);
      sync();
    },
    pause(value: boolean): void {
      held = value;
      sync();
    },
    touch(x: number, y: number): void {
      if (audio && enabled && !held && playing) {
        audio.playWaterDropChime((x - 0.5) * 11, -2 - 6 * (1 - y));
      }
    },
  };
}
