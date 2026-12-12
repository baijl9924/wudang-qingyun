/**
 * Wudang V7 Epilogue — Section 1 (Act 4 1.2s Gather-Qi Hold & Cinnabar Seal Ink-Bloom Ritual)
 * & Section 2 (V9 3D Dual-Sided Shichen Postcard Modal, 360° Drag Physics & Export Controller)
 */

import { wudangAudio } from '../v7-audio-engine.js?v=7';
import {
  CURATED_SEAL_CHARS,
  CLOUD_WONDER_META,
  POSTCARD_STAMPS,
  ensureArtworkImage,
  computeDaoistTimestamp,
  renderPostcardFront,
  renderPostcardBack,
  renderShichenExport
} from '../v7-shichen-card.js?v=17';
import {
  buildResolvedShichenConfig,
  faceIndexFromAngle,
  isBackFaceIndex,
  createCard3DState,
  stepCard3DPhysics,
  computeCardDragRelease
} from './epilogue-data.js?v=2';

const HOLD_DURATION_MS = 1200;
const AUTO_COMMIT_AFTER_FULL_MS = 1150;
const HOLD_DEFAULT_TEXT = '长按太极 1.2 秒 · 聚气松手落印取笺';
const ARC_CIRCUMFERENCE = 2 * Math.PI * 44; // r = 44 in SVG viewBox 0 0 100 100
const SHICHEN_DEFAULT_HINT = '左右拖拽 360° 盘玩或轻点翻面 · 轻点朱砂白文印可换一字 · 武当实景鎏金典藏';
const DRAG_THRESHOLD_PX = 6;

function vibrateSafe(pattern) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch (_) {}
  }
}

function setDialogVisibility(el, open) {
  if (!el) return;
  el.classList.toggle('open', open);
  el.inert = !open;
  el.setAttribute('aria-hidden', open ? 'false' : 'true');
}

