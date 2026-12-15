/**
 * Wudang Epilogue — Section 1 (Act 4 1.2s Gather-Qi Hold & Cinnabar Seal Ink-Bloom Ritual)
 * & Section 2 (V9 3D Dual-Sided Shichen Postcard Modal, 360° Drag Physics & Export Controller)
 */

import type { SpatialAudioEngine } from '../../audio';
import {
  CLOUD_WONDER_META,
  CURATED_SEAL_CHARS,
  computeCardDragRelease,
  computeDaoistTimestamp,
  createCard3DState,
  createShichenExportController,
  faceIndexFromAngle,
  isBackFaceIndex,
  renderPostcardBack,
  renderPostcardFront,
  stepCard3DPhysics,
  type CloudWonderId,
  type ShichenConfig,
  type ShichenExportFormat,
  type ShichenExportMeta,
  type ShichenRenderMeta,
} from '../../shichen';
import {
  isReducedMotion,
  sanitizePreviewImageUrl,
  setDialogVisibility,
  vibrateSafe,
} from './dom-security';
import { buildResolvedShichenConfig } from './epilogue-data';
import type {
  EpilogueBehaviorStats,
  EpilogueState,
  HoldPhase,
  LiveShichenInfo,
  OpenShichenModalOptions,
  RitualAndModalState,
  SealChargePhase,
  ShichenModalCloseInfo,
} from './types';

const HOLD_DURATION_MS = 1200;
const AUTO_COMMIT_AFTER_FULL_MS = 1150;
const HOLD_DEFAULT_TEXT = '长按太极聚气 · 势满松手落印取笺';
const ARC_CIRCUMFERENCE = 2 * Math.PI * 44; // r = 44 in SVG viewBox 0 0 100 100
const SHICHEN_DEFAULT_HINT =
  '左右拖拽 360° 盘玩或轻点翻面 · 轻点朱砂白文印可换一字 · 武当实景鎏金典藏';
const CLOSE_LABEL_DEFAULT = '关闭';
const CLOSE_LABEL_TO_EPILOGUE = '收笺入终章';
const DRAG_THRESHOLD_PX = 6;

export interface SealAndModalOptions {
  readonly audio: SpatialAudioEngine;
  readonly onPlayBell?: () => void;
  readonly onSealChargeChange?: ((charge: number, phase: SealChargePhase) => void) | null;
  readonly getBehaviorStats?: () => EpilogueBehaviorStats;
  readonly ensureArtworksPreloaded?: () => void;
  readonly isLightboxOpen?: () => boolean;
  readonly onModalOpened?: (() => void) | null;
  readonly onModalClosed?: (info: ShichenModalCloseInfo) => void;
  readonly getFullState?: () => EpilogueState;
}

export interface SealAndModalController {
  readonly setSummitTriggerVisible: (visible: boolean) => void;
  readonly openShichenModal: (
    opts?: OpenShichenModalOptions,
  ) => EpilogueState | RitualAndModalState;
  readonly closeShichenModal: (opts?: { readonly suppressCallback?: boolean }) => void;
  readonly exportShichen: (format?: ShichenExportFormat) => ShichenExportMeta | null;
  readonly flipCardByStep: (dir?: number, withSound?: boolean) => void;
  readonly closeSavePreview: () => void;
  readonly isModalOpen: () => boolean;
  readonly isSaveSheetOpen: () => boolean;
  readonly getSaveSheetEl: () => HTMLElement | null;
  readonly getModalEl: () => HTMLElement | null;
  readonly getLiveShichenState: () => LiveShichenInfo;
  readonly getRitualAndModalState: () => RitualAndModalState;
  readonly dispose: () => void;
}

