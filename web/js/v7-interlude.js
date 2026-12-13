/**
 * WudangInterlude — 「破壁入真境」 12-Second Anime → Real Dimensional Tear Cinema MV Orchestrator
 * Shares the main Three.js WebGL2 renderer & single AudioContext across:
 *   - interlude-config.js : 24fps 10.5s 4-cut teaser timing, tear curves & 2.39:1 letterbox bars
 *   - interlude-media.js  : Two-pass streaming 1:1 paired (anime, 35mm real, field) plate store
 *   - film-stage.js       : Single-pass WebGL2 dimensional tear compositor + 2-frame B&W impact flash
 *   - interlude-audio.js  : 12s beat-synced cinema audio choreography (blade slash, whisk burst, bell)
 *   - interlude-styles.js : Centered 2.39:1 MV subtitles with tear-synced illumination & quiet chrome
 */
import {
  MANIFEST_URL, DISSOLVE_START, MAX_POS, clamp01,
  motionQuery, cutAt
} from './interlude/interlude-config.js?v=6';
import { createPlateStore } from './interlude/interlude-media.js?v=5';
import { createFilmStage } from './interlude/film-stage.js?v=6';
import { createInterludeAudio } from './interlude/interlude-audio.js?v=7';
import { createInterludeRootDOM, bindFullscreen } from './interlude/interlude-styles.js?v=9';

export { bindFullscreen };

function detectReducedMotion(fallback) {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia(motionQuery).matches;
  }
  return Boolean(fallback);
}

function detectSoftwareGL(renderer) {
  try {
    const gl = renderer?.getContext?.();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = String(
      (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '') ||
      gl.getParameter(gl.RENDERER) ||
      ''
    );
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(info);
  } catch {
    return false;
  }
}

