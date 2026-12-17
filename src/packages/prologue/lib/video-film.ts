/**
 * Managed HTMLVideoElement controller for the 「破卷入山」 prologue film (`rift-film-3d`).
 *
 * - Picks the optimal local codec (`MP4 H.264/AAC` on Apple WebKit, `WebM VP9/Opus` on Chromium/Firefox
 *   when natively supported, with automatic MP4 fallback) using `canPlayType()` so zero wasted or failing
 *   network requests ever fire under strict CSP (`media-src 'self'`).
 * - Starts synchronously inside the user's entry click handler to satisfy Safari/iOS unmuted autoplay rules,
 *   automatically falling back to muted playback if autoplay policy rejects audio.
 * - Exposes smooth `setVolumeScale(0..1)` for the 1.5s dawn-mist audio crossfade into Act 1 Terrace 1.
 * - Degrades cleanly in headless Node/JSDOM or decode-error environments with zero unhandled rejections.
 */

import { clamp01 } from './edit-timeline';
import type { PrologueVideoSpec } from './types';

/**
 * Nominal playback gain calibrated to Act 1 Web Audio loudness
 * (`MASTER_NOMINAL_GAIN 0.78 * MUSIC_LEVEL 0.62 ~= 0.484` on `-15.6 LUFS` music + stream ambience),
 * eliminating the jarring ~10 dB volume drop when transitioning from the prologue film into Terrace 1.
 */
export const PROLOGUE_VIDEO_BASE_VOLUME = 0.58;

export interface VideoFilmStartOptions {
  readonly withSound: boolean;
  readonly reduced: boolean;
}

export interface VideoFilmController {
  warm(): void;
  warmBuffer(): void;
  start(opts: VideoFilmStartOptions): void;
  setSound(on: boolean): void;
  setVolumeScale(scale: number): void;
  setPaused(paused: boolean): void;
  seekSeconds(sec: number): void;
  getCurrentTime(): number | null;
  isPlaying(): boolean;
  isReady(): boolean;
  getVideoElement(): HTMLVideoElement | null;
  getAspect(): number;
  getDuration(): number;
  hasFailed(): boolean;
  dispose(): void;
}

function pickOptimalSource(video: HTMLVideoElement, spec: PrologueVideoSpec): string {
  if (typeof video.canPlayType !== 'function') return spec.src;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAppleWebKit = /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android|Firefox/i.test(ua);
  const canMp4 = video.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') !== '';
  const canWebm = Boolean(spec.webm) && video.canPlayType('video/webm; codecs="vp9, opus"') !== '';

  if (isAppleWebKit && canMp4) return spec.src;
  if (canWebm && spec.webm) return spec.webm;
  if (canMp4) return spec.src;
  return spec.webm ?? spec.src;
}