export function createSealAndModalController({
  audio,
  onPlayBell = () => {},
  onSealChargeChange = null,
  getBehaviorStats = () => ({}),
  ensureArtworksPreloaded = () => {},
  isLightboxOpen = () => false,
  onModalOpened = null,
  onModalClosed = () => {},
  getFullState,
}: SealAndModalOptions): SealAndModalController {
  const byId = <T extends Element = HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const triggerEl = byId<HTMLElement>('shichenTrigger');
  const holdBtn = byId<HTMLButtonElement>('shichenHoldBtn');
  const holdArc = byId<SVGElement>('shichenHoldArc');
  const holdStatusEl = byId<HTMLElement>('shichenHoldStatus');
  const quickBtn = byId<HTMLButtonElement>('shichenQuickBtn');
  const qiStageEl = byId<HTMLElement>('shichenQiStage');
  const sealBloomEl = byId<HTMLElement>('shichenSealBloom');

  const modalEl = byId<HTMLElement>('shichenModal');
  const modalBackdrop = byId<HTMLElement>('shichenBackdrop');
  const closeBtn = byId<HTMLButtonElement>('shichenCloseBtn');
  const closeLabelEl = byId<HTMLElement>('shichenCloseLabel');
  const daoistCodeEl = byId<HTMLElement>('shichenDaoistCode');
  const memoryLineEl = byId<HTMLElement>('shichenMemoryLine');
  const cardStageEl = byId<HTMLElement>('shichenCardStage');
  const cardGlowEl = byId<HTMLElement>('shichenCardGlow');
  const cardTiltEl = byId<HTMLElement>('shichenCardTilt');
  const cardFlipperEl = byId<HTMLElement>('shichenCardFlipper');
  const frontCanvasEl = byId<HTMLCanvasElement>('shichenFrontCanvas');
  const backCanvasEl = byId<HTMLCanvasElement>('shichenBackCanvas');
  const frontSheenEl = cardStageEl?.querySelector<HTMLElement>('.sh-card-sheen-front') ?? null;
  const backSheenEl = cardStageEl?.querySelector<HTMLElement>('.sh-card-sheen-back') ?? null;
  const edgeGlintEls = cardStageEl
    ? Array.from(cardStageEl.querySelectorAll<HTMLElement>('.sh-edge-glint'))
    : [];
  const flipBtn = byId<HTMLButtonElement>('shichenFlipBtn');
  const flipLabelEl = byId<HTMLElement>('shichenFlipLabel');
  const sealCycleBtn = byId<HTMLButtonElement>('shichenSealBtn');
  const sealCycleLabelEl = byId<HTMLElement>('shichenSealLabel');
  const exportWallBtn = byId<HTMLButtonElement>('shichenExportWallBtn');
  const exportCardBtn = byId<HTMLButtonElement>('shichenExportCardBtn');
  const exportHintEl = byId<HTMLElement>('shichenExportHint');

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

  let triggerVisible = false;
  let modalOpen = false;
  let modalOpenedFromSealBloom = false;
  let disposed = false;
  let activeConfig: ShichenConfig | null = null;
  let lastRenderMeta: ShichenRenderMeta | null = null;
  let modalReturnFocusEl: Element | null = null;

  // Press-and-hold 1.2s Gather-Qi & Release-to-Cinnabar-Seal state machine
  // Phases: 'idle' -> 'charging' (0..1.2s) -> 'ready' (hold peak, awaiting release) -> 'stamping' (ink bloom)
  let holdPhase: HoldPhase = 'idle';
  let holdProgressVal = 0;
  let holdStartTs = 0;
  let holdRaf = 0;
  let holdMidVibrated = false;
  let holdAutoCommitTimer = 0;
  let holdHintResetTimer = 0;
  let sealOpenTimer = 0;
  let sealResetTimer = 0;
  let holdBtnSealedTimer = 0;
  let holdPressX = 0.5;
  let holdPressY = 0.5;
  let holdPointerId: number | null = null;
  let saveSheetReturnFocusEl: Element | null = null;

  // 3D Card state (3-layer tactile motion: 1.2s entrance, idle sway, 360° drag + inertia + magnetic snap)
  let isCardBack = false;
  let backCanvasDirty = false;
  let frontMeta: ShichenRenderMeta | null = null;
  let backMeta: ShichenRenderMeta | null = null;
  let cachedStageRect: DOMRect | null = null;
  let cachedStageWidth = 640;
  let cachedCanvasRect: DOMRect | null = null;
  let cachedCanvasSideBack: boolean | null = null;
  let modalClockTimer = 0;
  let saveSheetEl: HTMLElement | null = null;
  let saveSheetBlobUrl: string | null = null;

  const exportCtrl = createShichenExportController({
    getActiveConfig: () => activeConfig,
    ensureActiveConfig: () => {
      if (!activeConfig) activeConfig = buildResolvedShichenConfig({}, getBehaviorStats);
      return activeConfig;
    },
    ensureArtworksPreloaded,
    setHint: (msg) => {
      if (exportHintEl) appendWrappedNoBreak(exportHintEl, msg, /[^·\s]+/g);
    },
    openSavePreview: (...args) => openSavePreview(...args),
    onAssetsReady: (info) => {
      if (!modalOpen || !activeConfig) return;
      if (info.motifReady && !info.stampReady) redrawShichenPreview({ frontOnly: true });
      else if (!info.motifReady && info.stampReady) redrawShichenPreview({ backOnly: true });
      else redrawShichenPreview();
    },
  });

  const cancelPendingExport = (opts?: { clearSnapshot?: boolean }) => exportCtrl.cancel(opts);
  const card3D = createCard3DState();

  if (holdArc) {
    holdArc.style.strokeDasharray = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
    holdArc.style.strokeDashoffset = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
  }
  if (triggerEl) triggerEl.inert = true;
  if (modalEl) modalEl.inert = true;

  /* ==========================================================================
     1. ACT 4 FLOATING 1.2-SECOND GATHER-QI & RELEASE-TO-SEAL TAIJI RITUAL
     ========================================================================== */
  function clearHoldTimers(): void {
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = 0;
    }
    if (holdAutoCommitTimer) {
      clearTimeout(holdAutoCommitTimer);
      holdAutoCommitTimer = 0;
    }
    if (holdHintResetTimer) {
      clearTimeout(holdHintResetTimer);
      holdHintResetTimer = 0;
    }
  }

  function syncQiStageOrigin(): void {
    if (!qiStageEl || !holdBtn) return;
    const rect = holdBtn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      qiStageEl.style.setProperty('--qi-x', `${(rect.left + rect.width * 0.5).toFixed(1)}px`);
      qiStageEl.style.setProperty('--qi-y', `${(rect.top + rect.height * 0.5).toFixed(1)}px`);
    }
  }

  function setHoldStatusText(text: string, mode: '' | 'charging' | 'ready' | 'hint' = ''): void {
    if (!holdStatusEl) return;
    holdStatusEl.textContent = text;
    holdStatusEl.classList.toggle('is-holding', mode === 'charging');
    holdStatusEl.classList.toggle('is-charged', mode === 'ready');
    holdStatusEl.classList.toggle('is-hint', mode === 'hint');
  }

  function resetStampingState(): void {
    if (sealOpenTimer) {
      clearTimeout(sealOpenTimer);
      sealOpenTimer = 0;
    }
    if (sealResetTimer) {
      clearTimeout(sealResetTimer);
      sealResetTimer = 0;
    }
    if (holdBtnSealedTimer) {
      clearTimeout(holdBtnSealedTimer);
      holdBtnSealedTimer = 0;
    }
    if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
    if (holdBtn) holdBtn.classList.remove('is-holding', 'is-charged', 'is-sealed');
    if (holdPhase === 'stamping') holdPhase = 'idle';
    holdPointerId = null;
  }

  function setHoldProgress(u: number): void {
    const clamped = Math.max(0, Math.min(1, u));
    holdProgressVal = clamped;
    const eased = clamped * clamped * (3 - 2 * clamped);
    if (holdArc) {
      holdArc.style.strokeDashoffset = `${(ARC_CIRCUMFERENCE * (1 - clamped)).toFixed(2)}`;
    }
    if (holdBtn) {
      holdBtn.style.setProperty('--hold-p', clamped.toFixed(3));
      holdBtn.style.setProperty('--taiji-rot', `${(eased * 360).toFixed(1)}deg`);
      holdBtn.style.setProperty('--bagua-rot', `${(-clamped * 180).toFixed(1)}deg`);
    }
    if (qiStageEl) qiStageEl.style.setProperty('--qi', eased.toFixed(3));
    try {
      onSealChargeChange?.(eased, holdPhase);
    } catch {
      // Ignore external callback errors.
    }
  }

  function cancelHold({ early = false }: { readonly early?: boolean } = {}): void {
    const wasActive = holdPhase === 'charging' || holdPhase === 'ready';
    clearHoldTimers();
    holdPhase = 'idle';
    holdMidVibrated = false;
    if (holdBtn) holdBtn.classList.remove('is-holding', 'is-charged');
    if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged');
    setHoldProgress(0);
    if (wasActive) {
      try {
        audio.releaseSealCharge({ completed: false });
      } catch {
        // Ignore audio errors when uninitialized.
      }
    }
    if (early) {
      setHoldStatusText('气未蓄满 · 请长按至圆环满格后松手', 'hint');
      holdHintResetTimer = window.setTimeout(() => {
        holdHintResetTimer = 0;
        if (holdPhase === 'idle') setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      }, 1500);
    } else {
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
    }
  }

  function setSummitTriggerVisible(visible: boolean): void {
    if (disposed) return;
    // Lazily preload Shichen postcard artworks ONLY once visitor reaches Act 4 Golden Summit
    if (visible) ensureArtworksPreloaded();
    const next = Boolean(visible) && !modalOpen;
    if (triggerVisible === next) return;
    triggerVisible = next;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('summit-trigger-visible', triggerVisible);
    }
    if (triggerEl) {
      triggerEl.classList.toggle('visible', triggerVisible);
      triggerEl.inert = !triggerVisible;
      triggerEl.toggleAttribute('inert', !triggerVisible);
      triggerEl.setAttribute('aria-hidden', triggerVisible ? 'false' : 'true');
    }
    if (!triggerVisible) {
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
      else if (holdPhase === 'stamping' && !modalOpen) {
        resetStampingState();
        setHoldProgress(0);
        setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      }
    }
  }

  function commitCinnabarSealBloom({
    pressX = holdPressX,
    pressY = holdPressY,
    quick = false,
  }: {
    readonly pressX?: number;
    readonly pressY?: number;
    readonly quick?: boolean;
  } = {}): void {
    if (disposed || holdPhase === 'stamping' || modalOpen) return;
    clearHoldTimers();
    if (sealOpenTimer) {
      clearTimeout(sealOpenTimer);
      sealOpenTimer = 0;
    }
    if (sealResetTimer) {
      clearTimeout(sealResetTimer);
      sealResetTimer = 0;
    }

    const hadCharge = holdPhase === 'ready' || holdPhase === 'charging';
    holdPhase = 'stamping';
    syncQiStageOrigin();

    if (holdBtn) {
      if (holdBtnSealedTimer) {
        clearTimeout(holdBtnSealedTimer);
        holdBtnSealedTimer = 0;
      }
      holdBtn.classList.remove('is-holding', 'is-charged');
      holdBtn.classList.add('is-sealed');
      holdBtnSealedTimer = window.setTimeout(() => {
        holdBtnSealedTimer = 0;
        holdBtn.classList.remove('is-sealed');
      }, 650);
    }
    setHoldStatusText('朱砂落纸 · 启笺', 'ready');
    vibrateSafe(24);

    if (hadCharge) {
      try {
        audio.releaseSealCharge({ completed: true });
      } catch {
        // Ignore audio errors.
      }
    } else {
      try {
        audio.playSealStamp({ gain: 0.58, pan: 0 });
      } catch {
        // Ignore audio errors.
      }
      try {
        audio.playPaperFlip({ gain: 0.28, pan: 0.05 });
      } catch {
        // Ignore audio errors.
      }
      try {
        onPlayBell();
      } catch {
        // Ignore bell callback errors.
      }
    }

    // Release 3D camera breath cleanly as cinnabar ink blooms outward
    try {
      onSealChargeChange?.(0, 'stamped');
    } catch {
      // Ignore external callback errors.
    }

    if (isReducedMotion()) {
      if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
      setHoldProgress(0);
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      holdPhase = 'idle';
      openShichenModal({ pressX, pressY, fromSealBloom: true });
      return;
    }

    if (qiStageEl) {
      qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
      if (sealBloomEl) void sealBloomEl.offsetWidth;
      qiStageEl.classList.add('is-stamping');
    }

    sealOpenTimer = window.setTimeout(
      () => {
        sealOpenTimer = 0;
        setHoldProgress(0);
        setHoldStatusText(HOLD_DEFAULT_TEXT, '');
        openShichenModal({ pressX, pressY, fromSealBloom: true });
      },
      quick ? 170 : 215,
    );

    sealResetTimer = window.setTimeout(() => {
      sealResetTimer = 0;
      if (qiStageEl) qiStageEl.classList.remove('is-stamping');
      if (holdPhase === 'stamping') holdPhase = 'idle';
    }, 760);
  }

  function tickHold(now: number): void {
    if (disposed || holdPhase !== 'charging') return;
    const u = Math.min(1, (now - holdStartTs) / HOLD_DURATION_MS);
    setHoldProgress(u);
    try {
      audio.updateSealCharge(u);
    } catch {
      // Ignore audio errors.
    }

    if (!holdMidVibrated && u >= 0.55) {
      holdMidVibrated = true;
      vibrateSafe(8);
    }

    if (u < 0.36) setHoldStatusText(`凝息聚气 · 云岚初聚 ${Math.round(u * 100)}%`, 'charging');
    else if (u < 0.74) setHoldStatusText(`铜磬渐鸣 · 灵气归元 ${Math.round(u * 100)}%`, 'charging');
    else if (u < 1.0) setHoldStatusText(`朱砂欲成 · 势满将发 ${Math.round(u * 100)}%`, 'charging');

    if (u >= 1) {
      holdPhase = 'ready';
      holdRaf = 0;
      if (holdBtn) {
        holdBtn.classList.remove('is-holding');
        holdBtn.classList.add('is-charged');
      }
      if (qiStageEl) qiStageEl.classList.add('is-charged');
      setHoldStatusText('势满印成 · 松手落纸启笺', 'ready');
      try {
        onSealChargeChange?.(1.0, 'ready');
      } catch {
        // Ignore callback errors.
      }
      vibrateSafe([14, 28, 18]);
      // Graceful safety auto-commit if user continues holding past peak without lifting finger
      holdAutoCommitTimer = window.setTimeout(() => {
        holdAutoCommitTimer = 0;
        if (holdPhase === 'ready') {
          commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
        }
      }, AUTO_COMMIT_AFTER_FULL_MS);
      return;
    }
    holdRaf = requestAnimationFrame(tickHold);
  }

  function beginHoldCharge(clientX: number, clientY: number): void {
    if (disposed || holdPhase !== 'idle' || modalOpen) return;
    clearHoldTimers();
    const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1;
    const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 1;
    holdPressX = Math.max(0.05, Math.min(0.95, clientX / vw));
    holdPressY = Math.max(0.05, Math.min(0.95, clientY / vh));
    holdPhase = 'charging';
    holdMidVibrated = false;
    holdStartTs = performance.now();
    syncQiStageOrigin();
    if (holdBtn) {
      if (holdBtnSealedTimer) {
        clearTimeout(holdBtnSealedTimer);
        holdBtnSealedTimer = 0;
      }
      holdBtn.classList.remove('is-sealed');
      holdBtn.classList.add('is-holding');
    }
    if (qiStageEl) qiStageEl.classList.add('is-active');
    setHoldStatusText('凝息聚气 · 云岚初聚 0%', 'charging');
    try {
      audio.startSealCharge();
    } catch {
      // Ignore audio errors.
    }
    setHoldProgress(0.01);
    holdRaf = requestAnimationFrame(tickHold);
  }

  if (holdBtn) {
    listen(holdBtn, 'contextmenu', (e) => e.preventDefault());
    listen(holdBtn, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (
        (e.button !== undefined && e.button !== 0) ||
        e.isPrimary === false ||
        holdPointerId !== null
      ) {
        return;
      }
      e.preventDefault();
      holdPointerId = e.pointerId ?? 0;
      if (holdBtn.setPointerCapture && e.pointerId !== undefined) {
        try {
          holdBtn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture failures.
        }
      }
      if (isReducedMotion()) {
        holdPointerId = null;
        const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1;
        const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 1;
        holdPressX = Math.max(0.05, Math.min(0.95, e.clientX / vw));
        holdPressY = Math.max(0.05, Math.min(0.95, e.clientY / vh));
        commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: true });
        return;
      }
      beginHoldCharge(e.clientX, e.clientY);
    });

    listen(holdBtn, 'pointerup', (ev) => {
      const e = ev as PointerEvent;
      if (holdPointerId !== null && (e.pointerId ?? 0) !== holdPointerId) return;
      holdPointerId = null;
      if (holdBtn.releasePointerCapture && e.pointerId !== undefined) {
        try {
          if (holdBtn.hasPointerCapture?.(e.pointerId)) holdBtn.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture release errors.
        }
      }
      if (holdPhase === 'ready') {
        commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
      } else if (holdPhase === 'charging') {
        cancelHold({ early: true });
      }
    });

    const abortHold = (ev: Event): void => {
      const e = ev as PointerEvent;
      if (holdPointerId !== null && e.pointerId !== undefined && e.pointerId !== holdPointerId)
        return;
      holdPointerId = null;
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
    };
    listen(holdBtn, 'pointercancel', abortHold);
    listen(holdBtn, 'lostpointercapture', abortHold);
    listen(holdBtn, 'pointerleave', (ev) => {
      const e = ev as PointerEvent;
      if (holdPointerId !== null && e.pointerId !== undefined && e.pointerId !== holdPointerId)
        return;
      if (
        (holdPhase === 'charging' || holdPhase === 'ready') &&
        (!holdBtn.hasPointerCapture || !holdBtn.hasPointerCapture(e.pointerId))
      ) {
        holdPointerId = null;
        cancelHold({ early: holdPhase === 'charging' });
      }
    });
    listen(holdBtn, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        commitCinnabarSealBloom({ pressX: 0.5, pressY: 0.48, quick: true });
      }
    });
    if (typeof window !== 'undefined') {
      listen(window, 'blur', () => {
        holdPointerId = null;
        if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
      });
    }
  }

  if (quickBtn) {
    listen(quickBtn, 'click', () => {
      commitCinnabarSealBloom({ pressX: 0.52, pressY: 0.44, quick: true });
    });
  }

  /* ==========================================================================
     2. V9 ZERO-CONFIG CENTERED 3D DUAL-SIDED 「武当云海时辰笺」 MODAL
     ========================================================================== */
  function invalidateCardRects(): void {
    cachedStageRect = null;
    cachedCanvasRect = null;
    cachedCanvasSideBack = null;
  }

  function getCachedStageRect(): DOMRect | null {
    if (!cardStageEl) return null;
    if (card3D.entranceActive) {
      const liveRect = cardStageEl.getBoundingClientRect();
      cachedStageWidth = liveRect.width > 0 ? liveRect.width : cardStageEl.clientWidth || 640;
      return liveRect;
    }
    if (!cachedStageRect) {
      cachedStageRect = cardStageEl.getBoundingClientRect();
      cachedStageWidth =
        cachedStageRect.width > 0 ? cachedStageRect.width : cardStageEl.clientWidth || 640;
    }
    return cachedStageRect;
  }

  function flushBackCanvasIfDirty(): void {
    if (!backCanvasDirty || !activeConfig || !backCanvasEl) return;
    backCanvasDirty = false;
    const onReady = (img: HTMLImageElement | null) => {
      if (img && modalOpen && activeConfig) redrawShichenPreview({ backOnly: true });
    };
    backMeta = renderPostcardBack(backCanvasEl, activeConfig, onReady);
    if (isCardBack) lastRenderMeta = backMeta;
  }

  function syncCardSideUI(nextBack: boolean, withSound = false): void {
    isCardBack = Boolean(nextBack);
    if (isCardBack) {
      flushBackCanvasIfDirty();
    }
    cachedCanvasRect = null;
    cachedCanvasSideBack = null;
    if (cardFlipperEl) cardFlipperEl.classList.toggle('is-back', isCardBack);
    if (flipBtn) flipBtn.classList.toggle('on-back', isCardBack);
    if (flipLabelEl) {
      flipLabelEl.textContent = isCardBack ? '翻回正面 · 细赏武当实景' : '翻面细赏花笺背面';
    }
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    if (withSound) {
      const now = performance.now();
      if (now - card3D.lastFlipSoundTs > 180) {
        card3D.lastFlipSoundTs = now;
        try {
          audio.playPaperFlip({ gain: 0.44, pan: isCardBack ? 0.14 : -0.14 });
        } catch {
          // Ignore audio errors.
        }
      }
    }
  }

  function syncFaceFromAngle(deg: number, withSound = false): void {
    const idx = faceIndexFromAngle(deg);
    if (idx !== card3D.lastFaceIdx) {
      card3D.lastFaceIdx = idx;
      syncCardSideUI(isBackFaceIndex(idx), withSound);
    }
  }

  function applyCard3DVisuals(
    ry: number,
    rx: number,
    sc: number,
    sx: number,
    sy: number,
    sOp: number,
  ): void {
    card3D.renderRotY = ry;
    card3D.renderRotX = rx;
    card3D.renderScale = sc;

    const radY = (ry * Math.PI) / 180;
    const sinY = Math.sin(radY);
    const absSinY = Math.abs(sinY);
    const absCosY = Math.abs(Math.cos(radY));
    const pullZ = -(absSinY * 220);

    if (cardTiltEl) {
      cardTiltEl.style.transform = `translate3d(0, 0, ${pullZ.toFixed(1)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateX(${rx.toFixed(2)}deg)`;
    }
    if (cardFlipperEl) cardFlipperEl.style.transform = `rotateY(${ry.toFixed(2)}deg)`;

    if (edgeGlintEls.length) {
      const glintOp = (0.16 + 0.84 * Math.pow(absSinY, 1.25)).toFixed(3);
      for (const el of edgeGlintEls) {
        el.style.opacity = glintOp;
      }
    }

    if (cardGlowEl) {
      cardGlowEl.style.transform = `translate3d(${(sinY * 14).toFixed(1)}px, 0, 0) scaleX(${(0.28 + 0.72 * absCosY).toFixed(3)})`;
      cardGlowEl.style.opacity = (0.52 + 0.48 * absCosY).toFixed(3);
    }

    const tx = Math.max(-24, Math.min(24, sx * 24));
    const ty = Math.max(-18, Math.min(18, sy * 18));
    const clampedOp = Math.max(0, Math.min(0.85, sOp)).toFixed(3);
    if (frontSheenEl) {
      frontSheenEl.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0)`;
      frontSheenEl.style.opacity = clampedOp;
    }
    if (backSheenEl) {
      backSheenEl.style.transform = `translate3d(${(-tx).toFixed(2)}%, ${ty.toFixed(2)}%, 0)`;
      backSheenEl.style.opacity = clampedOp;
    }
  }

  function snapCardInstant(faceIdx: number): void {
    const normY = isBackFaceIndex(faceIdx) ? 180 : 0;
    card3D.rotY = normY;
    card3D.targetRotY = normY;
    card3D.rotX = 0;
    card3D.velY = 0;
    card3D.velX = 0;
    card3D.lastFaceIdx = normY === 180 ? 1 : 0;
    applyCard3DVisuals(normY, 0, 1, 0, 0, 0);
  }

  function stopCard3DLoop(): void {
    if (card3D.rafId) {
      cancelAnimationFrame(card3D.rafId);
      card3D.rafId = 0;
    }
  }

  function stepCard3D(now: number): void {
    card3D.rafId = 0;
    if (!modalOpen || disposed || (typeof document !== 'undefined' && document.hidden)) return;

    const rawDt = card3D.lastTs ? (now - card3D.lastTs) / 1000 : 1 / 60;
    card3D.lastTs = now;
    const dt = Math.max(0.001, Math.min(0.16, rawDt));
    const wasEntranceActive = card3D.entranceActive;
    const { renderY, renderX, renderS, keepRunning } = stepCard3DPhysics(
      card3D,
      dt,
      now,
      isReducedMotion(),
    );
    if (wasEntranceActive && !card3D.entranceActive) {
      invalidateCardRects();
    }

    applyCard3DVisuals(renderY, renderX, renderS, card3D.sheenX, card3D.sheenY, card3D.sheenOp);
    if (keepRunning) card3D.rafId = requestAnimationFrame(stepCard3D);
  }

  function startCard3DLoop(): void {
    if (
      !modalOpen ||
      card3D.rafId ||
      disposed ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return;
    }
    card3D.lastTs = performance.now();
    card3D.rafId = requestAnimationFrame(stepCard3D);
  }

  function flipCardByStep(dir = 1, withSound = true): void {
    card3D.entranceActive = false;
    card3D.idleBlend = 0;
    const nextIdx = faceIndexFromAngle(card3D.targetRotY) + (dir < 0 ? -1 : 1);
    card3D.targetRotY = nextIdx * 180;
    card3D.targetRotX = 0;
    card3D.lastFaceIdx = nextIdx;
    syncCardSideUI(isBackFaceIndex(nextIdx), withSound);
    if (isReducedMotion()) snapCardInstant(nextIdx);
    else startCard3DLoop();
  }

  function appendWrappedNoBreak(container: HTMLElement, text: string, pattern: RegExp): void {
    container.textContent = '';
    if (typeof document === 'undefined' || !text) return;
    let lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      if (start > lastIndex) {
        container.appendChild(document.createTextNode(text.slice(lastIndex, start)));
      }
      const span = document.createElement('span');
      span.className = 'epi-nowrap';
      span.textContent = match[0];
      container.appendChild(span);
      lastIndex = start + match[0].length;
    }
    if (lastIndex < text.length) {
      container.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function syncShichenHeader(): void {
    if (!activeConfig) return;
    const altVal = activeConfig.altitude ?? activeConfig.motif?.alt ?? 1612;
    const curSeal = activeConfig.sealChar || activeConfig.motif?.hexChar || '道';
    const wonderNames = (activeConfig.unlockedWonders ?? [])
      .filter((id): id is CloudWonderId => Object.hasOwn(CLOUD_WONDER_META, id))
      .map((id) => CLOUD_WONDER_META[id].label);
    if (daoistCodeEl && typeof document !== 'undefined') {
      const codePrefix = activeConfig.daoist?.code ?? '';
      const fullCode = `${codePrefix}  ·  ALT ${altVal}M`;
      appendWrappedNoBreak(daoistCodeEl, fullCode, /百刻第\d+刻[\u4e00-\u9fa5]*|ALT\s+\d+M/g);
      if (wonderNames.length) {
        const badgeLine = document.createElement('span');
        badgeLine.className = 'sh-daoist-wonders';
        badgeLine.textContent = `云海印记：${wonderNames.join(' · ')}`;
        daoistCodeEl.appendChild(badgeLine);
      }
    }
    if (memoryLineEl) {
      const memText = activeConfig.memoryLine ?? '';
      appendWrappedNoBreak(memoryLineEl, memText, /[《「][^》」]+[》」]/g);
    }
    if (sealCycleLabelEl) sealCycleLabelEl.textContent = curSeal;
    if (sealCycleBtn) {
      sealCycleBtn.setAttribute('aria-label', `更换朱砂白文印，当前为「${curSeal}」`);
    }
  }

  function redrawShichenPreview({
    backOnly = false,
    frontOnly = false,
    includeBack = false,
  }: {
    readonly backOnly?: boolean;
    readonly frontOnly?: boolean;
    readonly includeBack?: boolean;
  } = {}): ShichenRenderMeta | null {
    if (!activeConfig) return null;
    const onFrontReady = (img: HTMLImageElement | null) => {
      if (img && modalOpen && activeConfig) redrawShichenPreview({ frontOnly: true });
    };
    const onBackReady = (img: HTMLImageElement | null) => {
      if (img && modalOpen && activeConfig) {
        if (isCardBack) redrawShichenPreview({ backOnly: true });
        else backCanvasDirty = true;
      }
    };
    if (!backOnly && frontCanvasEl) {
      frontMeta = renderPostcardFront(frontCanvasEl, activeConfig, onFrontReady);
    }
    if (!frontOnly && backCanvasEl) {
      if (isCardBack || includeBack) {
        backCanvasDirty = false;
        backMeta = renderPostcardBack(backCanvasEl, activeConfig, onBackReady);
      } else {
        // Defer subsequent 1440×960 back-canvas repaints (e.g. clock tick / seal cycle) while viewing front.
        backCanvasDirty = true;
      }
    }
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    syncShichenHeader();
    return lastRenderMeta;
  }

  function getRitualAndModalState(): RitualAndModalState {
    return {
      triggerVisible,
      modalOpen,
      holdPhase,
      holdProgress: Math.round(holdProgressVal * 1000) / 1000,
      holdDurationMs: HOLD_DURATION_MS,
      isCardBack,
      cardRotY: Math.round(card3D.renderRotY * 10) / 10,
      cardRotX: Math.round(card3D.renderRotX * 10) / 10,
      cardTargetRotY: Math.round(card3D.targetRotY * 10) / 10,
      cardDragging: card3D.hasDragged,
      cardEntranceActive: card3D.entranceActive,
      cardIdleBlend: Math.round(card3D.idleBlend * 100) / 100,
      motifId: activeConfig?.motif?.id ?? null,
      sealChar: activeConfig?.sealChar ?? null,
      daoistCode: activeConfig?.daoist?.code ?? null,
      memoryLine: activeConfig?.memoryLine ?? null,
      lastExport: exportCtrl.getLastExportMeta(),
    };
  }

  function syncCloseButtonLabel(advanceToEpilogue: boolean): void {
    const label = advanceToEpilogue ? CLOSE_LABEL_TO_EPILOGUE : CLOSE_LABEL_DEFAULT;
    if (closeLabelEl) {
      closeLabelEl.textContent = label;
    } else if (closeBtn && typeof document !== 'undefined') {
      const kbdHint = closeBtn.querySelector('.kbd-hint');
      if (kbdHint) {
        closeBtn.replaceChildren(kbdHint, document.createTextNode(label));
      } else {
        const span = document.createElement('span');
        span.className = 'kbd-hint';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = 'ESC · ';
        closeBtn.replaceChildren(span, document.createTextNode(label));
      }
    }
    if (closeBtn) {
      closeBtn.classList.toggle('to-epilogue', advanceToEpilogue);
      closeBtn.setAttribute(
        'aria-label',
        advanceToEpilogue ? '收笺入终章，关闭时辰笺并步入终章' : '关闭时辰笺',
      );
    }
  }

  function openShichenModal(
    opts: OpenShichenModalOptions = {},
  ): EpilogueState | RitualAndModalState {
    ensureArtworksPreloaded();
    cancelPendingExport({ clearSnapshot: true });
    if (sealOpenTimer) {
      clearTimeout(sealOpenTimer);
      sealOpenTimer = 0;
    }
    const wasModalOpen = modalOpen;
    activeConfig = buildResolvedShichenConfig(opts, getBehaviorStats);
    modalOpen = true;
    modalOpenedFromSealBloom = Boolean(opts.fromSealBloom);
    const inEpilogueNow =
      typeof document !== 'undefined' && document.body.classList.contains('in-epilogue');
    syncCloseButtonLabel(modalOpenedFromSealBloom && !inEpilogueNow);
    try {
      onModalOpened?.();
    } catch {
      // Ignore host overlay cleanup errors while opening modal.
    }
    if (!wasModalOpen && typeof document !== 'undefined') {
      modalReturnFocusEl = document.activeElement;
    }
    setSummitTriggerVisible(false);
    stopCard3DLoop();

    card3D.lastFaceIdx = 0;
    syncCardSideUI(false, false);
    if (exportHintEl) appendWrappedNoBreak(exportHintEl, SHICHEN_DEFAULT_HINT, /[^·\s]+/g);

    Object.assign(card3D, {
      pointerDown: false,
      pointerId: null,
      hasDragged: false,
      hovering: false,
      hoverCurX: 0,
      hoverCurY: 0,
      velY: 0,
      velX: 0,
      scaleVel: 0,
      idlePhase: 0,
      idleBlend: 0,
      targetRotY: 0,
      targetRotX: 0,
    });
    if (cardStageEl) cardStageEl.classList.remove('is-dragging', 'is-seal-hover');

    if (isReducedMotion()) {
      card3D.entranceActive = false;
      card3D.rotY = 0;
      card3D.rotX = 0;
      card3D.scale = 1;
      applyCard3DVisuals(0, 0, 1, 0, 0, 0);
    } else {
      card3D.entranceActive = true;
      card3D.entranceStartTs = performance.now();
      card3D.rotY = card3D.entranceFromY;
      card3D.rotX = card3D.entranceFromX;
      card3D.scale = 0.955;
      card3D.sheenX = -0.82;
      card3D.sheenY = -0.32;
      card3D.sheenOp = 0;
      applyCard3DVisuals(card3D.rotY, card3D.rotX, card3D.scale, card3D.sheenX, card3D.sheenY, 0);
    }

    if (modalEl) {
      modalEl.classList.toggle('from-seal', Boolean(opts.fromSealBloom));
      setDialogVisibility(modalEl, true);
    }
    if (typeof document !== 'undefined') document.body.classList.add('shichen-open');
    try {
      audio.setInspectDucking(true);
    } catch {
      // Ignore audio ducking errors.
    }
    if (closeBtn) {
      requestAnimationFrame(() => {
        if (modalOpen) closeBtn.focus({ preventScroll: true });
      });
    }

    invalidateCardRects();
    redrawShichenPreview({ includeBack: true });
    if (!isReducedMotion()) startCard3DLoop();
    if (
      typeof document !== 'undefined' &&
      document.fonts &&
      typeof document.fonts.load === 'function'
    ) {
      const fontSpecs = [
        '400 32px "WudangSerif"',
        '700 32px "WudangSerif"',
        '400 32px "WudangSans"',
        '500 32px "WudangSans"',
        '400 32px "WudangKai"',
        '500 32px "WudangKai"',
        '400 48px "WudangSeal"',
        '600 32px "WudangDisplay"',
      ] as const;
      const fontsReady =
        typeof document.fonts.check === 'function' &&
        fontSpecs.every((spec) => document.fonts.check(spec));
      if (!fontsReady) {
        void Promise.allSettled(fontSpecs.map((spec) => document.fonts.load(spec))).then(() => {
          if (modalOpen && activeConfig) redrawShichenPreview();
        });
      }
    }
    if (modalClockTimer) clearInterval(modalClockTimer);
    if (typeof window !== 'undefined') {
      modalClockTimer = window.setInterval(() => {
        if (!modalOpen || !activeConfig) return;
        const prevKe100 = activeConfig.daoist?.ke100Num;
        activeConfig.daoist = computeDaoistTimestamp(
          new Date(),
          activeConfig.hexChar || activeConfig.motif?.hexChar || '丰',
        );
        redrawShichenPreview({ backOnly: activeConfig.daoist.ke100Num === prevKe100 });
      }, 6400);
    }
    return typeof getFullState === 'function' ? getFullState() : getRitualAndModalState();
  }

  function revokeSaveBlobUrl(): void {
    if (
      saveSheetBlobUrl &&
      typeof URL !== 'undefined' &&
      typeof URL.revokeObjectURL === 'function'
    ) {
      try {
        URL.revokeObjectURL(saveSheetBlobUrl);
      } catch {
        // Ignore cleanup errors.
      }
      saveSheetBlobUrl = null;
    }
  }

  function closeSavePreview(): void {
    if (saveSheetEl) {
      const imgEl = saveSheetEl.querySelector<HTMLImageElement>('.sh-save-img');
      if (imgEl) imgEl.removeAttribute('src');
    }
    setDialogVisibility(saveSheetEl, false);
    revokeSaveBlobUrl();
    if (
      saveSheetReturnFocusEl &&
      saveSheetReturnFocusEl.isConnected &&
      saveSheetReturnFocusEl instanceof HTMLElement
    ) {
      try {
        saveSheetReturnFocusEl.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors.
      }
    }
    saveSheetReturnFocusEl = null;
  }

  function openSavePreview(
    imgUrl: string,
    label: string,
    fingerprintHex: string,
    isObjectUrl = false,
  ): void {
    const safeUrl = sanitizePreviewImageUrl(imgUrl);
    if (!modalEl || !safeUrl || typeof document === 'undefined') {
      if (
        isObjectUrl &&
        imgUrl &&
        typeof URL !== 'undefined' &&
        typeof URL.revokeObjectURL === 'function'
      ) {
        try {
          URL.revokeObjectURL(imgUrl);
        } catch {
          // Ignore cleanup errors.
        }
      }
      return;
    }
    saveSheetReturnFocusEl = document.activeElement;
    revokeSaveBlobUrl();
    saveSheetBlobUrl = isObjectUrl ? safeUrl : null;
    if (!saveSheetEl) {
      saveSheetEl = document.createElement('div');
      saveSheetEl.className = 'sh-save-sheet';
      saveSheetEl.setAttribute('role', 'dialog');
      saveSheetEl.setAttribute('aria-modal', 'true');
      saveSheetEl.setAttribute('aria-label', '保存武当云海时辰笺成图');
      saveSheetEl.innerHTML = `
        <div class="sh-save-card">
          <div class="sh-save-head sans">
            <span class="sh-save-tip">长按下方图片即可保存至手机相册</span>
            <button class="sh-save-close" type="button">关闭</button>
          </div>
          <img class="sh-save-img" alt="武当云海时辰笺成图" />
          <p class="sh-save-sub sans"></p>
        </div>
      `;
      saveSheetEl.addEventListener('click', (e) => {
        const target = e.target;
        if (
          target === saveSheetEl ||
          (target instanceof Element && target.closest('.sh-save-close'))
        ) {
          closeSavePreview();
        }
      });
      modalEl.appendChild(saveSheetEl);
    }
    const imgEl = saveSheetEl.querySelector<HTMLImageElement>('.sh-save-img');
    const subEl = saveSheetEl.querySelector<HTMLElement>('.sh-save-sub');
    if (imgEl) imgEl.src = safeUrl;
    if (subEl) subEl.textContent = `${label} · 唯一时辰印记 #${fingerprintHex}`;
    setDialogVisibility(saveSheetEl, true);
    const scBtn = saveSheetEl.querySelector<HTMLButtonElement>('.sh-save-close');
    if (scBtn) requestAnimationFrame(() => scBtn.focus({ preventScroll: true }));
  }

  function closeShichenModal({
    suppressCallback = false,
  }: { readonly suppressCallback?: boolean } = {}): void {
    cancelPendingExport({ clearSnapshot: true });
    resetStampingState();
    if (!modalOpen) return;
    const fromSealBloom = modalOpenedFromSealBloom;
    modalOpenedFromSealBloom = false;
    closeSavePreview();
    modalOpen = false;
    backCanvasDirty = false;
    invalidateCardRects();
    stopCard3DLoop();
    Object.assign(card3D, {
      pointerDown: false,
      pointerId: null,
      hasDragged: false,
      hovering: false,
      entranceActive: false,
    });
    if (cardStageEl) cardStageEl.classList.remove('is-dragging', 'is-seal-hover');
    if (modalClockTimer) {
      clearInterval(modalClockTimer);
      modalClockTimer = 0;
    }
    if (modalEl) {
      modalEl.classList.remove('from-seal');
      setDialogVisibility(modalEl, false);
    }
    if (typeof document !== 'undefined') document.body.classList.remove('shichen-open');
    if (!isLightboxOpen()) {
      try {
        audio.setInspectDucking(false);
      } catch {
        // Ignore audio ducking errors.
      }
    }
    if (
      modalReturnFocusEl &&
      modalReturnFocusEl.isConnected &&
      modalReturnFocusEl instanceof HTMLElement
    ) {
      try {
        modalReturnFocusEl.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors.
      }
    }
    modalReturnFocusEl = null;
    if (!suppressCallback) {
      onModalClosed({ fromSealBloom });
    }
  }

  const exportShichen = (format: ShichenExportFormat = 'postcard'): ShichenExportMeta | null =>
    exportCtrl.exportShichen(format);

  function isPointOverSeal(clientX: number, clientY: number, useCachedRect = false): boolean {
    if (!activeConfig) return false;
    const cosY = Math.cos((card3D.renderRotY * Math.PI) / 180);
    if (Math.abs(cosY) < 0.42) return false;
    const showingBack = cosY < 0;
    if (showingBack) flushBackCanvasIfDirty();
    const canvasNode = showingBack ? backCanvasEl : frontCanvasEl;
    const meta = showingBack ? backMeta : frontMeta;
    if (!canvasNode || !meta?.sealBox) return false;
    let rect: DOMRect;
    const isSettledFlat = !card3D.entranceActive && Math.abs(cosY) > 0.96;
    if (
      useCachedRect &&
      isSettledFlat &&
      cachedCanvasRect &&
      cachedCanvasSideBack === showingBack
    ) {
      rect = cachedCanvasRect;
    } else {
      rect = canvasNode.getBoundingClientRect();
      if (isSettledFlat) {
        cachedCanvasRect = rect;
        cachedCanvasSideBack = showingBack;
      }
    }
    if (rect.width < 20 || rect.height < 20) return false;
    const cx = ((clientX - rect.left) / rect.width) * canvasNode.width;
    const cy = ((clientY - rect.top) / rect.height) * canvasNode.height;
    const sb = meta.sealBox;
    return (
      cx >= sb.x - 24 && cx <= sb.x + sb.size + 24 && cy >= sb.y - 24 && cy <= sb.y + sb.size + 24
    );
  }

  function triggerSealCycle(): void {
    if (!activeConfig) return;
    cancelPendingExport({ clearSnapshot: true });
    const curIdx = CURATED_SEAL_CHARS.indexOf(
      activeConfig.sealChar as (typeof CURATED_SEAL_CHARS)[number],
    );
    const nextSeal =
      CURATED_SEAL_CHARS[(curIdx + 1) % CURATED_SEAL_CHARS.length] ?? CURATED_SEAL_CHARS[0];
    activeConfig.sealChar = nextSeal;
    try {
      audio.playSealStamp({ gain: 0.56, pan: 0 });
    } catch {
      // Ignore audio errors.
    }
    redrawShichenPreview();
    if (exportHintEl) exportHintEl.textContent = `已重落朱砂白文印「${activeConfig.sealChar}」`;
    if (!isReducedMotion()) {
      card3D.scaleVel = -0.34;
      card3D.velX += 26;
      startCard3DLoop();
    }
  }

  // Unified 360° Drag-to-Spin + Hover Tilt + Click-vs-Drag Decoupling on #shichenCardStage
  if (cardStageEl && cardTiltEl && cardFlipperEl) {
    listen(cardStageEl, 'pointerenter', () => {
      if (!modalOpen) return;
      invalidateCardRects();
      getCachedStageRect();
    });

    listen(cardStageEl, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (
        !modalOpen ||
        card3D.pointerDown ||
        e.isPrimary === false ||
        (e.pointerType === 'mouse' && e.button !== 0)
      ) {
        return;
      }
      invalidateCardRects();
      getCachedStageRect();
      // Ensure back canvas is ready before a 360° drag spin can reveal the reverse side
      flushBackCanvasIfDirty();
      Object.assign(card3D, {
        rotY: card3D.renderRotY,
        rotX: card3D.renderRotX,
        scale: card3D.renderScale,
        entranceActive: false,
        idleBlend: 0,
        hoverCurX: 0,
        hoverCurY: 0,
        velY: 0,
        velX: 0,
        dragVelY: 0,
        pointerDown: true,
        pointerId: e.pointerId,
        hasDragged: false,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastMoveTs: performance.now(),
        totalTravel: 0,
      });
      try {
        cardStageEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors.
      }
      startCard3DLoop();
    });

    listen(cardStageEl, 'pointermove', (ev) => {
      const e = ev as PointerEvent;
      if (!modalOpen) return;
      if (card3D.pointerDown && e.pointerId === card3D.pointerId) {
        const dx = e.clientX - card3D.lastX;
        const dy = e.clientY - card3D.lastY;
        card3D.totalTravel += Math.hypot(dx, dy);
        card3D.lastX = e.clientX;
        card3D.lastY = e.clientY;
        const now = performance.now();
        const dtSec = Math.max(0.008, Math.min(0.06, (now - card3D.lastMoveTs) / 1000));
        card3D.lastMoveTs = now;

        if (!card3D.hasDragged && card3D.totalTravel >= DRAG_THRESHOLD_PX) {
          card3D.hasDragged = true;
          cardStageEl.classList.add('is-dragging');
          cardStageEl.classList.remove('is-seal-hover');
        }
        if (card3D.hasDragged) {
          const degPerPx = Math.min(
            0.68,
            Math.max(0.42, 310 / Math.max(260, cachedStageWidth || 640)),
          );
          const dRotY = dx * degPerPx;
          card3D.rotY += dRotY;
          card3D.rotX = Math.max(-15, Math.min(15, card3D.rotX - dy * 0.16));
          card3D.dragVelY = card3D.dragVelY * 0.52 + (dRotY / dtSec) * 0.48;
          syncFaceFromAngle(card3D.rotY, true);
        }
        return;
      }
      if (e.pointerType === 'mouse' && !card3D.pointerDown) {
        const rect = getCachedStageRect();
        if (!rect) return;
        card3D.hovering = true;
        card3D.hoverNX = Math.max(
          -0.5,
          Math.min(0.5, (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5),
        );
        card3D.hoverNY = Math.max(
          -0.5,
          Math.min(0.5, (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5),
        );
        cardStageEl.classList.toggle('is-seal-hover', isPointOverSeal(e.clientX, e.clientY, true));
      }
    });

    const finishCardPointer = (ev: Event): void => {
      const e = ev as PointerEvent;
      if (!card3D.pointerDown || e.pointerId !== card3D.pointerId) return;
      card3D.pointerDown = false;
      card3D.pointerId = null;
      try {
        if (cardStageEl.hasPointerCapture(e.pointerId)) {
          cardStageEl.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore pointer capture release errors.
      }
      cardStageEl.classList.remove('is-dragging');

      if (e.type === 'pointerup' && !card3D.hasDragged) {
        if (isPointOverSeal(e.clientX, e.clientY)) {
          card3D.targetRotY = faceIndexFromAngle(card3D.rotY) * 180;
          card3D.targetRotX = 0;
          triggerSealCycle();
          return;
        }
        const rect = cardStageEl.getBoundingClientRect();
        const dir = (e.clientX - rect.left) / Math.max(1, rect.width) < 0.35 ? -1 : 1;
        card3D.targetRotY = faceIndexFromAngle(card3D.rotY) * 180;
        flipCardByStep(dir, true);
        return;
      }

      const snapIdx = computeCardDragRelease(card3D, performance.now());
      const changedFace = snapIdx !== card3D.lastFaceIdx;
      card3D.lastFaceIdx = snapIdx;
      syncCardSideUI(isBackFaceIndex(snapIdx), changedFace);

      if (isReducedMotion()) snapCardInstant(snapIdx);
      else startCard3DLoop();
    };

    listen(cardStageEl, 'pointerup', finishCardPointer);
    listen(cardStageEl, 'pointercancel', finishCardPointer);
    listen(cardStageEl, 'lostpointercapture', finishCardPointer);
    listen(cardStageEl, 'pointerleave', () => {
      card3D.hovering = false;
      invalidateCardRects();
      cardStageEl.classList.remove('is-seal-hover');
    });
  }

  if (typeof window !== 'undefined') {
    listen(window, 'resize', invalidateCardRects, { passive: true });
  }
  if (typeof document !== 'undefined') {
    listen(document, 'visibilitychange', () => {
      if (document.hidden) {
        stopCard3DLoop();
      } else if (modalOpen && !disposed && !isReducedMotion()) {
        startCard3DLoop();
      }
    });
  }

  listen(flipBtn, 'click', () => flipCardByStep(1, true));
  listen(sealCycleBtn, 'click', () => triggerSealCycle());
  listen(closeBtn, 'click', () => closeShichenModal());
  listen(modalBackdrop, 'click', () => closeShichenModal());
  listen(exportWallBtn, 'click', () => exportShichen('wallpaper'));
  listen(exportCardBtn, 'click', () => exportShichen('postcard'));

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    clearHoldTimers();
    resetStampingState();
    cancelPendingExport({ clearSnapshot: true });
    stopCard3DLoop();
    if (modalClockTimer) {
      clearInterval(modalClockTimer);
      modalClockTimer = 0;
    }
    closeSavePreview();
    if (saveSheetEl) {
      saveSheetEl.remove();
      saveSheetEl = null;
    }
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Ignore listener cleanup errors.
      }
    }
    cleanups.length = 0;
    if (modalOpen) {
      modalOpen = false;
      setDialogVisibility(modalEl, false);
      if (typeof document !== 'undefined') document.body.classList.remove('shichen-open');
    }
    if (triggerVisible) {
      triggerVisible = false;
      setDialogVisibility(triggerEl, false);
      if (typeof document !== 'undefined') document.body.classList.remove('summit-trigger-visible');
    }
  }

  return {
    setSummitTriggerVisible,
    openShichenModal,
    closeShichenModal,
    exportShichen,
    flipCardByStep,
    closeSavePreview,
    isModalOpen: () => modalOpen,
    isSaveSheetOpen: () => Boolean(saveSheetEl && saveSheetEl.classList.contains('open')),
    getSaveSheetEl: () => saveSheetEl,
    getModalEl: () => modalEl,
    getLiveShichenState: () => ({
      motifId: activeConfig?.motif?.id ?? null,
      sealChar: activeConfig?.sealChar ?? null,
    }),
    getRitualAndModalState,
    dispose,
  };
}
