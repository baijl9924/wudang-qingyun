import type { AppRuntimeState } from './store';

export interface HeroCoverVideoController {
  start(): void;
  stop(): void;
}

/**
 * Manages the pre-entry `#heroBellVideo` ambient wind-bell background loop:
 * codec selection (Safari MP4 vs Chromium/Firefox WebM), visibility pause/resume,
 * and complete media buffer teardown as soon as the user enters or leaves Hero.
 */
export function createHeroCoverVideoController({
  videoEl,
  prefersReduced,
  runtime,
}: {
  readonly videoEl: HTMLVideoElement | null;
  readonly prefersReduced: boolean;
  readonly runtime: AppRuntimeState;
}): HeroCoverVideoController {
  let released = false;

  const onPlaying = (): void => {
    if (!released && videoEl) {
      videoEl.classList.add('is-playing');
    }
  };

  const onVisibilityChange = (): void => {
    if (!videoEl || released) return;
    if (document.hidden) {
      try {
        videoEl.pause();
      } catch {
        // Ignore pause errors in restricted environments.
      }
      return;
    }
    if (!runtime.entered && !runtime.interludeActive && !runtime.inEpilogue) {
      try {
        const res = videoEl.play();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      } catch {
        // Ignore autoplay restrictions; static poster stays visible.
      }
    }
  };

  function stop(): void {
    if (released) return;
    released = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (!videoEl) return;
    videoEl.removeEventListener('playing', onPlaying);
    videoEl.classList.remove('is-playing');
    try {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    } catch {
      // Ignore media release errors in headless environments.
    }
  }

  function start(): void {
    if (released || prefersReduced || !videoEl || typeof videoEl.play !== 'function') {
      return;
    }
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isAppleWebKit =
      /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android|Firefox/i.test(ua);
    const canMp4 =
      typeof videoEl.canPlayType === 'function' &&
      videoEl.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
    const canWebm =
      typeof videoEl.canPlayType === 'function' &&
      videoEl.canPlayType('video/webm; codecs="vp9"') !== '';
    const chosenSrc =
      isAppleWebKit && canMp4
        ? '/real_v7/prologue_mix/hero-bell-loop.mp4'
        : canWebm
          ? '/real_v7/prologue_mix/hero-bell-loop.webm'
          : '/real_v7/prologue_mix/hero-bell-loop.mp4';
    videoEl.muted = true;
    videoEl.loop = true;
    videoEl.playsInline = true;
    videoEl.preload = 'auto';
    videoEl.addEventListener('playing', onPlaying);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    videoEl.src = chosenSrc;
    try {
      const res = videoEl.play();
      if (res && typeof res.catch === 'function') {
        void res.catch(() => {});
      }
    } catch {
      // Static poster remains visible on restricted webviews.
    }
  }

  return { start, stop };
}
