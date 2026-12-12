/**
 * WudangInterlude — Chapters, Shot Manifest Defaults, Timing & Color-Grading Config
 *
 * Palette Iron Law:
 *   墨黛 #141920 | 云宣 #F6F1E7 | 朱墙 #8C2D23 | 鎏金 #D4AF6A
 */

export const CHAPTERS = [
  {
    idx: 0,
    tag: '壹 · 敕建',
    kicker: '明永乐敕建 · 大岳太和山',
    fromVal: 1412,
    toVal: 1424,
    suffix: '年',
    text: '明永乐十年，三十万军民工匠入山，敕令顺山就势、不毁一峰。十二载成八宫二观，嘉靖间广为九宫八观——六百年风霜过，山与殿仍浑然一体。'
  },
  {
    idx: 1,
    tag: '贰 · 太极',
    kicker: '太子坡 → 紫霄宫 → 南岩宫',
    fromVal: 600,
    toVal: 1050,
    suffix: 'M',
    text: '过太子坡九曲丹墙，踏紫霄崇台青瓦，再抵南岩绝壁看七十二峰低伏。山愈峭，步愈缓——原来到武当，是山在教人慢下来。'
  },
  {
    idx: 2,
    tag: '叁 · 启程',
    kicker: '七十二峰朝大顶 · 六百载云海依旧',
    fromVal: 1412,
    toVal: 2026,
    suffix: '年',
    text: '六百年前，晨光先照上天柱铜殿；今日推开云雾，仍是同一座武当。此刻过玄岳门，自海拔一百八十米起步，逐级入山。'
  }
];

// Mirrors public/real_v7/prologue_mix/manifest.json so Wave 1 preloading begins at t=0 with zero extra RTT
export const DEFAULT_SHOTS = [
  {
    id: 'ch1_01_songxu_map',
    chapter: 'ch1',
    kind: 'img',
    src: '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp',
    credit: '明 · 宋旭《武当山图》（PD 公有领域）',
    startFrame: 0,
    endFrame: 62,
    grade: 'map',
    panFrom: [0.752, 0.54],
    panTo: [0.758, 0.43],
    zoomFrom: 2.04,
    zoomTo: 2.22
  },
  {
    id: 'ch1_02_wudang_xianshan_panorama',
    chapter: 'ch1',
    kind: 'img',
    src: '/real_v7/official/wudang_xianshan_panorama.webp',
    credit: '摄影 · 刘国胜《武当仙山全景图》 · 武当山官方宣传图库',
    startFrame: 55,
    endFrame: 122,
    grade: 'cool_ink',
    panFrom: [0.38, 0.48],
    panTo: [0.58, 0.44],
    zoomFrom: 1.02,
    zoomTo: 1.11
  },
  {
    id: 'ch2_01_zixiao_taichi',
    chapter: 'ch2',
    kind: 'img',
    src: '/real_v7/official/zixiao_taichi_dawn.webp',
    credit: '摄影 · 邓丽芬《晨练》 · 武当山官方宣传图库',
    startFrame: 115,
    endFrame: 164,
    grade: 'cool_ink',
    panFrom: [0.50, 0.54],
    panTo: [0.50, 0.46],
    zoomFrom: 1.01,
    zoomTo: 1.10
  },
  {
    id: 'ch2_02_wudang_kungfu',
    chapter: 'ch2',
    kind: 'img',
    src: '/real_v7/official/wudang_kungfu_fuchen.webp',
    credit: '摄影 · 杨晓宁《武当功夫》 · 武当山官方宣传图库',
    startFrame: 157,
    endFrame: 202,
    grade: 'cool_ink',
    panFrom: [0.52, 0.53],
    panTo: [0.48, 0.47],
    zoomFrom: 1.01,
    zoomTo: 1.10
  },
  {
    id: 'ch2_03_taizipo_wall',
    chapter: 'ch2',
    kind: 'img',
    src: '/real_v7/photos/taizipo_a.webp',
    credit: '摄影 · liuzr99（Wikimedia Commons · CC BY-SA 2.0）',
    startFrame: 195,
    endFrame: 242,
    grade: 'redwall',
    panFrom: [0.46, 0.55],
    panTo: [0.53, 0.48],
    zoomFrom: 1.01,
    zoomTo: 1.10
  },
  {
    id: 'ch3_01_jinding_map',
    chapter: 'ch3',
    kind: 'img',
    src: '/opening_candidates/ancient_maps/map_06_jilue_tianzhu_jinding.webp',
    credit: '清乾隆九年《大岳太和山纪略》（PD 公有领域）',
    startFrame: 235,
    endFrame: 278,
    grade: 'map_gold',
    panFrom: [0.50, 0.54],
    panTo: [0.38, 0.36],
    zoomFrom: 1.04,
    zoomTo: 1.22
  },
  {
    id: 'ch3_02_wudang_sunrise',
    chapter: 'ch3',
    kind: 'img',
    src: '/real_v7/photos/sunrise_wudang.webp',
    credit: '摄影 · liuzr99（Wikimedia Commons · CC BY-SA 2.0）',
    startFrame: 271,
    endFrame: 316,
    grade: 'dawn_gold',
    panFrom: [0.46, 0.49],
    panTo: [0.42, 0.37],
    zoomFrom: 1.01,
    zoomTo: 1.10
  },
  {
    id: 'ch3_03_jindian_real',
    chapter: 'ch3',
    kind: 'img',
    src: '/gallery_real/jindian_2025_a.webp',
    credit: '摄影 · Yumeto（Wikimedia Commons · CC BY-SA 4.0）',
    startFrame: 308,
    endFrame: 334,
    grade: 'summit_gold',
    panFrom: [0.49, 0.34],
    panTo: [0.49, 0.30],
    zoomFrom: 1.20,
    zoomTo: 1.30
  },
  {
    id: 'ch3_04_celadon_mirror_handoff',
    chapter: 'ch3',
    kind: 'img',
    src: '/real_v7/official/yunwai_qingdu_cloudsea.webp',
    credit: '摄影 · 陆国庆《云外清都》 · 武当山官方宣传图库',
    startFrame: 325,
    endFrame: 359,
    grade: 'mirror_handoff',
    panFrom: [0.40, 0.50],
    panTo: [0.60, 0.46],
    zoomFrom: 1.02,
    zoomTo: 1.11
  }
];

