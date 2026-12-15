/**
 * Wudang Prologue Director — 「一叶入山 · 松间破晓 → 落回玄岳门」 Orchestrator.
 * Coordinates the active `rift-film-3d` `VideoFilmController`
 * (plus compatibility `ginkgo-cinema-3d` and `anime-cinema-3d` fallback plates),
 * single-pass WebGL2 compositor stage, live 3D Xuanyue 1:1 landing (`Cinema3DCutRenderer`),
 * theater HUD, and synchronized audio crossfade into Terrace 1.
 */

import * as THREE from 'three';
import {
  DISSOLVE_START,
  MANIFEST_URL,
  MAX_POS,
  MOTION_QUERY,
  clamp01,
  cutAt,
  ramp,
} from './edit-timeline';
import { createFilmStage, type FilmStage } from './film-stage';
import { createPlateStore } from './plate-store';
import { createInterludeAudio } from './prologue-audio';
import { createInterludeRootDOM, type InterludeHUD } from './theater-hud';
import type {
  PrologueDirector,
  PrologueDirectorOptions,
  PrologueDirectorState,
  PrologueEdit,
  ProloguePlayOptions,
} from './types';
import { createVideoFilmController, type VideoFilmController } from './video-film';

function createReducedMotionReader(fallback: boolean): () => boolean {
  const mql =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOTION_QUERY)
      : null;
  return () => (mql ? Boolean(mql.matches) : fallback);
}

function detectSoftwareGL(renderer: THREE.WebGLRenderer | null): boolean {
  if (!renderer || typeof renderer.getContext !== 'function') return false;
  try {
    const gl = renderer.getContext();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(String(info ?? ''));
  } catch {
    return false;
  }
}

