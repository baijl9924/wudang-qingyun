import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLEAR,
  CONVERGE,
  HIT,
  RECALL,
  SEAL,
  TERRACE4_Y,
  VIEW,
  selectMemory,
  type MemoryFlags,
  type MemoryKind,
  type MemorySelection,
  type MemoryStopRef,
} from '../../topography';
import {
  buildSummitRecallProfile,
  createSummitBeamsPhantom,
  createSummitFeishuSpirit,
  createSummitMasterPhantom,
  createSummitRecall,
  paintInk,
  type RecallMirrorWaterPort,
  type RecallStatePort,
  type RecallTerrace4PoolPort,
} from '../recall';

const STOPS: readonly MemoryStopRef[] = [
  { id: 'taizipo_wall', motifId: 'taizipo_redwall' },
  { id: 'zixiao_plaque', motifId: 'zixiao_music' },
  { id: 'golden_hall', motifId: 'jinding_dawn' },
];

function createStubRecallHarness(
  opts: {
    readonly squirrel?: boolean;
    readonly kind?: MemoryKind;
    readonly tier?: string;
    readonly prefersReduced?: boolean;
  } = {},
) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 400);
  camera.position.set(0, TERRACE4_Y + 3.25, -203.5);
  camera.lookAt(0, TERRACE4_Y + 4.15, -229.2);
  camera.updateMatrixWorld();

  const uInk: THREE.IUniform<THREE.Texture | null> = { value: null };
  const uMemory: THREE.IUniform<THREE.Vector4> = { value: new THREE.Vector4(-1, 0, 0, 1) };
  const uLanding: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2(0.0, -218.8) };

  const mirrorTerrace4: RecallTerrace4PoolPort = {
    yPos: TERRACE4_Y,
    refl: {
      material: {
        uniforms: { uInk, uMemory, uLanding },
      },
    },
  };

  const rippleCalls: Array<{ wx: number; wz: number; strength: number; nowSec: number }> = [];
  const mirrorWater: RecallMirrorWaterPort<RecallTerrace4PoolPort> = {
    mirrorTerrace4,
    triggerRipple(_target, wx, wz, strength, nowSec) {
      rippleCalls.push({ wx, wz, strength, nowSec });
    },
  };

  const state: RecallStatePort = {
    currentP: 0.85,
    entered: true,
    inspecting: null,
    inEpilogue: false,
    interludeActive: false,
    portalZooming: false,
    audioOn: true,
    beamsOpened: opts.kind === 'beams',
    masterSeen: opts.kind === 'sleeve',
  };

  const memory: MemorySelection = {
    kind: opts.kind ?? 'steps',
    squirrel: Boolean(opts.squirrel),
  };

  const playWaterDropChime = vi.fn();
  const playDaoistQing = vi.fn();
  const playSilkWindSwish = vi.fn();

  const recall = createSummitRecall({
    scene,
    state,
    camera,
    scrollCtrl: {
      getMemory: () => memory,
      getBehaviorStats: () => ({
        stops: STOPS,
        dwellByWindow: { taizipo_wall: 6 },
        unlockedWonders: opts.squirrel ? ['feishu_nanyan'] : [],
        topStopId: 'taizipo_wall',
      }),
      holding: () => false,
    },
    cloudIp: null,
    mirrorWater,
    adaptiveQuality: { getTier: () => opts.tier ?? 'high' },
    prefersReduced: opts.prefersReduced ?? false,
    playWaterDropChime,
    wudangAudio: { playDaoistQing, playSilkWindSwish },
  });

  return {
    scene,
    state,
    recall,
    uInk,
    uMemory,
    uLanding,
    rippleCalls,
    playWaterDropChime,
    playDaoistQing,
    playSilkWindSwish,
  };
}

function createMock2DContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    closePath: noop,
    stroke: noop,
    fill: noop,
    save: noop,
    restore: noop,
    setLineDash: noop,
    fillText: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;
}

function buildMockBeamsGltf(): GLTF {
  const glbScene = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ name: 'Mortise_Hardwood' }),
  );
  beam.userData = { kind: 'beam', tier: 1, dir: [1, 0], y: 1.38 };
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.4, 0.6),
    new THREE.MeshStandardMaterial({ name: 'Dougong_Crown' }),
  );
  crown.position.set(0, 2.2, 0);
  crown.userData = { kind: 'crown' };
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.5, 0.9),
    new THREE.MeshStandardMaterial({ name: 'Stone_Plinth' }),
  );
  plinth.position.set(0, 0.25, 0);
  glbScene.add(beam, crown, plinth);
  return { scene: glbScene } as unknown as GLTF;
}

