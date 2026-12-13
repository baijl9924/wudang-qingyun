/** Pure edit decisions for 「破壁入真境 · 12 秒二次元撕裂真实电影序幕」.
 * Times are 24 fps film marks; pos 0..3 retains public seek & audio contracts. */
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

const EXPECTED_IDS = ['tear_peaks', 'tear_taizipo', 'tear_fuchen', 'tear_xuanyue'];

export function readEdit(data) {
  const { fps, timelineFrames, chapters, shots, layers, handoffSeconds } = data || {};
  if (data?.mode !== 'anime-tear-mv' || !(fps > 0) || !Number.isInteger(timelineFrames) ||
      !(handoffSeconds > 0) || shots?.length !== 4 || chapters?.length !== 4 ||
      !localPicture(layers?.breath?.src) || !localPicture(layers?.fgPine?.src) ||
      !localPicture(layers?.fgPetals?.src)) return null;
  for (const ch of chapters) {
    if (!ch.verse || !ch.title || !Number.isInteger(ch.startFrame) || !Number.isInteger(ch.endFrame)) return null;
  }
  for (const [i, id] of EXPECTED_IDS.entries()) {
    const s = shots[i];
    if (!s || s.id !== id || !localPicture(s.src) || !localPicture(s.real) || !localPicture(s.field) ||
        !s.credit || !s.byline || !s.focus?.every(Number.isFinite) || !s.zoom?.every(Number.isFinite) ||
        s.startFrame < 0 || !(s.startFrame < s.endFrame) || s.endFrame >= timelineFrames) return null;
    if (i && s.startFrame <= shots[i - 1].startFrame) return null;
  }
  if (shots[0].startFrame !== 0 || shots[3].endFrame !== timelineFrames - 1) return null;
  return { ...data, duration: timelineFrames / fps };
}

/** Resolve active shot, razor-fast 4-frame cinema whip transition, and in-shot dimensional tear state. */
export function cutAt(edit, pos, hasPlate = () => true, reduced = false) {
  const total = edit.timelineFrames;
  const frame = Math.min(total - 1, clamp01(pos / 3) * total);
  const whipFrames = reduced ? 0 : 3.5;

  let active = 0;
  for (let i = 0; i < edit.shots.length; i++) {
    const s = edit.shots[i];
    if (frame >= s.startFrame && hasPlate(i)) active = i;
  }

  let a = active;
  let b = -1;
  let blend = 0;
  if (whipFrames > 0 && active > 0) {
    const cur = edit.shots[active];
    const into = frame - cur.startFrame;
    if (into >= 0 && into < whipFrames && hasPlate(active - 1)) {
      a = active - 1;
      b = active;
      blend = clamp01(into / whipFrames);
    }
  }

  const primary = b >= 0 && blend >= 0.5 ? b : a;
  const shotU = (idx) => {
    if (idx < 0) return 0;
    const s = edit.shots[idx];
    return clamp01((frame - s.startFrame) / Math.max(1, s.endFrame - s.startFrame));
  };

  const tearMetrics = (idx, u) => {
    if (idx < 0) return { progress: 0, mode: 0, flash: 0, impulse: 0, torn: false };
    const s = edit.shots[idx];
    const mode = Number(s.tearMode) || 0;
    if (!mode) return { progress: 0, mode: 0, flash: 0, impulse: 0, torn: false };
    const start = Number(s.tearStart ?? 0.36);
    const end = Number(s.tearEnd ?? 0.50);
    const raw = clamp01((u - start) / Math.max(0.02, end - start));
    // Punchy explosive anime slash curve (fast snap open, controlled settle)
    const progress = reduced ? (raw >= 0.5 ? 1 : 0) : (mode === 3 ? easeInOut(raw) : easeOut(raw));
    // 2-frame (~65ms) high-contrast B&W sumi-ink Impact Flash right at blade ignition on Cuts 2 & 3!
    const flash = (!reduced && (mode === 1 || mode === 2))
      ? Math.sin(Math.PI * clamp01((u - (start - 0.012)) / 0.045))
      : 0;
    // Camera micro-shake + UV shear impulse lasting ~0.22s right across the rip
    const impulse = !reduced
      ? Math.sin(Math.PI * clamp01((u - (start - 0.01)) / Math.max(0.08, (end - start) * 1.15)))
      : 0;
    return { progress, mode, flash, impulse, torn: progress > 0.38 };
  };

  const uA = shotU(a);
  const uB = shotU(b);
  const tearA = tearMetrics(a, uA);
  const tearB = tearMetrics(b, uB);
  const primaryTear = primary === b ? tearB : tearA;

  return {
    a, b, primary, blend, frame, chapter: primary,
    uA, uB, tearA, tearB, primaryTear
  };
}

/** Cinematic dolly crop for 16:9 anime/real paired plates (handles ultrawide & mobile cleanly). */
export function lens(shot, u, aspect, plateAspect, reduced = false, crossing = 0) {
  const [fx, fy] = shot.focus || [0.5, 0.5];
  // Cut 3 (Fuchen): Stepped 12fps anime motion before tear -> silky 60fps after tear!
  const glide = easeInOut(clamp01(u));
  let zoom = reduced ? 1.03 : mix(shot.zoom[0], shot.zoom[1], glide);
  let anchorX = fx;
  let anchorY = fy;

  // Cut 4 (Xuanyue Stone Paifang): during 1.7s archway crossing, smoothly dolly right into portal center (0.50, 0.72)!
  if (shot.id === 'tear_xuanyue' && crossing > 0) {
    const push = easeInOut(crossing);
    zoom = reduced ? 1.05 : mix(shot.zoom[1], 2.28, push);
    anchorX = mix(fx, 0.50, push);
    anchorY = mix(fy, 0.72, push);
  } else if (!reduced && shot.id === 'tear_peaks') {
    anchorX = clamp01(fx + 0.05 * glide);
    anchorY = clamp01(fy - 0.03 * glide);
  } else if (!reduced && shot.id === 'tear_taizipo') {
    anchorX = clamp01(fx - 0.03 * glide);
  }

  const w = Math.min(1, aspect / plateAspect) / zoom;
  const h = Math.min(1, plateAspect / aspect) / zoom;
  return [(1 - w) * anchorX, (1 - h) * anchorY, w, h];
}

/** 2.39:1 anamorphic widescreen letterbox bar height (opens smoothly at start, retracts cleanly through Xuanyue portal). */
export function cinemaBarHeight(pos, aspect, crossing, reduced = false) {
  if (reduced) return 0;
  const targetRatio = 2.35;
  const idealBar = aspect < targetRatio ? Math.min(0.115, Math.max(0.068, (1 - aspect / targetRatio) * 0.48)) : 0.058;
  const enter = ramp(0.0, 0.16, pos);
  const retract = 1 - ramp(0.18, 0.88, crossing);
  return idealBar * enter * retract;
}

/** Convert chapter index to timeline pos 0..3 cleanly for uneven cinema shot lengths. */
export function chapterPos(edit, idx) {
  const ch = edit?.chapters?.[idx];
  if (!ch || !edit?.timelineFrames) return 0;
  return clamp01((ch.startFrame + 1) / edit.timelineFrames) * 3.0;
}
