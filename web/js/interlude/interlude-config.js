/** Pure edit decisions. Times are 24 fps film marks, NOT a sequence of JPEGs.
 * Position 0..3 retains the public chapter/seek and audio contracts. */
export const MANIFEST_URL = '/real_v7/prologue_mix/manifest.json?v=10';
export const DISSOLVE_START = 3;
export const MAX_POS = 3.45;
export const HEAD_FRAMES = 48;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const mix = (a, b, x) => a + (b - a) * x;
export const ease = (t) => t * t * (3 - 2 * t);
export const ramp = (a, b, x) => ease(clamp01((x - a) / (b - a)));
export const tallScreen = () => window.innerWidth <= window.innerHeight;
export const motionQuery = '(prefers-reduced-motion: reduce)';

function localPicture(url) {
  return typeof url === 'string' && /^\/real_v7\/prologue_mix\/[a-z0-9-]+\.webp$/.test(url);
}

// A stale cached manifest must not quietly put a new caption on an old print.
export function readEdit(data) {
  const { fps, timelineFrames, chapters, shots, layers, handoffSeconds } = data || {};
  if (data?.mode !== 'breathing-plates' || !(fps > 0) || !Number.isInteger(timelineFrames) ||
      !(handoffSeconds > 0) || shots?.length !== 4 || chapters?.length !== 3 ||
      !localPicture(layers?.gate?.src) || !localPicture(layers?.breath?.src)) return null;
  for (const [i, ch] of chapters.entries()) {
    if (!ch.verse || !ch.title || ch.startFrame !== i * timelineFrames / 3) return null;
  }
  for (const [i, id] of ['tianzhu', 'scroll', 'zixiao', 'mirror'].entries()) {
    const s = shots[i];
    if (s.id !== id || !localPicture(s.src) || !s.credit || !s.byline ||
        !s.focus?.every(Number.isFinite) || !s.zoom?.every(Number.isFinite) ||
        s.startFrame < 0 || !(s.startFrame < s.endFrame) || s.endFrame >= timelineFrames) return null;
    if (i < 3 && (!localPicture(s.field) || !localPicture(s.portrait) || !localPicture(s.portraitField))) return null;
    if (i && (s.startFrame >= shots[i-1].endFrame || s.startFrame <= shots[i-1].startFrame)) return null;
  }
  if (shots[0].startFrame !== 0 || shots[3].endFrame !== timelineFrames - 1) return null;
  return { ...data, duration: timelineFrames / fps };
}

/** Hold the preceding print on a slow connection. No black holes and no
 * credit for a plate that hasn't made it to the screen. End frames inclusive. */
export function cutAt(edit, pos, hasPlate = () => true, reduced = false) {
  const frame = Math.min(edit.timelineFrames - 1, clamp01(pos / 3) * edit.timelineFrames);
  const chapter = Math.min(2, Math.floor(frame * 3 / edit.timelineFrames));
  let a = -1, b = -1, blend = 0;
  for (const [i, shot] of edit.shots.entries()) {
    if (frame < shot.startFrame || !hasPlate(i)) continue;
    if (a < 0 || edit.shots[a].endFrame < frame) {
      a = i;
      b = -1;
      blend = 0;
    } else {
      b = i;
      blend = clamp01((frame - shot.startFrame) / (edit.shots[a].endFrame + 1 - shot.startFrame));
      if (reduced) blend = +(blend >= .5);
    }
  }
  const primary = blend < .5 ? a : b;
  return { a, b, primary, blend, frame, chapter };
}

/** Top-left normalised UV crop with the same anchor as CSS object-position.
 * Factorised to avoid aspect errors at 21:9 and when a device rotates mid-shot. */
export function lens(shot, frame, aspect, plateAspect, vertical, reduced = false) {
  const t = clamp01((frame - shot.startFrame) / (shot.endFrame + 1 - shot.startFrame));
  const [fx, fy] = vertical && shot.tallFocus ? shot.tallFocus : shot.focus;
  const glide = mix(t, ease(t), .54);
  const zoom = reduced ? 1.03 : mix(shot.zoom[0], shot.zoom[1], glide);
  const w = Math.min(1, aspect / plateAspect) / zoom;
  const h = Math.min(1, plateAspect / aspect) / zoom;
  const shift = shot.id === 'tianzhu' ? .35 : shot.id === 'scroll' ? -.14 : .055;
  const anchor = reduced ? fx : clamp01(fx + shift * glide);
  return [(1-w) * anchor, (1-h) * fy, w, h];
}

// Actual cut-out: 1160 × 960, central bay x=.34..65, clear y=.58..99.
// Put the vanishing point (.5,.42) of the real hall INSIDE that bay before
// crossing. Use reciprocal distance for the final dolly, never linear scale.
export function gatePose(pos, aspect, exit, reduced = false) {
  const arrive = reduced ? 1 : ramp(2.015, 2.49, pos);
  const dolly = reduced ? .62 : ramp(2.12, 3.12, pos);
  const travel = reduced ? 0 : ease(clamp01(exit));
  const initialH = Math.min(.515, aspect * .68);
  const h = initialH * (1 + .45 * dolly) / (1 - .928 * travel);
  const w = h * (1160 / 960) / aspect;
  const footing = mix(.637 + .079 * dolly + (1-arrive)*.05, .435 + h * .77, travel);
  return { w, h, footing, arrive };
}
