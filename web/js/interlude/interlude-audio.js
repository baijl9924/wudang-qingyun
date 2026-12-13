/** Serene Taihe Harmonic Audio Choreography for 「太和入山」 (zero aggressive slashes!).
 * Shares the single Web Audio context and breathes smoothly into Act 1 (180M Xuanyue). */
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
    if (pos > at + 0.22 || pos - last > 0.16) { heard.add(id); return; }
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
        // Chapter I (0.0 -> 1.0 · Parting pine boughs into morning cloud sea): distant gentle temple bell & soft mountain breath
        cue('ch1_bell', 0.12, pos, () => audio.playTempleBell?.({ gain: 0.38, rate: notes.BELL_C3, pan: 0.12, duckDb: -2.4 }), 'bell');
        // Chapter II (1.0 -> 2.0 · Nine-Bend Red Wall mist clarifying): soft resonant Daoist qing
        cue('ch2_qing', 1.32, pos, () => audio.playDaoistQing?.({ gain: 0.20, rate: notes.QING_E4, pan: -0.14 }), 'qing');
        // Chapter III (2.0 -> 3.0 · Xuanyue Stone Paifang unveiling): calm water drop + solemn bell into Act 0
        cue('ch3_drop', 2.26, pos, () => audio.playWaterDropChime?.(-0.6, -3.5));
        cue('ch3_bell', 2.58, pos, () => audio.playTempleBell?.({ gain: 0.42, rate: notes.BELL_C3, pan: 0.0, duckDb: -2.6 }), 'bell');
      }
    }
    last = pos;
  }

  function sync(first = false) {
    const token = ++run;
    if (!playing) return;
    if (!enabled || held) {
      if (first) audio.startPrologue({ withSound: false });
      else audio.setSoundEnabled(false, 0.28);
      return;
    }
    audio.unlockFromGesture();
    const prepare = () => {
      if (token !== run || !playing || !enabled || held) return;
      audio.updatePrologueMix(last, DISSOLVE_START, MAX_POS);
      if (!audio.loops?.wind) audio.ensurePrologueWind();
    };
    if (!first && audio.loops?.prologue) {
      audio.setSoundEnabled(true, 0.42).then(prepare);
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

  function stop(fadeSec = 0.7, handoff = false) {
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
      if (enabled && !held && playing) audio.playWaterDropChime((x - 0.5) * 9, -2 - 5 * (1 - y));
    }
  };
}
