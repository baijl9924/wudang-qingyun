// @vitest-environment jsdom
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SpatialAudioEngine } from '../packages/audio';
import type {
  CloudIpApparitionsController,
  WindowEntry,
  ZixiaoRoyalPlaza,
} from '../packages/sanctuary';
import { TERRACE2_Y, WINDOWS, ZIXIAO_HOTSPOTS, redWallCenterX } from '../packages/topography';
import type { MirrorWaterSystem } from '../packages/water';
import { createAppEventBus } from './event-bus';
import { createHudInspectAdapter, isPointInTerraceWater } from './hud-inspect-adapter';
import { createAppStore } from './store';

function createHudDomFixture(): void {
  document.body.innerHTML = `
    <div id="hoverPill"><span id="hoverTitle"></span><span id="hoverSub"></span></div>
    <div id="inspectStage" aria-hidden="true" inert>
      <div id="insSeal"></div>
      <div id="insTag"></div>
      <h2 id="insTitle"></h2>
      <div id="insSub"></div>
      <blockquote id="insQuote"></blockquote>
      <div id="insMeta"></div>
      <div id="insCredit" hidden></div>
      <span id="insIndexLabel"></span>
      <span id="insIndexNum"></span>
      <button id="insCloseBtn" type="button">Close</button>
      <button id="insPrevBtn" type="button">Prev</button>
      <button id="insNextBtn" type="button">Next</button>
      <button id="insRepaintBtn" type="button">Repaint</button>
      <button id="insExplodeBtn" type="button">Explode</button>
    </div>
    <div id="floatLabels"></div>
    <section id="shichenModal" class="shichen-modal" aria-hidden="true" inert>
      <button id="shichenCloseBtn" type="button">Close Modal</button>
    </section>
    <div id="epiLightbox" class="epi-lightbox" aria-hidden="true" inert></div>
  `;
}

function createStubAudio(): SpatialAudioEngine {
  return {
    setInspectDucking: vi.fn(),
    playDaoistQing: vi.fn(),
    playTempleBell: vi.fn(),
    playWoodMortise: vi.fn(),
    computePanFrom3D: vi.fn(() => 0),
  } as unknown as SpatialAudioEngine;
}

