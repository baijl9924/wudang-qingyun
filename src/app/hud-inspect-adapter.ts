import * as THREE from 'three';
import { PENTATONIC_RATES, type SpatialAudioEngine } from '../packages/audio';
import type {
  Acts3And4Controller,
  CloudIpApparitionsController,
  WindowEntry,
  ZixiaoRoyalPlaza,
} from '../packages/sanctuary';
import {
  DRAGON_INFO,
  FEISHU_INFO,
  GOLDEN_HALL_INFO,
  STAGES,
  STAIR_Z1,
  TAIJI_CLOUD_INFO,
  TAIJI_MASTER_INFO,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  TWELVE_BEAMS_INFO,
  WINDOWS,
  XUANWU_INFO,
  ZIXIAO_CENSER_INFO,
  ZIXIAO_HOTSPOTS,
  isPointInTerrace1Water,
  redWallCenterX,
  type CorridorWindow,
  type ZixiaoHotspot,
} from '../packages/topography';
import type { MirrorWaterSystem } from '../packages/water';
import { createBaguaCursorController } from './bagua-cursor';
import type { AppEventBus } from './event-bus';
import type { AppStore, InspectTarget } from './store';

export interface HudInspectDeps {
  readonly store: AppStore;
  readonly eventBus: AppEventBus;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly acts34: Acts3And4Controller | null;
  readonly zixiaoDiorama?: ZixiaoRoyalPlaza | null;
  readonly cloudIp?: CloudIpApparitionsController | null;
  readonly artifactGroup: THREE.Group;
  readonly windowEntries: readonly WindowEntry[];
  readonly interactables: readonly THREE.Object3D[];
  readonly raycaster: THREE.Raycaster;
  readonly mirrorWater: MirrorWaterSystem;
  readonly wudangAudio: SpatialAudioEngine;
}

export interface HudInspectAdapter {
  readonly hoverPill: HTMLElement | null;
  readonly hoverTitle: HTMLElement | null;
  readonly hoverSub: HTMLElement | null;
  readonly inspectStage: HTMLElement | null;
  readonly insPrevBtn: HTMLButtonElement | null;
  readonly insNextBtn: HTMLButtonElement | null;
  readonly insRepaintBtn: HTMLButtonElement | null;
  readonly insExplodeBtn: HTMLButtonElement | null;
  readonly gateLayer: HTMLElement | null;
  readonly gateArchWrap: HTMLElement | null;
  readonly gatePeaks: HTMLElement | null;
  readonly gateCloudBand: HTMLElement | null;
  readonly altRulerEl: HTMLElement | null;
  readonly stageCaption: HTMLElement | null;
  readonly scrollCue: HTMLElement | null;
  readonly floatLabelsEl: HTMLElement | null;
  wakeAltRuler(): void;
  wakeStageCaption(): void;
  inspectWindow(win: CorridorWindow, opts?: { readonly replayInk?: boolean }): void;
  inspectArtifact(): void;
  inspectDragon(): void;
  inspectGoldenHall(): void;
  inspectTaijiMaster(): void;
  inspectTaijiCloud(): void;
  inspectFeishu(): void;
  inspectXuanwu(): void;
  inspectZixiaoHotspot(spot: ZixiaoHotspot, opts?: { readonly replayInk?: boolean }): void;
  inspectZixiaoCenser(): void;
  showWonderToast(id: string): void;
  closeDrawer(): void;
  clear3DHoverChrome(): void;
  updateFloatingArtworkLabels(): void;
  updateBaguaCursor(dt: number): void;
  trackDwell(dt: number, vel: number): void;
  getActiveStageIdx(): number;
  updateStageUI(p: number, alt: number): void;
  dispose(): void;
}

type InspectKind =
  | 'artifact'
  | 'dragon'
  | 'golden_hall'
  | 'taiji_master'
  | 'taiji_cloud'
  | 'feishu'
  | 'xuanwu'
  | 'zixiao_hotspot'
  | 'zixiao_censer'
  | 'window';

interface InspectableInfo {
  readonly title: string;
  readonly tag: string;
  readonly sub: string;
  readonly quote: string;
  readonly meta: string;
  readonly actId?: string;
}

interface InteractableUserData {
  readonly kind?: string;
  readonly spot?: ZixiaoHotspot;
  readonly win?: CorridorWindow;
}

interface FloatLabelNode {
  readonly el: HTMLButtonElement;
  readonly kind: string;
  readonly we?: WindowEntry;
  readonly hotspotPos?: THREE.Vector3;
  cachedW: number;
  cachedH: number;
  visible: boolean;
}

type InspectMetaTuple = readonly [
  seal: string,
  idxLabel: string,
  idxNumRaw: string,
  hintLine1: string,
  hintLine2: string,
  actionLabel: string,
];

const INSPECT_META: Readonly<Record<InspectKind, InspectMetaTuple>> = {
  artifact: [
    '构',
    '榫卯力学原理示意',
    '3D · 全木榫卯',
    '点击下方可动态拆解十二道全木交错梁枋',
    '轻滚滚轮或按 ESC 返回云道',
    '',
  ],
  dragon: [
    '香',
    '元代绝壁石雕圣迹',
    '实景 · 元代龙梁',
    '绝壁岚烟渐起，近观元代悬崖雕龙石梁',
    '轻滚滚轮或按 ESC 返回云道',
    '再起绝壁云烟',
  ],
  golden_hall: [
    '鼎',
    '大岳太和宫金殿',
    '金殿 · 天柱绝顶',
    '近观永乐铜铸鎏金重檐庑殿与金顶云海',
    '轻滚滚轮或按 ESC 返回云道',
    '',
  ],
  taiji_master: [
    '势',
    '云海借景 · 太极宗师',
    '云海 · 云深见势',
    '回望游廊左侧孤崖墨松间宗师起势，点击下方可再引云手山岚',
    '轻滚滚轮或按 ESC 返回云道',
    '再观宗师云手',
  ],
  taiji_cloud: [
    '极',
    '非遗武当 · 太极拨云',
    '云幕 · 太极拨云',
    '移动八卦光标可旋开拱门云幕、感悟以柔克刚',
    '轻滚滚轮或按 ESC 返回云道',
    '轻拨太极云幕',
  ],
  feishu: [
    '福',
    '红白鼯鼠 · 灵鼯掠云',
    '生灵 · 福鼠临崖',
    '红白鼯鼠正于南岩绝壁苍松间栖息跃翔，点击下方可再引灵鼯掠云',
    '轻滚滚轮或按 ESC 返回云道',
    '再引灵鼯掠云',
  ],
  xuanwu: [
    '玄',
    '真武护山 · 玄墨龟蛇',
    '云穹 · 玄武既济',
    '仰观浓淡玄墨云塑龟蛇与天镜倒影水火既济',
    '轻滚滚轮或按 ESC 返回云道',
    '再观玄武云显',
  ],
  zixiao_hotspot: [
    '殿',
    '紫霄大殿 · 局部精赏',
    '',
    '已聚焦大殿建筑局部并展开高清细部实拍',
    '左右切换殿宇三景 · 轻滚或 ESC 返回广场',
    '重绘丹青',
  ],
  zixiao_censer: [
    '鼎',
    '紫霄崇台 · 丹墀宝鼎',
    '广场 · 崇台宝鼎',
    '崇台清烟徐徐升起，仰望重檐紫霄大殿',
    '轻滚滚轮或按 ESC 返回广场',
    '再起崇台清烟',
  ],
  window: [
    '赏',
    '武当实景鉴赏',
    '',
    '移动八卦光标可微倾画框并流光细察',
    '左右键切换画窗 · 轻滚或 ESC 返回',
    '重绘丹青',
  ],
};

const WONDER_TOAST_MAP: Readonly<Record<string, string>> = {
  taiji_cloud: '已得云印 ·「太极拨云」云海印记落笺',
  feishu_nanyan: '已得云印 ·「福鼠临崖」朱砂小印落笺',
  xuanwu_summit: '已得云印 ·「玄武既济」鎏金暗纹落笺',
};

const HOVER_COPY: Readonly<Record<string, readonly [string, string]>> = {
  artifact: ['一柱十二梁 · 全木榫卯构', '点击近观并拆解十二道全木榫卯梁枋'],
  dragon: ['元代龙头香 · 绝壁悬石梁', '点击近观元代绝壁龙梁实景'],
  golden_hall: ['天柱金顶 · 永乐铜殿', '点击细赏明永乐十四年铜铸鎏金金殿'],
  taiji_master: ['云深见势 · 孤崖云手', '点击远观云崖墨松间太极云手气韵'],
  feishu: ['南岩小飞鼠 · 灵鼯掠云壑', '点击引动红白鼯鼠栖松跃翔 · 解锁福印'],
  xuanwu: ['玄武龟蛇 · 水火既济', '点击细赏北方七宿玄武水火既济云象'],
  zixiao_censer: ['紫霄宝鼎 · 崇台清烟', '点击细赏明代皇家道观丹墀礼序'],
};

