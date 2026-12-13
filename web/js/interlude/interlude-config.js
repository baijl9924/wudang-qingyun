/** Pure edit decisions for 「国风破云 × 实时 3D 飞掠五境 → 落回玄岳门」.
 * Times are 24 fps film marks; pos 0..3 retains public chapter/seek & audio contracts. */
export const MANIFEST_URL = '/real_v7/prologue_mix/manifest.json?v=12';
export const DISSOLVE_START = 3;
export const MAX_POS = 3.45;
export const HEAD_FRAMES = 48;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const mix = (a, b, x) => a + (b - a) * x;
export const ease = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const ramp = (a, b, x) => ease(clamp01((x - a) / (b - a)));
export const tallScreen = () => window.innerWidth <= window.innerHeight;
export const motionQuery = '(prefers-reduced-motion: reduce)';

function localPicture(url) {
  return typeof url === 'string' && /^\/real_v7\/prologue_mix\/[a-z0-9-]+\.webp$/.test(url);
}

const EXPECTED_IDS = ['anime_peaks', 'anime_master', 'live_zixiao_3d', 'live_summit_3d', 'live_xuanyue_3d'];

export function readEdit(data) {
  const { fps, timelineFrames, chapters, shots, layers, handoffSeconds } = data || {};
  if (data?.mode !== 'anime-cinema-3d' || !(fps > 0) || !Number.isInteger(timelineFrames) ||
      !(handoffSeconds > 0) || shots?.length !== 5 || chapters?.length !== 4 ||
      !localPicture(layers?.breath?.src) ||
      !localPicture(layers?.fgPine?.src) || !localPicture(layers?.fgPetals?.src)) return null;
  for (const [i, ch] of chapters.entries()) {
    if (!ch.verse || !ch.title || ch.startFrame !== i * timelineFrames / 4) return null;
  }
  for (const [i, id] of EXPECTED_IDS.entries()) {
    const s = shots[i];
    if (!s || s.id !== id || !localPicture(s.src) || !s.credit || !s.byline ||
        !s.focus?.every(Number.isFinite) || !s.zoom?.every(Number.isFinite) ||
        s.startFrame < 0 || !(s.startFrame < s.endFrame) || s.endFrame >= timelineFrames) return null;
    if (i < 4 && (!localPicture(s.field) || !localPicture(s.portrait) || !localPicture(s.portraitField))) return null;
    if (i && (s.startFrame >= shots[i - 1].endFrame || s.startFrame <= shots[i - 1].startFrame)) return null;
  }
  if (shots[0].startFrame !== 0 || shots[4].endFrame !== timelineFrames - 1) return null;
  return { ...data, duration: timelineFrames / fps };
}

/** Resolve active outgoing/incoming shot indices, ink-wipe progress, and normalized shot u. */
export function cutAt(edit, pos, hasPlate = () => true, reduced = false) {
  const frame = Math.min(edit.timelineFrames - 1, clamp01(pos / 3) * edit.timelineFrames);
  const chapter = Math.min(edit.chapters.length - 1, Math.floor(frame * edit.chapters.length / edit.timelineFrames));
  let a = -1, b = -1, blend = 0;
  for (const [i, shot] of edit.shots.entries()) {
    if (frame < shot.startFrame) continue;
    if (!shot.live3d && !hasPlate(i)) continue;
    if (a < 0 || edit.shots[a].endFrame < frame) {
      a = i;
      b = -1;
      blend = 0;
    } else {
      b = i;
      blend = clamp01((frame - shot.startFrame) / (edit.shots[a].endFrame + 1 - shot.startFrame));
      if (reduced) blend = +(blend >= 0.5);
    }
  }
  const primary = blend < 0.5 ? a : b;
  const shotU = (idx) => {
    if (idx < 0) return 0;
    const s = edit.shots[idx];
    return clamp01((frame - s.startFrame) / Math.max(1, s.endFrame + 1 - s.startFrame));
  };
  return { a, b, primary, blend, frame, chapter, uA: shotU(a), uB: shotU(b) };
}

/** Cinematic non-linear speed-ramped lens crop for anime key-art plates & fallback stills. */
export function lens(shot, frame, aspect, plateAspect, vertical, reduced = false) {
  if (shot.live3d) return [0, 0, 1, 1];
  const t = clamp01((frame - shot.startFrame) / (shot.endFrame + 1 - shot.startFrame));
  const [fx, fy] = vertical && shot.tallFocus ? shot.tallFocus : shot.focus;
  const glide = mix(easeOut(t), easeInOut(t), 0.55);
  const zoom = reduced ? 1.03 : mix(shot.zoom[0], shot.zoom[1], glide);
  const w = Math.min(1, aspect / plateAspect) / zoom;
  const h = Math.min(1, plateAspect / aspect) / zoom;
  const shiftX = shot.id === 'anime_peaks' ? 0.14 : shot.id === 'anime_master' ? 0.16 : 0.0;
  const shiftY = shot.id === 'anime_peaks' ? -0.05 : 0.0;
  const ax = reduced ? fx : clamp01(fx + shiftX * glide);
  const ay = reduced ? fy : clamp01(fy + shiftY * glide);
  return [(1 - w) * ax, (1 - h) * ay, w, h];
}

/** 2.39:1 anamorphic letterbox bar height (retracting smoothly during live 3D Xuanyue landing). */
export function cinemaBarHeight(pos, aspect, crossing, reduced = false) {
  if (reduced) return 0;
  const targetRatio = 2.35;
  const idealBar = aspect < targetRatio ? Math.min(0.108, Math.max(0.055, (1 - aspect / targetRatio) * 0.46)) : 0.048;
  const enter = ramp(0.0, 0.12, pos);
  const retract = 1 - ramp(0.15, 0.92, crossing);
  return idealBar * enter * retract;
}