describe('src/app/hud-inspect-adapter — overlay modal priority & focus RAF cleanup', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('yields Escape/Tab to open overlay modals, blocks float-label clicks while modal is open, and cancels focus RAF on close/dispose', () => {
    createHudDomFixture();

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    const cancelRafSpy = vi.fn((id: number) => {
      rafQueue.delete(id);
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(cancelRafSpy);

    const store = createAppStore();
    store.state.runtime.entered = true;
    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;
    const firstWin = WINDOWS[0]!;
    const windowEntry: WindowEntry = {
      win: firstWin,
      group: new THREE.Group(),
      basePos: new THREE.Vector3(0, 2, -10),
      normal: new THREE.Vector3(0, 0, 1),
      isPortal: false,
      animVal: 1,
    } as unknown as WindowEntry;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      artifactGroup: new THREE.Group(),
      windowEntries: [windowEntry],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const shichenCloseBtn = document.getElementById('shichenCloseBtn')!;
    const insCloseBtn = document.getElementById('insCloseBtn')!;
    const floatBtn = document.querySelector<HTMLButtonElement>('#floatLabels button')!;
    expect(floatBtn).not.toBeNull();

    // While #shichenModal or #epiLightbox is open, clicking a float-label must NOT open #inspectStage
    document.body.classList.add('shichen-open');
    floatBtn.click();
    expect(store.state.interaction.inspecting).toBeNull();
    document.body.classList.remove('shichen-open');
    document.body.classList.add('lightbox-open');
    floatBtn.click();
    expect(store.state.interaction.inspecting).toBeNull();
    document.body.classList.remove('lightbox-open');

    // Even if inspect was already open when an overlay modal stacks on top, Escape & Tab must yield to the modal
    floatBtn.click();
    expect(store.state.interaction.inspecting).not.toBeNull();
    expect(rafQueue.size).toBe(1);

    document.body.classList.add('shichen-open');
    shichenCloseBtn.focus();
    const escWhileModalOpen = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    window.dispatchEvent(escWhileModalOpen);
    expect(store.state.interaction.inspecting).not.toBeNull();

    const tabWhileModalOpen = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    window.dispatchEvent(tabWhileModalOpen);
    expect(tabWhileModalOpen.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(shichenCloseBtn);

    // Once modal closes, Escape closes #inspectStage and cancels pending focus RAF
    document.body.classList.remove('shichen-open');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(store.state.interaction.inspecting).toBeNull();
    expect(cancelRafSpy).toHaveBeenCalledTimes(1);
    expect(rafQueue.size).toBe(0);

    // Re-opening inspect and disposing cancels pending focus RAF so insCloseBtn is never focused post-dispose
    adapter.inspectWindow(firstWin);
    expect(rafQueue.size).toBe(1);
    const focusSpy = vi.spyOn(insCloseBtn, 'focus');
    adapter.dispose();
    expect(cancelRafSpy).toHaveBeenCalledTimes(2);
    expect(rafQueue.size).toBe(0);
    expect(focusSpy).not.toHaveBeenCalled();
  });

  it('reveals Act 2 紫霄宝鼎 before the 3 Zixiao Main Hall detail tags upon entering the plaza', () => {
    createHudDomFixture();

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const store = createAppStore();
    store.state.runtime.entered = true;
    store.state.route.currentP = 0.405;
    store.state.interaction.act2CurtainVis = 0;

    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;

    const censerPos = new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.1);
    const hotspotWorldPositions = [
      new THREE.Vector3(0, TERRACE2_Y + 5.8, -94.8),
      new THREE.Vector3(-4.2, TERRACE2_Y + 6.4, -94.8),
      new THREE.Vector3(4.2, TERRACE2_Y + 7.2, -94.8),
    ];
    const zixiaoDiorama = {
      censerPos,
      hotspotEntries: ZIXIAO_HOTSPOTS.map((spot, idx) => ({
        spot,
        worldPos: hotspotWorldPositions[idx]!,
      })),
    } as unknown as ZixiaoRoyalPlaza;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      zixiaoDiorama,
      artifactGroup: new THREE.Group(),
      windowEntries: [],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const getTagByTitle = (title: string): HTMLButtonElement => {
      const btn = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#floatLabels button'),
      ).find((b) => b.querySelector('em')?.textContent === title);
      expect(btn).toBeDefined();
      return btn!;
    };

    const censerBtn = getTagByTitle('紫霄宝鼎');
    const hallBtns = ZIXIAO_HOTSPOTS.map((spot) => getTagByTitle(spot.shortLabel));

    // Entry into Zixiao Square (p=0.405, camZ=-68.8): 紫霄宝鼎 appears first; 3 hall tags remain hidden
    camera.position.set(0, 5.28, -68.8);
    camera.lookAt(0, 8.2, -95.1);
    camera.updateMatrixWorld();
    adapter.updateFloatingArtworkLabels();

    expect(Number(censerBtn.style.opacity)).toBeGreaterThan(0.8);
    expect(censerBtn.classList.contains('is-live')).toBe(true);
    for (const hb of hallBtns) {
      expect(Number(hb.style.opacity || '0')).toBe(0);
      expect(hb.classList.contains('is-live')).toBe(false);
    }

    // Stepping into the 780M 紫霄崇台 view (p=0.44, camZ=-74.1): all 3 Zixiao Main Hall tags are now live
    store.state.route.currentP = 0.44;
    camera.position.set(-1.55, 5.55, -74.1);
    camera.lookAt(0.2, 8.7, -95.1);
    camera.updateMatrixWorld();
    adapter.updateFloatingArtworkLabels();

    for (const hb of hallBtns) {
      expect(Number(hb.style.opacity)).toBeGreaterThan(0.8);
      expect(hb.classList.contains('is-live')).toBe(true);
    }

    adapter.dispose();
  });

  it('guards Terrace 1-4 water hits accurately on both pointermove ripples and pointerup splashes, clamps hoverPill, and clears stale hover on inspect/scroll', () => {
    createHudDomFixture();

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    // Pure boundary checks for isPointInTerraceWater
    expect(isPointInTerraceWater(1, 0, -20)).toBe(true);
    expect(isPointInTerraceWater(1, -3.7, -20)).toBe(false);
    expect(isPointInTerraceWater(1, -3.9, -20)).toBe(false);
    const zCurve = -40;
    const redWallLimit = redWallCenterX(zCurve) - 0.39;
    expect(isPointInTerraceWater(1, redWallLimit - 0.05, zCurve)).toBe(true);
    expect(isPointInTerraceWater(1, redWallLimit + 0.05, zCurve)).toBe(false);
    expect(isPointInTerraceWater(2, 0, -76)).toBe(true);
    expect(isPointInTerraceWater(2, 7.2, -76)).toBe(false);
    expect(isPointInTerraceWater(3, 0, -140)).toBe(true);
    expect(isPointInTerraceWater(3, -4.15, -140)).toBe(false);
    expect(isPointInTerraceWater(3, 4.3, -140)).toBe(false);
    expect(isPointInTerraceWater(4, 0, -206.2)).toBe(true);
    expect(isPointInTerraceWater(4, 21.5, -206.2)).toBe(false);

    const store = createAppStore();
    store.state.runtime.entered = true;
    store.state.camera.simTime = 1.0;

    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    camera.position.set(0, 1.5, -10);
    camera.lookAt(0, 1.5, -30);
    camera.updateMatrixWorld();

    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;

    const hitPlane1 = new THREE.Mesh();
    const activeMirror = { yPos: 0 };
    const triggerRipple = vi.fn();
    const spawnWaterClickFX = vi.fn();
    const mirrorWater = {
      getActiveTerraceIdx: vi.fn(() => 1),
      getActiveMirrorByIdx: vi.fn(() => activeMirror),
      hitPlanes: [hitPlane1, new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()],
      triggerRipple,
      spawnWaterClickFX,
    } as unknown as MirrorWaterSystem;

    const interactable = new THREE.Mesh();
    interactable.userData = { kind: 'artifact' };

    let nextWaterPt: THREE.Vector3 | null = null;
    let nextInteractHit = false;
    const raycaster = {
      setFromCamera: vi.fn(),
      intersectObject: vi.fn(() =>
        nextWaterPt ? [{ point: nextWaterPt, distance: 10, object: hitPlane1 }] : [],
      ),
      intersectObjects: vi.fn(() =>
        nextInteractHit
          ? [{ point: new THREE.Vector3(0, 1, -15), distance: 5, object: interactable }]
          : [],
      ),
    } as unknown as THREE.Raycaster;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      artifactGroup: new THREE.Group(),
      windowEntries: [],
      interactables: [interactable],
      raycaster,
      mirrorWater,
      wudangAudio: createStubAudio(),
    });

    const fireMove = (x: number, y: number): void => {
      const ev = new Event('pointermove', { bubbles: true }) as PointerEvent;
      Object.defineProperty(ev, 'clientX', { value: x });
      Object.defineProperty(ev, 'clientY', { value: y });
      Object.defineProperty(ev, 'pointerType', { value: 'mouse' });
      Object.defineProperty(ev, 'target', { value: canvas });
      window.dispatchEvent(ev);
    };
    const fireUp = (x: number, y: number): void => {
      const ev = new Event('pointerup', { bubbles: true }) as PointerEvent;
      Object.defineProperty(ev, 'clientX', { value: x });
      Object.defineProperty(ev, 'clientY', { value: y });
      canvas.dispatchEvent(ev);
    };

    // Dry bluestone curb on Terrace 1 (x = -3.95) must NOT trigger hover ripple OR click splash
    nextWaterPt = new THREE.Vector3(-3.95, 0, -20);
    fireMove(200, 300);
    adapter.updateFloatingArtworkLabels();
    expect(triggerRipple).not.toHaveBeenCalled();
    fireUp(200, 300);
    expect(spawnWaterClickFX).not.toHaveBeenCalled();

    // Valid Terrace 1 water interior triggers both hover ripple and click splash
    nextWaterPt = new THREE.Vector3(0.5, 0, -20);
    store.state.camera.simTime = 2.0;
    fireMove(210, 300);
    adapter.updateFloatingArtworkLabels();
    expect(triggerRipple).toHaveBeenCalledTimes(1);
    fireUp(210, 300);
    expect(spawnWaterClickFX).toHaveBeenCalledTimes(1);

    // Hover pill clamps vertical position within [36, winH - 36]
    nextInteractHit = true;
    fireMove(300, 4);
    adapter.updateFloatingArtworkLabels();
    const hoverPill = document.getElementById('hoverPill')!;
    expect(store.state.interaction.hoveredObj).toBe(interactable);
    expect(hoverPill.style.top).toBe('36px');

    fireMove(300, window.innerHeight - 2);
    adapter.updateFloatingArtworkLabels();
    expect(hoverPill.style.top).toBe(`${window.innerHeight - 36}px`);

    // Scrolling camera materially clears stale hoveredObj without emitting phantom hover ripples
    nextInteractHit = false;
    store.state.camera.simTime = 3.0;
    camera.position.z = -12.0;
    store.state.route.currentP = 0.25;
    adapter.updateFloatingArtworkLabels();
    expect(store.state.interaction.hoveredObj).toBeNull();
    expect(hoverPill.classList.contains('show')).toBe(false);
    expect(triggerRipple).toHaveBeenCalledTimes(1);

    // beginInspect() and closeDrawer() clear hoveredObj and reset canvas cursor to 'default'
    nextInteractHit = true;
    fireMove(300, 200);
    adapter.updateFloatingArtworkLabels();
    expect(store.state.interaction.hoveredObj).toBe(interactable);
    expect(canvas.style.cursor).toBe('pointer');

    adapter.inspectArtifact();
    expect(store.state.interaction.hoveredObj).toBeNull();
    expect(canvas.style.cursor).toBe('default');

    store.state.interaction.hoveredObj = interactable;
    canvas.style.cursor = 'pointer';
    adapter.closeDrawer();
    expect(store.state.interaction.hoveredObj).toBeNull();
    expect(canvas.style.cursor).toBe('default');

    adapter.dispose();
  });

  it('omits cursor-instruction whispers across all inspectables and separates photo credits into #insCredit', () => {
    createHudDomFixture();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const store = createAppStore();
    store.state.runtime.entered = true;
    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;

    const firstWin = WINDOWS[0]!;
    const windowEntry: WindowEntry = {
      win: firstWin,
      group: new THREE.Group(),
      basePos: new THREE.Vector3(0, 2, -10),
      normal: new THREE.Vector3(0, 0, 1),
      isPortal: false,
      animVal: 1,
    } as unknown as WindowEntry;

    const zixiaoDiorama = {
      censerPos: new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.1),
      hotspotEntries: [],
      showDetailForHotspot: () => ({
        camPos: new THREE.Vector3(0, TERRACE2_Y + 4, -85),
        lookPos: new THREE.Vector3(0, TERRACE2_Y + 4, -95),
      }),
    } as unknown as ZixiaoRoyalPlaza;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      zixiaoDiorama,
      artifactGroup: new THREE.Group(),
      windowEntries: [windowEntry],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const inspectStage = document.getElementById('inspectStage')!;
    const insMeta = document.getElementById('insMeta')!;
    const insCredit = document.getElementById('insCredit')!;

    // Photo-backed inspectables: substantive history in #insMeta, attribution isolated in #insCredit
    for (const openFn of [
      () => adapter.inspectWindow(firstWin),
      () => adapter.inspectZixiaoHotspot(ZIXIAO_HOTSPOTS[0]!),
      () => adapter.inspectDragon(),
      () => adapter.inspectGoldenHall(),
    ]) {
      openFn();
      expect(inspectStage.textContent).not.toContain('移动光标');
      expect(insMeta.textContent).not.toContain('摄影：');
      expect(insMeta.textContent).not.toContain('实拍影像：');
      expect(insMeta.textContent).not.toContain('正面实拍：');
      expect(insCredit.hidden).toBe(false);
      expect(insCredit.textContent?.length).toBeGreaterThan(8);
    }

    // Pure 3D / conceptual inspectables: #insCredit stays hidden and zero cursor whispers appear
    for (const openFn of [
      () => adapter.inspectArtifact(),
      () => adapter.inspectTaijiMaster(),
      () => adapter.inspectTaijiCloud(),
      () => adapter.inspectFeishu(),
      () => adapter.inspectXuanwu(),
      () => adapter.inspectZixiaoCenser(),
    ]) {
      openFn();
      expect(inspectStage.textContent).not.toContain('移动光标');
      expect(insCredit.hidden).toBe(true);
      expect(insCredit.textContent).toBe('');
    }

    adapter.dispose();
  });

  it('skips redundant DOM style mutations on floating labels when camera pose is stationary', () => {
    createHudDomFixture();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const store = createAppStore();
    store.state.runtime.entered = true;
    store.state.route.currentP = 0.405;
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    camera.position.set(0, 5.28, -68.8);
    camera.lookAt(0, 8.2, -95.1);
    camera.updateMatrixWorld();

    const zixiaoDiorama = {
      censerPos: new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.1),
      hotspotEntries: [],
    } as unknown as ZixiaoRoyalPlaza;

    const adapter = createHudInspectAdapter({
      store,
      eventBus: createAppEventBus(),
      camera,
      renderer: { domElement: document.createElement('canvas') } as unknown as THREE.WebGLRenderer,
      acts34: null,
      zixiaoDiorama,
      artifactGroup: new THREE.Group(),
      windowEntries: [],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const censerBtn = Array.from(
      document.querySelectorAll<HTMLButtonElement>('#floatLabels button'),
    ).find((b) => b.querySelector('em')?.textContent === '紫霄宝鼎')!;

    adapter.updateFloatingArtworkLabels();
    expect(Number(censerBtn.style.opacity)).toBeGreaterThan(0.8);

    let transformWrites = 0;
    const origSetProp = censerBtn.style.setProperty.bind(censerBtn.style);
    const origDesc = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'transform');
    Object.defineProperty(censerBtn.style, 'transform', {
      configurable: true,
      get: () => origDesc?.get?.call(censerBtn.style) ?? '',
      set: (v: string) => {
        transformWrites += 1;
        origSetProp('transform', v);
      },
    });

    // Second tick at identical camera pose must perform zero redundant transform writes
    adapter.updateFloatingArtworkLabels();
    expect(transformWrites).toBe(0);
    adapter.dispose();
  });

  it('frames Act 1 floating cues inward below the roof eaves with explicit tap guidance', () => {
    createHudDomFixture();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });

    const store = createAppStore();
    store.state.runtime.entered = true;
    store.state.route.currentP = 0.16;
    const camera = new THREE.PerspectiveCamera(44.5, 1440 / 900, 0.15, 420);
    camera.position.set(-0.38, 1.54, -16.8);
    camera.lookAt(0.42, 1.8, -42.0);
    camera.updateMatrixWorld();

    const stepsWin = WINDOWS.find((w) => w.id === 'taizipo_steps')!;
    const windowEntry: WindowEntry = {
      win: stepsWin,
      group: new THREE.Group(),
      basePos: new THREE.Vector3(...stepsWin.pos),
      normal: new THREE.Vector3(-1, 0, 0),
      isPortal: true,
      animVal: 1,
    } as unknown as WindowEntry;

    const masterVignette = new THREE.Group();
    masterVignette.visible = true;
    const cloudIp = {
      MASTER_POS: new THREE.Vector3(-14.2, 1.45, -46.8),
      masterVignette,
      xuanwuMesh: null,
      getXuanwuVisibility: () => 0,
    } as unknown as CloudIpApparitionsController;

    const adapter = createHudInspectAdapter({
      store,
      eventBus: createAppEventBus(),
      camera,
      renderer: { domElement: document.createElement('canvas') } as unknown as THREE.WebGLRenderer,
      acts34: null,
      zixiaoDiorama: null,
      cloudIp,
      artifactGroup: new THREE.Group(),
      windowEntries: [windowEntry],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    adapter.updateFloatingArtworkLabels();

    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('#floatLabels button'));
    const masterBtn = buttons.find((b) => b.querySelector('em')?.textContent === '云深见势')!;
    const stepsBtn = buttons.find((b) => b.querySelector('em')?.textContent === '一里四门')!;

    expect(masterBtn.querySelector('small')?.textContent).toContain('轻点细赏孤崖云手');
    expect(Number(masterBtn.style.opacity)).toBeGreaterThan(0.8);
    expect(Number(stepsBtn.style.opacity)).toBeGreaterThan(0.8);

    const parseXY = (transform: string): readonly [number, number] => {
      const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(transform);
      return [Number(m?.[1]), Number(m?.[2])];
    };
    const [masterX, masterY] = parseXY(masterBtn.style.transform);
    const [stepsX, stepsY] = parseXY(stepsBtn.style.transform);

    // Pulled inward into the symmetrical corridor sightline band & lowered below the eaves
    expect(masterX / 1440).toBeGreaterThan(0.19);
    expect(masterX / 1440).toBeLessThan(0.32);
    expect(masterY / 900).toBeGreaterThan(0.36);
    expect(masterY / 900).toBeLessThan(0.48);

    expect(stepsX / 1440).toBeGreaterThan(0.68);
    expect(stepsX / 1440).toBeLessThan(0.8);
    expect(stepsY / 900).toBeGreaterThan(0.32);
    expect(stepsY / 900).toBeLessThan(0.44);

    adapter.dispose();
  });
});
