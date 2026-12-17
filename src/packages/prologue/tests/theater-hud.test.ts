// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MANIFEST_URL,
  bindFullscreen,
  createPrologueDirector,
  type PrologueAudioPort,
} from '../index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(HERE, '../../../../public/real_v7/prologue_mix/manifest.json');

function loadRealManifestJson(): unknown {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as unknown;
}

function createGateLayerFixture(): HTMLElement {
  const layer = document.createElement('div');
  layer.id = 'gateLayer';
  layer.className = 'gate-layer';
  layer.hidden = true;
  layer.innerHTML = `
    <div class="gate-peaks"></div>
    <div class="gate-print"></div>
    <div class="gate-arch-wrap"></div>
    <div class="gate-geese"></div>
    <div class="portal-flash-veil"></div>
  `;
  document.body.append(layer);
  return layer;
}

function createSpyAudioPort(): PrologueAudioPort {
  return {
    buffers: { bell: {}, qing: {} },
    loops: {},
    unlockFromGesture: vi.fn(),
    loadBuffer: vi.fn(() => Promise.resolve(null)),
    startPrologue: vi.fn(() => Promise.resolve()),
    ensurePrologueWind: vi.fn(() => Promise.resolve()),
    updatePrologueMix: vi.fn(),
    endPrologue: vi.fn(),
    setSoundEnabled: vi.fn(() => Promise.resolve(false)),
    stopLoop: vi.fn(),
    playTempleBell: vi.fn(),
    playSilkWindSwish: vi.fn(),
    playDaoistQing: vi.fn(),
    playZixiaoRevealChord: vi.fn(),
    playSummitCloudBreakClimax: vi.fn(),
    playCelestialSubBreath: vi.fn(),
    playWaterDropChime: vi.fn(),
  };
}

function installInstantImageStub(): void {
  class StubImage {
    constructor() {
      const img = document.createElement('img');
      Object.defineProperty(img, 'naturalWidth', { get: () => 1280 });
      Object.defineProperty(img, 'naturalHeight', { get: () => 544 });
      Object.defineProperty(img, 'decode', { value: () => Promise.resolve() });
      let currentSrc = '';
      Object.defineProperty(img, 'src', {
        get: () => currentSrc,
        set: (value: string) => {
          currentSrc = value;
          queueMicrotask(() => {
            img.onload?.(new Event('load'));
          });
        },
      });
      return img;
    }
  }
  globalThis.Image = StubImage as unknown as typeof Image;
}

