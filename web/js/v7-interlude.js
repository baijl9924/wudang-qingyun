/**
 * WudangInterlude — 「一息入山」 Breathing-Plates WebGL2 Prologue Orchestrator
 * Shares the main Three.js WebGL2 renderer & single AudioContext across:
 *   - interlude-config.js : 24fps film marks, cut selection, lens crop & Xuanyue gate dolly pose
 *   - interlude-media.js  : Two-pass streaming plate store with portrait/landscape adaptation
 *   - film-stage.js       : Single-pass WebGL2 breathing print + live 3D framebuffer aperture crossing
 *   - interlude-audio.js  : Single-AudioContext prologue mix, foley cues & seamless Act 1 handoff
 *   - interlude-styles.js : Native accessible projectionist desk HUD, scrub/touch/keyboard controls
 */
import {
  MANIFEST_URL, DISSOLVE_START, MAX_POS, clamp01,
  motionQuery, cutAt, gatePose
} from './interlude/interlude-config.js?v=4';
import { createPlateStore } from './interlude/interlude-media.js?v=3';
import { createFilmStage } from './interlude/film-stage.js?v=4';
import { createInterludeAudio } from './interlude/interlude-audio.js?v=4';
import { createInterludeRootDOM, bindFullscreen } from './interlude/interlude-styles.js?v=7';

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
  let scrubPauseSec = 0;
  let crossingHoldSec = 0;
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

  function handleVisibilityChange() {
    lastTs = 0;
  }

  function attachWindowEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
  }

  function detachWindowEvents() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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

    // Restore main 3D DPR before revealing/handing off renderer to 3D loop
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
    scrubPauseSec = 0;
    pos = Math.max(DISSOLVE_START, pos);
    target = pos;

    ui?.crossing();
    stage?.homeDpr();

    if (!revealFired) {
      revealFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    // Snapshot the freshly rendered live 3D mirror-pool framebuffer into uWorld
    stage?.capture();
    // Reset frame timestamp after synchronous 3D warmup/capture so crossing starts smoothly at t=0
    lastTs = 0;
  }

  function renderAt(dt, frameDt = dt) {
    const edit = media.getEdit();
    if (!edit || !stage) return;
    const reduced = detectReducedMotion(prefersReduced);
    const aspect = typeof window !== 'undefined'
      ? window.innerWidth / Math.max(1, window.innerHeight)
      : 16 / 9;

    const cut = cutAt(edit, crossingStarted ? DISSOLVE_START : pos, (i) => Boolean(media.get(i)), reduced);
    if (cut.primary >= 0) currentShotIdx = cut.primary;

    const pose = gatePose(pos, aspect, crossingStarted ? crossingT : 0, reduced);
    stage.render(cut, pos, elapsed, dt, crossingStarted ? crossingT : 0, frameDt);

    if (!crossingStarted) {
      ui?.update(cut, pos, pose.arrive > 0.12, reduced);
    }
    audio.update(pos, !crossingStarted && scrubPauseSec > 0);
  }

  function tick(ts) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);

    if (typeof document !== 'undefined' && document.hidden) {
      lastTs = 0;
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
    if (!paused) elapsed += clockDt;

    if (!crossingStarted) {
      if (!paused) {
        if (scrubPauseSec > 0) {
          scrubPauseSec = Math.max(0, scrubPauseSec - clockDt);
        } else {
          const waitingForCrossingPlates = target >= DISSOLVE_START - 0.04
            && (!media.get(3) || !media.layer('gate'))
            && media.getState().loading > 0
            && crossingHoldSec < 5.0;
          if (waitingForCrossingPlates) {
            crossingHoldSec += clockDt;
          } else {
            const storySpeed = 3.0 / Math.max(6, edit.duration || 18);
            target = Math.min(DISSOLVE_START, target + storySpeed * clockDt);
          }
        }
        const damp = 1 - Math.exp(-5.4 * clockDt);
        pos += (target - pos) * damp;
        if (Math.abs(target - pos) < 0.0005) pos = target;

        if (pos >= DISSOLVE_START - 0.003) {
          beginCrossing();
        }
      }
    } else {
      const handoffDur = reduced ? 0.35 : Math.max(0.6, edit.handoffSeconds || 2.7);
      crossingElapsed += Math.min(0.5, rawDt);
      crossingT = clamp01(crossingElapsed / handoffDur);
      pos = DISSOLVE_START + crossingT * (MAX_POS - DISSOLVE_START);
      target = pos;
    }

    renderAt(simDt, rawDt);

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
    scrubPauseSec = 2.2;
    crossingHoldSec = 0;
    if (paused) {
      paused = false;
      ui?.showPause(false);
      audio.pause(false);
    }
    const targetShot = Math.min(3, Math.floor(Math.min(2.999, clamped)) + 1);
    media.stream(targetShot);
    if (active && !crossingStarted && clamped >= DISSOLVE_START) {
      beginCrossing();
    }
    if (active) {
      renderAt(0.016, 0.016);
    }
  }

  function togglePause() {
    if (!active || crossingStarted) return;
    paused = !paused;
    ui?.showPause(paused);
    audio.pause(paused);
  }

  function scrub(delta) {
    if (!active || crossingStarted) return;
    if (paused) {
      paused = false;
      ui?.showPause(false);
      audio.pause(false);
    }
    target = Math.max(0, Math.min(DISSOLVE_START + 0.02, target + delta));
    scrubPauseSec = 1.9;
    crossingHoldSec = 0;
    if (target >= DISSOLVE_START) {
      pos = DISSOLVE_START;
      beginCrossing();
    }
  }

  function setSound(on) {
    audio.setSound(Boolean(on));
    ui?.showSound(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}
  }

  function play({ withSound = true, replay = false } = {}) {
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
    scrubPauseSec = 0;
    crossingHoldSec = 0;
    revealFired = false;
    completeFired = false;
    currentShotIdx = 0;

    // Unlock & start unified AudioContext synchronously inside the entry click gesture
    audio.start(Boolean(withSound), Boolean(replay));
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}

    media.preload().then(() => {
      if (!active || gen !== playGen) return;
      const edit = media.getEdit();
      const layer = resolveGateLayer();
      if (!edit || !layer) {
        finish({ handoff: true, fadeSec: 0.35 });
        return;
      }

      media.stream(1);
      const glRenderer = hasUsableGL() ? renderer : null;
      const reduced = detectReducedMotion(prefersReduced);

      stage = createFilmStage({
        renderer: glRenderer,
        media,
        reduced,
        software: detectSoftwareGL(glRenderer),
        gateLayer: layer,
        onLoss: () => {}
      });

      ui = createInterludeRootDOM(edit, {
        onSeek: (p) => seek(p),
        onSound: () => setSound(!audio.isSoundOn()),
        onSkip: () => skip(),
        onPause: () => togglePause(),
        onPress: (nx, ny) => {
          stage?.pulse(nx, ny);
          audio.touch(nx, ny);
        },
        onMove: (nx, ny) => {
          stage?.pointer.set(nx * 2 - 1, ny * 2 - 1);
        },
        onScrub: (d) => scrub(d)
      });
      ui.showSound(audio.isSoundOn());

      attachWindowEvents();
      renderAt(0.016, 0.016);
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    });
  }

  function skip() {
    if (!active && completeFired) return;
    finish({ handoff: true, fadeSec: 0.32, emitComplete: true });
  }

  function stop(fadeSec = 0.35) {
    finish({ handoff: false, fadeSec, emitComplete: false });
  }

  function getState() {
    const storyPos = Math.max(0, Math.min(2.9999, pos));
    return {
      active,
      mode: 'breathing-plates',
      pos: Number(pos.toFixed(4)),
      target: Number(target.toFixed(4)),
      chapterIdx: Math.min(2, Math.floor(storyPos)),
      paused,
      crossing: crossingStarted,
      soundOn: audio.isSoundOn(),
      ...media.getState()
    };
  }

  function dispose() {
    clearCleanupTimer();
    stop(0);
    clearCleanupTimer();
    media.release();
  }

  return { preloadPass1, play, skip, stop, seek, setSound, getState, dispose };
}
