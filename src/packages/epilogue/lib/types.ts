/**
 * Shared TypeScript contracts for the lazy `@wudang/epilogue` atelier package.
 */

import type * as THREE from 'three';
import type { SpatialAudioEngine } from '../../audio';
import type {
  MotifId,
  ShichenBehaviorInput,
  ShichenBehaviorStop,
  ShichenExportFormat,
  ShichenExportMeta,
} from '../../shichen';
import type { RealmChapterId } from '../../topography';

export type HoldPhase = 'idle' | 'charging' | 'ready' | 'stamping';
export type SealChargePhase = HoldPhase | 'stamped';
export type SanitizedUrlKind = 'external' | 'image' | 'glb';
export type VitrineLightMode = 'warm' | 'cool';
export type FigurineKind = 'glb' | 'postcard';

export interface EpilogueBehaviorStats extends ShichenBehaviorInput {
  readonly dwellByWindow?: Readonly<Record<string, number>>;
  readonly dwellByStage?: Readonly<Record<string, number>>;
  readonly currentAlt?: number;
  readonly stops?: readonly ShichenBehaviorStop[];
}

export interface OpenShichenModalOptions {
  readonly pressX?: number;
  readonly pressY?: number;
  readonly motifId?: string;
  readonly altitude?: number;
  readonly date?: Date;
  readonly behavior?: Partial<EpilogueBehaviorStats>;
  readonly fromSealBloom?: boolean;
}

export interface ShichenModalCloseInfo {
  readonly fromSealBloom: boolean;
}

export type EpilogueFetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface EpilogueMountOptions {
  readonly onReturnTo3D?: () => void;
  readonly onReturnToGate?: (() => void) | null;
  readonly onToggleAudio?: (() => void) | null;
  readonly onPlayBell?: () => void;
  readonly onSealChargeChange?: ((charge: number, phase: SealChargePhase) => void) | null;
  readonly onModalOpened?: (() => void) | null;
  readonly onModalClosed?: ((info: ShichenModalCloseInfo) => void) | null;
  readonly getBehaviorStats?: () => EpilogueBehaviorStats;
  readonly captureLive3DSnapshot?: (() => unknown) | null;
  readonly audio?: SpatialAudioEngine;
  readonly fetchFn?: EpilogueFetchFn;
}

export interface AtlasItemRaw {
  readonly id?: string;
  readonly img?: string;
  readonly act?: string;
  readonly category?: string;
  readonly title?: string;
  readonly place?: string;
  readonly artist?: string;
  readonly license?: string;
  readonly credit?: string;
  readonly sourceFile?: string;
  readonly width?: number;
  readonly height?: number;
}

export interface AtlasItem {
  readonly id: string;
  readonly img: string;
  readonly act: string;
  readonly category: string;
  readonly title: string;
  readonly place: string;
  readonly artist: string;
  readonly license: string;
  readonly credit: string;
  readonly width: number;
  readonly height: number;
  readonly _filter: RealmChapterId;
  readonly _altM: number;
}

export interface RouteStopItem {
  readonly order?: number;
  readonly name: string;
  readonly altitudeM: number;
  readonly duration: string;
  readonly transport: string;
  readonly tip: string;
}

export interface RouteDefinition {
  readonly id: string;
  readonly badge?: string;
  readonly name: string;
  readonly tagline: string;
  readonly duration: string;
  readonly difficulty: string;
  readonly elevationGain: string;
  readonly highlights?: readonly string[];
  readonly stops?: readonly RouteStopItem[];
}

export interface EcosystemCard {
  readonly kicker: string;
  readonly title: string;
  readonly summary: string;
  readonly highlights?: readonly string[];
}

export interface PracticalCardItem {
  readonly label: string;
  readonly detail: string;
}

export interface PracticalLink {
  readonly label: string;
  readonly href: string;
  readonly external?: boolean;
}

export interface PracticalCard {
  readonly id?: string;
  readonly kicker: string;
  readonly title: string;
  readonly summary: string;
  readonly items?: readonly PracticalCardItem[];
  readonly links?: readonly PracticalLink[];
}

export interface IpSpectrumCard {
  readonly kicker: string;
  readonly title: string;
  readonly summary: string;
  readonly highlights?: readonly string[];
}

export interface ProvenanceLayer {
  readonly layer: string;
  readonly source: string;
  readonly aiStatus: string;
}

export interface RoutesProvenance {
  readonly workTitle?: string;
  readonly declaration?: string;
  readonly layers?: readonly ProvenanceLayer[];
}

export interface RoutesData {
  readonly version?: string;
  readonly title?: string;
  readonly subtitle?: string;
  readonly routes?: readonly RouteDefinition[];
  readonly ecosystemCards?: readonly EcosystemCard[];
  readonly practicalCards?: readonly PracticalCard[];
  readonly ipSpectrum?: readonly IpSpectrumCard[];
  readonly provenance?: RoutesProvenance;
}

export interface FigurineFinish {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly swatch: string;
  readonly accent: string;
}

export interface FigurineEdition {
  readonly name: string;
  readonly tag?: string;
  readonly desc: string;
}

export interface FigurineSpecs {
  readonly size: string;
  readonly material: string;
  readonly plinth: string;
  readonly craft: string;
}

export interface FigurineCameraConfig {
  readonly scaleTarget?: number;
  readonly elevY?: number;
  readonly zOffset?: number;
  readonly initRotY?: number;
  readonly initPitch?: number;
  readonly dist?: number;
  readonly lookY?: number;
  readonly flightStand?: boolean;
  readonly explodable?: boolean;
  readonly isPostcard?: boolean;
}

