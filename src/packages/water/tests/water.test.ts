import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ANCIENT_CLICK_MIX,
  ANCIENT_DEMO_MIX,
  ANCIENT_HOVER_MIX,
  ANCIENT_MAP_URL,
  ANCIENT_REVEAL_EXPIRE_SEC,
  ANCIENT_REVEAL_SLOTS,
  CLICK_AUDIO_COOLDOWN_SEC,
  MAX_RIPPLES,
  RAW_PAINTING_CROP,
  REFLECTION_EXCLUDE_LAYER,
  WATER_RING_DUR,
  createMirrorWaterSystem,
  resolveAncientMirrorModeForTier,
  type AncientTextureLoaderLike,
  type FloatingLeafLike,
  type WaterMirrorRuntimeState,
} from '../index';

function createStubLoadTex() {
  const calls: Array<{ url: string; isSRGB?: boolean; rx?: number; ry?: number }> = [];
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  tex.needsUpdate = true;
  const loadTex = vi.fn((url: string, isSRGB?: boolean, rx?: number, ry?: number) => {
    calls.push({ url, isSRGB, rx, ry });
    return tex;
  });
  return { loadTex, tex, calls };
}

function createStubAncientLoader(opts: { naturalWidth?: number; naturalHeight?: number } = {}) {
  const loadedUrls: string[] = [];
  let pendingOnLoad: ((tex: THREE.Texture) => void) | null = null;
  let pendingOnError: ((err: unknown) => void) | null = null;

  const factory = (): AncientTextureLoaderLike => ({
    load(url, onLoad, _onProgress, onError) {
      loadedUrls.push(url);
      pendingOnLoad = onLoad;
      pendingOnError = onError ?? null;
    },
  });

  function resolveSuccess(customTex?: THREE.Texture) {
    const tex = customTex ?? new THREE.Texture();
    if (opts.naturalWidth && opts.naturalHeight && !customTex) {
      tex.image = {
        naturalWidth: opts.naturalWidth,
        naturalHeight: opts.naturalHeight,
      };
    }
    pendingOnLoad?.(tex);
    return tex;
  }

  function resolveError(err: unknown = new Error('load failed')) {
    pendingOnError?.(err);
  }

  return { factory, loadedUrls, resolveSuccess, resolveError };
}

function createRuntimeState(
  overrides: Partial<WaterMirrorRuntimeState> = {},
): WaterMirrorRuntimeState {
  return {
    entered: true,
    interludeActive: false,
    inEpilogue: false,
    glPaused: false,
    portalZooming: false,
    inspecting: null,
    simTime: 10,
    ...overrides,
  };
}

describe('water package — #33 resolveAncientMirrorModeForTier', () => {
  it('maps all (tier, isMobile) combinations accurately', () => {
    expect(resolveAncientMirrorModeForTier('high', false)).toBe('full');
    expect(resolveAncientMirrorModeForTier('high', true)).toBe('tap-only');
    expect(resolveAncientMirrorModeForTier('balanced', false)).toBe('tap-only');
    expect(resolveAncientMirrorModeForTier('balanced', true)).toBe('tap-only');
    expect(resolveAncientMirrorModeForTier('saver', false)).toBe('off');
    expect(resolveAncientMirrorModeForTier('saver', true)).toBe('off');
  });
});

