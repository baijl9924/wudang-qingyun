/**
 * Public entry point for Layer 0 `topography` package:
 * Pure Wudang 5-act route coordinates, red-wall curves, stop/chapter catalogs,
 * Terrace 1 water bounds, #34 dawn choreography, and #32 summit walk kinematics.
 */

export {
  TERRACE1_Y,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  STAIR_Z0,
  STAIR_Z1,
  STAIR_HEIGHT,
  STAIR_STEPS,
  RED_WALL_HALF_T,
  resolveRedWallBayHalfWidth,
  redWallCenterX,
  redWallInnerX,
  redWallRotY,
  WINDOWS,
  ZIXIAO_HOTSPOTS,
  ZIXIAO_CENSER_INFO,
  BEAMS_INFO,
  TWELVE_BEAMS_INFO,
  TAIJI_MASTER_INFO,
  DRAGON_INFO,
  GOLDEN_HALL_INFO,
  TAIJI_CLOUD_INFO,
  FEISHU_INFO,
  XUANWU_INFO,
  CAMERA_ROUTE,
  STAGES,
  TERRACE1_WATER_BOUNDS,
  isPointInTerrace1Water,
  STOP_CATALOG,
  REALM_CHAPTERS,
  sampleRoute,
  getStageForProgress,
  getActiveTerraceIdx,
} from './lib/route';

export type {
  Vec3Tuple,
  MutableVec3Tuple,
  RouteSample,
  RouteSampleMutable,
  ActId,
  MotifId,
  TerraceIndex,
  CorridorWindow,
  ZixiaoHotspot,
  BeamsInfo,
  LandmarkInfo,
  RouteStop,
  StageInfo,
  WaterBounds,
  StopCatalogEntry,
  RealmChapterId,
  RealmChapter,
} from './lib/route';

export {
  DAWN_MARKS,
  computeSummitDawnState,
  computeRouteAudioState,
  resolveTerraceChimeTransition,
  computeSummitCameraFov,
  stepSummitEnvSwap,
} from './lib/summit-dawn';

export type {
  EnvSlot,
  EnvKey,
  TerraceChimeCue,
  SummitDawnOptions,
  SummitDawnState,
  MutableSummitDawnState,
  RouteAudioState,
  MutableRouteAudioState,
  TerraceChimeInput,
  TerraceChimeTransition,
  MutableTerraceChimeTransition,
  SummitCameraFovOptions,
  SummitEnvSwapState,
  SummitEnvSwapOptions,
  SummitEnvSwapResult,
  MutableSummitEnvSwapResult,
} from './lib/summit-dawn';

export {
  VIEW,
  HIT,
  RECALL,
  CONVERGE,
  CLEAR,
  SEAL,
  SUMMIT_STATIONS,
  stations,
  selectMemory,
  createSummitWalk,
} from './lib/summit-walk';

export type {
  MemoryKind,
  MemoryStopRef,
  MemoryStats,
  MemoryFlags,
  MemorySelection,
  SummitWalkStatePort,
  SummitWalkController,
} from './lib/summit-walk';
