/**
 * WudangInterlude — Real-Time 3D Aerial One-Take Prologue Director (穿云入山)
 *
 * Drives the main Three.js WebGL2 camera seamlessly across:
 *   1. Pre-entry Live 3D Hero: hovering live above the 1,612m Tianzhu Golden Summit
 *   2. 12.8s One-Take 3D Aerial Flythrough: Golden Summit -> Three Heaven Gates ->
 *      Nanyan Cliff -> through Zixiao Sanctuary Hall -> Zixiao Royal Courtyard ->
 *      through Zixiao Archway -> Nine-Bend Red Wall -> exact 180m Xuanyue touchdown
 *   3. Zero-cut handoff to user scroll with unified AudioContext & minimalist cinema HUD
 */
import * as THREE from 'three';
import {
  AERIAL_DURATION_SEC,
  AERIAL_CHAPTERS,
  sampleHeroIdlePose,
  sampleAerialFlythrough
} from './interlude/aerial-route.js?v=2';
import { createInterludeAudio } from './interlude/interlude-audio.js?v=5';
import { createInterludeRootDOM, bindFullscreen } from './interlude/interlude-styles.js?v=8';

export { bindFullscreen };

const MAX_POS = 3.0;

function detectReducedMotion(fallback) {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return Boolean(fallback);
}

export function createWudangInterlude({
  prefersReduced = false,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {}
} = {}) {
  const audio = createInterludeAudio();

  let active = false;
  let paused = false;
  let finishing = false;
  let pos = 0;
  let target = 0;
  let scrubPauseUntil = 0;
  let revealFired = false;
  let completeFired = false;
  let landingRippleFired = false;
  let ui = null;

  const heroStartPos = new THREE.Vector3();
  const heroStartLook = new THREE.Vector3();
  const lastHeroPos = new THREE.Vector3(-7.8, 21.4, -205.0);
  const lastHeroLook = new THREE.Vector3(-4.6, 20.5, -232.8);

  function teardownUI() {
    ui?.dispose();
    ui = null;
  }

  function finish({ handoff = true, fadeSec = 0.55, emitComplete = true } = {}) {
    if (completeFired && emitComplete) return;
    if (emitComplete) completeFired = true;
    active = false;
    paused = false;
    finishing = false;
    teardownUI();
    audio.stop(fadeSec, handoff);
    if (emitComplete && !revealFired) {
      revealFired = true;
      try { onReveal3D(); } catch (_) {}
    }
    if (emitComplete) {
      try { onComplete(); } catch (_) {}
    }
  }

  function preloadPass1() {
    return Promise.resolve();
  }

  function seek(nextPos) {
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1800;
    if (paused) {
      paused = false;
      ui?.showPause(false);
      audio.pause(false);
    }
    if (active && clamped >= MAX_POS - 0.004) {
      finish({ handoff: true, fadeSec: 0.45, emitComplete: true });
    }
  }

  function togglePause() {
    if (!active || finishing) return;
    paused = !paused;
    ui?.showPause(paused);
    audio.pause(paused);
  }

  function scrub(delta) {
    if (!active || finishing) return;
    if (paused) {
      paused = false;
      ui?.showPause(false);
      audio.pause(false);
    }
    target = Math.max(0, Math.min(MAX_POS, target + delta));
    scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1600;
    if (target >= MAX_POS - 0.004) {
      pos = MAX_POS;
      finish({ handoff: true, fadeSec: 0.45, emitComplete: true });
    }
  }

  function setSound(on) {
    audio.setSound(Boolean(on));
    ui?.showSound(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}
  }

  function play({ withSound = true, replay = false } = {}) {
    if (active) teardownUI();
    active = true;
    paused = false;
    finishing = false;
    pos = 0;
    target = 0;
    scrubPauseUntil = 0;
    revealFired = false;
    completeFired = false;
    landingRippleFired = false;

    heroStartPos.copy(lastHeroPos);
    heroStartLook.copy(lastHeroLook);

    audio.start(Boolean(withSound), Boolean(replay));
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}

    const reduced = detectReducedMotion(prefersReduced);
    if (reduced) {
      finish({ handoff: true, fadeSec: 0.35, emitComplete: true });
      return;
    }

    ui = createInterludeRootDOM(AERIAL_CHAPTERS, {
      onSeek: (p) => seek(p),
      onSound: () => setSound(!audio.isSoundOn()),
      onSkip: () => skip(),
      onPause: () => togglePause(),
      onScrub: (d) => scrub(d)
    });
    ui.showSound(audio.isSoundOn());
    ui.update(0, 1612, false);
  }

  /**
   * Called every 3D animation frame by v7-opening.js during both pre-entry Live 3D Hero
   * and the active 12.8s real-time 3D aerial one-take flythrough.
   */
  function sample3D({ t = 0, dt = 0.016, active: isPlaying = false, preEntry = false, aspect = 1.6, mouse = null, prefersReduced: red = false } = {}) {
    const reduced = detectReducedMotion(red || prefersReduced);

    if (preEntry && !active) {
      const hero = sampleHeroIdlePose({ t, aspect, mouse, prefersReduced: reduced });
      lastHeroPos.copy(hero.pos);
      lastHeroLook.copy(hero.look);
      return { ...hero, landingRipple: false };
    }

    if (!active && !isPlaying) return null;

    const nowTs = typeof performance !== 'undefined' ? performance.now() : 0;
    const stepDt = Math.min(0.05, Math.max(0.001, dt));

    if (!paused && nowTs >= scrubPauseUntil) {
      const speed = MAX_POS / AERIAL_DURATION_SEC;
      target = Math.min(MAX_POS, target + speed * stepDt);
    }
    const damp = 1 - Math.exp(-5.8 * stepDt);
    pos += (target - pos) * damp;
    if (Math.abs(target - pos) < 0.0004) pos = target;

    const u = Math.max(0, Math.min(1, pos / MAX_POS));
    const pose = sampleAerialFlythrough(u, { aspect, heroStartPos, heroStartLook });

    let landingRipple = false;
    if (u >= 0.96 && !landingRippleFired) {
      landingRippleFired = true;
      landingRipple = true;
      if (!revealFired) {
        revealFired = true;
        try { onReveal3D(); } catch (_) {}
      }
      ui?.crossing();
    }

    ui?.update(pos, pose.alt, reduced);
    audio.update(pos, nowTs < scrubPauseUntil);

    if (pos >= MAX_POS - 0.002 && !finishing) {
      finishing = true;
      finish({ handoff: true, fadeSec: 0.60, emitComplete: true });
    }

    return { ...pose, landingRipple };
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
      mode: '3d-aerial-one-take',
      pos: Number(pos.toFixed(4)),
      target: Number(target.toFixed(4)),
      chapterIdx: Math.min(2, Math.floor(storyPos)),
      paused,
      crossing: finishing,
      soundOn: audio.isSoundOn(),
      headReady: true,
      loadedFrames: 48
    };
  }

  function dispose() {
    stop(0.05);
  }

  return { preloadPass1, play, sample3D, skip, stop, seek, setSound, getState, dispose };
}
