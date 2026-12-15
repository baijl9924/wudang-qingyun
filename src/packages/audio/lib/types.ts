/**
 * Shared TypeScript contracts for the Wudang Qingyun Spatial Web Audio engine.
 * Uses structural Web Audio interfaces so both real browser AudioContext instances
 * and lightweight deterministic fakes in tests are accepted without `any`.
 */

export type MusicTrackKey = 'prologue' | 'act1' | 'act23' | 'act3' | 'act4';
export type AmbienceTrackKey = 'stream' | 'wind';
export type SfxTrackKey = 'bell' | 'qing' | 'wood' | 'seal' | 'paper';
export type AudioTrackKey = MusicTrackKey | AmbienceTrackKey | SfxTrackKey;

export type SceneMode = 'idle' | 'prologue' | 'scene3d' | 'epilogue';

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  setTargetAtTime(target: number, startTime: number, timeConstant: number): unknown;
  cancelScheduledValues(cancelTime: number): unknown;
  cancelAndHoldAtTime?(cancelTime: number): unknown;
}

export interface AudioNodeLike {
  connect(destinationNode: AudioNodeLike): unknown;
  connect(destinationParam: AudioParamLike): unknown;
  disconnect(): void;
}

export interface AudioBufferLike {
  readonly sampleRate: number;
  readonly duration: number;
  readonly length: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioScheduledSourceLike extends AudioNodeLike {
  onended: ((ev?: unknown) => unknown) | null;
  start(when?: number, offset?: number, duration?: number): void;
  stop(when?: number): void;
}

export interface AudioBufferSourceNodeLike extends AudioScheduledSourceLike {
  buffer: AudioBufferLike | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  readonly playbackRate: AudioParamLike;
}

export interface GainNodeLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  readonly frequency: AudioParamLike;
  readonly Q: AudioParamLike;
  readonly gain: AudioParamLike;
}

export interface DynamicsCompressorNodeLike extends AudioNodeLike {
  readonly threshold: AudioParamLike;
  readonly knee: AudioParamLike;
  readonly ratio: AudioParamLike;
  readonly attack: AudioParamLike;
  readonly release: AudioParamLike;
}

export interface ConvolverNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  normalize: boolean;
}

export interface StereoPannerNodeLike extends AudioNodeLike {
  readonly pan: AudioParamLike;
}

export interface OscillatorNodeLike extends AudioScheduledSourceLike {
  type: OscillatorType;
  readonly frequency: AudioParamLike;
}

export type AudioContextStateLike = 'suspended' | 'running' | 'closed' | 'interrupted' | string;

