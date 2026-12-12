/**
 * Dynamic Daoist Taiji-Bagua SVG Cursor Controller (太极八卦悬墨光标)
 *
 * - Yin-Yang counter-rotation: inner Taiji core turns counter-clockwise while
 *   outer Xian-Tian Bagua ring turns clockwise, both driven continuously in JS
 *   (zero CSS animation-duration phase jumps, zero layout-thrashing size changes).
 * - Velocity, scroll & click angular momentum: sweeping the pointer, scrolling
 *   up the mountain, or clicking injects smooth decaying rotational impulse.
 * - 4-state contextual visibility:
 *     1) normal      — balanced roam over 3D landscape
 *     2) is-hot      — 3D interactables only (ceremonial ring bloom + faster spin)
 *     3) is-ui-action— 2D interactive buttons/links (outer ring retracts & dims so text stays crisp)
 *     4) is-ui-quiet — static pointer-events:none HUD copy (stageCaption / scrollCue / interlude text)
 *     + is-idle      — gentle auto-fade after 2.2s idle so parked cursors never block text
 * - Respects touch/coarse pointers and prefers-reduced-motion.
 */

const UI_ACTION_SELECTOR =
  'button, a, summary, [role="button"], [role="slider"], .alt-stop, .wdi-skip, .wdi-bar-item, .wdi-sound-btn';

const IDLE_DELAY_MS = 2200;
const HUD_CACHE_TTL_MS = 220;
const HUD_PAD_PX = 14;

const MODE_PRESETS = {
  normal:   { coreVel: -26, ringVel: 14, coreScale: 1.00, ringScale: 1.00 },
  hot3d:    { coreVel: -96, ringVel: 48, coreScale: 1.14, ringScale: 1.26 },
  uiAction: { coreVel: -48, ringVel: 22, coreScale: 1.04, ringScale: 0.68 },
  uiQuiet:  { coreVel: -14, ringVel:  8, coreScale: 0.88, ringScale: 0.58 },
  idle:     { coreVel: -10, ringVel:  5, coreScale: 0.90, ringScale: 0.72 }
};

