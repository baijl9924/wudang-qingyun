import type * as THREE from 'three';
import type { SkyMirrorReflector } from './sky-mirror-reflector';

export type TerraceNumber = 1 | 2 | 3 | 4;

export type WaterQualityTier = 'high' | 'balanced' | 'saver';

export type AncientMirrorMode = 'full' | 'tap-only' | 'off';

export type AncientRevealSource = 'click' | 'demo';

export interface AncientCropRect {
  readonly uMin: number;
  readonly vMin: number;
  readonly uSpan: number;
  readonly vSpan: number;
}

export interface WaterMirrorRuntimeState {
  entered?: boolean;
  interludeActive?: boolean;
  inEpilogue?: boolean;
  glPaused?: boolean;
  portalZooming?: boolean;
  inspecting?: unknown;
  simTime?: number;
}

export interface FloatingLeafLike {
  mesh: THREE.Object3D;
  isUpper: boolean;
  vx: number;
  vz: number;
  angV: number;
}

export type WaterTextureLoader = (
  url: string,
  isSRGB?: boolean,
  repeatX?: number,
  repeatY?: number,
) => THREE.Texture;

export interface AncientTextureLoaderLike {
  load(
    url: string,
    onLoad: (tex: THREE.Texture) => void,
    onProgress?: (event: ProgressEvent<EventTarget>) => void,
    onError?: (err: unknown) => void,
  ): void;
}

export interface PointerLikeEvent {
  pointerId?: number;
  pointerType?: string;
  button?: number;
  buttons?: number;
  clientX?: number;
  clientY?: number;
  isPrimary?: boolean;
  target?: EventTarget | null;
}

export interface TapConsumeResult {
  readonly valid: boolean;
  readonly pointerType: string;
}

export interface MirrorWaterUniforms {
  color: THREE.IUniform<THREE.Color | null>;
  tDiffuse: THREE.IUniform<THREE.Texture | null>;
  textureMatrix: THREE.IUniform<THREE.Matrix4 | null>;
  uNormalMap: THREE.IUniform<THREE.Texture | null>;
  uTime: THREE.IUniform<number>;
  uMotion: THREE.IUniform<number>;
  uRipples: THREE.IUniform<THREE.Vector4[]>;
  uCursorWorld: THREE.IUniform<THREE.Vector3>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uWaterTint: THREE.IUniform<THREE.Color>;
  uMorningMix: THREE.IUniform<number>;
  uVogelTaps: THREE.IUniform<number>;
  uLastRippleTime: THREE.IUniform<number>;
  uReflectorActive: THREE.IUniform<number>;
}

export interface AncientMirrorUniforms extends MirrorWaterUniforms {
  uAncientMap: THREE.IUniform<THREE.Texture | null>;
  uAncientReady: THREE.IUniform<number>;
  uAncientReduced: THREE.IUniform<number>;
  uAncientCrop: THREE.IUniform<THREE.Vector4>;
  uRevealWaves: THREE.IUniform<THREE.Vector4[]>;
  uLastRevealTime: THREE.IUniform<number>;
}

export interface SummitMirrorUniforms extends MirrorWaterUniforms {
  uInk: THREE.IUniform<THREE.Texture | null>;
  uMemory: THREE.IUniform<THREE.Vector4>;
  uLanding: THREE.IUniform<THREE.Vector2>;
}

export interface WaterClickRingUniforms {
  uTaiji: THREE.IUniform<THREE.Texture | null>;
  uAge: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  uAlphaScale: THREE.IUniform<number>;
  uPoolBounds: THREE.IUniform<THREE.Vector4>;
  uPoolCircle: THREE.IUniform<THREE.Vector3>;
}