function buildMockFeishuGltf(): GLTF {
  const glbScene = new THREE.Group();
  for (const name of [
    'Body_Plush',
    'Wing_Patagium_L',
    'Wing_Patagium_R',
    'Tail_Plume',
    'Daoist_Robe',
    'Wudang_Charm_Gold',
    'Eyes_Obsidian',
    'Nose_And_Whiskers',
  ]) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshStandardMaterial(),
    );
    mesh.name = name;
    glbScene.add(mesh);
  }
  return { scene: glbScene } as unknown as GLTF;
}

function buildMockMasterGltf(): GLTF {
  const glbScene = new THREE.Group();
  for (const name of ['Master_Figure', 'Master_Sashes', 'Taiji_Qi_Ribbons', 'Cliff_And_Pine']) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 3.6, 0.8),
      new THREE.MeshStandardMaterial(),
    );
    mesh.name = name;
    glbScene.add(mesh);
  }
  return { scene: glbScene } as unknown as GLTF;
}

describe('sanctuary recall — buildSummitRecallProfile (#32)', () => {
  it('sets use3DBeams and zero-tourist photography URLs across unlocked & default profiles', () => {
    const mBeams = selectMemory(
      {
        stops: STOPS,
        dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 },
        unlockedWonders: ['feishu_nanyan'],
      },
      { beamsOpened: true },
    );
    const prof = buildSummitRecallProfile(
      {
        stops: STOPS,
        dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 },
        unlockedWonders: ['feishu_nanyan'],
      },
      { beamsOpened: true },
      mBeams,
    );
    expect(prof.left.kind).toBe('beams');
    expect(prof.left.use3DBeams).toBe(true);
    expect(prof.left.url).toBe('/real_v7/prologue_mix/tianzhu.webp');
    expect(prof.right.kind).toBe('nanyan');
    expect(prof.right.url).toBe('/real_v7/photos/nanyan_dragon_hd.webp');
    expect(prof.right.uvCrop).toEqual([0.04, 0.14, 0.72, 0.76]);
    expect(prof.epigraph).toContain('十二梁');
    expect(prof.epigraph).toContain('灵鼯');

    // High passive Act 1/2 dwell must NEVER evict unlocked 3D Master / Taiji phantoms!
    const mMasterTaiji = selectMemory(
      {
        stops: STOPS,
        dwellByWindow: { taiji_master: 45, taizipo_wall: 40, zixiao_plaque: 50 },
        unlockedWonders: ['taiji_cloud', 'feishu_nanyan'],
      },
      { masterSeen: true },
    );
    const profMT = buildSummitRecallProfile(
      {
        stops: STOPS,
        dwellByWindow: { taiji_master: 45, taizipo_wall: 40, zixiao_plaque: 50 },
        unlockedWonders: ['taiji_cloud', 'feishu_nanyan'],
      },
      { masterSeen: true },
      mMasterTaiji,
    );
    expect(profMT.left.kind).toBe('sleeve');
    expect(profMT.left.use3DMaster).toBe(true);
    expect(profMT.right.kind).toBe('cloud');
    expect(profMT.right.use3DTaiji).toBe(true);
    expect(profMT.squirrel).toBe(true);

    const mCloudOnly = selectMemory(
      { stops: STOPS, dwellByWindow: {}, unlockedWonders: ['taiji_cloud'] },
      {},
    );
    const profCloud = buildSummitRecallProfile(
      { stops: STOPS, dwellByWindow: {}, unlockedWonders: ['taiji_cloud'] },
      {},
      mCloudOnly,
    );
    expect(profCloud.left.kind).toBe('cloud');
    expect(profCloud.left.use3DTaiji).toBe(true);

    const mDefault = selectMemory({ stops: STOPS, dwellByWindow: {}, unlockedWonders: [] }, {});
    const profDef = buildSummitRecallProfile(
      { stops: STOPS, dwellByWindow: {}, unlockedWonders: [] },
      {},
      mDefault,
    );
    expect(profDef.left.kind).toBe('steps');
    expect(profDef.left.url).toBe('/real_v7/prologue_mix/anime-mirror.webp');
    expect(profDef.left.use3DBeams).toBeUndefined();
    expect(profDef.left.uvCrop).toBeUndefined();
    expect(profDef.right.kind).toBe('cloudsea');
    expect(profDef.right.url).toBe('/real_v7/official/yunwai_qingdu_cloudsea.webp');
  });

  const cases: ReadonlyArray<{
    readonly kind: MemoryKind;
    readonly flags: MemoryFlags;
    readonly dwell: Record<string, number>;
    readonly wonders: string[];
    readonly expectedPhrase: string;
    readonly expectedUrl: string;
    readonly expect3DBeams?: boolean;
    readonly expect3DMaster?: boolean;
    readonly expect3DTaiji?: boolean;
  }> = [
    {
      kind: 'beams',
      flags: { beamsOpened: true },
      dwell: { twelve_beams: 9 },
      wonders: [],
      expectedPhrase: '十二梁',
      expectedUrl: '/real_v7/prologue_mix/tianzhu.webp',
      expect3DBeams: true,
    },
    {
      kind: 'sleeve',
      flags: { masterSeen: true },
      dwell: { taiji_master: 10 },
      wonders: [],
      expectedPhrase: '孤崖太极势',
      expectedUrl: '/real_v7/prologue_mix/anime-master.webp',
      expect3DMaster: true,
    },
    {
      kind: 'cloud',
      flags: {},
      dwell: { taiji_cloud: 8 },
      wonders: ['taiji_cloud'],
      expectedPhrase: '紫霄云幕',
      expectedUrl: '/real_v7/prologue_mix/zixiao.webp',
      expect3DTaiji: true,
    },
    {
      kind: 'wall',
      flags: {},
      dwell: { taizipo_wall: 7 },
      wonders: [],
      expectedPhrase: '九曲丹墙',
      expectedUrl: '/real_v7/prologue_mix/anime-peaks.webp',
    },
    {
      kind: 'roof',
      flags: {},
      dwell: { zixiao_plaque: 11 },
      wonders: [],
      expectedPhrase: '紫霄重檐',
      expectedUrl: '/gallery_real/zixiao_2025_a.webp',
    },
    {
      kind: 'steps',
      flags: {},
      dwell: {},
      wonders: [],
      expectedPhrase: '天柱破晓',
      expectedUrl: '/real_v7/prologue_mix/anime-mirror.webp',
    },
  ];

  for (const c of cases) {
    for (const squirrel of [false, true] as const) {
      it(`builds distinct zero-tourist dual-wing profile for kind="${c.kind}" with squirrel=${String(squirrel)}`, () => {
        const wonders = squirrel ? [...c.wonders, 'feishu_nanyan'] : c.wonders;
        const prof = buildSummitRecallProfile(
          { stops: STOPS, dwellByWindow: c.dwell, unlockedWonders: wonders },
          c.flags,
          { kind: c.kind, squirrel },
        );
        expect(prof.left.kind).toBe(c.kind);
        expect(prof.right.kind).not.toBe(prof.left.kind);
        expect(prof.squirrel).toBe(squirrel);
        expect(prof.key).toBe(`${c.kind}|${prof.right.kind}|${squirrel ? '1' : '0'}`);
        expect(prof.left.url).toBe(c.expectedUrl);
        expect(Boolean(prof.left.use3DBeams)).toBe(Boolean(c.expect3DBeams));
        expect(Boolean(prof.left.use3DMaster)).toBe(Boolean(c.expect3DMaster));
        expect(Boolean(prof.left.use3DTaiji)).toBe(Boolean(c.expect3DTaiji));
        if (squirrel) {
          expect(prof.epigraph).toContain('灵鼯');
        } else {
          expect(prof.epigraph).toContain(c.expectedPhrase);
        }
      });
    }
  }
});

