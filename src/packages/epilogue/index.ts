/**
 * @package @wudang/epilogue
 * Public entry point for the lazy Epilogue Atelier:
 * 1.2s Gather-Qi Seal Ritual, 3D Shichen Postcard Modal, 34-View Perspective Gallery,
 * 5-Volume Travel Routes Accordion, and Isolated 3D Cultural Vitrine.
 */

export { mountEpilogueAtelier } from './lib/orchestrator';

export {
  escapeHtml,
  sanitizeUrl,
  sanitizeImagePath,
  sanitizeExternalUrl,
  sanitizeGlbUrl,
  sanitizeHex,
  trapDialogFocus,
} from './lib/dom-security';

export type {
  AtlasAndRoutesState,
  AtlasItem,
  AtlasItemRaw,
  EcosystemCard,
  EpilogueAtelierController,
  EpilogueBehaviorStats,
  EpilogueFetchFn,
  EpilogueMountOptions,
  EpilogueState,
  FigurineCameraConfig,
  FigurineCatalog,
  FigurineEdition,
  FigurineFinish,
  FigurineItem,
  FigurineKind,
  FigurineSpecs,
  HoldPhase,
  IpSpectrumCard,
  OpenShichenModalOptions,
  PracticalCard,
  PracticalCardItem,
  PracticalLink,
  ProvenanceLayer,
  RitualAndModalState,
  RouteDefinition,
  RoutesData,
  RoutesProvenance,
  RouteStopItem,
  SanitizedUrlKind,
  SealChargePhase,
  ShichenModalCloseInfo,
  VitrineLightMode,
  VitrineState,
} from './lib/types';
