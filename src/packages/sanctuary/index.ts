export {
  createSanctuaryMaterials,
  createOpeningMaterials,
  makeTaijiArrayTexture,
} from './lib/craft/materials';
export { disposeMingArchKit } from './lib/craft/ming-arch-kit';
export { setSanctuaryWarmupSink, disposeSanctuaryAssetCache } from './lib/craft/asset-cache';
export type { SanctuaryWarmupSink } from './lib/craft/asset-cache';
export type { PointLightPool, VirtualPointLight } from './lib/craft/point-light-pool';
export type {
  SanctuaryTexLoader,
  PbrMapSet,
  CreateOpeningMaterialsOptions,
  ArchitecturalMatOptions,
  CurvedArchRoofOptions,
  ArchitecturalShaderMaterial,
  SkyDomeShaderMaterial,
  SanctuaryMaterials,
} from './lib/craft/materials';

export { buildTerrace12Architecture } from './lib/act1-taizipo/terrace-architecture';
export type {
  FloatingStepEntry,
  BuildTerrace12ArchitectureOptions,
  Terrace12Architecture,
} from './lib/act1-taizipo/terrace-architecture';

export { buildWindowsAndBeams } from './lib/act1-taizipo/windows-and-beams';
export type {
  SanctuaryInspectRef,
  WindowsAndBeamsState,
  WindowEntry,
  BuildWindowsAndBeamsOptions,
  UpdateWindowsAndBeamsArgs,
  WindowsAndBeamsSystem,
} from './lib/act1-taizipo/windows-and-beams';

export { buildMountainEnvironment } from './lib/act1-taizipo/environment';
export type {
  FloatingLeafEntry,
  LightCurtainsUpdateResult,
  UpdateLightCurtainsOptions,
  UpdateFloatingLeavesOptions,
  BuildMountainEnvironmentOptions,
  MountainEnvironment,
} from './lib/act1-taizipo/environment';

export { buildZixiaoRoyalPlaza } from './lib/act2-zixiao/zixiao-diorama';
export { attachZixiaoBlenderAssets } from './lib/act2-zixiao/zixiao-blender-assets';
export type {
  ZixiaoDioramaState,
  BuildZixiaoRoyalPlazaOptions,
  ZixiaoRoyalPlazaUpdateArgs,
  ZixiaoRoyalPlaza,
} from './lib/act2-zixiao/zixiao-diorama';

export { buildActs3And4 } from './lib/acts34/acts34-orchestrator';
export type {
  BuildActs3And4Options,
  Acts3And4UpdateOptions,
  Acts3And4Controller,
} from './lib/acts34/acts34-orchestrator';

export {
  GOLDEN_HALL_WORLD_Z,
  GOLDEN_HALL_SCALE,
  attachTianzhuGoldenHall3D,
} from './lib/acts34/summit-golden-hall';
export type { SummitGoldenHallController } from './lib/acts34/summit-golden-hall';

export { buildCloudIpApparitions } from './lib/ip-apparitions/cloud-ip-apparitions';
export type {
  CloudWonderId,
  CloudIpFoleyType,
  CloudIpFoleyHandler,
  ArchPortalMaterialPort,
  BuildCloudIpApparitionsOptions,
  CloudIpUpdateOptions,
  CloudIpApparitionsController,
} from './lib/ip-apparitions/cloud-ip-apparitions';