describe('@wudang/prologue theater HUD & CSP invariants', () => {
  const originalFetch = globalThis.fetch;
  const originalImage = globalThis.Image;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.Image = originalImage;
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders #wudangInterlude with CSSOM-only style updates, Poxiao video film HUD, early ripple landing chrome dissolve, quiet mode, keyboard controls, and dispose', async () => {
    vi.useFakeTimers();
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort = createSpyAudioPort();
    const onReveal3D = vi.fn();
    const onComplete = vi.fn();
    const director = createPrologueDirector({
      gateLayer,
      audioPort,
      manifestUrl: MANIFEST_URL,
      onReveal3D,
      onComplete,
    });

    await director.preloadPass1();
    await director.play({ withSound: true });

    const root = document.getElementById('wudangInterlude');
    expect(root).not.toBeNull();
    expect(root?.classList.contains('wdi-root')).toBe(true);
    expect(root?.getAttribute('aria-label')).toBe('序幕 · 一叶入山');

    // Minimalist borderless HUD omits redundant brand title, sound button, touch hint, and frame badge
    expect(root?.querySelector('.wdi-location')).toBeNull();
    expect(root?.querySelector('.wdi-btn-sound')).toBeNull();
    expect(root?.querySelector('.wdi-hint')).toBeNull();
    expect(root?.querySelector('.wdi-credit')).toBeNull();
    expect(root?.querySelector('.wdi-story i')).toBeNull();

    // Strict CSP compliance: zero inline style="..." attributes in theater-hud.ts source
    const hudSource = fs.readFileSync(path.resolve(HERE, '../lib/theater-hud.ts'), 'utf8');
    expect(hudSource).not.toMatch(/\sstyle\s*=/i);

    // Only CSSOM-animated elements (.wdi-story-block and .wdi-bar-item i) ever carry inline style properties
    const styledEls = Array.from(root?.querySelectorAll('[style]') ?? []);
    expect(
      styledEls.every(
        (el) =>
          el.classList.contains('wdi-story-block') ||
          (el.tagName === 'I' && el.parentElement?.classList.contains('wdi-bar-item')),
      ),
    ).toBe(true);

    const bars = root?.querySelectorAll('.wdi-bar-item');
    expect(bars?.length).toBe(4);
    expect(Array.from(bars ?? []).map((b) => b.textContent)).toEqual([
      '壹 · 听风',
      '贰 · 松间',
      '叁 · 回风',
      '肆 · 入山',
    ]);

    // Auto-quiet triggers after 2200ms of inactivity while playing well before crossing
    expect(root?.classList.contains('is-quiet')).toBe(false);
    vi.advanceTimersByTime(2250);
    expect(root?.classList.contains('is-quiet')).toBe(true);

    // Space wakes chrome and toggles pause/resume
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(root?.classList.contains('is-quiet')).toBe(false);
    expect(director.getState().paused).toBe(true);
    expect(root?.classList.contains('is-paused')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(director.getState().paused).toBe(false);

    // Director programmatic sound control still stays synchronized without redundant HUD button
    expect(director.getState().soundOn).toBe(true);
    director.setSound(false);
    expect(director.getState().soundOn).toBe(false);
    director.setSound(true);
    expect(director.getState().soundOn).toBe(true);

    // Video-backed Poxiao film unlocks Web Audio & preloads act1 without double-playing prologue.mp3
    expect(audioPort.unlockFromGesture).toHaveBeenCalled();
    expect(audioPort.startPrologue).not.toHaveBeenCalled();
    expect(audioPort.loadBuffer).toHaveBeenCalledWith('act1');

    // Step through timeline via seek() to trigger handoff mountain wind, water drop, and Daoist qing
    for (let p = 0.08; p <= 2.9; p += 0.08) {
      director.seek(p);
    }
    expect(audioPort.ensurePrologueWind).toHaveBeenCalled();
    expect(audioPort.playWaterDropChime).toHaveBeenCalledTimes(1);
    expect(audioPort.playDaoistQing).toHaveBeenCalled();

    // Verify Chapter 4 water ripple pre-overlap vs early is-landing trigger during Xuanyue ripple overlap
    const kicker = root?.querySelector<HTMLElement>('.wdi-story span');
    const verse = root?.querySelector<HTMLElement>('.wdi-subtitle');

    director.seek(2.45); // frame ~500 -> film_rift inside chapter 'gate'
    expect(kicker?.textContent).toBe('一叶点水 · 镜开玄岳');
    expect(verse?.textContent).toBe('一叶点天镜，涟漪散处见玄岳。');
    expect(root?.classList.contains('is-landing')).toBe(false);

    // Early ripple overlap (frame ~566, blend ~= 0.26 >= 0.15) immediately dissolves top/skip chrome
    director.seek((566 / 612) * 3);
    expect(root?.classList.contains('is-landing')).toBe(true);

    director.seek(2.94); // frame ~600 -> pure live_xuanyue_3d overrides place & keeps landing chrome dissolved
    expect(kicker?.textContent).toBe('晓雾开镜 · 玄岳第一山门');
    expect(verse?.textContent).toBe('一叶点天镜，涟漪散处见玄岳。');
    expect(root?.classList.contains('is-landing')).toBe(true);

    // Seeking past DISSOLVE_START starts live-3D Xuanyue landing crossing without premature onReveal3D
    director.seek(3.05);
    expect(director.getState().crossing).toBe(true);
    expect(root?.classList.contains('is-crossing')).toBe(true);
    expect(onReveal3D).not.toHaveBeenCalled();

    // Escape key skips the prologue cleanly, fires onReveal3D + onComplete once, and removes HUD root
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onReveal3D).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(document.getElementById('wudangInterlude')).toBeNull();
    expect(gateLayer.hidden).toBe(true);

    director.dispose();
  });

  it('stops active 3D scene loops when replaying Poxiao film prologue so video audio never overlaps scene BGM', async () => {
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort: PrologueAudioPort = {
      ...createSpyAudioPort(),
      loops: { act23: {}, stream: {}, wind: {} },
    };

    const director = createPrologueDirector({
      renderer: null,
      audioPort,
      gateLayer,
      prefersReduced: false,
      manifestUrl: MANIFEST_URL,
    });

    await director.preloadPass1();
    await director.play({ withSound: true, replay: true });

    expect(audioPort.startPrologue).not.toHaveBeenCalled();
    expect(audioPort.stopLoop).toHaveBeenCalledWith('act23', 0.35);
    expect(audioPort.stopLoop).toHaveBeenCalledWith('stream', 0.35);
    expect(audioPort.stopLoop).toHaveBeenCalledWith('wind', 0.35);

    director.dispose();
  });

  it('retains serene ginkgo-cinema-3d Web Audio cue choreography in compatibility mode', async () => {
    installInstantImageStub();
    const baseManifest = loadRealManifestJson() as Record<string, unknown>;
    const ginkgoCompatManifest = {
      ...baseManifest,
      mode: 'ginkgo-cinema-3d',
      timelineFrames: 360,
      handoffSeconds: 2.1,
      video: undefined,
      chapters: [
        { id: 'wind', startFrame: 0, title: '听风', place: '武当晓风', verse: '铜铃振晓风。' },
        { id: 'pine', startFrame: 90, title: '松间', place: '孤崖古松', verse: '云手接叶蓄清风。' },
        { id: 'circle', startFrame: 180, title: '画圆', place: '朝阳太极', verse: '腰转太极圆。' },
        {
          id: 'gate',
          startFrame: 270,
          title: '入山',
          place: '镜开玄岳',
          verse: '涟漪散处见玄岳。',
        },
      ],
      shots: [
        {
          ...(baseManifest.shots as Array<Record<string, unknown>>)[0],
          id: 'live_ginkgo_3d',
          video: undefined,
          live3d: 'ginkgo',
          src: '/real_v7/prologue_mix/ginkgo-dawn-bg.webp',
          portrait: '/real_v7/prologue_mix/ginkgo-dawn-bg.webp',
          startFrame: 0,
          endFrame: 344,
        },
        {
          ...(baseManifest.shots as Array<Record<string, unknown>>)[1],
          startFrame: 314,
          endFrame: 359,
        },
      ],
    };
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ginkgoCompatManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort = createSpyAudioPort();
    const director = createPrologueDirector({
      gateLayer,
      audioPort,
      manifestUrl: MANIFEST_URL,
    });

    await director.play({ withSound: true });
    expect(audioPort.startPrologue).toHaveBeenCalledWith({
      withSound: true,
      playWelcomeQing: false,
    });
    for (let p = 0.08; p <= 2.9; p += 0.08) {
      director.seek(p);
    }
    expect(audioPort.playTempleBell).toHaveBeenCalledTimes(1);
    expect(audioPort.playSilkWindSwish).toHaveBeenCalled();
    expect(audioPort.playZixiaoRevealChord).not.toHaveBeenCalled();
    expect(audioPort.playSummitCloudBreakClimax).not.toHaveBeenCalled();
    director.dispose();
  });

  it('binds fullscreen button cleanly when fullscreenEnabled is true', () => {
    const btn = document.createElement('button');
    btn.id = 'entryScreen';
    btn.hidden = true;
    document.body.append(btn);

    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: true,
    });

    const unbind = bindFullscreen();
    expect(btn.hidden).toBe(false);

    document.dispatchEvent(new Event('fullscreenchange'));
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    unbind();
  });

  it('holds the live VideoTexture frame during chapter seeks/scrubs and gates first reveal on decoded video instead of flashing the bronze bell poster', async () => {
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const createdVideos: HTMLVideoElement[] = [];
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((
      tagName: string,
      options?: ElementCreationOptions,
    ) => {
      const el = origCreateElement(tagName, options);
      if (tagName.toLowerCase() === 'video') {
        createdVideos.push(el as HTMLVideoElement);
      }
      return el;
    }) as typeof document.createElement);

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    let lastShaderMat: THREE.ShaderMaterial | null = null;
    const mockCanvas = origCreateElement('canvas');
    const mockRenderer = {
      domElement: mockCanvas,
      toneMappingExposure: 0.96,
      debug: { onShaderError: null },
      getContext: () => ({
        isContextLost: () => false,
        getExtension: () => null,
        getParameter: () => 'WebGL2 Hardware',
        RENDERER: 0x1f01,
      }),
      getPixelRatio: () => 2,
      setPixelRatio: vi.fn(),
      setRenderTarget: vi.fn(),
      getClearColor: vi.fn((out: THREE.Color) => out.setHex(0xe5decb)),
      getClearAlpha: vi.fn(() => 1),
      setClearColor: vi.fn(),
      clear: vi.fn(),
      render: vi.fn((sc: THREE.Scene) => {
        const mesh = sc.children[0] as THREE.Mesh | undefined;
        if (mesh?.material instanceof THREE.ShaderMaterial) {
          lastShaderMat = mesh.material;
        }
      }),
    } as unknown as THREE.WebGLRenderer;

    const gateLayer = createGateLayerFixture();
    const audioPort = createSpyAudioPort();
    const director = createPrologueDirector({
      renderer: mockRenderer,
      gateLayer,
      audioPort,
      manifestUrl: MANIFEST_URL,
    });

    await director.preloadPass1();
    const vid = createdVideos[0];
    expect(vid).toBeDefined();
    if (!vid) return;

    let mockReadyState = 1;
    let mockSeeking = false;
    let mockVideoWidth = 0;
    let mockVideoHeight = 0;
    let mockCurrentTime = 0;
    Object.defineProperty(vid, 'readyState', {
      configurable: true,
      get: () => mockReadyState,
    });
    Object.defineProperty(vid, 'seeking', {
      configurable: true,
      get: () => mockSeeking,
    });
    Object.defineProperty(vid, 'videoWidth', {
      configurable: true,
      get: () => mockVideoWidth,
    });
    Object.defineProperty(vid, 'videoHeight', {
      configurable: true,
      get: () => mockVideoHeight,
    });
    Object.defineProperty(vid, 'currentTime', {
      configurable: true,
      get: () => mockCurrentTime,
      set: (v: number) => {
        mockCurrentTime = v;
        // Simulate real browser media seek: readyState dips to HAVE_METADATA (1) & seeking=true
        mockReadyState = 1;
        mockSeeking = true;
      },
    });

    director.warmVideo?.();
    expect(vid.preload).toBe('auto');

    await director.play({ withSound: true, replay: false });
    // Before frame 0 decodes (readyState=1), Hero bell cover stays intact instead of flashing poster -> video
    expect(gateLayer.classList.contains('has-film')).toBe(false);

    // Frame 0 finishes decoding
    mockReadyState = 4;
    mockSeeking = false;
    mockVideoWidth = 1280;
    mockVideoHeight = 544;
    mockCurrentTime = 0.04;
    vid.dispatchEvent(new Event('canplay'));

    director.seek(0.05);
    // Simulate decode complete right after seek to initialize VideoTexture
    mockReadyState = 4;
    mockSeeking = false;
    director.seek(0.05);
    expect(gateLayer.classList.contains('has-film')).toBe(true);
    const liveTex = (lastShaderMat as THREE.ShaderMaterial | null)?.uniforms.uPhotoA
      ?.value as THREE.Texture & { isVideoTexture?: boolean };
    expect(liveTex?.isVideoTexture).toBe(true);

    // Clicking Chapter 3 triggers browser seek (readyState drops to 1, seeking=true):
    // uPhotoA MUST retain the existing live VideoTexture rather than flashing poxiao-poster.webp (bronze bell)!
    const bars = document.querySelectorAll<HTMLButtonElement>('#wudangInterlude .wdi-bar-item');
    bars[2]?.click();
    expect(mockReadyState).toBe(1);
    expect(mockSeeking).toBe(true);
    const duringSeekTex = (lastShaderMat as THREE.ShaderMaterial | null)?.uniforms.uPhotoA?.value;
    expect(duringSeekTex).toBe(liveTex);

    // Rapid follow-up chapter click while still seeking coalesces until seeked fires
    const timeBeforeCoalesce = mockCurrentTime;
    bars[3]?.click();
    expect(mockCurrentTime).toBe(timeBeforeCoalesce);
    expect((lastShaderMat as THREE.ShaderMaterial | null)?.uniforms.uPhotoA?.value).toBe(liveTex);

    mockReadyState = 4;
    mockSeeking = false;
    vid.dispatchEvent(new Event('seeked'));
    expect(mockCurrentTime).toBeGreaterThan(timeBeforeCoalesce);

    // Rapid scrub to the film end while a chapter seek is still in flight: the
    // end-seek coalesces as pending and syncVideoSeekToPos immediately pauses.
    // Pausing must not drop the pending seek, or the film freezes on the
    // chapter frame instead of the final frame for the dissolve.
    bars[2]?.click();
    expect(mockSeeking).toBe(true);
    const chapterTime = mockCurrentTime;
    director.seek(2.95);
    expect(mockCurrentTime).toBe(chapterTime);
    mockReadyState = 4;
    mockSeeking = false;
    vid.dispatchEvent(new Event('seeked'));
    expect(mockCurrentTime).toBeCloseTo(23.94, 2);

    director.dispose();
  });

  it('keeps Hero DOM bell cover hidden and clears stale WebGL framebuffer to midnight ink on WebGL replay', async () => {
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const setClearColor = vi.fn();
    const clear = vi.fn();
    const mockRenderer = {
      domElement: document.createElement('canvas'),
      toneMappingExposure: 0.96,
      debug: { onShaderError: null },
      getContext: () => ({
        isContextLost: () => false,
        getExtension: () => null,
        getParameter: () => 'WebGL2 Hardware',
        RENDERER: 0x1f01,
      }),
      getPixelRatio: () => 2,
      setPixelRatio: vi.fn(),
      setRenderTarget: vi.fn(),
      getClearColor: vi.fn((out: THREE.Color) => out.setHex(0xe5decb)),
      getClearAlpha: vi.fn(() => 1),
      setClearColor,
      clear,
      render: vi.fn(),
    } as unknown as THREE.WebGLRenderer;

    const gateLayer = createGateLayerFixture();
    gateLayer.hidden = true;
    const director = createPrologueDirector({
      renderer: mockRenderer,
      gateLayer,
      audioPort: createSpyAudioPort(),
      manifestUrl: MANIFEST_URL,
    });

    await director.preloadPass1();
    await director.play({ withSound: true, replay: true });

    expect(setClearColor).toHaveBeenCalledWith(0x06111e, 1);
    expect(clear).toHaveBeenCalledWith(true, true, false);
    expect(gateLayer.hidden).toBe(true);

    director.dispose();
  });

  it('never plays or unmutes the invisible film under reduced motion on seek or pause-resume', async () => {
    installInstantImageStub();
    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );

    const createdVideos: HTMLVideoElement[] = [];
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((
      tagName: string,
      options?: ElementCreationOptions,
    ) => {
      const el = origCreateElement(tagName, options);
      if (tagName.toLowerCase() === 'video') {
        createdVideos.push(el as HTMLVideoElement);
      }
      return el;
    }) as typeof document.createElement);

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort = createSpyAudioPort();
    const director = createPrologueDirector({
      gateLayer,
      audioPort,
      prefersReduced: true,
      manifestUrl: MANIFEST_URL,
    });

    try {
      await director.preloadPass1();
      await director.play({ withSound: true });

      const vid = createdVideos[0];
      expect(vid).toBeDefined();
      if (!vid) return;

      // Reduced motion drives the Web Audio score instead of the film soundtrack.
      expect(audioPort.startPrologue).toHaveBeenCalledWith({
        withSound: true,
        playWelcomeQing: false,
      });
      expect(playSpy).not.toHaveBeenCalled();
      expect(vid.muted).toBe(true);

      Object.defineProperty(vid, 'readyState', { configurable: true, get: () => 4 });
      Object.defineProperty(vid, 'videoWidth', { configurable: true, get: () => 1280 });
      Object.defineProperty(vid, 'videoHeight', { configurable: true, get: () => 544 });
      vid.dispatchEvent(new Event('canplay'));

      // Chapter seek updates the still frame position without starting playback.
      director.seek(1.0);
      expect(vid.currentTime).toBeCloseTo(8.16, 2);
      expect(playSpy).not.toHaveBeenCalled();
      expect(vid.muted).toBe(true);

      // Pause then resume must not revive the hidden film either.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      expect(director.getState().paused).toBe(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      expect(director.getState().paused).toBe(false);
      expect(playSpy).not.toHaveBeenCalled();
      expect(vid.muted).toBe(true);

      // Toggling sound back on keeps the film muted; only Web Audio carries sound.
      director.setSound(false);
      director.setSound(true);
      expect(vid.muted).toBe(true);
      expect(playSpy).not.toHaveBeenCalled();
    } finally {
      director.dispose();
      window.matchMedia = originalMatchMedia;
    }
  });
});
