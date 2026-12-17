import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PENTATONIC_RATES,
  createOpeningAudioAdapter,
  createSpatialAudioEngine,
  wudangAudio,
  type AudioBufferLike,
  type AudioBufferSourceNodeLike,
  type AudioContextLike,
  type AudioContextStateLike,
  type AudioFetchFn,
  type AudioParamLike,
  type BiquadFilterNodeLike,
  type ConvolverNodeLike,
  type DynamicsCompressorNodeLike,
  type GainNodeLike,
  type OscillatorNodeLike,
  type StereoPannerNodeLike,
} from '../index';

interface ParamRecord {
  readonly method: string;
  readonly value: number;
  readonly time: number;
}

interface FakeAudioParam extends AudioParamLike {
  readonly calls: ParamRecord[];
}

function createFakeAudioParam(initial = 0): FakeAudioParam {
  let current = initial;
  const calls: ParamRecord[] = [];
  return {
    get value() {
      return current;
    },
    set value(v: number) {
      current = v;
    },
    calls,
    setValueAtTime(value: number, startTime: number) {
      current = value;
      calls.push({ method: 'setValueAtTime', value, time: startTime });
    },
    linearRampToValueAtTime(value: number, endTime: number) {
      current = value;
      calls.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    },
    exponentialRampToValueAtTime(value: number, endTime: number) {
      current = value;
      calls.push({ method: 'exponentialRampToValueAtTime', value, time: endTime });
    },
    setTargetAtTime(target: number, startTime: number) {
      current = target;
      calls.push({ method: 'setTargetAtTime', value: target, time: startTime });
    },
    cancelScheduledValues(cancelTime: number) {
      calls.push({ method: 'cancelScheduledValues', value: current, time: cancelTime });
    },
    cancelAndHoldAtTime(cancelTime: number) {
      calls.push({ method: 'cancelAndHoldAtTime', value: current, time: cancelTime });
    },
  };
}

interface FakeBufferSource extends AudioBufferSourceNodeLike {
  started: boolean;
  stopped: boolean;
  stopWhen: number | undefined;
  readonly playbackRate: FakeAudioParam;
}

interface FakeOscillator extends OscillatorNodeLike {
  started: boolean;
  stopped: boolean;
  readonly frequency: FakeAudioParam;
}

interface FakeGainNode extends GainNodeLike {
  readonly gain: FakeAudioParam;
  disconnected: boolean;
}

interface FakeAudioContextHandle {
  readonly ctx: AudioContextLike;
  readonly gains: FakeGainNode[];
  readonly convolvers: ConvolverNodeLike[];
  readonly compressors: DynamicsCompressorNodeLike[];
  readonly filters: BiquadFilterNodeLike[];
  readonly panners: StereoPannerNodeLike[];
  readonly bufferSources: FakeBufferSource[];
  readonly oscillators: FakeOscillator[];
  getResumeCount(): number;
  getSuspendCount(): number;
  getCloseCount(): number;
  advanceTime(sec: number): void;
}

function createFakeBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike {
  const channelData = Array.from({ length: channels }, () => new Float32Array(length));
  return {
    sampleRate,
    length,
    numberOfChannels: channels,
    duration: length / sampleRate,
    getChannelData(channel: number): Float32Array {
      return channelData[channel] ?? new Float32Array(length);
    },
  };
}

function createFakeAudioContext(sampleRate = 48000): FakeAudioContextHandle {
  let state: AudioContextStateLike = 'suspended';
  let currentTime = 0;
  let resumeCount = 0;
  let suspendCount = 0;
  let closeCount = 0;

  const gains: FakeGainNode[] = [];
  const convolvers: ConvolverNodeLike[] = [];
  const compressors: DynamicsCompressorNodeLike[] = [];
  const filters: BiquadFilterNodeLike[] = [];
  const panners: StereoPannerNodeLike[] = [];
  const bufferSources: FakeBufferSource[] = [];
  const oscillators: FakeOscillator[] = [];

  const ctx: AudioContextLike = {
    get state() {
      return state;
    },
    get currentTime() {
      return currentTime;
    },
    sampleRate,
    destination: {
      connect() {
        return undefined;
      },
      disconnect() {},
    },
    createGain(): FakeGainNode {
      const node: FakeGainNode = {
        gain: createFakeAudioParam(1),
        disconnected: false,
        connect() {
          return undefined;
        },
        disconnect() {
          node.disconnected = true;
        },
      };
      gains.push(node);
      return node;
    },
    createDynamicsCompressor(): DynamicsCompressorNodeLike {
      const node: DynamicsCompressorNodeLike = {
        threshold: createFakeAudioParam(-24),
        knee: createFakeAudioParam(30),
        ratio: createFakeAudioParam(12),
        attack: createFakeAudioParam(0.003),
        release: createFakeAudioParam(0.25),
        connect() {
          return undefined;
        },
        disconnect() {},
      };
      compressors.push(node);
      return node;
    },
    createBiquadFilter(): BiquadFilterNodeLike {
      const node: BiquadFilterNodeLike = {
        type: 'lowpass',
        frequency: createFakeAudioParam(350),
        Q: createFakeAudioParam(1),
        gain: createFakeAudioParam(0),
        connect() {
          return undefined;
        },
        disconnect() {},
      };
      filters.push(node);
      return node;
    },
    createConvolver(): ConvolverNodeLike {
      const node: ConvolverNodeLike = {
        buffer: null,
        normalize: true,
        connect() {
          return undefined;
        },
        disconnect() {},
      };
      convolvers.push(node);
      return node;
    },
    createStereoPanner(): StereoPannerNodeLike {
      const node: StereoPannerNodeLike = {
        pan: createFakeAudioParam(0),
        connect() {
          return undefined;
        },
        disconnect() {},
      };
      panners.push(node);
      return node;
    },
    createBufferSource(): FakeBufferSource {
      const node: FakeBufferSource = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: createFakeAudioParam(1),
        onended: null,
        started: false,
        stopped: false,
        stopWhen: undefined,
        connect() {
          return undefined;
        },
        disconnect() {},
        start() {
          node.started = true;
        },
        stop(when?: number) {
          node.stopped = true;
          node.stopWhen = when;
        },
      };
      bufferSources.push(node);
      return node;
    },
    createOscillator(): FakeOscillator {
      const node: FakeOscillator = {
        type: 'sine',
        frequency: createFakeAudioParam(440),
        onended: null,
        started: false,
        stopped: false,
        connect() {
          return undefined;
        },
        disconnect() {},
        start() {
          node.started = true;
        },
        stop() {
          node.stopped = true;
        },
      };
      oscillators.push(node);
      return node;
    },
    createBuffer(channels: number, length: number, sr: number): AudioBufferLike {
      return createFakeBuffer(channels, length, sr);
    },
    async decodeAudioData(): Promise<AudioBufferLike> {
      return createFakeBuffer(2, sampleRate * 4, sampleRate);
    },
    async resume() {
      resumeCount += 1;
      state = 'running';
    },
    async suspend() {
      suspendCount += 1;
      state = 'suspended';
    },
    async close() {
      closeCount += 1;
      state = 'closed';
    },
  };

  return {
    ctx,
    gains,
    convolvers,
    compressors,
    filters,
    panners,
    bufferSources,
    oscillators,
    getResumeCount: () => resumeCount,
    getSuspendCount: () => suspendCount,
    getCloseCount: () => closeCount,
    advanceTime(sec: number) {
      currentTime += sec;
    },
  };
}