export function createWudangInterlude({
  renderer = null,
  gateLayer = null,
  prefersReduced = false,
  manifestUrl = MANIFEST_URL,
  shots = null,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {}
} = {}) {
  const media = createPlateStore({ manifestUrl, shots });
  const audio = createInterludeAudio();

  let active = false;
  let paused = false;
  let crossingStarted = false;
  let crossingT = 0;
  let crossingElapsed = 0;
  let pos = 0;
  let target = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let scrubPauseUntil = 0;
  let revealFired = false;
  let completeFired = false;
  let playGen = 0;
  let cleanupTimer = 0;
  let currentShotIdx = 0;
  let stage = null;
  let ui = null;

  function resolveGateLayer() {
    if (gateLayer) return gateLayer;
    if (typeof document !== 'undefined') return document.getElementById('gateLayer');
    return null;
  }

  function hasUsableGL() {
    return Boolean(
      renderer &&
      typeof renderer.render === 'function' &&
      typeof renderer.getPixelRatio === 'function'
    );
  }

  function clearCleanupTimer() {
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = 0;
    }
  }

  function scheduleMediaRelease() {
    clearCleanupTimer();
    cleanupTimer = setTimeout(() => {
      cleanupTimer = 0;
      if (!active) media.release();
    }, 700);
  }

  function handleResize() {
    if (!active) return;
    media.resize(currentShotIdx);
    stage?.resize();
  }

  function attachWindowEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
  }

  function detachWindowEvents() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
  }

  function teardownStageAndUI() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    detachWindowEvents();
    stage?.dispose();
    stage = null;
    ui?.dispose();
    ui = null;
  }

  function finish({ handoff = true, fadeSec = 0.5, emitComplete = true } = {}) {
    if (completeFired && emitComplete) return;
    if (emitComplete) completeFired = true;
    playGen += 1;
    active = false;
    paused = false;
    crossingStarted = false;

    stage?.homeDpr();
    teardownStageAndUI();
    audio.stop(fadeSec, handoff);

    if (emitComplete && !revealFired) {
      revealFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    scheduleMediaRelease();

    if (emitComplete) {
      try { onComplete(); } catch (_) {}
    }
  }

  function beginCrossing() {
    if (crossingStarted || !active) return;
    crossingStarted = true;
    crossingT = 0;
    crossingElapsed = 0;
    paused = false;
    pos = Math.max(DISSOLVE_START, pos);
    target = pos;

    ui?.crossing();
    stage?.homeDpr();

    // Render one clean Act 0 (180M) 3D frame and copy it into uWorld so it blooms straight out of the misty archway!
    if (!revealFired) {
      revealFired = true;
      try { onReveal3D(); } catch (_) {}
    }
    stage?.capture();
    if (typeof performance !== 'undefined') lastTs = performance.now();
  }

  function renderAt(dt, nowTs) {
    const edit = media.getEdit();
    if (!edit || !stage) return;
    const reduced = detectReducedMotion(prefersReduced);
    const cut = cutAt(edit, crossingStarted ? DISSOLVE_START : pos, (i) => Boolean(media.get(i)), reduced);
    if (cut.primary >= 0) currentShotIdx = cut.primary;

    stage.render(cut, pos, elapsed, dt, crossingStarted ? crossingT : 0);

    if (!crossingStarted) {
      ui?.update(cut, pos, reduced);
    }
    audio.update(pos, !crossingStarted && nowTs < scrubPauseUntil);
  }

  function tick(ts) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);

    if (typeof document !== 'undefined' && document.hidden) {
      lastTs = ts;
      return;
    }
    const rawDt = lastTs ? Math.max(0.001, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const simDt = Math.min(0.05, rawDt);
    const clockDt = Math.min(0.25, rawDt);

    const edit = media.getEdit();
    if (!edit) {
      finish({ handoff: true, fadeSec: 0.35 });
      return;
    }

    const reduced = detectReducedMotion(prefersReduced);
    if (!paused) elapsed += simDt;

    if (!crossingStarted) {
      if (!paused && ts >= scrubPauseUntil) {
        const storySpeed = 3.0 / Math.max(4, edit.duration || 10.5);
        target = Math.min(DISSOLVE_START, target + storySpeed * clockDt);
      }
      const damp = 1 - Math.exp(-7.5 * clockDt);
      pos += (target - pos) * damp;
      if (Math.abs(target - pos) < 0.0005) pos = target;

      if (pos >= DISSOLVE_START - 0.003) {
        beginCrossing();
      }
    } else {
      const handoffDur = reduced ? 0.35 : Math.max(0.6, edit.handoffSeconds || 1.7);
      crossingElapsed += Math.min(0.5, rawDt);
      crossingT = clamp01(crossingElapsed / handoffDur);
      pos = DISSOLVE_START + crossingT * (MAX_POS - DISSOLVE_START);
      target = pos;
    }

    renderAt(simDt, ts);

    if (crossingStarted && crossingT >= 1) {
      finish({ handoff: true, fadeSec: 0.65 });
    }
  }

  function preloadPass1() {
    clearCleanupTimer();
    return media.preload();
  }

  function seek(nextPos) {
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    if (active && !crossingStarted && clamped >= DISSOLVE_START - 0.003) {
      beginCrossing();
    } else if (active && !crossingStarted) {
      const edit = media.getEdit();
      if (edit) {
        const cut = cutAt(edit, clamped, (i) => Boolean(media.get(i)), detectReducedMotion(prefersReduced));
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      }
    }
  }

  function scrubBy(delta) {
    if (!active || crossingStarted) return;
    target = Math.max(0, Math.min(DISSOLVE_START, target + delta));
    scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 1150;
    if (target >= DISSOLVE_START - 0.003) {
      beginCrossing();
    }
  }

  function togglePause() {
    if (!active || crossingStarted) return;
    paused = !paused;
    audio.pause(paused);
    ui?.showPause(paused);
  }

  function setSound(on) {
    const enabled = Boolean(on);
    audio.setSound(enabled);
    ui?.showSound(enabled);
    try { onSoundChange(enabled); } catch (_) {}
  }

  function skip() {
    if (!active) return;
    finish({ handoff: true, fadeSec: 0.45, emitComplete: true });
  }

  function stop() {
    if (!active) return;
    finish({ handoff: false, fadeSec: 0.25, emitComplete: false });
  }

  async function play({ withSound = true, replay = false } = {}) {
    clearCleanupTimer();
    if (active) teardownStageAndUI();

    const gen = ++playGen;
    active = true;
    paused = false;
    crossingStarted = false;
    crossingT = 0;
    crossingElapsed = 0;
    pos = 0;
    target = 0;
    elapsed = 0;
    lastTs = 0;
    scrubPauseUntil = 0;
    revealFired = false;
    completeFired = false;
    currentShotIdx = 0;

    audio.start(Boolean(withSound), Boolean(replay));

    await media.preload();
    if (!active || gen !== playGen) return;

    const edit = media.getEdit();
    const hostGateLayer = resolveGateLayer();
    if (!edit || !hostGateLayer) {
      finish({ handoff: true, fadeSec: 0.35, emitComplete: true });
      return;
    }

    media.stream(1);
    const reduced = detectReducedMotion(prefersReduced);
    const software = hasUsableGL() ? detectSoftwareGL(renderer) : false;

    stage = createFilmStage({
      renderer: hasUsableGL() ? renderer : null,
      media,
      reduced,
      software,
      gateLayer: hostGateLayer,
      onLoss: () => {}
    });

    ui = createInterludeRootDOM(edit, {
      onSeek: (chapterPosVal) => {
        if (crossingStarted) return;
        const clamped = Math.max(0, Math.min(DISSOLVE_START - 0.01, chapterPosVal));
        target = clamped;
        pos = clamped;
        scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 600;
        const cut = cutAt(edit, clamped, (i) => Boolean(media.get(i)), reduced);
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      },
      onSound: () => setSound(!audio.isSoundOn()),
      onSkip: skip,
      onPause: togglePause,
      onPress: (nx, ny) => {
        stage?.pulse(nx, ny);
        audio.touch(nx, ny);
      },
      onMove: (nx, ny) => {
        if (stage) stage.pointer.set((nx - 0.5) * 2, (ny - 0.5) * 2);
      },
      onScrub: scrubBy
    });

    ui.showSound(audio.isSoundOn());
    ui.showPause(false);
    attachWindowEvents();
    renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function getState() {
    const ms = media.getState();
    return {
      active,
      paused,
      crossing: crossingStarted,
      pos,
      target,
      currentShotIdx,
      soundOn: audio.isSoundOn(),
      ...ms
    };
  }

  function dispose() {
    clearCleanupTimer();
    playGen += 1;
    active = false;
    teardownStageAndUI();
    audio.stop(0.1, false);
    media.release();
  }

  return { preloadPass1, play, skip, stop, seek, setSound, getState, dispose };
}
