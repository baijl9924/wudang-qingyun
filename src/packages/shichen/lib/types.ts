/**
 * Shared TypeScript domain contracts for the Shichen postcard package.
 */

export type CloudWonderId = 'taiji_cloud' | 'feishu_nanyan' | 'xuanwu_summit';

export type LacquerPaletteId = 'crimson' | 'peacock' | 'emerald' | 'obsidian';

export type MotifId = 'taizipo_redwall' | 'zixiao_music' | 'nanyan_cliff' | 'jinding_dawn';

export type StampId = 'jinding_gold' | 'zixiao_tiles' | 'sunrise_wudang' | 'taizipo_wall';

export type CropRect = readonly [number, number, number, number];

export interface CloudWonderMeta {
  readonly id: CloudWonderId;
  readonly label: string;
  readonly short: string;
  readonly color: string;
}

export interface GoldFoilPalette {
  readonly goldLight: string;
  readonly goldMid: string;
  readonly goldDeep: string;
}

export interface LacquerPalette extends GoldFoilPalette {
  readonly id: LacquerPaletteId;
  readonly name: string;
  readonly bgTop: string;
  readonly bgMid: string;
  readonly bgBot: string;
  readonly brocadeGold: string;
  readonly trimColor: string;
  readonly accentColor: string;
  readonly backTint: string;
  readonly backTintBot: string;
  readonly qinglvPeak1: string;
  readonly qinglvPeak2: string;
  readonly qinglvPeak3: string;
}

export interface ShichenMotif {
  readonly id: MotifId;
  readonly alt: number;
  readonly paletteId: LacquerPaletteId;
  readonly stampId: StampId;
  readonly shortTitle: string;
  readonly title: string;
  readonly fullTitle: string;
  readonly verticalTitle: string;
  readonly verticalSub: string;
  readonly leadSeal: string;
  readonly eraYear: string;
  readonly place: string;
  readonly placeTag: string;
  readonly photoCredit: string;
  readonly coords: string;
  readonly img: string;
  readonly crop: CropRect;
  readonly hexChar: string;
  readonly hexName: string;
  readonly mountainTitle: string;
  readonly salutation: string;
  readonly letter: string;
}

export interface PostcardStamp {
  readonly id: StampId;
  readonly name: string;
  readonly value: string;
  readonly bandColor: string;
  readonly goldColor: string;
  readonly img: string;
  readonly crop: CropRect;
}

export interface DaoistTimestamp {
  readonly ganzhiYear: string;
  readonly solarTerm: string;
  readonly shichenHalf: string;
  readonly shichenKe: string;
  readonly ke100Num: number;
  readonly breathIndex: number;
  readonly totalBreathDay: number;
  readonly breathText: string;
  readonly hexChar: string;
  readonly eotMin: number;
  readonly code: string;
  readonly shortBand: string;
  readonly isoDateStr: string;
  readonly clockStr: string;
  readonly hour: number;
}

export interface ShichenBehaviorStop {
  readonly id: string;
  readonly title: string;
  readonly altitudeM: number;
  readonly actId?: string;
  readonly motifId?: string;
}

export interface ShichenBehaviorInput {
  readonly topArtworkId?: string | null;
  readonly topStopId?: string | null;
  readonly unlockedWonders?: readonly string[];
}

export interface ShichenDestiny {
  readonly motif: ShichenMotif;
  readonly edition: ShichenMotif;
  readonly paletteId: LacquerPaletteId;
  readonly stampId: StampId;
  readonly altitude: number;
  readonly hexChar: string;
  readonly hexName: string;
  readonly mountainTitle: string;
  readonly memoryLine: string;
  readonly sealChar: string;
  readonly unlockedWonders: CloudWonderId[];
  readonly daoist: DaoistTimestamp;
  readonly postmarkTilt: number;
}

export interface ShichenConfig {
  motif?: ShichenMotif | null;
  edition?: ShichenMotif | null;
  paletteId?: LacquerPaletteId | string;
  stampId?: StampId | string;
  altitude?: number;
  hexChar?: string;
  hexName?: string;
  mountainTitle?: string;
  memoryLine?: string;
  sealChar?: string;
  unlockedWonders?: readonly string[];
  daoist?: DaoistTimestamp;
  postmarkTilt?: number;
  pressX?: number;
  pressY?: number;
  sealTimestampMs?: number;
  liveSnapshot?: unknown;
}