export function createSealAndModalController({
  onPlayBell = () => {},
  onSealChargeChange = null,
  getBehaviorStats = () => ({}),
  ensureArtworksPreloaded = () => {},
  isLightboxOpen = () => false,
  onModalClosed = () => {},
  getFullState = null
} = {}) {
  const $ = (id) => document.getElementById(id);
  const triggerEl = $('shichenTrigger');
  const holdBtn = $('shichenHoldBtn');
  const holdArc = $('shichenHoldArc');
  const holdStatusEl = $('shichenHoldStatus');
  const quickBtn = $('shichenQuickBtn');
  const qiStageEl = $('shichenQiStage');
  const sealBloomEl = $('shichenSealBloom');

  const modalEl = $('shichenModal');
  const modalBackdrop = $('shichenBackdrop');
  const closeBtn = $('shichenCloseBtn');
  const daoistCodeEl = $('shichenDaoistCode');
  const memoryLineEl = $('shichenMemoryLine');
  const cardStageEl = $('shichenCardStage');
  const cardGlowEl = $('shichenCardGlow');
  const cardTiltEl = $('shichenCardTilt');
  const cardFlipperEl = $('shichenCardFlipper');
  const frontCanvasEl = $('shichenFrontCanvas');
  const backCanvasEl = $('shichenBackCanvas');
  const frontSheenEl = cardStageEl ? cardStageEl.querySelector('.sh-card-sheen-front') : null;
  const backSheenEl = cardStageEl ? cardStageEl.querySelector('.sh-card-sheen-back') : null;
  const edgeGlintEls = cardStageEl ? Array.from(cardStageEl.querySelectorAll('.sh-edge-glint')) : [];
  const flipBtn = $('shichenFlipBtn');
  const flipLabelEl = $('shichenFlipLabel');
  const exportWallBtn = $('shichenExportWallBtn');
  const exportCardBtn = $('shichenExportCardBtn');
  const exportHintEl = $('shichenExportHint');

  const reducedMotionMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const isReducedMotion = () => Boolean(reducedMotionMq && reducedMotionMq.matches);

  // Core ritual & modal state
  let triggerVisible = false;
  let modalOpen = false;
  let activeConfig = null;
  let lastRenderMeta = null;
  let lastExportMeta = null;
  let modalReturnFocusEl = null;

  // Press-and-hold 1.2s Gather-Qi & Release-to-Cinnabar-Seal state machine
  // Phases: 'idle' -> 'charging' (0..1.2s) -> 'ready' (hold peak, awaiting release) -> 'stamping' (ink bloom)
  let holdPhase = 'idle';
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

  // 3D Card state (3-layer tactile motion: 1.2s entrance, idle sway, 360° drag + inertia + magnetic snap)
  let isCardBack = false;
  let frontMeta = null;
  let backMeta = null;
  let modalClockTimer = 0;
  let saveSheetEl = null;
  let saveSheetBlobUrl = null;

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
  function clearHoldTimers() {
    if (holdRaf) { cancelAnimationFrame(holdRaf); holdRaf = 0; }
    if (holdAutoCommitTimer) { clearTimeout(holdAutoCommitTimer); holdAutoCommitTimer = 0; }
    if (holdHintResetTimer) { clearTimeout(holdHintResetTimer); holdHintResetTimer = 0; }
  }

  function syncQiStageOrigin() {
    if (!qiStageEl || !holdBtn) return;
    const rect = holdBtn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      qiStageEl.style.setProperty('--qi-x', `${(rect.left + rect.width * 0.5).toFixed(1)}px`);
      qiStageEl.style.setProperty('--qi-y', `${(rect.top + rect.height * 0.5).toFixed(1)}px`);
    }
  }

  function setHoldStatusText(text, mode = '') {
    if (!holdStatusEl) return;
    holdStatusEl.textContent = text;
    holdStatusEl.classList.toggle('is-holding', mode === 'charging');
    holdStatusEl.classList.toggle('is-charged', mode === 'ready');
    holdStatusEl.classList.toggle('is-hint', mode === 'hint');
  }

  let holdPointerId = null;
  let saveSheetReturnFocusEl = null;
  let exportInFlight = false;

  function resetStampingState() {
    if (sealOpenTimer) { clearTimeout(sealOpenTimer); sealOpenTimer = 0; }
    if (sealResetTimer) { clearTimeout(sealResetTimer); sealResetTimer = 0; }
    if (holdBtnSealedTimer) { clearTimeout(holdBtnSealedTimer); holdBtnSealedTimer = 0; }
    if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
    if (holdBtn) holdBtn.classList.remove('is-holding', 'is-charged', 'is-sealed');
    if (holdPhase === 'stamping') holdPhase = 'idle';
    holdPointerId = null;
  }

  function setSummitTriggerVisible(visible) {
    // Lazily preload Shichen postcard artworks ONLY once visitor reaches Act 4 Golden Summit
    if (visible) ensureArtworksPreloaded();
    const next = !!visible && !modalOpen;
    if (triggerVisible === next) return;
    triggerVisible = next;
    document.body.classList.toggle('summit-trigger-visible', triggerVisible);
    if (triggerEl) {
      triggerEl.classList.toggle('visible', triggerVisible);
      triggerEl.inert = !triggerVisible;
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

  function setHoldProgress(u) {
    const clamped = Math.max(0, Math.min(1, u));
    holdProgressVal = clamped;
    const eased = clamped * clamped * (3 - 2 * clamped);
    if (holdArc) holdArc.style.strokeDashoffset = `${(ARC_CIRCUMFERENCE * (1 - clamped)).toFixed(2)}`;
    if (holdBtn) {
      holdBtn.style.setProperty('--hold-p', clamped.toFixed(3));
      holdBtn.style.setProperty('--taiji-rot', `${(eased * 360).toFixed(1)}deg`);
      holdBtn.style.setProperty('--bagua-rot', `${(-clamped * 180).toFixed(1)}deg`);
    }
    if (qiStageEl) qiStageEl.style.setProperty('--qi', eased.toFixed(3));
    try { onSealChargeChange?.(eased, holdPhase); } catch (_) {}
  }

  function cancelHold({ early = false } = {}) {
    const wasActive = holdPhase === 'charging' || holdPhase === 'ready';
    clearHoldTimers();
    holdPhase = 'idle';
    holdMidVibrated = false;
    if (holdBtn) holdBtn.classList.remove('is-holding', 'is-charged');
    if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged');
    setHoldProgress(0);
    if (wasActive) {
      try { wudangAudio?.releaseSealCharge?.({ completed: false }); } catch (_) {}
    }
    if (early) {
      setHoldStatusText('气未蓄满 · 长按 1.2 秒聚气后松手', 'hint');
      holdHintResetTimer = setTimeout(() => {
        holdHintResetTimer = 0;
        if (holdPhase === 'idle') setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      }, 1500);
    } else {
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
    }
  }

  function commitCinnabarSealBloom({ pressX = holdPressX, pressY = holdPressY, quick = false } = {}) {
    if (holdPhase === 'stamping' || modalOpen) return;
    clearHoldTimers();
    if (sealOpenTimer) { clearTimeout(sealOpenTimer); sealOpenTimer = 0; }
    if (sealResetTimer) { clearTimeout(sealResetTimer); sealResetTimer = 0; }

    const hadCharge = holdPhase === 'ready' || holdPhase === 'charging';
    holdPhase = 'stamping';
    syncQiStageOrigin();

    if (holdBtn) {
      if (holdBtnSealedTimer) { clearTimeout(holdBtnSealedTimer); holdBtnSealedTimer = 0; }
      holdBtn.classList.remove('is-holding', 'is-charged');
      holdBtn.classList.add('is-sealed');
      holdBtnSealedTimer = setTimeout(() => {
        holdBtnSealedTimer = 0;
        holdBtn.classList.remove('is-sealed');
      }, 650);
    }
    setHoldStatusText('朱砂落纸 · 启笺', 'ready');
    vibrateSafe(24);

    if (hadCharge && typeof wudangAudio?.releaseSealCharge === 'function') {
      try { wudangAudio.releaseSealCharge({ completed: true }); } catch (_) {}
    } else {
      try { wudangAudio?.playSealStamp?.({ gain: 0.58, pan: 0 }); } catch (_) {}
      try { wudangAudio?.playPaperFlip?.({ gain: 0.28, pan: 0.05 }); } catch (_) {}
      try { onPlayBell(); } catch (_) {}
    }

    // Release 3D camera breath cleanly as cinnabar ink blooms outward
    try { onSealChargeChange?.(0, 'stamped'); } catch (_) {}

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
      if (sealBloomEl) void sealBloomEl.offsetWidth; // restart keyframe cleanly on repeat stamps
      qiStageEl.classList.add('is-stamping');
    }

    sealOpenTimer = setTimeout(() => {
      sealOpenTimer = 0;
      setHoldProgress(0);
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      openShichenModal({ pressX, pressY, fromSealBloom: true });
    }, quick ? 170 : 215);

    sealResetTimer = setTimeout(() => {
      sealResetTimer = 0;
      if (qiStageEl) qiStageEl.classList.remove('is-stamping');
      if (holdPhase === 'stamping') holdPhase = 'idle';
    }, 760);
  }

  function tickHold(now) {
    if (holdPhase !== 'charging') return;
    const u = Math.min(1, (now - holdStartTs) / HOLD_DURATION_MS);
    setHoldProgress(u);
    try { wudangAudio?.updateSealCharge?.(u); } catch (_) {}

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
      if (holdBtn) { holdBtn.classList.remove('is-holding'); holdBtn.classList.add('is-charged'); }
      if (qiStageEl) qiStageEl.classList.add('is-charged');
      setHoldStatusText('势满印成 · 松手落纸启笺', 'ready');
      try { onSealChargeChange?.(1.0, 'ready'); } catch (_) {}
      vibrateSafe([14, 28, 18]);
      // Graceful safety auto-commit if user continues holding past peak without lifting finger
      holdAutoCommitTimer = setTimeout(() => {
        holdAutoCommitTimer = 0;
        if (holdPhase === 'ready') {
          commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
        }
      }, AUTO_COMMIT_AFTER_FULL_MS);
      return;
    }
    holdRaf = requestAnimationFrame(tickHold);
  }

  function beginHoldCharge(clientX, clientY) {
    if (holdPhase !== 'idle' || modalOpen) return;
    clearHoldTimers();
    holdPressX = Math.max(0.05, Math.min(0.95, clientX / Math.max(1, window.innerWidth)));
    holdPressY = Math.max(0.05, Math.min(0.95, clientY / Math.max(1, window.innerHeight)));
    holdPhase = 'charging';
    holdMidVibrated = false;
    holdStartTs = performance.now();
    syncQiStageOrigin();
    if (holdBtn) {
      if (holdBtnSealedTimer) { clearTimeout(holdBtnSealedTimer); holdBtnSealedTimer = 0; }
      holdBtn.classList.remove('is-sealed');
      holdBtn.classList.add('is-holding');
    }
    if (qiStageEl) qiStageEl.classList.add('is-active');
    setHoldStatusText('凝息聚气 · 云岚初聚 0%', 'charging');
    try { wudangAudio?.startSealCharge?.(); } catch (_) {}
    setHoldProgress(0.01);
    holdRaf = requestAnimationFrame(tickHold);
  }

  if (holdBtn) {
    holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    holdBtn.addEventListener('pointerdown', (e) => {
      if ((e.button !== undefined && e.button !== 0) || e.isPrimary === false || holdPointerId !== null) return;
      e.preventDefault();
      holdPointerId = e.pointerId ?? 0;
      if (holdBtn.setPointerCapture && e.pointerId !== undefined) {
        try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (isReducedMotion()) {
        holdPointerId = null;
        holdPressX = Math.max(0.05, Math.min(0.95, e.clientX / Math.max(1, window.innerWidth)));
        holdPressY = Math.max(0.05, Math.min(0.95, e.clientY / Math.max(1, window.innerHeight)));
        commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: true });
        return;
      }
      beginHoldCharge(e.clientX, e.clientY);
    });
    holdBtn.addEventListener('pointerup', (e) => {
      if (holdPointerId !== null && (e.pointerId ?? 0) !== holdPointerId) return;
      holdPointerId = null;
      if (holdBtn.releasePointerCapture && e.pointerId !== undefined) {
        try { if (holdBtn.hasPointerCapture?.(e.pointerId)) holdBtn.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      if (holdPhase === 'ready') commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
      else if (holdPhase === 'charging') cancelHold({ early: true });
    });
    const abortHold = (e) => {
      if (holdPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== holdPointerId) return;
      holdPointerId = null;
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
    };
    holdBtn.addEventListener('pointercancel', abortHold);
    holdBtn.addEventListener('lostpointercapture', abortHold);
    holdBtn.addEventListener('pointerleave', (e) => {
      if (holdPointerId !== null && e.pointerId !== undefined && e.pointerId !== holdPointerId) return;
      if ((holdPhase === 'charging' || holdPhase === 'ready') && (!holdBtn.hasPointerCapture || !holdBtn.hasPointerCapture(e.pointerId))) {
        holdPointerId = null;
        cancelHold({ early: holdPhase === 'charging' });
      }
    });
    holdBtn.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        commitCinnabarSealBloom({ pressX: 0.5, pressY: 0.48, quick: true });
      }
    });
    window.addEventListener('blur', () => {
      holdPointerId = null;
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
    });
  }

  if (quickBtn) {
    quickBtn.addEventListener('click', () => {
      commitCinnabarSealBloom({ pressX: 0.52, pressY: 0.44, quick: true });
    });
  }

  /* ==========================================================================
     2. V9 ZERO-CONFIG CENTERED 3D DUAL-SIDED 「武当云海时辰笺」 MODAL
     ========================================================================== */
  function syncCardSideUI(nextBack, withSound = false) {
    isCardBack = !!nextBack;
    if (cardFlipperEl) cardFlipperEl.classList.toggle('is-back', isCardBack);
    if (flipBtn) flipBtn.classList.toggle('on-back', isCardBack);
    if (flipLabelEl) flipLabelEl.textContent = isCardBack ? '翻回正面 · 细赏馆藏画境' : '翻面细赏花笺背面';
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    if (withSound) {
      const now = performance.now();
      if (now - card3D.lastFlipSoundTs > 180) {
        card3D.lastFlipSoundTs = now;
        wudangAudio.playPaperFlip({ gain: 0.44, pan: isCardBack ? 0.14 : -0.14 });
      }
    }
  }

  function syncFaceFromAngle(deg, withSound = false) {
    const idx = faceIndexFromAngle(deg);
    if (idx !== card3D.lastFaceIdx) {
      card3D.lastFaceIdx = idx;
      syncCardSideUI(isBackFaceIndex(idx), withSound);
    }
  }

  function applyCard3DVisuals(ry, rx, sc, sx, sy, sOp) {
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
      for (let i = 0; i < edgeGlintEls.length; i++) edgeGlintEls[i].style.opacity = glintOp;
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

  function snapCardInstant(faceIdx) {
    const normY = isBackFaceIndex(faceIdx) ? 180 : 0;
    card3D.rotY = normY;
    card3D.targetRotY = normY;
    card3D.rotX = 0;
    card3D.velY = 0;
    card3D.velX = 0;
    card3D.lastFaceIdx = normY === 180 ? 1 : 0;
    applyCard3DVisuals(normY, 0, 1, 0, 0, 0);
  }

  function stopCard3DLoop() {
    if (card3D.rafId) { cancelAnimationFrame(card3D.rafId); card3D.rafId = 0; }
  }

  function stepCard3D(now) {
    card3D.rafId = 0;
    if (!modalOpen) return;

    const rawDt = card3D.lastTs ? (now - card3D.lastTs) / 1000 : 1 / 60;
    card3D.lastTs = now;
    const dt = Math.max(0.001, Math.min(0.16, rawDt));
    const { renderY, renderX, renderS, keepRunning } = stepCard3DPhysics(card3D, dt, now, isReducedMotion());

    applyCard3DVisuals(renderY, renderX, renderS, card3D.sheenX, card3D.sheenY, card3D.sheenOp);
    if (keepRunning) card3D.rafId = requestAnimationFrame(stepCard3D);
  }

  function startCard3DLoop() {
    if (!modalOpen || card3D.rafId) return;
    card3D.lastTs = performance.now();
    card3D.rafId = requestAnimationFrame(stepCard3D);
  }

  function flipCardByStep(dir = 1, withSound = true) {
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

  function syncShichenHeader() {
    if (!activeConfig) return;
    const altVal = activeConfig.altitude || activeConfig.motif?.alt || 1612;
    const wonderNames = (activeConfig.unlockedWonders || [])
      .map((id) => CLOUD_WONDER_META[id]?.label)
      .filter(Boolean);
    if (daoistCodeEl) {
      daoistCodeEl.textContent = '';
      daoistCodeEl.appendChild(document.createTextNode(`${activeConfig.daoist.code}  ·  ALT ${altVal}M`));
      if (wonderNames.length) {
        const badgeLine = document.createElement('span');
        badgeLine.style.display = 'block';
        badgeLine.style.marginTop = '4px';
        badgeLine.style.opacity = '0.92';
        badgeLine.textContent = `云海印记：${wonderNames.join(' · ')}`;
        daoistCodeEl.appendChild(badgeLine);
      }
    }
    if (memoryLineEl) memoryLineEl.textContent = activeConfig.memoryLine;
  }

  function redrawShichenPreview({ backOnly = false } = {}) {
    if (!activeConfig) return null;
    const onReady = () => { if (modalOpen && activeConfig) redrawShichenPreview(); };
    if (!backOnly && frontCanvasEl) frontMeta = renderPostcardFront(frontCanvasEl, activeConfig, onReady);
    if (backCanvasEl) backMeta = renderPostcardBack(backCanvasEl, activeConfig, onReady);
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    syncShichenHeader();
    return lastRenderMeta;
  }

  function openShichenModal(opts = {}) {
    ensureArtworksPreloaded();
    if (!modalOpen) modalReturnFocusEl = document.activeElement;
    if (sealOpenTimer) { clearTimeout(sealOpenTimer); sealOpenTimer = 0; }
    activeConfig = buildResolvedShichenConfig(opts, getBehaviorStats);
    modalOpen = true;
    setSummitTriggerVisible(false);
    stopCard3DLoop();

    card3D.lastFaceIdx = 0;
    syncCardSideUI(false, false);
    if (exportHintEl) exportHintEl.textContent = SHICHEN_DEFAULT_HINT;

    Object.assign(card3D, {
      pointerDown: false, pointerId: null, hasDragged: false,
      hovering: false, hoverCurX: 0, hoverCurY: 0,
      velY: 0, velX: 0, scaleVel: 0,
      idlePhase: 0, idleBlend: 0, targetRotY: 0, targetRotX: 0
    });
    if (cardStageEl) cardStageEl.classList.remove('is-dragging', 'is-seal-hover');

    if (isReducedMotion()) {
      card3D.entranceActive = false;
      card3D.rotY = 0; card3D.rotX = 0; card3D.scale = 1;
      applyCard3DVisuals(0, 0, 1, 0, 0, 0);
    } else {
      card3D.entranceActive = true;
      card3D.entranceStartTs = performance.now();
      card3D.rotY = card3D.entranceFromY;
      card3D.rotX = card3D.entranceFromX;
      card3D.scale = 0.955;
      card3D.sheenX = -0.82; card3D.sheenY = -0.32; card3D.sheenOp = 0;
      applyCard3DVisuals(card3D.rotY, card3D.rotX, card3D.scale, card3D.sheenX, card3D.sheenY, 0);
    }

    if (modalEl) {
      modalEl.classList.toggle('from-seal', Boolean(opts.fromSealBloom));
      setDialogVisibility(modalEl, true);
    }
    document.body.classList.add('shichen-open');
    wudangAudio?.setInspectDucking?.(true);
    if (closeBtn) requestAnimationFrame(() => { if (modalOpen) closeBtn.focus({ preventScroll: true }); });

    redrawShichenPreview();
    if (!isReducedMotion()) startCard3DLoop();
    if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
      Promise.allSettled([
        document.fonts.load('400 32px "WudangSerif"'),
        document.fonts.load('600 32px "WudangSerif"'),
        document.fonts.load('400 32px "WudangKai"')
      ]).then(() => { if (modalOpen && activeConfig) redrawShichenPreview(); });
    }
    if (modalClockTimer) clearInterval(modalClockTimer);
    modalClockTimer = setInterval(() => {
      if (!modalOpen || !activeConfig) return;
      const prevKe100 = activeConfig.daoist?.ke100Num;
      activeConfig.daoist = computeDaoistTimestamp(new Date(), activeConfig.hexChar || activeConfig.motif?.hexChar || '丰');
      redrawShichenPreview({ backOnly: activeConfig.daoist.ke100Num === prevKe100 });
    }, 6400);
    return typeof getFullState === 'function' ? getFullState() : getRitualAndModalState();
  }

  function revokeSaveBlobUrl() {
    if (saveSheetBlobUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(saveSheetBlobUrl); } catch (_) {}
      saveSheetBlobUrl = null;
    }
  }

  function closeSavePreview() {
    if (saveSheetEl) {
      const imgEl = saveSheetEl.querySelector('.sh-save-img');
      if (imgEl) imgEl.removeAttribute('src');
    }
    setDialogVisibility(saveSheetEl, false);
    revokeSaveBlobUrl();
    if (saveSheetReturnFocusEl && saveSheetReturnFocusEl.isConnected && typeof saveSheetReturnFocusEl.focus === 'function') {
      try { saveSheetReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    saveSheetReturnFocusEl = null;
  }

  function openSavePreview(imgUrl, label, fingerprintHex, isObjectUrl = false) {
    if (!modalEl) return;
    saveSheetReturnFocusEl = document.activeElement;
    revokeSaveBlobUrl();
    saveSheetBlobUrl = isObjectUrl ? imgUrl : null;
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
        if (e.target === saveSheetEl || (e.target.closest && e.target.closest('.sh-save-close'))) closeSavePreview();
      });
      modalEl.appendChild(saveSheetEl);
    }
    const imgEl = saveSheetEl.querySelector('.sh-save-img');
    const subEl = saveSheetEl.querySelector('.sh-save-sub');
    if (imgEl) imgEl.src = imgUrl;
    if (subEl) subEl.textContent = `${label} · 唯一时辰印记 #${fingerprintHex}`;
    setDialogVisibility(saveSheetEl, true);
    const scBtn = saveSheetEl.querySelector('.sh-save-close');
    if (scBtn) requestAnimationFrame(() => scBtn.focus({ preventScroll: true }));
  }

  function closeShichenModal() {
    resetStampingState();
    if (!modalOpen) return;
    closeSavePreview();
    modalOpen = false;
    stopCard3DLoop();
    Object.assign(card3D, { pointerDown: false, pointerId: null, hasDragged: false, hovering: false, entranceActive: false });
    if (cardStageEl) cardStageEl.classList.remove('is-dragging', 'is-seal-hover');
    if (modalClockTimer) { clearInterval(modalClockTimer); modalClockTimer = 0; }
    if (modalEl) {
      modalEl.classList.remove('from-seal');
      setDialogVisibility(modalEl, false);
    }
    document.body.classList.remove('shichen-open');
    if (!isLightboxOpen()) wudangAudio?.setInspectDucking?.(false);
    if (modalReturnFocusEl && modalReturnFocusEl.isConnected && typeof modalReturnFocusEl.focus === 'function') {
      try { modalReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    modalReturnFocusEl = null;
    onModalClosed();
  }

  function exportShichen(format = 'postcard', _imgAwaited = false) {
    if (!_imgAwaited && exportInFlight) return lastExportMeta;
    exportInFlight = true;
    ensureArtworksPreloaded();
    if (!activeConfig) activeConfig = buildResolvedShichenConfig({}, getBehaviorStats);
    if (!_imgAwaited) {
      const pendingSet = new Set();
      const motifImg = activeConfig?.motif?.img;
      if (motifImg && !ensureArtworkImage(motifImg)) pendingSet.add(motifImg);
      if (format !== 'wallpaper') {
        const stampObj = POSTCARD_STAMPS[activeConfig?.stampId || activeConfig?.motif?.stampId] || POSTCARD_STAMPS.jinding_gold;
        if (stampObj?.img && !ensureArtworkImage(stampObj.img)) pendingSet.add(stampObj.img);
      }
      const pending = [...pendingSet];
      const fontReady = (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function')
        ? Promise.race([
          Promise.allSettled([
            document.fonts.load('400 32px "WudangSerif"'),
            document.fonts.load('600 32px "WudangSerif"'),
            document.fonts.load('400 32px "WudangKai"')
          ]),
          new Promise((r) => setTimeout(r, 1200))
        ])
        : Promise.resolve();
      if (pending.length && typeof Image !== 'undefined') {
        if (exportHintEl) exportHintEl.textContent = '正在准备高清底图与字体，请稍候…';
        let left = pending.length, finished = false;
        const finishWait = () => { if (finished) return; finished = true; clearTimeout(waitTimer); fontReady.then(() => exportShichen(format, true)); };
        const waitTimer = setTimeout(finishWait, 6000);
        const done = () => { left -= 1; if (left <= 0) finishWait(); };
        pending.forEach((u) => ensureArtworkImage(u, done));
        return lastExportMeta;
      }
      if (typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded') {
        if (exportHintEl) exportHintEl.textContent = '正在加载武当宋楷字库…';
        fontReady.then(() => exportShichen(format, true));
        return lastExportMeta;
      }
    }
    let res = null;
    const failExport = () => {
      exportInFlight = false;
      if (res?.canvas) res.canvas.width = res.canvas.height = 0;
      if (exportHintEl) exportHintEl.textContent = '成图封缄受阻，请稍后重试';
    };
    try {
      res = renderShichenExport(activeConfig, format, { includeDataUrl: false });
      const label = format === 'wallpaper' ? '9:16 鎏金锁屏壁纸（1080×1920）' : '双面典藏明信片（1200×1600）';
      const isInAppWebView = typeof navigator !== 'undefined' && /MicroMessenger|MQQBrowser|Weibo/i.test(navigator.userAgent || '');
      lastExportMeta = { format, width: res.width, height: res.height, filename: res.filename, fingerprintHex: res.fingerprintHex, dataUrlLength: 0 };
      const deliverUrl = (url, isObjectUrl) => {
        exportInFlight = false;
        if (isInAppWebView) {
          openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
          if (exportHintEl) exportHintEl.textContent = `请长按弹出成图保存至相册 · 唯一时辰印记 #${res.fingerprintHex}`;
          return;
        }
        try {
          const a = document.createElement('a');
          a.href = url; a.download = res.filename;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
        } catch (_) {
          openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
          return;
        }
        if (isObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
          setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 15000);
        }
        if (exportHintEl) exportHintEl.textContent = `已保存 ${label} · 唯一时辰印记 #${res.fingerprintHex}`;
      };
      if (res.canvas && typeof res.canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        if (exportHintEl) exportHintEl.textContent = `正在封缄高清成图（${label}）……`;
        res.canvas.toBlob((blob) => {
          try {
            if (blob) {
              lastExportMeta.blobSize = blob.size;
              deliverUrl(URL.createObjectURL(blob), true);
            } else {
              const fallbackUrl = res.canvas.toDataURL('image/png');
              lastExportMeta.dataUrlLength = fallbackUrl.length;
              deliverUrl(fallbackUrl, false);
            }
            res.canvas.width = res.canvas.height = 0;
          } catch (_) { failExport(); }
        }, 'image/png');
      } else if (res.canvas) {
        const dataUrl = res.canvas.toDataURL('image/png');
        lastExportMeta.dataUrlLength = dataUrl.length;
        deliverUrl(dataUrl, false);
        res.canvas.width = res.canvas.height = 0;
      } else {
        exportInFlight = false;
      }
    } catch (_) { failExport(); }
    return lastExportMeta;
  }

  function isPointOverSeal(clientX, clientY) {
    if (!activeConfig) return false;
    const cosY = Math.cos((card3D.renderRotY * Math.PI) / 180);
    if (Math.abs(cosY) < 0.42) return false;
    const showingBack = cosY < 0;
    const canvasNode = showingBack ? backCanvasEl : frontCanvasEl;
    const meta = showingBack ? backMeta : frontMeta;
    if (!canvasNode || !meta?.sealBox) return false;
    const rect = canvasNode.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return false;
    const cx = ((clientX - rect.left) / rect.width) * canvasNode.width;
    const cy = ((clientY - rect.top) / rect.height) * canvasNode.height;
    const sb = meta.sealBox;
    return cx >= sb.x - 24 && cx <= sb.x + sb.size + 24 && cy >= sb.y - 24 && cy <= sb.y + sb.size + 24;
  }

  function triggerSealCycle() {
    if (!activeConfig) return;
    const curIdx = CURATED_SEAL_CHARS.indexOf(activeConfig.sealChar);
    activeConfig.sealChar = CURATED_SEAL_CHARS[(curIdx + 1) % CURATED_SEAL_CHARS.length];
    wudangAudio.playSealStamp({ gain: 0.56, pan: 0 });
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
    cardStageEl.addEventListener('pointerdown', (e) => {
      if (!modalOpen || card3D.pointerDown || e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
      Object.assign(card3D, {
        rotY: card3D.renderRotY, rotX: card3D.renderRotX, scale: card3D.renderScale,
        entranceActive: false, idleBlend: 0, hoverCurX: 0, hoverCurY: 0,
        velY: 0, velX: 0, dragVelY: 0,
        pointerDown: true, pointerId: e.pointerId, hasDragged: false,
        startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
        lastMoveTs: performance.now(), totalTravel: 0
      });
      try { cardStageEl.setPointerCapture(e.pointerId); } catch (_) {}
      startCard3DLoop();
    });

    cardStageEl.addEventListener('pointermove', (e) => {
      if (!modalOpen) return;
      if (card3D.pointerDown && e.pointerId === card3D.pointerId) {
        const dx = e.clientX - card3D.lastX;
        const dy = e.clientY - card3D.lastY;
        card3D.totalTravel += Math.hypot(dx, dy);
        card3D.lastX = e.clientX; card3D.lastY = e.clientY;
        const now = performance.now();
        const dtSec = Math.max(0.008, Math.min(0.06, (now - card3D.lastMoveTs) / 1000));
        card3D.lastMoveTs = now;

        if (!card3D.hasDragged && card3D.totalTravel >= DRAG_THRESHOLD_PX) {
          card3D.hasDragged = true;
          cardStageEl.classList.add('is-dragging');
          cardStageEl.classList.remove('is-seal-hover');
        }
        if (card3D.hasDragged) {
          const degPerPx = Math.min(0.68, Math.max(0.42, 310 / Math.max(260, cardStageEl.clientWidth || 640)));
          const dRotY = dx * degPerPx;
          card3D.rotY += dRotY;
          card3D.rotX = Math.max(-15, Math.min(15, card3D.rotX - dy * 0.16));
          card3D.dragVelY = card3D.dragVelY * 0.52 + (dRotY / dtSec) * 0.48;
          syncFaceFromAngle(card3D.rotY, true);
        }
        return;
      }
      if (e.pointerType === 'mouse' && !card3D.pointerDown) {
        const rect = cardStageEl.getBoundingClientRect();
        card3D.hovering = true;
        card3D.hoverNX = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5));
        card3D.hoverNY = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5));
        cardStageEl.classList.toggle('is-seal-hover', isPointOverSeal(e.clientX, e.clientY));
      }
    });

    const finishCardPointer = (e) => {
      if (!card3D.pointerDown || e.pointerId !== card3D.pointerId) return;
      card3D.pointerDown = false; card3D.pointerId = null;
      try { if (cardStageEl.hasPointerCapture(e.pointerId)) cardStageEl.releasePointerCapture(e.pointerId); } catch (_) {}
      cardStageEl.classList.remove('is-dragging');

      if (e.type === 'pointerup' && !card3D.hasDragged) {
        if (isPointOverSeal(e.clientX, e.clientY)) {
          card3D.targetRotY = faceIndexFromAngle(card3D.rotY) * 180;
          card3D.targetRotX = 0;
          triggerSealCycle();
          return;
        }
        const rect = cardStageEl.getBoundingClientRect();
        const dir = ((e.clientX - rect.left) / Math.max(1, rect.width)) < 0.35 ? -1 : 1;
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

    cardStageEl.addEventListener('pointerup', finishCardPointer);
    cardStageEl.addEventListener('pointercancel', finishCardPointer);
    cardStageEl.addEventListener('lostpointercapture', finishCardPointer);
    cardStageEl.addEventListener('pointerleave', () => {
      card3D.hovering = false;
      cardStageEl.classList.remove('is-seal-hover');
    });
  }

  if (flipBtn) flipBtn.addEventListener('click', () => flipCardByStep(1, true));
  if (closeBtn) closeBtn.addEventListener('click', closeShichenModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeShichenModal);
  if (exportWallBtn) exportWallBtn.addEventListener('click', () => exportShichen('wallpaper'));
  if (exportCardBtn) exportCardBtn.addEventListener('click', () => exportShichen('postcard'));

  function getRitualAndModalState() {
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
      motifId: activeConfig?.motif?.id || null,
      sealChar: activeConfig?.sealChar || null,
      daoistCode: activeConfig?.daoist?.code || null,
      memoryLine: activeConfig?.memoryLine || null,
      lastExport: lastExportMeta
    };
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
    getLiveShichenState: () => ({ motifId: activeConfig?.motif?.id || null, sealChar: activeConfig?.sealChar || null }),
    getRitualAndModalState
  };
}
