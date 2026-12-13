/** Cinema Audio Choreography for the 5-Cut Anime × 3D Prologue.
 * Shares the single Web Audio context and hands off cleanly into Act 1. */
import { wudangAudio as shared, PENTATONIC_RATES as notes } from '../v7-audio-engine.js?v=9';
import { DISSOLVE_START, MAX_POS } from './interlude-config.js?v=6';

export function createInterludeAudio(audio = shared) {
  let playing = false;
  let enabled = false;
  let held = false;
  let replay = false;
  let last = 0;
  let warmed = false;
  let run = 0;
  const heard = new Set();

  function cue(id, at, pos, play, sample) {
    if (heard.has(id) || pos < at) return;
    if (pos > at + 0.19 || pos - last > 0.14) { heard.add(id); return; }
    if (sample && !audio.buffers?.[sample]) return;
    heard.add(id);
    play();
  }

  function update(pos, scrubbing = false) {
    if (!playing) return;
    if (enabled && !held) {
      audio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);
      if (pos > 0.45 && !warmed && !replay) {
        warmed = true;
        audio.loadBuffer?.('act1');
      }
      if (!scrubbing && pos >= last) {
        // Cut 1 (Peaks Dawn): deep bell opening
        cue('bell_open', 0.09, pos, () => audio.playTempleBell({ gain: 0.48, rate: notes.BELL_C3, pan: 0.18, duckDb: -2.8 }), 'bell');
        // Cut 1 -> Cut 2 Ink-Splash Wipe (Master): crisp silk wind slash
        cue('wipe_master', 0.72, pos, () => audio.playSilkWindSwish({ intensity: 0.74, pan: -0.35 }));
        // Cut 2 Mid-Beat (Fly-Whisk Qi Arc): reverse silk rush + resonant qing
        cue('qi_arc', 1.08, pos, () => {
          audio.playSilkWindSwish({ intensity: 0.64, pan: 0.40 });
          audio.playDaoistQing({ gain: 0.24, rate: notes.QING_E4, pan: 0.22 });
        });
        // Cut 2 -> Cut 3 Ink-Burst into Live 3D Zixiao Hall: grand Zixiao reveal chord
        cue('zixiao_3d', 1.48, pos, () => {
          audio.playZixiaoRevealChord?.();
          audio.playSilkWindSwish({ intensity: 0.56, pan: 0.0 });
        });
        // Cut 3 -> Cut 4 Golden Flare Climax (Tianzhu Summit & Xuanwu): summit climax + deep sub-breath
        cue('summit_climax', 2.20, pos, () => {
          audio.playSummitCloudBreakClimax?.();
          audio.playCelestialSubBreath?.({ intensity: 0.50, pan: 0.0 });
        });
        // Cut 5 (Mirror Lake & Xuanyue Gate): pure water drop + clear Daoist qing after breath pause
        cue('mirror_drop', 2.66, pos, () => audio.playWaterDropChime(-0.8, -3.2));
        cue('gate_qing', 2.78, pos, () => audio.playDaoistQing({ gain: 0.24, rate: notes.QING_G4, pan: -0.08 }), 'qing');
      }
    }
    last = pos;
  }

  function sync(first = false) {
    const token = ++run;
    if (!playing) return;
    if (!enabled || held) {
      if (first) audio.startPrologue({ withSound: false });
      else audio.setSoundEnabled(false, 0.24);
      return;
    }
    audio.unlockFromGesture();
    const prepare = () => {
      if (token !== run || !playing || !enabled || held) return;
      audio.updatePrologueMix(last, DISSOLVE_START, MAX_POS);
      if (!audio.loops?.wind) audio.ensurePrologueWind();
    };
    if (!first && audio.loops?.prologue) {
      audio.setSoundEnabled(true, 0.36).then(prepare);
    } else {
      audio.startPrologue({ withSound: true, playWelcomeQing: false }).then(prepare);
      if (first) audio.playCelestialSubBreath({ intensity: 0.40, pan: -0.06 });
    }
  }

  function start(withSound, repeat) {
    replay = repeat;
    playing = true;
    enabled = withSound;
    held = warmed = false;
    last = 0;
    heard.clear();
    sync(true);
  }

  function stop(fadeSec = 0.5, handoff = false) {
    if (!playing) return;
    playing = false;
    ++run;
    if (handoff && enabled) return;
    audio.endPrologue({ fadeSec, keepStream: false });
    if (audio.loops?.wind) audio.stopLoop('wind', fadeSec);
    if (!enabled || !handoff) audio.setSoundEnabled(false, fadeSec);
  }

  return {
    start, update, stop,
    isSoundOn: () => enabled,
    setSound(on) { enabled = Boolean(on); sync(); },
    pause(value) { held = value; sync(); },
    touch(x, y) {
      if (enabled && !held && playing) audio.playWaterDropChime((x - 0.5) * 11, -2 - 6 * (1 - y));
    }
  };
}