describe('water package — createMirrorWaterSystem', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    vi.useRealTimers();
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('instantiates 4 terrace pools, preserves Terrace 4 uLanding, and maintains single-active Reflector switching', () => {
    const scene = new THREE.Scene();
    const { loadTex, tex } = createStubLoadTex();
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      fogAct1: new THREE.Color(0xc4d4e0),
      curDpr: 2,
    });

    expect(loadTex).toHaveBeenCalledWith('/real_v3/water_normal_wudang.png', false, 1, 1);
    expect(tex.wrapS).toBe(THREE.RepeatWrapping);
    expect(tex.wrapT).toBe(THREE.RepeatWrapping);
    expect(water.MAX_RIPPLES).toBe(MAX_RIPPLES);
    expect(water.WATER_RING_DUR).toBe(WATER_RING_DUR);
    expect(water.mirrorTerraces).toHaveLength(4);
    expect(water.hitPlanes).toHaveLength(4);

    // Exact terrace elevations & Terrace 4 summit Star-Abyss uniforms
    expect(water.mirrorTerrace1.yPos).toBe(0.0);
    expect(water.mirrorTerrace2.yPos).toBe(3.6);
    expect(water.mirrorTerrace3.yPos).toBe(9.2);
    expect(water.mirrorTerrace4.yPos).toBe(16.0);
    expect(water.mirrorTerrace4.refl.material.uniforms.uLanding.value.x).toBeCloseTo(0.0, 6);
    expect(water.mirrorTerrace4.refl.material.uniforms.uLanding.value.y).toBeCloseTo(-218.8, 6);
    expect(water.mirrorTerrace4.refl.material.uniforms.uMemory.value.toArray()).toEqual([
      -1, 0, 0, 1,
    ]);
    expect(water.mirrorTerrace4.refl.material.uniforms.uInk.value).toBeNull();
    expect(water.mirrorTerrace1.refl.material.uniforms.uRevealWaves.value).toHaveLength(
      ANCIENT_REVEAL_SLOTS,
    );
    expect(water.mirrorTerrace1.refl.material.uniforms.uAncientCrop.value.toArray()).toEqual([
      RAW_PAINTING_CROP.uMin,
      RAW_PAINTING_CROP.vMin,
      RAW_PAINTING_CROP.uSpan,
      RAW_PAINTING_CROP.vSpan,
    ]);

    // Default initial active pool is strictly Terrace 1
    expect(water.mirrorTerraces.map((m) => m.refl.visible)).toEqual([true, false, false, false]);
    expect(water.mirrorTerraces.map((m) => m.dormant.visible)).toEqual([false, true, true, true]);

    // Index-based switching
    for (const idx of [1, 2, 3, 4] as const) {
      water.setActiveTerrace(idx);
      const visibleFlags = water.mirrorTerraces.map((m) => m.refl.visible);
      const dormantFlags = water.mirrorTerraces.map((m) => m.dormant.visible);
      expect(visibleFlags.filter(Boolean)).toHaveLength(1);
      expect(visibleFlags[idx - 1]).toBe(true);
      expect(dormantFlags[idx - 1]).toBe(false);
    }

    // camZ boundary handoff matching topography cutoffs (-59.5, -98.0, -170.0)
    const camZChecks: Array<[number, number]> = [
      [5.4, 0],
      [-59.4, 0],
      [-59.5, 1],
      [-97.9, 1],
      [-98.0, 2],
      [-169.9, 2],
      [-170.0, 3],
      [-214.0, 3],
      [Number.NaN, 0],
    ];
    for (const [camZ, expectedZeroIdx] of camZChecks) {
      water.setActiveTerrace(1, camZ);
      const visibleFlags = water.mirrorTerraces.map((m) => m.refl.visible);
      expect(visibleFlags.filter(Boolean)).toHaveLength(1);
      expect(visibleFlags[expectedZeroIdx]).toBe(true);
    }

    // 1-based terrace lookup
    expect(water.getActiveTerraceIdx(5.4)).toBe(1);
    expect(water.getActiveTerraceIdx(-60)).toBe(2);
    expect(water.getActiveTerraceIdx(-115)).toBe(3);
    expect(water.getActiveTerraceIdx(-180)).toBe(4);
    expect(water.getActiveMirrorByIdx(1)).toBe(water.mirrorTerrace1);
    expect(water.getActiveMirrorByIdx(4)).toBe(water.mirrorTerrace4);
    expect(water.getActiveMirrorByIdx(99)).toBe(water.mirrorTerrace4);

    water.dispose();
  });

  it('updates ripple uniforms on triggerRipple and fires audio/leaves/rings/sparks on spawnWaterClickFX', () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const chimeCalls: Array<[number, number]> = [];
    const leaves: FloatingLeafLike[] = [
      {
        mesh: new THREE.Object3D(),
        isUpper: false,
        vx: 0,
        vz: 0,
        angV: 0,
      },
      {
        mesh: new THREE.Object3D(),
        isUpper: true,
        vx: 0,
        vz: 0,
        angV: 0,
      },
    ];
    leaves[0]!.mesh.position.set(1.2, 0.016, -2.0);
    leaves[1]!.mesh.position.set(1.2, 3.616, -70.0);

    const state = createRuntimeState({ simTime: 2.0 });
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      state,
      getFloatingLeaves: () => leaves,
      playWaterDropChime: (wx, wz) => chimeCalls.push([wx, wz]),
    });

    // Pure triggerRipple updates ripple ring buffer without triggering click audio
    for (let i = 0; i < MAX_RIPPLES + 1; i++) {
      water.triggerRipple(water.mirrorTerrace1, i * 0.5, -3.0, 0.6, 1.0 + i * 0.1);
    }
    const ripples = water.mirrorTerrace1.refl.material.uniforms.uRipples.value;
    expect(ripples[0]!.toArray()).toEqual([6.0, -3.0, 2.2, 0.6]);
    expect(water.mirrorTerrace1.refl.material.uniforms.uLastRippleTime.value).toBeCloseTo(2.2, 6);
    expect(chimeCalls).toHaveLength(0);

    // spawnWaterClickFX triggers ripple + 210ms echo + click ring + dewdrop sparks + Terrace 1 leaf push + chime
    water.spawnWaterClickFX(0.0, 0.0, -2.0, water.mirrorTerrace1, 3.0);
    expect(chimeCalls).toEqual([[0.0, -2.0]]);
    expect(water.waterClickRings[0]!.mesh.visible).toBe(true);
    expect(water.waterClickRings[0]!.spire.visible).toBe(true);
    expect(leaves[0]!.vx).toBeGreaterThan(0);
    expect(leaves[1]!.vx).toBe(0);

    // Coalescing rapid nearby click reuses the same ring slot and respects playAudio: false
    water.spawnWaterClickFX(0.2, 0.0, -2.1, water.mirrorTerrace1, 3.1, { playAudio: false });
    expect(chimeCalls).toHaveLength(1);
    expect(water.waterClickRings[1]!.mesh.visible).toBe(false);

    // Delayed 210ms harmonic fires triggerRipple
    state.simTime = 3.21;
    vi.advanceTimersByTime(220);
    expect(water.mirrorTerrace1.refl.material.uniforms.uLastRippleTime.value).toBeCloseTo(3.21, 6);

    // updateWaterClickRings hides expired rings
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.5, 5.4);
    water.updateWaterClickRings(3.5, camera, 1.5);
    expect(water.waterSplashMat.uniforms.uTime.value).toBe(3.5);
    expect(water.waterSplashMat.uniforms.uPixelRatio.value).toBe(1.5);
    expect(water.waterClickRings[0]!.mesh.visible).toBe(true);

    water.updateWaterClickRings(3.1 + WATER_RING_DUR + 0.05, camera, 1.5);
    expect(water.waterClickRings[0]!.mesh.visible).toBe(false);
    expect(water.waterClickRings[0]!.spire.visible).toBe(false);

    water.dispose();
  });

  it('exposes clean Cut-3 setTimeUniform and setFrameUniforms seams on active terrace', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const water = createMirrorWaterSystem({ scene, loadTex });

    water.setActiveTerrace(1, 5.4);
    water.setTimeUniform(12.5);
    expect(water.mirrorTerrace1.refl.material.uniforms.uTime.value).toBe(12.5);
    expect(water.mirrorTerrace2.refl.material.uniforms.uTime.value).toBe(0);

    water.setActiveTerrace(2, -76.2);
    water.setTimeUniform(18.75);
    expect(water.mirrorTerrace2.refl.material.uniforms.uTime.value).toBe(18.75);
    expect(water.mirrorTerrace1.refl.material.uniforms.uTime.value).toBe(12.5);

    water.setFrameUniforms({
      time: 24.0,
      fogColor: new THREE.Color(0x112233),
      fogDensity: 0.005,
      waterTint: new THREE.Color(0x445566),
      cursorWorld: new THREE.Vector3(1, 3.6, -75),
      morningMix: 0.85,
    });
    const u2 = water.mirrorTerrace2.refl.material.uniforms;
    expect(u2.uTime.value).toBe(24.0);
    expect(u2.uFogColor.value.getHex()).toBe(0x112233);
    expect(u2.uFogDensity.value).toBe(0.005);
    expect(u2.uWaterTint.value.getHex()).toBe(0x445566);
    expect(u2.uCursorWorld.value.toArray()).toEqual([1, 3.6, -75]);
    expect(u2.uMorningMix.value).toBe(0.85);

    water.dispose();
  });

  it('updates uVogelTaps, reflection resolution, and ancient mirror mode via setQualityParams', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const water = createMirrorWaterSystem({ scene, loadTex, isMobile: false });

    expect(water.mirrorTerrace1.refl.material.uniforms.uVogelTaps.value).toBe(8);
    expect(water.ancientMirror.getMode()).toBe('full');

    water.setQualityParams({
      vogelTaps: 5,
      reflectionResolution: 768,
      ancientMirrorMode: 'tap-only',
    });
    for (const m of water.mirrorTerraces) {
      expect(m.refl.material.uniforms.uVogelTaps.value).toBe(5);
      expect(m.refl.getRenderTarget().width).toBe(768);
      expect(m.refl.getRenderTarget().height).toBe(768);
    }
    expect(water.ancientMirror.getMode()).toBe('tap-only');

    water.setQualityParams({ tier: 'saver' });
    expect(water.mirrorTerrace4.refl.material.uniforms.uVogelTaps.value).toBe(4);
    expect(water.mirrorTerrace4.refl.getRenderTarget().width).toBe(512);
    expect(water.ancientMirror.getMode()).toBe('off');

    water.setQualityParams({ tier: 'high' });
    expect(water.mirrorTerrace1.refl.material.uniforms.uVogelTaps.value).toBe(8);
    expect(water.mirrorTerrace1.refl.getRenderTarget().width).toBe(1024);
    expect(water.ancientMirror.getMode()).toBe('full');

    water.dispose();
  });

  it('caps reflection resolution at 256 on software WebGL across quality tiers', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      isMobile: false,
      isSoftwareWebGL: true,
    });

    for (const m of water.mirrorTerraces) {
      expect(m.refl.getRenderTarget().width).toBe(256);
      expect(m.refl.getRenderTarget().height).toBe(256);
    }

    // Saver tier derives 512 on desktop; the 256px software cap must hold.
    water.setQualityParams({ tier: 'saver' });
    for (const m of water.mirrorTerraces) {
      expect(m.refl.getRenderTarget().width).toBe(256);
      expect(m.refl.getRenderTarget().height).toBe(256);
    }

    water.setQualityParams({ tier: 'high' });
    water.setReflectionResolution(1024);
    for (const m of water.mirrorTerraces) {
      expect(m.refl.getRenderTarget().width).toBe(256);
      expect(m.refl.getRenderTarget().height).toBe(256);
    }

    water.dispose();
  });

  it('enforces #33 ancientMirror slot eviction, priority, cooldown, crop, pointer guards, and safe dispose()', () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const loader = createStubAncientLoader({ naturalWidth: 2000, naturalHeight: 1000 });
    const drawnCalls: Array<{ dw: number; dh: number }> = [];

    globalThis.document = {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: (tag: string) => {
        if (tag !== 'canvas') return {};
        const canvas = {
          width: 0,
          height: 0,
          getContext: (ctxId: string) =>
            ctxId === '2d'
              ? {
                  drawImage: () => {
                    drawnCalls.push({ dw: canvas.width, dh: canvas.height });
                  },
                }
              : null,
        };
        return canvas;
      },
    } as unknown as Document;

    const state = createRuntimeState({ simTime: 10 });
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      state,
      isMobile: false,
      ancientTextureLoaderFactory: loader.factory,
    });

    const am = water.ancientMirror;
    expect(am.canHoverReveal()).toBe(false);
    expect(am.triggerHoverReveal()).toBe(false);

    // Lazy load triggers on prepare / demo / click and crops to maxDim=1280
    am.scheduleFirstEntryDemo();
    expect(loader.loadedUrls).toEqual([ANCIENT_MAP_URL]);
    loader.resolveSuccess();
    expect(am.isLoaded()).toBe(true);
    expect(drawnCalls).toEqual([{ dw: 1280, dh: 695 }]);
    expect(water.mirrorTerrace1.refl.material.uniforms.uAncientCrop.value.toArray()).toEqual([
      0, 0, 1, 1,
    ]);
    expect(water.mirrorTerrace1.refl.material.uniforms.uAncientReady.value).toBe(1);

    // Entry demo drop fires at 480ms with DEMO_MIX at (0, -2.6)
    vi.advanceTimersByTime(480);
    expect(am.isDemoConsumed()).toBe(true);
    const waves = water.mirrorTerrace1.refl.material.uniforms.uRevealWaves.value;
    expect(waves[0]!.toArray()).toEqual([0, -2.6, 10, ANCIENT_DEMO_MIX]);

    // Hover source is never accepted; out-of-bounds is rejected
    expect(am.emitReveal(0, -2.6, 11, 'hover')).toBe(false);
    expect(am.emitReveal(99, -2.6, 11, 'click')).toBe(false);
    expect(ANCIENT_HOVER_MIX).toBe(0);

    // Fill all 6 reveal slots with clicks (slot 0 was demo@10 with lower priority? No, 1..5 free first!)
    for (let i = 1; i < ANCIENT_REVEAL_SLOTS; i++) {
      expect(am.triggerClickReveal(-2 + i, -10 - i * 3, 11 + i)).toBe(true);
    }
    // Now slots: [0]=demo@10, [1..5]=click@12..16. A new click evicts oldest ([0], demo@10)
    expect(am.triggerClickReveal(1.5, -25, 17)).toBe(true);
    expect(waves[0]!.z).toBe(17);
    expect(waves[0]!.w).toBe(ANCIENT_CLICK_MIX);

    // Now ALL 6 slots hold clicks (mix 0.92) and none are expired -> a demo (mix 0.82) must NOT evict live clicks
    expect(am.emitReveal(0, -2.6, 17.2, 'demo')).toBe(false);

    // Rapid repeated click at the same spot coalesces into slot 0 instead of taking slot 1
    expect(am.triggerClickReveal(1.6, -25.1, 17.25)).toBe(true);
    expect(waves[0]!.z).toBe(17.25);

    // Once a slot expires (>= 6.80s), emitReveal reuses the expired slot rather than evicting newer ones
    // Oldest slot is slot 1 (t=12); at t = 12 + ANCIENT_REVEAL_EXPIRE_SEC (18.80), slot 1 is expired
    expect(am.emitReveal(0.0, -5.0, 12 + ANCIENT_REVEAL_EXPIRE_SEC, 'demo')).toBe(true);
    expect(waves[1]!.w).toBe(ANCIENT_DEMO_MIX);

    // Click audio cooldown (0.15s)
    expect(am.shouldPlayClickAudio(0.0)).toBe(true);
    expect(am.shouldPlayClickAudio(CLICK_AUDIO_COOLDOWN_SEC - 0.01)).toBe(false);
    expect(am.shouldPlayClickAudio(CLICK_AUDIO_COOLDOWN_SEC)).toBe(true);
    expect(am.shouldPlayClickAudio(1.0)).toBe(true);
    expect(am.shouldPlayClickAudio(1.14)).toBe(false);
    expect(am.shouldPlayClickAudio(1.16)).toBe(true);

    // Pointer guard prevents >6px swipe taps, multi-touch, and non-canvas targets
    const mockCanvas = {} as EventTarget;
    am.handlePointerDown(
      {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        clientX: 10,
        clientY: 10,
        isPrimary: true,
        target: mockCanvas,
      },
      mockCanvas,
    );
    am.handlePointerMove({
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
      clientX: 13,
      clientY: 14,
    });
    expect(
      am.consumeValidTap(
        {
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          clientX: 13,
          clientY: 14,
          target: mockCanvas,
        },
        mockCanvas,
      ).valid,
    ).toBe(true);

    am.handlePointerDown(
      {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 10,
        clientY: 10,
        isPrimary: true,
        target: mockCanvas,
      },
      mockCanvas,
    );
    am.handlePointerMove({ pointerId: 2, pointerType: 'touch', clientX: 20, clientY: 10 });
    expect(
      am.consumeValidTap(
        { pointerId: 2, pointerType: 'touch', clientX: 11, clientY: 10, target: mockCanvas },
        mockCanvas,
      ).valid,
    ).toBe(false);

    // dispose() cleans up safely and is idempotent
    water.dispose();
    water.dispose();
    expect(am.isLoaded()).toBe(false);
    expect(am.triggerClickReveal(0, -5, 25)).toBe(false);
    water.spawnWaterClickFX(0, 0, -5, water.mirrorTerrace1, 25);
  });

  it('handles prefersReduced, mobile crop/VRAM reclaim, multi-touch pointer guards, and all terrace click bounds', () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const loader = createStubAncientLoader({ naturalWidth: 2000, naturalHeight: 1000 });
    const drawnCalls: Array<{ dw: number; dh: number }> = [];

    globalThis.document = {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: (tag: string) => {
        if (tag !== 'canvas') return {};
        const canvas = {
          width: 0,
          height: 0,
          getContext: (ctxId: string) =>
            ctxId === '2d'
              ? {
                  drawImage: () => {
                    drawnCalls.push({ dw: canvas.width, dh: canvas.height });
                  },
                }
              : null,
        };
        return canvas;
      },
    } as unknown as Document;

    const state = createRuntimeState({ simTime: 4.0 });
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      state,
      isMobile: true,
      prefersReduced: true,
      ancientTextureLoaderFactory: loader.factory,
    });

    expect(water.mirrorTerrace1.refl.material.uniforms.uMotion.value).toBe(0);
    expect(water.mirrorTerrace1.refl.material.uniforms.uVogelTaps.value).toBe(5);
    expect(water.mirrorTerrace1.refl.material.uniforms.uAncientReduced.value).toBe(1);
    expect(water.ancientMirror.getMode()).toBe('tap-only');

    // Reduced motion skips entry demo, while explicit click still works after texture load
    water.ancientMirror.scheduleFirstEntryDemo();
    loader.resolveSuccess();
    vi.advanceTimersByTime(600);
    expect(drawnCalls).toEqual([{ dw: 640, dh: 347 }]);
    expect(water.ancientMirror.emitReveal(0, -2.6, 5.0, 'demo')).toBe(false);

    water.spawnWaterClickFX(0, 0.0, -5.0, water.mirrorTerrace1, 5.0, {
      revealAncient: true,
      playAudio: false,
    });
    expect(water.waterClickRings[0]!.mat.uniforms.uAlphaScale.value).toBe(0.24);
    expect(water.waterClickRings[0]!.mat.uniforms.uPoolCircle.value.z).toBe(0);

    // Terrace 2, 3, 4 click bounds
    water.spawnWaterClickFX(1, 3.6, -75.0, water.mirrorTerrace2, 5.5, { playAudio: false });
    expect(water.waterClickRings[1]!.mat.uniforms.uPoolBounds.value.toArray()).toEqual([
      -6.95, 6.95, -85.2, -67.6,
    ]);
    water.spawnWaterClickFX(1, 9.2, -140.0, water.mirrorTerrace3, 6.0, { playAudio: false });
    expect(water.waterClickRings[2]!.mat.uniforms.uPoolBounds.value.toArray()).toEqual([
      -4.12, 4.28, -161.5, -121.6,
    ]);
    water.spawnWaterClickFX(0, 16.0, -210.0, water.mirrorTerrace4, 6.5, { playAudio: false });
    expect(water.waterClickRings[3]!.mat.uniforms.uPoolCircle.value.toArray()).toEqual([
      0.0, -206.2, 21.6,
    ]);

    // Mobile 'off' mode reclaims texture & reloads on recovery
    water.setAncientMirrorMode('off');
    expect(water.ancientMirror.isLoaded()).toBe(false);
    expect(water.mirrorTerrace1.refl.material.uniforms.uAncientMap.value).toBeNull();
    water.setAncientMirrorMode('tap-only');
    expect(loader.loadedUrls).toHaveLength(2);
    loader.resolveSuccess();
    expect(water.ancientMirror.isLoaded()).toBe(true);

    // Multi-touch cancels tap cleanly
    const mockCanvas = {} as EventTarget;
    water.ancientMirror.handlePointerDown(
      {
        pointerId: 10,
        pointerType: 'touch',
        clientX: 50,
        clientY: 50,
        isPrimary: true,
        target: mockCanvas,
      },
      mockCanvas,
    );
    water.ancientMirror.handlePointerDown(
      {
        pointerId: 11,
        pointerType: 'touch',
        clientX: 80,
        clientY: 50,
        isPrimary: false,
        target: mockCanvas,
      },
      mockCanvas,
    );
    expect(
      water.ancientMirror.consumeValidTap(
        { pointerId: 10, pointerType: 'touch', clientX: 50, clientY: 50, target: mockCanvas },
        mockCanvas,
      ).valid,
    ).toBe(false);
    expect(
      water.ancientMirror.consumeValidTap(
        { pointerId: 11, pointerType: 'touch', clientX: 80, clientY: 50, target: mockCanvas },
        mockCanvas,
      ).valid,
    ).toBe(false);

    water.dispose();
  });

  it('sets uReflectorActive=0 on software WebGL and 1 on hardware WebGL to avoid black fallback water', () => {
    const hw = createMirrorWaterSystem({
      scene: new THREE.Scene(),
      loadTex: createStubLoadTex().loadTex,
      isSoftwareWebGL: false,
    });
    const sw = createMirrorWaterSystem({
      scene: new THREE.Scene(),
      loadTex: createStubLoadTex().loadTex,
      isSoftwareWebGL: true,
    });
    expect(hw.mirrorTerrace1.refl.material.uniforms.uReflectorActive.value).toBe(1.0);
    expect(sw.mirrorTerrace1.refl.material.uniforms.uReflectorActive.value).toBe(0.0);
    expect(sw.mirrorTerrace4.refl.material.uniforms.uReflectorActive.value).toBe(0.0);
    hw.dispose();
    sw.dispose();
  });

  it('aligns shoreAO across all 4 terraces, scales splash point clamps by uPixelRatio, and includes tonemapping/colorspace chunks', () => {
    const water = createMirrorWaterSystem({
      scene: new THREE.Scene(),
      loadTex: createStubLoadTex().loadTex,
    });

    const mirrorFrag = water.mirrorTerrace4.refl.material.fragmentShader;
    // Terrace 1 left curb (-3.70) & Nine-Bend Red Wall S-curve plinth (5.46 + sin(...) * 0.34)
    expect(mirrorFrag).toContain('abs(vWorldPos.x - (-3.70))');
    expect(mirrorFrag).toContain(
      '5.46 + sin(clamp((4.0 - vWorldPos.z) / 55.0, 0.0, 1.0) * 5.654867) * 0.34',
    );
    // Terrace 3 Nanyan curbs (-4.12, +4.28)
    expect(mirrorFrag).toContain('min(abs(vWorldPos.x + 4.12), abs(vWorldPos.x - 4.28))');
    // Terrace 4 Golden Hall pedestal contact AO shifted to z = -231.0
    expect(mirrorFrag).toContain('vec2(0.0, -231.0)');
    expect(mirrorFrag).not.toContain('vec2(0.0, -225.2)');

    // Click ring, spire, and splash shaders include tonemapping + colorspace chunks & DPR-scaled point bounds
    const ringFrag = water.waterClickRings[0]!.mat.fragmentShader;
    const spireFrag = (water.waterClickRings[0]!.spire.material as THREE.ShaderMaterial)
      .fragmentShader;
    const splashVert = water.waterSplashMat.vertexShader;
    const splashFrag = water.waterSplashMat.fragmentShader;

    for (const frag of [ringFrag, spireFrag, splashFrag]) {
      expect(frag).toContain('#include <tonemapping_fragment>');
      expect(frag).toContain('#include <colorspace_fragment>');
    }
    expect(splashVert).toContain('clamp(sz, 2.4 * uPixelRatio, 10.5 * uPixelRatio)');
    // Smooth ripple onset prevents abrupt Act 1 entry wave shock at age = 0
    expect(mirrorFrag).toContain('smoothstep(0.0, 0.18, age)');

    water.dispose();
  });

  it('keeps the Act 1 first-entry welcome demo ripple restrained so entry water never jolts', () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const loader = createStubAncientLoader();
    const state = createRuntimeState({ simTime: 12 });
    const water = createMirrorWaterSystem({
      scene,
      loadTex,
      state,
      isMobile: false,
      ancientTextureLoaderFactory: loader.factory,
    });

    water.ancientMirror.scheduleFirstEntryDemo();
    loader.resolveSuccess();
    vi.advanceTimersByTime(480);

    const ripples = water.mirrorTerrace1.refl.material.uniforms.uRipples.value;
    const demoRipple = ripples.find((r) => r.z === 12);
    expect(demoRipple).toBeDefined();
    expect(demoRipple!.w).toBeGreaterThan(0.25);
    expect(demoRipple!.w).toBeLessThanOrEqual(0.45);

    water.dispose();
    vi.useRealTimers();
  });

  it('shares one non-depth-resolving RT across all 4 terraces without disposing on terrace handoff, excludes FX from reflection layer, guards shader branches, and detaches scene nodes on dispose', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubLoadTex();
    const water = createMirrorWaterSystem({ scene, loadTex, isMobile: false });

    const sharedRt = water.mirrorTerrace1.refl.getRenderTarget();
    expect(water.mirrorTerrace2.refl.getRenderTarget()).toBe(sharedRt);
    expect(water.mirrorTerrace3.refl.getRenderTarget()).toBe(sharedRt);
    expect(water.mirrorTerrace4.refl.getRenderTarget()).toBe(sharedRt);
    expect(sharedRt.resolveDepthBuffer).toBe(false);
    expect(sharedRt.stencilBuffer).toBe(false);

    // Switching terraces never disposes the shared RT (zero terrace-handoff GPU stall)
    const disposeSpy = vi.spyOn(sharedRt, 'dispose');
    water.setActiveTerrace(2, -76.2);
    water.setActiveTerrace(3, -141.6);
    water.setActiveTerrace(4, -206.2);
    water.setActiveTerrace(1, 5.4);
    expect(disposeSpy).not.toHaveBeenCalled();

    // Click rings, spires, and splash particles live on REFLECTION_EXCLUDE_LAYER (1), not reflection layer 0
    expect(REFLECTION_EXCLUDE_LAYER).toBe(1);
    expect(water.waterClickRings[0]!.mesh.layers.isEnabled(REFLECTION_EXCLUDE_LAYER)).toBe(true);
    expect(water.waterClickRings[0]!.mesh.layers.isEnabled(0)).toBe(false);
    expect(water.waterClickRings[0]!.spire.layers.isEnabled(REFLECTION_EXCLUDE_LAYER)).toBe(true);

    // Fragment shader removes dead wFbm and guards nCapFine/subStone/ripple distance
    const frag = water.mirrorTerrace1.refl.material.fragmentShader;
    expect(frag).not.toContain('float wFbm(');
    expect(frag).toContain('if (fineCapGain > 0.001)');
    expect(frag).toContain('if (shallowMask > 0.001)');
    expect(frag).toContain('if (d2 > maxR * maxR) continue;');

    // dispose() removes all owned objects from scene
    expect(scene.children.length).toBeGreaterThan(0);
    water.dispose();
    expect(scene.children.length).toBe(0);
  });
});
