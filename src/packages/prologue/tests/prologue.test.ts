import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DISSOLVE_START,
  HEAD_FRAMES,
  MANIFEST_URL,
  MAX_POS,
  PROLOGUE_AUDIO_CUES,
  PROLOGUE_VIDEO_BASE_VOLUME,
  cinemaBarHeight,
  computeVideoFrameBand,
  createCinema3DCutRenderer,
  createGinkgoPrologue3DRenderer,
  createGinkgoTaijiMasterRig,
  createPrologueDirector,
  cutAt,
  lens,
  readEdit,
  sampleCinema3DCutCurve,
  type LiveCutPort,
  type PrologueAudioPort,
  type PrologueEdit,
} from '../index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(HERE, '../../../../public/real_v7/prologue_mix/manifest.json');

function loadRealManifestJson(): unknown {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as unknown;
}

function createMockAudioPort(): {
  port: PrologueAudioPort;
  calls: string[];
} {
  const calls: string[] = [];
  const port: PrologueAudioPort = {
    buffers: { bell: {}, qing: {} },
    loops: {},
    unlockFromGesture: vi.fn(() => {
      calls.push('unlockFromGesture');
    }),
    loadBuffer: vi.fn((key: string) => {
      calls.push(`loadBuffer:${key}`);
      return Promise.resolve(null);
    }),
    startPrologue: vi.fn((opts) => {
      calls.push(`startPrologue:${String(opts.withSound)}`);
      return Promise.resolve();
    }),
    ensurePrologueWind: vi.fn(() => {
      calls.push('ensurePrologueWind');
      return Promise.resolve();
    }),
    updatePrologueMix: vi.fn((pos) => {
      calls.push(`updatePrologueMix:${pos.toFixed(2)}`);
    }),
    endPrologue: vi.fn((opts) => {
      calls.push(`endPrologue:${String(opts.keepStream)}`);
    }),
    setSoundEnabled: vi.fn((on) => {
      calls.push(`setSoundEnabled:${String(on)}`);
      return Promise.resolve(on);
    }),
    stopLoop: vi.fn((key) => {
      calls.push(`stopLoop:${key}`);
    }),
    playTempleBell: vi.fn(() => {
      calls.push('playTempleBell');
    }),
    playSilkWindSwish: vi.fn(() => {
      calls.push('playSilkWindSwish');
    }),
    playDaoistQing: vi.fn(() => {
      calls.push('playDaoistQing');
    }),
    playZixiaoRevealChord: vi.fn(() => {
      calls.push('playZixiaoRevealChord');
    }),
    playSummitCloudBreakClimax: vi.fn(() => {
      calls.push('playSummitCloudBreakClimax');
    }),
    playCelestialSubBreath: vi.fn(() => {
      calls.push('playCelestialSubBreath');
    }),
    playWaterDropChime: vi.fn(() => {
      calls.push('playWaterDropChime');
    }),
  };
  return { port, calls };
}