export function createPrologueDirector({
  renderer = null,
  cinema3D = null,
  audioPort = null,
  gateLayer = null,
  prefersReduced = false,
  matchPostFx,
  manifestUrl = MANIFEST_URL,
  shots = null,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {},
}: PrologueDirectorOptions = {}): PrologueDirector {
  const media = createPlateStore({ manifestUrl, shots });
  const audio = createInterludeAudio(audioPort);
  const isReducedMotion = createReducedMotionReader(prefersReduced);

  let videoFilm: VideoFilmController | null = null;
  let videoSpecSrc = '';
  let stage: FilmStage | null = null;
  let ui: InterludeHUD | null = null;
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
  let playGen = 0;
  let scrubPauseUntil = 0;
  let revealFired = false;
  let completeFired = false;
  let currentShotIdx = 0;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;

  function resolveGateLayer(): HTMLElement | null {
    if (gateLayer) return gateLayer;
    if (typeof document === 'undefined') return null;
    return document.getElementById('gateLayer');
  }

  function hasUsableGL(): boolean {
    if (!renderer || typeof renderer.getContext !== 'function') return false;
    try {
      const gl = renderer.getContext();
      return Boolean(gl && !gl.isContextLost());
    } catch {
      return false;
    }
  }

  function ensureVideoFilm(edit: PrologueEdit | null): VideoFilmController | null {
    const spec = edit?.video;
    if (!spec) return null;
    if (videoFilm && videoSpecSrc === spec.src && !videoFilm.hasFailed()) {
      return videoFilm;
    }
    if (videoFilm && videoSpecSrc !== spec.src) {
      videoFilm.dispose();
      videoFilm = null;
    }
    if (!videoFilm) {
      videoFilm = createVideoFilmController(spec);
      videoSpecSrc = spec.src;
    }
    return videoFilm.hasFailed() ? null : videoFilm;
  }

  function clearCleanupTimer(): void {
    if (cleanupTimer !== null) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
  }

  function scheduleMediaRelease(): void {
    clearCleanupTimer();
    cleanupTimer = setTimeout(() => {
      cleanupTimer = null;
      if (!active) {
        videoFilm?.dispose();
        videoFilm = null;
        videoSpecSrc = '';
        media.release();
      }
    }, 1200);
  }

  function handleResize(): void {
    media.resize(Math.max(0, currentShotIdx));
    stage?.resize();
  }

  function attachWindowEvents(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
  }

  function detachWindowEvents(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
  }

  function syncVideoVolumeTail(curPos: number, edit: PrologueEdit): void {
    if (!videoFilm || videoFilm.hasFailed() || !edit.video) return;
    const vidDur = videoFilm.getDuration();
    const curSec = clamp01(curPos / DISSOLVE_START) * edit.duration;
    // Smooth 1.9s tail volume crossfade into Terrace 1 Act 1 stream & Daoist qing
    const fadeStart = Math.max(0, vidDur - 1.9);
    const tailScale = 1 - ramp(fadeStart, vidDur - 0.08, curSec);
    videoFilm.setVolumeScale(crossingStarted ? 0 : tailScale);
  }

  function syncVideoSeekToPos(nextPos: number, edit: PrologueEdit): void {
    if (!videoFilm || videoFilm.hasFailed() || !edit.video) return;
    const vidDur = videoFilm.getDuration();
    const sec = clamp01(nextPos / DISSOLVE_START) * edit.duration;
    if (sec >= vidDur - 0.06) {
      videoFilm.seekSeconds(Math.max(0, vidDur - 0.06));
      videoFilm.setPaused(true);
    } else {
      videoFilm.seekSeconds(sec);
      if (!paused) videoFilm.setPaused(false);
    }
    syncVideoVolumeTail(nextPos, edit);
  }

  function teardownStageAndUI(): void {
    if (rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = 0;
    detachWindowEvents();
    videoFilm?.setPaused(true);
    videoFilm?.setVolumeScale(0);
    stage?.dispose();
    stage = null;
    ui?.dispose();
    ui = null;
  }

  function finish({
    handoff = true,
    fadeSec = 0.5,
    emitComplete = true,
  }: {
    readonly handoff?: boolean;
    readonly fadeSec?: number;
    readonly emitComplete?: boolean;
  } = {}): void {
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
      try {
        onReveal3D();
      } catch {
        // Ignore host reveal errors during teardown handoff.
      }
    }

    scheduleMediaRelease();

    if (emitComplete) {
      try {
        onComplete();
      } catch {
        // Ignore host completion errors during teardown handoff.
      }
    }
  }

  function beginCrossing(): void {
    if (crossingStarted || !active) return;
    crossingStarted = true;
    crossingT = 0;
    crossingElapsed = 0;
    paused = false;
    pos = Math.max(DISSOLVE_START, pos);
    target = pos;

    videoFilm?.setVolumeScale(0);
    videoFilm?.setPaused(true);
    ui?.crossing();
    stage?.homeDpr();
    if (typeof performance !== 'undefined') lastTs = performance.now();
  }

  function renderAt(dt: number, nowTs: number): void {
    const edit = media.getEdit();
    if (!edit || !stage) return;
    const reduced = isReducedMotion();

    const cut = cutAt(
      edit,
      crossingStarted ? DISSOLVE_START : pos,
      (i) => Boolean(media.get(i)),
      reduced,
    );
    if (cut.primary >= 0) currentShotIdx = cut.primary;

    syncVideoVolumeTail(pos, edit);
    stage.render(cut, pos, elapsed, dt, crossingStarted ? crossingT : 0);

    if (!crossingStarted) {
      ui?.update(cut, pos, reduced);
    }
    audio.update(pos, !crossingStarted && nowTs < scrubPauseUntil);
  }

  function tick(ts: number): void {
    if (!active) return;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }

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

    const reduced = isReducedMotion();
    if (!paused) elapsed += simDt;

    if (!crossingStarted) {
      const vidTime =
        !reduced && videoFilm && !videoFilm.hasFailed() && videoFilm.isPlaying()
          ? videoFilm.getCurrentTime()
          : null;
      const vidEndPos =
        edit.video && edit.duration > 0
          ? (edit.video.duration / edit.duration) * DISSOLVE_START
          : 0;

      if (!paused && ts >= scrubPauseUntil) {
        if (vidTime !== null && pos < vidEndPos - 0.02) {
          // Lock prologue progress cleanly to the video decoder clock while the Rift film plays
          const vidPos = clamp01(vidTime / Math.max(1, edit.duration)) * DISSOLVE_START;
          target = Math.max(target, Math.min(DISSOLVE_START, vidPos));
          pos += (target - pos) * (1 - Math.exp(-12 * clockDt));
        } else {
          const storySpeed = 3.0 / Math.max(6, edit.duration || 16);
          target = Math.min(DISSOLVE_START, target + storySpeed * clockDt);
          const damp = 1 - Math.exp(-5.4 * clockDt);
          pos += (target - pos) * damp;
        }
      } else {
        const damp = 1 - Math.exp(-5.4 * clockDt);
        pos += (target - pos) * damp;
      }

      if (Math.abs(target - pos) < 0.0005) pos = target;

      if (pos >= DISSOLVE_START - 0.003) {
        beginCrossing();
      }
    } else {
      const handoffDur = reduced ? 0.35 : Math.max(0.6, edit.handoffSeconds || 2.0);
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

  async function preloadPass1(): Promise<void> {
    clearCleanupTimer();
    await media.preload();
    const edit = media.getEdit();
    if (edit?.video && !isReducedMotion()) {
      // Warm metadata/buffer asynchronously after hero preload without blocking #heroVeil.ready
      ensureVideoFilm(edit)?.warm();
    }
  }

  function warmVideo(): void {
    if (isReducedMotion()) return;
    const edit = media.getEdit();
    if (edit?.video) {
      ensureVideoFilm(edit)?.warmBuffer();
    }
  }

  function seek(nextPos: number): void {
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    if (active && !crossingStarted && clamped >= DISSOLVE_START - 0.003) {
      beginCrossing();
    } else if (active && !crossingStarted) {
      const edit = media.getEdit();
      if (edit) {
        syncVideoSeekToPos(clamped, edit);
        const cut = cutAt(edit, clamped, (i) => Boolean(media.get(i)), isReducedMotion());
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      }
    }
  }

  function scrubBy(delta: number): void {
    if (!active || crossingStarted) return;
    target = Math.max(0, Math.min(DISSOLVE_START, target + delta));
    scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 1150;
    const edit = media.getEdit();
    if (edit) syncVideoSeekToPos(target, edit);
    if (target >= DISSOLVE_START - 0.003) {
      beginCrossing();
    }
  }

  function togglePause(): void {
    if (!active || crossingStarted) return;
    paused = !paused;
    videoFilm?.setPaused(paused);
    audio.pause(paused);
    ui?.showPause(paused);
  }

  function setSound(on: boolean): void {
    const enabled = Boolean(on);
    videoFilm?.setSound(enabled);
    audio.setSound(enabled);
    try {
      onSoundChange(enabled);
    } catch {
      // Ignore host sound change errors.
    }
  }

  function skip(): void {
    if (!active) return;
    finish({ handoff: true, fadeSec: 0.45, emitComplete: true });
  }

  function stop(): void {
    if (!active) return;
    finish({ handoff: false, fadeSec: 0.25, emitComplete: false });
  }

  async function play({
    withSound = true,
    replay = false,
  }: ProloguePlayOptions = {}): Promise<void> {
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

    const reduced = isReducedMotion();
    const cachedEdit = media.getEdit();

    // When replaying from Epilogue or Acts 1-4, immediately clear the shared WebGL buffer
    // to nocturnal ink (#06111e) so the stale 3D scene never flashes while manifest/video warms.
    if (replay && !reduced && hasUsableGL() && renderer) {
      const prevColor = new THREE.Color();
      const hasClearColor = typeof renderer.getClearColor === 'function';
      if (hasClearColor) renderer.getClearColor(prevColor);
      const prevAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 1;
      try {
        renderer.setRenderTarget?.(null);
        renderer.setClearColor?.(0x06111e, 1);
        renderer.clear?.(true, true, false);
      } catch {
        // Ignore clear errors in minimal headless renderer mocks.
      } finally {
        if (hasClearColor) {
          renderer.setClearColor?.(prevColor, prevAlpha);
        }
      }
    }

    // Unlock Web Audio synchronously inside the user gesture callstack regardless of manifest cache state.
    if (withSound) {
      audioPort?.unlockFromGesture();
    }

    // Start video synchronously inside the user gesture callstack when manifest is already preloaded,
    // guaranteeing Safari/iOS/Chrome unmuted playback permission without ever double-starting prologue.mp3.
    let activeVideo = ensureVideoFilm(cachedEdit);
    let audioStarted = false;
    if (cachedEdit) {
      if (activeVideo) {
        activeVideo.start({ withSound: Boolean(withSound), reduced });
      }
      const useVideoAudio = Boolean(cachedEdit.video && activeVideo && !reduced);
      audio.start(Boolean(withSound), Boolean(replay), useVideoAudio, cachedEdit.mode);
      audioStarted = true;
    }
    cinema3D?.warm(cachedEdit?.mode === 'anime-cinema-3d' ? undefined : 'xuanyue');

    await media.preload();
    if (!active || gen !== playGen) return;

    const edit = media.getEdit();
    const hostGateLayer = resolveGateLayer();
    if (!edit || !hostGateLayer) {
      if (!audioStarted) {
        audio.start(
          Boolean(withSound),
          Boolean(replay),
          Boolean(edit?.video && !reduced),
          edit?.mode,
        );
      }
      finish({ handoff: true, fadeSec: 0.35, emitComplete: true });
      return;
    }

    if (!activeVideo && edit.video) {
      activeVideo = ensureVideoFilm(edit);
      if (activeVideo) {
        activeVideo.start({ withSound: Boolean(withSound), reduced });
      }
    }
    if (!audioStarted) {
      const useVideoAudio = Boolean(edit.video && activeVideo && !reduced);
      audio.start(Boolean(withSound), Boolean(replay), useVideoAudio, edit.mode);
    }

    media.stream(1);
    const glUsable = hasUsableGL();
    const software = glUsable ? detectSoftwareGL(renderer) : false;

    stage = createFilmStage({
      renderer: glUsable ? renderer : null,
      media,
      cinema3D,
      videoFilm: activeVideo,
      reduced,
      software,
      matchPostFx: matchPostFx ?? !software,
      isReplay: Boolean(replay),
      gateLayer: hostGateLayer,
      onLoss: () => {},
    });

    ui = createInterludeRootDOM(edit, {
      onSeek: (chapterPos: number) => {
        if (crossingStarted) return;
        const clamped = Math.max(0, Math.min(DISSOLVE_START - 0.01, chapterPos));
        target = clamped;
        pos = clamped;
        scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 600;
        syncVideoSeekToPos(clamped, edit);
        const cut = cutAt(edit, clamped, (i) => Boolean(media.get(i)), reduced);
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      },
      onSkip: skip,
      onPause: togglePause,
      onPress: (nx: number, ny: number) => {
        stage?.pulse(nx, ny);
        audio.touch(nx, ny);
      },
      onMove: (nx: number, ny: number) => {
        if (stage) stage.pointer.set((nx - 0.5) * 2, (ny - 0.5) * 2);
      },
      onScrub: scrubBy,
    });

    ui.showPause(false);
    attachWindowEvents();
    renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function getState(): PrologueDirectorState {
    const ms = media.getState();
    return {
      active,
      paused,
      crossing: crossingStarted,
      pos,
      target,
      currentShotIdx,
      soundOn: audio.isSoundOn(),
      ...ms,
    };
  }

  function dispose(): void {
    clearCleanupTimer();
    playGen += 1;
    active = false;
    teardownStageAndUI();
    videoFilm?.dispose();
    videoFilm = null;
    videoSpecSrc = '';
    audio.stop(0.1, false);
    media.release();
  }

  return {
    preloadPass1,
    warmVideo,
    play,
    skip,
    stop,
    seek,
    setSound,
    getState,
    dispose,
  };
}
