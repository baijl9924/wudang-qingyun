import type { AppState, AppStore } from './store';

/**
 * Dynamic Daoist Taiji-Bagua SVG Cursor Controller (太极八卦悬墨光标).
 *
 * - Yin-Yang counter-rotation: inner Taiji core turns counter-clockwise while
 *   outer Xian-Tian Bagua ring turns clockwise, driven continuously in JS.
 * - Velocity, scroll & click angular momentum with smooth exponential decay.
 * - 4-state contextual visibility (`normal`, `hot3d`, `uiAction`, `uiQuiet`) + `idle`.
 * - Reads `store.state` directly instead of circular `getScrollCtrl()` closures.
 */

export type BaguaCursorMode = 'normal' | 'hot3d' | 'uiAction' | 'uiQuiet';

interface ModePreset {
  readonly coreVel: number;
  readonly ringVel: number;
  readonly coreScale: number;
  readonly ringScale: number;
}

interface HudRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export type BaguaCursorOptions = (
  | { readonly store: AppStore; readonly state?: never }
  | { readonly state: AppState; readonly store?: never }
) & {
  readonly topBarEl?: Element | null;
  readonly altRulerEl?: Element | null;
  readonly stageCaption?: Element | null;
  readonly scrollCue?: Element | null;
  readonly inspectStage?: Element | null;
};

export interface BaguaCursorDiagnostics {
  readonly cursorMode: BaguaCursorMode;
  readonly isIdle: boolean;
  readonly coreAngle: number;
  readonly ringAngle: number;
  readonly coreScale: number;
  readonly ringScale: number;
}

export interface BaguaCursorController {
  update(dt: number): void;
  clear(): void;
  invalidateHudCache(): void;
  getDiagnostics(): BaguaCursorDiagnostics;
  dispose(): void;
}

const UI_ACTION_SELECTOR =
  'button:not(:disabled):not(.fl-tag), a, summary, [role="button"], [role="slider"], .alt-stop, .wdi-skip, .wdi-bar-item';

const IDLE_DELAY_MS = 2200;
const HUD_CACHE_TTL_MS = 220;
const HUD_PAD_PX = 14;