export const MAX_POS = 3.45;
export const DISSOLVE_START = 3.0;
export const AUTO_SPEED_STORY = 3.0 / 34.5; // ~34.5s across 3 chapters (~11.5s/chapter, calm unhurried pace)
export const AUTO_SPEED_HANDOFF = 0.25;     // ~1.80s silky celadon-mist scale-fade handoff into live 3D!
export const DAMP_RATE = 4.6;
export const USER_PAUSE_MS = 1800;
export const VIRTUAL_HEAD_FRAMES = 48;      // Hero odometer contract with v7-opening.js
export const WAVE1_SHOT_COUNT = 3;          // Critical cold-start wave (Ch1 + Ch2 opener)
export const WAVE2_DELAY_MS = 400;          // Background stream delay after play() begins

export const GRADE_PROFILES = {
  map: {
    desat: 0.22,
    mulR: 204, mulG: 184, mulB: 150, mulA: 0.38,
    inkA: 0.13,
    topSkyA: 0.08,
    glowR: 212, glowG: 175, glowB: 106, glowA: 0.03,
    vigA: 0.44,
    celadonA: 0.0
  },
  map_gold: {
    desat: 0.18,
    mulR: 212, mulG: 186, mulB: 144, mulA: 0.42,
    inkA: 0.14,
    topSkyA: 0.08,
    glowR: 212, glowG: 175, glowB: 106, glowA: 0.05,
    vigA: 0.46,
    celadonA: 0.0
  },
  cool_ink: {
    desat: 0.28,
    mulR: 180, mulG: 198, mulB: 214, mulA: 0.42,
    inkA: 0.22,
    topSkyA: 0.28,
    glowR: 186, glowG: 206, glowB: 220, glowA: 0.02,
    vigA: 0.56,
    celadonA: 0.0
  },
  redwall: {
    desat: 0.14,
    mulR: 214, mulG: 192, mulB: 180, mulA: 0.36,
    inkA: 0.18,
    topSkyA: 0.24,
    glowR: 212, glowG: 175, glowB: 106, glowA: 0.02,
    vigA: 0.54,
    celadonA: 0.0
  },
  dawn_gold: {
    desat: 0.08,
    mulR: 232, mulG: 206, mulB: 172, mulA: 0.30,
    inkA: 0.14,
    topSkyA: 0.10,
    glowR: 212, glowG: 175, glowB: 106, glowA: 0.08,
    vigA: 0.48,
    celadonA: 0.0
  },
  summit_gold: {
    desat: 0.14,
    mulR: 224, mulG: 198, mulB: 162, mulA: 0.44,
    inkA: 0.16,
    topSkyA: 0.18,
    glowR: 212, glowG: 175, glowB: 106, glowA: 0.06,
    vigA: 0.46,
    celadonA: 0.0
  }
};