const KIND_ID_MAP: Readonly<Record<string, string>> = {
  artifact: 'twelve_beams',
  dragon: DRAGON_INFO.id,
  golden_hall: GOLDEN_HALL_INFO.id,
  taiji_master: TAIJI_MASTER_INFO.id,
  taiji_cloud: TAIJI_CLOUD_INFO.id,
  feishu: FEISHU_INFO.id,
  xuanwu: XUANWU_INFO.id,
  zixiao_censer: ZIXIAO_CENSER_INFO.id,
};

export interface SummitPoolBounds {
  readonly centerZ?: number;
  readonly rimRadius?: number;
}

/** Shared accurate water basin interior check for hover ripples and click splashes across Terraces 1-4. */
export function isPointInTerraceWater(
  tIdx: number,
  x: number,
  z: number,
  summitPool?: SummitPoolBounds,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (tIdx === 1) {
    return isPointInTerrace1Water(x, z) && x > -3.7 && x < redWallCenterX(z) - 0.39;
  }
  if (tIdx === 2) {
    return x > -7.0 && x < 7.0 && z < -67.5 && z > -85.3;
  }
  if (tIdx === 3) {
    return x > -4.12 && x < 4.28 && z < -121.2 && z > -162.0;
  }
  const centerZ = summitPool?.centerZ ?? -206.2;
  const rimR = summitPool?.rimRadius ?? 22.0;
  return Math.hypot(x, z - centerZ) < rimR - 0.6;
}

function createFloatTagButton(titleText: string, subText: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'fl-tag';
  el.tabIndex = -1;
  const em = document.createElement('em');
  em.textContent = titleText;
  const small = document.createElement('small');
  const dot = document.createElement('i');
  dot.className = 'fl-dot';
  small.append(dot, subText);
  el.append(em, small);
  return el;
}

/**
 * Museum-Cinema Inspection Stage, Raycaster Hover/Click, Keyboard Navigation,
 * 3D Floating Artwork Labels, Auto-Fade Altitude Ruler, Stage Caption & Bagua Cursor.
 */