const MODE_PRESETS: Record<BaguaCursorMode | 'idle', ModePreset> = {
  normal: { coreVel: -26, ringVel: 14, coreScale: 1.0, ringScale: 1.0 },
  hot3d: { coreVel: -96, ringVel: 48, coreScale: 1.14, ringScale: 1.26 },
  uiAction: { coreVel: -48, ringVel: 22, coreScale: 1.04, ringScale: 0.68 },
  uiQuiet: { coreVel: -14, ringVel: 8, coreScale: 0.88, ringScale: 0.58 },
  idle: { coreVel: -10, ringVel: 5, coreScale: 0.9, ringScale: 0.72 },
};

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function createBaguaCursorController(options: BaguaCursorOptions): BaguaCursorController {
  const appState: AppState = options.store ? options.store.state : options.state;
  const {
    topBarEl = null,
    altRulerEl = null,
    stageCaption = null,
    scrollCue = null,
    inspectStage = null,
  } = options;

  const hasDom = typeof document !== 'undefined' && typeof window !== 'undefined';
  const baguaCursorEl = hasDom ? document.getElementById('baguaCursor') : null;
  const bgCoreEl = hasDom ? document.getElementById('bgCore') : null;
  const bgRingEl = hasDom ? document.getElementById('bgRing') : null;
  const bgPulseEl = hasDom ? document.getElementById('bgPulse') : null;
  const bgCoreSvg = bgCoreEl ? bgCoreEl.querySelector<SVGElement>('svg') : null;
  const bgRingSvg = bgRingEl ? bgRingEl.querySelector<SVGElement>('svg') : null;

  const finePointerMq =
    hasDom && typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null;
  let finePointer = Boolean(finePointerMq?.matches);
  const reducedMotionMq =
    hasDom && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const isReducedMotion = (): boolean => Boolean(reducedMotionMq?.matches);

  let bgX = -100;
  let bgY = -100;
  let bgRingX = -100;
  let bgRingY = -100;
  let coreAngle = 0;
  let ringAngle = 0;
  let coreVel = MODE_PRESETS.normal.coreVel;
  let ringVel = MODE_PRESETS.normal.ringVel;
  let coreSpinBoost = 0;
  let ringSpinBoost = 0;
  let coreScale = 1.0;
  let ringScale = 1.0;

  let lastMoveTs = 0;
  let pointerIsDown = false;
  let overUiAction = false;
  let overHotTag = false;
  let overSealBtn = false;
  let overHudQuiet = false;
  let cursorMode: BaguaCursorMode = 'normal';
  let isIdle = false;
  let touchHidden = false;
  let activePulseAnim: Animation | null = null;

  let hudRects: HudRect[] = [];
  let hudCacheTs = -1;
  let hudRectsDirty = true;
  let lastStateSig = '';
  let lastClassMask = -1;
  let lastCoreTf = '';
  let lastRingTf = '';
  let lastCoreSvgTf = '';
  let lastRingSvgTf = '';

  // Cached DOM references to avoid per-frame document.querySelector() tree scans.
  const domRefCache = new Map<string, Element | null>();

  function invalidateHudCache(): void {
    hudCacheTs = -1;
    hudRectsDirty = true;
  }

  function queryOne(sel: string): Element | null {
    return hasDom && typeof document.querySelector === 'function'
      ? document.querySelector(sel)
      : null;
  }

  function queryCached(sel: string): Element | null {
    if (!hasDom) return null;
    const cached = domRefCache.get(sel);
    if (cached && cached.isConnected) return cached;
    const found = queryOne(sel);
    if (found) domRefCache.set(sel, found);
    else domRefCache.delete(sel);
    return found;
  }

  function queryByIdCached(id: string): Element | null {
    if (!hasDom) return null;
    const key = `#${id}`;
    const cached = domRefCache.get(key);
    if (cached && cached.isConnected) return cached;
    const found = document.getElementById(id);
    if (found) domRefCache.set(key, found);
    else domRefCache.delete(key);
    return found;
  }

  function pushRectIfVisible(out: HudRect[], el: Element | null, pad = HUD_PAD_PX): void {
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    if (hasDom && typeof window.getComputedStyle === 'function') {
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') {
        return;
      }
      if (cs.opacity !== '') {
        const op = Number.parseFloat(cs.opacity);
        if (Number.isFinite(op) && op <= 0.01) return;
      }
    }
    const r = el.getBoundingClientRect();
    if (!r || r.width < 2 || r.height < 2) return;
    out.push({
      left: r.left - pad,
      right: r.right + pad,
      top: r.top - pad,
      bottom: r.bottom + pad,
    });
  }

  function pushTopBarLeafRects(out: HudRect[], pad = 8): void {
    const root = topBarEl ?? queryCached('.top-bar');
    if (!root) return;
    const brand = root.querySelector('.brand-mark');
    const identity = root.querySelector('.hero-identity');
    const actions = root.querySelector('.top-actions');
    if (!brand && !identity && !actions) {
      pushRectIfVisible(out, root, pad);
      return;
    }
    const locked = hasDom && Boolean(document.body?.classList?.contains('locked'));
    if (locked) {
      pushRectIfVisible(out, identity, pad);
    } else {
      pushRectIfVisible(out, brand, pad);
    }
    pushRectIfVisible(out, actions, pad);
  }

  function computeStateSignature(): string {
    const { runtime, interaction, route } = appState;
    const cl = hasDom ? document.body?.classList : undefined;
    const summitRecall = Boolean(cl?.contains('summit-recall'));
    const summitTrigVis = Boolean(cl?.contains('summit-trigger-visible'));
    const wdiRoot = runtime.interludeActive ? queryCached('.wdi-root') : null;
    const wdiLanding = Boolean(wdiRoot?.classList.contains('is-landing'));
    const wdiCrossing = Boolean(wdiRoot?.classList.contains('is-crossing'));
    const heroVeil = !runtime.entered ? queryCached('.hero-veil') : null;
    const heroReady = Boolean(heroVeil?.classList.contains('ready'));
    const wonderToast = queryByIdCached('wonderToast');
    const wonderShown = Boolean(wonderToast?.classList.contains('show'));
    return `${Number(runtime.entered)}|${Number(runtime.interludeActive)}|${Number(Boolean(interaction.inspecting))}|${Number(route.portalZooming)}|${Number(runtime.inEpilogue)}|${Number(summitRecall)}|${Number(summitTrigVis)}|${Number(wdiLanding)}|${Number(wdiCrossing)}|${Number(heroReady)}|${Number(wonderShown)}`;
  }

  function refreshHudRects(ts: number, sigOverride?: string): HudRect[] {
    const { runtime, interaction, route } = appState;
    const sig = sigOverride ?? computeStateSignature();
    if (
      !hudRectsDirty &&
      sig === lastStateSig &&
      hudCacheTs > 0 &&
      ts - hudCacheTs < HUD_CACHE_TTL_MS
    ) {
      return hudRects;
    }
    lastStateSig = sig;
    hudCacheTs = ts;
    hudRectsDirty = false;
    const rects: HudRect[] = [];
    const cl = hasDom ? document.body?.classList : undefined;
    const summitRecall = Boolean(cl?.contains('summit-recall'));
    const summitTrigVis = Boolean(cl?.contains('summit-trigger-visible'));

    if (runtime.interludeActive) {
      const wdiRoot = queryCached('.wdi-root');
      const isCrossing = Boolean(wdiRoot?.classList.contains('is-crossing'));
      const isLanding = Boolean(wdiRoot?.classList.contains('is-landing'));
      if (!isCrossing) {
        if (!isLanding) {
          pushRectIfVisible(rects, queryCached('.wdi-skip'), 10);
          pushRectIfVisible(rects, queryCached('.wdi-bottom'), 10);
        }
        pushRectIfVisible(rects, queryCached('.wdi-story-block'), 16);
      }
    } else if (!runtime.entered && !route.portalZooming) {
      pushTopBarLeafRects(rects, 8);
      pushRectIfVisible(rects, queryCached('.hero-title-svg'), 14);
      pushRectIfVisible(rects, queryCached('.hero-sub'), 14);
      const heroVeil = queryCached('.hero-veil');
      const heroReady = Boolean(heroVeil?.classList.contains('ready'));
      if (!heroVeil || heroReady) {
        pushRectIfVisible(rects, queryByIdCached('heroCtaCluster'), 12);
      }
      if (!heroVeil || !heroReady) {
        pushRectIfVisible(rects, queryByIdCached('heroPreloader'), 12);
      }
      pushRectIfVisible(rects, queryCached('.hero-foot > span'), 8);
    } else if (interaction.inspecting) {
      pushTopBarLeafRects(rects, 8);
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-left') : queryCached('.inspect-left'),
        16,
      );
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-right') : queryCached('.inspect-right'),
        16,
      );
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-bar') : queryCached('.inspect-bar'),
        12,
      );
    } else if (runtime.entered && !runtime.inEpilogue) {
      pushTopBarLeafRects(rects, 8);
      if (altRulerEl?.classList.contains('visible')) {
        pushRectIfVisible(rects, altRulerEl, 14);
      }
      const narrowCaptionHidden =
        summitTrigVis && typeof window !== 'undefined' && window.innerWidth <= 1180;
      if (stageCaption?.classList.contains('visible') && !summitRecall && !narrowCaptionHidden) {
        pushRectIfVisible(rects, stageCaption, 16);
      }
      if (scrollCue?.classList.contains('show') && !summitRecall) {
        pushRectIfVisible(rects, scrollCue, 14);
      }
      const shTrig = queryByIdCached('shichenTrigger');
      if (shTrig?.classList.contains('visible')) {
        pushRectIfVisible(rects, shTrig, 12);
      }
      if (summitRecall) {
        const verseEl = queryByIdCached('summitVerse');
        if (verseEl && verseEl.getAttribute('aria-hidden') === 'false') {
          pushRectIfVisible(rects, verseEl, 14);
        }
      }
      const wonderToast = queryByIdCached('wonderToast');
      if (wonderToast?.classList.contains('show')) {
        pushRectIfVisible(rects, wonderToast, 12);
      }
    }

    hudRects = rects;
    return rects;
  }

  function hitTestHudRects(x: number, y: number, rects: readonly HudRect[]): boolean {
    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      if (!r) continue;
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    return false;
  }

  function isPointInHudQuietZone(
    x: number,
    y: number,
    ts: number,
    allowLayoutRead: boolean,
  ): boolean {
    if (allowLayoutRead) {
      return hitTestHudRects(x, y, refreshHudRects(ts));
    }
    // Defer getComputedStyle/getBoundingClientRect to rAF update() so pointermove never forces layout.
    if (hudCacheTs < 0 || ts - hudCacheTs >= HUD_CACHE_TTL_MS) {
      hudRectsDirty = true;
    }
    return hitTestHudRects(x, y, hudRects);
  }

  function probeTarget(targetEl: Element | null, ts: number, allowLayoutRead = false): void {
    overHotTag = Boolean(targetEl?.closest('.fl-tag.is-live'));
    overSealBtn = Boolean(targetEl?.closest('#shichenHoldBtn'));
    overUiAction = !overHotTag && Boolean(targetEl?.closest(UI_ACTION_SELECTOR));
    if (!overUiAction && !overHotTag && !overSealBtn) {
      overHudQuiet = isPointInHudQuietZone(bgX, bgY, ts, allowLayoutRead);
    } else {
      overHudQuiet = false;
      lastStateSig = computeStateSignature();
    }
  }

  function reprobePointer(ts: number): void {
    if (hasDom && typeof document.elementFromPoint === 'function') {
      const el = document.elementFromPoint(bgX, bgY);
      probeTarget(el instanceof Element ? el : null, ts, true);
    } else {
      overHudQuiet =
        !overUiAction && !overHotTag && !overSealBtn && isPointInHudQuietZone(bgX, bgY, ts, true);
    }
  }

  function syncClasses(): void {
    if (!baguaCursorEl) return;
    const { runtime, interaction } = appState;
    const cl = hasDom ? document.body?.classList : undefined;
    const has3dHover =
      (Boolean(interaction.hoveredObj) || overHotTag) &&
      !interaction.inspecting &&
      runtime.entered &&
      !runtime.interludeActive;

    if (overUiAction) cursorMode = 'uiAction';
    else if (overHudQuiet) cursorMode = 'uiQuiet';
    else if (has3dHover) cursorMode = 'hot3d';
    else cursorMode = 'normal';

    const isHot = cursorMode === 'hot3d';
    const isUiAct = cursorMode === 'uiAction';
    const isUiQuiet = cursorMode === 'uiQuiet';
    const wdiRoot = runtime.interludeActive ? queryCached('.wdi-root') : null;
    const isDarkBg = Boolean(
      !runtime.entered ||
      (runtime.interludeActive && !wdiRoot?.classList.contains('is-landing')) ||
      interaction.inspecting ||
      cl?.contains('sky-dark') ||
      cl?.contains('summit-recall'),
    );
    const qiStage = queryCached('.sh-qi-stage');
    const isSealTuck = Boolean(
      overSealBtn ||
      (interaction.sealCharge ?? 0) > 0.01 ||
      qiStage?.classList.contains('is-stamping'),
    );
    const mask =
      (isHot ? 1 : 0) |
      (isUiAct ? 2 : 0) |
      (isUiQuiet ? 4 : 0) |
      (isIdle ? 8 : 0) |
      (touchHidden ? 16 : 0) |
      (isDarkBg ? 32 : 0) |
      (isSealTuck ? 64 : 0);
    if (mask === lastClassMask) return;
    lastClassMask = mask;

    baguaCursorEl.classList.toggle('is-hot', isHot);
    baguaCursorEl.classList.toggle('is-ui-action', isUiAct);
    baguaCursorEl.classList.toggle('is-ui-quiet', isUiQuiet);
    baguaCursorEl.classList.toggle('is-idle', isIdle);
    baguaCursorEl.classList.toggle('is-touch-hidden', touchHidden);
    baguaCursorEl.classList.toggle('is-dark-bg', isDarkBg);
    baguaCursorEl.classList.toggle('is-seal-tuck', isSealTuck);
  }

  function isNativeCursorOverlayOpen(): boolean {
    if (!hasDom) return Boolean(appState.runtime.inEpilogue || appState.runtime.modalOpen);
    const cl = document.body?.classList;
    return Boolean(
      appState.runtime.inEpilogue ||
      appState.runtime.modalOpen ||
      cl?.contains('shichen-open') ||
      cl?.contains('lightbox-open') ||
      cl?.contains('epilogue-fading') ||
      cl?.contains('webgl-context-lost'),
    );
  }

  function cancelPulse(): void {
    if (activePulseAnim) {
      activePulseAnim.cancel();
      activePulseAnim = null;
    }
  }

  function applyImmediateTransforms(snapRing = false): void {
    if (bgCoreEl) {
      const nextCore = `translate3d(${bgX.toFixed(1)}px, ${bgY.toFixed(1)}px, 0)`;
      if (nextCore !== lastCoreTf) {
        lastCoreTf = nextCore;
        bgCoreEl.style.transform = nextCore;
      }
    }
    if (snapRing && bgRingEl) {
      bgRingX = bgX;
      bgRingY = bgY;
      const nextRing = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;
      if (nextRing !== lastRingTf) {
        lastRingTf = nextRing;
        bgRingEl.style.transform = nextRing;
      }
    }
  }

  function hideForTouch(): void {
    touchHidden = true;
    appState.interaction.bgVisible = false;
    overUiAction = false;
    overHotTag = false;
    overSealBtn = false;
    overHudQuiet = false;
    isIdle = false;
    cursorMode = 'normal';
    cancelPulse();
    if (hasDom) document.body?.classList?.remove('bagua-on');
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove(
        'visible',
        'is-hot',
        'is-ui-action',
        'is-ui-quiet',
        'is-idle',
        'is-seal-tuck',
      );
      baguaCursorEl.classList.add('is-touch-hidden');
    }
    lastClassMask = -1;
  }

  function clear(): void {
    appState.interaction.bgVisible = false;
    overUiAction = false;
    overHotTag = false;
    overSealBtn = false;
    overHudQuiet = false;
    isIdle = false;
    cursorMode = 'normal';
    cancelPulse();
    if (hasDom) document.body?.classList?.remove('bagua-on');
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove(
        'visible',
        'is-hot',
        'is-ui-action',
        'is-ui-quiet',
        'is-idle',
        'is-seal-tuck',
      );
    }
    lastClassMask = -1;
  }

  const cleanups: Array<() => void> = [];
  const pointerCleanups: Array<() => void> = [];

  function detachPointerListeners(): void {
    for (const fn of pointerCleanups) fn();
    pointerCleanups.length = 0;
  }

  function attachPointerListeners(): void {
    if (!hasDom || !baguaCursorEl || pointerCleanups.length > 0) return;

    const onResize = (): void => invalidateHudCache();
    const onTouchStart = (): void => hideForTouch();
    const onPointerMove = (e: PointerEvent): void => {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hideForTouch();
        return;
      }
      if (!finePointer) return;
      if (isNativeCursorOverlayOpen()) {
        if (appState.interaction.bgVisible || document.body?.classList?.contains('bagua-on')) {
          clear();
        }
        return;
      }

      const ts = nowMs();
      if (touchHidden) {
        touchHidden = false;
        baguaCursorEl.classList.remove('is-touch-hidden');
      }

      const prevX = bgX;
      const prevY = bgY;
      bgX = e.clientX;
      bgY = e.clientY;
      lastMoveTs = ts;
      isIdle = false;

      if (!appState.interaction.bgVisible) {
        appState.interaction.bgVisible = true;
        applyImmediateTransforms(true);
        document.body?.classList?.add('bagua-on');
        baguaCursorEl.classList.add('visible');
      } else {
        applyImmediateTransforms(isReducedMotion());
        document.body?.classList?.add('bagua-on');
        if (!isReducedMotion()) {
          const dist = Math.hypot(bgX - prevX, bgY - prevY);
          if (dist > 1.5) {
            const imp = Math.min(dist, 48) * 3.8;
            coreSpinBoost = Math.max(-360, coreSpinBoost - imp);
            ringSpinBoost = Math.min(180, ringSpinBoost + imp * 0.42);
          }
        }
      }

      const targetEl = e.target instanceof Element ? e.target : null;
      probeTarget(targetEl, ts);
      syncClasses();
    };

    const onWheel = (e: WheelEvent): void => {
      if (!appState.interaction.bgVisible || isNativeCursorOverlayOpen()) {
        return;
      }
      const mag = Math.min(Math.abs(e.deltaY || 0), 120);
      if (mag > 2) {
        lastMoveTs = nowMs();
        isIdle = false;
        if (!isReducedMotion()) {
          coreSpinBoost = Math.max(-320, coreSpinBoost - mag * 1.35);
          ringSpinBoost = Math.min(160, ringSpinBoost + mag * 0.55);
        }
        syncClasses();
      }
    };

    const onLeaveOrBlur = (): void => {
      pointerIsDown = false;
      clear();
    };

    const onContextMenu = (): void => {
      pointerIsDown = false;
    };

    const onPointerDown = (e: PointerEvent): void => {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hideForTouch();
        return;
      }
      if (!finePointer) return;
      if ((typeof e.button === 'number' && e.button !== 0) || e.isPrimary === false) return;
      if (isNativeCursorOverlayOpen()) {
        if (appState.interaction.bgVisible || document.body?.classList?.contains('bagua-on')) {
          clear();
        }
        return;
      }

      const ts = nowMs();
      pointerIsDown = true;
      lastMoveTs = ts;
      isIdle = false;
      if (touchHidden) {
        touchHidden = false;
        baguaCursorEl.classList.remove('is-touch-hidden');
      }
      if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
        bgX = e.clientX;
        bgY = e.clientY;
      }

      if (!appState.interaction.bgVisible) {
        appState.interaction.bgVisible = true;
        applyImmediateTransforms(true);
        document.body?.classList?.add('bagua-on');
        baguaCursorEl.classList.add('visible');
      } else {
        applyImmediateTransforms(isReducedMotion());
        document.body?.classList?.add('bagua-on');
      }

      if (!isReducedMotion()) {
        coreSpinBoost = Math.max(-460, coreSpinBoost - 250);
        ringSpinBoost = Math.min(220, ringSpinBoost + 110);
      }

      const targetEl = e.target instanceof Element ? e.target : null;
      probeTarget(targetEl, ts);
      syncClasses();

      if (bgPulseEl && !isReducedMotion() && typeof bgPulseEl.animate === 'function') {
        cancelPulse();
        const px = `${bgX.toFixed(1)}px`;
        const py = `${bgY.toFixed(1)}px`;
        activePulseAnim = bgPulseEl.animate(
          [
            { opacity: 0.78, transform: `translate3d(${px}, ${py}, 0) scale(0.75)` },
            { opacity: 0, transform: `translate3d(${px}, ${py}, 0) scale(2.85)` },
          ],
          {
            duration: 650,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'none',
          },
        );
      }
    };

    const onPointerRelease = (): void => {
      pointerIsDown = false;
    };

    const onClick = (): void => {
      if (!appState.interaction.bgVisible) return;
      if (isNativeCursorOverlayOpen()) {
        clear();
        return;
      }
      invalidateHudCache();
      reprobePointer(nowMs());
      syncClasses();
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('mouseleave', onLeaveOrBlur);
    window.addEventListener('blur', onLeaveOrBlur);
    window.addEventListener('contextmenu', onContextMenu, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerRelease, { passive: true });
    window.addEventListener('pointercancel', onPointerRelease, { passive: true });
    window.addEventListener('click', onClick, { passive: true });

    pointerCleanups.push(
      () => window.removeEventListener('resize', onResize),
      () => window.removeEventListener('touchstart', onTouchStart),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('wheel', onWheel),
      () => document.removeEventListener('mouseleave', onLeaveOrBlur),
      () => window.removeEventListener('blur', onLeaveOrBlur),
      () => window.removeEventListener('contextmenu', onContextMenu),
      () => window.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointerup', onPointerRelease),
      () => window.removeEventListener('pointercancel', onPointerRelease),
      () => window.removeEventListener('click', onClick),
    );
  }

  if (hasDom && baguaCursorEl) {
    if (finePointer) {
      attachPointerListeners();
    }
    if (finePointerMq && typeof finePointerMq.addEventListener === 'function') {
      const onFinePointerChange = (e: MediaQueryListEvent): void => {
        finePointer = Boolean(e.matches);
        if (finePointer) {
          attachPointerListeners();
        } else {
          pointerIsDown = false;
          clear();
          detachPointerListeners();
        }
      };
      finePointerMq.addEventListener('change', onFinePointerChange);
      cleanups.push(() => finePointerMq.removeEventListener('change', onFinePointerChange));
    }
  }

  function update(dt: number): void {
    if (!appState.interaction.bgVisible || !bgCoreEl || !bgRingEl || touchHidden) {
      if (hasDom && document.body?.classList?.contains('bagua-on')) {
        document.body.classList.remove('bagua-on');
      }
      return;
    }
    if (!finePointer || isNativeCursorOverlayOpen()) {
      clear();
      return;
    }

    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    const ts = nowMs();
    if (!pointerIsDown && lastMoveTs > 0 && ts - lastMoveTs > IDLE_DELAY_MS) {
      isIdle = true;
    }

    const sig = computeStateSignature();
    if (sig !== lastStateSig) {
      refreshHudRects(ts, sig);
      reprobePointer(ts);
    } else if (hudRectsDirty && (hudCacheTs < 0 || ts - hudCacheTs >= HUD_CACHE_TTL_MS)) {
      refreshHudRects(ts, sig);
      if (!overUiAction && !overHotTag && !overSealBtn) {
        overHudQuiet = hitTestHudRects(bgX, bgY, hudRects);
      }
    }

    syncClasses();

    const preset = isIdle ? MODE_PRESETS.idle : MODE_PRESETS[cursorMode];
    const reduced = isReducedMotion();
    if (reduced) {
      bgRingX = bgX;
      bgRingY = bgY;
      coreVel = preset.coreVel;
      ringVel = preset.ringVel;
      coreSpinBoost = 0;
      ringSpinBoost = 0;
      coreScale = preset.coreScale;
      ringScale = preset.ringScale;
    } else {
      const follow = 1 - Math.exp(-11.5 * safeDt);
      const velEase = 1 - Math.exp(-7.5 * safeDt);
      const scaleEase = 1 - Math.exp(-10.5 * safeDt);
      const boostDecay = Math.exp(-5.0 * safeDt);

      bgRingX += (bgX - bgRingX) * follow;
      bgRingY += (bgY - bgRingY) * follow;

      coreVel += (preset.coreVel - coreVel) * velEase;
      ringVel += (preset.ringVel - ringVel) * velEase;
      coreSpinBoost *= boostDecay;
      ringSpinBoost *= boostDecay;
      coreScale += (preset.coreScale - coreScale) * scaleEase;
      ringScale += (preset.ringScale - ringScale) * scaleEase;

      coreAngle = (coreAngle + (coreVel + coreSpinBoost) * safeDt) % 360;
      ringAngle = (ringAngle + (ringVel + ringSpinBoost) * safeDt) % 360;
    }

    const nextCoreTf = `translate3d(${bgX.toFixed(1)}px, ${bgY.toFixed(1)}px, 0)`;
    if (nextCoreTf !== lastCoreTf) {
      lastCoreTf = nextCoreTf;
      bgCoreEl.style.transform = nextCoreTf;
    }
    const nextRingTf = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;
    if (nextRingTf !== lastRingTf) {
      lastRingTf = nextRingTf;
      bgRingEl.style.transform = nextRingTf;
    }

    const cRot = reduced ? 0 : coreAngle;
    const rRot = reduced ? 0 : ringAngle;
    if (bgCoreSvg) {
      const nextCoreSvgTf = `rotate(${cRot.toFixed(1)}deg) scale(${coreScale.toFixed(3)})`;
      if (nextCoreSvgTf !== lastCoreSvgTf) {
        lastCoreSvgTf = nextCoreSvgTf;
        bgCoreSvg.style.transform = nextCoreSvgTf;
      }
    }
    if (bgRingSvg) {
      const nextRingSvgTf = `rotate(${rRot.toFixed(1)}deg) scale(${ringScale.toFixed(3)})`;
      if (nextRingSvgTf !== lastRingSvgTf) {
        lastRingSvgTf = nextRingSvgTf;
        bgRingSvg.style.transform = nextRingSvgTf;
      }
    }
  }

  return {
    update,
    clear,
    invalidateHudCache,
    getDiagnostics: () => ({
      cursorMode,
      isIdle,
      coreAngle,
      ringAngle,
      coreScale,
      ringScale,
    }),
    dispose(): void {
      detachPointerListeners();
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      domRefCache.clear();
      clear();
      if (hasDom) document.body?.classList?.remove('bagua-on');
    },
  };
}