export interface WaterSpireUniforms {
  uAge: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

export interface WaterSplashUniforms {
  uTime: THREE.IUniform<number>;
  uPixelRatio: THREE.IUniform<number>;
}

export type TerraceShaderMaterial<U> = THREE.ShaderMaterial & {
  uniforms: U;
};

export type TerraceReflector<U extends MirrorWaterUniforms = MirrorWaterUniforms> =
  SkyMirrorReflector & {
    material: TerraceShaderMaterial<U>;
  };

export interface TerraceMirrorPool<U extends MirrorWaterUniforms = MirrorWaterUniforms> {
  readonly refl: TerraceReflector<U>;
  readonly dormant: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly yPos: number;
}

export interface WaterClickRingEntry {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, TerraceShaderMaterial<WaterClickRingUniforms>>;
  readonly mat: TerraceShaderMaterial<WaterClickRingUniforms>;
  readonly spire: THREE.Mesh<THREE.PlaneGeometry, TerraceShaderMaterial<WaterSpireUniforms>>;
  readonly spireMat: TerraceShaderMaterial<WaterSpireUniforms>;
  startTime: number;
}

export interface SpawnWaterClickFXOptions {
  readonly revealAncient?: boolean;
  readonly playAudio?: boolean;
}

export interface WaterQualityParams {
  readonly vogelTaps?: number;
  readonly reflectionResolution?: number;
  readonly reflSize?: number;
  readonly ancientMirrorMode?: AncientMirrorMode;
  readonly tier?: WaterQualityTier;
}

export interface WaterFrameUniforms {
  readonly time: number;
  readonly fogColor?: THREE.Color;
  readonly fogDensity?: number;
  readonly waterTint?: THREE.Color;
  readonly cursorWorld?: THREE.Vector3;
  readonly morningMix?: number;
}

export interface AncientWaterMirrorController {
  ensureLoaded(): void;
  setMode(nextMode: AncientMirrorMode | string): void;
  getMode(): AncientMirrorMode;
  isLoaded(): boolean;
  isDemoConsumed(): boolean;
  onTerrace1Prepare(): void;
  scheduleFirstEntryDemo(): void;
  cancelDemo(markConsumed?: boolean): void;
  markUserInteracted(): void;
  onLeaveTerrace1(): void;
  resetPointerState(): void;
  bindPointerGuards(domElement?: EventTarget | null): void;
  handlePointerDown(e?: PointerLikeEvent | null, domElement?: EventTarget | null): void;
  handlePointerMove(e?: PointerLikeEvent | null): void;
  handlePointerCancel(e?: PointerLikeEvent | null): void;
  consumeValidTap(e?: PointerLikeEvent | null, domElement?: EventTarget | null): TapConsumeResult;
  canHoverReveal(): boolean;
  triggerHoverReveal(): boolean;
  triggerClickReveal(wx: number, wz: number, nowSec?: number): boolean;
  shouldPlayClickAudio(nowSec?: number): boolean;
  emitReveal(wx: number, wz: number, nowSec: number, source: AncientRevealSource | string): boolean;
  dispose(): void;
}

export interface CreateAncientWaterMirrorOptions {
  readonly mirrorTerrace1: TerraceMirrorPool<AncientMirrorUniforms>;
  readonly isMobile?: boolean;
  readonly prefersReduced?: boolean;
  readonly state?: WaterMirrorRuntimeState;
  readonly triggerRipple: (
    targetMirror: TerraceMirrorPool<AncientMirrorUniforms>,
    wx: number,
    wz: number,
    strength: number,
    nowSec: number,
  ) => void;
  readonly getActiveTerraceIdx?: (camZ: number) => number;
  readonly getCameraZ?: () => number;
  readonly textureLoaderFactory?: (() => AncientTextureLoaderLike) | null;
}

export interface CreateMirrorWaterOptions {
  readonly scene: THREE.Scene;
  readonly loadTex: WaterTextureLoader;
  readonly isMobile?: boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly prefersReduced?: boolean;
  readonly fogAct1?: THREE.Color;
  readonly curDpr?: number;
  readonly taijiArrayTex?: THREE.Texture | null;
  readonly state?: WaterMirrorRuntimeState;
  readonly getFloatingLeaves?: () => readonly FloatingLeafLike[];
  readonly playWaterDropChime?: (wx: number, wz: number) => void;
  readonly getCameraZ?: () => number;
  readonly ancientTextureLoaderFactory?: (() => AncientTextureLoaderLike) | null;
}

export interface MirrorWaterSystem {
  readonly waterNormalTex: THREE.Texture;
  readonly MAX_RIPPLES: number;
  readonly mirrorTerrace1: TerraceMirrorPool<AncientMirrorUniforms>;
  readonly mirrorTerrace2: TerraceMirrorPool<MirrorWaterUniforms>;
  readonly mirrorTerrace3: TerraceMirrorPool<MirrorWaterUniforms>;
  readonly mirrorTerrace4: TerraceMirrorPool<SummitMirrorUniforms>;
  readonly mirrorTerraces: readonly [
    TerraceMirrorPool<AncientMirrorUniforms>,
    TerraceMirrorPool<MirrorWaterUniforms>,
    TerraceMirrorPool<MirrorWaterUniforms>,
    TerraceMirrorPool<SummitMirrorUniforms>,
  ];
  readonly hitPlanes: readonly [
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>,
  ];
  getActiveTerraceIdx(z: number): TerraceNumber;
  getActiveMirrorByIdx(idx: number): TerraceMirrorPool<MirrorWaterUniforms>;
  setActiveTerrace(idx: number, camZ?: number | null): void;
  setVogelTaps(taps: number): void;
  setReflectionResolution(size: number): void;
  setAncientMirrorMode(mode: AncientMirrorMode | string): void;
  setQualityParams(params: WaterQualityParams): void;
  setTimeUniform(t: number): void;
  setFrameUniforms(frame: WaterFrameUniforms): void;
  invalidateReflection(): void;
  readonly ancientMirror: AncientWaterMirrorController;
  triggerRipple(
    targetMirror: TerraceMirrorPool<MirrorWaterUniforms>,
    wx: number,
    wz: number,
    strength: number,
    nowSec: number,
  ): void;
  readonly WATER_RING_DUR: number;
  readonly waterClickRings: readonly WaterClickRingEntry[];
  readonly waterSplashMat: TerraceShaderMaterial<WaterSplashUniforms>;
  spawnWaterClickFX(
    wx: number,
    wy: number,
    wz: number,
    targetMirror: TerraceMirrorPool<MirrorWaterUniforms>,
    nowSec: number,
    opts?: SpawnWaterClickFXOptions,
  ): void;
  updateWaterClickRings(t: number, camera: THREE.Camera, curDpr?: number): void;
  dispose(): void;
}