describe('@wudang/prologue public contract', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('manifest constants & readEdit', () => {
    it('exposes canonical prologue timing constants without ?v= cache busting', () => {
      expect(MANIFEST_URL).toBe('/real_v7/prologue_mix/manifest.json');
      expect(MANIFEST_URL).not.toContain('?v=');
      expect(DISSOLVE_START).toBe(3);
      expect(MAX_POS).toBe(3.45);
      expect(HEAD_FRAMES).toBe(48);
      expect(PROLOGUE_AUDIO_CUES).toEqual({
        bell_open: 0.09,
        wipe_master: 0.72,
        qi_arc: 1.08,
        zixiao_3d: 1.48,
        summit_climax: 2.2,
        mirror_drop: 2.66,
        gate_qing: 2.78,
      });
    });

    it('parses the active Poxiao rift-film-3d (24.0s Moonlit Windbell -> Taiji Dawn -> Ginkgo Ripple -> Xuanyue) manifest cleanly', () => {
      const raw = loadRealManifestJson();
      const edit = readEdit(raw);
      expect(edit).not.toBeNull();
      if (!edit) return;

      expect(edit.mode).toBe('rift-film-3d');
      expect(edit.fps).toBe(25);
      expect(edit.timelineFrames).toBe(612);
      expect(edit.duration).toBeCloseTo(24.48, 5);
      expect(edit.handoffSeconds).toBe(1.35);
      expect(edit.video).toEqual({
        src: '/real_v7/prologue_mix/prologue-poxiao.mp4',
        webm: '/real_v7/prologue_mix/prologue-poxiao.webm',
        poster: '/real_v7/prologue_mix/poxiao-poster.webp',
        duration: 24.0,
        aspect: 2.352941,
      });
      expect(PROLOGUE_VIDEO_BASE_VOLUME).toBeGreaterThan(0.4);
      expect(PROLOGUE_VIDEO_BASE_VOLUME).toBeLessThan(0.75);
      expect(edit.chapters).toHaveLength(4);
      expect(edit.chapters.map((c) => c.id)).toEqual(['wind', 'pine', 'circle', 'gate']);
      expect(edit.shots).toHaveLength(2);
      expect(edit.shots.map((s) => s.id)).toEqual(['film_rift', 'live_xuanyue_3d']);
      expect(edit.shots[0]?.video).toBe(true);
      expect(edit.shots[1]?.live3d).toBe('xuanyue');
      expect(edit.shots[1]?.place).toBe('晓雾开镜 · 玄岳第一山门');
      expect(edit.shots[1]?.verse).toBe('一叶点天镜，涟漪散处见玄岳。');
      expect(edit.layers.breath.src).toBe('/real_v7/prologue_mix/breath.webp');
      expect(edit.layers.fgPine.src).toBe('/real_v7/prologue_mix/anime-fg-pine.webp');
      expect(edit.layers.fgPetals.src).toBe('/real_v7/prologue_mix/anime-fg-petals.webp');
      expect('gate' in edit.layers).toBe(false);
    });

    it('rejects malformed manifests, non-local video/asset URLs, and invalid live3d modes', () => {
      const raw = loadRealManifestJson() as Record<string, unknown>;
      expect(readEdit(null)).toBeNull();
      expect(readEdit({ ...raw, mode: 'other' })).toBeNull();
      expect(readEdit({ ...raw, chapters: [] })).toBeNull();
      expect(readEdit({ ...raw, mode: 'rift-film-3d', video: undefined })).toBeNull();

      const badVideo = {
        src: 'https://evil.example/rift.mp4',
        duration: 14.8,
        aspect: 2.352941,
      };
      expect(readEdit({ ...raw, video: badVideo })).toBeNull();

      const badLayers = {
        ...(raw.layers as Record<string, unknown>),
        breath: { src: 'https://evil.example/breath.webp' },
      };
      expect(readEdit({ ...raw, layers: badLayers })).toBeNull();

      const shots = [...(raw.shots as Array<Record<string, unknown>>)];
      shots[1] = { ...shots[1], live3d: 'invalid_mode' };
      expect(readEdit({ ...raw, shots })).toBeNull();
    });
  });

  describe('cutAt, lens, and cinemaBarHeight', () => {
    const edit = readEdit(loadRealManifestJson()) as PrologueEdit;

    it('resolves cuts across Poxiao film chapters, radial ripple overlap, live 3D Xuanyue landing, and reduced motion', () => {
      // Chapter 0 (wind): film_rift
      const s0 = cutAt(edit, 0.0);
      expect(s0).toMatchObject({ a: 0, b: -1, primary: 0, blend: 0, chapter: 0 });

      // Chapter 2 (circle): film_rift stays active even if static image plates report unloaded
      const s2 = cutAt(edit, 1.8, () => false);
      expect(s2).toMatchObject({ a: 0, b: -1, primary: 0, blend: 0, chapter: 2 });

      // Chapter 3 before ripple wipe (frame = 510 -> pos = 2.5)
      const sPreRipple = cutAt(edit, 2.5, () => false);
      expect(sPreRipple).toMatchObject({ a: 0, b: -1, primary: 0, blend: 0, chapter: 3 });

      // Radial water-ripple overlap (frame = 569, overlap 556..594 -> 39 frames)
      const overlapPos = (569 / 612) * 3;
      const sOverlap = cutAt(edit, overlapPos, () => false);
      expect(sOverlap.a).toBe(0);
      expect(sOverlap.b).toBe(1);
      expect(sOverlap.blend).toBeCloseTo(13 / 39, 5);
      expect(sOverlap.primary).toBe(0);

      // Past midpoint (frame = 580) primary hands over to live_xuanyue_3d
      const sOverlapPast = cutAt(edit, (580 / 612) * 3, () => false);
      expect(sOverlapPast.a).toBe(0);
      expect(sOverlapPast.b).toBe(1);
      expect(sOverlapPast.primary).toBe(1);

      // Reduced motion snaps transition blend to 0 or 1
      const sOverlapReduced = cutAt(edit, (580 / 612) * 3, () => true, true);
      expect(sOverlapReduced.blend).toBe(1);
      expect(sOverlapReduced.primary).toBe(1);

      // Shot 1: live_xuanyue_3d pure landing at DISSOLVE_START
      const sEnd = cutAt(edit, DISSOLVE_START, () => false);
      expect(sEnd).toMatchObject({ a: 1, b: -1, primary: 1, blend: 0, chapter: 3 });
    });

    it('returns full-frame crop for live3d shots and computes speed-ramped crops for still plates', () => {
      expect(lens(edit.shots[0]!, 100, 16 / 9, 16 / 9, false)).toEqual([0, 0, 1, 1]);
      expect(lens(edit.shots[1]!, 350, 16 / 9, 16 / 9, false)).toEqual([0, 0, 1, 1]);

      const stillShot = {
        ...edit.shots[0]!,
        id: 'anime_peaks' as const,
        live3d: false,
        video: false,
        zoom: [1.03, 1.3] as const,
      };
      const startCrop = lens(stillShot, stillShot.startFrame, 16 / 9, 16 / 9, false, false);
      const endCrop = lens(stillShot, stillShot.endFrame, 16 / 9, 16 / 9, false, false);
      expect(startCrop[2]).toBeCloseTo(1 / 1.03, 4);
      expect(endCrop[2]).toBeCloseTo(1 / 1.3, 4);
      expect(endCrop[2]).toBeLessThan(startCrop[2]);

      const reducedCrop = lens(stillShot, 100, 16 / 9, 16 / 9, false, true);
      expect(reducedCrop[2]).toBeCloseTo(1 / 1.03, 5);
    });

    it('disables hard letterbox bars and computes borderless zero-crop ink-mist video bands across aspect ratios', () => {
      // Hard top/bottom black bars are disabled across all phases & aspect ratios
      expect(cinemaBarHeight(0, 16 / 9, 0, false)).toBe(0);
      expect(cinemaBarHeight(1.0, 16 / 9, 0, false)).toBe(0);
      expect(cinemaBarHeight(1.0, 2.5, 0, false)).toBe(0);
      expect(cinemaBarHeight(2.73, 16 / 9, 0, false)).toBe(0);
      expect(cinemaBarHeight(1.0, 16 / 9, 0, true)).toBe(0);

      // Standard desktop 16:9 preserves 100% horizontal composition (bandZoom=1) with soft feather
      const desktop169 = computeVideoFrameBand(16 / 9, 2.352941);
      expect(desktop169.banded).toBe(true);
      expect(desktop169.bandZoom).toBeCloseTo(1.0, 5);
      expect(desktop169.bandH).toBeCloseTo(16 / 9 / 2.352941, 4);
      expect(desktop169.y0).toBeGreaterThan(0.08);
      expect(desktop169.y0 + desktop169.bandH).toBeLessThan(0.92);
      expect(desktop169.feather).toBeGreaterThanOrEqual(0.06);
      expect(desktop169.feather).toBeLessThanOrEqual(0.1);

      // Portrait phone lifts band gently with organic feather and >= 0.20 height floor
      const portrait = computeVideoFrameBand(390 / 844, 2.352941);
      expect(portrait.banded).toBe(true);
      expect(portrait.bandH).toBeGreaterThanOrEqual(0.2);
      expect(portrait.y0 + portrait.bandH * 0.5).toBeCloseTo(0.45, 2);
      expect(portrait.feather).toBeGreaterThanOrEqual(0.06);

      // Ultrawide (>= 2.35:1) fills edge-to-edge without vertical mist bands
      const ultrawide = computeVideoFrameBand(2.5, 2.352941);
      expect(ultrawide).toEqual({
        banded: false,
        bandZoom: 1.0,
        y0: 0.0,
        bandH: 1.0,
        feather: 0.0,
      });
    });
  });

  describe('createPrologueDirector headless lifecycle', () => {
    it('supports getState, preloadPass1, setSound, skip, and dispose cleanly without DOM or GL', async () => {
      const rawManifest = loadRealManifestJson();
      globalThis.fetch = vi.fn(async () => ({
        ok: true,
        json: async () => rawManifest,
      })) as unknown as typeof fetch;

      const { port, calls } = createMockAudioPort();
      const onSoundChange = vi.fn();
      const onReveal3D = vi.fn();
      const onComplete = vi.fn();

      const director = createPrologueDirector({
        audioPort: port,
        manifestUrl: MANIFEST_URL,
        onSoundChange,
        onReveal3D,
        onComplete,
      });

      const initial = director.getState();
      expect(initial.active).toBe(false);
      expect(initial.headReady).toBe(false);
      expect(initial.pos).toBe(0);
      expect(initial.soundOn).toBe(false);

      await director.preloadPass1();
      const afterPreload = director.getState();
      expect(afterPreload.headReady).toBe(true);
      expect(afterPreload.loadedFrames).toBe(HEAD_FRAMES);
      expect(afterPreload.totalShots).toBe(2);
      expect(afterPreload.loadedShots).toBe(2); // film_rift video + live_xuanyue_3d immediately available

      director.setSound(true);
      expect(director.getState().soundOn).toBe(true);
      expect(onSoundChange).toHaveBeenCalledWith(true);

      // No-op skip when inactive does not throw or fire completion prematurely
      director.skip();
      expect(onComplete).not.toHaveBeenCalled();

      // Calling play() without DOM gateLayer exits gracefully via finish()
      await director.play({ withSound: true });
      expect(calls).toContain('unlockFromGesture');
      expect(onReveal3D).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(director.getState().active).toBe(false);

      director.dispose();
      const afterDispose = director.getState();
      expect(afterDispose.active).toBe(false);
      expect(afterDispose.headReady).toBe(false);
      expect(afterDispose.loadedFrames).toBe(0);
      expect(afterDispose.bitmapCacheSize).toBe(0);
      expect(afterDispose.totalShots).toBe(2);
    });
  });

  describe('createCinema3DCutRenderer & LiveCutPort', () => {
    it('samples all 3 live-3D camera curves (zixiao, summit, xuanyue) with exact Act 0 p=0.00 landing', () => {
      const zStart = sampleCinema3DCutCurve(0);
      const zMid = sampleCinema3DCutCurve(0.5, 'zixiao');
      const zEnd = sampleCinema3DCutCurve(1, 'zixiao');

      expect(zStart.pos[0]).toBeCloseTo(-4.6, 5);
      expect(zStart.pos[1]).toBeCloseTo(4.95, 5);
      expect(zStart.pos[2]).toBeCloseTo(-68.0, 5);
      expect(zStart.fov).toBeCloseTo(56, 5);
      expect(zStart.look).toEqual([0.65, 7.9, -95.12]);

      expect(zMid.pos[1]).toBeLessThan((4.95 + 9.85) / 2);
      expect(zMid.fov).toBeCloseTo(50, 5);

      expect(zEnd.pos[0]).toBeCloseTo(3.8, 5);
      expect(zEnd.pos[1]).toBeCloseTo(9.85, 5);
      expect(zEnd.pos[2]).toBeCloseTo(-79.4, 5);
      expect(zEnd.fov).toBeCloseTo(44, 5);
      expect(zEnd.look).toEqual([-0.55, 10.9, -95.12]);
      expect(zEnd.sunElev).toBeGreaterThan(zStart.sunElev);

      const sStart = sampleCinema3DCutCurve(0, 'summit');
      const sEnd = sampleCinema3DCutCurve(1, 'summit');
      expect(sStart.pos).toEqual([-5.2, 18.8, -196.5]);
      expect(sStart.look).toEqual([0.4, 21.6, -234.0]);
      expect(sStart.fov).toBeCloseTo(52, 5);
      expect(sStart.sunElev).toBeCloseTo(0.44, 5);

      expect(sEnd.pos).toEqual([4.8, 20.2, -206.5]);
      expect(sEnd.look).toEqual([-0.4, 23.2, -239.0]);
      expect(sEnd.fov).toBeCloseTo(45, 5);

      // Xuanyue water-skimming vista landing 1:1 onto Act 0 p=0.00!
      const xStart = sampleCinema3DCutCurve(0, 'xuanyue');
      const xEnd = sampleCinema3DCutCurve(1, 'xuanyue');
      expect(xStart.pos).toEqual([0.0, 0.96, 10.6]);
      expect(xStart.look).toEqual([0.0, 1.5, -23.0]);
      expect(xStart.fov).toBeCloseTo(49.5, 5);

      expect(xEnd.pos).toEqual([0.0, 1.42, 5.4]);
      expect(xEnd.look).toEqual([0.0, 1.72, -26.0]);
      expect(xEnd.fov).toBeCloseTo(44.5, 5);

      expect(sampleCinema3DCutCurve(-0.5, 'zixiao')).toEqual(zStart);
      expect(sampleCinema3DCutCurve(1.8, 'zixiao')).toEqual(zEnd);
      expect(sampleCinema3DCutCurve(2.0, 'xuanyue')).toEqual(xEnd);
    });

    it('supports dual-slot render targets, software WebGL MSAA guard, and finally restoration for all modes', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44.5, 1.6, 0.1, 1000);
      camera.position.set(1, 2, 3);
      camera.rotation.set(0.1, 0.2, 0.3);
      const savedQuat = camera.quaternion.clone();

      const prevTarget = new THREE.WebGLRenderTarget(64, 64);
      const savedViewport = new THREE.Vector4(10, 20, 800, 600);
      const savedScissor = new THREE.Vector4(0, 0, 800, 600);
      let activeTarget: THREE.WebGLRenderTarget | null = prevTarget;
      let scissorTest = true;
      const renderedTargets: THREE.WebGLRenderTarget[] = [];

      const mockRenderer = {
        capabilities: { isWebGL2: true },
        extensions: {
          has: vi.fn((ext: string) => ext === 'EXT_color_buffer_half_float'),
        },
        getDrawingBufferSize: vi.fn((out: THREE.Vector2) => out.set(1920, 1200)),
        getRenderTarget: vi.fn(() => activeTarget),
        setRenderTarget: vi.fn((rt: THREE.WebGLRenderTarget | null) => {
          activeTarget = rt;
          if (rt && rt !== prevTarget) renderedTargets.push(rt);
        }),
        getViewport: vi.fn((out: THREE.Vector4) => out.copy(savedViewport)),
        setViewport: vi.fn(),
        getScissor: vi.fn((out: THREE.Vector4) => out.copy(savedScissor)),
        setScissor: vi.fn(),
        getScissorTest: vi.fn(() => scissorTest),
        setScissorTest: vi.fn((enable: boolean) => {
          scissorTest = enable;
        }),
        clear: vi.fn(),
        render: vi.fn(),
      } as unknown as THREE.WebGLRenderer;

      const ensureReady = vi.fn();
      const prepareFrame = vi.fn();
      const restoreFrame = vi.fn();
      const liveCutPort: LiveCutPort = { ensureReady, prepareFrame, restoreFrame };

      const cutRenderer = createCinema3DCutRenderer({
        renderer: mockRenderer,
        scene,
        camera,
        liveCutPort,
        isSoftwareWebGL: false,
      });

      cutRenderer.warm('xuanyue');
      expect(ensureReady).toHaveBeenCalledTimes(1);
      expect(ensureReady).toHaveBeenCalledWith('xuanyue');

      const texA = cutRenderer.renderCut({ slot: 0, mode: 'zixiao', u: 0.9, t: 10.2, dt: 0.016 });
      const texB = cutRenderer.renderCut({ slot: 1, mode: 'xuanyue', u: 0.1, t: 10.2, dt: 0.016 });
      expect(texA).not.toBeNull();
      expect(texB).not.toBeNull();
      expect(texA).not.toBe(texB);
      expect(renderedTargets[0]?.samples).toBe(4);
      expect(renderedTargets[1]?.samples).toBe(4);
      // Hardware HalfFloat linear HDR RT preserves exact 16:10 viewport aspect ratio (1920x1200 -> 1600x1000)
      expect(renderedTargets[0]?.texture.type).toBe(THREE.HalfFloatType);
      expect(renderedTargets[0]?.texture.colorSpace).toBe(THREE.LinearSRGBColorSpace);
      expect(renderedTargets[0]!.width / renderedTargets[0]!.height).toBeCloseTo(1920 / 1200, 5);

      expect(prepareFrame).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ mode: 'zixiao', u: 0.9 }),
      );
      expect(prepareFrame).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ mode: 'xuanyue', u: 0.1 }),
      );
      expect(restoreFrame).toHaveBeenNthCalledWith(1, 'zixiao');
      expect(restoreFrame).toHaveBeenNthCalledWith(2, 'xuanyue');

      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(camera.quaternion.x).toBeCloseTo(savedQuat.x, 6);
      expect(camera.quaternion.y).toBeCloseTo(savedQuat.y, 6);
      expect(camera.quaternion.z).toBeCloseTo(savedQuat.z, 6);
      expect(camera.quaternion.w).toBeCloseTo(savedQuat.w, 6);
      expect(camera.fov).toBe(44.5);
      expect(camera.aspect).toBe(1.6);
      expect(activeTarget).toBe(prevTarget);
      expect(scissorTest).toBe(true);

      (mockRenderer.render as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new Error('render fault');
      });
      const failedTex = cutRenderer.renderCut({
        slot: 0,
        mode: 'xuanyue',
        u: 0.5,
        t: 15.0,
        dt: 0.016,
      });
      expect(failedTex).toBeNull();
      expect(restoreFrame).toHaveBeenNthCalledWith(3, 'xuanyue');
      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(activeTarget).toBe(prevTarget);

      cutRenderer.dispose();
      cutRenderer.dispose();

      renderedTargets.length = 0;
      const softCutRenderer = createCinema3DCutRenderer({
        renderer: mockRenderer,
        scene,
        camera,
        liveCutPort,
        isSoftwareWebGL: true,
      });
      const softTex = softCutRenderer.renderCut({
        slot: 0,
        mode: 'xuanyue',
        u: 1,
        t: 18,
        dt: 0.016,
      });
      expect(softTex).not.toBeNull();
      expect(renderedTargets[0]?.samples).toBe(0);
      expect(renderedTargets[0]?.texture.type).toBe(THREE.UnsignedByteType);
      softCutRenderer.dispose();
      prevTarget.dispose();
    });

    it('applies ACESFilmicToneMapping + sRGBTransferOETF, lean rift shader, and radial water-ripple refraction in film-shader.ts', () => {
      const shaderSrc = fs.readFileSync(path.resolve(HERE, '../lib/film-shader.ts'), 'utf8');
      expect(shaderSrc).toContain('export const riftFragmentShader');
      expect(shaderSrc).toContain('vec3 acesFilmic(');
      expect(shaderSrc).toContain('vec3 linearToSRGB(');
      expect(shaderSrc).toContain('linearToSRGB(acesFilmic(linearCol, uExposure))');
      expect(shaderSrc).toContain('uniform vec2 uRippleCenter;');
      expect(shaderSrc).toContain('uLiveModeA > 3.5 && uLiveModeB > 2.5');
      expect(shaderSrc).toContain('uHasVideoA > 0.5 && uLiveModeB > 2.5');
      expect(shaderSrc).toContain('cooledOut');
    });

    it('animates the articulated 3D Taiji Master rig and renders the Ginkgo 3D prologue with projected ripple UV', () => {
      const rig = createGinkgoTaijiMasterRig();
      const circleCenter = new THREE.Vector3(8.22, 0.86, -1.55);
      const palmStart = new THREE.Vector3();
      const palmMid = new THREE.Vector3();

      rig.update({
        t: 2.0,
        actPhase: 0.25,
        leafWorldPos: new THREE.Vector3(6.8, 0.5, -0.9),
        circleCenter,
        circleRadius: 1.44,
        visibility: 1,
      });
      rig.getRightPalmWorld(palmStart);

      rig.update({
        t: 5.2,
        actPhase: 0.65,
        leafWorldPos: new THREE.Vector3(9.4, 1.6, -1.3),
        circleCenter,
        circleRadius: 1.44,
        visibility: 1,
      });
      rig.getRightPalmWorld(palmMid);
      expect(palmStart.distanceTo(palmMid)).toBeGreaterThan(0.12);
      rig.dispose();

      const savedViewport = new THREE.Vector4(0, 0, 1280, 720);
      const savedScissor = new THREE.Vector4(0, 0, 1280, 720);
      let activeTarget: THREE.WebGLRenderTarget | null = null;
      const mockRenderer = {
        capabilities: { isWebGL2: true },
        extensions: { has: vi.fn(() => true) },
        getDrawingBufferSize: vi.fn((out: THREE.Vector2) => out.set(1440, 900)),
        getRenderTarget: vi.fn(() => activeTarget),
        setRenderTarget: vi.fn((rt: THREE.WebGLRenderTarget | null) => {
          activeTarget = rt;
        }),
        getViewport: vi.fn((out: THREE.Vector4) => out.copy(savedViewport)),
        setViewport: vi.fn(),
        getScissor: vi.fn((out: THREE.Vector4) => out.copy(savedScissor)),
        setScissor: vi.fn(),
        getScissorTest: vi.fn(() => false),
        setScissorTest: vi.fn(),
        clear: vi.fn(),
        render: vi.fn(),
      } as unknown as THREE.WebGLRenderer;

      const ginkgo = createGinkgoPrologue3DRenderer({
        renderer: mockRenderer,
        isSoftwareWebGL: false,
      });
      ginkgo.warm();

      // Verify C0 continuity across Ch 3 -> Ch 4 ginkgo dive boundary at u = 0.79 (zero +29cm Z-jump!)
      let lastRenderedScene: THREE.Scene | null = null;
      (mockRenderer.render as ReturnType<typeof vi.fn>).mockImplementation((sc: THREE.Scene) => {
        lastRenderedScene = sc;
      });
      ginkgo.render({ u: 0.7899, t: 11.37, dt: 0.016, pointerX: 0, pointerY: 0 });
      const leafBefore = lastRenderedScene!
        .getObjectByName('PrologueGoldenGinkgoLeaf')!
        .position.clone();
      ginkgo.render({ u: 0.7901, t: 11.38, dt: 0.016, pointerX: 0, pointerY: 0 });
      const leafAfter = lastRenderedScene!
        .getObjectByName('PrologueGoldenGinkgoLeaf')!
        .position.clone();
      expect(leafBefore.distanceTo(leafAfter)).toBeLessThan(0.02);

      // Verify bronze bell shader does not double-gamma-darken sRGB CanvasTexture
      const ginkgoSrc = fs.readFileSync(path.resolve(HERE, '../lib/ginkgo-prologue-3d.ts'), 'utf8');
      expect(ginkgoSrc).not.toContain('pow(max(base, vec3(0.0)), vec3(2.2))');

      // Verify all 7 geese in geese.svg have staggered (dur, begin) phases so none flap in lockstep
      const geeseSvg = fs.readFileSync(
        path.resolve(HERE, '../../../../public/real_v7/prologue_mix/geese.svg'),
        'utf8',
      );
      const animMatches = [...geeseSvg.matchAll(/<animateTransform\b[^>]*>/g)].map((m) => m[0]);
      expect(animMatches).toHaveLength(7);
      const phaseKeys = animMatches.map((tag) => {
        const dur = /dur="([^"]+)"/.exec(tag)?.[1] ?? '';
        const begin = /begin="([^"]+)"/.exec(tag)?.[1] ?? '0s';
        return `${dur}|${begin}`;
      });
      expect(new Set(phaseKeys).size).toBe(7);

      const tex = ginkgo.render({ u: 0.91, t: 13.1, dt: 0.016, pointerX: 0, pointerY: 0 });
      expect(tex).not.toBeNull();
      expect(activeTarget).toBeNull();
      const uv = ginkgo.getRippleOriginUv(new THREE.Vector2());
      expect(uv.x).toBeGreaterThan(0.1);
      expect(uv.x).toBeLessThan(0.9);
      expect(uv.y).toBeGreaterThan(0.1);
      expect(uv.y).toBeLessThan(0.9);
      ginkgo.dispose();
    });

    it('retries the Taiji Master GLB after transient failures instead of latching the rig empty for the session', () => {
      vi.useFakeTimers();
      try {
        vi.stubGlobal('window', { location: { protocol: 'https:' } });
        const attempts: Array<{
          onLoad: (gltf: GLTF) => void;
          onError: (err: unknown) => void;
        }> = [];
        vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(
          (url, onLoad, _onProgress, onError) => {
            if (url.includes('wudang_taiji_master.glb')) {
              attempts.push({ onLoad, onError: onError as (err: unknown) => void });
            }
          },
        );

        const rig = createGinkgoTaijiMasterRig();
        rig.warm();
        rig.warm();
        expect(attempts).toHaveLength(1);

        // One transient failure must not hide the Master for the whole
        // prologue: retry after 5s, then 10s, and mount on success.
        attempts[0]?.onError(new Error('network blip'));
        vi.advanceTimersByTime(4999);
        expect(attempts).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(attempts).toHaveLength(2);

        attempts[1]?.onError(new Error('cdn hiccup'));
        vi.advanceTimersByTime(9999);
        expect(attempts).toHaveLength(2);
        vi.advanceTimersByTime(1);
        expect(attempts).toHaveLength(3);

        const root = new THREE.Group();
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.2, 0.2),
          new THREE.MeshBasicMaterial(),
        );
        mesh.name = 'Master_Figure';
        root.add(mesh);
        attempts[2]?.onLoad({ scene: root } as unknown as GLTF);
        expect(rig.group.getObjectByName('Master_Figure')).toBe(mesh);
        rig.warm();
        expect(attempts).toHaveLength(3);
        rig.dispose();

        // Exhausting all 3 attempts cools down for 30s before a later
        // warm()/update() starts a fresh cycle; dispose cancels retries.
        attempts.length = 0;
        const rig2 = createGinkgoTaijiMasterRig();
        rig2.warm();
        attempts[0]?.onError(new Error('fail 1'));
        vi.advanceTimersByTime(5000);
        attempts[1]?.onError(new Error('fail 2'));
        vi.advanceTimersByTime(10000);
        attempts[2]?.onError(new Error('fail 3'));
        expect(attempts).toHaveLength(3);
        rig2.warm();
        expect(attempts).toHaveLength(3);
        vi.advanceTimersByTime(30000);
        rig2.warm();
        expect(attempts).toHaveLength(4);
        attempts[3]?.onError(new Error('fail 4'));
        rig2.dispose();
        vi.advanceTimersByTime(60000);
        expect(attempts).toHaveLength(4);
      } finally {
        vi.useRealTimers();
        vi.unstubAllGlobals();
      }
    });

    it('matches postfx.ts exposure lift, highlight bloom, and S-curve on live_xuanyue_3d handoff via uPostFxMatch', () => {
      const filmShaderSrc = fs.readFileSync(path.resolve(HERE, '../lib/film-shader.ts'), 'utf8');
      expect(filmShaderSrc).toContain('uniform float uPostFxMatch;');
      expect(filmShaderSrc).toContain('* 1.09, uExposure');
      expect(filmShaderSrc).toContain('mix(col, sCurve, 0.10)');
    });

    it('guards ambient border video taps inside exposeVideo and lazy-loads ginkgo 3D stage with dirty video uploads', () => {
      const filmShaderSrc = fs.readFileSync(path.resolve(HERE, '../lib/film-shader.ts'), 'utf8');
      expect(filmShaderSrc).toContain('const PROLOGUE_SHADER_COMMON');
      expect(filmShaderSrc).toContain('if (inside < 0.999)');

      const filmStageSrc = fs.readFileSync(path.resolve(HERE, '../lib/film-stage.ts'), 'utf8');
      expect(filmStageSrc).toContain("import('./ginkgo-prologue-3d')");
      expect(filmStageSrc).toContain('if (curTime !== lastVideoTime)');

      const plateStoreSrc = fs.readFileSync(path.resolve(HERE, '../lib/plate-store.ts'), 'utf8');
      expect(plateStoreSrc).toContain("edit.mode === 'rift-film-3d'");
    });
  });
});
