/**
 * Wudang Shichen Postcard — Reusable 2D Canvas Drawing Primitives Facade
 * Re-exports split surface/tile/ornament helpers (`canvas-textures.ts`) and
 * seals/stamps/postmark/typography helpers (`canvas-seals-stamps.ts`).
 */

export {
  computePostcardFrontLayout,
  createOffscreenCanvas,
  drawAuspiciousCloud,
  drawCornerFret,
  drawCroppedArtworkImage,
  drawFourCornerFrets,
  drawQinglvGoldLandscape,
  drawXuanwuWatermark,
  getBackPaperTile,
  getBrocadeTile,
  makeGoldFoilGradient,
  tracePalaceWindowPath,
} from './canvas-textures';
export type { PostcardFrontLayout } from './canvas-textures';

export {
  NO_HEAD_PUNCT,
  drawCircularPostmark,
  drawCloudWonderCachets,
  drawColorPhotoStamp,
  drawGoldLeadSeal,
  drawImperialSeal,
  drawVerticalText,
  wrapCharsToLines,
} from './canvas-seals-stamps';