export interface AudioContextLike {
  readonly state: AudioContextStateLike;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNodeLike;
  createGain(): GainNodeLike;
  createDynamicsCompressor(): DynamicsCompressorNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
  createConvolver(): ConvolverNodeLike;
  createStereoPanner?(): StereoPannerNodeLike;
  createBufferSource(): AudioBufferSourceNodeLike;
  createOscillator(): OscillatorNodeLike;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
  decodeAudioData(audioData: ArrayBuffer): Promise<AudioBufferLike>;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export interface AudioCameraLike {
  readonly position: {
    readonly x: number;
    readonly z: number;
  };
  readonly matrixWorld?: {
    readonly elements?: ArrayLike<number>;
  };
}

export interface AudioFetchResponseLike {
  readonly ok: boolean;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type AudioFetchFn = (url: string) => Promise<AudioFetchResponseLike>;

export interface AudioBusNodes {
  masterGain: GainNodeLike | null;
  masterLimiter: DynamicsCompressorNodeLike | null;
  dryBus: GainNodeLike | null;
  reverbSendHPF: BiquadFilterNodeLike | null;
  reverbConvolver: ConvolverNodeLike | null;
  reverbReturnGain: GainNodeLike | null;
  musicBus: GainNodeLike | null;
  musicDuckBus: GainNodeLike | null;
  inspectDuckGain: GainNodeLike | null;
  inspectLpf: BiquadFilterNodeLike | null;
  musicReverbSend: GainNodeLike | null;
  ambienceBus: GainNodeLike | null;
  ambienceReverbSend: GainNodeLike | null;
  sfxBus: GainNodeLike | null;
  sfxReverbSend: GainNodeLike | null;
}

export interface LoopEntry {
  readonly key: AudioTrackKey;
  readonly genId: number;
  readonly src: AudioBufferSourceNodeLike;
  readonly gain: GainNodeLike;
  readonly panner: StereoPannerNodeLike | GainNodeLike | null;
  readonly filter: BiquadFilterNodeLike | null;
  readonly hallLpf: BiquadFilterNodeLike | null;
  cleanedUp: boolean;
}

export interface ParamSample {
  val: number;
  ts: number;
}

export interface ActiveCueStop {
  readonly startAt: number;
  done: boolean;
  stop: () => void;
}

export interface SealChargeState {
  readonly masterGain: GainNodeLike;
  readonly lpf: BiquadFilterNodeLike;
  readonly bowlAmp: GainNodeLike;
  readonly lfo: OscillatorNodeLike;
  readonly lfoDepth: GainNodeLike;
  readonly oscNodes: OscillatorNodeLike[];
  readonly gainNodes: GainNodeLike[];
  readonly windSrc: AudioBufferSourceNodeLike | null;
  readonly windBp: BiquadFilterNodeLike | null;
  readonly windGain: GainNodeLike | null;
  midShimmerPlayed: boolean;
  peakShimmerPlayed: boolean;
  lastUpdateMs: number;
}

export interface Scene3DMixInput {
  readonly currentP: number;
  readonly preloadP?: number;
  readonly altitudeM?: number;
  readonly morningMix?: number;
  readonly nanyanEnter?: number;
  readonly nanyanMix?: number;
  readonly mistGateMix?: number;
  readonly summitMix?: number;
  readonly hallInteriorMix?: number;
  readonly windScale?: number;
  readonly elapsedSec?: number;
}

export interface PrologueMixCurve {
  readonly alt: number;
  readonly wTheme: number;
  readonly wStream: number;
  readonly wWind: number;
}

export interface Scene3DMixWeights {
  readonly hallMix: number;
  readonly wAct1: number;
  readonly wAct23: number;
  readonly wAct3: number;
  readonly wAct4: number;
  readonly desiredPrimary: MusicTrackKey;
  readonly wStream: number;
  readonly wWind: number;
}

export interface ZeroDeadAirGuardResult {
  readonly outAct1: number;
  readonly outAct23: number;
  readonly outAct3: number;
  readonly outAct4: number;
  readonly prologueFallback: number | null;
}

export interface CancelPendingCuesOptions {
  readonly stopActiveVoices?: boolean;
}

export interface SetInspectDuckingOptions {
  readonly duckDb?: number;
  readonly lpfHz?: number;
}

export interface StartPrologueOptions {
  readonly withSound?: boolean;
  readonly playWelcomeQing?: boolean;
}

export interface EndPrologueOptions {
  readonly fadeSec?: number;
  readonly keepStream?: boolean;
}

export interface StartScene3DOptions {
  readonly fadeSec?: number;
  readonly playEntryBell?: boolean;
  readonly currentP?: number;
  readonly inEpilogue?: boolean;
}

export interface EnsureMidTracksOptions {
  readonly inEpilogue?: boolean;
  readonly epilogueFrac?: number;
}

export interface EnsureActStemsOptions {
  readonly progress?: number;
  readonly currentP?: number;
  readonly inEpilogue?: boolean;
  readonly epilogueFrac?: number;
}

export interface SampleOneShotOptions {
  readonly gain?: number;
  readonly rate?: number;
  readonly rateJitter?: number;
  readonly gainJitter?: number;
  readonly pan?: number;
  readonly duckDb?: number;
}

export interface TempleBellOptions {
  readonly gain?: number;
  readonly rate?: number;
  readonly pan?: number;
  readonly duckDb?: number;
}

export interface DaoistQingOptions {
  readonly gain?: number;
  readonly rate?: number;
  readonly pan?: number;
}

export interface WoodMortiseOptions {
  readonly exploded?: boolean;
  readonly gain?: number;
  readonly pan?: number;
}

export interface SealStampOptions {
  readonly gain?: number;
  readonly pan?: number;
}

export interface PaperFlipOptions {
  readonly gain?: number;
  readonly pan?: number;
}

export interface SilkWindSwishOptions {
  readonly pan?: number;
  readonly intensity?: number;
}

export interface CelestialSubBreathOptions {
  readonly pan?: number;
  readonly intensity?: number;
}

export interface IncenseCrackleOptions {
  readonly pan?: number;
  readonly intensity?: number;
  readonly gain?: number;
}

export interface FeishuChirpOptions {
  readonly pan?: number;
  readonly intensity?: number;
  readonly gain?: number;
  readonly variant?: number;
}

export interface CraneCallOptions {
  readonly pan?: number;
  readonly intensity?: number;
  readonly gain?: number;
}

export interface ReleaseSealChargeOptions {
  readonly completed?: boolean;
  readonly immediate?: boolean;
}

export interface GuqinNoteSpec {
  readonly hz: number;
  readonly delaySec?: number;
  readonly gain?: number;
  readonly pan?: number;
  readonly dur?: number;
}

export interface GuqinPhraseOptions {
  readonly notes?: readonly GuqinNoteSpec[];
  readonly gain?: number;
  readonly pan?: number;
  readonly dur?: number;
  readonly trackAsCue?: boolean;
}

export interface BambooXiaoStep {
  readonly hz: number;
  readonly dur: number;
  readonly vel?: number;
}

export interface BambooXiaoNoteOptions {
  readonly hz?: number;
  readonly dur?: number;
  readonly vel?: number;
  readonly gain?: number;
  readonly baseGain?: number;
  readonly pan?: number;
  readonly steps?: readonly BambooXiaoStep[];
  readonly trackAsCue?: boolean;
}

export interface AudioDiagnostics {
  readonly initialized: boolean;
  readonly contextState: AudioContextStateLike | 'uninitialized';
  readonly sampleRate: number;
  readonly soundOn: boolean;
  readonly sceneMode: SceneMode;
  readonly targetMusicKey: AudioTrackKey | null;
  readonly actSwitchGen: number;
  readonly pentatonicQuantized: boolean;
  readonly currentAltitudeM: number;
  readonly currentReverbWet: number;
  readonly hasReverbIR: boolean;
  readonly reverbDurationSec: number;
  readonly hasMasterLimiter: boolean;
  readonly hasMusicDuckBus: boolean;
  readonly hasInspectDuckBus: boolean;
  readonly inspectDuckActive: boolean;
  readonly sealChargeActive: boolean;
  readonly hasDedicatedAct3Stem: boolean;
  readonly loadedBuffers: AudioTrackKey[];
  readonly activeLoops: AudioTrackKey[];
  readonly spatialLoopPanners: AudioTrackKey[];
  readonly activeWaterVoices: number;
  readonly activeOneShotCount: number;
}

export interface PentatonicRates {
  readonly BELL_G2: number;
  readonly BELL_A2: number;
  readonly BELL_C3: number;
  readonly BELL_D3: number;
  readonly QING_E4: number;
  readonly QING_G4: number;
  readonly QING_A4: number;
  readonly QING_C5: number;
}

export interface CreateSpatialAudioEngineOptions {
  readonly createAudioContext?: () => AudioContextLike | null;
  readonly fetchFn?: AudioFetchFn;
  readonly exposeGlobalDiagnostics?: boolean;
}

export interface SpatialAudioEngine {
  readonly PENTATONIC_RATES: PentatonicRates;
  readonly buffers: Readonly<Partial<Record<AudioTrackKey, AudioBufferLike>>>;
  readonly loops: Readonly<Partial<Record<AudioTrackKey, LoopEntry>>>;
  readonly bootstrappingScene3D: boolean;
  readonly currentProgress: number;
  targetMusicKey: AudioTrackKey | null;
  sceneMode: SceneMode;
  init(): AudioContextLike | null;
  resume(): Promise<boolean>;
  hasContext(): boolean;
  ensureContext(): AudioContextLike | null;
  unlockFromGesture(): void;
  resumeIfNeeded(): Promise<boolean>;
  setSoundEnabled(on: boolean, fadeSec?: number): Promise<boolean>;
  isSoundOn(): boolean;
  cancelPendingCues(options?: CancelPendingCuesOptions): void;
  setSmoothParam(
    key: string,
    param: AudioParamLike | null | undefined,
    target: number,
    tau?: number,
    eps?: number,
    force?: boolean,
  ): void;
  createPanner(initialPan?: number): StereoPannerNodeLike | GainNodeLike | null;
  loadBuffer(key: AudioTrackKey): Promise<AudioBufferLike | null>;
  loadBuffers(keys: readonly AudioTrackKey[]): Promise<(AudioBufferLike | null)[]>;
  ensurePrologueLoaded(): Promise<(AudioBufferLike | null)[]>;
  ensureActStems(options?: EnsureActStemsOptions): Promise<(AudioBufferLike | null)[]>;
  ensureLoop(key: AudioTrackKey, initialGain?: number): LoopEntry | null;
  playLoop(key: AudioTrackKey, initialGain?: number): LoopEntry | null;
  stopLoop(key: AudioTrackKey, fadeSec?: number): void;
  setAltitudeAcoustics(altitudeM: number, hallMix?: number): void;
  duckMusic(duckDb?: number, holdSec?: number, releaseSec?: number): void;
  setInspectDucking(active: boolean, options?: SetInspectDuckingOptions): void;
  startPrologue(options?: StartPrologueOptions): Promise<void>;
  ensurePrologueWind(): Promise<void>;
  updatePrologueMix(pos: number, dissolveStart?: number, maxPos?: number): void;
  endPrologue(options?: EndPrologueOptions): void;
  startScene3D(options?: StartScene3DOptions): Promise<void>;
  ensureMidTracks(options?: EnsureMidTracksOptions): void;
  ensureAct3Track(): void;
  ensureSummitTrack(): void;
  updateScene3DMix(input: Scene3DMixInput): void;
  updateEpilogueMix(frac: number): void;
  computePanFrom3D(worldX: number, worldZ?: number, camera?: AudioCameraLike | null): number;
  ensureTactileFoley(): void;
  playSampleOneShot(key: AudioTrackKey, options?: SampleOneShotOptions): void;
  playTempleBell(options?: TempleBellOptions): void;
  playDaoistQing(options?: DaoistQingOptions): void;
  playWoodMortise(options?: WoodMortiseOptions): void;
  playSealStamp(options?: SealStampOptions): void;
  playPaperFlip(options?: PaperFlipOptions): void;
  playSilkWindSwish(panOrOpts?: number | SilkWindSwishOptions, intensity?: number): void;
  playWaterDropChime(wx?: number, wz?: number, camera?: AudioCameraLike | null): void;
  playZixiaoRevealChord(): void;
  playSummitCloudBreakClimax(): void;
  playSummitArrivalClimax(): void;
  playGuqinPhrase(options?: GuqinPhraseOptions): void;
  playBambooXiaoNote(
    optionsOrHz?: number | BambooXiaoNoteOptions,
    opts?: BambooXiaoNoteOptions,
  ): void;
  playFeishuChirp(
    panOrOpts?: number | FeishuChirpOptions,
    intensityArg?: number,
    variantArg?: number,
  ): void;
  playFeishuGlideWhoosh(panOrOpts?: number | SilkWindSwishOptions, intensity?: number): void;
  playXuanwuBreath(intensityOrOpts?: number | CelestialSubBreathOptions): void;
  playCelestialSubBreath(intensityOrOpts?: number | CelestialSubBreathOptions): void;
  playIncenseCrackle(panOrOpts?: number | IncenseCrackleOptions, intensityArg?: number): void;
  playCraneCall(panOrOpts?: number | CraneCallOptions, intensityArg?: number): void;
  startSealCharge(): boolean;
  updateSealCharge(progress?: number): void;
  releaseSealCharge(options?: ReleaseSealChargeOptions): void;
  getDiagnostics(): AudioDiagnostics;
  dispose(): void;
}

export interface OpeningAudioStatePort {
  audioOn: boolean;
  preferredSound: boolean;
  interludeActive: boolean;
  currentP: number;
  targetP?: number;
  inEpilogue: boolean;
}

export interface OpeningAudioInterludePort {
  setSound(on: boolean): void;
}

export interface CreateOpeningAudioAdapterOptions {
  readonly wudangAudio: SpatialAudioEngine;
  readonly state: OpeningAudioStatePort;
  readonly camera?: AudioCameraLike | null;
  readonly getInterlude?: () => OpeningAudioInterludePort | null | undefined;
}

export interface OpeningAudioAdapter {
  updateEpilogueAudio(frac: number): void;
  syncAudioStemsForProgress(progress?: number, inEpilogue?: boolean): void;
  initAudio(options?: {
    readonly fadeSec?: number;
    readonly playEntryBell?: boolean;
  }): Promise<void>;
  playWaterDropChime(wx: number, wz: number): void;
  syncAudioUI(): void;
  toggleAudio(): void;
  dispose(): void;
}