function createFakeFetch(fetchedUrls: string[]): AudioFetchFn {
  return async (url: string) => {
    fetchedUrls.push(url);
    return {
      ok: true,
      async arrayBuffer() {
        return new ArrayBuffer(16);
      },
    };
  };
}

describe('@wudang/audio SpatialAudioEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('initializes a single AudioContext, builds bus graph & 3.2s reverb IR, and exposes exact diagnostics keys', async () => {
    let contextCreations = 0;
    const handle = createFakeAudioContext(48000);
    const engine = createSpatialAudioEngine({
      createAudioContext: () => {
        contextCreations += 1;
        return handle.ctx;
      },
      fetchFn: createFakeFetch([]),
    });

    const ctx1 = engine.init();
    const ctx2 = engine.ensureContext();
    expect(ctx1).toBe(handle.ctx);
    expect(ctx2).toBe(handle.ctx);
    expect(contextCreations).toBe(1);

    await engine.resume();
    expect(handle.getResumeCount()).toBe(1);

    const diag = engine.getDiagnostics();
    expect(Object.keys(diag).sort()).toEqual(
      [
        'actSwitchGen',
        'activeLoops',
        'activeOneShotCount',
        'activeWaterVoices',
        'contextState',
        'currentAltitudeM',
        'currentReverbWet',
        'hasDedicatedAct3Stem',
        'hasInspectDuckBus',
        'hasMasterLimiter',
        'hasMusicDuckBus',
        'hasReverbIR',
        'initialized',
        'inspectDuckActive',
        'loadedBuffers',
        'pentatonicQuantized',
        'reverbDurationSec',
        'sampleRate',
        'sceneMode',
        'sealChargeActive',
        'soundOn',
        'spatialLoopPanners',
        'targetMusicKey',
      ].sort(),
    );

    expect(diag).toMatchObject({
      initialized: true,
      contextState: 'running',
      sampleRate: 48000,
      soundOn: false,
      sceneMode: 'idle',
      targetMusicKey: null,
      actSwitchGen: 0,
      pentatonicQuantized: true,
      currentAltitudeM: 600,
      currentReverbWet: 0.22,
      hasReverbIR: true,
      reverbDurationSec: 3.2,
      hasMasterLimiter: true,
      hasMusicDuckBus: true,
      hasInspectDuckBus: true,
      inspectDuckActive: false,
      sealChargeActive: false,
      hasDedicatedAct3Stem: true,
      loadedBuffers: [],
      activeLoops: [],
      spatialLoopPanners: [],
      activeWaterVoices: 0,
      activeOneShotCount: 0,
    });

    // Verify stereo 3.2s IR buffer has non-zero energy
    const convolver = handle.convolvers[0];
    expect(convolver?.normalize).toBe(false);
    expect(convolver?.buffer?.duration).toBeCloseTo(3.2, 2);
    expect(convolver?.buffer?.numberOfChannels).toBe(2);

    engine.dispose();
    expect(handle.getCloseCount()).toBe(1);
    expect(engine.getDiagnostics().initialized).toBe(false);
    expect(engine.getDiagnostics().contextState).toBe('uninitialized');
  });

  it('closes the orphaned AudioContext when bus-graph construction throws, then recovers on retry', () => {
    const broken = createFakeAudioContext();
    const healthy = createFakeAudioContext();
    let creations = 0;
    const engine = createSpatialAudioEngine({
      createAudioContext: () => {
        creations += 1;
        if (creations === 1) {
          // Simulate a constrained webview where graph construction fails
          // partway (e.g. missing createDynamicsCompressor).
          return {
            ...broken.ctx,
            createDynamicsCompressor: () => {
              throw new Error('createDynamicsCompressor unsupported');
            },
          };
        }
        return healthy.ctx;
      },
      fetchFn: createFakeFetch([]),
    });

    // Graph build throws: init reports failure and the fresh context is
    // closed instead of leaking (retries happen on every gesture/toggle,
    // and browsers cap concurrent AudioContexts).
    expect(engine.init()).toBeNull();
    expect(broken.getCloseCount()).toBe(1);
    expect(engine.getDiagnostics().initialized).toBe(false);
    expect(engine.getDiagnostics().contextState).toBe('uninitialized');

    // A later retry with a healthy context initializes normally.
    expect(engine.ensureContext()).toBe(healthy.ctx);
    expect(creations).toBe(2);
    expect(engine.getDiagnostics().initialized).toBe(true);

    engine.dispose();
    expect(healthy.getCloseCount()).toBe(1);
  });

  it('retries transiently failed act1 stem with immediate cooldown, bounded retries, and generation guard', async () => {
    let act1Attempts = 0;
    let failAct1 = true;
    const handle = createFakeAudioContext(44100);
    const fetchFn: AudioFetchFn = async (url) => {
      if (url.includes('oss_act1_ripples')) {
        act1Attempts += 1;
        if (failAct1) {
          return {
            ok: false,
            async arrayBuffer() {
              return new ArrayBuffer(0);
            },
          };
        }
      }
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      };
    };
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn,
    });
    const flushAsync = async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve();
    };

    // 1. Landing failure in startScene3D arms cooldown immediately (no 16ms immediate re-request)
    await engine.startScene3D({ fadeSec: 0.2, playEntryBell: false, currentP: 0.05 });
    expect(act1Attempts).toBe(1);
    expect(engine.getDiagnostics().activeLoops).not.toContain('act1');

    for (let i = 0; i < 5; i++) {
      engine.updateScene3DMix({ currentP: 0.05, altitudeM: 220, elapsedSec: i * 0.016 });
    }
    await flushAsync();
    expect(act1Attempts).toBe(1);

    // 2. After 4s cooldown -> retry 1 fails -> arms 8s backoff; after 8s -> retry 2 succeeds!
    await vi.advanceTimersByTimeAsync(4001);
    engine.updateScene3DMix({ currentP: 0.05, altitudeM: 220, elapsedSec: 5 });
    await flushAsync();
    expect(act1Attempts).toBe(2);
    expect(engine.getDiagnostics().activeLoops).not.toContain('act1');

    // Inside 8s backoff -> no refetch
    await vi.advanceTimersByTimeAsync(4000);
    engine.updateScene3DMix({ currentP: 0.05, altitudeM: 220, elapsedSec: 9 });
    await flushAsync();
    expect(act1Attempts).toBe(2);

    // After 8s backoff -> succeeds and starts act1 loop cleanly
    failAct1 = false;
    await vi.advanceTimersByTimeAsync(4001);
    engine.updateScene3DMix({ currentP: 0.05, altitudeM: 220, elapsedSec: 13 });
    await flushAsync();
    expect(act1Attempts).toBe(3);
    expect(engine.getDiagnostics().loadedBuffers).toContain('act1');
    expect(engine.getDiagnostics().activeLoops).toContain('act1');
    engine.dispose();

    // 3. Permanent failure caps retries at MAX_ACT1_RETRIES (3 retries = 4 total attempts, no infinite polling)
    act1Attempts = 0;
    failAct1 = true;
    const handle2 = createFakeAudioContext(44100);
    const engine2 = createSpatialAudioEngine({
      createAudioContext: () => handle2.ctx,
      fetchFn,
    });
    await engine2.startScene3D({ fadeSec: 0.2, playEntryBell: false, currentP: 0.05 });
    for (let step = 0; step < 8; step++) {
      await vi.advanceTimersByTimeAsync(20000);
      engine2.updateScene3DMix({ currentP: 0.05, altitudeM: 220, elapsedSec: step * 20 });
      await flushAsync();
    }
    expect(act1Attempts).toBe(4);
    expect(engine2.getDiagnostics().activeLoops).not.toContain('act1');
    engine2.dispose();
  });

  it('cools down failed stream/wind ambience instead of refetching on every mix frame', async () => {
    let streamAttempts = 0;
    let windAttempts = 0;
    let failAmbience = true;
    const handle = createFakeAudioContext(44100);
    const fetchFn: AudioFetchFn = async (url) => {
      if (url.includes('stream_lite')) streamAttempts += 1;
      if (url.includes('wind_lite')) windAttempts += 1;
      if (failAmbience && (url.includes('stream_lite') || url.includes('wind_lite'))) {
        return {
          ok: false,
          async arrayBuffer() {
            return new ArrayBuffer(0);
          },
        };
      }
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      };
    };
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn,
    });
    const flushAsync = async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve();
    };
    const mix = (elapsedSec: number) =>
      engine.updateScene3DMix({
        currentP: 0.05,
        altitudeM: 220,
        morningMix: 0,
        nanyanEnter: 0,
        nanyanMix: 1,
        mistGateMix: 0,
        summitMix: 0,
        windScale: 1,
        elapsedSec,
      });

    // Landing loads stream once and fails; per-frame mix calls (the app calls
    // updateScene3DMix every animation frame) must not refetch stream/wind
    // at frame rate while the failure cooldown is armed.
    await engine.startScene3D({ fadeSec: 0.2, playEntryBell: false, currentP: 0.05 });
    expect(streamAttempts).toBe(1);
    for (let i = 0; i < 30; i++) {
      mix(i * 0.016);
      await flushAsync();
    }
    expect(streamAttempts).toBe(1);
    expect(windAttempts).toBe(1);

    // After the 4s cooldown a single retry is allowed; it fails and re-arms.
    await vi.advanceTimersByTimeAsync(4001);
    for (let i = 0; i < 30; i++) {
      mix(5 + i * 0.016);
      await flushAsync();
    }
    expect(streamAttempts).toBe(2);
    expect(windAttempts).toBe(2);

    // Once the assets recover, the post-cooldown retry loads and loops them.
    failAmbience = false;
    await vi.advanceTimersByTimeAsync(4001);
    mix(10);
    await flushAsync();
    expect(streamAttempts).toBe(3);
    expect(windAttempts).toBe(3);
    expect(engine.getDiagnostics().activeLoops).toContain('stream');
    expect(engine.getDiagnostics().activeLoops).toContain('wind');
    engine.dispose();
  });

  it('fetches clean asset URLs without ?v= query strings and deduplicates buffer loading', async () => {
    const fetchedUrls: string[] = [];
    const handle = createFakeAudioContext();
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch(fetchedUrls),
    });

    const [p1, p2] = await Promise.all([engine.loadBuffer('bell'), engine.loadBuffer('bell')]);
    expect(p1).toBeTruthy();
    expect(p1).toBe(p2);
    expect(fetchedUrls).toEqual(['/opening_candidates/audio_lite/bell_lite.mp3']);

    await engine.ensurePrologueLoaded();
    await engine.ensureActStems();

    for (const url of fetchedUrls) {
      expect(url).not.toMatch(/\?v=/);
      expect(
        url.startsWith('/soundtrack/') || url.startsWith('/opening_candidates/audio_lite/'),
      ).toBe(true);
    }

    expect(engine.getDiagnostics().loadedBuffers).toEqual([
      'act1',
      'act23',
      'act3',
      'act4',
      'bell',
      'prologue',
      'qing',
      'stream',
    ]);
    engine.dispose();
  });

  it('setSoundEnabled(false) cancels pending cues, stops active one-shots, aborts sealCharge, and suspends context', async () => {
    const fetchedUrls: string[] = [];
    const handle = createFakeAudioContext();
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch(fetchedUrls),
    });

    await engine.setSoundEnabled(true, 0.2);
    expect(engine.isSoundOn()).toBe(true);
    expect(handle.ctx.state).toBe('running');

    await engine.loadBuffers(['bell', 'qing', 'wood', 'seal', 'paper']);

    // Switch into scene3d so climax cues and timers activate
    engine.updateScene3DMix({ currentP: 0.85, altitudeM: 1580, elapsedSec: 1.0 });
    engine.playZixiaoRevealChord();
    engine.playSilkWindSwish({ pan: -0.2, intensity: 0.7 });
    engine.playWaterDropChime(1.2, -3.4);
    expect(engine.startSealCharge()).toBe(true);

    const beforeMute = engine.getDiagnostics();
    expect(beforeMute.activeOneShotCount).toBeGreaterThan(0);
    expect(beforeMute.activeWaterVoices).toBe(1);
    expect(beforeMute.sealChargeActive).toBe(true);

    await engine.setSoundEnabled(false, 0.25);

    const immediatelyAfterMute = engine.getDiagnostics();
    expect(immediatelyAfterMute.soundOn).toBe(false);
    expect(immediatelyAfterMute.activeOneShotCount).toBe(0);
    expect(immediatelyAfterMute.activeWaterVoices).toBe(0);
    expect(immediatelyAfterMute.sealChargeActive).toBe(false);

    // Advance past fade-out + 160ms suspend timer and verify context is suspended & pending cues did not fire
    const sourcesBeforeTimer = handle.bufferSources.length;
    await vi.advanceTimersByTimeAsync(1200);
    expect(handle.getSuspendCount()).toBe(1);
    expect(handle.ctx.state).toBe('suspended');
    expect(handle.bufferSources.length).toBe(sourcesBeforeTimer);

    engine.dispose();
  });

  it('switches cleanly across Prologue, Scene3D, and Epilogue modes and enforces #22 zero-bleed unmute via adapter', async () => {
    const fetchedUrls: string[] = [];
    const handle = createFakeAudioContext();
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch(fetchedUrls),
    });

    await engine.startPrologue({ withSound: true, playWelcomeQing: true });
    expect(engine.getDiagnostics().sceneMode).toBe('prologue');
    expect(engine.getDiagnostics().activeLoops).toContain('prologue');
    expect(engine.getDiagnostics().spatialLoopPanners).toContain('stream');

    engine.updatePrologueMix(3.2, 3.0, 3.45);
    expect(engine.getDiagnostics().currentAltitudeM).toBe(620);

    // Hand off to 3D main stage via opening adapter
    const state = {
      audioOn: false,
      preferredSound: true,
      interludeActive: false,
      currentP: 0.1,
      targetP: 0.1,
      inEpilogue: false,
    };
    const adapter = createOpeningAudioAdapter({
      wudangAudio: engine,
      state,
      camera: { position: { x: 0, z: 5 } },
      getInterlude: () => null,
    });

    await adapter.initAudio({ fadeSec: 0.5, playEntryBell: false });
    expect(state.audioOn).toBe(true);
    expect(engine.getDiagnostics().sceneMode).toBe('scene3d');
    expect(engine.getDiagnostics().activeLoops).toContain('act1');

    // Hydrate summit & wind stems while climbing, then simulate muting in Act 1 / climbing to Act 4 muted
    await engine.loadBuffers(['act23', 'act3', 'act4', 'wind']);
    engine.playLoop('act23', 0.01);
    engine.playLoop('act4', 0.01);
    engine.playLoop('wind', 0.01);

    // Mute via toggleAudio
    adapter.toggleAudio();
    expect(state.audioOn).toBe(false);
    await vi.advanceTimersByTimeAsync(700);
    expect(engine.isSoundOn()).toBe(false);

    // Visitor climbs to Summit (0.88) while muted, then unmutes via adapter
    state.currentP = 0.88;
    adapter.toggleAudio();
    expect(state.audioOn).toBe(true);

    // #22 zero-bleed invariant: stale act1/act23/stream loops were torn down synchronously before unmute
    const loopsAfterUnmute = engine.getDiagnostics().activeLoops;
    expect(loopsAfterUnmute).toContain('act4');
    expect(loopsAfterUnmute).not.toContain('act1');
    expect(loopsAfterUnmute).not.toContain('act23');
    expect(loopsAfterUnmute).not.toContain('act3');
    expect(loopsAfterUnmute).not.toContain('stream');

    // Transition to Epilogue and verify mode + summit preservation
    await engine.setSoundEnabled(true, 0.2);
    state.inEpilogue = true;
    engine.updateScene3DMix({ currentP: 0.9, altitudeM: 1612, elapsedSec: 12 });
    adapter.updateEpilogueAudio(0.8);
    expect(engine.getDiagnostics().sceneMode).toBe('epilogue');
    expect(engine.getDiagnostics().targetMusicKey).toBe('act4');

    // Unmute inside Epilogue also strips wind loop cleanly
    adapter.toggleAudio();
    expect(state.audioOn).toBe(false);
    adapter.toggleAudio();
    expect(state.audioOn).toBe(true);
    expect(engine.getDiagnostics().activeLoops).not.toContain('wind');

    adapter.dispose();
    engine.dispose();
  });

  it('quantizes bell/qing rates to PENTATONIC_RATES and runs all synthesized cues without throwing', async () => {
    const handle = createFakeAudioContext();
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch([]),
    });

    expect(PENTATONIC_RATES).toEqual({
      BELL_G2: 0.74915,
      BELL_A2: 0.8409,
      BELL_C3: 1.0,
      BELL_D3: 1.12246,
      QING_E4: 0.8409,
      QING_G4: 1.0,
      QING_A4: 1.12246,
      QING_C5: 1.33484,
    });

    await engine.setSoundEnabled(true, 0.1);
    await engine.loadBuffers(['bell', 'qing', 'wood', 'seal', 'paper']);

    // Feed an out-of-scale detuned rate to playTempleBell and confirm quantization to nearest BELL rate (D3 = 1.12246)
    const beforeCount = handle.bufferSources.length;
    engine.playTempleBell({ gain: 0.5, rate: 1.14, pan: 0.1 });
    const bellSrc = handle.bufferSources[beforeCount];
    expect(bellSrc).toBeDefined();
    const bellRate = bellSrc?.playbackRate.value ?? 0;
    expect(Math.abs(bellRate - PENTATONIC_RATES.BELL_D3)).toBeLessThan(0.01);

    // Feed an out-of-scale rate to playDaoistQing and confirm quantization to QING_C5 = 1.33484
    const qingIdx = handle.bufferSources.length;
    engine.playDaoistQing({ gain: 0.3, rate: 1.48, pan: -0.2 });
    const qingRate = handle.bufferSources[qingIdx]?.playbackRate.value ?? 0;
    expect(Math.abs(qingRate - PENTATONIC_RATES.QING_C5)).toBeLessThan(0.01);

    engine.setInspectDucking(true, { duckDb: -4.0, lpfHz: 6800 });
    expect(engine.getDiagnostics().inspectDuckActive).toBe(true);
    engine.setInspectDucking(false);
    expect(engine.getDiagnostics().inspectDuckActive).toBe(false);

    engine.updateScene3DMix({ currentP: 0.85, altitudeM: 1612, elapsedSec: 5.0 });
    expect(() => {
      engine.playWoodMortise({ exploded: true });
      engine.playSealStamp();
      engine.playPaperFlip();
      engine.playSilkWindSwish({ pan: 0.25, intensity: 0.8 });
      engine.playWaterDropChime(2.5, -4.0, { position: { x: 0, z: 0 } });
      engine.playGuqinPhrase();
      engine.playBambooXiaoNote({ hz: 587.33, dur: 1.2, pan: -0.1 });
      engine.playFeishuChirp({ pan: -0.3, intensity: 0.7, variant: 1 });
      engine.playFeishuGlideWhoosh({ pan: 0.1, intensity: 0.65 });
      engine.playXuanwuBreath({ intensity: 0.75, pan: 0 });
      engine.playSummitArrivalClimax();
      engine.startSealCharge();
      engine.updateSealCharge(0.6);
      engine.updateSealCharge(1.0);
      engine.releaseSealCharge({ completed: true });
    }).not.toThrow();

    expect(engine.getDiagnostics().sealChargeActive).toBe(false);
    expect(engine.getDiagnostics().activeWaterVoices).toBe(1);
    expect(engine.getDiagnostics().activeOneShotCount).toBeGreaterThan(0);

    await vi.advanceTimersByTimeAsync(2500);
    engine.dispose();
  });

  it('exposes window.__WUDANG_AUDIO__.getDiagnostics on the default singleton in browser environments', () => {
    const winTarget: { __WUDANG_AUDIO__?: { getDiagnostics: () => unknown } } = {};
    vi.stubGlobal('window', winTarget);

    const instance = createSpatialAudioEngine({ exposeGlobalDiagnostics: true });
    expect(winTarget.__WUDANG_AUDIO__).toBeDefined();
    expect(typeof winTarget.__WUDANG_AUDIO__?.getDiagnostics).toBe('function');
    expect(winTarget.__WUDANG_AUDIO__?.getDiagnostics()).toEqual(instance.getDiagnostics());
    expect(typeof wudangAudio.getDiagnostics).toBe('function');

    instance.dispose();
  });

  it('enforces water drop cooldown, max 5 voice polyphony, and altitude-adaptive reverb acoustics', async () => {
    const handle = createFakeAudioContext();
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch([]),
    });

    await engine.setSoundEnabled(true, 0.1);
    engine.setAltitudeAcoustics(1612, 0);
    expect(engine.getDiagnostics().currentAltitudeM).toBe(1612);
    expect(engine.getDiagnostics().currentReverbWet).toBeCloseTo(0.4, 2);

    // Rapid double tap within 75ms cooldown yields only 1 voice
    engine.playWaterDropChime(0, 0);
    engine.playWaterDropChime(1, 1);
    expect(engine.getDiagnostics().activeWaterVoices).toBe(1);

    // Subsequent drops past cooldown cap at MAX_WATER_VOICES = 5
    for (let i = 0; i < 7; i++) {
      await vi.advanceTimersByTimeAsync(85);
      engine.playWaterDropChime(i * 1.3, -i);
    }
    expect(engine.getDiagnostics().activeWaterVoices).toBe(5);

    // Completing a longest-partial oscillator releases its water voice slot
    const voiceEndOsc = handle.oscillators.find((osc) => osc.onended !== null);
    expect(voiceEndOsc).toBeDefined();
    voiceEndOsc?.onended?.();
    expect(engine.getDiagnostics().activeWaterVoices).toBe(4);

    engine.dispose();
  });

  it('evicts distant long-form BGM AudioBuffers across acts and reloads cleanly on backtrack', async () => {
    const fetchedUrls: string[] = [];
    const handle = createFakeAudioContext(44100);
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch(fetchedUrls),
    });

    const flushStoppedSources = () => {
      for (const src of handle.bufferSources) {
        if (src.stopped && src.onended) {
          const cb = src.onended;
          src.onended = null;
          cb();
        }
      }
    };

    // 1. Start Prologue -> transition into Act 1 -> prologue PCM buffer evicted after fade-out ends
    await engine.startPrologue({ withSound: true, playWelcomeQing: false });
    expect(engine.getDiagnostics().loadedBuffers).toContain('prologue');

    await engine.startScene3D({ fadeSec: 0.4, playEntryBell: false, currentP: 0.05 });
    flushStoppedSources();
    expect(engine.getDiagnostics().loadedBuffers).toContain('act1');
    expect(engine.getDiagnostics().loadedBuffers).not.toContain('prologue');

    // 2. Climb through Act 2 -> Act 3 -> Act 4 Summit: older BGM buffers evict, keeping only summit act4
    const flushAsync = async () => {
      for (let i = 0; i < 6; i++) await Promise.resolve();
    };
    engine.updateScene3DMix({ currentP: 0.44, altitudeM: 780, elapsedSec: 2 });
    await flushAsync();
    flushStoppedSources();
    engine.updateScene3DMix({ currentP: 0.68, altitudeM: 1050, elapsedSec: 4 });
    await flushAsync();
    flushStoppedSources();
    engine.updateScene3DMix({ currentP: 0.9, altitudeM: 1612, elapsedSec: 6 });
    await flushAsync();
    flushStoppedSources();
    engine.updateScene3DMix({ currentP: 0.9, altitudeM: 1612, elapsedSec: 6.5 });
    await flushAsync();
    flushStoppedSources();

    const summitBuffers = engine.getDiagnostics().loadedBuffers;
    expect(summitBuffers).toContain('act4');
    expect(summitBuffers).not.toContain('prologue');
    expect(summitBuffers).not.toContain('act1');
    expect(summitBuffers).not.toContain('act23');
    expect(summitBuffers).not.toContain('act3');
    // Lightweight SFX & ambience buffers stay resident for zero-latency foley
    expect(summitBuffers).toContain('bell');
    expect(summitBuffers).toContain('qing');

    // 3. Backtrack to Act 2 (0.44): evicted act23 cleanly re-hydrates & plays, while distant act4 evicts
    const fetchesBeforeBacktrack = fetchedUrls.length;
    engine.updateScene3DMix({ currentP: 0.44, altitudeM: 780, elapsedSec: 8 });
    await flushAsync();
    flushStoppedSources();
    engine.updateScene3DMix({ currentP: 0.44, altitudeM: 780, elapsedSec: 8.5 });
    await flushAsync();
    flushStoppedSources();

    expect(fetchedUrls.slice(fetchesBeforeBacktrack)).toContain(
      '/soundtrack/oss_act23_meditation02.mp3',
    );
    expect(engine.getDiagnostics().loadedBuffers).toContain('act23');
    expect(engine.getDiagnostics().activeLoops).toContain('act23');
    expect(engine.getDiagnostics().loadedBuffers).not.toContain('act4');

    engine.dispose();
  });

  it('does not eagerly fetch unused act23/act3 stems when entering Epilogue at Summit', async () => {
    const fetchedUrls: string[] = [];
    const handle = createFakeAudioContext(44100);
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch(fetchedUrls),
    });

    const state = {
      audioOn: false,
      preferredSound: true,
      interludeActive: false,
      currentP: 0.9,
      targetP: 0.9,
      inEpilogue: false,
    };
    const adapter = createOpeningAudioAdapter({
      wudangAudio: engine,
      state,
      camera: { position: { x: 0, z: -206 } },
      getInterlude: () => null,
    });

    await adapter.initAudio({ fadeSec: 0.4, playEntryBell: false });
    state.inEpilogue = true;
    adapter.updateEpilogueAudio(0.85);
    await Promise.resolve();
    await Promise.resolve();

    expect(fetchedUrls).toContain('/soundtrack/oss_act4_waterlily.mp3');
    expect(fetchedUrls).not.toContain('/soundtrack/oss_act23_meditation02.mp3');
    expect(fetchedUrls).not.toContain('/soundtrack/oss_act3_eastern_thought.mp3');
    expect(engine.getDiagnostics().loadedBuffers).toContain('act4');
    expect(engine.getDiagnostics().loadedBuffers).not.toContain('act23');

    adapter.dispose();
    engine.dispose();
  });

  it('drops stale in-flight BGM decode if track was evicted before decode resolved', async () => {
    let resolveAct23!: () => void;
    const handle = createFakeAudioContext(44100);
    const fetchFn: AudioFetchFn = async (url) => {
      if (url.includes('oss_act23_meditation02')) {
        await new Promise<void>((resolve) => {
          resolveAct23 = resolve;
        });
      }
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      };
    };
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn,
    });

    await engine.startScene3D({ fadeSec: 0.2, playEntryBell: false, currentP: 0.3 });
    // Kick off slow act23 load, then immediately jump to summit (0.92) before act23 resolves
    const pendingMid = engine.ensureMidTracks({ inEpilogue: false });
    await engine.loadBuffer('act4');
    engine.updateScene3DMix({ currentP: 0.92, altitudeM: 1612, elapsedSec: 5 });
    for (const src of handle.bufferSources) {
      if (src.stopped && src.onended) {
        const cb = src.onended;
        src.onended = null;
        cb();
      }
    }

    // Now resolve the stale act23 fetch — it must not resurrect act23 in buffers at summit
    resolveAct23();
    await pendingMid;
    expect(engine.getDiagnostics().loadedBuffers).toContain('act4');
    expect(engine.getDiagnostics().loadedBuffers).not.toContain('act23');

    engine.dispose();
  });

  it('suppresses summit crane calls in Act 3 / Three Heaven Gates / Act 4 twilight and varies mountain bird calls across cycles', async () => {
    const handle = createFakeAudioContext(48000);
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch([]),
    });

    await engine.startScene3D({ fadeSec: 0.1, playEntryBell: false, currentP: 0.66 });

    const flushEcologyOneShots = () => {
      for (const osc of handle.oscillators) {
        if (osc.onended) {
          const cb = osc.onended;
          osc.onended = null;
          cb();
        }
      }
      for (const src of handle.bufferSources) {
        if (src.onended && src.buffer?.numberOfChannels === 1) {
          const cb = src.onended;
          src.onended = null;
          cb();
        }
      }
    };

    // Step across multiple ecology cycles in Act 3 Nanyan (1050m), Three Heaven Gates (1420m), and Act 4 twilight (1612m, p=0.86)
    const testBands: ReadonlyArray<{ readonly currentP: number; readonly altitudeM: number }> = [
      { currentP: 0.66, altitudeM: 1050 },
      { currentP: 0.77, altitudeM: 1420 },
      { currentP: 0.86, altitudeM: 1612 },
    ];
    let elapsed = 0.0;
    for (const band of testBands) {
      for (let i = 0; i < 65; i++) {
        elapsed += 1.5;
        handle.advanceTime(1.5);
        flushEcologyOneShots();
        engine.updateScene3DMix({
          currentP: band.currentP,
          altitudeM: band.altitudeM,
          elapsedSec: elapsed,
        });
      }
    }

    // Crane call uses sawtooth oscillators; zero should fire from ecology in Act 3 / Heaven Gates / Act 4 twilight!
    const sawtoothOscs = handle.oscillators.filter((o) => o.type === 'sawtooth');
    expect(sawtoothOscs).toHaveLength(0);

    // Verify Act 1 mountain bird calls vary naturally in pitch/motif across consecutive ecology cycles
    const birdStartFreqs: number[] = [];
    for (let cycle = 0; cycle < 4; cycle++) {
      const beforeCount = handle.oscillators.length;
      for (let step = 0; step < 25; step++) {
        elapsed += 1.5;
        handle.advanceTime(1.5);
        flushEcologyOneShots();
        engine.updateScene3DMix({
          currentP: 0.18,
          altitudeM: 600,
          elapsedSec: elapsed,
        });
        if (handle.oscillators.length > beforeCount) {
          const firstBirdOsc = handle.oscillators[beforeCount];
          const firstFreq = firstBirdOsc?.frequency.calls[0]?.value ?? 0;
          if (firstFreq > 1500) birdStartFreqs.push(firstFreq);
          break;
        }
      }
    }
    expect(birdStartFreqs.length).toBeGreaterThanOrEqual(3);
    const uniqueFreqs = new Set(birdStartFreqs.map((f) => Math.round(f)));
    expect(uniqueFreqs.size).toBeGreaterThanOrEqual(2);

    engine.dispose();
  });

  it('does not thrash duplicate fetches when targetP crosses preload threshold ahead of currentP', async () => {
    const fetchedUrls: string[] = [];
    let resolveAct23!: () => void;
    const handle = createFakeAudioContext(44100);
    const fetchFn: AudioFetchFn = async (url) => {
      fetchedUrls.push(url);
      if (url.includes('oss_act23_meditation02')) {
        await new Promise<void>((resolve) => {
          resolveAct23 = resolve;
        });
      }
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      };
    };
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn,
    });
    const state = {
      audioOn: false,
      preferredSound: true,
      interludeActive: false,
      currentP: 0.14,
      targetP: 0.22,
      inEpilogue: false,
    };
    const adapter = createOpeningAudioAdapter({
      wudangAudio: engine,
      state,
      camera: { position: { x: 0, z: -20 } },
      getInterlude: () => null,
    });

    await adapter.initAudio({ fadeSec: 0.2, playEntryBell: false });

    // Simulate 10 consecutive RAF ticks where targetP >= 0.16 while currentP is still catching up (< 0.16)
    for (let i = 0; i < 10; i++) {
      adapter.syncAudioStemsForProgress(Math.max(state.currentP, state.targetP), false);
      engine.updateScene3DMix({
        currentP: state.currentP + i * 0.001,
        preloadP: state.targetP,
        altitudeM: 320,
        elapsedSec: i * 0.016,
      });
    }

    const act23Fetches = fetchedUrls.filter((u) => u.includes('oss_act23_meditation02'));
    expect(act23Fetches).toHaveLength(1);

    resolveAct23();
    await engine.loadBuffer('act23');
    expect(engine.getDiagnostics().loadedBuffers).toContain('act23');

    adapter.dispose();
    engine.dispose();
  });

  it('keeps lookahead preload alive when a sibling stem load replays the last mix', async () => {
    const fetchedUrls: string[] = [];
    let resolveAct23!: () => void;
    let resolveAct3!: () => void;
    const handle = createFakeAudioContext(44100);
    const fetchFn: AudioFetchFn = async (url) => {
      fetchedUrls.push(url);
      if (url.includes('oss_act23_meditation02')) {
        await new Promise<void>((resolve) => {
          resolveAct23 = resolve;
        });
      }
      if (url.includes('oss_act3_eastern_thought')) {
        await new Promise<void>((resolve) => {
          resolveAct3 = resolve;
        });
      }
      return {
        ok: true,
        async arrayBuffer() {
          return new ArrayBuffer(16);
        },
      };
    };
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn,
    });
    const state = {
      audioOn: false,
      preferredSound: true,
      interludeActive: false,
      currentP: 0.3,
      targetP: 0.6,
      inEpilogue: false,
    };
    const adapter = createOpeningAudioAdapter({
      wudangAudio: engine,
      state,
      camera: { position: { x: 0, z: -60 } },
      getInterlude: () => null,
    });

    // Fast scroll: syncAudioStemsForProgress(targetP) starts act23 + act3 lookahead
    // fetches while currentP is still at 0.30 (retained set alone excludes act3).
    await adapter.initAudio({ fadeSec: 0.2, playEntryBell: false });
    engine.updateScene3DMix({
      currentP: state.currentP,
      preloadP: state.targetP,
      altitudeM: 700,
      elapsedSec: 1,
    });
    expect(fetchedUrls.filter((u) => u.includes('oss_act3_eastern_thought'))).toHaveLength(1);

    // act23 finishing first replays the cached mix internally; that replay must
    // not drop preloadP and evict/abort the still in-flight act3 preload.
    resolveAct23();
    for (let i = 0; i < 8; i++) await Promise.resolve();

    resolveAct3();
    await engine.loadBuffer('act3');
    expect(fetchedUrls.filter((u) => u.includes('oss_act3_eastern_thought'))).toHaveLength(1);
    expect(engine.getDiagnostics().loadedBuffers).toContain('act3');

    adapter.dispose();
    engine.dispose();
  });

  it('produces normalized stereo RMS energy in the procedural mountain-hall IR via recurrence', async () => {
    const handle = createFakeAudioContext(48000);
    const engine = createSpatialAudioEngine({
      createAudioContext: () => handle.ctx,
      fetchFn: createFakeFetch([]),
    });

    engine.init();
    const irBuf = handle.convolvers[0]?.buffer;
    expect(irBuf).toBeDefined();
    const chL = irBuf!.getChannelData(0);
    const chR = irBuf!.getChannelData(1);
    expect(chL.length).toBe(Math.floor(48000 * 3.2));

    let energy = 0;
    for (let i = 0; i < chL.length; i++) {
      const l = chL[i] ?? 0;
      const r = chR[i] ?? 0;
      expect(Number.isFinite(l) && Number.isFinite(r)).toBe(true);
      energy += l * l + r * r;
    }
    expect(Math.sqrt(energy / 2)).toBeCloseTo(0.85, 5);
    engine.dispose();
  });
});
