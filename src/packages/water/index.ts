/**
 * Public entry point for `water` package:
 * 4 single-active Sky-Mirror Reflector pools, click/dewdrop ceremonies,
 * Terrace 1 Ancient Water Mirror (#33) real-Wudang optical reflection portal,
 * and Cut-3 / runtime uniform seams.
 */

export {
  ANCIENT_MAP_URL,
  ANCIENT_REVEAL_SLOTS,
  ANCIENT_REVEAL_EXPIRE_SEC,
  ANCIENT_CLICK_MIX,
  ANCIENT_HOVER_MIX,
  ANCIENT_DEMO_MIX,
  CLICK_AUDIO_COOLDOWN_SEC,
  RAW_PAINTING_CROP,
  resolveAncientMirrorModeForTier,
  createAncientWaterMirrorController,
} from './lib/ancient-water-mirror';

export { MAX_RIPPLES, WATER_RING_DUR, createMirrorWaterSystem } from './lib/mirror-water';
export { REFLECTION_EXCLUDE_LAYER, excludeFromReflection } from './lib/sky-mirror-reflector';

export type {
  TerraceNumber,
  WaterQualityTier,
  AncientMirrorMode,
  AncientRevealSource,
  AncientCropRect,
  WaterMirrorRuntimeState,
  FloatingLeafLike,
  WaterTextureLoader,
  AncientTextureLoaderLike,
  PointerLikeEvent,
  TapConsumeResult,
  MirrorWaterUniforms,
  AncientMirrorUniforms,
  SummitMirrorUniforms,
  WaterClickRingUniforms,
  WaterSpireUniforms,
  WaterSplashUniforms,
  TerraceShaderMaterial,
  TerraceReflector,
  TerraceMirrorPool,
  WaterClickRingEntry,
  SpawnWaterClickFXOptions,
  WaterQualityParams,
  WaterFrameUniforms,
  AncientWaterMirrorController,
  CreateAncientWaterMirrorOptions,
  CreateMirrorWaterOptions,
  MirrorWaterSystem,
} from './lib/types';