export interface FigurineItem {
  readonly id: string;
  readonly no: string;
  readonly kind: FigurineKind;
  readonly glbUrl: string | null;
  readonly wonderId?: string | null;
  readonly wonderGift?: string;
  readonly realm: string;
  readonly altitudeM: number;
  readonly badge: string;
  readonly title: string;
  readonly subtitle: string;
  readonly sealChar: string;
  readonly quote: string;
  readonly specs: FigurineSpecs;
  readonly editions?: readonly FigurineEdition[];
  readonly finishes: readonly FigurineFinish[];
  readonly camera?: FigurineCameraConfig;
}

export interface FigurineCatalog {
  readonly version?: string;
  readonly atelierTitle: string;
  readonly atelierSubtitle: string;
  readonly officialChannelNote: string;
  readonly items: readonly FigurineItem[];
}

export interface VitrineRuntimeState {
  loaded: boolean;
  catalog: FigurineCatalog | null;
  activeIdx: number;
  readonly selectedFinishByItem: Record<string, string>;
  autoRotate: boolean;
  lightMode: VitrineLightMode;
  exploded: boolean;
  explodeVal: number;
  postcardBack: boolean;
  inView: boolean;
  contextLost: boolean;
  disposed: boolean;
}

export interface VitrineState {
  readonly loaded: boolean;
  readonly activeId: string | null;
  readonly exploded: boolean;
  readonly postcardBack?: boolean;
}

export interface VitrineShopController {
  readonly scrollToShop: () => void;
  readonly refreshWonders: () => void;
  readonly wakeLoop: () => void;
  readonly getState: () => VitrineState;
  readonly dispose: () => void;
}

export interface VitrinePbrMaps {
  readonly bronzeBump?: THREE.CanvasTexture;
  readonly bronzeRough?: THREE.CanvasTexture;
  readonly woodGrainBump?: THREE.CanvasTexture;
  readonly woodGrainRough?: THREE.CanvasTexture;
  readonly stoneChiselBump?: THREE.CanvasTexture;
  readonly stoneChiselRough?: THREE.CanvasTexture;
  readonly celadonCrackleBump?: THREE.CanvasTexture;
  readonly celadonCrackleRough?: THREE.CanvasTexture;
  readonly silkWeaveBump?: THREE.CanvasTexture;
  readonly silkWeaveRough?: THREE.CanvasTexture;
  readonly lacquerGrainBump?: THREE.CanvasTexture;
}

export type VitrineMaterialPicker = (name: string, origMatName?: string) => THREE.Material;

export interface VitrineStudioController {
  readonly ensureStageReady: () => void;
  readonly isStageInitialized: () => boolean;
  readonly applyStudioLighting: () => void;
  readonly applyFinishToActiveModel: (item: FigurineItem, finishId: string) => void;
  readonly loadModelForActiveItem: () => void;
  readonly toggleTwelveBeamsExplode: () => void;
  readonly togglePostcardFlip: () => void;
  readonly zoomBy: (delta: number) => void;
  readonly resetView: () => void;
  readonly cancelFlipAnim: () => void;
  readonly repaintPostcardIfActive: () => void;
  readonly wakeLoop: () => void;
  readonly stopLoop: () => void;
  readonly dispose: () => void;
}

export interface LiveShichenInfo {
  readonly motifId: MotifId | string | null;
  readonly sealChar: string | null;
}

export interface RitualAndModalState {
  readonly triggerVisible: boolean;
  readonly modalOpen: boolean;
  readonly holdPhase: HoldPhase;
  readonly holdProgress: number;
  readonly holdDurationMs: number;
  readonly isCardBack: boolean;
  readonly cardRotY: number;
  readonly cardRotX: number;
  readonly cardTargetRotY: number;
  readonly cardDragging: boolean;
  readonly cardEntranceActive: boolean;
  readonly cardIdleBlend: number;
  readonly motifId: string | null;
  readonly sealChar: string | null;
  readonly daoistCode: string | null;
  readonly memoryLine: string | null;
  readonly lastExport: ShichenExportMeta | null;
}

export interface AtlasAndRoutesState {
  readonly shopState: VitrineState | null;
  readonly dataLoaded: boolean;
  readonly atlasTotal: number;
  readonly atlasRendered: number;
  readonly activeAtlasIdx: number;
  readonly routesCount: number;
}

export interface EpilogueState {
  readonly triggerVisible: boolean;
  readonly modalOpen: boolean;
  readonly holdPhase: HoldPhase;
  readonly holdProgress: number;
  readonly holdDurationMs: number;
  readonly shopState: VitrineState | null;
  readonly isCardBack: boolean;
  readonly cardRotY: number;
  readonly cardRotX: number;
  readonly cardTargetRotY: number;
  readonly cardDragging: boolean;
  readonly cardEntranceActive: boolean;
  readonly cardIdleBlend: number;
  readonly dataLoaded: boolean;
  readonly atlasTotal: number;
  readonly atlasRendered: number;
  readonly activeAtlasIdx: number;
  readonly routesCount: number;
  readonly motifId: string | null;
  readonly sealChar: string | null;
  readonly daoistCode: string | null;
  readonly memoryLine: string | null;
  readonly lastExport: ShichenExportMeta | null;
}

export interface EpilogueAtelierController {
  readonly setSummitTriggerVisible: (visible: boolean) => void;
  readonly openShichenModal: (opts?: OpenShichenModalOptions) => EpilogueState;
  readonly closeShichenModal: () => void;
  readonly scrollToEpilogue: () => void;
  readonly gotoShop: () => Promise<void>;
  readonly gotoRoutes: () => Promise<void>;
  readonly exportShichen: (format?: ShichenExportFormat) => ShichenExportMeta | null;
  readonly ensureEpiloguePreloaded: () => void;
  readonly releaseVitrine: () => void;
  readonly getState: () => EpilogueState;
  readonly dispose: () => void;
}
