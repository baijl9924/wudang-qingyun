/**
 * @package @wudang/shichen
 * Public entry point for Daoist true-solar-time calendar, destiny resolution,
 * 3D postcard spring physics, Canvas2D rendering, and PNG export controller.
 * Intentionally free of Three.js imports (use `@wudang/shichen/mesh3d` for 3D vitrine exhibits).
 */

export {
  CURATED_SEAL_CHARS,
  CLOUD_WONDER_META,
  LACQUER_PALETTES,
  V7_MOTIFS,
  POSTCARD_STAMPS,
  ensureArtworkImage,
  snapshotShichenConfig,
  getRequiredExportArtworks,
  getShichenMissingAssetHint,
  waitForShichenExportAssets,
  preloadShichenArtworks,
} from './lib/shichen-data';

export { computeDaoistTimestamp, resolveShichenDestiny } from './lib/daoist-calendar';

export {
  faceIndexFromAngle,
  isBackFaceIndex,
  createCard3DState,
  stepCard3DPhysics,
  computeCardDragRelease,
} from './lib/card-physics';

export { drawGoldLeadSeal } from './lib/canvas-primitives';

export {
  renderPostcardFront,
  renderPostcardBack,
  renderShichenExport,
} from './lib/postcard-renderer';

export { createShichenExportController } from './lib/export-controller';

export type {
  Canvas2DContextLike,
  CanvasGradientLike,
  CanvasImageDataLike,
  CanvasSurfaceLike,
  Card3DState,
  Card3DStepResult,
  CloudWonderId,
  CloudWonderMeta,
  CropRect,
  DaoistTimestamp,
  GoldFoilPalette,
  LacquerPalette,
  LacquerPaletteId,
  MotifId,
  PostcardStamp,
  SealBox,
  ShichenBehaviorInput,
  ShichenBehaviorStop,
  ShichenConfig,
  ShichenDestiny,
  ShichenExportArtworks,
  ShichenExportController,
  ShichenExportControllerOptions,
  ShichenExportFormat,
  ShichenExportMeta,
  ShichenExportOptions,
  ShichenExportResult,
  ShichenExportWaitStatus,
  ShichenExportWaiter,
  ShichenMotif,
  ShichenRenderMeta,
  ShichenRetrySnapshot,
  ShichenWaitAssetsOptions,
  StampId,
} from './lib/types';