function nowMs() {
  return (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
}

export function createBaguaCursorController({
  state,
  getScrollCtrl,
  topBarEl = null,
  altRulerEl = null,
  stageCaption = null,
  scrollCue = null,
  inspectStage = null
}) {
  const baguaCursorEl = document.getElementById('baguaCursor');
  const bgCoreEl = document.getElementById('bgCore');
  const bgRingEl = document.getElementById('bgRing');
  const bgPulseEl = document.getElementById('bgPulse');
  const bgCoreSvg = bgCoreEl && typeof bgCoreEl.querySelector === 'function' ? bgCoreEl.querySelector('svg') : null;
  const bgRingSvg = bgRingEl && typeof bgRingEl.querySelector === 'function' ? bgRingEl.querySelector('svg') : null;

  const finePointer = Boolean(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  const reducedMotionMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const isReducedMotion = () => Boolean(reducedMotionMq && reducedMotionMq.matches);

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
  let cursorMode = 'normal';
  let isIdle = false;
  let touchHidden = false;

  let hudRects = [];
  let hudCacheTs = -1;
  let lastStateSig = '';

  function invalidateHudCache() {
    hudCacheTs = -1;
  }

  function queryOne(sel) {
    return typeof document.querySelector === 'function' ? document.querySelector(sel) : null;
  }

  function pushRectIfVisible(out, el, pad = HUD_PAD_PX) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    const r = el.getBoundingClientRect();
    if (!r || r.width < 2 || r.height < 2) return;
    out.push({
      left: r.left - pad,
      right: r.right + pad,
      top: r.top - pad,
      bottom: r.bottom + pad
    });
  }

  function refreshHudRects(ts) {
    const sig = `${state.entered ? 1 : 0}|${state.interludeActive ? 1 : 0}|${state.inspecting ? 1 : 0}|${state.portalZooming ? 1 : 0}`;
    if (sig === lastStateSig && hudCacheTs > 0 && (ts - hudCacheTs) < HUD_CACHE_TTL_MS) {
      return hudRects;
    }
    lastStateSig = sig;
    hudCacheTs = ts;
    const rects = [];

    if (state.interludeActive) {
      pushRectIfVisible(rects, queryOne('.wdi-top'), 10);
      pushRectIfVisible(rects, queryOne('.wdi-story-block'), 16);
      pushRectIfVisible(rects, queryOne('.wdi-counter-box'), 14);
      pushRectIfVisible(rects, queryOne('.wdi-bottom'), 10);
    } else if (!state.entered && !state.portalZooming) {
      pushRectIfVisible(rects, topBarEl, 8);
      pushRectIfVisible(rects, queryOne('.hero-top-kicker'), 12);
      pushRectIfVisible(rects, queryOne('.hero-title-svg'), 14);
      pushRectIfVisible(rects, queryOne('.hero-sub'), 14);
    } else if (state.inspecting) {
      pushRectIfVisible(rects, topBarEl, 8);
      pushRectIfVisible(rects, inspectStage && typeof inspectStage.querySelector === 'function'
        ? inspectStage.querySelector('.inspect-left')
        : queryOne('.inspect-left'), 16);
      pushRectIfVisible(rects, inspectStage && typeof inspectStage.querySelector === 'function'
        ? inspectStage.querySelector('.inspect-right')
        : queryOne('.inspect-right'), 16);
      pushRectIfVisible(rects, inspectStage && typeof inspectStage.querySelector === 'function'
        ? inspectStage.querySelector('.inspect-bar')
        : queryOne('.inspect-bar'), 12);
    } else if (state.entered && !state.inEpilogue) {
      pushRectIfVisible(rects, topBarEl, 8);
      if (altRulerEl && altRulerEl.classList.contains('visible')) {
        pushRectIfVisible(rects, altRulerEl, 14);
      }
      if (stageCaption && stageCaption.classList.contains('visible')) {
        pushRectIfVisible(rects, stageCaption, 16);
      }
      if (scrollCue && scrollCue.classList.contains('show')) {
        pushRectIfVisible(rects, scrollCue, 14);
      }
      const shTrig = document.getElementById('shichenTrigger');
      if (shTrig && shTrig.classList.contains('visible')) {
        pushRectIfVisible(rects, shTrig, 12);
      }
    }

    hudRects = rects;
    return rects;
  }

  function isPointInHudQuietZone(x, y, ts) {
    const rects = refreshHudRects(ts);
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    return false;
  }

  function syncClasses() {
    if (!baguaCursorEl) return;
    const sc = typeof getScrollCtrl === 'function' ? getScrollCtrl() : null;
    const shichenOpen = Boolean(sc && sc.epilogue && sc.epilogue.getState().modalOpen);
    const has3dHover = Boolean(state.hoveredObj) && !state.inspecting && state.entered && !state.interludeActive;

    if (overUiAction) cursorMode = 'uiAction';
    else if (overHudQuiet) cursorMode = 'uiQuiet';
    else if (has3dHover) cursorMode = 'hot3d';
    else cursorMode = 'normal';

    baguaCursorEl.classList.toggle('is-hot', cursorMode === 'hot3d');
    baguaCursorEl.classList.toggle('is-ui-action', cursorMode === 'uiAction');
    baguaCursorEl.classList.toggle('is-ui-quiet', cursorMode === 'uiQuiet');
    baguaCursorEl.classList.toggle('is-idle', isIdle);
    baguaCursorEl.classList.toggle('is-touch-hidden', touchHidden);
    baguaCursorEl.classList.toggle(
      'is-dark-bg',
      Boolean(state.interludeActive || !state.entered || state.inspecting || shichenOpen)
    );
  }

  function isNativeCursorOverlayOpen() {
    const cl = document.body?.classList;
    return Boolean(state.inEpilogue || cl?.contains('shichen-open') || cl?.contains('lightbox-open'));
  }

  function hideForTouch() {
    touchHidden = true;
    state.bgVisible = false;
    overUiAction = false;
    overHudQuiet = false;
    isIdle = false;
    document.body?.classList?.remove('bagua-on');
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove('visible', 'is-hot', 'is-ui-action', 'is-ui-quiet', 'is-idle');
      baguaCursorEl.classList.add('is-touch-hidden');
    }
  }

  function clear() {
    state.bgVisible = false;
    overUiAction = false;
    overHudQuiet = false;
    isIdle = false;
    cursorMode = 'normal';
    if (baguaCursorEl) {
      baguaCursorEl.classList.remove('visible', 'is-hot', 'is-ui-action', 'is-ui-quiet', 'is-idle');
    }
  }

  if (finePointer && baguaCursorEl) {
    document.body.classList.add('bagua-on');

    window.addEventListener('resize', invalidateHudCache, { passive: true });
    window.addEventListener('touchstart', hideForTouch, { passive: true });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hideForTouch();
        return;
      }
      if (isNativeCursorOverlayOpen()) {
        if (state.bgVisible) clear();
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

      if (!state.bgVisible) {
        state.bgVisible = true;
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

      overUiAction = Boolean(e.target && e.target.closest && e.target.closest(UI_ACTION_SELECTOR));
      overHudQuiet = !overUiAction && isPointInHudQuietZone(bgX, bgY, ts);
      syncClasses();
    }, { passive: true });

    window.addEventListener('wheel', (e) => {
      if (!state.bgVisible || isNativeCursorOverlayOpen() || isReducedMotion()) return;
      const mag = Math.min(Math.abs(e.deltaY || 0), 120);
      if (mag > 2) {
        coreSpinBoost = Math.max(-320, coreSpinBoost - mag * 1.35);
        ringSpinBoost = Math.min(160, ringSpinBoost + mag * 0.55);
      }
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      pointerIsDown = false;
      clear();
    });
    window.addEventListener('blur', () => {
      pointerIsDown = false;
      clear();
    });

    window.addEventListener('pointerdown', (e) => {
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
    }, { passive: true });

    window.addEventListener('pointerup', () => { pointerIsDown = false; }, { passive: true });
    window.addEventListener('pointercancel', () => { pointerIsDown = false; }, { passive: true });
  }

  function update(dt) {
    if (!state.bgVisible || !bgCoreEl || !bgRingEl || touchHidden) return;
    if (isNativeCursorOverlayOpen()) {
      clear();
      return;
    }

    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    const ts = nowMs();
    if (!pointerIsDown && lastMoveTs > 0 && (ts - lastMoveTs) > IDLE_DELAY_MS) {
      isIdle = true;
    }

    syncClasses();

    const preset = isIdle ? MODE_PRESETS.idle : (MODE_PRESETS[cursorMode] || MODE_PRESETS.normal);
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

    bgCoreEl.style.transform = `translate3d(${bgX.toFixed(1)}px, ${bgY.toFixed(1)}px, 0)`;
    bgRingEl.style.transform = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;

    const cRot = reduced ? 0 : coreAngle;
    const rRot = reduced ? 0 : ringAngle;
    if (bgCoreSvg) {
      bgCoreSvg.style.transform = `rotate(${cRot.toFixed(1)}deg) scale(${coreScale.toFixed(3)})`;
    }
    if (bgRingSvg) {
      bgRingSvg.style.transform = `rotate(${rRot.toFixed(1)}deg) scale(${ringScale.toFixed(3)})`;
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
      ringScale
    })
  };
}
