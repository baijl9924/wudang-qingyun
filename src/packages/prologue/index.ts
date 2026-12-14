/**
 * @package @wudang/prologue
 * Public entry point for the 「一叶入山 · 松间破晓 → 落回玄岳门」 Prologue Cinema.
 * Active default mode (`rift-film-3d`) streams the 24.0s 2.35:1 Poxiao cinema film
 * (bronze windbell -> cliffside Daoist -> moonlit Taiji dawn -> ginkgo water ripples)
 * via `THREE.VideoTexture` and dissolves through a screen-space radial water-ripple
 * refraction portal into 1:1 live-3D Xuanyue landing (`LiveCutPort`), while retaining
 * `ginkgo-cinema-3d` and `anime-cinema-3d` compatibility pipelines.
 * Owns timeline decisions, 2-pass plate streaming, single-pass WebGL2 compositor,
 * live 3D cut rendering, theater HUD, and port-driven audio choreography.
 */

export {
  MANIFEST_URL,
  DISSOLVE_START,
  MAX_POS,
  HEAD_FRAMES,
  readEdit,
  cutAt,
  lens,
  cinemaBarHeight,
  computeVideoFrameBand,
  type VideoFrameBand,
} from './lib/edit-timeline';

export { PROLOGUE_AUDIO_CUES } from './lib/prologue-audio';
export { PROLOGUE_VIDEO_BASE_VOLUME } from './lib/video-film';
export { bindFullscreen } from './lib/theater-hud';
export { createCinema3DCutRenderer, sampleCinema3DCutCurve } from './lib/cinema-3d-cut';
export {
  createGinkgoPrologue3DRenderer,
  type GinkgoPrologue3DOptions,
  type GinkgoPrologue3DRenderer,
} from './lib/ginkgo-prologue-3d';
export {
  createGinkgoTaijiMasterRig,
  type GinkgoTaijiMasterRig,
  type TaijiMasterUpdateArgs,
} from './lib/ginkgo-taiji-master';
export { createPrologueDirector } from './lib/prologue-director';

export type {
  Cinema3DCutCurveSample,
  Cinema3DCutOptions,
  Cinema3DCutRenderArgs,
  Cinema3DCutRenderer,
  CinemaLiveCutMode,
  CropRect,
  Cut3CurveSample,
  CutState,
  LiveCutFrameArgs,
  LiveCutPort,
  PlateStoreState,
  PrologueAudioPort,
  PrologueChapter,
  PrologueDirector,
  PrologueDirectorOptions,
  PrologueDirectorState,
  PrologueEdit,
  PrologueLayerRef,
  PrologueLayers,
  PrologueLive3DMode,
  PrologueManifestRaw,
  PrologueMode,
  ProloguePlayOptions,
  PrologueShot,
  PrologueShotId,
  PrologueVideoSpec,
  Vec2Tuple,
} from './lib/types';