export function createVideoFilmController(spec: PrologueVideoSpec): VideoFilmController {
  let video: HTMLVideoElement | null = null;
  let sourceAttached = false;
  let ready = false;
  let failed = false;
  let playing = false;
  let paused = false;
  let reducedMotion = false;
  let soundOn = false;
  let volumeScale = 1.0;
  let disposed = false;
  let pendingSeekSec: number | null = null;

  const onCanPlay = (): void => {
    if (disposed || !video) return;
    if (video.readyState >= 2) ready = true;
  };

  const onLoadedData = (): void => {
    if (disposed || !video) return;
    if (video.readyState >= 2) ready = true;
  };

  const onError = (): void => {
    if (disposed) return;
    failed = true;
    ready = false;
    playing = false;
    pendingSeekSec = null;
  };

  const onEnded = (): void => {
    playing = false;
  };

  const onSeeked = (): void => {
    if (disposed || failed || !video) return;
    if (video.readyState >= 2) ready = true;
    if (pendingSeekSec !== null) {
      const next = pendingSeekSec;
      pendingSeekSec = null;
      if (Math.abs((video.currentTime || 0) - next) > 0.04) {
        try {
          video.currentTime = next;
        } catch {
          // Ignore seek errors on restricted media engines.
        }
      }
    }
  };

  function ensureElement(): HTMLVideoElement | null {
    if (disposed || failed) return null;
    if (video) return video;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    const el = document.createElement('video');
    if (typeof el.play !== 'function' || typeof el.pause !== 'function') {
      failed = true;
      return null;
    }
    el.playsInline = true;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.loop = false;
    el.muted = true;
    el.preload = 'metadata';
    if ('disablePictureInPicture' in el) {
      el.disablePictureInPicture = true;
    }
    if (spec.poster) {
      el.poster = spec.poster;
    }
    el.addEventListener('loadeddata', onLoadedData);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('error', onError);
    el.addEventListener('ended', onEnded);
    el.addEventListener('seeked', onSeeked);
    video = el;
    return el;
  }

  function attachSource(el: HTMLVideoElement, preloadMode: 'metadata' | 'auto'): void {
    el.preload = preloadMode;
    if (sourceAttached) return;
    sourceAttached = true;
    el.src = pickOptimalSource(el, spec);
  }

  function applyAudioState(): void {
    if (!video) return;
    // Reduced motion never shows the film (film-stage prints still plates), so its
    // soundtrack must stay silent: Web Audio carries the score instead.
    const effective =
      soundOn && !reducedMotion ? clamp01(volumeScale) * PROLOGUE_VIDEO_BASE_VOLUME : 0;
    video.muted = !soundOn || reducedMotion || effective <= 0.001;
    try {
      video.volume = effective;
    } catch {
      // Ignore readonly volume properties on restricted mobile webviews (iOS uses muted state).
    }
  }

  function safePlay(el: HTMLVideoElement): void {
    if (reducedMotion) return;
    try {
      const result = el.play();
      if (result && typeof result.then === 'function') {
        void result
          .then(() => {
            if (!disposed && !paused) playing = true;
          })
          .catch((err: unknown) => {
            if (disposed) return;
            const name = err instanceof Error ? err.name : '';
            // Autoplay blocked unmuted playback: retry muted so visuals never freeze.
            if (name === 'NotAllowedError' && !el.muted) {
              el.muted = true;
              try {
                const retry = el.play();
                if (retry && typeof retry.then === 'function') {
                  void retry
                    .then(() => {
                      if (!disposed && !paused) playing = true;
                    })
                    .catch(() => {
                      failed = true;
                      playing = false;
                    });
                }
              } catch {
                failed = true;
                playing = false;
              }
              return;
            }
            // Headless JSDOM throws NotImplementedError on HTMLMediaElement.prototype.play
            if (name === 'NotSupportedError' || /not implemented/i.test(String(err))) {
              failed = true;
              playing = false;
            }
          });
      }
    } catch {
      failed = true;
      playing = false;
    }
  }

  function warm(): void {
    const el = ensureElement();
    if (!el) return;
    // Fetch only moov metadata during idle warm-up so streaming bytes never compete with hero/3D first paint.
    attachSource(el, 'metadata');
  }

  function warmBuffer(): void {
    const el = ensureElement();
    if (!el) return;
    // Once Hero entry unlocks, let the browser decode frame 0 ahead of user click so prologue opens without a poster snap.
    attachSource(el, 'auto');
  }

  function start({ withSound, reduced }: VideoFilmStartOptions): void {
    const el = ensureElement();
    if (!el) return;
    attachSource(el, 'auto');
    soundOn = Boolean(withSound);
    reducedMotion = Boolean(reduced);
    volumeScale = 1.0;
    paused = reducedMotion;
    pendingSeekSec = null;
    applyAudioState();

    try {
      if ((el.currentTime || 0) > 0.02) {
        el.currentTime = 0;
      }
    } catch {
      // Initial seek before metadata ready is safe to skip; playback starts at 0.
    }

    if (reduced) {
      // Reduced motion: decode still poster frame without continuous video playback
      playing = false;
      try {
        el.pause();
      } catch {
        // Ignore pause error in headless stubs.
      }
      return;
    }

    safePlay(el);
  }

  function setSound(on: boolean): void {
    soundOn = Boolean(on);
    applyAudioState();
  }

  function setVolumeScale(scale: number): void {
    volumeScale = clamp01(scale);
    applyAudioState();
  }

  function setPaused(nextPaused: boolean): void {
    if (reducedMotion) {
      // A reduced-motion start stays paused for the whole run: chapter seeks and
      // pause-resume update the still frame only, never revive hidden playback.
      // Keep any coalesced pending seek so rapid chapter clicks still land.
      paused = true;
      playing = false;
      applyAudioState();
      try {
        video?.pause();
      } catch {
        // Ignore pause errors in headless environments.
      }
      return;
    }
    paused = Boolean(nextPaused);
    if (!video || failed) return;
    if (paused) {
      playing = false;
      // Keep any coalesced pending seek: pausing (end-of-film hold, chapter
      // click + space, crossing) must still land on the requested frame when
      // the in-flight seek completes, not freeze on the previous target.
      try {
        video.pause();
      } catch {
        // Ignore pause errors in headless environments.
      }
    } else if (!video.ended && video.currentTime < spec.duration - 0.05) {
      applyAudioState();
      safePlay(video);
    }
  }

  function seekSeconds(sec: number): void {
    if (!video || failed) return;
    const clamped = Math.max(0, Math.min(Math.max(0, spec.duration - 0.04), sec));
    if (video.seeking) {
      // Coalesce rapid chapter clicks / wheel scrubs while a decode seek is in flight
      // instead of aborting the decoder mid-frame.
      pendingSeekSec = clamped;
    } else {
      pendingSeekSec = null;
      try {
        if (Math.abs((video.currentTime || 0) - clamped) > 0.04) {
          video.currentTime = clamped;
        }
      } catch {
        // Ignore seek before HAVE_METADATA.
      }
    }
    if (!reducedMotion && !paused && clamped < spec.duration - 0.08 && video.paused && ready) {
      applyAudioState();
      safePlay(video);
    }
  }

  function getCurrentTime(): number | null {
    if (!video || failed) return null;
    if (video.readyState < 2 || video.seeking) return null;
    const t = video.currentTime;
    return Number.isFinite(t) ? t : null;
  }

  function isReady(): boolean {
    if (failed || !video) return false;
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      ready = true;
    }
    return ready && video.videoWidth > 0;
  }

  function isPlaying(): boolean {
    return Boolean(
      !failed &&
      video &&
      isReady() &&
      !video.paused &&
      !video.ended &&
      (playing || video.currentTime > 0),
    );
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    playing = false;
    ready = false;
    pendingSeekSec = null;
    if (video) {
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('seeked', onSeeked);
      try {
        video.pause();
        video.muted = true;
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore media release errors in headless environments.
      }
      video.remove();
      video = null;
    }
  }

  return {
    warm,
    warmBuffer,
    start,
    setSound,
    setVolumeScale,
    setPaused,
    seekSeconds,
    getCurrentTime,
    isPlaying,
    isReady,
    getVideoElement: () => (failed ? null : video),
    getAspect: () => {
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        return video.videoWidth / video.videoHeight;
      }
      return spec.aspect;
    },
    getDuration: () => spec.duration,
    hasFailed: () => failed,
    dispose,
  };
}
