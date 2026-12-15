/**
 * Shared TypeScript contracts and injected dependency ports for `@wudang/prologue`.
 */

import type * as THREE from 'three';

export type PrologueShotId =
  | 'live_ginkgo_3d'
  | 'film_rift'
  | 'anime_peaks'
  | 'anime_master'
  | 'live_zixiao_3d'
  | 'live_summit_3d'
  | 'live_xuanyue_3d';

export type PrologueMode = 'ginkgo-cinema-3d' | 'rift-film-3d' | 'anime-cinema-3d';

export type CinemaLiveCutMode = 'zixiao' | 'summit' | 'xuanyue';
export type PrologueLive3DMode = CinemaLiveCutMode | 'ginkgo';

export type CropRect = readonly [number, number, number, number];
export type Vec2Tuple = readonly [number, number];

export interface PrologueVideoSpec {
  readonly src: string;
  readonly webm?: string;
  readonly poster?: string;
  readonly duration: number;
  readonly aspect: number;
}

export interface PrologueChapter {
  readonly id: string;
  readonly startFrame: number;
  readonly title: string;
  readonly place: string;
  readonly verse: string;
}

export interface PrologueShot {
  readonly id: PrologueShotId;
  readonly chapter: string;
  readonly video?: boolean;
  readonly live3d?: PrologueLive3DMode | boolean;
  readonly startFrame: number;
  readonly endFrame: number;
  readonly src: string;
  readonly field?: string;
  readonly portrait?: string;
  readonly portraitField?: string;
  readonly credit: string;
  readonly byline: string;
  readonly place?: string;
  readonly verse?: string;
  readonly caption?: string;
  readonly focus: Vec2Tuple;
  readonly tallFocus?: Vec2Tuple;
  readonly zoom: Vec2Tuple;
  readonly sun?: Vec2Tuple;
}

export interface PrologueLayerRef {
  readonly src: string;
  readonly credit?: string;
}

export interface PrologueLayers {
  readonly breath: PrologueLayerRef;
  readonly fgPine: PrologueLayerRef;
  readonly fgPetals: PrologueLayerRef;
  readonly wisp?: PrologueLayerRef;
  readonly identity?: PrologueLayerRef;
}

export interface PrologueManifestRaw {
  readonly title?: string;
  readonly mode: PrologueMode;
  readonly fps: number;
  readonly timelineFrames: number;
  readonly shotCount?: number;
  readonly handoffSeconds: number;
  readonly video?: PrologueVideoSpec;
  readonly chapters: readonly PrologueChapter[];
  readonly shots: readonly PrologueShot[];
  readonly layers: PrologueLayers;
}

export interface PrologueEdit extends PrologueManifestRaw {
  readonly duration: number;
}

export interface CutState {
  readonly a: number;
  readonly b: number;
  readonly primary: number;
  readonly blend: number;
  readonly frame: number;
  readonly chapter: number;
  readonly uA: number;
  readonly uB: number;
}

export interface PlateCell {
  readonly img: HTMLImageElement | null;
  readonly map: HTMLImageElement | null;
  readonly tall: boolean;
  readonly live3d: boolean;
  readonly video?: boolean;
}

export type PrologueLayerKey = keyof PrologueLayers;

export interface PlateStoreState {
  readonly loadedFrames: number;
  readonly headReady: boolean;
  readonly bitmapCacheSize: number;
  readonly totalShots: number;
  readonly loadedShots: number;
  readonly loading: number;
  readonly failed: number;
}

/**
 * Typed audio adapter injected by `src/app` so `@wudang/prologue` remains
 * cleanly decoupled from `@wudang/audio`.
 */