export interface SealBox {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface ShichenRenderMeta {
  readonly sealBox: SealBox;
  readonly fingerprintHex: string;
}

export type ShichenExportFormat = 'postcard' | 'flatlay' | 'wallpaper';

export interface ShichenExportOptions {
  readonly includeDataUrl?: boolean;
}

export interface ShichenExportResult {
  readonly canvas: CanvasSurfaceLike;
  readonly width: number;
  readonly height: number;
  readonly fingerprintHex: string;
  readonly filename: string;
  readonly dataUrl: string | null;
}

export interface ShichenExportArtworks {
  readonly motifUrl: string | null;
  readonly stampUrl: string | null;
}

export interface ShichenWaitAssetsOptions {
  readonly motifUrl?: string | null;
  readonly stampUrl?: string | null;
  readonly forceRetry?: boolean;
  readonly timeoutMs?: number;
  readonly fontTimeoutMs?: number;
  readonly isStale?: () => boolean;
}

export interface ShichenExportWaitStatus {
  readonly ok: boolean;
  readonly stale: boolean;
  readonly missingMotif: boolean;
  readonly missingStamp: boolean;
}

export interface ShichenExportWaiter {
  readonly needsWait: boolean;
  readonly waitKind: 'none' | 'font' | 'image';
  readonly cancel: () => void;
  readonly promise: Promise<ShichenExportWaitStatus>;
}

export interface Card3DState {
  rafId: number;
  lastTs: number;
  rotY: number;
  rotX: number;
  scale: number;
  renderRotY: number;
  renderRotX: number;
  renderScale: number;
  targetRotY: number;
  targetRotX: number;
  velY: number;
  velX: number;
  scaleVel: number;
  entranceActive: boolean;
  entranceStartTs: number;
  entranceDuration: number;
  entranceFromY: number;
  entranceFromX: number;
  idlePhase: number;
  idleBlend: number;
  hovering: boolean;
  hoverNX: number;
  hoverNY: number;
  hoverCurX: number;
  hoverCurY: number;
  pointerDown: boolean;
  pointerId: number | null;
  hasDragged: boolean;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastMoveTs: number;
  totalTravel: number;
  dragVelY: number;
  lastFaceIdx: number;
  lastFlipSoundTs: number;
  sheenX: number;
  sheenY: number;
  sheenOp: number;
}

export interface Card3DStepResult {
  readonly renderY: number;
  readonly renderX: number;
  readonly renderS: number;
  readonly keepRunning: boolean;
}

export interface ShichenExportMeta {
  readonly format: ShichenExportFormat;
  readonly width: number;
  readonly height: number;
  readonly filename: string;
  readonly fingerprintHex: string;
  dataUrlLength: number;
  blobSize?: number;
}

export interface ShichenRetrySnapshot {
  readonly config: ShichenConfig;
  readonly sourceConfig: ShichenConfig;
  readonly motifId: string | null;
  readonly stampId: string | null;
  readonly sealChar: string | null;
  readonly sourceSealTimestampMs: number | null;
  readonly failedFormat: ShichenExportFormat;
  readonly needsForce: boolean;
}

export interface ShichenExportControllerOptions {
  readonly getActiveConfig?: () => ShichenConfig | null | undefined;
  readonly ensureActiveConfig?: () => ShichenConfig | null | undefined;
  readonly ensureArtworksPreloaded?: () => void;
  readonly setHint?: (msg: string) => void;
  readonly openSavePreview?: (
    url: string,
    label: string,
    fingerprintHex: string,
    isObjectUrl: boolean,
  ) => void;
  readonly onAssetsReady?: ((info: { motifReady: boolean; stampReady: boolean }) => void) | null;
  readonly renderExport?: (
    config: ShichenConfig,
    format?: ShichenExportFormat,
    options?: ShichenExportOptions,
  ) => ShichenExportResult;
  readonly waitForAssets?: (options: ShichenWaitAssetsOptions) => ShichenExportWaiter;
  readonly timeoutMs?: number;
}

export interface ShichenExportController {
  readonly exportShichen: (format?: ShichenExportFormat) => ShichenExportMeta | null;
  readonly cancel: (options?: { clearSnapshot?: boolean }) => void;
  readonly isInFlight: () => boolean;
  readonly getRetrySnapshot: () => ShichenRetrySnapshot | null;
  readonly getLastExportMeta: () => ShichenExportMeta | null;
}

export interface CanvasGradientLike {
  addColorStop(offset: number, color: string): void;
}

export interface CanvasImageDataLike {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export interface Canvas2DContextLike {
  fillStyle: string | CanvasGradientLike | CanvasPattern;
  strokeStyle: string | CanvasGradientLike | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  globalCompositeOperation?: GlobalCompositeOperation;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  filter?: string;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  setLineDash(segments: number[]): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { readonly width: number };
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradientLike;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradientLike;
  createPattern(
    image: CanvasImageSource | CanvasSurfaceLike,
    repetition: string | null,
  ): CanvasPattern | null;
  drawImage(
    image: CanvasImageSource | CanvasSurfaceLike,
    dx: number,
    dy: number,
    dw?: number,
    dh?: number,
  ): void;
  drawImage(
    image: CanvasImageSource | CanvasSurfaceLike,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  createImageData?(sw: number, sh: number): CanvasImageDataLike;
  putImageData?(imagedata: CanvasImageDataLike, dx: number, dy: number): void;
  roundRect?(
    x: number,
    y: number,
    w: number,
    h: number,
    radii?: number | DOMPointInit | (number | DOMPointInit)[],
  ): void;
}

export interface CanvasSurfaceLike {
  width: number;
  height: number;
  getContext(contextId: '2d'): Canvas2DContextLike | null;
  toDataURL?(type?: string): string;
  toBlob?(callback: (blob: Blob | null) => void, type?: string): void;
}

export interface PostcardExhibitUserData {
  readonly isPostcardExhibit: true;
  readonly updateMotif: (motifId: string) => void;
  readonly repaint: () => void;
  readonly markDisposed: () => void;
}
