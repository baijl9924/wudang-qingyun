import {
  PENTATONIC_RATES,
  createOpeningAudioAdapter,
  type OpeningAudioAdapter,
  type OpeningAudioStatePort,
  type SpatialAudioEngine,
} from '../packages/audio';
import type { EpilogueAtelierController, mountEpilogueAtelier } from '../packages/epilogue';
import type { AppStore } from './store';

export interface NoWebGLEpilogueFallbackOptions {
  readonly store: AppStore;
  readonly audioState: OpeningAudioStatePort;
  readonly wudangAudio: SpatialAudioEngine;
  readonly loadEpilogue?: () => Promise<{
    readonly mountEpilogueAtelier: typeof mountEpilogueAtelier;
  }>;
}

export interface NoWebGLEpilogueFallbackHandle {
  readonly audioAdapter: OpeningAudioAdapter;
  readonly ready: Promise<EpilogueAtelierController | null>;
  dispose(): void;
}

const THREE_D_ONLY_EPILOGUE_CONTROL_IDS = [
  'epiTopReturnBtn',
  'epiReturn3DBtn',
  'replayIntroBtn',
  'epiFinGateBtn',
] as const;

export function activateNoWebGLEpilogueFallback({
  store,
  audioState,
  wudangAudio,
  loadEpilogue = () => import('../packages/epilogue'),
}: NoWebGLEpilogueFallbackOptions): NoWebGLEpilogueFallbackHandle {
  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  store.state.runtime.entered = true;
  store.state.runtime.inEpilogue = true;
  store.state.runtime.epiloguePaused = true;
  store.state.runtime.glPaused = true;

  if (typeof document !== 'undefined') {
    document.body.classList.remove('locked', 'bagua-on');
    document.body.classList.add('in-epilogue');
  }

  const epiEl = byId('epilogueSection');
  if (epiEl) epiEl.inert = false;

  const heroVeilEl = byId('heroVeil');
  if (heroVeilEl) {
    heroVeilEl.classList.add('entered');
    heroVeilEl.inert = true;
  }

  const altRulerEl = byId('altRuler');
  if (altRulerEl) altRulerEl.inert = true;

  const entryMistVeilEl = byId('entryMistVeil');
  entryMistVeilEl?.classList.add('cleared');

  const stageEl = byId('gl-stage');
  if (stageEl) stageEl.hidden = true;

  const gateEl = byId('gateLayer');
  if (gateEl) gateEl.hidden = true;

  const trackEl = byId('openingTrack');
  if (trackEl) trackEl.hidden = true;

  for (const id of THREE_D_ONLY_EPILOGUE_CONTROL_IDS) {
    const ctrl = byId(id);
    if (ctrl) ctrl.hidden = true;
  }

  const audioAdapter = createOpeningAudioAdapter({
    wudangAudio,
    state: audioState,
  });
  audioAdapter.syncAudioUI();

  let disposed = false;
  let epilogueCtrl: EpilogueAtelierController | null = null;

  const ready = loadEpilogue()
    .then((m) => {
      if (disposed || store.state.runtime.pageDisposed) return null;
      const ctrl = m.mountEpilogueAtelier({
        onToggleAudio: () => audioAdapter.toggleAudio(),
        onPlayBell: () => {
          if (store.state.runtime.audioOn) {
            wudangAudio.playTempleBell({
              gain: 0.54,
              rate: PENTATONIC_RATES.BELL_C3,
              pan: 0,
              duckDb: -3.0,
            });
          }
        },
        audio: wudangAudio,
      });
      if (disposed || store.state.runtime.pageDisposed) {
        ctrl.dispose();
        return null;
      }
      epilogueCtrl = ctrl;
      return ctrl;
    })
    .catch(() => null);

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    epilogueCtrl?.dispose();
    epilogueCtrl = null;
    audioAdapter.dispose();
  }

  return {
    audioAdapter,
    ready,
    dispose,
  };
}
