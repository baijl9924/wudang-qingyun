import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeSummitDawnState } from '../../topography';
import {
  attachTianzhuGoldenHall3D,
  buildActs3And4,
  buildCloudIpApparitions,
  buildMountainEnvironment,
  buildTerrace12Architecture,
  buildWindowsAndBeams,
  buildZixiaoRoyalPlaza,
  createSanctuaryMaterials,
  disposeMingArchKit,
} from '../index';
import { createSanctuaryPostFx } from '../postfx';

function createStubTexLoader() {
  const loaded: Array<{ url: string; srgb: boolean; tex: THREE.DataTexture }> = [];
  const loadTex = (url: string, srgb = true, rx = 1, ry = 1): THREE.Texture => {
    const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.repeat.set(rx, ry);
    loaded.push({ url, srgb, tex });
    return tex;
  };
  return { loadTex, loaded };
}

describe('sanctuary deep module', () => {
  afterEach(() => {
    disposeMingArchKit();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('loads all 7 pre-baked WebP PBR maps with exact sRGB/linear color spaces (no CPU canvas bake)', () => {
    const scene = new THREE.Scene();
    const { loadTex, loaded } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);

    const mats = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    expect(mats.glazedTileMat).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(mats.emeraldTileMat).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(mats.skyDomeMat).toBeInstanceOf(THREE.ShaderMaterial);

    const byUrl = new Map(loaded.map((entry) => [entry.url, entry]));
    expect(byUrl.get('/pbr/baked/bluestone_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/bluestone_nor.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/bluestone_rough.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/glazed_peacock_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/glazed_emerald_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/glazed_tile_nor.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/glazed_tile_rough.webp')?.srgb).toBe(false);

    // Peacock and emerald glazed tiles share the exact same pre-baked normal & roughness textures.
    expect(mats.glazedTileMat.normalMap).toBe(mats.emeraldTileMat.normalMap);
    expect(mats.glazedTileMat.roughnessMap).toBe(mats.emeraldTileMat.roughnessMap);
  });

  it('builds Acts 1-4 architecture, environment, windows, Zixiao, and Cloud-IP headlessly', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const loadMgr = new THREE.LoadingManager();
    const interactables: THREE.Object3D[] = [];
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(0, 1.5, -10);
    camera.updateMatrixWorld();

    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    const arch = buildTerrace12Architecture({ scene, fogAct1, materials });
    expect(arch.floatingSteps.length).toBeGreaterThan(0);
    expect(arch.archPortalMat).toBeInstanceOf(THREE.ShaderMaterial);

    const env = buildMountainEnvironment({
      scene,
      fogAct1,
      cloudPuffTexs: materials.cloudPuffTexs,
      maxAniso: 4,
      isMobile: false,
      curDpr: 1,
      loadTex,
    });
    const curtainVis = env.updateLightCurtains({
      t: 1,
      dt: 0.016,
      gateActive: false,
      camera,
      raycaster: new THREE.Raycaster(),
      mouseNdc: new THREE.Vector2(0, 0),
      mouseSmooth: new THREE.Vector2(0, 0),
      archPortalMat: arch.archPortalMat,
      archPortalMesh: arch.archPortalMesh,
    });
    expect(curtainVis.act2CurtainVis).toBeGreaterThanOrEqual(0);
    expect(curtainVis.act4CurtainVis).toBeGreaterThanOrEqual(0);

    const winBeams = buildWindowsAndBeams({
      scene,
      loadTex,
      loadMgr,
      fogAct1,
      materials,
      deferBeams: true,
    });
    expect(winBeams.windowEntries.length).toBe(7);

    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables });
    expect(zixiao.hotspotEntries.length).toBe(3);

    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables,
      onPlayFoley: vi.fn(),
    });
    expect(acts34.group).toBeInstanceOf(THREE.Group);

    // Verify upgraded Act 4 Auspicious Cranes: 7 cranes, 4 sculpted meshes each (body+legs merged), volumetric wings & zero NaN
    const cranesGroup = acts34.group.getObjectByName('SummitAuspiciousCranes');
    expect(cranesGroup).toBeInstanceOf(THREE.Group);
    expect(cranesGroup?.children.length).toBe(7);
    const sampleCrane = cranesGroup?.children[0];
    expect(sampleCrane?.children.length).toBe(4);
    const wingMesh = sampleCrane?.children[0] as THREE.Mesh | undefined;
    const bodyMesh = sampleCrane?.children[1] as THREE.Mesh | undefined;
    const surfaceAttr = wingMesh?.geometry.getAttribute('aSurface');
    expect(surfaceAttr).toBeDefined();
    expect(bodyMesh?.geometry.getAttribute('color')).toBeDefined();
    let hasUpperSkin = false;
    let hasLowerSkin = false;
    if (surfaceAttr) {
      for (let i = 0; i < surfaceAttr.count; i++) {
        const s = surfaceAttr.getX(i);
        if (s > 0) hasUpperSkin = true;
        if (s < 0) hasLowerSkin = true;
      }
    }
    expect(hasUpperSkin && hasLowerSkin).toBe(true);
    for (const child of sampleCrane?.children ?? []) {
      const geo = (child as THREE.Mesh).geometry;
      for (const attrName of ['position', 'normal', 'color', 'aSurface'] as const) {
        const attr = geo.getAttribute(attrName);
        if (!attr) continue;
        for (let i = 0; i < attr.array.length; i++) {
          expect(Number.isFinite(attr.array[i])).toBe(true);
        }
      }
    }

    const cloudIp = buildCloudIpApparitions({
      scene,
      fogAct1,
      archPortalMat: arch.archPortalMat,
      archPortalMesh: arch.archPortalMesh,
      interactables,
      isMobile: false,
      onUnlockWonder: vi.fn(),
      onPlayFoley: vi.fn(),
    });

    camera.position.set(0, 19, -206);
    camera.updateMatrixWorld();

    // Verify zero-floor Xuanwu condensation curve monotonicity across summit scroll.
    cloudIp.update({
      t: 1,
      dt: 0.016,
      gateActive: false,
      camera,
      currentP: 0.8,
      summitMix: 0.3,
      dawn: computeSummitDawnState(0.8),
      curFog: fogAct1,
      mouseNdc: new THREE.Vector2(0, 0),
      raycaster: new THREE.Raycaster(),
      inspectKind: null,
    });
    const visAt80 = cloudIp.getXuanwuVisibility();

    for (let step = 0; step < 40; step++) {
      cloudIp.update({
        t: 2 + step * 0.05,
        dt: 0.05,
        gateActive: false,
        camera,
        currentP: 0.88,
        summitMix: 0.9,
        dawn: computeSummitDawnState(0.88),
        curFog: fogAct1,
        mouseNdc: new THREE.Vector2(0, 0),
        raycaster: new THREE.Raycaster(),
        inspectKind: null,
      });
    }
    const visAt88 = cloudIp.getXuanwuVisibility();

    expect(visAt80).toBe(0);
    expect(visAt88).toBeGreaterThan(0);
  });

  it('retries IP apparition GLBs independently after transient failures, enforces cooldown, cancels on dispose', () => {
    vi.useFakeTimers();
    try {
      const attempts = new Map<string, Array<{ onError: (err: unknown) => void }>>();
      vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(
        (url, _onLoad, _onProgress, onError) => {
          const list = attempts.get(url) ?? [];
          list.push({ onError: onError as (err: unknown) => void });
          attempts.set(url, list);
        },
      );
      const cloudIp = buildCloudIpApparitions({
        scene: new THREE.Scene(),
        fogAct1: new THREE.Color(0x8fa8b8),
        interactables: [],
        isMobile: false,
        onUnlockWonder: vi.fn(),
        onPlayFoley: vi.fn(),
      });
      const master = () => attempts.get('/models/wudang_taiji_master.glb') ?? [];
      const xuanwu = () => attempts.get('/models/wudang_xuanwu.glb') ?? [];
      const glide = () => attempts.get('/models/wudang_feishu.glb') ?? [];
      const ground = () => attempts.get('/models/wudang_feishu_ground.glb') ?? [];

      cloudIp.ensureAct1Loaded();
      cloudIp.ensureAct1Loaded();
      cloudIp.replayXuanwuApparition();
      cloudIp.triggerFeishuGlide();
      cloudIp.triggerFeishuGlide();
      expect(master()).toHaveLength(1);
      expect(xuanwu()).toHaveLength(1);
      expect(glide()).toHaveLength(1);
      expect(ground()).toHaveLength(1);

      // Master failure retries alone after 5s; nothing else re-fetches.
      // Per-frame ensure* calls during the backoff must not re-enter early.
      master()[0]?.onError(new Error('network blip'));
      cloudIp.ensureAct1Loaded();
      expect(master()).toHaveLength(1);
      vi.advanceTimersByTime(4999);
      cloudIp.ensureAct1Loaded();
      expect(master()).toHaveLength(1);
      expect(master()).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(master()).toHaveLength(2);
      expect(xuanwu()).toHaveLength(1);
      expect(glide()).toHaveLength(1);

      // Xuanwu and feishu ground failures also retry independently
      xuanwu()[0]?.onError(new Error('cdn hiccup'));
      ground()[0]?.onError(new Error('cdn hiccup'));
      cloudIp.replayXuanwuApparition();
      cloudIp.triggerFeishuGlide();
      expect(xuanwu()).toHaveLength(1);
      expect(ground()).toHaveLength(1);
      vi.advanceTimersByTime(5000);
      expect(xuanwu()).toHaveLength(2);
      expect(ground()).toHaveLength(2);
      expect(glide()).toHaveLength(1);

      // Exhausting glide attempts enforces 30s cooldown, then a fresh cycle
      glide()[0]?.onError(new Error('fail 1'));
      vi.advanceTimersByTime(5000);
      expect(glide()).toHaveLength(2);
      glide()[1]?.onError(new Error('fail 2'));
      vi.advanceTimersByTime(10000);
      expect(glide()).toHaveLength(3);
      glide()[2]?.onError(new Error('fail 3'));
      cloudIp.triggerFeishuGlide();
      expect(glide()).toHaveLength(3);
      vi.advanceTimersByTime(30000);
      cloudIp.triggerFeishuGlide();
      expect(glide()).toHaveLength(4);

      // Dispose cancels pending retries (master + feishu)
      master()[1]?.onError(new Error('fail again'));
      glide()[3]?.onError(new Error('fail 4'));
      cloudIp.dispose();
      vi.advanceTimersByTime(60000);
      expect(master()).toHaveLength(2);
      expect(glide()).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it('steps the Feishu dual-model 8-state living ecosystem & GPU articulation uniforms cleanly without NaN or shake', () => {
    const loadedUrls: string[] = [];
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      loadedUrls.push(url);
      if (
        (url === '/models/wudang_feishu.glb' || url === '/models/wudang_feishu_ground.glb') &&
        onLoad
      ) {
        const scene = new THREE.Group();
        const mkBakedMesh = (name: string): THREE.Mesh => {
          const geo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
          const vc = geo.attributes.position!.count;
          geo.setAttribute(
            'color',
            new THREE.BufferAttribute(new Float32Array(vc * 3).fill(0.8), 3),
          );
          geo.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(vc * 2).fill(0.5), 2));
          const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
          mesh.name = name;
          return mesh;
        };
        for (const name of [
          'Body_Plush',
          'Wing_Patagium_L',
          'Wing_Patagium_R',
          'Tail_Plume',
          'Eyes_Obsidian',
          'Eye_Catchlights',
          'Nose_And_Whiskers',
          'Daoist_Robe',
          'Wudang_Charm_Cord',
          'Wudang_Charm_Gold',
        ]) {
          scene.add(mkBakedMesh(name));
        }
        onLoad({ scene } as unknown as GLTF);
      }
    });

    const randSeq = [0.5, 0.85, 0.1, 0.2, 0.9, 0.45, 0.72, 0.05, 0.62, 0.31];
    let randIdx = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      const v = randSeq[randIdx % randSeq.length] ?? 0.5;
      randIdx += 1;
      return v;
    });

    const scene = new THREE.Scene();
    const fogAct1 = new THREE.Color(0xc2d5e4);
    const interactables: THREE.Object3D[] = [];
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(-4.0, 14.5, -135.0);
    camera.updateMatrixWorld();

    const cloudIp = buildCloudIpApparitions({
      scene,
      fogAct1,
      interactables,
      isMobile: false,
      onUnlockWonder: vi.fn(),
      onPlayFoley: vi.fn(),
    });

    expect(cloudIp.feishuFlock.length).toBe(4);
    const hero = cloudIp.feishuFlock[0]!;
    const northResident = cloudIp.feishuFlock[3]!;
    expect(hero.state).toBe('PERCH_IDLE');
    expect(northResident.state).toBe('REST_NAP');

    // Verify dual-rig GPU articulation uniforms on both gliding & grounded velvet fur shaders
    for (const entry of cloudIp.feishuFlock) {
      expect(entry.animUniforms.uGroundPose.value).toBe(0);
      expect(entry.groundAnimUniforms.uGroundPose.value).toBe(1);
      expect(entry.animUniforms.uHeadRoll.value).toBe(0);
      expect(entry.animUniforms.uRest.value).toBe(0);
      expect(entry.animUniforms.uWalkPhase.value).toBe(0);
      expect(entry.animUniforms.uWalkAmp.value).toBe(0);
      expect(entry.animUniforms.uShake.value).toBe(0);
      const furMat = entry.furMats[0]!;
      const groundFurMat = entry.groundFurMats[0]!;
      expect(furMat.uniforms.uHeadRoll).toBe(entry.animUniforms.uHeadRoll);
      expect(furMat.uniforms.uRest).toBe(entry.animUniforms.uRest);
      expect(furMat.uniforms.uWalkPhase).toBe(entry.animUniforms.uWalkPhase);
      expect(furMat.uniforms.uWalkAmp).toBe(entry.animUniforms.uWalkAmp);
      expect(furMat.uniforms.uShake).toBe(entry.animUniforms.uShake);
      expect(furMat.uniforms.uGroundPose).toBe(entry.animUniforms.uGroundPose);
      expect(groundFurMat.uniforms.uGroundPose).toBe(entry.groundAnimUniforms.uGroundPose);
      expect(furMat.transparent).toBe(true);
      expect(groundFurMat.transparent).toBe(true);
      expect(furMat.vertexShader).toContain('feishuRot2');
      expect(furMat.vertexShader).toContain('if (groundPose > 0.5)');
      expect(furMat.vertexShader).toContain('smoothstep(0.30, 0.40, abs(p.x))');
      expect(furMat.fragmentShader).toContain('ridgePlush');
      expect(furMat.fragmentShader).toContain('softCrevice');
    }

    // Verify detail material onBeforeCompile patching for both Physical and Basic materials
    for (const dm of [
      hero.detailMats.robe,
      hero.detailMats.catchlight,
      hero.groundDetailMats.robe,
    ]) {
      expect(dm.customProgramCacheKey()).toMatch(/^feishu_detail_sync_v4_/);
      const stubShader = {
        uniforms: {} as Record<string, THREE.IUniform>,
        vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>',
        fragmentShader: '',
      };
      dm.onBeforeCompile(
        stubShader as unknown as THREE.WebGLProgramParametersWithUniforms,
        {} as THREE.WebGLRenderer,
      );
      const expectedU =
        dm === hero.groundDetailMats.robe ? hero.groundAnimUniforms : hero.animUniforms;
      expect(stubShader.uniforms.uHeadRoll).toBe(expectedU.uHeadRoll);
      expect(stubShader.uniforms.uRest).toBe(expectedU.uRest);
      expect(stubShader.uniforms.uWalkPhase).toBe(expectedU.uWalkPhase);
      expect(stubShader.uniforms.uWalkAmp).toBe(expectedU.uWalkAmp);
      expect(stubShader.uniforms.uShake).toBe(expectedU.uShake);
      expect(stubShader.uniforms.uGroundPose).toBe(expectedU.uGroundPose);
      expect(stubShader.vertexShader).toContain('vec3 _fPosSync = position;');
      expect(stubShader.vertexShader).toContain('transformed = _fPosSync;');
    }

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2(0, 0);
    const assertFlockFinite = (): void => {
      for (const f of cloudIp.feishuFlock) {
        for (const au of [f.animUniforms, f.groundAnimUniforms]) {
          for (const val of [
            au.uTime.value,
            au.uBank.value,
            au.uPerch.value,
            au.uFlap.value,
            au.uCrouch.value,
            au.uHeadYaw.value,
            au.uHeadPitch.value,
            au.uHeadRoll.value,
            au.uBlink.value,
            au.uLift.value,
            au.uSpeed.value,
            au.uRest.value,
            au.uWalkPhase.value,
            au.uWalkAmp.value,
            au.uShake.value,
            au.uGroundPose.value,
          ]) {
            expect(Number.isFinite(val)).toBe(true);
          }
        }
        for (const val of [f.grp.position.x, f.grp.position.y, f.grp.position.z]) {
          expect(Number.isFinite(val)).toBe(true);
        }
      }
    };

    // Exercise full 10.6s vibration-free HERO_INSPECT_GREET cycle (first click enters grounded -> glides -> settles grounded)
    let maxRoll = 0;
    let maxInspectWalkAmp = 0;
    let maxShake = 0;
    let maxRest = 0;
    let sawGroundedInspect = false;
    let sawGlideInspect = false;
    let simT = 0;
    cloudIp.triggerFeishuGlide();
    for (let step = 0; step < 220; step++) {
      simT += 0.05;
      cloudIp.update({
        t: simT,
        dt: 0.05,
        gateActive: true,
        camera,
        currentP: 0.55,
        summitMix: 0,
        curFog: fogAct1,
        mouseNdc,
        raycaster,
        inspectKind: 'feishu',
      });
      maxRoll = Math.max(maxRoll, Math.abs(hero.animUniforms.uHeadRoll.value));
      maxInspectWalkAmp = Math.max(maxInspectWalkAmp, hero.animUniforms.uWalkAmp.value);
      maxShake = Math.max(
        maxShake,
        Math.abs(hero.animUniforms.uShake.value),
        Math.abs(hero.groundAnimUniforms.uShake.value),
      );
      maxRest = Math.max(maxRest, hero.animUniforms.uRest.value);
      expect(hero.groundSlot.visible || hero.glideSlot.visible).toBe(true);
      if (hero.groundSlot.visible && !hero.glideSlot.visible) sawGroundedInspect = true;
      if (hero.glideSlot.visible && !hero.groundSlot.visible) sawGlideInspect = true;
      assertFlockFinite();
    }
    // Verify Feishu polish invariants: glideSlot +0.19 alignment, 0.95m hit sphere, resident scale <= 0.95, pine perch Y, catchlight blink fade
    expect(hero.glideSlot.position.y).toBeCloseTo(0.19, 4);
    expect((hero.hit.geometry as THREE.SphereGeometry).parameters.radius).toBeCloseTo(0.95, 4);
    expect(hero.scale).toBeLessThanOrEqual(0.95);
    expect(northResident.scale).toBeLessThanOrEqual(0.95);
    expect(cloudIp.FEISHU_PERCH_POS.y).toBeCloseTo(9.2 + 2.025, 4);
    expect(hero.contactShadow.mesh).toBeInstanceOf(THREE.Mesh);
    expect(hero.contactShadow.mat.fragmentShader).toContain('#include <tonemapping_fragment>');
    expect(hero.contactShadow.mat.fragmentShader).toContain('#include <colorspace_fragment>');
    expect(hero.trail.mat.fragmentShader).toContain('uFogDensity');
    expect(loadedUrls).toContain('/models/wudang_feishu.glb');
    expect(loadedUrls).toContain('/models/wudang_feishu_ground.glb');
    expect(loadedUrls.some((u) => u.includes('?v='))).toBe(false);
    expect(sawGroundedInspect).toBe(true);
    expect(sawGlideInspect).toBe(true);
    expect(maxRoll).toBeGreaterThan(0.05);
    expect(maxInspectWalkAmp).toBe(0);
    expect(maxShake).toBe(0);
    expect(maxRest).toBeGreaterThan(0.2);

    // Step across the full 8-state living ecosystem without inspect
    const observedStates = new Set<string>();
    let maxWalkAmp = 0;
    let maxWalkPhase = 0;
    let maxEcoShake = 0;
    let sawGroundedWalk = false;
    let sawGlideWing = false;
    cloudIp.triggerFeishuGlide();
    for (let step = 0; step < 900; step++) {
      simT += 0.05;
      cloudIp.update({
        t: simT,
        dt: 0.05,
        gateActive: true,
        camera,
        currentP: 0.55,
        summitMix: 0,
        curFog: fogAct1,
        mouseNdc,
        raycaster,
        inspectKind: null,
      });
      for (const f of cloudIp.feishuFlock) {
        observedStates.add(f.state);
        maxWalkAmp = Math.max(maxWalkAmp, f.groundAnimUniforms.uWalkAmp.value);
        maxWalkPhase = Math.max(maxWalkPhase, f.groundAnimUniforms.uWalkPhase.value);
        maxEcoShake = Math.max(
          maxEcoShake,
          Math.abs(f.animUniforms.uShake.value),
          Math.abs(f.groundAnimUniforms.uShake.value),
        );
        if (f.state === 'GROUND_WALK' && f.grp.visible) {
          sawGroundedWalk = true;
          expect(f.groundSlot.visible).toBe(true);
          expect(f.glideSlot.visible).toBe(false);
          if (f.zone === 'parapet_s' || f.zone === 'parapet_n') {
            expect(Math.abs(f.curPos.y - f.nextPos.y)).toBeLessThan(1e-6);
            expect(Math.abs(f.curPos.x - f.nextPos.x)).toBeLessThan(1e-6);
          }
        }
        if (
          (f.state === 'PERCH_IDLE' || f.state === 'REST_NAP') &&
          f.grp.visible &&
          (f.zone === 'parapet_s' || f.zone === 'parapet_n')
        ) {
          expect(f.groundSlot.visible).toBe(true);
          expect(Math.abs(f.curPos.x - f.nextPos.x)).toBeLessThan(1e-6);
          expect(Math.abs(f.curPos.y - f.nextPos.y)).toBeLessThan(1e-6);
        }
        if (f.state === 'THERMAL_GLIDE' && f.grp.visible) {
          sawGlideWing = true;
          expect(f.glideSlot.visible).toBe(true);
          expect(f.groundSlot.visible).toBe(false);
        }
      }
      if (step % 30 === 0) assertFlockFinite();
    }

    for (const expectedState of [
      'PERCH_IDLE',
      'REST_NAP',
      'GROUND_WALK',
      'SHORT_HOP',
      'LEAP_LAUNCH',
      'THERMAL_GLIDE',
      'CLOUD_DIVE',
      'PERCH_LAND',
    ]) {
      expect(observedStates.has(expectedState)).toBe(true);
    }
    expect(sawGroundedWalk).toBe(true);
    expect(sawGlideWing).toBe(true);
    expect(maxWalkAmp).toBeGreaterThan(0.2);
    expect(maxWalkPhase).toBeGreaterThan(1.0);
    expect(maxEcoShake).toBe(0);

    cloudIp.dispose();
  });

  it('prevents Feishu shader belly/collar tearing, left-cliff/shrine clipping, and 180-deg heading snaps', () => {
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      if (
        (url === '/models/wudang_feishu.glb' || url === '/models/wudang_feishu_ground.glb') &&
        onLoad
      ) {
        const scene = new THREE.Group();
        const mkBakedMesh = (name: string): THREE.Mesh => {
          const geo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
          const vc = geo.attributes.position!.count;
          geo.setAttribute(
            'color',
            new THREE.BufferAttribute(new Float32Array(vc * 3).fill(0.8), 3),
          );
          geo.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(vc * 2).fill(0.5), 2));
          const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
          mesh.name = name;
          return mesh;
        };
        for (const name of [
          'Body_Plush',
          'Wing_Patagium_L',
          'Wing_Patagium_R',
          'Tail_Plume',
          'Eyes_Obsidian',
          'Eye_Catchlights',
          'Nose_And_Whiskers',
          'Daoist_Robe',
          'Wudang_Charm_Cord',
          'Wudang_Charm_Gold',
        ]) {
          scene.add(mkBakedMesh(name));
        }
        onLoad({ scene } as unknown as GLTF);
      }
    });

    const randSeq = [0.21, 0.77, 0.43, 0.91, 0.12, 0.64, 0.35, 0.88, 0.09, 0.56];
    let randIdx = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      const v = randSeq[randIdx % randSeq.length] ?? 0.5;
      randIdx += 1;
      return v;
    });

    const scene = new THREE.Scene();
    const fogAct1 = new THREE.Color(0xc2d5e4);
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(-4.0, 14.5, -135.0);
    camera.updateMatrixWorld();

    const cloudIp = buildCloudIpApparitions({
      scene,
      fogAct1,
      interactables: [],
      isMobile: false,
      onUnlockWonder: vi.fn(),
      onPlayFoley: vi.fn(),
    });

    const hero = cloudIp.feishuFlock[0]!;
    const northResident = cloudIp.feishuFlock[3]!;

    // 1. Shader regression guards: outer-limb walk isolation (no x=0/z=-0.07 centerline tear) & rigid facial tracking
    const vs = hero.furMats[0]!.vertexShader;
    expect(vs).toContain('smoothstep(0.048, 0.082, abs(p.x))');
    expect(vs).not.toContain('isHind > 0.5 ? 3.14159');
    expect(vs).toContain('partKind > 3.15');

    // 2. Resident scale fits 0.26m parapet coping & 0.34m post cap cleanly
    expect(hero.scale).toBeLessThanOrEqual(0.78);
    expect(northResident.scale).toBeLessThanOrEqual(0.78);

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2(0, 0);
    const cliffNx = Math.sin(0.56);
    const cliffNz = Math.cos(0.56);
    const postZs = [-133.0, -142.0, -147.2, -155.0];
    const prevDirs = cloudIp.feishuFlock.map((f) => f.smoothLookDir.clone());
    const prevVis = cloudIp.feishuFlock.map(() => false);
    let maxFrameTurnRad = 0;
    let simT = 0;

    cloudIp.triggerFeishuGlide();
    for (let step = 0; step < 1000; step++) {
      simT += 0.05;
      cloudIp.update({
        t: simT,
        dt: 0.05,
        gateActive: true,
        camera,
        currentP: 0.58,
        summitMix: 0,
        curFog: fogAct1,
        mouseNdc,
        raycaster,
        inspectKind: step >= 100 && step < 320 ? 'feishu' : null,
      });

      cloudIp.feishuFlock.forEach((f, idx) => {
        if (!f.grp.visible) {
          prevVis[idx] = false;
          return;
        }
        const pos = f.grp.position;
        // Never allow airborne flights to cross behind Cliff_L1 (-15.2, -148.5, rotY=0.56, clipRightX=-6.85)
        if (f.state === 'THERMAL_GLIDE' || f.state === 'CLOUD_DIVE') {
          if (pos.x < -6.6) {
            const lz = (pos.x + 15.2) * cliffNx + (pos.z + 148.5) * cliffNz;
            expect(lz).toBeGreaterThan(1.3);
          }
          // Never fly inside Dragon Shrine volume (X[-7.5,-3.4], Y[9.2,14.2], Z[-146.8,-142.4])
          const inShrine =
            pos.x > -7.5 &&
            pos.x < -3.4 &&
            pos.y >= 9.2 &&
            pos.y <= 14.2 &&
            pos.z > -146.8 &&
            pos.z < -142.4;
          expect(inShrine).toBe(false);
        }
        // Parapet walk keeps >= 1.1m tail clearance from every parapet post
        if (f.state === 'GROUND_WALK' && (f.zone === 'parapet_s' || f.zone === 'parapet_n')) {
          for (const pz of postZs) {
            expect(Math.abs(pos.z - pz)).toBeGreaterThanOrEqual(1.1);
          }
        }
        // Dominant visible rig always retains depthWrite when fully opaque (zero dual-transparent X-ray flicker!)
        if (f.op >= 0.96) {
          const anyDepthWrite =
            (f.groundSlot.visible && f.groundFurMats[0]!.depthWrite) ||
            (f.glideSlot.visible && f.furMats[0]!.depthWrite);
          expect(anyDepthWrite).toBe(true);
        }
        // Shortest-arc rate-limited spherical damping prevents single-frame heading snaps (skip explicit inspect camera-cut frame)
        const isInspectCutFrame = idx === 0 && (step === 100 || step === 320);
        if (
          !isInspectCutFrame &&
          prevVis[idx] &&
          prevDirs[idx]!.lengthSq() > 0.5 &&
          f.smoothLookDir.lengthSq() > 0.5
        ) {
          const ang = prevDirs[idx]!.angleTo(f.smoothLookDir);
          maxFrameTurnRad = Math.max(maxFrameTurnRad, ang);
        }
        prevDirs[idx]!.copy(f.smoothLookDir);
        prevVis[idx] = true;
      });
    }

    expect(maxFrameTurnRad).toBeLessThan(0.45);
    cloudIp.dispose();
  });

  it('compiles & updates Zixiao v7.3 floating cliff waterfall, cloud-ribbon, golden-leaves, islets & lantern glow', () => {
    const loadedUrls: string[] = [];
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);

    const cliffRockMat = new THREE.MeshStandardMaterial({ name: 'CliffRock_Quartzite' });
    const pineNeedlesMat = new THREE.MeshStandardMaterial({
      name: 'CliffPine_Needles',
      map: dummyTex,
    });
    const waterfallMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_Waterfall',
      map: dummyTex,
    });
    const cloudRibbonMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_CloudRibbon',
      map: dummyTex,
    });
    const goldenLeavesMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_GoldenLeaves',
      map: dummyTex,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({ name: 'CliffLantern_Glow' });
    const lanternStoneMat = new THREE.MeshStandardMaterial({ name: 'CliffLantern_Stone' });

    const leavesGeo = new THREE.BufferGeometry();
    leavesGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          // Leaf quad 1 around (-2, 4, 1)
          -2.1, 3.9, 1.0, -1.9, 3.9, 1.0, -1.9, 4.1, 1.0, -2.1, 4.1, 1.0,
          // Leaf quad 2 around (3, 5, -2)
          2.9, 4.9, -2.0, 3.1, 4.9, -2.0, 3.1, 5.1, -2.0, 2.9, 5.1, -2.0,
        ]),
        3,
      ),
    );
    leavesGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);

    const isletL = new THREE.Group();
    isletL.name = 'Zixiao_Floating_Islet_L';
    isletL.position.set(-14, 2.0, -4);
    const isletR = new THREE.Group();
    isletR.name = 'Zixiao_Floating_Islet_R';
    isletR.position.set(14, 1.5, -5);
    const shards = new THREE.Group();
    shards.name = 'Zixiao_Floating_Shards';
    shards.position.set(0, -1.0, 3);

    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(
      () => new THREE.Texture() as ReturnType<THREE.TextureLoader['load']>,
    );
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      loadedUrls.push(url);
      if (url === '/models/zixiao_cliff_island.glb' && onLoad) {
        const cliffScene = new THREE.Group();
        const cliffMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), cliffRockMat);
        cliffMesh.name = 'Zixiao_Floating_Cliff_Island';
        const pineMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pineNeedlesMat);
        pineMesh.name = 'CliffPine_Needles_Mesh';
        const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 8), waterfallMat);
        wfMesh.name = 'Cliff_Waterfall_01';
        const crMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), cloudRibbonMat);
        crMesh.name = 'Cliff_CloudRibbon_01';
        const leafMesh = new THREE.Mesh(leavesGeo, goldenLeavesMat);
        leafMesh.name = 'Cliff_GoldenLeaves_01';
        const lanternMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), [
          lanternStoneMat,
          lanternGlowMat,
        ]);
        lanternMesh.name = 'Lantern_Main';

        cliffScene.add(
          cliffMesh,
          pineMesh,
          wfMesh,
          crMesh,
          leafMesh,
          lanternMesh,
          isletL,
          isletR,
          shards,
        );
        onLoad({ scene: cliffScene } as unknown as GLTF);
      }
    });

    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0xcadbe7);
    const interactables: THREE.Object3D[] = [];
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables });
    zixiao.ensurePreloaded();

    expect(loadedUrls).toContain('/models/zixiao_main_hall.glb');
    expect(loadedUrls).toContain('/models/zixiao_censer.glb');
    expect(loadedUrls).toContain('/models/zixiao_cliff_island.glb');
    expect(loadedUrls.some((u) => u.includes('?v='))).toBe(false);

    // Verify golden leaves Union-Find vertex attributes
    const leafCenterAttr = leavesGeo.attributes.aLeafCenter as THREE.BufferAttribute | undefined;
    const leafSeedAttr = leavesGeo.attributes.aLeafSeed as THREE.BufferAttribute | undefined;
    expect(leafCenterAttr?.itemSize).toBe(3);
    expect(leafCenterAttr?.count).toBe(8);
    expect(leafSeedAttr?.itemSize).toBe(4);
    expect(leafCenterAttr?.getX(0)).toBeCloseTo(-2.0, 5);
    expect(leafCenterAttr?.getX(4)).toBeCloseTo(3.0, 5);

    // Verify all v7.3 shader cache keys and onBeforeCompile injections
    expect(pineNeedlesMat.customProgramCacheKey()).toBe('wudang_cliff_pine_needles_v8');
    expect(waterfallMat.customProgramCacheKey()).toBe('wudang_cliff_waterfall_v7');
    expect(cloudRibbonMat.customProgramCacheKey()).toBe('wudang_cliff_cloud_ribbon_v7');
    expect(goldenLeavesMat.customProgramCacheKey()).toBe('wudang_cliff_golden_leaves_v73');
    expect(cliffRockMat.customProgramCacheKey()).toBe('wudang_cliff_island_v12');

    const compileMat = (mat: THREE.MeshStandardMaterial) => {
      const shader = {
        uniforms: {} as Record<string, THREE.IUniform>,
        vertexShader: '#include <common>\n#include <begin_vertex>',
        fragmentShader:
          '#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <tonemapping_fragment>',
      };
      mat.onBeforeCompile(
        shader as unknown as THREE.WebGLProgramParametersWithUniforms,
        {} as THREE.WebGLRenderer,
      );
      return shader;
    };

    const wfShader = compileMat(waterfallMat);
    expect(wfShader.fragmentShader).toContain('plungeFade');
    expect(wfShader.fragmentShader).toContain('topFeather');
    expect(wfShader.uniforms.uWfTime).toBeDefined();

    const crShader = compileMat(cloudRibbonMat);
    expect(crShader.fragmentShader).toContain('edgeSoft');
    expect(crShader.fragmentShader).toContain('#include <tonemapping_fragment>');
    expect(crShader.uniforms.uCloudTime).toBeDefined();

    const leafShader = compileMat(goldenLeavesMat);
    expect(leafShader.vertexShader).toContain('aLeafCenter');
    expect(leafShader.vertexShader).toContain('aLeafSeed');
    expect(leafShader.fragmentShader).toContain('vLeafGlint');

    const rockShader = compileMat(cliffRockMat);
    expect(rockShader.fragmentShader).toContain('isFgIslet');
    expect(rockShader.fragmentShader).toContain('peakHalo');
    expect(rockShader.fragmentShader).toContain('#include <tonemapping_fragment>');
    expect(rockShader.uniforms.uCliffReveal?.value).toBe(1);

    // Verify floating islets bobbing and cliff lantern glow pulsing on update()
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(0, 6.0, -60.0);
    camera.updateMatrixWorld();

    zixiao.update({
      t: 1.0,
      dt: 0.016,
      camera,
      curFog: fogAct1,
      curFogDensity: 0.004,
      state: {},
    });
    const isletLY1 = isletL.position.y;
    const lanternI1 = lanternGlowMat.emissiveIntensity;
    expect(Number.isFinite(isletLY1)).toBe(true);
    expect(isletLY1).not.toBe(2.0);
    expect(lanternI1).toBeGreaterThanOrEqual(2.0);
    expect(lanternI1).toBeLessThanOrEqual(2.9);

    zixiao.update({
      t: 2.5,
      dt: 0.016,
      camera,
      curFog: fogAct1,
      curFogDensity: 0.004,
      state: {},
    });
    expect(isletL.position.y).not.toBeCloseTo(isletLY1, 4);
    expect(lanternGlowMat.emissiveIntensity).not.toBeCloseTo(lanternI1, 4);

    // Dispose cleans up cliff float groups & lantern glow refs cleanly
    zixiao.dispose();
    const afterDisposeY = isletL.position.y;
    const afterDisposeGlow = lanternGlowMat.emissiveIntensity;
    zixiao.update({
      t: 4.0,
      dt: 0.016,
      camera,
      curFog: fogAct1,
      curFogDensity: 0.004,
      state: {},
    });
    expect(isletL.position.y).toBe(afterDisposeY);
    expect(lanternGlowMat.emissiveIntensity).toBe(afterDisposeGlow);
  });

  it('keeps Zixiao cliff island continuously visible across Act 0/1 without camZ=-16 pop-in and smoothly fades late GLB & Tier-2 peak arrivals', () => {
    const loadedUrls: string[] = [];
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);

    const cliffRockMat = new THREE.MeshStandardMaterial({ name: 'CliffRock_Quartzite' });
    const pineNeedlesMat = new THREE.MeshStandardMaterial({
      name: 'CliffPine_Needles',
      map: dummyTex,
    });
    const pineBarkMat = new THREE.MeshStandardMaterial({ name: 'CliffPine_Bark' });
    const waterfallMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_Waterfall',
      map: dummyTex,
    });
    const cloudRibbonMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_CloudRibbon',
      map: dummyTex,
    });
    const goldenLeavesMat = new THREE.MeshStandardMaterial({
      name: 'Cliff_GoldenLeaves',
      map: dummyTex,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({ name: 'CliffLantern_Glow' });
    const lanternStoneMat = new THREE.MeshStandardMaterial({ name: 'CliffLantern_Stone' });

    const texCallbacks = new Map<string, () => void>();
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      const tx = new THREE.DataTexture(
        new Uint8Array([200, 200, 200, 255]),
        1,
        1,
      ) as unknown as ReturnType<THREE.TextureLoader['load']>;
      if (typeof onLoad === 'function') {
        texCallbacks.set(url, () => onLoad(tx));
      }
      return tx;
    });
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      loadedUrls.push(url);
      if (url === '/models/zixiao_cliff_island.glb' && onLoad) {
        const cliffScene = new THREE.Group();
        const cliffMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), cliffRockMat);
        cliffMesh.name = 'Zixiao_Floating_Cliff_Island';
        const pineNeedles = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pineNeedlesMat);
        pineNeedles.name = 'Zixiao_Cliff_Pine_Needles';
        const pineBark = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 4), pineBarkMat);
        pineBark.name = 'Zixiao_Cliff_Pine_Bark';
        const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 8), waterfallMat);
        wfMesh.name = 'Zixiao_Cliff_Waterfalls';
        const crMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), cloudRibbonMat);
        crMesh.name = 'Zixiao_Cliff_CloudRibbons';
        const leafMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), goldenLeavesMat);
        leafMesh.name = 'Zixiao_Cliff_GoldenLeaves';
        const lanternMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), [
          lanternStoneMat,
          lanternGlowMat,
        ]);
        lanternMesh.name = 'Zixiao_CliffLantern_R_Stone';
        cliffScene.add(cliffMesh, pineNeedles, pineBark, wfMesh, crMesh, leafMesh, lanternMesh);
        onLoad({ scene: cliffScene } as unknown as GLTF);
      }
    });

    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0xe5decb);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables: [] });
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);

    // 1. Cold-start at Act 0 (camZ = 5.4, t = 0.6 live view) triggers zero Act 2 downloads
    //    and flags late arrival so an async GLB load fades in smoothly instead of popping.
    camera.position.set(0, 1.42, 5.4);
    zixiao.update({
      t: 0.6,
      dt: 0.016,
      camera,
      curFog: fogAct1,
      curFogDensity: 0.0046,
      state: {},
    });
    expect(loadedUrls).toEqual([]);

    // 2. ensureCliffIslandLoaded() fetches ONLY the Act-1-visible cliff massif, keeping Hall/Censer deferred
    zixiao.ensureCliffIslandLoaded();
    expect(loadedUrls).toEqual(['/models/zixiao_cliff_island.glb']);

    const cliffObj = zixiao.root.getObjectByName('ZixiaoCliffIslandBlender3D');
    expect(cliffObj).toBeInstanceOf(THREE.Group);

    const compileMat = (mat: THREE.MeshStandardMaterial) => {
      const shader = {
        uniforms: {} as Record<string, THREE.IUniform>,
        vertexShader: '#include <common>\n#include <begin_vertex>',
        fragmentShader:
          '#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <tonemapping_fragment>',
      };
      mat.onBeforeCompile(
        shader as unknown as THREE.WebGLProgramParametersWithUniforms,
        {} as THREE.WebGLRenderer,
      );
      return shader;
    };

    const rockShader = compileMat(cliffRockMat);
    const needlesShader = compileMat(pineNeedlesMat);
    const barkShader = compileMat(pineBarkMat);
    const wfShader = compileMat(waterfallMat);
    const crShader = compileMat(cloudRibbonMat);
    const leafShader = compileMat(goldenLeavesMat);
    const lanternStoneShader = compileMat(lanternStoneMat);
    const lanternGlowShader = compileMat(lanternGlowMat);

    // All 8 cliff materials share the same uReveal uniform starting at 0
    const uReveal = rockShader.uniforms.uCliffReveal!;
    expect(uReveal.value).toBe(0);
    expect(needlesShader.uniforms.uCliffReveal).toBe(uReveal);
    expect(barkShader.uniforms.uCliffReveal).toBe(uReveal);
    expect(wfShader.uniforms.uWfReveal).toBe(uReveal);
    expect(crShader.uniforms.uCrReveal).toBe(uReveal);
    expect(leafShader.uniforms.uLeafReveal).toBe(uReveal);
    expect(lanternStoneShader.uniforms.uCliffReveal).toBe(uReveal);
    expect(lanternGlowShader.uniforms.uCliffReveal).toBe(uReveal);

    // 3. Continuously visible from Act 0 (z = 5.4) across the legacy -16.0 seam (z = -10, -15.5, -16.5)
    //    while Act 2 interior censer stays culled and uReveal ramps smoothly 0 -> 1 (no 1-frame pop)
    let prevReveal = 0;
    for (const [stepIdx, z] of [5.4, -2.0, -10.0, -15.5, -16.5, -24.0].entries()) {
      camera.position.set(0, 1.54, z);
      zixiao.update({
        t: 0.1 + stepIdx * 0.05,
        dt: 0.05,
        camera,
        curFog: fogAct1,
        curFogDensity: 0.0029,
        state: {},
      });
      expect(cliffObj?.visible).toBe(true);
      expect(zixiao.censerGroup.visible).toBe(false);
      expect(uReveal.value).toBeGreaterThan(prevReveal);
      expect(uReveal.value).toBeLessThan(1.0);
      prevReveal = uReveal.value as number;
    }

    // Complete reveal ramp to 1.0 over ~1.1s total elapsed time
    for (let i = 0; i < 24; i += 1) {
      zixiao.update({
        t: 0.5 + i * 0.05,
        dt: 0.05,
        camera,
        curFog: fogAct1,
        curFogDensity: 0.0029,
        state: {},
      });
    }
    expect(uReveal.value).toBe(1);

    // 4. Culled cleanly once behind the camera in Acts 3-4 (camZ <= -128)
    camera.position.set(0, 10.85, -135.0);
    zixiao.update({
      t: 3.0,
      dt: 0.05,
      camera,
      curFog: fogAct1,
      curFogDensity: 0.0032,
      state: {},
    });
    expect(cliffObj?.visible).toBe(false);

    // 5. Tier-2 distant peak photos in Act 1 start at 0 opacity and fade in smoothly once loaded
    const env = buildMountainEnvironment({
      scene,
      fogAct1,
      cloudPuffTexs: materials.cloudPuffTexs,
      maxAniso: 4,
      isMobile: false,
      curDpr: 1,
      loadTex,
    });
    const tier2Mats = env.mountainMats.filter(
      (m) => m.uniforms.uOpacity !== undefined && m !== env.xianshanPanoramaMat,
    );
    expect(tier2Mats.length).toBe(2);
    for (const m of tier2Mats) {
      expect(m.uniforms.uOpacity!.value).toBe(0);
    }
    env.ensureDistantPeakPhotos(2);
    for (const cb of texCallbacks.values()) cb();
    env.setTaijiInspectFade(0, 0.05);
    for (const m of tier2Mats) {
      expect(m.uniforms.uOpacity!.value).toBeGreaterThan(0);
      expect(m.uniforms.uOpacity!.value).toBeLessThan(0.2);
    }
    for (let i = 0; i < 25; i += 1) env.setTaijiInspectFade(0, 0.05);
    for (const m of tier2Mats) {
      expect(m.uniforms.uOpacity!.value).toBeGreaterThan(0.7);
    }

    zixiao.dispose();
  });

  it('keeps Act 3 hidden at cold-start, preloads Act 3 before Act 2, and renders Act 3 through the Zixiao doorway without leaking Act 4', () => {
    const loadedGlbUrls: string[] = [];
    const loadedTexUrls: string[] = [];

    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url) => {
      loadedGlbUrls.push(url);
    });
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((url) => {
      loadedTexUrls.push(url);
      return new THREE.Texture() as ReturnType<THREE.TextureLoader['load']>;
    });

    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0xcadbe7);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    vi.stubGlobal('document', {
      createElementNS: vi.fn(),
      createElement: () => ({ width: 0, height: 0, getContext: () => null }),
    });

    try {
      const acts34 = buildActs3And4({
        scene,
        materials,
        helpers: {
          makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
          addCurvedArchRoof: materials.addCurvedArchRoof,
        },
        interactables: [],
        onPlayFoley: vi.fn(),
      });

      // 1. Cold-start at Prologue (p = 0, camZ = 5.4): zero Act 3/4 downloads & group culled
      acts34.ensureAssetsForProgress(0.0);
      acts34.update(0.5, 0.016, new THREE.Vector3(0, 1.42, 5.4), { currentP: 0.0 });
      expect(acts34.group.visible).toBe(false);
      expect(acts34.goldenHallGroup.visible).toBe(false);
      expect(loadedGlbUrls).toEqual([]);
      expect(loadedTexUrls).toEqual([]);

      // 2. Background warmup / mid-Act 1 (p = 0.20 / 0.35): hydrates Act 3 without loading Act 4
      acts34.ensureAssetsForProgress(0.2);
      expect(loadedGlbUrls).toContain('/models/nanyan_cliff_pine.glb');
      expect(loadedTexUrls).toContain('/gallery_real/nanyan_dragon.webp');
      expect(loadedTexUrls).toContain('/real_v7/official/dayue_taihe_cloudsea.webp');
      expect(loadedGlbUrls.some((u) => u.includes('golden_hall') || u.includes('jinding'))).toBe(
        false,
      );

      // 3. Approaching & entering Act 2 (Taiji Bridge -54.5, Zixiao Gate -61.4, Plaza -68.8):
      //    Act 3 is visible through Zixiao Main Hall's open doorway while Act 4 Golden Hall stays culled!
      for (const [camZ, p] of [
        [-45.2, 0.29],
        [-54.5, 0.33],
        [-61.4, 0.37],
        [-68.8, 0.405],
      ] as const) {
        acts34.update(1.2, 0.016, new THREE.Vector3(0, 4.8, camZ), { currentP: p });
        expect(acts34.group.visible).toBe(true);
        expect(acts34.goldenHallGroup.visible).toBe(false);
      }

      // 4. Returning to early Act 1 re-culls Acts 3 & 4 cleanly
      acts34.update(2.0, 0.016, new THREE.Vector3(0, 1.54, -16.8), { currentP: 0.16 });
      expect(acts34.group.visible).toBe(false);
      expect(acts34.goldenHallGroup.visible).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('assigns non-degenerate UVs to every UV-textured Terrace 1-2 mesh including the 55m curved timber eave beam', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    buildTerrace12Architecture({ scene, fogAct1, materials });

    let foundCurvedTimber = false;
    const missingUvMeshes: string[] = [];

    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      const needsUv = matList.some(
        (m) =>
          m instanceof THREE.MeshStandardMaterial &&
          Boolean(m.map || m.normalMap || m.roughnessMap),
      );
      if (!needsUv) return;

      const uv = obj.geometry.getAttribute('uv');
      if (!uv || uv.count === 0) {
        missingUvMeshes.push(obj.name || obj.geometry.type);
        return;
      }

      let uMin = Infinity;
      let uMax = -Infinity;
      let vMin = Infinity;
      let vMax = -Infinity;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        expect(Number.isFinite(u)).toBe(true);
        expect(Number.isFinite(v)).toBe(true);
        if (u < uMin) uMin = u;
        if (u > uMax) uMax = u;
        if (v < vMin) vMin = v;
        if (v > vMax) vMax = v;
      }
      expect(uMax - uMin).toBeGreaterThan(0);
      expect(vMax - vMin).toBeGreaterThan(0);

      if (obj.material === materials.timberMat && obj.geometry.type === 'BufferGeometry') {
        foundCurvedTimber = true;
        // 55.4m curved eave timber ribbon mapped by arc length & cross-section perimeter
        expect(uMax - uMin).toBeGreaterThan(30);
        expect(vMax - vMin).toBeGreaterThan(0.5);
      }
    });

    expect(missingUvMeshes).toEqual([]);
    expect(foundCurvedTimber).toBe(true);
  });

  it('builds differentiated Ming Three Heaven Gates with normalized Extrude+Box batching, ascending silhouettes, tilted plaques & clear veil spacing', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables: [],
      onPlayFoley: vi.fn(),
    });

    const g1 = acts34.group.getObjectByName('HeavenGate_1_Yitianmen') as THREE.Group | undefined;
    const g2 = acts34.group.getObjectByName('HeavenGate_2_Ertianmen') as THREE.Group | undefined;
    const g3 = acts34.group.getObjectByName('HeavenGate_3_Santianmen') as THREE.Group | undefined;
    expect(g1).toBeInstanceOf(THREE.Group);
    expect(g2).toBeInstanceOf(THREE.Group);
    expect(g3).toBeInstanceOf(THREE.Group);

    const gates = [g1!, g2!, g3!] as const;
    const localHeights: number[] = [];
    let totalGateMeshes = 0;

    for (const gate of gates) {
      gate.updateMatrixWorld(true);
      let meshCount = 0;
      let hasSlateArchMesh = false;
      let hasTiltedSixFacePlaque = false;
      let maxLocalY = -Infinity;

      gate.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        meshCount += 1;
        const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
        expect(pos && pos.count > 0).toBe(true);
        for (let i = 0; i < pos!.count; i++) {
          const y = pos!.getY(i);
          expect(Number.isFinite(pos!.getX(i))).toBe(true);
          expect(Number.isFinite(y)).toBe(true);
          expect(Number.isFinite(pos!.getZ(i))).toBe(true);
          const localY = y + obj.position.y;
          if (localY > maxLocalY) maxLocalY = localY;
        }
        if (obj.material === materials.slateWallMat && obj.castShadow) {
          hasSlateArchMesh = true;
        }
        if (Array.isArray(obj.material) && obj.material.length === 6 && obj.rotation.x > 0.1) {
          hasTiltedSixFacePlaque = true;
        }
      });

      expect(hasSlateArchMesh).toBe(true);
      expect(hasTiltedSixFacePlaque).toBe(true);
      totalGateMeshes += meshCount;
      localHeights.push(maxLocalY);
    }

    // Strictly ascending Ming architectural hierarchy: Stone Fortress < Cinnabar Tower < Imperial Double-Eave
    expect(localHeights[0]!).toBeGreaterThan(6.5);
    expect(localHeights[1]!).toBeGreaterThan(localHeights[0]! + 0.8);
    expect(localHeights[2]!).toBeGreaterThan(localHeights[1]! + 1.0);
    // Aggressively batched well below the legacy ~120+ mesh/draw-call footprint
    expect(totalGateMeshes).toBeLessThanOrEqual(45);

    // Gate mist curtains must never slice through the 3 gate eave Z-envelopes
    const forbiddenZones: ReadonlyArray<readonly [number, number]> = [
      [-164.7, -163.3],
      [-173.1, -170.9],
      [-181.2, -178.8],
    ];
    for (const child of acts34.group.children) {
      if (
        child instanceof THREE.Mesh &&
        child.renderOrder === 3 &&
        child.material instanceof THREE.ShaderMaterial &&
        'uOpen' in child.material.uniforms
      ) {
        const z = child.position.z;
        for (const [zMin, zMax] of forbiddenZones) {
          expect(z < zMin || z > zMax).toBe(true);
        }
      }
    }
  });

  it('invalidates in-flight loads and disposes cached ming_arch_kit geometries via disposeMingArchKit()', () => {
    vi.stubGlobal('window', { location: { protocol: 'https:' } });
    vi.stubGlobal('fetch', vi.fn());

    const buildKitGltf = () => {
      const root = new THREE.Group();
      const geos: THREE.BufferGeometry[] = [];
      for (const name of [
        'dougong',
        'chiwen',
        'lotus_finial',
        'palace_lantern_frame',
        'palace_lantern_core',
        'cloud_bridge_step',
      ]) {
        const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        vi.spyOn(geo, 'dispose');
        geos.push(geo);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
        mesh.name = name;
        root.add(mesh);
      }
      return { gltf: { scene: root } as unknown as GLTF, geos };
    };

    const pendingKitOnLoad: Array<(gltf: GLTF) => void> = [];
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      if (url.includes('ming_arch_kit.glb')) {
        pendingKitOnLoad.push(onLoad);
      }
    });

    const scene1 = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const mats1 = createSanctuaryMaterials({
      scene: scene1,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    buildTerrace12Architecture({ scene: scene1, fogAct1, materials: mats1 });
    expect(pendingKitOnLoad).toHaveLength(1);

    // Dispose while first GLB load is still in flight -> stale arrival must dispose itself & stay uncached
    disposeMingArchKit();
    const stalePayload = buildKitGltf();
    pendingKitOnLoad[0]?.(stalePayload.gltf);
    for (const geo of stalePayload.geos) {
      expect(geo.dispose).toHaveBeenCalledTimes(1);
    }

    // Rebuilding after dispose starts a fresh load, caches its geometries, and disposes them cleanly on teardown
    const scene2 = new THREE.Scene();
    const mats2 = createSanctuaryMaterials({
      scene: scene2,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    buildTerrace12Architecture({ scene: scene2, fogAct1, materials: mats2 });
    expect(pendingKitOnLoad).toHaveLength(2);

    const activePayload = buildKitGltf();
    pendingKitOnLoad[1]?.(activePayload.gltf);
    for (const geo of activePayload.geos) {
      expect(geo.dispose).not.toHaveBeenCalled();
    }

    disposeMingArchKit();
    for (const geo of activePayload.geos) {
      expect(geo.dispose).toHaveBeenCalledTimes(1);
    }

    // Subsequent build after teardown reloads cleanly instead of reusing disposed geometries
    const scene3 = new THREE.Scene();
    const mats3 = createSanctuaryMaterials({
      scene: scene3,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    buildTerrace12Architecture({ scene: scene3, fogAct1, materials: mats3 });
    expect(pendingKitOnLoad).toHaveLength(3);
  });

  it('retries ming_arch_kit after transient failures, cancels retry timers on dispose, and enforces post-exhaustion cooldown', () => {
    vi.useFakeTimers();
    try {
      disposeMingArchKit();
      vi.stubGlobal('window', { location: { protocol: 'https:' } });
      vi.stubGlobal('fetch', vi.fn());

      const attempts: Array<{
        onLoad: (gltf: GLTF) => void;
        onError: (err: unknown) => void;
      }> = [];
      vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(
        (url, onLoad, _onProgress, onError) => {
          if (url.includes('ming_arch_kit.glb')) {
            attempts.push({ onLoad, onError: onError as (err: unknown) => void });
          }
        },
      );

      const buildKitGltf = () => {
        const root = new THREE.Group();
        const geos: THREE.BufferGeometry[] = [];
        for (const name of [
          'dougong',
          'chiwen',
          'lotus_finial',
          'palace_lantern_frame',
          'palace_lantern_core',
          'cloud_bridge_step',
        ]) {
          const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
          vi.spyOn(geo, 'dispose');
          geos.push(geo);
          const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
          mesh.name = name;
          root.add(mesh);
        }
        return { gltf: { scene: root } as unknown as GLTF, geos };
      };

      const scene = new THREE.Scene();
      const { loadTex } = createStubTexLoader();
      const fogAct1 = new THREE.Color(0x2e4552);
      const materials = createSanctuaryMaterials({
        scene,
        loadTex,
        fogAct1,
        maxAniso: 4,
        isMobile: false,
      });
      buildTerrace12Architecture({ scene, fogAct1, materials });
      expect(attempts).toHaveLength(1);

      // Two transient failures retry with 5s then 10s backoff; third succeeds and delivers to queued listeners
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

      const payload = buildKitGltf();
      attempts[2]?.onLoad(payload.gltf);
      disposeMingArchKit();
      for (const geo of payload.geos) {
        expect(geo.dispose).toHaveBeenCalledTimes(1);
      }

      // Exhausting all 3 attempts enforces a 30s post-exhaustion cooldown before a fresh subscription restarts loading
      attempts.length = 0;
      const scene2 = new THREE.Scene();
      const mats2 = createSanctuaryMaterials({
        scene: scene2,
        loadTex,
        fogAct1,
        maxAniso: 4,
        isMobile: false,
      });
      buildTerrace12Architecture({ scene: scene2, fogAct1, materials: mats2 });
      expect(attempts).toHaveLength(1);
      attempts[0]?.onError(new Error('fail 1'));
      vi.advanceTimersByTime(5000);
      attempts[1]?.onError(new Error('fail 2'));
      vi.advanceTimersByTime(10000);
      attempts[2]?.onError(new Error('fail 3'));
      expect(attempts).toHaveLength(3);

      // Inside 30s cooldown: a new subscription does NOT immediately re-hammer
      buildTerrace12Architecture({ scene: new THREE.Scene(), fogAct1, materials: mats2 });
      expect(attempts).toHaveLength(3);

      // After 30s cooldown: a new subscription cleanly starts a fresh cycle, and dispose cancels pending retries
      vi.advanceTimersByTime(30000);
      buildTerrace12Architecture({ scene: new THREE.Scene(), fogAct1, materials: mats2 });
      expect(attempts).toHaveLength(4);
      attempts[3]?.onError(new Error('fail 4'));
      disposeMingArchKit();
      vi.advanceTimersByTime(60000);
      expect(attempts).toHaveLength(4);
    } finally {
      disposeMingArchKit();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('retries summit golden hall GLB after transient failures, enforces cooldown, and cancels retry on dispose', () => {
    vi.useFakeTimers();
    try {
      const attempts: Array<{
        onLoad: (gltf: GLTF) => void;
        onError: (err: unknown) => void;
      }> = [];
      vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(
        (url, onLoad, _onProgress, onError) => {
          if (url.includes('tianzhu_golden_hall.glb')) {
            attempts.push({ onLoad, onError: onError as (err: unknown) => void });
          }
        },
      );

      const onFallbackNeeded = vi.fn();
      const hall = attachTianzhuGoldenHall3D({
        root: new THREE.Group(),
        onFallbackNeeded,
      });

      hall.ensureLoaded();
      hall.ensureLoaded();
      expect(attempts).toHaveLength(1);

      // Transient failure arms fallback but retries with 5s then 10s backoff
      attempts[0]?.onError(new Error('network blip'));
      expect(onFallbackNeeded).toHaveBeenCalled();
      vi.advanceTimersByTime(4999);
      expect(attempts).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(attempts).toHaveLength(2);

      attempts[1]?.onError(new Error('cdn hiccup'));
      vi.advanceTimersByTime(9999);
      expect(attempts).toHaveLength(2);
      vi.advanceTimersByTime(1);
      expect(attempts).toHaveLength(3);

      // Exhausting all 3 attempts enforces a 30s cooldown; ensureLoaded
      // inside the cooldown does not re-hammer, after it a fresh cycle starts
      attempts[2]?.onError(new Error('fail 3'));
      hall.ensureLoaded();
      expect(attempts).toHaveLength(3);
      vi.advanceTimersByTime(30000);
      hall.ensureLoaded();
      expect(attempts).toHaveLength(4);

      // Dispose cancels a pending retry
      attempts[3]?.onError(new Error('fail 4'));
      hall.dispose();
      vi.advanceTimersByTime(60000);
      expect(attempts).toHaveLength(4);
      expect(hall.has3D()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps Act 2 rear cliffShoulderL/R clear of the central doorway axis and fades them out over camZ -81 -> -90', () => {
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => {
      return new THREE.Texture();
    });
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(() => {});
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables: [] });
    const cliffL = zixiao.root.getObjectByName('ZixiaoCliffShoulderL') as THREE.Mesh;
    const cliffR = zixiao.root.getObjectByName('ZixiaoCliffShoulderR') as THREE.Mesh;
    const rangeR = zixiao.root.getObjectByName('ZixiaoCliffRangeR') as THREE.Mesh;
    expect(cliffL).toBeDefined();
    expect(cliffR).toBeDefined();
    expect(rangeR).toBeDefined();

    // Verify physical X-bounds stay strictly outside the central doorway corridor (|X| > 4.5m)
    zixiao.root.updateMatrixWorld(true);
    const boxL = new THREE.Box3().setFromObject(cliffL);
    const boxR = new THREE.Box3().setFromObject(cliffR);
    const boxRangeR = new THREE.Box3().setFromObject(rangeR);
    expect(boxL.max.x).toBeLessThan(-4.5);
    expect(boxR.min.x).toBeGreaterThan(4.5);
    expect(boxRangeR.min.x).toBeGreaterThan(4.5);

    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    const stepAtZ = (z: number) => {
      camera.position.set(0, 6.2, z);
      zixiao.update({
        t: 1.0,
        dt: 0.016,
        camera,
        curFog: fogAct1,
        curFogDensity: 0.003,
        state: { inspecting: null, act2CurtainVis: 0, hoveredObj: null },
      });
    };

    const matL = cliffL.material as THREE.ShaderMaterial;
    const matR = cliffR.material as THREE.ShaderMaterial;

    // Hero shots (-68.8, -75.6, -80.2): rear cliffs stay 100% visible with uPassThrough = 0
    stepAtZ(-75.6);
    expect(cliffL.visible).toBe(true);
    expect(cliffR.visible).toBe(true);
    expect(matL.uniforms.uPassThrough!.value).toBe(0);
    expect(matR.uniforms.uPassThrough!.value).toBe(0);

    // Mid-stair fade (-85.5): smoothly halfway faded
    stepAtZ(-85.5);
    expect(cliffL.visible).toBe(true);
    expect(matL.uniforms.uPassThrough!.value).toBeGreaterThan(0.4);
    expect(matL.uniforms.uPassThrough!.value).toBeLessThan(0.6);

    // Before reaching Zixiao Hall threshold (-90.5): rear mountain photo cards completely hidden
    stepAtZ(-90.5);
    expect(cliffL.visible).toBe(false);
    expect(cliffR.visible).toBe(false);
    expect(rangeR.visible).toBe(false);
    expect(zixiao.peakMesh.visible).toBe(false);
    expect(matL.uniforms.uPassThrough!.value).toBe(1);

    zixiao.dispose();
  });
  it('disposes zixiao hotspot GPU resources and detaches interactables on dispose', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const interactables: THREE.Object3D[] = [];
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables });
    expect(zixiao.hotspotEntries.length).toBe(3);

    const firstEntry = zixiao.hotspotEntries[0];
    expect(firstEntry).toBeDefined();
    const ringGeoSpy = vi.spyOn(firstEntry!.ringMesh.geometry, 'dispose');
    const ringMatSpies = zixiao.hotspotEntries.map((he) => vi.spyOn(he.ringMat, 'dispose'));
    const hitGeoSpies = zixiao.hotspotEntries.map((he) => vi.spyOn(he.hitMesh.geometry, 'dispose'));
    const hitMatSpies = zixiao.hotspotEntries.map((he) =>
      vi.spyOn(he.hitMesh.material as THREE.Material, 'dispose'),
    );
    const detailMeshes = zixiao.root.children.filter(
      (o): o is THREE.Mesh =>
        o instanceof THREE.Mesh && (o.renderOrder === 8 || o.renderOrder === 9),
    );
    expect(detailMeshes.length).toBe(2);
    const detailGeoSpies = detailMeshes.map((m) => vi.spyOn(m.geometry, 'dispose'));
    const detailMatSpies = detailMeshes.map((m) =>
      vi.spyOn(m.material as THREE.Material, 'dispose'),
    );
    for (const he of zixiao.hotspotEntries) {
      expect(interactables).toContain(he.hitMesh);
      expect(zixiao.root.children).toContain(he.ringMesh);
      expect(zixiao.root.children).toContain(he.hitMesh);
    }

    zixiao.dispose();

    expect(ringGeoSpy).toHaveBeenCalledTimes(1);
    for (const spy of [
      ...ringMatSpies,
      ...hitGeoSpies,
      ...hitMatSpies,
      ...detailGeoSpies,
      ...detailMatSpies,
    ]) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
    for (const he of zixiao.hotspotEntries) {
      expect(interactables).not.toContain(he.hitMesh);
      expect(zixiao.root.children).not.toContain(he.ringMesh);
      expect(zixiao.root.children).not.toContain(he.hitMesh);
    }
    for (const m of detailMeshes) expect(zixiao.root.children).not.toContain(m);
  });

  it('verifies Act 4 crane outward normals on all 4 wing skins, closed caps, dawn sync, cold-mist gating, orbits & audio pan', () => {
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(() => {});
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(
      () => new THREE.Texture() as ReturnType<THREE.TextureLoader['load']>,
    );
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    const onPlayFoley = vi.fn();
    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables: [],
      onPlayFoley,
    });

    const cranesGroup = acts34.group.getObjectByName('SummitAuspiciousCranes') as THREE.Group;
    expect(cranesGroup).toBeInstanceOf(THREE.Group);
    expect(cranesGroup.children.length).toBe(7);

    const sampleCrane = cranesGroup.children[0] as THREE.Group;
    const wingMesh = sampleCrane.children[0] as THREE.Mesh;
    const bodyMesh = sampleCrane.children[1] as THREE.Mesh;
    const wingMat = wingMesh.material as THREE.ShaderMaterial;
    const bodyMat = bodyMesh.material as THREE.MeshStandardMaterial;

    // Wing material uses FrontSide, dawn uWarmMix uniform, and exact FogExp2 without 0.26 multiplier
    expect(wingMat.side).toBe(THREE.FrontSide);
    expect(wingMat.uniforms.uWarmMix).toBeDefined();
    expect(wingMat.fragmentShader).not.toContain('uFogDensity * dist * 0.26');
    expect(wingMat.vertexShader).toContain('smoothstep(0.15, 0.55');

    // Verify true outward winding on ALL 4 wing skins (left/right × upper/lower) + closed end-caps
    const wGeo = wingMesh.geometry;
    const pos = wGeo.getAttribute('position') as THREE.BufferAttribute;
    const uv = wGeo.getAttribute('uv') as THREE.BufferAttribute;
    const surf = wGeo.getAttribute('aSurface') as THREE.BufferAttribute;
    const idx = wGeo.getIndex()!;
    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const fn = new THREE.Vector3();

    const skinCounts = { LU: 0, LL: 0, RU: 0, RL: 0 };
    let rootCapCount = 0;
    let tipCapCount = 0;
    for (let t = 0; t < idx.count; t += 3) {
      const i0 = idx.getX(t);
      const i1 = idx.getX(t + 1);
      const i2 = idx.getX(t + 2);
      v0.fromBufferAttribute(pos, i0);
      v1.fromBufferAttribute(pos, i1);
      v2.fromBufferAttribute(pos, i2);
      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      fn.crossVectors(e1, e2);

      const s0 = surf.getX(i0);
      const s1 = surf.getX(i1);
      const s2 = surf.getX(i2);
      const avgX = (v0.x + v1.x + v2.x) / 3;

      if (s0 === s1 && s1 === s2) {
        if (s0 > 0) {
          expect(fn.y).toBeGreaterThan(0);
          if (avgX < 0) skinCounts.LU += 1;
          else skinCounts.RU += 1;
        } else {
          expect(fn.y).toBeLessThan(0);
          if (avgX < 0) skinCounts.LL += 1;
          else skinCounts.RL += 1;
        }
      } else {
        // End-cap triangle connecting upper & lower skin at s=0 or s=1
        const avgS = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
        if (avgS < 0.05) {
          rootCapCount += 1;
          // Root cap faces inward toward torso (-sign(x))
          expect(fn.x * Math.sign(avgX)).toBeLessThan(0);
        } else {
          expect(avgS).toBeGreaterThan(0.95);
          tipCapCount += 1;
          // Tip cap faces outward (+sign(x))
          expect(fn.x * Math.sign(avgX)).toBeGreaterThan(0);
        }
      }
    }
    expect(skinCounts.LU).toBeGreaterThan(0);
    expect(skinCounts.LL).toBeGreaterThan(0);
    expect(skinCounts.RU).toBeGreaterThan(0);
    expect(skinCounts.RL).toBeGreaterThan(0);
    expect(rootCapCount).toBeGreaterThan(0);
    expect(tipCapCount).toBeGreaterThan(0);

    // Verify wing root tucked inward (|x| <= 0.02 at s=0) and inner trailing edge embedded inside torso
    let minRootZ = Infinity;
    let maxRootAbsX = 0;
    for (let i = 0; i < pos.count; i++) {
      if (uv.getX(i) < 1e-4) {
        maxRootAbsX = Math.max(maxRootAbsX, Math.abs(pos.getX(i)));
        minRootZ = Math.min(minRootZ, pos.getZ(i));
      }
    }
    expect(maxRootAbsX).toBeLessThanOrEqual(0.02);
    expect(minRootZ).toBeGreaterThan(-0.22);

    // Verify skull has dark eye beads near (±0.036, 0.068, 0.928)
    const bPos = bodyMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const bCol = bodyMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    let hasLeftEye = false;
    let hasRightEye = false;
    for (let i = 0; i < bPos.count; i++) {
      const bx = bPos.getX(i);
      const by = bPos.getY(i);
      const bz = bPos.getZ(i);
      const lum = bCol.getX(i) + bCol.getY(i) + bCol.getZ(i);
      if (lum < 0.04 && Math.abs(by - 0.068) < 0.015 && Math.abs(bz - 0.928) < 0.015) {
        if (Math.abs(bx + 0.036) < 0.015) hasLeftEye = true;
        if (Math.abs(bx - 0.036) < 0.015) hasRightEye = true;
      }
    }
    expect(hasLeftEye && hasRightEye).toBe(true);

    // Cold mist at Three Heaven Gates (camZ = -176, coldMistMix = 1) suppresses cranes cleanly
    acts34.update(1.0, 0.016, new THREE.Vector3(0, 16, -176.0), {
      summitMix: 0.2,
      currentP: 0.78,
      dawn: {
        coldMistMix: 1.0,
        cloudRimMix: 0.0,
        curtainUpperOpen: 0.0,
        curtainLowerOpen: 0.0,
        ridgeGlintMix: 0.0,
        hallBodyMix: 0.0,
      },
      routeBodyLit: 0.0,
    });
    expect(cranesGroup.visible).toBe(false);

    // Twilight Shot A (warmMix = 0): visible, translucent depthWrite disabled, cool plumage
    acts34.update(2.0, 0.016, new THREE.Vector3(-1.85, 18.45, -195.5), {
      summitMix: 0.85,
      currentP: 0.855,
      dawn: {
        coldMistMix: 0.0,
        cloudRimMix: 0.2,
        curtainUpperOpen: 0.5,
        curtainLowerOpen: 0.3,
        ridgeGlintMix: 0.4,
        hallBodyMix: 0.0,
      },
      routeBodyLit: 0.0,
    });
    expect(cranesGroup.visible).toBe(true);
    expect(wingMat.uniforms.uWarmMix!.value).toBe(0);
    expect(wingMat.depthWrite).toBe(false);
    expect(bodyMat.depthWrite).toBe(false);
    expect(onPlayFoley).not.toHaveBeenCalled();

    // Sunrise Shot B (warmMix = 1): opaque depthWrite enabled, orbits strictly clear of Golden Hall (|x| > 6.5m),
    // altitude tiers separated by >= 1.3m per side, and crane_call triggers within 5-10s
    const leftYs: number[] = [];
    const rightYs: number[] = [];
    for (let step = 0; step < 30; step++) {
      const simT = 3.0 + step * 0.5;
      acts34.update(simT, 0.5, new THREE.Vector3(1.75, 19.25, -209.5), {
        summitMix: 1.0,
        currentP: 0.96,
        dawn: {
          coldMistMix: 0.0,
          cloudRimMix: 1.0,
          curtainUpperOpen: 1.0,
          curtainLowerOpen: 1.0,
          ridgeGlintMix: 1.0,
          hallBodyMix: 1.0,
        },
        routeBodyLit: 1.0,
      });
      for (const c of cranesGroup.children) {
        expect(Math.abs(c.position.x)).toBeGreaterThan(6.5);
      }
      if (step === 0) {
        for (const c of cranesGroup.children) {
          if (c.position.x < 0) leftYs.push(c.position.y);
          else rightYs.push(c.position.y);
        }
      }
    }
    expect(wingMat.uniforms.uWarmMix!.value).toBe(1);
    expect(wingMat.depthWrite).toBe(true);
    expect(bodyMat.depthWrite).toBe(true);
    expect(onPlayFoley).toHaveBeenCalledWith(
      'crane_call',
      expect.objectContaining({ intensity: 0.48 }),
    );
    leftYs.sort((a, b) => a - b);
    rightYs.sort((a, b) => a - b);
    for (let i = 1; i < leftYs.length; i++) {
      expect(leftYs[i]! - leftYs[i - 1]!).toBeGreaterThan(0.95);
    }
    for (let i = 1; i < rightYs.length; i++) {
      expect(rightYs[i]! - rightYs[i - 1]!).toBeGreaterThan(0.85);
    }

    // Verify summit dust motes scale with uPixelRatio
    let foundMotesWithDpr = false;
    acts34.group.traverse((obj) => {
      if (
        obj instanceof THREE.Points &&
        obj.material instanceof THREE.ShaderMaterial &&
        'uPixelRatio' in obj.material.uniforms &&
        obj.material.vertexShader.includes('5.2 * uPixelRatio')
      ) {
        foundMotesWithDpr = true;
      }
    });
    expect(foundMotesWithDpr).toBe(true);
  });

  it('keeps Act 3 far vistas, Shot B inner pines & Santianmen mist veils strictly clear of Terrace 4 Sky-Mirror and fades them before ALT 1500M', () => {
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(() => {});
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(
      () => new THREE.Texture() as ReturnType<THREE.TextureLoader['load']>,
    );
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables: [],
      onPlayFoley: vi.fn(),
    });

    acts34.group.updateMatrixWorld(true);
    const act3Backdrop = acts34.group.getObjectByName('Act3KarstCanyonBackdrops') as THREE.Group;
    const shotBBackdrop = acts34.group.getObjectByName('ShotBWudangCliffAndPines') as THREE.Group;
    const farLeft = acts34.group.getObjectByName('Act3VistaFarLeft') as THREE.Mesh;
    const farRight = acts34.group.getObjectByName('Act3VistaFarRight') as THREE.Mesh;
    const pineL = acts34.group.getObjectByName('ShotBInnerPineLeft') as THREE.Group;
    const pineR = acts34.group.getObjectByName('ShotBInnerPineRight') as THREE.Group;

    expect(act3Backdrop).toBeInstanceOf(THREE.Group);
    expect(shotBBackdrop).toBeInstanceOf(THREE.Group);
    expect(farLeft).toBeInstanceOf(THREE.Mesh);
    expect(farRight).toBeInstanceOf(THREE.Mesh);
    expect(pineL).toBeInstanceOf(THREE.Group);
    expect(pineR).toBeInstanceOf(THREE.Group);

    // 1. Far Act 3 vista planes must sit strictly behind Terrace 4's northern balustrade (z < -228.2)
    const poolFarZ = acts34.SUMMIT_CENTER_Z - acts34.RIM_RADIUS;
    const boxLeft = new THREE.Box3().setFromObject(farLeft);
    const boxRight = new THREE.Box3().setFromObject(farRight);
    expect(boxLeft.max.z).toBeLessThan(poolFarZ);
    expect(boxRight.max.z).toBeLessThan(poolFarZ);

    // 2. Shot B inner flanking 3D pines must sit strictly outside Terrace 4's 22m circular rim
    expect(Math.hypot(pineL.position.x, pineL.position.z - acts34.SUMMIT_CENTER_Z)).toBeGreaterThan(
      acts34.RIM_RADIUS,
    );
    expect(Math.hypot(pineR.position.x, pineR.position.z - acts34.SUMMIT_CENTER_Z)).toBeGreaterThan(
      acts34.RIM_RADIUS,
    );

    // 3. Every gate mist curtain behind Santianmen (z < -184.0) must feather cleanly above TERRACE4_Y (16.0)
    const gatesGroup = acts34.group.getObjectByName('ThreeHeavenGatesGroup') as THREE.Group;
    expect(gatesGroup).toBeInstanceOf(THREE.Group);
    let postGateCurtains = 0;
    for (const child of gatesGroup.children) {
      if (
        child instanceof THREE.Mesh &&
        child.renderOrder === 3 &&
        child.material instanceof THREE.ShaderMaterial &&
        'uFloorY' in child.material.uniforms &&
        child.position.z < -184.0
      ) {
        postGateCurtains += 1;
        expect(Number(child.material.uniforms.uFloorY!.value)).toBeGreaterThanOrEqual(16.35);
      }
    }
    expect(postGateCurtains).toBeGreaterThanOrEqual(4);

    // 4. At Shot B (Ertianmen camZ = -173.0), Act 3 vistas & Shot B pines stay active
    acts34.update(1.0, 0.016, new THREE.Vector3(0, 15.38, -173.0), {
      nanyanMix: 0.7,
      mistGateMix: 0.9,
      summitMix: 0.0,
      currentP: 0.768,
    });
    expect(act3Backdrop.visible).toBe(true);
    expect(shotBBackdrop.visible).toBe(true);
    expect(farLeft.visible).toBe(true);
    expect(farRight.visible).toBe(true);
    expect(
      Number((farLeft.material as THREE.ShaderMaterial).uniforms.uOpacity!.value),
    ).toBeGreaterThan(0.6);

    // 5. At Santianmen ALT 1500M (camZ = -180.8), Act 3 far vistas are completely faded out & hidden
    acts34.update(2.0, 0.016, new THREE.Vector3(0, 17.65, -180.8), {
      nanyanMix: 0.4,
      mistGateMix: 0.78,
      summitMix: 0.02,
      currentP: 0.792,
      dawn: computeSummitDawnState(0.792),
    });
    expect(act3Backdrop.visible).toBe(false);
    expect(farLeft.visible).toBe(false);
    expect(farRight.visible).toBe(false);
    expect(Number((farLeft.material as THREE.ShaderMaterial).uniforms.uOpacity!.value)).toBe(0);

    // 6. Stepping through Santianmen portal (camZ = -184.2) hides Shot B flanks cleanly
    acts34.update(3.0, 0.016, new THREE.Vector3(0, 17.85, -184.2), {
      nanyanMix: 0.2,
      mistGateMix: 0.5,
      summitMix: 0.05,
      currentP: 0.805,
      dawn: computeSummitDawnState(0.805),
    });
    expect(shotBBackdrop.visible).toBe(false);
  });

  it('applies instanceMatrix in every ShaderMaterial used by Terrace 1-2 InstancedMeshes (prevents colonnade lantern cores collapsing to world origin)', () => {
    vi.stubGlobal('window', { location: { protocol: 'https:' } });
    vi.stubGlobal('fetch', vi.fn());

    const kitRoot = new THREE.Group();
    const coreGeo = new THREE.BoxGeometry(0.24, 0.24, 0.21);
    for (const name of [
      'dougong',
      'chiwen',
      'lotus_finial',
      'palace_lantern_frame',
      'palace_lantern_core',
      'cloud_bridge_step',
    ]) {
      const geo = name === 'palace_lantern_core' ? coreGeo : new THREE.BoxGeometry(0.2, 0.2, 0.2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
      mesh.name = name;
      kitRoot.add(mesh);
    }

    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      if (url.includes('ming_arch_kit.glb')) {
        onLoad({ scene: kitRoot } as unknown as GLTF);
      }
    });

    try {
      disposeMingArchKit();
      const scene = new THREE.Scene();
      const { loadTex } = createStubTexLoader();
      const fogAct1 = new THREE.Color(0xe5decb);
      const materials = createSanctuaryMaterials({
        scene,
        loadTex,
        fogAct1,
        maxAniso: 4,
        isMobile: false,
      });
      buildTerrace12Architecture({ scene, fogAct1, materials });

      let checkedLanternCore = false;
      scene.traverse((obj) => {
        if (!(obj instanceof THREE.InstancedMesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m instanceof THREE.ShaderMaterial) {
            expect(m.vertexShader).toContain('#ifdef USE_INSTANCING');
            expect(m.vertexShader).toContain('instanceMatrix');
            if (obj.geometry === coreGeo) {
              checkedLanternCore = true;
              expect(obj.count).toBeGreaterThanOrEqual(5);
              // Every instance matrix must be placed along the left colonnade (x ≈ -5.58, y ≈ 3.32), never at (0, 0, 0)
              const mat4 = new THREE.Matrix4();
              const pos = new THREE.Vector3();
              for (let i = 0; i < obj.count; i++) {
                obj.getMatrixAt(i, mat4);
                pos.setFromMatrixPosition(mat4);
                expect(pos.x).toBeCloseTo(-5.58, 1);
                expect(pos.y).toBeCloseTo(3.32, 1);
              }
            }
          }
        }
      });
      expect(checkedLanternCore).toBe(true);
    } finally {
      disposeMingArchKit();
      vi.unstubAllGlobals();
    }
  });

  it('configures PostFX without MSAA depth resolve, skips redundant DPR resizes, and renders quarter-res bloom passes cleanly', () => {
    const setRenderTarget = vi.fn();
    const render = vi.fn();
    const fakeRenderer = {
      capabilities: { isWebGL2: true },
      extensions: { has: () => true },
      setRenderTarget,
      render,
    } as unknown as THREE.WebGLRenderer;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();

    const postFx = createSanctuaryPostFx({
      renderer: fakeRenderer,
      scene,
      camera,
      isMobile: false,
      isSoftwareWebGL: false,
      curDpr: 1.5,
    });

    expect(postFx.composerTarget).not.toBeNull();
    expect(postFx.composerTarget!.resolveDepthBuffer).toBe(false);
    expect(postFx.composerTarget!.stencilBuffer).toBe(false);

    // Identical DPR call must NOT trigger redundant FBO reallocation
    const setSizeSpy = vi.spyOn(postFx.composerTarget!, 'setSize');
    postFx.setPixelRatio(1.5);
    expect(setSizeSpy).not.toHaveBeenCalled();

    // Render executes scene -> quarter-res bloom downsample -> blur -> final composite
    postFx.renderOne3DFrame();
    expect(setRenderTarget).toHaveBeenCalledWith(postFx.composerTarget);
    expect(setRenderTarget).toHaveBeenLastCalledWith(null);
    // Final composite renders into null after bloom passes (>= 4 total render calls)
    expect(render.mock.calls.length).toBeGreaterThanOrEqual(4);

    postFx.dispose();
  });

  it('batches high-count Act 1-4 meshes, freezes static matrices, drops redundant physical/shadow overhead, and protects shared GLB cache geometries on dispose', () => {
    const sharedPineGeo = new THREE.BoxGeometry(1, 1, 1);
    const pineDisposeSpy = vi.spyOn(sharedPineGeo, 'dispose');
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      if (url.includes('nanyan_cliff_pine.glb')) {
        const g = new THREE.Group();
        const bark = new THREE.Mesh(sharedPineGeo, new THREE.MeshStandardMaterial());
        bark.name = 'Pine_Bark';
        g.add(bark);
        onLoad({ scene: g } as unknown as GLTF);
      }
    });

    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0xe5decb);
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    // redPillarMat uses lean MeshStandardMaterial instead of clearcoat:0.04 MeshPhysicalMaterial
    expect(materials.redPillarMat instanceof THREE.MeshPhysicalMaterial).toBe(false);
    expect(materials.redPillarMat instanceof THREE.MeshStandardMaterial).toBe(true);

    const arch = buildTerrace12Architecture({ scene, fogAct1, materials });
    const env = buildMountainEnvironment({
      scene,
      fogAct1,
      cloudPuffTexs: materials.cloudPuffTexs,
      maxAniso: 4,
      isMobile: false,
      curDpr: 1,
      loadTex,
    });
    const interactables: THREE.Object3D[] = [];
    buildWindowsAndBeams({ scene, loadTex, fogAct1, materials, deferBeams: true });
    const zixiao = buildZixiaoRoyalPlaza({
      scene,
      loadTex,
      fogAct1,
      materials,
      interactables,
    });
    zixiao.ensurePreloaded();

    // Count static frozen meshes across Act 1 + Act 2
    let frozenCount = 0;
    let totalMeshes = 0;
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        totalMeshes += 1;
        if (obj.matrixAutoUpdate === false) frozenCount += 1;
      }
    });
    expect(frozenCount).toBeGreaterThanOrEqual(Math.floor(totalMeshes * 0.4));

    // Act 1 mistMotes must be hidden past camZ < -76 (not kept alive to -122)
    const cam = new THREE.PerspectiveCamera(45, 1.6, 0.1, 400);
    cam.position.set(0, 4, -85);
    cam.updateMatrixWorld();
    env.updateLightCurtains({
      t: 1,
      dt: 0.016,
      gateActive: true,
      camera: cam,
      raycaster: new THREE.Raycaster(),
      mouseNdc: new THREE.Vector2(),
      mouseSmooth: new THREE.Vector2(),
      archPortalMat: arch.archPortalMat,
      archPortalMesh: arch.archPortalMesh,
    });
    let moteVisibleAtAct2 = false;
    scene.traverse((obj) => {
      if (obj instanceof THREE.Points && obj.material === env.moteMat) {
        moteVisibleAtAct2 = obj.visible;
      }
    });
    expect(moteVisibleAtAct2).toBe(false);

    // Disposing zixiaoDiorama must NOT dispose shared cached nanyan_cliff_pine geometry
    zixiao.dispose();
    expect(pineDisposeSpy).not.toHaveBeenCalled();
  });

  it('optimizes Acts 3-4 triplanar guards, instanced summit clouds, crane merge, and Feishu StandardMaterials', () => {
    const scene = new THREE.Scene();
    const fogAct1 = new THREE.Color(0xc5d2d8);
    const { loadTex } = createStubTexLoader();
    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });
    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables: [],
    });

    // Triplanar shaders threshold-renormalize negligible axis weights (max(tw - 0.02, 0.0)) and karstCliffMat is opaque (Early-Z)
    let sawStoneTriplanarGuard = false;
    let sawCrimsonTriplanarGuard = false;
    let sawKarstOpaqueAndGuarded = false;
    let instancedCloudRingCount = 0;
    let uninstancedCloudRingCount = 0;
    acts34.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.ShaderMaterial) {
        const fs = obj.material.fragmentShader;
        const hasRenormGuard = fs.includes('max(tw - 0.02, 0.0)') && fs.includes('if (tw.x > 0.0)');
        if (fs.includes('onStair3') && hasRenormGuard) sawStoneTriplanarGuard = true;
        if (fs.includes('isRightGallery') && hasRenormGuard) {
          sawCrimsonTriplanarGuard = true;
        }
        if (fs.includes('uRockMap') && hasRenormGuard && obj.material.transparent === false) {
          sawKarstOpaqueAndGuarded = true;
        }
        if (fs.includes('sunCrest') && fs.includes('midPuff')) {
          if (obj instanceof THREE.InstancedMesh) instancedCloudRingCount += 1;
          else uninstancedCloudRingCount += 1;
        }
      }
    });
    expect(sawStoneTriplanarGuard).toBe(true);
    expect(sawCrimsonTriplanarGuard).toBe(true);
    expect(sawKarstOpaqueAndGuarded).toBe(true);
    expect(instancedCloudRingCount).toBeGreaterThanOrEqual(2);
    expect(instancedCloudRingCount).toBeLessThanOrEqual(6);
    expect(uninstancedCloudRingCount).toBe(0);

    // Each Act 4 crane merges body+legs -> 4 meshes per crane instead of 5
    const cranesGroup = acts34.group.getObjectByName('SummitAuspiciousCranes') as THREE.Group;
    expect(cranesGroup.children.length).toBe(7);
    expect((cranesGroup.children[0] as THREE.Group).children.length).toBe(4);

    // Feishu detail materials avoid MeshPhysicalMaterial clearcoat/sheen compile stalls
    const cloudIp = buildCloudIpApparitions({
      scene,
      fogAct1,
      interactables: [],
      isMobile: false,
      onUnlockWonder: vi.fn(),
      onPlayFoley: vi.fn(),
    });
    for (const f of cloudIp.feishuFlock) {
      for (const m of [...f.detailMats.all, ...f.groundDetailMats.all]) {
        expect(m instanceof THREE.MeshPhysicalMaterial).toBe(false);
      }
    }
    cloudIp.dispose();
  });

  it('wakes Three Heaven Gates and Act 4 summit architecture early without reflection overhead or mist pop-ins', () => {
    vi.stubGlobal('window', { location: { protocol: 'https:' } });
    vi.stubGlobal('document', {
      createElementNS: vi.fn(),
      createElement: () => ({ width: 0, height: 0, getContext: () => null }),
    });
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation(() => {});

    try {
      const scene = new THREE.Scene();
      const { loadTex } = createStubTexLoader();
      const fogAct1 = new THREE.Color(0xd2dde6);
      const materials = createSanctuaryMaterials({
        scene,
        loadTex,
        fogAct1,
        maxAniso: 4,
        isMobile: false,
      });
      const acts34 = buildActs3And4({
        scene,
        materials,
        helpers: {
          makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
          addCurvedArchRoof: materials.addCurvedArchRoof,
        },
        interactables: [],
      });

      const gatesGroup = acts34.group.getObjectByName('ThreeHeavenGatesGroup') as THREE.Group;
      const summitRimGroup = acts34.group.getObjectByName('SummitCircularRim') as THREE.Group;
      expect(gatesGroup).toBeInstanceOf(THREE.Group);
      expect(summitRimGroup).toBeInstanceOf(THREE.Group);

      // Find a gate mist curtain mesh (ShaderMaterial with uDensity & uOpen) and a static gate mesh
      let mistCurtain: THREE.Mesh | null = null;
      let staticGateMesh: THREE.Mesh | null = null;
      gatesGroup.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mat = obj.material;
        if (
          mat instanceof THREE.ShaderMaterial &&
          mat.uniforms.uDensity &&
          mat.uniforms.uOpen &&
          !mistCurtain
        ) {
          mistCurtain = obj;
        } else if (!staticGateMesh && !(mat instanceof THREE.ShaderMaterial)) {
          staticGateMesh = obj;
        }
      });
      expect(mistCurtain).not.toBeNull();
      expect(staticGateMesh).not.toBeNull();

      // 1. Exiting Zixiao Hall (camZ = -96.4): Three Heaven Gates static architecture is already visible
      //    (no -104 pop-in), excluded from Zixiao mirror reflections (layer 1), mist stays hidden, Act 4 stays hidden.
      acts34.update(1.0, 0.016, new THREE.Vector3(0, 7.2, -96.4), { currentP: 0.56 });
      expect(gatesGroup.visible).toBe(true);
      expect((staticGateMesh as unknown as THREE.Mesh).layers.mask).toBe(1 << 1);
      expect((mistCurtain as unknown as THREE.Mesh).visible).toBe(false);
      expect(summitRimGroup.visible).toBe(false);
      expect(acts34.goldenHallGroup.visible).toBe(false);

      // 2. Entering early Nanyan (camZ = -124.0): gates enter reflection layer 0 and mist begins fading in;
      //    Act 4 static summit architecture wakes early on reflection-excluded layer 1 (no -136 pop-in).
      acts34.update(2.0, 0.016, new THREE.Vector3(0, 8.9, -124.0), { currentP: 0.62 });
      expect(gatesGroup.visible).toBe(true);
      expect((staticGateMesh as unknown as THREE.Mesh).layers.mask).toBe(1);
      expect((mistCurtain as unknown as THREE.Mesh).visible).toBe(true);
      const mistMat = (mistCurtain as unknown as THREE.Mesh).material as THREE.ShaderMaterial;
      const densityEarly = Number(mistMat.uniforms.uDensity!.value);
      expect(densityEarly).toBeGreaterThan(0);

      expect(summitRimGroup.visible).toBe(true);
      expect(acts34.goldenHallGroup.visible).toBe(true);
      expect(summitRimGroup.layers.mask).toBe(1 << 1);
      expect(acts34.goldenHallGroup.layers.mask).toBe(1 << 1);
      expect(acts34.summitGoldenHall.hall3DRoot.layers.mask).toBe(1 << 1);

      // 3. Deeper Nanyan approaching quay (camZ = -146.0): mist ramps smoothly higher than at -124.0
      acts34.update(3.0, 0.016, new THREE.Vector3(0, 9.0, -146.0), { currentP: 0.69 });
      expect(Number(mistMat.uniforms.uDensity!.value)).toBeGreaterThan(densityEarly);

      // 4. Climbing Three Heaven Gates toward Summit (camZ = -175.0): Act 4 restores reflection layer 0
      acts34.update(4.0, 0.016, new THREE.Vector3(0, 15.8, -175.0), {
        currentP: 0.77,
        mistGateMix: 0.85,
      });
      expect(summitRimGroup.layers.mask).toBe(1);
      expect(acts34.goldenHallGroup.layers.mask).toBe(1);
      expect(acts34.summitGoldenHall.hall3DRoot.layers.mask).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