export interface PrologueAudioPort {
  readonly buffers?: Readonly<Record<string, unknown>>;
  readonly loops?: Readonly<Record<string, unknown>>;
  hasBuffer?(key: string): boolean;
  hasLoop?(key: string): boolean;
  unlockFromGesture(): void;
  loadBuffer?(key: string): Promise<unknown> | unknown;
  startPrologue(opts: {
    readonly withSound: boolean;
    readonly playWelcomeQing?: boolean;
  }): Promise<void> | void;
  ensurePrologueWind(): Promise<void> | void;
  updatePrologueMix(pos: number, dissolveStart: number, maxPos: number): void;
  endPrologue(opts: { readonly fadeSec: number; readonly keepStream: boolean }): void;
  setSoundEnabled(on: boolean, fadeSec?: number): Promise<boolean | void> | void;
  stopLoop(key: string, fadeSec?: number): void;
  playTempleBell(opts: {
    readonly gain: number;
    readonly rate: number;
    readonly pan: number;
    readonly duckDb: number;
  }): void;
  playSilkWindSwish(opts: { readonly intensity: number; readonly pan: number }): void;
  playDaoistQing(opts: {
    readonly gain: number;
    readonly rate: number;
    readonly pan: number;
  }): void;
  playZixiaoRevealChord?(): void;
  playSummitCloudBreakClimax?(): void;
  playCelestialSubBreath?(opts: { readonly intensity: number; readonly pan: number }): void;
  playWaterDropChime(wx: number, wz: number): void;
}

export interface LiveCutFrameArgs {
  readonly mode: CinemaLiveCutMode;
  readonly u: number;
  readonly t: number;
  readonly dt: number;
  readonly pos: THREE.Vector3;
  readonly look: THREE.Vector3;
  readonly fov: number;
  readonly sunElev: number;
}

/**
 * Typed 3D live-cut port injected by `src/app` to prepare and restore Cuts 3–5
 * scene state (terrace visibility, fog, sky, lighting, Acts 3-4, Xuanwu, diorama,
 * and mirror water uniforms) cleanly across `'zixiao' | 'summit' | 'xuanyue'`.
 */
export interface LiveCutPort {
  ensureReady?: (mode?: CinemaLiveCutMode) => void;
  prepareFrame: (args: LiveCutFrameArgs) => void;
  restoreFrame: (mode: CinemaLiveCutMode) => void;
}

export interface Cinema3DCutOptions {
  readonly renderer: THREE.WebGLRenderer | null;
  readonly scene: THREE.Scene | null;
  readonly camera: THREE.PerspectiveCamera | null;
  readonly liveCutPort?: LiveCutPort | null;
  readonly isSoftwareWebGL?: boolean;
}

export interface Cinema3DCutRenderArgs {
  readonly slot?: 0 | 1;
  readonly mode?: CinemaLiveCutMode;
  readonly u: number;
  readonly t: number;
  readonly dt: number;
}

export interface Cinema3DCutCurveSample {
  readonly s: number;
  readonly pos: readonly [number, number, number];
  readonly look: readonly [number, number, number];
  readonly fov: number;
  readonly sunElev: number;
}

export type Cut3CurveSample = Cinema3DCutCurveSample;

export interface Cinema3DCutRenderer {
  warm(mode?: CinemaLiveCutMode): void;
  renderCut(args: Cinema3DCutRenderArgs): THREE.Texture | null;
  dispose(): void;
}

export interface ProloguePlayOptions {
  readonly withSound?: boolean;
  readonly replay?: boolean;
}

export interface PrologueDirectorOptions {
  readonly renderer?: THREE.WebGLRenderer | null;
  readonly cinema3D?: Cinema3DCutRenderer | null;
  readonly audioPort?: PrologueAudioPort | null;
  readonly gateLayer?: HTMLElement | null;
  readonly prefersReduced?: boolean;
  readonly matchPostFx?: boolean;
  readonly manifestUrl?: string;
  readonly shots?: readonly PrologueShot[] | null;
  readonly onReveal3D?: () => void;
  readonly onComplete?: () => void;
  readonly onSoundChange?: (enabled: boolean) => void;
}

export interface PrologueDirectorState extends PlateStoreState {
  readonly active: boolean;
  readonly paused: boolean;
  readonly crossing: boolean;
  readonly pos: number;
  readonly target: number;
  readonly currentShotIdx: number;
  readonly soundOn: boolean;
}

export interface PrologueDirector {
  preloadPass1(): Promise<void>;
  warmVideo?(): void;
  play(opts?: ProloguePlayOptions): Promise<void>;
  skip(): void;
  stop(): void;
  seek(nextPos: number): void;
  setSound(on: boolean): void;
  getState(): PrologueDirectorState;
  dispose(): void;
}
