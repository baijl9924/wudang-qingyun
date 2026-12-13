/** 12-Second Beat-Synced Cinema Audio Choreography for the Anime → Real Tear MV Prologue.
 * Shares the single Web Audio context and hands off seamlessly into Act 1 (180M Xuanyue). */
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
    if (pos > at + 0.18 || pos - last > 0.16) { heard.add(id); return; }
    if (sample && !audio.buffers?.[sample]) return;
    heard.add(id);
    play();
  }

  function update(pos, scrubbing = false) {
    if (!playing) return;
    if (enabled && !held) {
      audio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);
      if (pos > 0.35 && !warmed && !replay) {
        warmed = true;
        audio.loadBuffer?.('act1');
      }
      if (!scrubbing && pos >= last) {
        // Cut 1 (0.0-2.4s · Sunrise Peaks): hushed breath & distant dawn chime
        cue('open_breath', 0.10, pos, () => audio.playCelestialSubBreath?.({ intensity: 0.42, pan: -0.06 }));
        // Cut 2 (2.4s · Cut in + 3.5s · Diagonal Blade Slash Tear on Taizipo Red Wall!)
        cue('taizipo_slash', 0.99, pos, () => {
          audio.playSilkWindSwish?.({ intensity: 0.92, pan: 0.25 });
          audio.playDaoistQing?.({ gain: 0.28, rate: notes.QING_E4, pan: -0.18 });
        });
        // Cut 3 (5.4s · Cut in + 6.35s · Radial Whisk-Arc Tear Climax on Wudang Fuchen!)
        cue('fuchen_arc', 1.81, pos, () => {
          audio.playSilkWindSwish?.({ intensity: 1.0, pan: -0.22 });
          audio.playZixiaoRevealChord?.();
          audio.playCelestialSubBreath?.({ intensity: 0.54, pan: 0.0 });
        });
        // Cut 4 (8.2s · Solemn Temple Bell Silence -> 9.0s · Xuanyue Bilateral Portal Split!)
        cue('xuanyue_bell', 2.35, pos, () => {
          audio.playTempleBell?.({ gain: 0.54, rate: notes.BELL_C3, pan: 0.0, duckDb: -3.2 });
        }, 'bell');
        cue('xuanyue_portal', 2.66, pos, () => {
          audio.playWaterDropChime?.(0.0, -3.0);
          audio.playDaoistQing?.({ gain: 0.24, rate: notes.QING_G4, pan: 0.0 });
        }, 'qing');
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