export function createHudInspectAdapter({
  store,
  eventBus,
  camera,
  renderer,
  acts34,
  zixiaoDiorama = null,
  cloudIp = null,
  artifactGroup,
  windowEntries,
  interactables,
  raycaster,
  mirrorWater,
  wudangAudio,
}: HudInspectDeps): HudInspectAdapter {
  const { getActiveTerraceIdx, getActiveMirrorByIdx, hitPlanes, triggerRipple, spawnWaterClickFX } =
    mirrorWater;
  const { state } = store;

  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const hoverPill = byId('hoverPill');
  const hoverTitle = byId('hoverTitle');
  const hoverSub = byId('hoverSub');
  const inspectStage = byId('inspectStage');
  const insPrevBtn = byId<HTMLButtonElement>('insPrevBtn');
  const insNextBtn = byId<HTMLButtonElement>('insNextBtn');
  const insRepaintBtn = byId<HTMLButtonElement>('insRepaintBtn');
  const insExplodeBtn = byId<HTMLButtonElement>('insExplodeBtn');
  const insCloseBtn = byId<HTMLButtonElement>('insCloseBtn');
  const insSealEl = byId('insSeal');
  const insTagEl = byId('insTag');
  const insTitleEl = byId('insTitle');
  const insSubEl = byId('insSub');
  const insQuoteEl = byId('insQuote');
  const insMetaEl = byId('insMeta');
  const insIndexLabelEl = byId('insIndexLabel');
  const insIndexNumEl = byId('insIndexNum');
  const insHintEl = byId('insHint');

  const gateLayer = byId('gateLayer');
  const gateArchWrap = byId('gateArchWrap');
  const gatePeaks = byId('gatePeaks');
  const gateCloudBand = byId('gateCloudBand');
  const altRulerEl = byId('altRuler');
  const altReadoutNum = byId('altReadoutNum');
  const altReadoutPlace = byId('altReadoutPlace');
  const altFill = byId('altFill');
  const altStops =
    typeof document !== 'undefined'
      ? Array.from(document.querySelectorAll<HTMLButtonElement>('.alt-stop[data-p]'))
      : [];
  const altStopPs = altStops.map((b) => Number(b.dataset.p) || 0);
  const stageCaption = byId('stageCaption');
  const capKickerEl = byId('capKicker');
  const capTitleEl = byId('capTitle');
  const capDescEl = byId('capDesc');
  const scrollCue = byId('scrollCue');
  const floatLabelsEl = byId('floatLabels');
  const wonderToastEl = byId('wonderToast');
  const topBarEl =
    typeof document !== 'undefined' && typeof document.querySelector === 'function'
      ? document.querySelector('.top-bar')
      : null;

  let lastRippleTs = -10;
  let altWakeTimer = 0;
  let capRestTimer = 0;
  let topBarRestTimer = 0;
  let capMorphTimer = 0;
  let wonderToastTimer = 0;
  let inspectFocusRaf = 0;
  let activeStageIdx = -1;
  let inspectReturnFocusEl: Element | null = null;
  let disposed = false;

  if (inspectStage) inspectStage.inert = true;
  if (floatLabelsEl) floatLabelsEl.inert = true;

  const cleanups: Array<() => void> = [];
  const listen = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  function isOverlayModalOpen(): boolean {
    if (state.runtime.modalOpen) return true;
    if (typeof document === 'undefined') return false;
    return (
      document.body.classList.contains('shichen-open') ||
      document.body.classList.contains('lightbox-open')
    );
  }

  function showWonderToast(id: string): void {
    if (!wonderToastEl) return;
    const msg = WONDER_TOAST_MAP[id];
    if (!msg) return;
    wonderToastEl.textContent = msg;
    wonderToastEl.classList.add('show');
    clearTimeout(wonderToastTimer);
    wonderToastTimer = window.setTimeout(() => {
      wonderToastEl.classList.remove('show');
    }, 3400);
  }

  const baguaCursor = createBaguaCursorController({
    store,
    topBarEl,
    altRulerEl,
    stageCaption,
    scrollCue,
    inspectStage,
  });

  function clear3DHoverChrome(): void {
    state.interaction.hoveredObj = null;
    hoverPill?.classList.remove('show');
    if (renderer.domElement) renderer.domElement.style.cursor = 'default';
    baguaCursor.clear();
  }

  function wakeAltRuler(): void {
    if (!altRulerEl) return;
    altRulerEl.classList.add('awake');
    clearTimeout(altWakeTimer);
    altWakeTimer = window.setTimeout(() => {
      altRulerEl.classList.remove('awake');
    }, 1350);
  }

  function wakeStageCaption(): void {
    if (!stageCaption) return;
    stageCaption.classList.remove('resting');
    clearTimeout(capRestTimer);
    capRestTimer = window.setTimeout(() => {
      stageCaption.classList.add('resting');
    }, 4200);
  }

  function scheduleTopBarRest(): void {
    if (!topBarEl) return;
    clearTimeout(topBarRestTimer);
    if (
      !state.runtime.entered ||
      state.runtime.inEpilogue ||
      state.runtime.interludeActive ||
      state.interaction.inspecting ||
      state.route.currentP <= 0.03
    ) {
      topBarRestTimer = 0;
      topBarEl.classList.remove('resting');
      return;
    }
    topBarRestTimer = window.setTimeout(() => {
      topBarRestTimer = 0;
      if (
        !disposed &&
        state.runtime.entered &&
        !state.runtime.inEpilogue &&
        !state.runtime.interludeActive &&
        !state.interaction.inspecting &&
        state.route.currentP > 0.03
      ) {
        topBarEl.classList.add('resting');
      }
    }, 2800);
  }

  function wakeTopBar(): void {
    if (!topBarEl) return;
    topBarEl.classList.remove('resting');
    scheduleTopBarRest();
  }

  listen(topBarEl, 'pointerenter', () => {
    clearTimeout(topBarRestTimer);
    topBarRestTimer = 0;
    topBarEl?.classList.remove('resting');
  });
  listen(topBarEl, 'pointerleave', () => {
    scheduleTopBarRest();
  });
  listen(topBarEl, 'focusin', () => {
    clearTimeout(topBarRestTimer);
    topBarRestTimer = 0;
    topBarEl?.classList.remove('resting');
  });
  listen(topBarEl, 'focusout', () => {
    scheduleTopBarRest();
  });

  function populateInspectStage(
    info: InspectableInfo,
    { kind, winIdx = -1 }: { readonly kind: InspectKind; readonly winIdx?: number },
  ): void {
    const parts = info.title.split('·').map((s) => s.trim());
    const meta = INSPECT_META[kind] ?? INSPECT_META.window;
    const [seal, idxLabel, idxNumRaw, hintLine1, hintLine2, actionLabel] = meta;
    const totalCount = kind === 'zixiao_hotspot' ? ZIXIAO_HOTSPOTS.length : WINDOWS.length;
    const idxNum =
      idxNumRaw ||
      `${String(winIdx + 1).padStart(2, '0')} / ${String(totalCount).padStart(2, '0')}`;

    if (insSealEl) insSealEl.textContent = seal;
    if (insTagEl) insTagEl.textContent = info.tag;
    if (insTitleEl) {
      insTitleEl.textContent =
        parts.length > 1 && parts[0] && parts[1] ? `${parts[0]}\n${parts[1]}` : info.title;
    }
    if (insSubEl) insSubEl.textContent = info.sub;
    if (insQuoteEl) insQuoteEl.textContent = `“${info.quote}”`;
    if (insMetaEl) insMetaEl.textContent = info.meta;
    if (insIndexLabelEl) insIndexLabelEl.textContent = idxLabel;
    if (insIndexNumEl) insIndexNumEl.textContent = idxNum;

    const isAct1Win = kind === 'window' && info.actId === 'act1';
    if (insHintEl && typeof document !== 'undefined') {
      const h1 = isAct1Win ? '推开雕花格扇拨云见山，移动八卦光标可察 2.5D 景深' : hintLine1;
      const h2 = isAct1Win ? '左右键切换画窗 · 轻滚或 ESC 返回' : hintLine2;
      insHintEl.replaceChildren(
        document.createTextNode(h1),
        document.createElement('br'),
        document.createTextNode(h2),
      );
    }

    const canStep = kind === 'window' || kind === 'zixiao_hotspot';
    if (insPrevBtn) insPrevBtn.hidden = !canStep;
    if (insNextBtn) insNextBtn.hidden = !canStep;
    if (insRepaintBtn) {
      insRepaintBtn.hidden = !actionLabel;
      if (actionLabel) {
        insRepaintBtn.textContent = isAct1Win ? '推窗拨云' : actionLabel;
      }
    }
    const isBeams = kind === 'artifact';
    if (insExplodeBtn) insExplodeBtn.hidden = !isBeams;

    if (inspectStage && !inspectStage.classList.contains('open')) {
      inspectReturnFocusEl = document.activeElement;
    }
    document.body.classList.add('inspecting');
    if (inspectStage) {
      inspectStage.classList.add('open');
      inspectStage.inert = false;
      inspectStage.setAttribute('aria-hidden', 'false');
    }
    wudangAudio.setInspectDucking(true);
    if (inspectFocusRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(inspectFocusRaf);
      inspectFocusRaf = 0;
    }
    if (typeof requestAnimationFrame === 'function') {
      inspectFocusRaf = requestAnimationFrame(() => {
        inspectFocusRaf = 0;
        if (!disposed && insCloseBtn && state.interaction.inspecting) {
          insCloseBtn.focus({ preventScroll: true });
        }
      });
    }
  }

  function beginInspect(
    target: InspectTarget,
    info: InspectableInfo,
    kind: InspectKind,
    winIdx = -1,
  ): void {
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    state.route.wheelExitGuard =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    state.interaction.hoveredObj = null;
    if (renderer.domElement) renderer.domElement.style.cursor = 'default';
    state.interaction.inspecting = target;
    populateInspectStage(info, { kind, winIdx });
    hoverPill?.classList.remove('show');
    baguaCursor.invalidateHudCache();
    eventBus.emit('inspect:opened', { target });
  }

  function inspectWindow(
    win: CorridorWindow,
    { replayInk = true }: { readonly replayInk?: boolean } = {},
  ): void {
    const winIdx = windowEntries.findIndex((e) => e.win.id === win.id);
    if (winIdx === -1) return;
    const entry = windowEntries[winIdx];
    if (!entry) return;

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(38.0 * 0.5));
    const isWide = typeof window !== 'undefined' ? window.innerWidth > 820 : true;
    const wFrac = isWide ? 0.39 : 0.78;
    const hFrac = isWide ? 0.54 : 0.42;
    const maxCorridorDist = Math.abs(entry.normal.z) > 0.7 ? 9.4 : 7.35;
    const dist = Math.min(
      maxCorridorDist,
      Math.max(win.h / (2 * tanHalf * hFrac), win.w / (2 * tanHalf * camera.aspect * wFrac)),
    );
    const focusCenter = entry.basePos
      .clone()
      .addScaledVector(entry.normal, entry.isPortal ? -0.1 : 0.36);
    const camDist = entry.isPortal ? dist * 1.15 : dist;

    if (replayInk) {
      entry.animVal = 0.0;
    }

    const target: InspectTarget = {
      kind: 'window',
      id: win.id,
      win,
      winEntry: entry,
      winIdx,
      viewP: typeof win.stopP === 'number' ? win.stopP : state.route.currentP,
      camPos: focusCenter.clone().addScaledVector(entry.normal, camDist),
      lookPos: focusCenter.clone(),
    };
    beginInspect(target, win, 'window', winIdx);
    wudangAudio.playDaoistQing({
      gain: 0.28,
      rate: PENTATONIC_RATES.QING_G4,
      pan: wudangAudio.computePanFrom3D(entry.basePos.x, entry.basePos.z, camera),
    });
  }

  function inspectArtifact(): void {
    const c = artifactGroup.position.clone();
    const target: InspectTarget = {
      kind: 'artifact',
      id: 'twelve_beams',
      viewP: 0.265,
      camPos: new THREE.Vector3(c.x + 3.35, c.y + 0.46, c.z + 5.65),
      lookPos: new THREE.Vector3(c.x, c.y - 0.22, c.z),
    };
    beginInspect(target, TWELVE_BEAMS_INFO, 'artifact');
    wudangAudio.playDaoistQing({
      gain: 0.28,
      rate: PENTATONIC_RATES.QING_E4,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
    });
  }

  function inspectDragon(): void {
    const grp = acts34?.dragonArtifactGroup;
    const c = grp ? grp.position.clone() : new THREE.Vector3(-5.48, TERRACE3_Y + 2.0, -144.6);
    const fwd = grp
      ? new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion).normalize()
      : new THREE.Vector3(0.35, 0, 0.94);
    const target: InspectTarget = {
      kind: 'dragon',
      id: DRAGON_INFO.id,
      viewP: 0.685,
      camPos: c
        .clone()
        .addScaledVector(fwd, 6.15)
        .add(new THREE.Vector3(0, 0.54, 0)),
      lookPos: c.clone().add(new THREE.Vector3(0, 0.54, 0)),
    };
    acts34?.triggerDragonIncense?.();
    beginInspect(target, DRAGON_INFO, 'dragon');
    wudangAudio.playTempleBell({
      gain: 0.44,
      rate: PENTATONIC_RATES.BELL_A2,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
      duckDb: -2.6,
    });
  }

  function inspectGoldenHall(): void {
    const c = (
      acts34?.goldenHallAnchor ??
      acts34?.goldenHallGroup?.position ??
      new THREE.Vector3(0, TERRACE4_Y, -232.8)
    ).clone();
    const target: InspectTarget = {
      kind: 'golden_hall',
      id: GOLDEN_HALL_INFO.id,
      viewP: 0.975,
      camPos: new THREE.Vector3(c.x, c.y + 4.85, c.z + 18.6),
      lookPos: new THREE.Vector3(c.x, c.y + 4.7, c.z),
      orbitCenter: c.clone(),
      orbitRadius: 18.6,
      orbitY: c.y + 4.85,
      orbitAmp: 0.3,
      orbitT0: state.camera.simTime || 0,
    };
    beginInspect(target, GOLDEN_HALL_INFO, 'golden_hall');
    wudangAudio.playTempleBell({
      gain: 0.62,
      rate: PENTATONIC_RATES.BELL_G2,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
      duckDb: -3.4,
    });
  }

  function openStaticInspect({
    kind,
    id,
    viewP,
    camPos,
    lookPos,
    info,
    onEnter,
    playSound,
  }: {
    readonly kind: InspectKind;
    readonly id: string;
    readonly viewP: number;
    readonly camPos: THREE.Vector3;
    readonly lookPos: THREE.Vector3;
    readonly info: InspectableInfo;
    readonly onEnter?: () => void;
    readonly playSound?: () => void;
  }): void {
    const target: InspectTarget = { kind, id, viewP, camPos, lookPos };
    beginInspect(target, info, kind);
    onEnter?.();
    playSound?.();
  }

  function inspectTaijiMaster(): void {
    const mp = cloudIp?.MASTER_POS;
    const mx = mp ? mp.x : -14.2;
    const my = mp ? mp.y : 1.45;
    const mz = mp ? mp.z : -46.8;
    openStaticInspect({
      kind: 'taiji_master',
      id: TAIJI_MASTER_INFO.id,
      viewP: 0.14,
      info: TAIJI_MASTER_INFO,
      camPos: new THREE.Vector3(mx + 6.0, my + 1.3, mz + 9.7),
      lookPos: new THREE.Vector3(mx, my + 2.0, mz),
      onEnter: () => {
        state.interaction.masterSeen = true;
        cloudIp?.triggerTaijiMasterPulse?.();
      },
      playSound: () =>
        wudangAudio.playDaoistQing({ gain: 0.3, rate: PENTATONIC_RATES.QING_E4, pan: -0.45 }),
    });
  }

  function inspectTaijiCloud(): void {
    openStaticInspect({
      kind: 'taiji_cloud',
      id: TAIJI_CLOUD_INFO.id,
      viewP: 0.305,
      info: TAIJI_CLOUD_INFO,
      camPos: new THREE.Vector3(0.0, TERRACE2_Y + 2.3, STAIR_Z1 + 9.4),
      lookPos: new THREE.Vector3(0.0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36),
      onEnter: () => cloudIp?.triggerTaijiCloudPulse?.({ silent: true }),
      playSound: () => {
        wudangAudio.playDaoistQing({ gain: 0.32, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
        wudangAudio.playSilkWindSwish?.({ pan: 0, intensity: 0.72 });
      },
    });
  }

  function inspectFeishu(): void {
    openStaticInspect({
      kind: 'feishu',
      id: FEISHU_INFO.id,
      viewP: 0.655,
      info: FEISHU_INFO,
      camPos: new THREE.Vector3(-4.55, TERRACE3_Y + 2.48, -132.35),
      lookPos: new THREE.Vector3(-7.65, TERRACE3_Y + 2.18, -135.75),
      onEnter: () => cloudIp?.triggerFeishuGlide?.(),
      playSound: () => {
        const pan = wudangAudio.computePanFrom3D(-7.65, -135.75, camera);
        wudangAudio.playDaoistQing({ gain: 0.3, rate: PENTATONIC_RATES.QING_C5, pan });
        wudangAudio.playFeishuChirp?.({ pan, intensity: 0.72 });
      },
    });
  }

  function inspectZixiaoHotspot(
    spot: ZixiaoHotspot,
    { replayInk = true }: { readonly replayInk?: boolean } = {},
  ): void {
    if (!zixiaoDiorama) return;
    const spotIdx = ZIXIAO_HOTSPOTS.findIndex((s) => s.id === spot.id);
    if (spotIdx === -1) return;
    const pose = zixiaoDiorama.showDetailForHotspot(spot, { replayInk });
    if (!pose) return;
    const target: InspectTarget = {
      kind: 'zixiao_hotspot',
      id: spot.id,
      spot,
      spotIdx,
      viewP: typeof spot.stopP === 'number' ? spot.stopP : 0.46,
      camPos: pose.camPos,
      lookPos: pose.lookPos,
    };
    beginInspect(target, spot, 'zixiao_hotspot', spotIdx);
    wudangAudio.playDaoistQing({
      gain: 0.3,
      rate: PENTATONIC_RATES.QING_G4,
      pan: wudangAudio.computePanFrom3D(pose.lookPos.x, pose.lookPos.z, camera),
    });
  }

  function inspectZixiaoCenser(): void {
    const c = zixiaoDiorama?.censerPos
      ? zixiaoDiorama.censerPos.clone()
      : new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.1);
    openStaticInspect({
      kind: 'zixiao_censer',
      id: ZIXIAO_CENSER_INFO.id,
      viewP: 0.46,
      info: ZIXIAO_CENSER_INFO,
      camPos: new THREE.Vector3(c.x - 0.85, c.y + 1.55, c.z + 4.35),
      lookPos: new THREE.Vector3(c.x, c.y + 1.5, c.z),
      onEnter: () => zixiaoDiorama?.triggerCenserPlume?.(),
      playSound: () => {
        wudangAudio.playTempleBell({
          gain: 0.4,
          rate: PENTATONIC_RATES.BELL_A2,
          pan: 0,
          duckDb: -2.4,
        });
        wudangAudio.playIncenseCrackle?.({ pan: 0, intensity: 0.62 });
      },
    });
  }

  function inspectXuanwu(): void {
    openStaticInspect({
      kind: 'xuanwu',
      id: XUANWU_INFO.id,
      viewP: 0.975,
      info: XUANWU_INFO,
      camPos: new THREE.Vector3(0.0, TERRACE4_Y + 3.45, -197.5),
      lookPos: new THREE.Vector3(0.0, TERRACE4_Y + 10.4, cloudIp?.XUANWU_POS?.z ?? -246.5),
      onEnter: () => cloudIp?.replayXuanwuApparition?.({ forceReset: false }),
      playSound: () =>
        wudangAudio.playTempleBell({
          gain: 0.56,
          rate: PENTATONIC_RATES.BELL_G2,
          pan: 0,
          duckDb: -3.2,
        }),
    });
  }

  function closeDrawer(): void {
    const wasOpen = Boolean(state.interaction.inspecting);
    state.interaction.inspecting = null;
    state.interaction.hoveredObj = null;
    state.interaction.beamsExploded = false;
    hoverPill?.classList.remove('show');
    if (renderer.domElement) renderer.domElement.style.cursor = 'default';
    if (pendingPointer.hasPointer) {
      pendingPointer.dirty = true;
      pendingPointer.fromMove = false;
    }
    baguaCursor.invalidateHudCache();
    if (inspectFocusRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(inspectFocusRaf);
      inspectFocusRaf = 0;
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('inspecting');
    }
    if (inspectStage) {
      inspectStage.classList.remove('open');
      inspectStage.inert = true;
      inspectStage.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      wudangAudio.setInspectDucking(false);
      eventBus.emit('inspect:closed');
    }
    if (
      wasOpen &&
      inspectReturnFocusEl instanceof HTMLElement &&
      inspectReturnFocusEl.isConnected
    ) {
      try {
        inspectReturnFocusEl.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors.
      }
    }
    inspectReturnFocusEl = null;
  }

  function stepInspect(delta: number): boolean {
    const cur = state.interaction.inspecting;
    if (!cur) return false;
    if (cur.kind === 'window' && typeof cur.winIdx === 'number') {
      const idx = (cur.winIdx + delta + WINDOWS.length) % WINDOWS.length;
      const win = WINDOWS[idx];
      if (win) inspectWindow(win, { replayInk: true });
      return true;
    }
    if (cur.kind === 'zixiao_hotspot' && typeof cur.spotIdx === 'number') {
      const idx = (cur.spotIdx + delta + ZIXIAO_HOTSPOTS.length) % ZIXIAO_HOTSPOTS.length;
      const spot = ZIXIAO_HOTSPOTS[idx];
      if (spot) inspectZixiaoHotspot(spot, { replayInk: true });
      return true;
    }
    return false;
  }

  listen(insCloseBtn, 'click', closeDrawer);
  listen(insPrevBtn, 'click', () => stepInspect(-1));
  listen(insNextBtn, 'click', () => stepInspect(1));
  listen(insRepaintBtn, 'click', () => {
    const cur = state.interaction.inspecting;
    if (!cur) return;
    if (cur.kind === 'window' && cur.winEntry) {
      cur.winEntry.animVal = 0.0;
      wudangAudio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
    } else if (cur.kind === 'zixiao_hotspot') {
      zixiaoDiorama?.replayDetailInk?.();
      wudangAudio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
    } else if (cur.kind === 'zixiao_censer') {
      zixiaoDiorama?.triggerCenserPlume?.();
      wudangAudio.playTempleBell({
        gain: 0.38,
        rate: PENTATONIC_RATES.BELL_A2,
        pan: 0,
        duckDb: -2.2,
      });
      wudangAudio.playIncenseCrackle?.({ pan: 0, intensity: 0.65 });
    } else if (cur.kind === 'dragon' && acts34) {
      acts34.triggerDragonIncense();
      wudangAudio.playTempleBell({
        gain: 0.42,
        rate: PENTATONIC_RATES.BELL_A2,
        pan: 0,
        duckDb: -2.4,
      });
    } else if (cur.kind === 'feishu' && cloudIp) {
      cloudIp.triggerFeishuGlide();
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_C5, pan: -0.25 });
      wudangAudio.playFeishuChirp?.({ pan: -0.25, intensity: 0.72 });
    } else if (cur.kind === 'xuanwu' && cloudIp) {
      cloudIp.replayXuanwuApparition();
      wudangAudio.playTempleBell({
        gain: 0.52,
        rate: PENTATONIC_RATES.BELL_G2,
        pan: 0,
        duckDb: -3.0,
      });
    } else if (cur.kind === 'taiji_master' && cloudIp) {
      cloudIp.triggerTaijiMasterPulse();
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_E4, pan: -0.45 });
    } else if (cur.kind === 'taiji_cloud' && cloudIp) {
      cloudIp.triggerTaijiCloudPulse({ silent: true });
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
      wudangAudio.playSilkWindSwish?.({ pan: 0, intensity: 0.72 });
    }
  });
  listen(insExplodeBtn, 'click', () => {
    state.interaction.beamsExploded = !state.interaction.beamsExploded;
    if (state.interaction.beamsExploded) state.interaction.beamsOpened = true;
    eventBus.emit('inspect:beams-toggled', { exploded: state.interaction.beamsExploded });
    wudangAudio.playWoodMortise({
      exploded: state.interaction.beamsExploded,
      gain: 0.34,
      pan: 0,
    });
  });

  for (const btn of altStops) {
    listen(btn, 'click', () => {
      if (!state.runtime.entered || state.runtime.interludeActive || state.route.portalZooming) {
        return;
      }
      mirrorWater.ancientMirror?.cancelDemo?.(true);
      if (state.interaction.inspecting) closeDrawer();
      const targetP = Number.parseFloat(btn.dataset.p || '0');
      eventBus.emit('journey:jump-requested', {
        targetP: Number.isFinite(targetP) ? targetP : 0,
        source: 'ruler',
      });
    });
  }

  if (typeof window !== 'undefined') {
    listen(window, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (state.runtime.interludeActive || isOverlayModalOpen()) return;
      if (e.key === 'Escape') {
        if (state.interaction.inspecting) closeDrawer();
        return;
      }
      if (state.interaction.inspecting && e.key === 'Tab' && inspectStage) {
        const focusables = Array.from(
          inspectStage.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter(
          (el) =>
            !el.hidden &&
            el.style.display !== 'none' &&
            (typeof window.getComputedStyle !== 'function' ||
              window.getComputedStyle(el).display !== 'none'),
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (first && last) {
          const cur = document.activeElement;
          if (e.shiftKey) {
            if (cur === first || !(cur instanceof HTMLElement) || !focusables.includes(cur)) {
              e.preventDefault();
              last.focus();
            }
          } else if (cur === last || !(cur instanceof HTMLElement) || !focusables.includes(cur)) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (state.interaction.inspecting && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        if (stepInspect(e.key === 'ArrowRight' ? 1 : -1)) {
          e.preventDefault();
          return;
        }
      }
      if (
        !state.runtime.entered ||
        state.route.portalZooming ||
        state.interaction.inspecting ||
        state.runtime.inEpilogue
      ) {
        return;
      }
      const targetEl = e.target instanceof Element ? e.target : null;
      if (
        e.defaultPrevented ||
        (e.key === ' ' && targetEl?.closest('button, a, summary, [role="button"]'))
      ) {
        return;
      }
      if (['ArrowDown', 'PageDown', ' ', 'ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        mirrorWater.ancientMirror?.markUserInteracted?.();
        eventBus.emit('journey:key-step', {
          direction: e.key.endsWith('Up') ? -1 : 1,
          page: e.key.startsWith('Page'),
          repeat: e.repeat,
        });
      }
    });
  }

  // Ensure hidden ancestor groups (e.g., Act 4 goldenHallGroup while still in Act 3) never intercept raycasts
  function isObjectWorldVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  }

  function findFirstVisibleHit(
    hits: readonly THREE.Intersection[],
    maxDist: number,
  ): THREE.Intersection | null {
    for (const h of hits) {
      if (h.distance >= maxDist) break;
      if (!isObjectWorldVisible(h.object)) continue;
      const ud = h.object.userData as InteractableUserData;
      const k = ud.kind;
      if (k === 'golden_hall' && camera.position.z > -184.0) continue;
      if (
        k === 'xuanwu' &&
        (camera.position.z > -184.0 || (cloudIp?.getXuanwuVisibility() ?? 1) < 0.32)
      ) {
        continue;
      }
      if (k === 'zixiao_hotspot' && (camera.position.z > -69.8 || camera.position.z < -94.5)) {
        continue;
      }
      if (k === 'zixiao_censer' && (camera.position.z > -62.5 || camera.position.z < -94.5)) {
        continue;
      }
      return h;
    }
    return null;
  }

  const visibleInteractables: THREE.Object3D[] = [];
  const pendingPointer = {
    x: 0,
    y: 0,
    dirty: false,
    fromMove: false,
    hasPointer: false,
    onCanvas: true,
    pointerType: 'mouse',
  };
  const lastHoverCamPos = new THREE.Vector3();
  const lastHoverCamQuat = new THREE.Quaternion();
  let lastHoverRouteP = Number.NaN;

  function checkWaterPoint(tIdx: number, x: number, z: number): boolean {
    return isPointInTerraceWater(tIdx, x, z, {
      centerZ: acts34?.SUMMIT_CENTER_Z,
      rimRadius: acts34?.RIM_RADIUS,
    });
  }

  function processPendingPointer(): void {
    if (!pendingPointer.dirty) return;
    const isMoveOrigin = pendingPointer.fromMove;
    pendingPointer.dirty = false;
    pendingPointer.fromMove = false;
    if (
      !state.runtime.entered ||
      state.runtime.interludeActive ||
      state.route.portalZooming ||
      state.runtime.inEpilogue ||
      isOverlayModalOpen()
    ) {
      return;
    }

    raycaster.setFromCamera(state.interaction.mouseNdc, camera);
    const hasWaterHit =
      typeof getActiveTerraceIdx === 'function' &&
      typeof getActiveMirrorByIdx === 'function' &&
      Array.isArray(hitPlanes);
    const tIdx = hasWaterHit ? getActiveTerraceIdx(camera.position.z) : 1;
    const activeMirror = hasWaterHit ? getActiveMirrorByIdx(tIdx) : null;
    const activeHit = hasWaterHit ? hitPlanes[tIdx - 1] : null;
    const wh = activeHit ? raycaster.intersectObject(activeHit) : [];

    if (state.interaction.inspecting) {
      hoverPill?.classList.remove('show');
      return;
    }

    visibleInteractables.length = 0;
    for (let i = 0; i < interactables.length; i += 1) {
      const obj = interactables[i];
      if (obj && isObjectWorldVisible(obj)) visibleInteractables.push(obj);
    }
    const firstHit = findFirstVisibleHit(
      raycaster.intersectObjects(visibleInteractables, false),
      52,
    );
    const firstWaterHit = wh[0];
    if (
      firstWaterHit &&
      activeMirror &&
      pendingPointer.onCanvas &&
      pendingPointer.pointerType !== 'touch' &&
      checkWaterPoint(tIdx, firstWaterHit.point.x, firstWaterHit.point.z)
    ) {
      state.interaction.cursorWorld.copy(firstWaterHit.point);
      if (
        isMoveOrigin &&
        !firstHit &&
        typeof triggerRipple === 'function' &&
        state.camera.simTime - lastRippleTs > 0.18
      ) {
        triggerRipple(
          activeMirror,
          state.interaction.cursorWorld.x,
          state.interaction.cursorWorld.z,
          0.55,
          state.camera.simTime,
        );
        lastRippleTs = state.camera.simTime;
      }
    }

    if (firstHit) {
      const hitObj = firstHit.object;
      state.interaction.hoveredObj = hitObj;
      lastHoverCamPos.copy(camera.position);
      lastHoverCamQuat.copy(camera.quaternion);
      lastHoverRouteP = state.route.currentP;
      if (renderer.domElement) renderer.domElement.style.cursor = 'pointer';
      const ud = hitObj.userData as InteractableUserData;
      const k = ud.kind ?? '';
      const copyPair = HOVER_COPY[k];
      if (copyPair && hoverTitle && hoverSub) {
        hoverTitle.textContent = copyPair[0];
        hoverSub.textContent = copyPair[1];
      } else if (k === 'zixiao_hotspot' && ud.spot && hoverTitle && hoverSub) {
        hoverTitle.textContent = ud.spot.title;
        hoverSub.textContent = '点击直接聚焦紫霄大殿该处局部细赏';
      } else if (ud.win && hoverTitle && hoverSub) {
        hoverTitle.textContent = ud.win.title;
        hoverSub.textContent = '点击水墨细赏实拍与建筑解读';
      }
      if (hoverPill) {
        const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
        const clampedY = Math.max(36, Math.min(Math.max(36, winH - 36), pendingPointer.y));
        hoverPill.style.left = `${pendingPointer.x}px`;
        hoverPill.style.top = `${clampedY}px`;
        hoverPill.classList.toggle('flip-left', pendingPointer.x > winW - 260);
        hoverPill.classList.add('show');
      }
    } else {
      state.interaction.hoveredObj = null;
      if (renderer.domElement) renderer.domElement.style.cursor = 'default';
      hoverPill?.classList.remove('show');
    }
  }

  if (typeof window !== 'undefined') {
    listen(window, 'pointermove', (ev) => {
      const e = ev as PointerEvent;
      const winW = Math.max(1, window.innerWidth);
      const winH = Math.max(1, window.innerHeight);
      state.interaction.mouseNdc.set((e.clientX / winW) * 2 - 1, -(e.clientY / winH) * 2 + 1);
      pendingPointer.x = e.clientX;
      pendingPointer.y = e.clientY;
      pendingPointer.onCanvas = e.target === renderer.domElement;
      pendingPointer.pointerType = e.pointerType || 'mouse';
      pendingPointer.hasPointer = true;
      pendingPointer.fromMove = true;
      pendingPointer.dirty = true;
    });
  }

  mirrorWater.ancientMirror?.bindPointerGuards?.(renderer.domElement);
  listen(renderer.domElement, 'pointerup', (ev) => {
    const e = ev as PointerEvent;
    const tap = mirrorWater.ancientMirror
      ? mirrorWater.ancientMirror.consumeValidTap(e, renderer.domElement)
      : { valid: true };
    if (
      !state.runtime.entered ||
      state.runtime.interludeActive ||
      state.route.portalZooming ||
      state.runtime.inEpilogue ||
      !tap.valid ||
      isOverlayModalOpen()
    ) {
      return;
    }

    const winW = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1280;
    const winH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 720;
    state.interaction.mouseNdc.set((e.clientX / winW) * 2 - 1, -(e.clientY / winH) * 2 + 1);
    raycaster.setFromCamera(state.interaction.mouseNdc, camera);

    if (!state.interaction.inspecting) {
      const hit = findFirstVisibleHit(raycaster.intersectObjects([...interactables], false), 52);
      if (hit) {
        const obj = hit.object;
        const ud = obj.userData as InteractableUserData;
        const k = ud.kind;
        if (k === 'artifact') inspectArtifact();
        else if (k === 'dragon') inspectDragon();
        else if (k === 'golden_hall') inspectGoldenHall();
        else if (k === 'taiji_master') inspectTaijiMaster();
        else if (k === 'feishu') inspectFeishu();
        else if (k === 'xuanwu') inspectXuanwu();
        else if (k === 'zixiao_hotspot' && ud.spot) inspectZixiaoHotspot(ud.spot);
        else if (k === 'zixiao_censer') inspectZixiaoCenser();
        else if (ud.win) inspectWindow(ud.win);
        return;
      }

      if (
        typeof getActiveTerraceIdx === 'function' &&
        typeof getActiveMirrorByIdx === 'function' &&
        Array.isArray(hitPlanes)
      ) {
        const tIdx = getActiveTerraceIdx(camera.position.z);
        const activeMirror = getActiveMirrorByIdx(tIdx);
        const activeHit = hitPlanes[tIdx - 1];
        const wh = activeHit ? raycaster.intersectObject(activeHit) : [];
        const firstWater = wh[0];
        if (firstWater && firstWater.distance < 65) {
          const pt = firstWater.point;
          if (checkWaterPoint(tIdx, pt.x, pt.z) && typeof spawnWaterClickFX === 'function') {
            const playAudio = mirrorWater.ancientMirror
              ? mirrorWater.ancientMirror.shouldPlayClickAudio(state.camera.simTime)
              : true;
            spawnWaterClickFX(pt.x, activeMirror.yPos, pt.z, activeMirror, state.camera.simTime, {
              revealAncient: tIdx === 1,
              playAudio,
            });
          }
        }
      }
    } else {
      closeDrawer();
    }
  });

  // 3D-Projected Clickable Floating Artwork Cues
  const floatLabelNodes: FloatLabelNode[] = [];
  if (typeof document !== 'undefined') {
    for (const we of windowEntries) {
      const shortTitle = we.win.shortLabel ?? (we.win.title.split('·')[0]?.trim() || we.win.title);
      const altMatch = we.win.tag.match(/(\d+M)/);
      const altStr = altMatch?.[1] ?? `${we.win.altitudeM || 720}M`;
      const subLine = we.win.shortLabel
        ? '点击入画细赏远眺实景'
        : `${we.isPortal ? '推窗' : '点击'}入画细赏 · ${altStr}`;
      const el = createFloatTagButton(shortTitle, subLine);
      listen(el, 'click', (e) => {
        e.stopPropagation();
        if (
          state.runtime.entered &&
          !state.runtime.interludeActive &&
          !state.route.portalZooming &&
          !state.interaction.inspecting &&
          !state.runtime.inEpilogue &&
          !isOverlayModalOpen()
        ) {
          inspectWindow(we.win);
        }
      });
      floatLabelsEl?.appendChild(el);
      floatLabelNodes.push({ el, kind: 'window', we, cachedW: 160, cachedH: 74, visible: false });
    }

    if (floatLabelsEl) {
      const landmarkLabelSpecs: ReadonlyArray<readonly [string, string, string, () => void]> = [
        ['artifact', '一柱十二梁', '点击拆解 3D 榫卯 · 600M', inspectArtifact],
        ['dragon', '南岩龙头香', '近观元代绝壁龙梁 · 1050M', inspectDragon],
        ['golden_hall', '天柱金殿', '明永乐铜铸金殿 · 1612M', inspectGoldenHall],
        ['taiji_master', '云深见势', '孤崖墨松 · 宗师起势 · 600M', inspectTaijiMaster],
        ['taiji_cloud', '太极拨云', '轻划云幕推雾见宫 · 720M', inspectTaijiCloud],
        ['feishu', '南岩小飞鼠', '轻点引灵鼯掠云 · 1050M', inspectFeishu],
        ['xuanwu', '玄武龟蛇', '水火既济云穹显象 · 1612M', inspectXuanwu],
        ['zixiao_censer', '紫霄宝鼎', '崇台丹墀清烟 · 780M', inspectZixiaoCenser],
      ];
      for (const [kind, title, sub, onClick] of landmarkLabelSpecs) {
        const el = createFloatTagButton(title, sub);
        listen(el, 'click', (e) => {
          e.stopPropagation();
          if (
            state.runtime.entered &&
            !state.runtime.interludeActive &&
            !state.route.portalZooming &&
            !state.interaction.inspecting &&
            !state.runtime.inEpilogue &&
            !isOverlayModalOpen()
          ) {
            onClick();
          }
        });
        floatLabelsEl.appendChild(el);
        floatLabelNodes.push({ el, kind, cachedW: 160, cachedH: 74, visible: false });
      }

      if (zixiaoDiorama && Array.isArray(zixiaoDiorama.hotspotEntries)) {
        for (const he of zixiaoDiorama.hotspotEntries) {
          const el = createFloatTagButton(he.spot.shortLabel, '轻点局部放大 · 780M');
          listen(el, 'click', (e) => {
            e.stopPropagation();
            if (
              state.runtime.entered &&
              !state.runtime.interludeActive &&
              !state.route.portalZooming &&
              !state.interaction.inspecting &&
              !state.runtime.inEpilogue &&
              !isOverlayModalOpen()
            ) {
              inspectZixiaoHotspot(he.spot);
            }
          });
          floatLabelsEl.appendChild(el);
          floatLabelNodes.push({
            el,
            kind: 'zixiao_hotspot',
            hotspotPos: he.worldPos,
            cachedW: 160,
            cachedH: 74,
            visible: false,
          });
        }
      }
    }
  }

  let labelMetricsDirty = true;
  let cachedTopBarSafeY = typeof window !== 'undefined' && window.innerWidth <= 820 ? 72 : 84;
  let lastLabelsAriaHidden: string | null = null;
  function invalidateLabelMetrics(): void {
    labelMetricsDirty = true;
  }
  if (typeof window !== 'undefined') {
    listen(window, 'resize', invalidateLabelMetrics, { passive: true });
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        if (!disposed) invalidateLabelMetrics();
      })
      .catch(() => {});
  }

  function refreshLabelMetricsIfNeeded(): void {
    if (!labelMetricsDirty) return;
    labelMetricsDirty = false;
    const topBarRect =
      topBarEl && typeof topBarEl.getBoundingClientRect === 'function'
        ? topBarEl.getBoundingClientRect()
        : null;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    cachedTopBarSafeY =
      topBarRect && topBarRect.bottom > 20 && topBarRect.bottom < 160
        ? Math.ceil(topBarRect.bottom) + 14
        : winW <= 820
          ? 72
          : 84;
    for (const item of floatLabelNodes) {
      const rawW = item.el.offsetWidth;
      const rawH = item.el.offsetHeight;
      item.cachedW = rawW > 40 && rawW < 520 ? rawW : 160;
      item.cachedH = rawH > 24 && rawH < 200 ? rawH : 74;
    }
  }

  const projVec = new THREE.Vector3();
  const dragonFallbackPos = new THREE.Vector3(-5.48, TERRACE3_Y + 2.0, -144.6);
  const hallFallbackPos = new THREE.Vector3(0, TERRACE4_Y, -232.8);

  function updateFloatingArtworkLabels(): void {
    if (state.interaction.hoveredObj && !pendingPointer.dirty) {
      const camMoved =
        camera.position.distanceToSquared(lastHoverCamPos) > 0.0025 ||
        Math.abs(camera.quaternion.dot(lastHoverCamQuat)) < 0.99998 ||
        Math.abs(state.route.currentP - lastHoverRouteP) > 0.0005;
      if (camMoved) {
        if (pendingPointer.hasPointer) {
          pendingPointer.dirty = true;
          pendingPointer.fromMove = false;
        } else {
          state.interaction.hoveredObj = null;
          hoverPill?.classList.remove('show');
          if (renderer.domElement) renderer.domElement.style.cursor = 'default';
        }
      }
    }
    processPendingPointer();
    if (!floatLabelsEl) return;
    const show = Boolean(
      state.runtime.entered &&
      (state.route.currentP <= 0.855 || state.route.currentP >= 0.96) &&
      !state.runtime.interludeActive &&
      !state.route.portalZooming &&
      !state.interaction.inspecting &&
      !state.runtime.inEpilogue &&
      !isOverlayModalOpen(),
    );
    if (show) refreshLabelMetricsIfNeeded();
    const ariaHidden = show ? 'false' : 'true';
    if (ariaHidden !== lastLabelsAriaHidden) {
      lastLabelsAriaHidden = ariaHidden;
      floatLabelsEl.setAttribute('aria-hidden', ariaHidden);
      floatLabelsEl.inert = !show;
    }

    const topBarSafeY = cachedTopBarSafeY;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;

    const hideTag = (item: FloatLabelNode): void => {
      if (!item.visible) return;
      item.visible = false;
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      item.el.tabIndex = -1;
    };

    for (const item of floatLabelNodes) {
      if (!show) {
        hideTag(item);
        continue;
      }
      let maxDist = 23.5;
      let minDist = 4.2;

      if (item.kind === 'artifact') {
        projVec.set(
          artifactGroup.position.x,
          artifactGroup.position.y + 1.54,
          artifactGroup.position.z,
        );
      } else if (item.kind === 'dragon') {
        if (camera.position.z > -123.5 || camera.position.z < -172.0) {
          hideTag(item);
          continue;
        }
        const dp = acts34?.dragonArtifactGroup?.position ?? dragonFallbackPos;
        projVec.set(dp.x, dp.y + 2.82, dp.z);
        maxDist = 29.0;
      } else if (item.kind === 'golden_hall') {
        if (camera.position.z > -184.0) {
          hideTag(item);
          continue;
        }
        const hp = acts34?.goldenHallAnchor ?? acts34?.goldenHallGroup?.position ?? hallFallbackPos;
        projVec.set(hp.x - 8.4, hp.y + 6.8, hp.z);
        maxDist = 44.0;
      } else if (item.kind === 'taiji_master') {
        if (!cloudIp || !cloudIp.masterVignette || !cloudIp.masterVignette.visible) {
          hideTag(item);
          continue;
        }
        const mp = cloudIp.MASTER_POS;
        projVec.set(mp.x, mp.y + 4.5, mp.z);
        maxDist = 44.0;
        minDist = 14.0;
      } else if (item.kind === 'taiji_cloud') {
        projVec.set(0.0, TERRACE2_Y + 5.72, STAIR_Z1 + 0.15);
        maxDist = 28.0;
        minDist = 3.0;
      } else if (item.kind === 'feishu') {
        if (camera.position.z > -104.2 || camera.position.z < -172.0) {
          hideTag(item);
          continue;
        }
        projVec.set(-7.65, TERRACE3_Y + 3.28, -135.75);
        maxDist = 34.0;
        minDist = 5.0;
      } else if (item.kind === 'xuanwu') {
        const xwVis = cloudIp?.getXuanwuVisibility() ?? (cloudIp?.xuanwuMesh?.visible ? 1.0 : 0.0);
        if (
          !cloudIp ||
          !cloudIp.xuanwuMesh ||
          !cloudIp.xuanwuMesh.visible ||
          xwVis < 0.34 ||
          camera.position.z > -166.0
        ) {
          hideTag(item);
          continue;
        }
        projVec.set(7.4, TERRACE4_Y + 12.2, cloudIp.XUANWU_POS?.z ?? -246.5);
        maxDist = 64.0;
      } else if (item.kind === 'zixiao_censer') {
        if (
          !zixiaoDiorama ||
          !zixiaoDiorama.censerPos ||
          camera.position.z > -62.5 ||
          camera.position.z < -83.2
        ) {
          hideTag(item);
          continue;
        }
        const cp = zixiaoDiorama.censerPos;
        projVec.set(cp.x + 1.65, cp.y + 1.68, cp.z);
        maxDist = 26.0;
        minDist = 3.5;
      } else if (item.kind === 'zixiao_hotspot' && item.hotspotPos) {
        if (camera.position.z > -69.8 || camera.position.z < -91.5) {
          hideTag(item);
          continue;
        }
        projVec.set(item.hotspotPos.x, item.hotspotPos.y + 0.18, item.hotspotPos.z);
        maxDist = 50.0;
        minDist = 4.5;
      } else if (item.we) {
        const w = item.we.win;
        if (
          (w.actId === 'act2' && camera.position.z > -65.5) ||
          (w.actId === 'act3' && camera.position.z > -104.2) ||
          (w.actId === 'act4' && camera.position.z > -164.0)
        ) {
          hideTag(item);
          continue;
        }
        projVec.set(w.pos[0], w.pos[1] + w.h * 0.5 + (w.actId === 'act3' ? 0.16 : 0.44), w.pos[2]);
      } else {
        hideTag(item);
        continue;
      }

      const dist = projVec.distanceTo(camera.position);
      projVec.project(camera);
      if (projVec.z >= 1 || dist > maxDist || dist < minDist) {
        hideTag(item);
        continue;
      }

      let sx = (projVec.x * 0.5 + 0.5) * winW;
      const sy = (-projVec.y * 0.5 + 0.5) * winH;
      const scVal = THREE.MathUtils.clamp(1.06 - dist * 0.014, 0.8, 1.0);
      const halfW = Math.max(70, item.cachedW * scVal * 0.5);
      const labelTopY = sy - item.cachedH * scVal;
      const isFarWonder =
        item.kind === 'taiji_master' || item.kind === 'feishu' || item.kind === 'xuanwu';
      if (sy < 96 || labelTopY < topBarSafeY || sy > winH - 95) {
        hideTag(item);
        continue;
      }
      if (isFarWonder) {
        if (sx < 0 || sx > winW) {
          hideTag(item);
          continue;
        }
        const minX = halfW + 18;
        const maxX = Math.max(minX, winW - halfW - 108);
        sx = THREE.MathUtils.clamp(sx, minX, maxX);
      } else if (sx - halfW < 16 || sx + halfW > winW - 108) {
        hideTag(item);
        continue;
      }

      const fadeStart = maxDist - 6.0;
      const topFade = THREE.MathUtils.smoothstep(labelTopY, topBarSafeY, topBarSafeY + 26);
      const isAct2Tag = item.kind === 'zixiao_censer' || item.kind === 'zixiao_hotspot';
      const isAct4Tag = item.kind === 'xuanwu' || item.kind === 'golden_hall';
      const act2CurtainClear =
        1.0 - THREE.MathUtils.smoothstep(state.interaction.act2CurtainVis || 0, 0.0, 0.08);
      // Act 2 entry pacing: foreground 紫霄宝鼎 reveals first upon entering the courtyard (-62.5 -> -67.5),
      // while the 3 Zixiao Main Hall detail tags reveal slightly ahead of the 780M stop (-69.8 -> -73.2).
      const act2Gate =
        item.kind === 'zixiao_censer'
          ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -67.5, -62.5)) * act2CurtainClear
          : isAct2Tag
            ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -73.2, -69.8)) * act2CurtainClear
            : 1.0;
      const xuanwuVisGate =
        item.kind === 'xuanwu'
          ? THREE.MathUtils.smoothstep(cloudIp?.getXuanwuVisibility() ?? 1.0, 0.36, 0.68)
          : 1.0;
      const act4Gate = isAct4Tag
        ? (1.0 - THREE.MathUtils.smoothstep(state.interaction.act4CurtainVis || 0, 0.0, 0.08)) *
          xuanwuVisGate
        : 1.0;

      const op =
        THREE.MathUtils.smoothstep(dist, minDist, minDist + 3.0) *
        (1.0 - THREE.MathUtils.smoothstep(dist, fadeStart, maxDist)) *
        topFade *
        act2Gate *
        act4Gate *
        0.94;
      item.visible = true;
      item.el.style.opacity = op.toFixed(3);
      const isLive = op > 0.25;
      item.el.classList.toggle('is-live', isLive);
      item.el.tabIndex = isLive ? 0 : -1;
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scVal.toFixed(3)})`;
    }
  }

  let lastAltReadoutInt = Number.NaN;
  let lastAltFillTransform = '';
  let scrollCueShown = true;

  function updateStageUI(p: number, alt: number): void {
    state.route.lastKnownAlt = alt;
    const altInt = Math.round(alt);
    if (altReadoutNum && altInt !== lastAltReadoutInt) {
      lastAltReadoutInt = altInt;
      altReadoutNum.textContent = `ALT ${alt}M`;
    }
    const cp = THREE.MathUtils.clamp(p, 0, 1);
    let fillFrac = cp;
    if (altStopPs.length > 1) {
      let seg = altStopPs.length - 2;
      for (let i = 0; i < altStopPs.length - 1; i += 1) {
        const nextStopP = altStopPs[i + 1];
        if (nextStopP !== undefined && cp <= nextStopP) {
          seg = i;
          break;
        }
      }
      const p0 = altStopPs[seg] ?? 0;
      const p1 = altStopPs[seg + 1] ?? 1;
      const localU = p1 > p0 ? THREE.MathUtils.clamp((cp - p0) / (p1 - p0), 0, 1) : 0;
      fillFrac = (seg + localU) / (altStopPs.length - 1);
    }
    if (altFill) {
      const nextFill = `scaleY(${fillFrac.toFixed(4)})`;
      if (nextFill !== lastAltFillTransform) {
        lastAltFillTransform = nextFill;
        altFill.style.transform = nextFill;
      }
    }
    if (p > 0.045 && scrollCue && scrollCueShown) {
      scrollCueShown = false;
      scrollCue.classList.remove('show');
    }
    if (p <= 0.03) {
      if (topBarRestTimer) {
        clearTimeout(topBarRestTimer);
        topBarRestTimer = 0;
      }
      topBarEl?.classList.remove('resting');
    } else if (topBarEl && !topBarRestTimer && !topBarEl.classList.contains('resting')) {
      scheduleTopBarRest();
    }

    const stageP = state.runtime.inEpilogue ? p : Math.min(p, 0.965);
    const st = STAGES.find((s) => stageP <= s.maxP) ?? STAGES[STAGES.length - 1];
    if (st && st.idx !== activeStageIdx) {
      activeStageIdx = st.idx;
      if (altReadoutPlace) altReadoutPlace.textContent = st.place;
      const stopTarget = st.stopIdx ?? st.idx;
      altStops.forEach((b, i) => b.classList.toggle('active', i === stopTarget));
      wakeAltRuler();
      wakeStageCaption();
      wakeTopBar();
      if (stageCaption) {
        stageCaption.classList.add('morphing');
        clearTimeout(capMorphTimer);
        capMorphTimer = window.setTimeout(() => {
          if (capKickerEl) capKickerEl.textContent = st.kicker;
          if (capTitleEl) capTitleEl.textContent = st.title;
          if (capDescEl) capDescEl.textContent = st.desc;
          stageCaption.classList.remove('morphing');
          baguaCursor.invalidateHudCache();
        }, 220);
      }
    }
  }

  function trackDwell(dt: number, vel: number): void {
    if (state.route.currentP > 0.92) return;
    if (
      !state.runtime.entered ||
      state.runtime.interludeActive ||
      state.route.portalZooming ||
      state.runtime.inEpilogue
    ) {
      return;
    }
    if (activeStageIdx >= 0) {
      store.recordStageDwell(String(activeStageIdx), dt);
    }
    const inspecting = state.interaction.inspecting;
    if (inspecting) {
      const iid =
        inspecting.kind === 'window' && inspecting.win
          ? inspecting.win.id
          : inspecting.kind === 'zixiao_hotspot' && inspecting.spot
            ? inspecting.spot.id
            : KIND_ID_MAP[inspecting.kind];
      if (iid) store.recordWindowDwell(iid, dt * 2.2);
    } else if (vel < 0.06) {
      let bestId: string | null = null;
      let bestD = 18.0;
      for (const we of windowEntries) {
        const d = camera.position.distanceTo(we.basePos);
        if (d < bestD) {
          bestD = d;
          bestId = we.win.id;
        }
      }
      if (
        zixiaoDiorama &&
        Array.isArray(zixiaoDiorama.hotspotEntries) &&
        camera.position.z < -66 &&
        camera.position.z > -94
      ) {
        for (const he of zixiaoDiorama.hotspotEntries) {
          const d = camera.position.distanceTo(he.worldPos) * 0.62;
          if (d < bestD) {
            bestD = d;
            bestId = he.spot.id;
          }
        }
      }
      const lms: ReadonlyArray<readonly [string, THREE.Vector3 | null | undefined, number]> = [
        ['twelve_beams', artifactGroup.position, 14.0],
        [DRAGON_INFO.id, acts34?.dragonArtifactGroup?.position, 16.0],
        [GOLDEN_HALL_INFO.id, acts34?.goldenHallAnchor ?? acts34?.goldenHallGroup?.position, 34.0],
        [TAIJI_MASTER_INFO.id, cloudIp?.MASTER_POS, 26.0],
        [FEISHU_INFO.id, cloudIp?.FEISHU_PERCH_POS, 22.0],
        [XUANWU_INFO.id, cloudIp?.XUANWU_POS, 47.0],
        [ZIXIAO_CENSER_INFO.id, zixiaoDiorama?.censerPos, 16.0],
      ];
      for (const [id, pos, maxD] of lms) {
        if (!pos) continue;
        const d = camera.position.distanceTo(pos);
        if (d < maxD && d * (18.0 / maxD) < bestD) {
          bestD = d * (18.0 / maxD);
          bestId = id;
        }
      }
      if (bestId) store.recordWindowDwell(bestId, dt);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    clearTimeout(altWakeTimer);
    clearTimeout(capRestTimer);
    clearTimeout(topBarRestTimer);
    clearTimeout(capMorphTimer);
    clearTimeout(wonderToastTimer);
    if (inspectFocusRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(inspectFocusRaf);
      inspectFocusRaf = 0;
    }
    for (const cleanup of cleanups) {
      cleanup();
    }
    cleanups.length = 0;
    for (const node of floatLabelNodes) {
      node.el.remove();
    }
    floatLabelNodes.length = 0;
    baguaCursor.dispose();
  }

  return {
    hoverPill,
    hoverTitle,
    hoverSub,
    inspectStage,
    insPrevBtn,
    insNextBtn,
    insRepaintBtn,
    insExplodeBtn,
    gateLayer,
    gateArchWrap,
    gatePeaks,
    gateCloudBand,
    altRulerEl,
    stageCaption,
    scrollCue,
    floatLabelsEl,
    wakeAltRuler,
    wakeStageCaption,
    inspectWindow,
    inspectArtifact,
    inspectDragon,
    inspectGoldenHall,
    inspectTaijiMaster,
    inspectTaijiCloud,
    inspectFeishu,
    inspectXuanwu,
    inspectZixiaoHotspot,
    inspectZixiaoCenser,
    showWonderToast,
    closeDrawer,
    clear3DHoverChrome,
    updateFloatingArtworkLabels,
    updateBaguaCursor: (dt: number) => baguaCursor.update(dt),
    trackDwell,
    getActiveStageIdx: () => activeStageIdx,
    updateStageUI,
    dispose,
  };
}
