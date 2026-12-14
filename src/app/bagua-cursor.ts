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
  'button, a, summary, [role="button"], [role="slider"], .alt-stop, .wdi-skip, .wdi-bar-item';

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

  const finePointer = hasDom
    ? Boolean(
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches,
      )
    : false;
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
  let overHudQuiet = false;
  let cursorMode: BaguaCursorMode = 'normal';
  let isIdle = false;
  let touchHidden = false;

  let hudRects: HudRect[] = [];
  let hudCacheTs = -1;
  let lastStateSig = '';
  let lastClassMask = -1;
  let lastCoreTf = '';
  let lastRingTf = '';
  let lastCoreSvgTf = '';
  let lastRingSvgTf = '';

  function invalidateHudCache(): void {
    hudCacheTs = -1;
  }

  function queryOne(sel: string): Element | null {
    return hasDom && typeof document.querySelector === 'function'
      ? document.querySelector(sel)
      : null;
  }

  function pushRectIfVisible(out: HudRect[], el: Element | null, pad = HUD_PAD_PX): void {
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    const r = el.getBoundingClientRect();
    if (!r || r.width < 2 || r.height < 2) return;
    out.push({
      left: r.left - pad,
      right: r.right + pad,
      top: r.top - pad,
      bottom: r.bottom + pad,
    });
  }

  function refreshHudRects(ts: number): HudRect[] {
    const { runtime, interaction, route } = appState;
    const sig = `${Number(runtime.entered)}|${Number(runtime.interludeActive)}|${Number(Boolean(interaction.inspecting))}|${Number(route.portalZooming)}|${Number(runtime.inEpilogue)}`;
    if (sig === lastStateSig && hudCacheTs > 0 && ts - hudCacheTs < HUD_CACHE_TTL_MS) {
      return hudRects;
    }
    lastStateSig = sig;
    hudCacheTs = ts;
    const rects: HudRect[] = [];

    if (runtime.interludeActive) {
      pushRectIfVisible(rects, queryOne('.wdi-skip'), 10);
      pushRectIfVisible(rects, queryOne('.wdi-story-block'), 16);
      pushRectIfVisible(rects, queryOne('.wdi-bottom'), 10);
    } else if (!runtime.entered && !route.portalZooming) {
      pushRectIfVisible(rects, topBarEl, 8);
      pushRectIfVisible(rects, queryOne('.hero-title-svg'), 14);
      pushRectIfVisible(rects, queryOne('.hero-sub'), 14);
      pushRectIfVisible(rects, queryOne('.hero-action-slot'), 12);
      pushRectIfVisible(rects, queryOne('.hero-foot'), 8);
    } else if (interaction.inspecting) {
      pushRectIfVisible(rects, topBarEl, 8);
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-left') : queryOne('.inspect-left'),
        16,
      );
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-right') : queryOne('.inspect-right'),
        16,
      );
      pushRectIfVisible(
        rects,
        inspectStage ? inspectStage.querySelector('.inspect-bar') : queryOne('.inspect-bar'),
        12,
      );
    } else if (runtime.entered && !runtime.inEpilogue) {
      pushRectIfVisible(rects, topBarEl, 8);
      if (altRulerEl?.classList.contains('visible')) {
        pushRectIfVisible(rects, altRulerEl, 14);
      }
      if (stageCaption?.classList.contains('visible')) {
        pushRectIfVisible(rects, stageCaption, 16);
      }
      if (scrollCue?.classList.contains('show')) {
        pushRectIfVisible(rects, scrollCue, 14);
      }
      const shTrig = hasDom ? document.getElementById('shichenTrigger') : null;
      if (shTrig?.classList.contains('visible')) {
        pushRectIfVisible(rects, shTrig, 12);
      }
    }

    hudRects = rects;
    return rects;
  }

  function isPointInHudQuietZone(x: number, y: number, ts: number): boolean {
    const rects = refreshHudRects(ts);
    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      if (!r) continue;
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    return false;
  }

  function syncClasses(): void {
    if (!baguaCursorEl) return;
    const { runtime, interaction } = appState;
    const shichenOpen = runtime.modalOpen;
    const has3dHover =
      Boolean(interaction.hoveredObj) &&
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
    const isDarkBg = Boolean(
      runtime.interludeActive || !runtime.entered || interaction.inspecting || shichenOpen,
    );
    const mask =
      (isHot ? 1 : 0) |
      (isUiAct ? 2 : 0) |
      (isUiQuiet ? 4 : 0) |
      (isIdle ? 8 : 0) |
      (touchHidden ? 16 : 0) |
      (isDarkBg ? 32 : 0);
    if (mask === lastClassMask) return;
    lastClassMask = mask;

    baguaCursorEl.classList.toggle('is-hot', isHot);
    baguaCursorEl.classList.toggle('is-ui-action', isUiAct);
    baguaCursorEl.classList.toggle('is-ui-quiet', isUiQuiet);
    baguaCursorEl.classList.toggle('is-idle', isIdle);
    baguaCursorEl.classList.toggle('is-touch-hidden', touchHidden);
    baguaCursorEl.classList.toggle('is-dark-bg', isDarkBg);
  }

  function isNativeCursorOverlayOpen(): boolean {
    if (!hasDom) return Boolean(appState.runtime.inEpilogue || appState.runtime.modalOpen);
    const cl = document.body?.classList;
    return Boolean(
      appState.runtime.inEpilogue ||
      appState.runtime.modalOpen ||
      cl?.contains('shichen-open') ||
      cl?.contains('lightbox-open'),
    );
  }

  function hideForTouch(): void {
    touchHidden = true;
    appState.interaction.bgVisible = false;
    overUiAction = false;
    overHudQuiet = false;
    isIdle = false;
    if (hasDom) document.body?.classList?.remove('bagua-on');
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove('visible', 'is-hot', 'is-ui-action', 'is-ui-quiet', 'is-idle');
      baguaCursorEl.classList.add('is-touch-hidden');
    }
    lastClassMask = -1;
  }

  function clear(): void {
    appState.interaction.bgVisible = false;
    overUiAction = false;
    overHudQuiet = false;
    isIdle = false;
    cursorMode = 'normal';
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove('visible', 'is-hot', 'is-ui-action', 'is-ui-quiet', 'is-idle');
    }
    lastClassMask = -1;
  }

  const cleanups: Array<() => void> = [];

  if (hasDom && finePointer && baguaCursorEl) {
    document.body.classList.add('bagua-on');

    const onResize = (): void => invalidateHudCache();
    const onTouchStart = (): void => hideForTouch();
    const onPointerMove = (e: PointerEvent): void => {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hideForTouch();
        return;
      }
      if (isNativeCursorOverlayOpen()) {
        if (appState.interaction.bgVisible) clear();
        return;
      }

      const ts = nowMs();
      if (touchHidden) {
        touchHidden = false;
        document.body?.classList?.add('bagua-on');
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
        bgRingX = bgX;
        bgRingY = bgY;
        baguaCursorEl.classList.add('visible');
      } else if (!isReducedMotion()) {
        const dist = Math.hypot(bgX - prevX, bgY - prevY);
        if (dist > 1.5) {
          const imp = Math.min(dist, 48) * 3.8;
          coreSpinBoost = Math.max(-360, coreSpinBoost - imp);
          ringSpinBoost = Math.min(180, ringSpinBoost + imp * 0.42);
        }
      }

      const targetEl = e.target instanceof Element ? e.target : null;
      overUiAction = Boolean(targetEl?.closest(UI_ACTION_SELECTOR));
      overHudQuiet = !overUiAction && isPointInHudQuietZone(bgX, bgY, ts);
      syncClasses();
    };

    const onWheel = (e: WheelEvent): void => {
      if (!appState.interaction.bgVisible || isNativeCursorOverlayOpen() || isReducedMotion()) {
        return;
      }
      const mag = Math.min(Math.abs(e.deltaY || 0), 120);
      if (mag > 2) {
        coreSpinBoost = Math.max(-320, coreSpinBoost - mag * 1.35);
        ringSpinBoost = Math.min(160, ringSpinBoost + mag * 0.55);
      }
    };

    const onLeaveOrBlur = (): void => {
      pointerIsDown = false;
      clear();
    };

    const onPointerDown = (e: PointerEvent): void => {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hideForTouch();
        return;
      }
      if (isNativeCursorOverlayOpen()) return;
      pointerIsDown = true;
      lastMoveTs = nowMs();
      isIdle = false;

      if (!isReducedMotion()) {
        coreSpinBoost = Math.max(-460, coreSpinBoost - 250);
        ringSpinBoost = Math.min(220, ringSpinBoost + 110);
      }
      syncClasses();

      if (bgPulseEl) {
        bgPulseEl.style.setProperty('--px', `${e.clientX}px`);
        bgPulseEl.style.setProperty('--py', `${e.clientY}px`);
        bgPulseEl.classList.remove('fire');
        void bgPulseEl.offsetWidth;
        bgPulseEl.classList.add('fire');
      }
    };

    const onPointerRelease = (): void => {
      pointerIsDown = false;
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('mouseleave', onLeaveOrBlur);
    window.addEventListener('blur', onLeaveOrBlur);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerRelease, { passive: true });
    window.addEventListener('pointercancel', onPointerRelease, { passive: true });

    cleanups.push(
      () => window.removeEventListener('resize', onResize),
      () => window.removeEventListener('touchstart', onTouchStart),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('wheel', onWheel),
      () => document.removeEventListener('mouseleave', onLeaveOrBlur),
      () => window.removeEventListener('blur', onLeaveOrBlur),
      () => window.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointerup', onPointerRelease),
      () => window.removeEventListener('pointercancel', onPointerRelease),
    );
  }

  function update(dt: number): void {
    if (!appState.interaction.bgVisible || !bgCoreEl || !bgRingEl || touchHidden) return;
    if (isNativeCursorOverlayOpen()) {
      clear();
      return;
    }

    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    const ts = nowMs();
    if (!pointerIsDown && lastMoveTs > 0 && ts - lastMoveTs > IDLE_DELAY_MS) {
      isIdle = true;
    }

    syncClasses();

    const preset = isIdle ? MODE_PRESETS.idle : MODE_PRESETS[cursorMode];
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

    const reduced = isReducedMotion();
    if (!reduced) {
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
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      clear();
      if (hasDom) document.body?.classList?.remove('bagua-on');
    },
  };
}
