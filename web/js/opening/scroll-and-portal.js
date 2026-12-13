import { createSummitWalk, selectMemory, VIEW, SEAL } from './summit-walk.js?v=2';
import {
  WINDOWS, ZIXIAO_HOTSPOTS, ZIXIAO_CENSER_INFO, DRAGON_INFO, GOLDEN_HALL_INFO, TWELVE_BEAMS_INFO,
  TAIJI_MASTER_INFO, TAIJI_CLOUD_INFO, FEISHU_INFO, XUANWU_INFO,
  sampleRoute as sampleRoutePure
} from './scene-data.js?v=11';
import { PENTATONIC_RATES } from '../v7-audio-engine.js?v=9';
import { computeSummitCameraFov } from './summit-dawn.js?v=4';

/**
 * Single-Source-of-Truth ScrollTrigger / Wheel / Native Touch Engine,
 * Portal Zoom -> WudangInterlude Orchestration, Act 5 Epilogue Handoff,
 * and Silent Personal Dwell Memory for 「武当云海时辰笺」.
 */
export function createScrollAndPortalController({
  THREE,
  gsap,
  ScrollTrigger,
  camera,
  renderer,
  stageEl,
  prefersReduced,
  heroVeilEl,
  entryMistVeilEl,
  portalFlashVeilEl,
  enterBtn,
  enterMutedBtn,
  replayIntroBtn,
  hud,
  mirrorWater,
  wudangAudio,
  audioHooks,
  renderOne3DFrame,
  getHeroReady,
  completeHeroPreloader,
  getAssetsReady,
  triggerSilentPreloadAndCompile,
  setPass1Preloaded,
  setPreloaderInterlude,
  createWudangInterlude,
  cinema3D = null,
  initV7Epilogue,
  state,
  getTimerElapsed
}) {
  const {
    gateLayer, gateArchWrap, gatePeaks, gateCloudBand,
    altRulerEl, stageCaption, scrollCue, floatLabelsEl,
    wakeAltRuler, closeDrawer, clear3DHoverChrome, updateStageUI
  } = hud;
  const {
    mirrorTerrace1, getActiveTerraceIdx, setActiveTerrace, triggerRipple
  } = mirrorWater;

  const sampleRoute = (p) => sampleRoutePure(p, THREE);

  const SHICHEN_STOPS = [
    ...WINDOWS.map((w) => ({
      id: w.id,
      title: w.title,
      altitudeM: w.altitudeM,
      actId: w.actId,
      motifId: w.motifId
    })),
    ...ZIXIAO_HOTSPOTS.map((sp) => ({
      id: sp.id,
      title: sp.title,
      altitudeM: sp.altitudeM,
      actId: sp.actId,
      motifId: sp.motifId
    })),
    { id: 'twelve_beams', title: TWELVE_BEAMS_INFO.title, altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
    { id: TAIJI_MASTER_INFO.id, title: TAIJI_MASTER_INFO.title, altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
    { id: TAIJI_CLOUD_INFO.id, title: TAIJI_CLOUD_INFO.title, altitudeM: 720, actId: 'act2', motifId: 'zixiao_music' },
    { id: ZIXIAO_CENSER_INFO.id, title: ZIXIAO_CENSER_INFO.title, altitudeM: 780, actId: 'act2', motifId: 'zixiao_music' },
    { id: FEISHU_INFO.id, title: FEISHU_INFO.title, altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
    { id: DRAGON_INFO.id, title: DRAGON_INFO.title, altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
    { id: GOLDEN_HALL_INFO.id, title: GOLDEN_HALL_INFO.title, altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' },
    { id: XUANWU_INFO.id, title: XUANWU_INFO.title, altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' }
  ];

  let snapshot = null, memory = null;
  const walk = createSummitWalk(state, prefersReduced);
  const getBehaviorStats = () => snapshot
    ? { ...snapshot, unlockedWonders: [...state.unlockedWonders] }
    : readBehavior();

  function readBehavior() {
    let topArtworkId = null;
    let topSec = 0;
    for (const [wid, sec] of Object.entries(state.dwellByWindow)) {
      if (sec > topSec) {
        topSec = sec;
        topArtworkId = wid;
      }
    }
    return {
      topArtworkId: topSec > 0.6 ? topArtworkId : null,
      topStopId: topSec > 0.6 ? topArtworkId : null,
      dwellByWindow: { ...state.dwellByWindow },
      dwellByStage: { ...state.dwellByStage },
      unlockedWonders: Array.isArray(state.unlockedWonders) ? [...state.unlockedWonders] : [],
      currentAlt: state.lastKnownAlt,
      stops: SHICHEN_STOPS
    };
  }

  const trackEl = document.getElementById('openingTrack');
  const epilogueSectionEl = document.getElementById('epilogueSection');
  let isVirtualScrollSync = false;
  let virtualSyncUntil = 0;
  let lastSyncedScrollY = -9999;
  let activeScrollTween = null;
  let portalTween = null;
  let entryGlideTween = null;
  let entryRippleTimer = 0;
  let preReplayP = null;
  let epilogueHandoffUntil = 0;
  let inspectCloseGuardUntil = 0;

  function cancelScrollTween() {
    if (activeScrollTween) {
      activeScrollTween.kill();
      activeScrollTween = null;
    }
    state.jumpTargetP = null;
  }

  function cancelEntryGlide() {
    if (entryGlideTween) {
      entryGlideTween.kill();
      entryGlideTween = null;
    }
    if (entryRippleTimer) {
      clearTimeout(entryRippleTimer);
      entryRippleTimer = 0;
    }
  }

  let virtualSyncRaf = 0;
  function syncWindowScroll(y, guardMs = 360) {
    isVirtualScrollSync = true;
    lastSyncedScrollY = Math.round(y);
    virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + guardMs);
    window.scrollTo(0, y);
    if (virtualSyncRaf) cancelAnimationFrame(virtualSyncRaf);
    virtualSyncRaf = requestAnimationFrame(() => { virtualSyncRaf = 0; isVirtualScrollSync = false; });
  }

  function getTrackMaxScroll() {
    return Math.max(1, trackEl.offsetHeight - window.innerHeight);
  }

  let epilogue = null;

  let finger = null, frozen = false;
  function holding() {
    const phase = epilogue?.getState().holdPhase;
    return !!phase && phase !== 'idle';
  }
  function locked() {
    return state.inspecting || state.inEpilogue || state.portalZooming || state.interludeActive ||
      epilogue?.getState().modalOpen || holding() || document.body.classList.contains('lightbox-open');
  }
  function stopSummit() {
    finger = null;
    walk.reset(performance.now());
  }
  function syncTarget() {
    const y = Math.round(state.targetP * getTrackMaxScroll());
    if (Math.abs(window.scrollY - y) >= 1) syncWindowScroll(y, 120);
  }
  function tickSummit(dt) {
    if (state.inEpilogue || !state.entered) return false;
    if (snapshot && state.currentP < 0.80) snapshot = memory = null;
    if (state.currentP < 0.81 && state.targetP < VIEW) {
      frozen = false;
      return false;
    }
    if (activeScrollTween && !holding()) return false;
    if (activeScrollTween) cancelScrollTween();
    const paused = Boolean(locked() || document.hidden);
    if (paused !== frozen) {
      stopSummit();
      frozen = paused;
    }
    if (paused) {
      state.targetP = state.currentP;
      syncTarget();
      return true;
    }
    const goal = state.targetP;
    if (!walk.tick(dt)) return false;
    if (!snapshot && state.currentP > VIEW) {
      snapshot = readBehavior();
      memory = selectMemory(snapshot, state);
    }
    if (state.targetP !== goal) syncTarget();
    return true;
  }
  function finishInput(gallery) {
    if (gallery && epilogueSectionEl) {
      epilogueHandoffUntil = performance.now() + 750;
      scrollToEpilogue(false);
      return;
    }
    syncTarget();
    wakeAltRuler();
  }
  function keyStep(e) {
    if (locked()) return;
    cancelEntryGlide();
    cancelScrollTween();
    finishInput(walk.key(e.key.endsWith('Up') ? -1 : 1, e.key.startsWith('Page'), e.repeat));
  }
  document.addEventListener('visibilitychange', stopSummit);
  window.addEventListener('resize', () => {
    if (state.currentP >= VIEW && !state.inEpilogue && !activeScrollTween) {
      stopSummit();
      syncTarget();
    }
  });

  function syncEpilogueScrollState(force = false) {
    if (!state.entered || state.interludeActive || state.portalZooming || (isVirtualScrollSync && force !== true)) return;
    const maxS = getTrackMaxScroll();
    const sy = window.scrollY || window.pageYOffset || 0;
    const over = sy - maxS;
    // Catch native momentum before it can hide the stage or cancel a seal.
    if (!state.inEpilogue && sy > maxS * VIEW + 1) {
      if (Math.abs(sy - lastSyncedScrollY) < 1 && over <= 0) return;
      if (!activeScrollTween && state.currentP < VIEW && !locked()) state.targetP = VIEW;
      syncTarget();
      return;
    }
    if (over > 0) {
      if (!state.inEpilogue) wudangAudio.cancelPendingCues?.({ stopActiveVoices: true });
      epilogue?.ensureLoaded?.();
      const frac = THREE.MathUtils.clamp(over / Math.max(1, window.innerHeight * 0.64), 0, 1);
      state.inEpilogue = true;
      state.epiloguePaused = frac >= 0.94;
      document.body.classList.add('in-epilogue');
      if (epilogueSectionEl) epilogueSectionEl.inert = false;
      clear3DHoverChrome();
      state.bgVisible = false;
      stageEl.style.opacity = (1.0 - frac).toFixed(3);
      stageEl.style.pointerEvents = 'none';
      if (altRulerEl) altRulerEl.style.opacity = '0';
      if (stageCaption) stageCaption.style.opacity = '0';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '0';
      if (scrollCue) scrollCue.classList.remove('show');
      if (epilogue) epilogue.setSummitTriggerVisible(false);
      audioHooks.updateEpilogueAudio(frac);
    } else if (state.inEpilogue || state.epiloguePaused || stageEl.style.opacity !== '' || document.body.classList.contains('in-epilogue')) {
      const wasInEpilogue = state.inEpilogue;
      state.inEpilogue = false;
      state.epiloguePaused = false;
      if (wasInEpilogue && state.targetP > VIEW) {
        state.currentP = state.targetP = 0.972;
        state.jumpTargetP = 0.972;
        stopSummit();
        syncTarget();
      }
      audioHooks.updateEpilogueAudio(0);
      document.body.classList.remove('in-epilogue');
      syncLayerInert();
      stageEl.style.opacity = '';
      stageEl.style.pointerEvents = '';
      if (altRulerEl) altRulerEl.style.opacity = '';
      if (stageCaption) stageCaption.style.opacity = '';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '';
    }
  }

  window.addEventListener('scroll', syncEpilogueScrollState, { passive: true });

  ScrollTrigger.create({
    trigger: trackEl,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      const sy = window.scrollY || window.pageYOffset || 0;
      if (!state.entered || state.interludeActive || state.portalZooming || state.inspecting || isVirtualScrollSync || performance.now() < virtualSyncUntil) return;
      if (epilogue && epilogue.getState().modalOpen) return;
      if (document.body.classList.contains('lightbox-open')) return;
      if (Math.abs(sy - lastSyncedScrollY) <= 10) return;
      cancelEntryGlide();
      cancelScrollTween();
      if (Math.abs(self.progress - state.targetP) > 0.002) mirrorWater.ancientMirror?.markUserInteracted?.();
      if (holding()) { syncTarget(); return; }
      if (!state.inEpilogue && self.progress > VIEW && state.currentP >= VIEW) {
        syncTarget();
        return;
      }
      if (!state.inEpilogue) state.targetP = Math.min(VIEW, self.progress);
      wakeAltRuler();
      syncEpilogueScrollState();
    }
  });

  // Single-source-of-truth wheel & native-touch scroll engine
  window.addEventListener('wheel', (e) => {
    if (!state.entered || state.interludeActive || state.portalZooming) return;
    if (e.ctrlKey || document.body.classList.contains('lightbox-open')) return;
    if (holding() || performance.now() < epilogueHandoffUntil || performance.now() < inspectCloseGuardUntil) {
      e.preventDefault();
      return;
    }
    if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
    if (epilogue && epilogue.getState().modalOpen) return;
    const maxS = getTrackMaxScroll();
    const sy = window.scrollY || window.pageYOffset || 0;
    if (sy > maxS + 4) return;
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    if (state.inspecting) {
      const insRight = e.target && e.target.closest && e.target.closest('.inspect-right');
      if (insRight && insRight.scrollHeight > insRight.clientHeight + 2) return;
      e.preventDefault();
      if (performance.now() - state.wheelExitGuard > 450 && Math.abs(e.deltaY) > 12) {
        inspectCloseGuardUntil = performance.now() + 420;
        closeDrawer();
      }
      return;
    }
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 26;
    else if (e.deltaMode === 2) dy *= 240;
    e.preventDefault();
    finishInput(walk.wheel(dy, performance.now()));
  }, { passive: false });

  window.addEventListener('touchstart', (e) => {
    finger = null;
    if (!state.entered || locked()) return;
    mirrorWater.ancientMirror?.markUserInteracted?.();
    if (e.touches.length !== 1) return;
    if (e.target.closest?.('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox, #shichenHoldBtn')) return;
    cancelEntryGlide();
    cancelScrollTween();
    // Below the last ridge keep native scrolling, including its momentum.
    if (state.currentP >= 0.875 || state.targetP >= VIEW) {
      finger = { y: e.touches[0].clientY, fresh: true };
    }
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (!finger || locked() || e.touches.length !== 1 || !e.cancelable) return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    const dy = finger.y - y;
    if (Math.abs(dy) < (finger.fresh ? 5 : 1)) return;
    finger.y = y;
    const fresh = finger.fresh;
    finger.fresh = false;
    const d = dy / Math.max(1, window.innerHeight);
    const local = state.currentP >= VIEW && !(state.currentP === VIEW && d < 0);
    finishInput(walk.drive(d * (local ? 0.045 : 0.12), fresh));
  }, { passive: false });
  for (const event of ['touchend', 'touchcancel']) {
    window.addEventListener(event, () => { finger = null; }, { passive: true });
  }

  function restore3DFromEpilogue(p = 0.88) {
    stopSummit();
    if (!state.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    const clamped = THREE.MathUtils.clamp(p, 0, 1);
    state.inEpilogue = false;
    state.epiloguePaused = false;
    audioHooks.updateEpilogueAudio(0);
    document.body.classList.remove('in-epilogue');
    syncLayerInert();
    clear3DHoverChrome();
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
    const maxS = getTrackMaxScroll();
    syncWindowScroll(clamped * maxS, 420);
    state.targetP = clamped;
    state.currentP = clamped;
    state.prevP = clamped;
    state.atmoP = clamped;
    state.jumpTargetP = clamped;
    const s = sampleRoute(clamped);
    state.camCurPos.copy(s.pos);
    state.camCurLook.copy(s.look);
    camera.position.copy(state.camCurPos);
    camera.lookAt(state.camCurLook);
    camera.fov = computeSummitCameraFov(clamped, { aspect: camera.aspect, inspecting: false, sealChargeCur: 0, vel: 0, reducedMotion: prefersReduced });
    camera.updateProjectionMatrix();
    setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
    updateStageUI(clamped, s.alt);
    wakeAltRuler();
  }

  epilogue = initV7Epilogue({
    onReturnTo3D: () => restore3DFromEpilogue(0.88),
    onReturnToGate: () => restore3DFromEpilogue(0.0),
    onToggleAudio: () => audioHooks.toggleAudio(),
    onPlayBell: () => wudangAudio.playTempleBell({ gain: 0.54, rate: PENTATONIC_RATES.BELL_C3, pan: 0, duckDb: -3.0 }),
    onSealChargeChange: (u) => { state.sealCharge = u; },
    getBehaviorStats
  });

  function scrollToProgress(p, dur = 1.45) {
    stopSummit();
    if (!state.entered) enterExperience(false);
    cancelEntryGlide();
    cancelScrollTween();
    if (state.inEpilogue || state.epiloguePaused || (window.scrollY || 0) > getTrackMaxScroll() || document.body.classList.contains('in-epilogue')) {
      state.inEpilogue = false;
      state.epiloguePaused = false;
      document.body.classList.remove('in-epilogue');
      syncLayerInert();
      clear3DHoverChrome();
      stageEl.style.opacity = '';
      stageEl.style.pointerEvents = '';
      if (altRulerEl) altRulerEl.style.opacity = '';
      if (stageCaption) stageCaption.style.opacity = '';
      if (floatLabelsEl) floatLabelsEl.style.opacity = '';
      syncWindowScroll(THREE.MathUtils.clamp(p, 0, 1) * getTrackMaxScroll(), 260);
    }
    const clamped = THREE.MathUtils.clamp(p, 0, 1);
    const prevP = state.currentP;
    if (Math.abs(clamped - prevP) > 0.02) {
      state.jumpTargetP = clamped;
    }
    wakeAltRuler();
    if (prefersReduced) {
      state.targetP = clamped;
      state.currentP = clamped;
      state.prevP = clamped;
      state.atmoP = clamped;
      syncWindowScroll(clamped * getTrackMaxScroll(), 260);
      return;
    }
    virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + dur * 1000 + 280);
    const obj = { v: state.targetP };
    activeScrollTween = gsap.to(obj, {
      v: clamped,
      duration: dur,
      ease: 'power2.inOut',
      onUpdate: () => {
        state.targetP = obj.v;
        syncWindowScroll(state.targetP * getTrackMaxScroll(), 180);
      },
      onComplete: () => {
        activeScrollTween = null;
        state.targetP = clamped;
        syncWindowScroll(clamped * getTrackMaxScroll(), 240);
      }
    });
  }

  function syncLayerInert({ entered = state.entered, interludeActive = state.interludeActive, inEpilogue = state.inEpilogue } = {}) {
    if (heroVeilEl) heroVeilEl.inert = Boolean(entered || interludeActive);
    if (altRulerEl) altRulerEl.inert = Boolean(!entered || interludeActive || inEpilogue);
    if (epilogueSectionEl) epilogueSectionEl.inert = Boolean(!entered || interludeActive);
  }

  function reveal3DTerrace1({ glide = true, keepInterludeLayer = false } = {}) {
    if (state.revealed3DForRun) return;
    state.revealed3DForRun = true;
    cancelEntryGlide();
    cancelScrollTween();
    state.glPaused = Boolean(keepInterludeLayer);
    state.entered = true;
    document.body.classList.remove('locked');
    if (heroVeilEl) heroVeilEl.classList.add('entered');
    if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
    if (!keepInterludeLayer) {
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (gateLayer) { gateLayer.hidden = true; gateLayer.style.opacity = ''; }
    }

    const pStart = 0.0;
    syncWindowScroll(0, 260);
    ScrollTrigger.refresh();
    const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    const useGlide = glide && !prefersReduced;
    syncWindowScroll(pStart * maxScroll, 240);

    state.targetP = pStart;
    state.currentP = pStart;
    state.prevP = pStart;
    state.atmoP = pStart;

    const s0 = sampleRoute(pStart);
    state.camCurPos.copy(s0.pos);
    state.camCurLook.copy(s0.look);
    camera.position.copy(state.camCurPos);
    camera.lookAt(state.camCurLook);

    setActiveTerrace(1, camera.position.z);
    mirrorWater.ancientMirror?.onTerrace1Prepare?.();
    if (!mirrorWater.ancientMirror && !prefersReduced) {
      triggerRipple(mirrorTerrace1, 0.0, -3.5, 0.72, state.simTime);
    }
    updateStageUI(pStart, s0.alt);
    wakeAltRuler();
    renderOne3DFrame();
    syncLayerInert();

    if (useGlide && !keepInterludeLayer && !mirrorWater.ancientMirror) {
      entryRippleTimer = setTimeout(() => {
        entryRippleTimer = 0;
        if (!state.interludeActive && !state.glPaused) {
          triggerRipple(mirrorTerrace1, -0.35, -7.2, 0.54, state.simTime);
        }
      }, 680);
    }
  }

  function restoreProgressAfterReplay(p, { keepInterludeLayer = false } = {}) {
    if (state.revealed3DForRun) return;
    state.revealed3DForRun = true;
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    state.glPaused = Boolean(keepInterludeLayer);
    state.entered = true;
    document.body.classList.remove('locked');
    if (heroVeilEl) heroVeilEl.classList.add('entered');
    if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
    if (!keepInterludeLayer) {
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (gateLayer) { gateLayer.hidden = true; gateLayer.style.opacity = ''; }
    }

    ScrollTrigger.refresh();
    const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    const clamped = THREE.MathUtils.clamp(p, 0, SEAL);
    syncWindowScroll(clamped * maxScroll, 240);

    state.targetP = clamped;
    state.currentP = clamped;
    state.prevP = clamped;
    state.atmoP = clamped;
    const s0 = sampleRoute(clamped);
    state.camCurPos.copy(s0.pos);
    state.camCurLook.copy(s0.look);
    camera.position.copy(state.camCurPos);
    camera.lookAt(state.camCurLook);
    camera.fov = computeSummitCameraFov(clamped, { aspect: camera.aspect, inspecting: false, sealChargeCur: 0, vel: 0, reducedMotion: prefersReduced });
    camera.updateProjectionMatrix();
    setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
    updateStageUI(clamped, s0.alt);
    renderOne3DFrame();
    syncLayerInert();
  }

  function killPortalTween() {
    if (portalTween) {
      portalTween.kill();
      portalTween = null;
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    }
  }

  const interlude = createWudangInterlude({
    renderer,
    cinema3D,
    gateLayer,
    prefersReduced,
    onReveal3D: () => {
      killPortalTween();
      const keepInterludeLayer = Boolean(state.interludeActive);
      if (preReplayP !== null) {
        restoreProgressAfterReplay(preReplayP, { keepInterludeLayer });
      } else {
        reveal3DTerrace1({ glide: true, keepInterludeLayer });
      }
      if (state.preferredSound) {
        audioHooks.initAudio({ fadeSec: 1.6, playEntryBell: false });
      }
    },
    onComplete: () => {
      killPortalTween();
      state.interludeActive = false;
      state.portalZooming = false;
      state.glPaused = false;
      const wasReplay = preReplayP !== null;
      if (wasReplay) {
        restoreProgressAfterReplay(preReplayP, { keepInterludeLayer: false });
        preReplayP = null;
      } else {
        reveal3DTerrace1({ glide: false, keepInterludeLayer: false });
      }
      if (gateLayer) { gateLayer.hidden = true; gateLayer.style.opacity = ''; }
      document.body.classList.remove('interlude-active');
      syncLayerInert({ entered: true, interludeActive: false, inEpilogue: state.inEpilogue });
      document.getElementById('altRuler').classList.add('visible');
      document.getElementById('stageCaption').classList.add('visible');
      document.getElementById('scrollCue').classList.add('show');
      if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
      renderOne3DFrame();
      if (!wasReplay && !state.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
        mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
      }
      if (state.preferredSound && !wudangAudio.isSoundOn()) {
        audioHooks.initAudio({ fadeSec: 1.2, playEntryBell: false });
      } else if (!state.preferredSound) {
        state.audioOn = false;
        wudangAudio.setSoundEnabled(false, 0.30);
        audioHooks.syncAudioUI();
      }
    },
    onSoundChange: (on) => {
      state.preferredSound = !!on;
      state.audioOn = !!on;
      audioHooks.syncAudioUI();
    }
  });

  setPreloaderInterlude(interlude);
  setPass1Preloaded(true);
  interlude.preloadPass1();
  if (getAssetsReady()) {
    triggerSilentPreloadAndCompile();
  }

  function skipInterludeImmediate() {
    if (portalTween) {
      portalTween.kill();
      portalTween = null;
      state.portalZooming = false;
    }
    if (state.interludeActive) {
      interlude.skip();
    } else {
      reveal3DTerrace1({ glide: false, keepInterludeLayer: false });
      document.body.classList.remove('interlude-active');
      syncLayerInert({ entered: true, interludeActive: false, inEpilogue: state.inEpilogue });
      document.getElementById('altRuler').classList.add('visible');
      document.getElementById('stageCaption').classList.add('visible');
      document.getElementById('scrollCue').classList.add('show');
      if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
      if (!state.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
        mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
      }
    }
  }

  function scrollToEpilogue(instant = false) {
    stopSummit();
    if (state.portalZooming || state.interludeActive) {
      skipInterludeImmediate();
    }
    if (!state.entered) enterExperience(false, { silent: true });
    cancelEntryGlide();
    cancelScrollTween();
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    clear3DHoverChrome();
    if (gateLayer) { gateLayer.hidden = true; gateLayer.style.opacity = ''; }
    wudangAudio.cancelPendingCues?.({ stopActiveVoices: true });
    state.bgVisible = false;
    state.targetP = 1.0;
    state.currentP = 1.0;
    state.prevP = 1.0;
    state.atmoP = 1.0;
    state.jumpTargetP = 1.0;
    state.inEpilogue = true;
    document.body.classList.add('in-epilogue');
    syncLayerInert({ entered: true, interludeActive: false, inEpilogue: true });
    epilogue?.ensureLoaded?.();
    if (epilogue) epilogue.setSummitTriggerVisible(false);
    ScrollTrigger.refresh();
    const maxS = getTrackMaxScroll();
    const thresholdY = maxS + Math.max(48, Math.round(window.innerHeight * 0.14));
    if (epilogueSectionEl) {
      const destY = Math.max(epilogueSectionEl.offsetTop, thresholdY);
      if (instant || prefersReduced) {
        syncWindowScroll(destY, 320);
        syncEpilogueScrollState(true);
      } else {
        virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + 800);
        if ((window.scrollY || 0) < thresholdY) {
          syncWindowScroll(thresholdY, 750);
        }
        syncEpilogueScrollState(true);
        if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
          epilogue.scrollToEpilogue();
        } else {
          epilogueSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    } else if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
      epilogue.scrollToEpilogue();
    }
  }

  function startPortalToInterlude({ withSound = true } = {}) {
    if (state.interludeActive) return;
    killPortalTween();
    cancelEntryGlide();
    if (!getHeroReady()) completeHeroPreloader();
    closeDrawer();

    state.preferredSound = !!withSound;
    wudangAudio.unlockFromGesture();
    state.revealed3DForRun = false;
    state.portalZooming = false;
    state.portalProgress = 1.0;
    state.glPaused = true;
    state.interludeActive = true;
    if (heroVeilEl) heroVeilEl.classList.add('entered');
    if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    if (gatePeaks) gatePeaks.style.transform = '';
    document.body.classList.add('interlude-active');
    syncLayerInert({ entered: state.entered, interludeActive: true, inEpilogue: false });
    mirrorWater.ancientMirror?.onTerrace1Prepare?.();
    interlude.play({ withSound: state.preferredSound, replay: false });
  }

  function replayInterlude() {
    stopSummit();
    if (state.interludeActive || state.portalZooming) return;
    mirrorWater.ancientMirror?.cancelDemo?.(true);
    closeDrawer();
    preReplayP = state.entered ? THREE.MathUtils.clamp(state.currentP, 0, SEAL) : null;
    state.revealed3DForRun = false;
    state.interludeActive = true;
    state.glPaused = true;
    document.body.classList.add('interlude-active');
    syncLayerInert({ entered: state.entered, interludeActive: true, inEpilogue: false });
    interlude.play({ withSound: state.preferredSound, replay: true });
  }

  function enterExperience(autoGlide = true, { silent = false } = {}) {
    if (!getHeroReady()) completeHeroPreloader();
    killPortalTween();
    cancelEntryGlide();
    state.portalZooming = false;
    if (state.interludeActive) {
      interlude.skip();
      return;
    }
    if (state.entered) return;
    state.entered = true;
    state.glPaused = false;
    document.body.classList.remove('locked');
    document.body.classList.remove('interlude-active');
    if (heroVeilEl) heroVeilEl.classList.add('entered');
    if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    if (gateLayer) { gateLayer.hidden = true; gateLayer.style.opacity = ''; }
    syncLayerInert({ entered: true, interludeActive: false, inEpilogue: state.inEpilogue });
    document.getElementById('altRuler').classList.add('visible');
    document.getElementById('stageCaption').classList.add('visible');
    document.getElementById('scrollCue').classList.add('show');
    if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
    if (!silent && state.preferredSound) audioHooks.initAudio();
    syncWindowScroll(0, 260);
    ScrollTrigger.refresh();
    if (autoGlide) {
      scrollToProgress(0.0, 0.8);
    }
    if (!silent && !state.inEpilogue && getActiveTerraceIdx(camera.position.z) === 1) {
      mirrorWater.ancientMirror?.scheduleFirstEntryDemo?.();
    }
  }

  enterBtn.addEventListener('click', () => startPortalToInterlude({ withSound: true }));
  if (enterMutedBtn) {
    enterMutedBtn.addEventListener('click', () => startPortalToInterlude({ withSound: false }));
  }
  if (replayIntroBtn) {
    replayIntroBtn.addEventListener('click', () => replayInterlude());
  }

  document.querySelectorAll('.brand-mark').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.entered && !state.interludeActive && !state.inEpilogue) {
        mirrorWater.ancientMirror?.markUserInteracted?.();
      }
      if (state.interludeActive || state.portalZooming) return;
      if (state.inspecting) closeDrawer();
      if (state.inEpilogue) {
        restore3DFromEpilogue(0.0);
      } else if (state.entered) {
        scrollToProgress(0.0, 1.6);
      }
    });
  });

  const shichenEpilogueBtn = document.getElementById('shichenEpilogueBtn');
  if (shichenEpilogueBtn) {
    shichenEpilogueBtn.addEventListener('click', () => scrollToEpilogue(false));
  }

  document.querySelectorAll('.alt-stop[data-p]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mirrorWater.ancientMirror?.cancelDemo?.(true);
      if (state.inspecting) closeDrawer();
      const p = parseFloat(btn.dataset.p || '0');
      if (p >= 0.995 && epilogueSectionEl) {
        scrollToEpilogue(false);
      } else {
        scrollToProgress(p, 1.8);
      }
    });
  });

  return {
    epilogue,
    interlude,
    epilogueSectionEl,
    keyStep, tickSummit, stopSummit, holding,
    getMemory: () => memory,
    cancelEntryGlide,
    cancelScrollTween,
    syncWindowScroll,
    getTrackMaxScroll,
    syncEpilogueScrollState,
    scrollToProgress,
    scrollToEpilogue,
    restore3DFromEpilogue,
    reveal3DTerrace1,
    startPortalToInterlude,
    replayInterlude,
    enterExperience,
    getBehaviorStats
  };
}
