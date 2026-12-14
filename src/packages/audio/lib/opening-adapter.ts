/**
 * Unified Spatial Web Audio 5-Act UI & Track Hydration Adapter.
 * Preserves #22 zero-bleed mute/unmute transitions across Prologue, 3D Acts 1-4, and Epilogue.
 */
import type {
  AudioTrackKey,
  CreateOpeningAudioAdapterOptions,
  MusicTrackKey,
  OpeningAudioAdapter,
} from './types';

export function createOpeningAudioAdapter({
  wudangAudio,
  state,
  camera = null,
  getInterlude = () => null,
}: CreateOpeningAudioAdapterOptions): OpeningAudioAdapter {
  let scene3DAudioStarted = false;
  let lastEpilogueAudioFrac = 0;

  const hasDoc = typeof document !== 'undefined';
  const audioBtn = hasDoc ? document.getElementById('audioBtn') : null;
  const audioTxt = hasDoc ? document.getElementById('audioTxt') : null;

  function syncAudioUI(): void {
    const label = state.audioOn ? '声景已开（点击静音）' : '开启山涧声景';
    if (audioBtn) {
      audioBtn.classList.toggle('on', state.audioOn);
      audioBtn.setAttribute('aria-pressed', state.audioOn ? 'true' : 'false');
      audioBtn.setAttribute('aria-label', label);
      audioBtn.title = label;
    }
    if (audioTxt) audioTxt.textContent = label;
    const epiAudioBtn =
      typeof document !== 'undefined' ? document.getElementById('epiAudioBtn') : null;
    if (epiAudioBtn) {
      epiAudioBtn.textContent = state.audioOn ? '声景 · 开' : '声景 · 静';
      epiAudioBtn.classList.toggle('is-on', state.audioOn);
      epiAudioBtn.setAttribute('aria-pressed', state.audioOn ? 'true' : 'false');
    }
  }

  function syncAudioStemsForProgress(progress = 0, inEpilogue = false): void {
    if (!scene3DAudioStarted || !state.audioOn || wudangAudio.bootstrappingScene3D) return;
    if (inEpilogue) {
      const preferSummit =
        progress >= 0.76 ||
        wudangAudio.targetMusicKey === 'act4' ||
        Boolean(wudangAudio.loops.act4 || wudangAudio.buffers.act4);
      if (preferSummit) {
        if (!wudangAudio.buffers.act4) {
          wudangAudio.ensureSummitTrack();
        }
      } else if (!wudangAudio.buffers.act23) {
        wudangAudio.ensureMidTracks({ inEpilogue: true, epilogueFrac: lastEpilogueAudioFrac });
      }
      return;
    }
    if (progress >= 0.16 && progress < 0.65 && !wudangAudio.buffers.act23) {
      wudangAudio.ensureMidTracks({ inEpilogue: false, epilogueFrac: lastEpilogueAudioFrac });
    }
    if (progress >= 0.48 && progress < 0.8 && !wudangAudio.buffers.act3) {
      wudangAudio.ensureAct3Track();
    }
    if (progress >= 0.65 && !wudangAudio.buffers.act4) {
      wudangAudio.ensureSummitTrack();
    }
  }

  function updateEpilogueAudio(frac: number): void {
    lastEpilogueAudioFrac = frac;
    if (!state.audioOn) return;
    if (frac > 0.02) syncAudioStemsForProgress(state.currentP || 0, true);
    wudangAudio.updateEpilogueMix(frac);
  }

  async function initAudio({
    fadeSec = 1.6,
    playEntryBell = true,
  }: { readonly fadeSec?: number; readonly playEntryBell?: boolean } = {}): Promise<void> {
    state.audioOn = true;
    scene3DAudioStarted = true;
    syncAudioUI();
    await wudangAudio.startScene3D({
      fadeSec,
      playEntryBell,
      currentP: state.currentP,
      inEpilogue: state.inEpilogue,
    });
    if (state.inEpilogue) {
      updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
    }
    syncAudioStemsForProgress(Math.max(state.currentP || 0, state.targetP || 0), state.inEpilogue);
  }

  function playWaterDropChime(wx: number, wz: number): void {
    if (!state.audioOn) return;
    wudangAudio.playWaterDropChime(wx, wz, camera);
  }

  function toggleAudio(): void {
    const interlude = getInterlude();
    if (state.interludeActive && interlude) {
      state.preferredSound = !state.preferredSound;
      interlude.setSound(state.preferredSound);
      return;
    }
    if (!wudangAudio.hasContext() || !scene3DAudioStarted) {
      state.preferredSound = true;
      void initAudio({ fadeSec: 0.9, playEntryBell: false });
      return;
    }
    state.audioOn = !state.audioOn;
    state.preferredSound = state.audioOn;
    if (state.audioOn) {
      const pNow = state.currentP || 0;
      const epiUseSummit =
        wudangAudio.targetMusicKey === 'act4' ||
        ((wudangAudio.currentProgress || 0) >= 0.76 &&
          Boolean(wudangAudio.loops.act4 || wudangAudio.buffers.act4));
      const desiredKey: MusicTrackKey = state.inEpilogue
        ? epiUseSummit
          ? 'act4'
          : 'act23'
        : pNow >= 0.75
          ? 'act4'
          : pNow >= 0.58
            ? 'act3'
            : pNow >= 0.4
              ? 'act23'
              : 'act1';
      const startP = state.inEpilogue ? (epiUseSummit ? 0.9 : 0.45) : pNow;

      // Silently tear down ALL stale act stems while masterGain is still muted (0ms bleed on unmute!)
      for (const k of Object.keys(wudangAudio.loops) as AudioTrackKey[]) {
        if (k !== desiredKey && k !== 'wind' && k !== 'stream') {
          wudangAudio.stopLoop(k, 0);
        }
      }
      if ((pNow >= 0.45 || state.inEpilogue) && wudangAudio.loops.stream) {
        wudangAudio.stopLoop('stream', 0);
      }
      if (state.inEpilogue && wudangAudio.loops.wind) {
        wudangAudio.stopLoop('wind', 0);
      }

      const desiredLoop = wudangAudio.loops[desiredKey];
      if (!desiredLoop) {
        void wudangAudio.startScene3D({
          fadeSec: 0.85,
          playEntryBell: false,
          currentP: startP,
          inEpilogue: state.inEpilogue,
        });
        syncAudioUI();
        return;
      }

      const targetGain = state.inEpilogue ? 0.35 : 0.62;
      wudangAudio.targetMusicKey = desiredKey;
      if (state.inEpilogue) wudangAudio.sceneMode = 'epilogue';
      wudangAudio.setSmoothParam(
        `loop:${desiredKey}`,
        desiredLoop.gain.gain,
        targetGain,
        0.35,
        0.001,
        true,
      );
    }
    void wudangAudio.setSoundEnabled(state.audioOn, 0.35);
    syncAudioUI();
  }

  if (audioBtn) {
    audioBtn.addEventListener('click', toggleAudio);
  }

  return {
    updateEpilogueAudio,
    syncAudioStemsForProgress,
    initAudio,
    playWaterDropChime,
    syncAudioUI,
    toggleAudio,
    dispose() {
      if (audioBtn) {
        audioBtn.removeEventListener('click', toggleAudio);
      }
      scene3DAudioStarted = false;
    },
  };
}