describe('sanctuary recall — createSummitRecall headless smoke (#32)', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('tracks the 85.5%–99.0% lifecycle, ripples, CONVERGE swish cue, and clean dispose()', () => {
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(() => {});

    const {
      scene,
      state,
      recall,
      uMemory,
      uLanding,
      rippleCalls,
      playWaterDropChime,
      playDaoistQing,
      playSilkWindSwish,
    } = createStubRecallHarness({ squirrel: true, kind: 'beams' });

    expect(uLanding.value.x).toBeCloseTo(0.0, 6);
    expect(uLanding.value.y).toBeCloseTo(-218.8, 6);

    const progressSteps = [
      { p: 0.85, t: 1.0 },
      { p: 0.87, t: 2.0 },
      { p: 0.89, t: 3.0 },
      { p: 0.93, t: 4.0 },
      { p: 0.97, t: 5.0 },
      { p: SEAL, t: 6.0 },
    ] as const;

    const snapshots: Array<{
      p: number;
      memory: [number, number, number, number];
      pitch: number;
      fovBoost: number;
    }> = [];

    for (const step of progressSteps) {
      state.currentP = step.p;
      recall.update(step.t);
      const pitch = recall.pitch(step.p);
      const fovBoost = recall.fovBoost(step.p);
      expect(Number.isFinite(pitch)).toBe(true);
      expect(Number.isFinite(fovBoost)).toBe(true);
      snapshots.push({
        p: step.p,
        memory: uMemory.value.toArray() as [number, number, number, number],
        pitch,
        fovBoost,
      });
    }

    // 0.85 <= VIEW (0.855): recall inactive
    expect(snapshots[0]!.memory).toEqual([-1, 0, 0, 1]);
    expect(snapshots[0]!.pitch).toBe(0);
    expect(snapshots[0]!.fovBoost).toBe(0);

    // 0.87 (VIEW < p < HIT): starfall vein active, pre-impact uMemory phase=-1
    expect(snapshots[1]!.memory[0]).toBe(-1);
    expect(snapshots[1]!.pitch).toBeGreaterThan(0);

    // 0.89 (HIT <= p < 0.948): 3 concentric ripples centered on uLanding + shockwave active
    expect(snapshots[2]!.memory[0]).toBeGreaterThan(0);
    expect(snapshots[2]!.memory[1]).toBeGreaterThan(0.4);
    expect(snapshots[2]!.pitch).toBeGreaterThan(0);
    expect(snapshots[2]!.fovBoost).toBeGreaterThan(0);
    expect(rippleCalls).toHaveLength(3);
    expect(rippleCalls[0]).toMatchObject({ wx: 0.0, wz: -218.8, strength: 1.22, nowSec: 3.0 });
    expect(rippleCalls[1]).toMatchObject({ wx: -2.8, wz: -217.3, strength: 0.74, nowSec: 3.14 });
    expect(rippleCalls[2]).toMatchObject({ wx: 2.8, wz: -217.3, strength: 0.74, nowSec: 3.18 });
    expect(playWaterDropChime).toHaveBeenCalledWith(0.0, -218.8);

    // 0.93: late shockwave near full 44m rim while converging stardust streams inward
    expect(snapshots[3]!.memory[0]).toBeGreaterThan(1.4);
    expect(snapshots[3]!.memory[1]).toBeGreaterThan(10);

    // 0.97 (>= CLEAR, past 0.948): shockwave resets cleanly, pitch & fovBoost settle to 0
    expect(snapshots[4]!.memory[0]).toBe(-1);
    expect(snapshots[4]!.pitch).toBe(0);
    expect(snapshots[4]!.fovBoost).toBe(0);

    // 0.99 === SEAL: finale clean
    expect(snapshots[5]!.memory).toEqual([-1, 0, 0, 1]);
    expect(snapshots[5]!.pitch).toBe(0);
    expect(snapshots[5]!.fovBoost).toBe(0);

    // Continuous climb starting at VIEW (0.855) triggers detach qing (0.859),
    // veil swish (0.885), and CONVERGE swish (0.922)
    playDaoistQing.mockClear();
    playSilkWindSwish.mockClear();

    state.currentP = 0.0;
    recall.update(7.0);
    state.currentP = VIEW;
    recall.update(8.0);
    state.currentP = 0.862;
    recall.update(9.0);
    expect(playDaoistQing).toHaveBeenCalledTimes(1);
    expect(playDaoistQing).toHaveBeenCalledWith({ gain: 0.18, rate: 1.48, pan: 0.1 });

    state.currentP = HIT;
    recall.update(10.0);
    state.currentP = 0.887;
    recall.update(11.0);
    expect(playSilkWindSwish).toHaveBeenCalledTimes(1);
    expect(playSilkWindSwish).toHaveBeenLastCalledWith({ pan: 0.0, intensity: 0.34 });

    state.currentP = RECALL;
    recall.update(12.0);
    state.currentP = CONVERGE;
    recall.update(13.0);
    expect(playSilkWindSwish).toHaveBeenCalledTimes(2);
    expect(playSilkWindSwish).toHaveBeenLastCalledWith({ pan: 0.0, intensity: 0.42 });

    recall.chord();
    recall.dispose();

    // All 6 3D roots cleanly removed from scene
    expect(scene.getObjectByName('SummitAnimeStarfall')).toBeUndefined();
    expect(scene.getObjectByName('SummitCurvedWaterVeils')).toBeUndefined();
    expect(scene.getObjectByName('SummitBeams3DPhantom')).toBeUndefined();
    expect(scene.getObjectByName('SummitMaster3DPhantom')).toBeUndefined();
    expect(scene.getObjectByName('SummitTaijiBagua3DPhantom')).toBeUndefined();
    expect(scene.getObjectByName('SummitFeishu3DSpirit')).toBeUndefined();
  });

  it('lazy-loads 3D Beams/Master/Feishu phantoms + procedural 3D Taiji without ?v=, lifts Feishu above parapet & keeps unlocked 3D phantoms active on saver tier', () => {
    const loadedUrls: string[] = [];
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      loadedUrls.push(url);
      if (url === '/models/twelve_beams_baked.glb' && onLoad) {
        onLoad(buildMockBeamsGltf());
      } else if (url === '/models/wudang_feishu.glb' && onLoad) {
        onLoad(buildMockFeishuGltf());
      } else if (url === '/models/wudang_taiji_master.glb' && onLoad) {
        onLoad(buildMockMasterGltf());
      }
    });

    // Medium tier: Beams + lifted Feishu load & render cleanly
    const med = createStubRecallHarness({ squirrel: true, kind: 'beams', tier: 'medium' });
    med.state.currentP = RECALL;
    med.recall.update(2.0);
    med.recall.update(2.05);

    expect(loadedUrls).toContain('/models/twelve_beams_baked.glb');
    expect(loadedUrls).toContain('/models/wudang_feishu.glb');
    expect(loadedUrls.some((u) => u.includes('?v='))).toBe(false);

    const beamsRoot = med.scene.getObjectByName('SummitBeams3DPhantom');
    const feishuRoot = med.scene.getObjectByName('SummitFeishu3DSpirit');
    expect(beamsRoot?.visible).toBe(true);
    expect(feishuRoot?.visible).toBe(true);
    // V2 Twelve Beams phantom attaches depth pre-pass meshes (renderOrder=9) + 32 stardust points
    let beamsDepthMeshes = 0;
    let beamsSparkCount = 0;
    beamsRoot?.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.renderOrder === 9) beamsDepthMeshes += 1;
      if (obj instanceof THREE.Points) {
        beamsSparkCount += obj.geometry.attributes.position?.count ?? 0;
      }
    });
    expect(beamsDepthMeshes).toBeGreaterThanOrEqual(3);
    expect(beamsSparkCount).toBe(32);
    // Feishu glider lifts cleanly above Terrace 4 stone parapet rim (y = 16.56)
    const gliderGrp = feishuRoot?.children.find((c) => c instanceof THREE.Group);
    expect(gliderGrp?.position.y ?? 0).toBeGreaterThan(17.8);

    // Advance into convergence & verify dispose cleans everything without throwing
    med.state.currentP = CONVERGE;
    med.recall.update(3.0);
    med.recall.dispose();
    expect(med.scene.children).toHaveLength(0);

    // Saver tier STILL shows unlocked hero 3D phantoms (Master + Taiji + Feishu) and never hides them
    loadedUrls.length = 0;
    const saver = createStubRecallHarness({ squirrel: true, kind: 'sleeve', tier: 'saver' });
    saver.state.currentP = RECALL;
    saver.recall.update(4.0);
    saver.recall.update(4.05);
    expect(loadedUrls).toContain('/models/wudang_taiji_master.glb');
    expect(loadedUrls).toContain('/models/wudang_feishu.glb');
    expect(saver.scene.getObjectByName('SummitMaster3DPhantom')?.visible).toBe(true);
    expect(saver.scene.getObjectByName('SummitFeishu3DSpirit')?.visible).toBe(true);
    saver.recall.dispose();

    // Procedural 3D Taiji Bagua V2 phantom renders immediately on cloud kind with zero GLB load
    loadedUrls.length = 0;
    const cloud = createStubRecallHarness({ squirrel: false, kind: 'cloud', tier: 'saver' });
    cloud.state.currentP = RECALL;
    cloud.recall.update(5.0);
    expect(loadedUrls).toHaveLength(0);
    const taijiRoot = cloud.scene.getObjectByName('SummitTaijiBagua3DPhantom');
    expect(taijiRoot?.visible).toBe(true);
    let taijiSphereMeshes = 0;
    let taijiSparkCount = 0;
    taijiRoot?.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.SphereGeometry) {
        taijiSphereMeshes += 1;
      }
      if (obj instanceof THREE.Points) {
        taijiSparkCount += obj.geometry.attributes.position?.count ?? 0;
      }
    });
    // Outer celadon-mist Fresnel sphere + 2 orbiting Yin/Yang fish-eye pearls + 28 stardust points
    expect(taijiSphereMeshes).toBe(3);
    expect(taijiSparkCount).toBe(28);
    cloud.recall.dispose();
  });

  it('paints uInk astrolabe and toggles summit-water / summit-finale cleanly at 0.960', () => {
    const bodyClasses = new Set<string>();
    const verseProps: Record<string, string> = {};
    const verseStyle = {
      opacity: '0',
      setProperty(k: string, v: string) {
        verseProps[k] = v;
      },
    };
    const verseAEl = { style: { opacity: '0' } };
    const verseBEl = { style: { opacity: '0' } };
    const noteEl = { textContent: '', style: { opacity: '0' } };
    let ariaHidden = 'true';
    const verseEl = {
      style: verseStyle,
      firstElementChild: verseAEl,
      querySelector: (sel: string) =>
        sel === '.sv-a' ? verseAEl : sel === '.sv-b' ? verseBEl : null,
      getAttribute: (name: string) => (name === 'aria-hidden' ? ariaHidden : null),
      setAttribute: (name: string, val: string) => {
        if (name === 'aria-hidden') ariaHidden = val;
      },
    };

    const mockCtx = createMock2DContext();
    globalThis.document = {
      hidden: false,
      body: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            const on = force === undefined ? !bodyClasses.has(cls) : force;
            if (on) bodyClasses.add(cls);
            else bodyClasses.delete(cls);
            return on;
          },
          remove: (...classes: string[]) => {
            for (const c of classes) bodyClasses.delete(c);
          },
        },
      },
      getElementById: (id: string) =>
        id === 'summitVerse' ? verseEl : id === 'summitNote' ? noteEl : null,
      createElement: (tag: string) =>
        tag === 'canvas'
          ? {
              width: 512,
              height: 512,
              getContext: (kind: string) => (kind === '2d' ? mockCtx : null),
            }
          : {},
    } as unknown as Document;

    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = 512;
    inkCanvas.height = 512;
    expect(() => paintInk(inkCanvas, 'beams', true)).not.toThrow();

    const { state, recall, uInk, uMemory } = createStubRecallHarness({
      squirrel: false,
      kind: 'wall',
    });

    // Mid-recall water act (89.5%)
    state.currentP = 0.895;
    recall.update(1.5);
    expect(uInk.value).not.toBeNull();
    expect(uMemory.value.z).toBeGreaterThan(0);
    expect(bodyClasses.has('summit-recall')).toBe(true);
    expect(bodyClasses.has('summit-water')).toBe(true);
    expect(bodyClasses.has('summit-finale')).toBe(false);
    expect(noteEl.textContent).toContain('九曲丹墙');

    // Just below 0.960 boundary: still summit-water
    state.currentP = 0.959;
    recall.update(2.0);
    expect(bodyClasses.has('summit-water')).toBe(true);
    expect(bodyClasses.has('summit-finale')).toBe(false);

    // At 0.960 boundary: switches cleanly to summit-finale
    state.currentP = 0.96;
    recall.update(2.5);
    expect(bodyClasses.has('summit-water')).toBe(false);
    expect(bodyClasses.has('summit-finale')).toBe(true);

    // At CLEAR (0.966): couplet still hidden until crossing past CLEAR
    state.currentP = CLEAR;
    recall.update(2.75);
    expect(verseStyle.opacity).toBe('0.000');

    // Near SEAL: couplet visible and accessible
    state.currentP = 0.985;
    recall.update(3.0);
    expect(bodyClasses.has('summit-finale')).toBe(true);
    expect(ariaHidden).toBe('false');

    recall.dispose();
    expect(uInk.value).toBeNull();
  });

  it('keeps recall Feishu spirit flying forward with inward right-turn bank, opacity-gated depth pre-pass, and DPR/tonemapped recall particles', () => {
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      if (url === '/models/twelve_beams_baked.glb' && onLoad) {
        onLoad(buildMockBeamsGltf());
      } else if (url === '/models/wudang_feishu.glb' && onLoad) {
        onLoad(buildMockFeishuGltf());
      }
    });

    const h = createStubRecallHarness({ squirrel: true, kind: 'beams', tier: 'high' });
    h.scene.fog = new THREE.FogExp2(0x162238, 0.0055);
    h.state.currentP = RECALL;
    h.recall.update(0.5);

    const feishuRoot = h.scene.getObjectByName('SummitFeishu3DSpirit') as THREE.Group;
    const starfallRoot = h.scene.getObjectByName('SummitAnimeStarfall') as THREE.Group;
    const beamsRoot = h.scene.getObjectByName('SummitBeams3DPhantom') as THREE.Group;
    expect(feishuRoot).toBeInstanceOf(THREE.Group);
    expect(starfallRoot).toBeInstanceOf(THREE.Group);
    expect(beamsRoot).toBeInstanceOf(THREE.Group);

    const gliderGrp = feishuRoot.children.find((c) => c instanceof THREE.Group) as THREE.Group;
    expect(gliderGrp).toBeDefined();

    // Sample sustained dwell at fixed progress (0.5s -> 14.0s): glider must NEVER fly tail-first!
    const prevPos = gliderGrp.position.clone();
    const vel = new THREE.Vector3();
    const facing = new THREE.Vector3();
    let forwardFrames = 0;
    for (let step = 1; step <= 260; step++) {
      const simT = 0.5 + step * 0.05;
      h.recall.update(simT);
      if (feishuRoot.visible) {
        vel.subVectors(gliderGrp.position, prevPos);
        // Skip the single wrap frame where x resets across the sky while faded out
        if (vel.lengthSq() > 1e-8 && vel.x > -2.0) {
          facing.set(0, 0, 1).applyQuaternion(gliderGrp.quaternion).normalize();
          expect(vel.dot(facing)).toBeGreaterThan(0);
          forwardFrames += 1;
        }
      }
      prevPos.copy(gliderGrp.position);
    }
    expect(forwardFrames).toBeGreaterThan(150);

    // Check bank is strictly inward (> 0) across whole right turn and peaks at curve apex (u = 0.5)
    const bodyMesh = gliderGrp.getObjectByName('Body_Plush') as THREE.Mesh;
    const bodyMat = bodyMesh.material as THREE.ShaderMaterial;
    expect(bodyMat.uniforms.uFogDensity!.value).toBeCloseTo(0.0055, 5);
    h.state.currentP = 0.904; // mid-arc u = 0.5 (re-entering after gap resets driftU to 0)
    h.recall.update(20.1);
    const midBank = bodyMat.uniforms.uBank!.value as number;
    expect(midBank).toBeGreaterThan(0.2);

    // Early (u < 0.5) and late (u > 0.5) right-turn bank both stay strictly positive and below apex
    h.state.currentP = 0.892;
    h.recall.update(22.0);
    const earlyBank = bodyMat.uniforms.uBank!.value as number;
    h.state.currentP = 0.916;
    h.recall.update(24.0);
    const lateBank = bodyMat.uniforms.uBank!.value as number;
    expect(earlyBank).toBeGreaterThan(0);
    expect(lateBank).toBeGreaterThan(0);
    expect(midBank).toBeGreaterThan(earlyBank);
    expect(midBank).toBeGreaterThan(lateBank);

    // Check depth pre-pass meshes are disabled during fade (uOpacity < 0.25) and active at peak
    h.state.currentP = 0.904;
    h.recall.update(26.0);
    const depthMeshes: THREE.Mesh[] = [];
    feishuRoot.traverse((o) => {
      if (o instanceof THREE.Mesh && o.renderOrder === 12) depthMeshes.push(o);
    });
    expect(depthMeshes.length).toBeGreaterThanOrEqual(3);
    for (const dm of depthMeshes) expect(dm.visible).toBe(true);

    // Near entry fade (p = 0.888 -> spirit visible, effOp < 0.25): depth pre-pass disabled!
    h.state.currentP = 0.888;
    h.recall.update(28.0);
    expect(feishuRoot.visible).toBe(true);
    for (const dm of depthMeshes) expect(dm.visible).toBe(false);

    // Verify all visible color ShaderMaterials across recall include tonemapping & colorspace chunks,
    // and all gl_PointSize clamps scale bounds by uPixelRatio
    const taijiHarness = createStubRecallHarness({ squirrel: false, kind: 'cloud', tier: 'high' });
    taijiHarness.state.currentP = RECALL;
    taijiHarness.recall.update(2.0);
    const taijiRoot = taijiHarness.scene.getObjectByName(
      'SummitTaijiBagua3DPhantom',
    ) as THREE.Group;

    for (const grp of [starfallRoot, feishuRoot, beamsRoot, taijiRoot]) {
      grp.traverse((obj) => {
        if (!(
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Points ||
          obj instanceof THREE.Line
        )) {
          return;
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!(m instanceof THREE.ShaderMaterial) || !m.colorWrite) continue;
          expect(m.fragmentShader).toContain('#include <tonemapping_fragment>');
          expect(m.fragmentShader).toContain('#include <colorspace_fragment>');
          if (m.vertexShader.includes('gl_PointSize')) {
            expect(m.vertexShader).toMatch(
              /gl_PointSize\s*=\s*clamp\([\s\S]*?\*\s*uPixelRatio[\s\S]*?\*\s*uPixelRatio[\s\S]*?\*\s*uPixelRatio[\s\S]*?\)/,
            );
          }
        }
      });
    }

    taijiHarness.recall.dispose();
    h.recall.dispose();
  });

  it('never disposes shared cached GLB BufferGeometries when Summit Recall disposes', () => {
    const sharedGeos: THREE.BufferGeometry[] = [];
    const spies: Array<ReturnType<typeof vi.spyOn>> = [];
    const makeTrackedGeo = () => {
      const g = new THREE.BoxGeometry(0.4, 0.4, 0.4);
      sharedGeos.push(g);
      spies.push(vi.spyOn(g, 'dispose'));
      return g;
    };

    const masterGeo = makeTrackedGeo();
    const feishuGeo = makeTrackedGeo();
    const beamsGeo = makeTrackedGeo();

    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      const g = new THREE.Group();
      if (url.includes('wudang_taiji_master')) {
        const m = new THREE.Mesh(masterGeo, new THREE.MeshStandardMaterial());
        m.name = 'Master_Figure';
        g.add(m);
      } else if (url.includes('wudang_feishu')) {
        const m = new THREE.Mesh(feishuGeo, new THREE.MeshStandardMaterial());
        m.name = 'Body_Plush';
        g.add(m);
      } else if (url.includes('twelve_beams_baked')) {
        const m = new THREE.Mesh(beamsGeo, new THREE.MeshStandardMaterial());
        m.name = 'Center_Pillar';
        g.add(m);
      }
      onLoad({ scene: g } as unknown as GLTF);
    });

    const hMaster = createStubRecallHarness({ squirrel: true, kind: 'sleeve', tier: 'high' });
    hMaster.state.currentP = RECALL;
    hMaster.recall.update(2.0);
    hMaster.recall.dispose();

    const hBeams = createStubRecallHarness({ squirrel: false, kind: 'beams', tier: 'high' });
    hBeams.state.currentP = RECALL;
    hBeams.recall.update(2.0);
    hBeams.recall.dispose();

    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
    for (const g of sharedGeos) g.dispose();
  });

  it('animates recall sparks on GPU with zero per-frame buffer uploads and frustum-culls single-sided veils', () => {
    const hTaiji = createStubRecallHarness({ squirrel: false, kind: 'cloud', tier: 'high' });
    hTaiji.state.currentP = RECALL;
    hTaiji.recall.update(1.0);

    const sparkAttrs: THREE.BufferAttribute[] = [];
    let veilCount = 0;
    hTaiji.scene.traverse((obj) => {
      if (obj instanceof THREE.Points && obj.geometry.getAttribute('aSeed')) {
        const pos = obj.geometry.getAttribute('position') as THREE.BufferAttribute;
        if (pos && pos.count <= 40) sparkAttrs.push(pos);
      }
      if (
        obj instanceof THREE.Mesh &&
        obj.parent?.name === 'SummitCurvedWaterVeils' &&
        obj.material instanceof THREE.ShaderMaterial
      ) {
        veilCount += 1;
        expect(obj.material.side).toBe(THREE.BackSide);
        expect(obj.frustumCulled).toBe(true);
        expect(obj.geometry.boundingSphere).not.toBeNull();
      }
    });
    expect(veilCount).toBe(2);
    expect(sparkAttrs.length).toBeGreaterThanOrEqual(1);

    const versionsBefore = sparkAttrs.map((a) => a.version);
    hTaiji.recall.update(1.5);
    hTaiji.recall.update(2.0);
    const versionsAfter = sparkAttrs.map((a) => a.version);
    expect(versionsAfter).toEqual(versionsBefore);

    // Starfall vein tracks gently bobbing constellation while visible (0.855..0.884), then stops uploading once hidden (> 0.884)
    hTaiji.state.currentP = 0.865;
    hTaiji.recall.update(3.0);
    let veinAttr: THREE.BufferAttribute | null = null;
    hTaiji.scene.traverse((obj) => {
      if (obj instanceof THREE.Line && obj.geometry.getAttribute('aFrac')) {
        veinAttr = obj.geometry.getAttribute('position') as THREE.BufferAttribute;
      }
    });
    expect(veinAttr).not.toBeNull();
    hTaiji.state.currentP = 0.9;
    hTaiji.recall.update(3.2);
    const veinV0 = (veinAttr as unknown as THREE.BufferAttribute).version;
    hTaiji.recall.update(3.4);
    hTaiji.recall.update(3.6);
    expect((veinAttr as unknown as THREE.BufferAttribute).version).toBe(veinV0);

    hTaiji.recall.dispose();
  });

  it('retries recall phantom GLBs after transient failures instead of latching them off for the session', () => {
    vi.useFakeTimers();
    try {
      const attempts = new Map<string, Array<(err: unknown) => void>>();
      vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(
        (url, _onLoad, _onProgress, onError) => {
          const list = attempts.get(url) ?? [];
          list.push(onError as (err: unknown) => void);
          attempts.set(url, list);
        },
      );
      const scene = new THREE.Scene();
      const beams = createSummitBeamsPhantom({ scene });
      const feishu = createSummitFeishuSpirit({ scene });
      const master = createSummitMasterPhantom({ scene });
      const drive = (): void => {
        beams.update({
          t: 1,
          p: 0.9,
          aspect: 16 / 9,
          show: true,
          wingSign: 1,
          saver: false,
          reduced: false,
        });
        feishu.update({
          t: 1,
          p: 0.9,
          aspect: 16 / 9,
          show: true,
          hasFeishu: true,
          saver: false,
          reduced: false,
        });
        master.update({
          t: 1,
          p: 0.9,
          aspect: 16 / 9,
          show: true,
          wingSign: 1,
          saver: false,
          reduced: false,
        });
      };
      const counts = (): number[] => [...attempts.values()].map((list) => list.length);
      const failAll = (round: number): void => {
        for (const list of attempts.values()) list[round]?.(new Error('transient CDN hiccup'));
      };

      drive();
      drive();
      expect(attempts.size).toBe(3);
      expect(counts()).toEqual([1, 1, 1]);

      // One transient failure must not latch loadFailed forever: bounded
      // retry with 5s then 10s backoff, mirroring ming-arch-kit.
      failAll(0);
      vi.advanceTimersByTime(4999);
      expect(counts()).toEqual([1, 1, 1]);
      vi.advanceTimersByTime(1);
      expect(counts()).toEqual([2, 2, 2]);
      failAll(1);
      vi.advanceTimersByTime(10000);
      expect(counts()).toEqual([3, 3, 3]);

      // Exhaustion enforces a 30s cooldown; re-entering the recall window
      // inside it does not re-hammer, after it a fresh cycle starts.
      failAll(2);
      drive();
      expect(counts()).toEqual([3, 3, 3]);
      vi.advanceTimersByTime(30000);
      drive();
      expect(counts()).toEqual([4, 4, 4]);

      // Dispose cancels pending retries.
      failAll(3);
      beams.dispose();
      feishu.dispose();
      master.dispose();
      vi.advanceTimersByTime(60000);
      expect(counts()).toEqual([4, 4, 4]);
    } finally {
      vi.useRealTimers();
    }
  });
});
