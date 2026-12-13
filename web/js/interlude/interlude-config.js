/** Pure edit decisions for 「太和入山」 — Monet-inspired foreground pine portal & 3-chapter harmonic prologue.
 * pos runs 0..3 across 3 unhurried chapters, then 3..3.45 for the gentle mist archway handoff into Act 0. */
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

const EXPECTED_IDS = ['taihe_peaks', 'taihe_taizipo', 'taihe_xuanyue'];

export function readEdit(data) {
  const { fps, timelineFrames, chapters, shots, layers, handoffSeconds } = data || {};
  if (data?.mode !== 'taihe-harmonic' || !(fps > 0) || !Number.isInteger(timelineFrames) ||
      !(handoffSeconds > 0) || shots?.length !== 3 || chapters?.length !== 3 ||
      !localPicture(layers?.breath?.src) || !localPicture(layers?.archColor?.src) ||
      !localPicture(layers?.archDepth?.src) || !localPicture(layers?.archNormal?.src)) return null;
  for (const ch of chapters) {
    if (!ch.label || !Array.isArray(ch.phrases) || !ch.phrases.length ||
        !Array.isArray(ch.years) || ch.years.length !== 2) return null;
  }
  for (const [i, id] of EXPECTED_IDS.entries()) {
    const s = shots[i];
    if (!s || s.id !== id || !localPicture(s.src) || !localPicture(s.real) || !localPicture(s.field) ||
        !s.credit || !s.byline || !s.focus?.every(Number.isFinite) || !s.zoom?.every(Number.isFinite) ||
        s.startFrame < 0 || !(s.startFrame < s.endFrame) || s.endFrame >= timelineFrames) return null;
  }
  if (shots[0].startFrame !== 0 || shots[2].endFrame !== timelineFrames - 1) return null;
  return { ...data, duration: timelineFrames / fps };
}

/** Resolve serene chapter state, soft mist cross-dissolve, foreground pine arch parting, and painting->reality harmony. */
export function cutAt(edit, pos, hasPlate = () => true, reduced = false) {
  const p = clamp01(pos / 3) * 3; // 0..3 across 3 chapters
  const total = edit.timelineFrames;
  const frame = Math.min(total - 1, (p / 3) * total);

  const chapter = Math.min(2, Math.floor(p));
  const local = clamp01(p - chapter);

  // Soft 18% breath cross-dissolve across chapter boundaries (gentle, zero abrupt cuts!)
  const crossHalf = reduced ? 0.01 : 0.14;
  let a = chapter;
  let b = -1;
  let blend = 0;

  if (chapter < 2 && local > 1 - crossHalf && hasPlate(chapter + 1)) {
    b = chapter + 1;
    blend = ease((local - (1 - crossHalf)) / (crossHalf * 2));
  } else if (chapter > 0 && local < crossHalf && hasPlate(chapter - 1)) {
    a = chapter - 1;
    b = chapter;
    blend = ease((local + crossHalf) / (crossHalf * 2));
  }
  if (!hasPlate(a)) a = 0;

  const primary = b >= 0 && blend >= 0.5 ? b : a;
  const shotU = (idx) => {
    if (idx < 0) return 0;
    return clamp01(p - idx);
  };

  // Gentle morning-mist transformation from painterly anime -> tactile 35mm dawn reality
  const clarify = (idx, u) => {
    if (idx < 0) return 0;
    const s = edit.shots[idx];
    const a0 = Number(s.mistStart ?? 1.1);
    const a1 = Number(s.mistEnd ?? 1.2);
    if (a0 >= 1.0) return 0;
    const raw = clamp01((u - a0) / Math.max(0.05, a1 - a0));
    return reduced ? (raw >= 0.5 ? 1 : 0) : easeInOut(raw);
  };

  // Foreground Pine & Bamboo Archway Parting Glide:
  //   - Opening (p 0.00 -> 0.56, ~4.2s): glides serenely through the backlit pine arch into Wudang cloud sea!
  //   - Closing (p 2.55 -> 3.00): delicate whisper of outer pine boughs returns softly to frame Xuanyue stone gate!
  const openDolly = reduced ? 1 : easeInOut(clamp01(p / 0.54));
  const openOpacity = reduced ? 0 : (1 - ramp(0.42, 0.58, p));
  const closeOpacity = reduced ? 0 : ramp(2.48, 2.86, p) * 0.55;

  const uA = shotU(a);
  const uB = shotU(b);

  return {
    a, b, primary, blend, frame, chapter, local,
    uA, uB,
    clarifyA: clarify(a, uA),
    clarifyB: clarify(b, uB),
    openDolly,
    openOpacity,
    closeOpacity
  };
}

/** Calm breathing camera crop for 16:9 paintings & 35mm real dawn plates. */
export function lens(shot, u, aspect, plateAspect, reduced = false, crossing = 0) {
  const [fx, fy] = shot.focus || [0.5, 0.5];
  const glide = easeInOut(clamp01(u));
  let zoom = reduced ? 1.02 : mix(shot.zoom[0], shot.zoom[1], glide);
  let anchorX = fx;
  let anchorY = fy;

  if (shot.id === 'taihe_xuanyue' && crossing > 0) {
    // Monet-style serene final dolly into sunlit stone archway (gentle scale + mist clearing into 180M 3D!)
    const push = easeInOut(crossing);
    zoom = reduced ? 1.04 : mix(shot.zoom[1], 1.72, push);
    anchorX = mix(fx, 0.50, push);
    anchorY = mix(fy, 0.68, push);
  } else if (!reduced && shot.id === 'taihe_peaks') {
    anchorX = clamp01(fx + 0.03 * glide);
    anchorY = clamp01(fy - 0.02 * glide);
  } else if (!reduced && shot.id === 'taihe_taizipo') {
    anchorX = clamp01(fx - 0.025 * glide);
  }

  const w = Math.min(1, aspect / plateAspect) / zoom;
  const h = Math.min(1, plateAspect / aspect) / zoom;
  return [(1 - w) * anchorX, (1 - h) * anchorY, w, h];
}

export function chapterPos(idx) {
  return clamp01(idx / 3) * 3.0 + 0.02;
}
