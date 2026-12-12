/** One transport for three short visual phrases. The stream and its panner
 * survive the cut. startScene3D owns the final crossfade, not a second player. */
import { wudangAudio as shared, PENTATONIC_RATES as notes } from '../v7-audio-engine.js?v=7';
import { DISSOLVE_START, MAX_POS } from './interlude-config.js?v=4';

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
    if (pos > at + .19 || pos - last > .14) { heard.add(id); return; }
    // Never fire a delayed sample in a later chapter on a poor connection.
    if (sample && !audio.buffers?.[sample]) return;
    heard.add(id);
    play();
  }

  function update(pos, scrubbing = false) {
    if (!playing) return;
    if (enabled && !held) {
      audio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);
      if (pos > .52 && !warmed && !replay) {
        warmed = true;
        audio.loadBuffer?.('act1');
      }
      if (!scrubbing && pos >= last) {
        cue('bell', .11, pos, () => audio.playTempleBell({ gain: .42, rate: notes.BELL_C3, pan: .22, duckDb: -2.6 }), 'bell');
        cue('scroll', .96, pos, () => audio.playSilkWindSwish({ intensity: .40, pan: -.28 }));
        cue('arm', 1.48, pos, () => audio.playSilkWindSwish({ intensity: .64, pan: .32 }));
        cue('drop', 2.05, pos, () => audio.playWaterDropChime(-1.2, -3));
        cue('gate', 2.45, pos, () => audio.playDaoistQing({ gain: .18, rate: notes.QING_G4, pan: -.12 }), 'qing');
      }
    }
    last = pos;
  }

  function sync(first = false) {
    const token = ++run;
    if (!playing) return;
    if (!enabled || held) {
      if (first) audio.startPrologue({ withSound: false });
      else audio.setSoundEnabled(false, .24);
      return;
    }
    audio.unlockFromGesture();
    const prepare = () => {
      if (token !== run || !playing || !enabled || held) return;
      audio.updatePrologueMix(last, DISSOLVE_START, MAX_POS);
      if (!audio.loops?.wind) audio.ensurePrologueWind();
    };
    if (!first && audio.loops?.prologue) {
      audio.setSoundEnabled(true, .36).then(prepare);
    } else {
      audio.startPrologue({ withSound: true, playWelcomeQing: false }).then(prepare);
      if (first) audio.playCelestialSubBreath({ intensity: .26, pan: -.1 });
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

  function stop(fadeSec = .5, handoff = false) {
    if (!playing) return;
    playing = false;
    ++run;
    if (handoff && enabled) return; // the incoming act stops the theme once decoded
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
      if (enabled && !held && playing) audio.playWaterDropChime((x-.5)*11, -2 - 6*(1-y));
    }
  };
}