export function clamp01(v) {
  return v <= 0 ? 0 : (v >= 1 ? 1 : v);
}

export function smoothstep01(t) {
  const c = clamp01(t);
  return c * c * (3.0 - 2.0 * c);
}

export function kbEase(t) {
  const c = clamp01(t);
  return 0.45 * c + 0.55 * smoothstep01(c);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function evalGrade(gradeName, localT) {
  if (gradeName === 'mirror_handoff') {
    const tLift = smoothstep01(localT);
    const tBloom = smoothstep01((localT - 0.08) / 0.92);
    return {
      desat: lerp(0.36, 0.72, tLift),
      mulR: lerp(214, 196, tLift),
      mulG: lerp(206, 210, tLift),
      mulB: lerp(196, 222, tLift),
      mulA: lerp(0.28, 0.06, tLift),
      inkA: lerp(0.14, 0.0, tLift),
      topSkyA: lerp(0.12, 0.0, tLift),
      glowR: 216, glowG: 204, glowB: 184,
      glowA: lerp(0.06, 0.0, tLift),
      vigA: lerp(0.46, 0.0, tLift),
      celadonA: 0.78 * tBloom
    };
  }
  return GRADE_PROFILES[gradeName] || GRADE_PROFILES.cool_ink;
}

export function lerpGrade(a, b, t) {
  return {
    desat: lerp(a.desat, b.desat, t),
    mulR: lerp(a.mulR, b.mulR, t),
    mulG: lerp(a.mulG, b.mulG, t),
    mulB: lerp(a.mulB, b.mulB, t),
    mulA: lerp(a.mulA, b.mulA, t),
    inkA: lerp(a.inkA, b.inkA, t),
    topSkyA: lerp(a.topSkyA, b.topSkyA, t),
    glowR: lerp(a.glowR, b.glowR, t),
    glowG: lerp(a.glowG, b.glowG, t),
    glowB: lerp(a.glowB, b.glowB, t),
    glowA: lerp(a.glowA, b.glowA, t),
    vigA: lerp(a.vigA, b.vigA, t),
    celadonA: lerp(a.celadonA, b.celadonA, t)
  };
}

export function normalizeShot(raw, fallback) {
  const base = fallback || DEFAULT_SHOTS[0];
  const panFrom = Array.isArray(raw.panFrom) && raw.panFrom.length >= 2 ? raw.panFrom : base.panFrom;
  const panTo = Array.isArray(raw.panTo) && raw.panTo.length >= 2 ? raw.panTo : base.panTo;
  return {
    id: raw.id || base.id,
    chapter: raw.chapter || base.chapter,
    kind: raw.kind || 'img',
    src: raw.src || base.src,
    credit: raw.credit || base.credit || '',
    startFrame: Number.isFinite(raw.startFrame) ? raw.startFrame : base.startFrame,
    endFrame: Number.isFinite(raw.endFrame) ? raw.endFrame : base.endFrame,
    grade: raw.grade || base.grade,
    panFrom: [Number(panFrom[0]) || 0.5, Number(panFrom[1]) || 0.5],
    panTo: [Number(panTo[0]) || 0.5, Number(panTo[1]) || 0.5],
    zoomFrom: Number.isFinite(raw.zoomFrom) ? Math.max(1.0, raw.zoomFrom) : base.zoomFrom,
    zoomTo: Number.isFinite(raw.zoomTo) ? Math.max(1.0, raw.zoomTo) : base.zoomTo
  };
}

export function findActiveShotIndices(shots, frameFloat) {
  const hits = [];
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (frameFloat >= s.startFrame && frameFloat <= s.endFrame) hits.push(i);
  }
  if (hits.length > 0) return hits;

  // Fallback to nearest shot if custom manifest has boundary gaps
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const mid = (s.startFrame + s.endFrame) * 0.5;
    const d = Math.abs(frameFloat - mid);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return [bestIdx];
}

export function isReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
