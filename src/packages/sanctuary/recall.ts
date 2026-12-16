/**
 * Secondary public entry point for `sanctuary` package:
 * #32 Summit Recall Orchestrator (5-beat 85.5%–99% twilight starfall, 44m Star-Abyss,
 * dual curved water-silk memory veils, 3D Fresnel Twelve-Beams phantom, 3D Martial Arts Master
 * phantom, 3D Volumetric Taiji Bagua phantom, 3D Celadon-Mist Feishu spirit, and personalized
 * recall profile/astrolabe painters).
 */

export { buildSummitRecallProfile, paintInk } from './lib/recall/summit-ink';

export type { RecallWingKind, RecallWingSpec, SummitRecallProfile } from './lib/recall/summit-ink';

export { createSummitRecall } from './lib/recall/summit-recall';

export type {
  RecallTerrace4UniformsPort,
  RecallTerrace4PoolPort,
  RecallMirrorWaterPort,
  RecallStatePort,
  RecallBehaviorStats,
  RecallScrollCtrlPort,
  RecallCloudIpPort,
  RecallAdaptiveQualityPort,
  RecallAudioPort,
  CreateSummitRecallOptions,
  SummitRecallController,
} from './lib/recall/summit-recall';

export { createSummitBeamsPhantom } from './lib/recall/summit-beams-phantom';
export { createSummitFeishuSpirit } from './lib/recall/summit-feishu-spirit';
export { createSummitMasterPhantom } from './lib/recall/summit-master-phantom';
