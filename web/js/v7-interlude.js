/**
 * WudangInterlude — Standalone 3-Chapter Real-Time 60fps Ken Burns Prologue Engine
 * 9 Source Images Cached Cleanly for Smooth Real-Time Canvas Grading & Transitions
 *
 * Palette Iron Law:
 *   墨黛 #141920 | 云宣 #F6F1E7 | 朱墙 #8C2D23 | 鎏金 #D4AF6A
 */

import { wudangAudio, PENTATONIC_RATES } from './v7-audio-engine.js?v=5';

const CHAPTERS = [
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

// Mirrors public/real_v7/prologue_mix/manifest.json so Ch1 preloading begins at t=0 with zero extra RTT
const DEFAULT_SHOTS = [
  {
    id: 'ch1_01_songxu_map',
    chapter: 'ch1',
    kind: 'img',
    src: '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.jpg',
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
    src: '/real_v7/official/wudang_xianshan_panorama.jpg',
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
    src: '/real_v7/official/zixiao_taichi_dawn.jpg',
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
    src: '/real_v7/official/wudang_kungfu_fuchen.jpg',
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
    src: '/real_v7/photos/taizipo_a.jpg',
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
    src: '/opening_candidates/ancient_maps/map_06_jilue_tianzhu_jinding.jpg',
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
    src: '/real_v7/photos/sunrise_wudang.jpg',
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
    src: '/gallery_real/jindian_2025_a.jpg',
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
    src: '/real_v7/official/yunwai_qingdu_cloudsea.jpg',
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

const MAX_POS = 3.45;
const DISSOLVE_START = 3.0;
const AUTO_SPEED_STORY = 3.0 / 34.5; // ~34.5s across 3 chapters (~11.5s/chapter, calm unhurried pace)
const AUTO_SPEED_HANDOFF = 0.25;     // ~1.80s silky celadon-mist scale-fade handoff into live 3D!
const DAMP_RATE = 4.6;
const USER_PAUSE_MS = 1800;
const VIRTUAL_HEAD_FRAMES = 48;      // Hero odometer contract with v7-opening.js

const GRADE_PROFILES = {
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

function clamp01(v) {
  return v <= 0 ? 0 : (v >= 1 ? 1 : v);
}

function smoothstep01(t) {
  const c = clamp01(t);
  return c * c * (3.0 - 2.0 * c);
}

function kbEase(t) {
  const c = clamp01(t);
  return 0.45 * c + 0.55 * smoothstep01(c);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function evalGrade(gradeName, localT) {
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

function lerpGrade(a, b, t) {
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

function normalizeShot(raw, fallback) {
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

let stylesInjected = false;

function injectInterludeStyles() {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'wudang-interlude-styles';
  style.textContent = `
    .wdi-root {
      position: fixed;
      inset: 0;
      z-index: 55;
      background: #141920;
      color: #F6F1E7;
      font-family: "WudangSerif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif;
      overflow: hidden;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.65s;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
    }
    .wdi-root.wdi-active {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }
    .wdi-root.wdi-dissolving {
      transition: none;
    }
    .wdi-stage {
      position: absolute;
      inset: 0;
      transform-origin: 50% 50%;
      will-change: transform, opacity;
    }
    .wdi-canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    /* Subtle radial ink edge softness & cinematic legibility vignette (pure CSS gradient, GPU-lightweight) */
    .wdi-vignette {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background:
        radial-gradient(ellipse 76% 74% at 52% 48%, rgba(20, 25, 32, 0) 44%, rgba(14, 18, 24, 0.52) 84%, rgba(10, 13, 18, 0.80) 100%),
        linear-gradient(90deg, rgba(16, 20, 26, 0.64) 0%, rgba(16, 20, 26, 0.22) 42%, rgba(16, 20, 26, 0.04) 72%, rgba(16, 20, 26, 0.26) 100%),
        linear-gradient(180deg, rgba(14, 18, 24, 0.38) 0%, rgba(14, 18, 24, 0) 24%, rgba(14, 18, 24, 0) 74%, rgba(14, 18, 24, 0.68) 100%);
    }
    /* 2.0s entry mist-clearing veil */
    .wdi-entry-veil {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(circle at 50% 50%, rgba(20, 25, 32, 0.88) 0%, #141920 74%);
      opacity: 1;
      transform: scale(1.04);
      transition: opacity 2.0s cubic-bezier(0.22, 1, 0.36, 1), transform 2.0s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .wdi-entry-veil.wdi-cleared {
      opacity: 0;
      transform: scale(1.0);
    }
    .wdi-entry-veil.wdi-instant {
      transition: none;
      opacity: 0;
      transform: scale(1.0);
    }

    /* HUD Overlay Layer */
    .wdi-hud {
      position: absolute;
      inset: 0;
      pointer-events: none;
      padding: 22px clamp(20px, 3.2vw, 44px) clamp(22px, 3.2vh, 36px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: opacity 0.65s ease;
    }
    .wdi-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
    }
    .wdi-brand {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .wdi-seal {
      position: relative;
      width: 26px;
      height: 26px;
      border-radius: 2px;
      background: linear-gradient(145deg, #9a2f24 0%, #7a2118 100%);
      border: 1px solid rgba(212, 175, 106, 0.34);
      display: grid;
      place-items: center;
      font-family: "WudangKai", "Kaiti SC", "STKaiti", "KaiTi", "WudangSerif", serif;
      font-size: 14px;
      font-weight: 400;
      line-height: 1;
      color: #F6F1E7;
      box-shadow: 0 3px 14px rgba(10, 14, 19, 0.45), inset 0 0 0 1px rgba(12, 16, 22, 0.24);
      flex-shrink: 0;
    }
    .wdi-seal::after {
      content: "";
      position: absolute;
      inset: 2.5px;
      border: 0.75px solid rgba(246, 241, 231, 0.34);
      border-radius: 1px;
      pointer-events: none;
    }
    .wdi-brand-text {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .wdi-brand-title {
      font-family: "WudangSerif", "Noto Serif SC", "Source Han Serif SC", serif;
      font-size: 14.5px;
      font-weight: 500;
      letter-spacing: 3.8px;
      color: rgba(246, 241, 231, 0.94);
      text-shadow: 0 2px 14px rgba(10, 14, 19, 0.82);
      white-space: nowrap;
    }
    .wdi-ch-pill {
      position: relative;
      padding-left: 11px;
      font-family: "WudangSerif", "Noto Serif SC", serif;
      font-size: 11px;
      letter-spacing: 2.8px;
      color: rgba(212, 175, 106, 0.78);
      text-shadow: 0 1px 10px rgba(10, 14, 19, 0.80);
      white-space: nowrap;
    }
    .wdi-ch-pill::before {
      content: "";
      position: absolute;
      left: 0;
      top: 50%;
      width: 1px;
      height: 11px;
      transform: translateY(-50%);
      background: linear-gradient(180deg, transparent, rgba(212, 175, 106, 0.50), transparent);
    }

    /* Top-Right Large Tabular Era / Altitude Readout */
    .wdi-counter-box {
      text-align: right;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
    }
    .wdi-counter-row {
      display: inline-flex;
      align-items: baseline;
      gap: 8px;
      line-height: 0.94;
    }
    .wdi-counter-num {
      font-family: "WudangSerif", "Noto Serif SC", Georgia, "Times New Roman", serif;
      font-style: normal;
      font-weight: 400;
      font-variant-numeric: tabular-nums;
      font-size: clamp(54px, 7.2vw, 108px);
      letter-spacing: 0.01em;
      color: #F6F1E7;
      text-shadow: 0 8px 34px rgba(10, 14, 19, 0.76);
    }
    .wdi-counter-suffix {
      font-size: clamp(16px, 2vw, 24px);
      font-style: normal;
      letter-spacing: 3px;
      color: #D4AF6A;
      font-weight: 400;
    }
    .wdi-counter-kicker {
      font-size: 11px;
      letter-spacing: 3.5px;
      color: rgba(246, 241, 231, 0.60);
      font-family: "Noto Sans SC", system-ui, sans-serif;
      margin-top: 6px;
    }

    /* Left-Side Poetic Subtitle with Per-Character Ink-Blur Reveal */
    .wdi-mid {
      flex: 1;
      display: flex;
      align-items: center;
      padding: 20px 0;
    }
    .wdi-story-block {
      max-width: min(560px, 66vw);
      padding-left: clamp(4px, 1.4vw, 22px);
      border-left: 1px solid rgba(212, 175, 106, 0.42);
    }
    .wdi-story-tag {
      font-size: 13px;
      letter-spacing: 5px;
      color: #D4AF6A;
      margin-bottom: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      text-shadow: 0 2px 14px rgba(10, 14, 19, 0.9);
    }
    .wdi-story-tag::before {
      content: "";
      display: inline-block;
      width: 18px;
      height: 1px;
      background: #8C2D23;
    }
    .wdi-subtitle {
      font-size: clamp(19px, 2.25vw, 29px);
      line-height: 1.85;
      letter-spacing: 0.08em;
      color: #F6F1E7;
      font-weight: 400;
      text-shadow: 0 4px 24px rgba(10, 14, 19, 0.92);
      will-change: opacity;
    }
    .wdi-char {
      display: inline-block;
      opacity: 0;
      filter: blur(8px);
      transform: translateY(6px);
      transition: opacity 0.36s ease, filter 0.42s ease, transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: opacity, filter, transform;
    }
    .wdi-char.wdi-vis {
      opacity: 1;
      filter: blur(0px);
      transform: translateY(0px);
    }
    .wdi-char.wdi-out {
      opacity: 0;
      filter: blur(6px);
      transform: translateY(-4px);
    }

    /* Bottom Bar: 3-Bar Progress + Scroll Hint + Skip Control */
    .wdi-bottom {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: end;
      gap: 16px;
    }
    .wdi-bars {
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: 360px;
      pointer-events: auto;
    }
    .wdi-bar-item {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 7px;
      background: none;
      border: none;
      padding: 6px 0;
      cursor: pointer;
      text-align: left;
      color: rgba(246, 241, 231, 0.56);
      font-family: "WudangSerif", "Noto Serif SC", serif;
      transition: color 0.35s ease;
    }
    .wdi-bar-item:hover,
    .wdi-bar-item.wdi-cur {
      color: #F6F1E7;
    }
    .wdi-bar-item:focus-visible,
    .wdi-btn-skip:focus-visible {
      outline: 2px solid #D4AF6A;
      outline-offset: 3px;
    }
    .wdi-bar-label {
      font-size: 11px;
      letter-spacing: 2px;
      white-space: nowrap;
    }
    .wdi-bar-track {
      width: 100%;
      height: 2px;
      background: rgba(246, 241, 231, 0.20);
      overflow: hidden;
      border-radius: 1px;
    }
    .wdi-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #8C2D23 0%, #D4AF6A 100%);
      transition: width 0.08s linear;
    }

    .wdi-hint {
      text-align: center;
      font-size: 11.5px;
      letter-spacing: 3px;
      color: rgba(246, 241, 231, 0.62);
      font-family: "Noto Sans SC", system-ui, sans-serif;
      padding-bottom: 6px;
      transition: opacity 0.6s ease;
      white-space: nowrap;
    }
    .wdi-hint.wdi-dim {
      opacity: 0.54;
    }
    .wdi-shot-credit {
      margin-top: 12px;
      font-size: 11px;
      letter-spacing: 1.4px;
      color: rgba(246, 241, 231, 0.74);
      text-shadow: 0 1px 8px rgba(8, 12, 18, 0.92);
      font-family: "Noto Sans SC", system-ui, sans-serif;
    }

    .wdi-controls {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 10px;
      padding-bottom: 4px;
      pointer-events: auto;
    }
    .wdi-btn-sound {
      background: rgba(14, 19, 26, 0.52);
      backdrop-filter: blur(6px);
      border: 1px solid rgba(246, 241, 231, 0.28);
      border-radius: 999px;
      color: rgba(246, 241, 231, 0.90);
      font-family: "Noto Sans SC", system-ui, sans-serif;
      font-size: 11.5px;
      letter-spacing: 2px;
      padding: 6px 14px;
      cursor: pointer;
      transition: border-color 0.25s, color 0.25s, background 0.25s;
      white-space: nowrap;
    }
    .wdi-btn-sound:hover,
    .wdi-btn-sound.is-on {
      border-color: rgba(212, 175, 106, 0.72);
      color: #ebd094;
      background: rgba(16, 22, 30, 0.72);
    }
    .wdi-btn-sound:focus-visible {
      outline: 2px solid #D4AF6A;
      outline-offset: 3px;
    }
    .wdi-btn-skip {
      background: transparent;
      border: none;
      border-bottom: 1px solid rgba(246, 241, 231, 0.20);
      border-radius: 0;
      color: rgba(246, 241, 231, 0.46);
      font-family: "Noto Sans SC", system-ui, sans-serif;
      font-size: 11px;
      letter-spacing: 2.8px;
      padding: 3px 2px 4px 5px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-shadow: 0 1px 10px rgba(8, 12, 18, 0.72);
      transition: color 0.35s ease, border-color 0.35s ease, opacity 0.35s ease;
    }
    .wdi-skip-arrow {
      display: inline-block;
      font-size: 11px;
      opacity: 0.72;
      transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
    }
    .wdi-btn-skip:hover {
      color: rgba(246, 241, 231, 0.92);
      border-bottom-color: rgba(212, 175, 106, 0.72);
    }
    .wdi-btn-skip:hover .wdi-skip-arrow {
      transform: translateX(3px);
      opacity: 1;
    }

    @media (max-width: 760px) {
      .wdi-story-block { max-width: 88vw; }
      .wdi-bottom { grid-template-columns: 1fr; gap: 12px; }
      .wdi-hint { display: none; }
      .wdi-controls { justify-content: flex-start; }
    }
    @media (prefers-reduced-motion: reduce) {
      .wdi-char { transition: opacity 0.2s ease; filter: none; transform: none; }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Unified Spatial Web Audio Adapter for WudangInterlude
 * Shares the single global AudioContext, 3.2s Mountain/Hall IR reverb, and
 * continuous mountain stream with v7-opening.js & v7-epilogue.js so the
 * Prologue -> Act 1 dissolve never drops a single audio frame.
 */
function createInterludeAudio() {
  let soundOn = true;
  let running = false;
  let windRequested = false;
  let deferredTimer = 0;
  let lastChIdx = -1;
  let lastPos = 0;
  let ch2BellPlayed = false;
  let unmuteBootstrapping = false;

  function ensureDeferredWind() {
    if (windRequested) return;
    windRequested = true;
    wudangAudio.ensurePrologueWind().then(() => {
      if (running) wudangAudio.updatePrologueMix(lastPos, DISSOLVE_START, MAX_POS);
    });
  }

  async function start(withSound = true) {
    soundOn = !!withSound;
    running = true;
    windRequested = false;
    lastChIdx = -1;
    lastPos = 0;
    ch2BellPlayed = false;
    if (deferredTimer) {
      clearTimeout(deferredTimer);
      deferredTimer = 0;
    }

    try {
      await wudangAudio.startPrologue({ withSound: soundOn });
      if (!running) return;
      wudangAudio.updatePrologueMix(lastPos, DISSOLVE_START, MAX_POS);

      deferredTimer = setTimeout(() => {
        deferredTimer = 0;
        if (running) ensureDeferredWind();
      }, 2400);
    } catch (_) {}
  }

  function updateMix(pos) {
    lastPos = pos;
    if (!running) return;
    const chIdx = pos < 1.0 ? 0 : (pos < 2.0 ? 1 : 2);

    if (pos >= 0.85 && !windRequested) {
      if (deferredTimer) {
        clearTimeout(deferredTimer);
        deferredTimer = 0;
      }
      ensureDeferredWind();
    }

    wudangAudio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);

    if (lastChIdx !== -1 && chIdx !== lastChIdx) {
      if (chIdx === 1) {
        wudangAudio.playDaoistQing({ gain: 0.25, rate: PENTATONIC_RATES.QING_A4, pan: -0.10 });
      } else if (chIdx === 2 && !ch2BellPlayed) {
        ch2BellPlayed = true;
        wudangAudio.playTempleBell({ gain: 0.40, rate: PENTATONIC_RATES.BELL_C3, pan: 0.0, duckDb: -2.4 });
      }
    }
    lastChIdx = chIdx;
  }

  function setSound(on) {
    soundOn = !!on;
    if (soundOn && running && !wudangAudio.loops?.prologue) {
      if (unmuteBootstrapping) return;
      unmuteBootstrapping = true;
      wudangAudio.startPrologue({ withSound: true, playWelcomeQing: lastChIdx <= 0 }).then(() => {
        unmuteBootstrapping = false;
        if (!running || !soundOn) return;
        wudangAudio.updatePrologueMix(lastPos, DISSOLVE_START, MAX_POS);
        if (lastPos >= 0.85 || lastChIdx >= 1) ensureDeferredWind();
      }).catch(() => { unmuteBootstrapping = false; });
      return;
    }
    wudangAudio.setSoundEnabled(soundOn, 0.32);
  }

  function stop(fadeSec = 0.65) {
    running = false;
    if (deferredTimer) {
      clearTimeout(deferredTimer);
      deferredTimer = 0;
    }
    wudangAudio.endPrologue({ fadeSec, keepStream: true });
  }

  return {
    start,
    updateMix,
    setSound,
    stop,
    isSoundOn: () => soundOn
  };
}

/**
 * Main Factory: createWudangInterlude
 */
export function createWudangInterlude({
  frameCount = 360,
  manifestUrl = '/real_v7/prologue_mix/manifest.json?v=7',
  shots: initialShots = null,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {}
} = {}) {
  const timelineFrames = Math.max(3, Number(frameCount) || 360);
  let activeShots = Array.isArray(initialShots) && initialShots.length > 0
    ? initialShots.map((s, i) => normalizeShot(s, DEFAULT_SHOTS[i] || DEFAULT_SHOTS[0]))
    : DEFAULT_SHOTS.map((s) => ({ ...s, panFrom: [...s.panFrom], panTo: [...s.panTo] }));

  // --- 9-Image Media Cache (ImageBitmap with graceful HTMLImageElement fallback) ---
  const mediaCache = new Map();     // src -> { source, width, height, isBitmap }
  const loadingMap = new Map();     // src -> Promise<entry|null>
  let manifestFetched = false;
  let pass1Promise = null;
  let headSettled = false;
  let loadGen = 0;
  let cleanupTimer = 0;

  function getCh1Shots() {
    const ch1 = activeShots.filter((s) => s.chapter === 'ch1');
    return ch1.length > 0 ? ch1 : activeShots.slice(0, Math.min(2, activeShots.length));
  }

  function countLoadedShots() {
    let n = 0;
    for (const s of activeShots) {
      if (mediaCache.has(s.src)) n++;
    }
    return n;
  }

  function isHeadReady() {
    if (headSettled) return true;
    const ch1 = getCh1Shots();
    if (ch1.length > 0 && ch1.every((s) => mediaCache.has(s.src))) return true;
    return countLoadedShots() >= Math.min(2, activeShots.length);
  }

  function loadImageElement(src) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function loadShotMedia(src, gen = loadGen) {
    if (!src) return Promise.resolve(null);
    if (mediaCache.has(src)) return Promise.resolve(mediaCache.get(src));
    if (loadingMap.has(src)) return loadingMap.get(src);

    const p = (async () => {
      try {
        const img = await loadImageElement(src);
        if (!img || gen !== loadGen) return null;
        const natW = img.naturalWidth || img.width || 1600;
        const natH = img.naturalHeight || img.height || 900;
        let entry = { source: img, width: natW, height: natH, isBitmap: false };

        if (typeof createImageBitmap === 'function') {
          try {
            const bmp = await createImageBitmap(img);
            if (bmp && bmp.width > 0 && bmp.height > 0) {
              entry = { source: bmp, width: bmp.width, height: bmp.height, isBitmap: true };
            }
          } catch (_) {
            // Keep decoded HTMLImageElement fallback in entry
          }
        }

        if (gen !== loadGen) {
          if (entry.isBitmap && typeof entry.source.close === 'function') {
            try { entry.source.close(); } catch (_) {}
          }
          return null;
        }

        mediaCache.set(src, entry);
        return entry;
      } catch (_) {
        return null;
      } finally {
        loadingMap.delete(src);
      }
    })();

    loadingMap.set(src, p);
    return p;
  }

  function releaseDecodedMedia() {
    loadGen++;
    for (const entry of mediaCache.values()) {
      if (entry && entry.isBitmap && entry.source && typeof entry.source.close === 'function') {
        try { entry.source.close(); } catch (_) {}
      }
    }
    mediaCache.clear();
    loadingMap.clear();
    pass1Promise = null;
    headSettled = false;
  }

  function syncManifestAsync() {
    if (manifestFetched || !manifestUrl || typeof fetch !== 'function') return Promise.resolve();
    manifestFetched = true;
    return fetch(manifestUrl)
      .then((resp) => (resp && resp.ok ? resp.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.shots) || data.shots.length === 0) return;
        const byId = new Map(DEFAULT_SHOTS.map((s) => [s.id, s]));
        activeShots = data.shots.map((raw, i) => normalizeShot(raw, byId.get(raw.id) || DEFAULT_SHOTS[i] || DEFAULT_SHOTS[0]));
      })
      .catch(() => {});
  }

  async function loadRemainingShotsProgressively(skipSrcs, gen) {
    const queue = activeShots
      .map((s) => s.src)
      .filter((src) => src && !skipSrcs.has(src) && !mediaCache.has(src));
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        if (gen !== loadGen) return;
        const src = queue[cursor++];
        if (!mediaCache.has(src)) {
          await loadShotMedia(src, gen);
        }
      }
    };
    const concurrency = Math.min(2, queue.length);
    const workers = [];
    for (let i = 0; i < concurrency; i++) workers.push(worker());
    await Promise.all(workers);
  }

  function preloadPass1() {
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = 0;
    }
    if (pass1Promise) return pass1Promise;

    const gen = loadGen;
    const ch1Shots = getCh1Shots();
    const ch1Srcs = new Set(ch1Shots.map((s) => s.src));

    // Sync manifest non-blockingly in parallel while Ch1's 2 images fetch immediately
    const manifestSync = syncManifestAsync();

    // Phase 1: Immediately fetch & decode Chapter 1's 2 source images (<500ms headReady!)
    const headPromise = Promise.all(ch1Shots.map((s) => loadShotMedia(s.src, gen))).finally(() => {
      if (gen === loadGen) headSettled = true;
    });

    // Phase 2: Lazily/progressively load the remaining 7 images in background after Ch1 is ready
    pass1Promise = headPromise.then(async () => {
      await manifestSync;
      if (gen !== loadGen) return;
      await loadRemainingShotsProgressively(ch1Srcs, gen);
    });
    return pass1Promise;
  }

  function getNearestLoadedEntry(frameFloat) {
    let best = null;
    let bestDist = Infinity;
    for (const s of activeShots) {
      const entry = mediaCache.get(s.src);
      if (!entry) continue;
      const mid = (s.startFrame + s.endFrame) * 0.5;
      const d = Math.abs(frameFloat - mid);
      if (d < bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  // --- DOM Construction & Cached Canvas Resources ---
  let rootEl = null;
  let stageEl = null;
  let canvasEl = null;
  let vignetteEl = null;
  let ctx2d = null;
  let entryVeilEl = null;
  let hudEl = null;
  let counterNumEl = null;
  let counterSuffixEl = null;
  let counterKickerEl = null;
  let storyTagEl = null;
  let subtitleEl = null;
  let shotCreditEl = null;
  let lastShotCredit = '';
  let soundBtnEl = null;
  let hintEl = null;
  let barItems = [];
  let barFills = [];
  let charSpans = [];
  let renderedChapterIdx = -1;

  let cachedVignetteGrad = null;
  let cachedTopSkyGrad = null;
  let cachedCeladonGrad = null;
  let cachedGrainPattern = null;
  let grainPhase = 0;

  function buildGrainPattern() {
    if (cachedGrainPattern || !ctx2d || typeof document === 'undefined') return;
    if (typeof ctx2d.createPattern !== 'function') return;
    try {
      const tile = document.createElement('canvas');
      tile.width = 128;
      tile.height = 128;
      const gctx = tile.getContext('2d');
      if (!gctx || typeof gctx.createImageData !== 'function') return;
      const imgData = gctx.createImageData(128, 128);
      const data = imgData.data;
      let seed = 14122026;
      for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = (seed >>> 24) & 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      gctx.putImageData(imgData, 0, 0);
      cachedGrainPattern = ctx2d.createPattern(tile, 'repeat');
    } catch (_) {
      cachedGrainPattern = null;
    }
  }

  function rebuildCanvasGradients() {
    if (!ctx2d || !canvasEl) return;
    const cw = canvasEl.width;
    const ch = canvasEl.height;
    const maxDim = Math.max(cw, ch, 1);

    if (typeof ctx2d.createRadialGradient === 'function') {
      const vg = ctx2d.createRadialGradient(
        cw * 0.52, ch * 0.48, maxDim * 0.24,
        cw * 0.50, ch * 0.50, maxDim * 0.78
      );
      vg.addColorStop(0.0, 'rgba(14, 18, 24, 0)');
      vg.addColorStop(0.55, 'rgba(14, 18, 24, 0.14)');
      vg.addColorStop(0.84, 'rgba(12, 16, 22, 0.42)');
      vg.addColorStop(1.0, 'rgba(10, 13, 18, 0.72)');
      cachedVignetteGrad = vg;
    }

    if (typeof ctx2d.createLinearGradient === 'function') {
      const tg = ctx2d.createLinearGradient(0, 0, 0, ch * 0.52);
      tg.addColorStop(0.0, 'rgba(20, 25, 32, 0.88)');
      tg.addColorStop(0.65, 'rgba(20, 25, 32, 0.24)');
      tg.addColorStop(1.0, 'rgba(20, 25, 32, 0)');
      cachedTopSkyGrad = tg;

      const cg = ctx2d.createLinearGradient(0, 0, 0, ch);
      cg.addColorStop(0.0, '#c0ced8');
      cg.addColorStop(0.48, '#b6c8d6');
      cg.addColorStop(1.0, '#a0b4c4');
      cachedCeladonGrad = cg;
    }
  }

  function ensureDOM() {
    if (rootEl || typeof document === 'undefined') return;
    injectInterludeStyles();

    rootEl = document.createElement('div');
    rootEl.className = 'wdi-root';
    rootEl.id = 'wudangInterlude';
    rootEl.setAttribute('role', 'region');
    rootEl.setAttribute('aria-label', '武当古图与实拍三章序幕');

    rootEl.innerHTML = `
      <div class="wdi-stage">
        <canvas class="wdi-canvas"></canvas>
        <div class="wdi-vignette"></div>
      </div>
      <div class="wdi-entry-veil"></div>
      <div class="wdi-hud">
        <div class="wdi-top">
          <div class="wdi-brand">
            <div class="wdi-seal">道</div>
            <div class="wdi-brand-text">
              <div class="wdi-brand-title">青云问道 · 武当</div>
              <div class="wdi-ch-pill">序幕 · 古图与实拍三章</div>
            </div>
          </div>
          <div class="wdi-counter-box">
            <div class="wdi-counter-row">
              <span class="wdi-counter-num">1412</span>
              <span class="wdi-counter-suffix">年</span>
            </div>
            <div class="wdi-counter-kicker">明永乐敕建 · 大岳太和山</div>
          </div>
        </div>
        <div class="wdi-mid">
          <div class="wdi-story-block">
            <div class="wdi-story-tag">壹 · 敕建</div>
            <p class="wdi-subtitle"></p>
            <div class="wdi-shot-credit"></div>
          </div>
        </div>
        <div class="wdi-bottom">
          <div class="wdi-bars">
            ${CHAPTERS.map((ch, i) => `
              <button type="button" class="wdi-bar-item" data-ch="${i}">
                <span class="wdi-bar-label">${ch.tag}</span>
                <span class="wdi-bar-track"><span class="wdi-bar-fill"></span></span>
              </button>
            `).join('')}
          </div>
          <div class="wdi-hint">滚轮可自主控制进度</div>
          <div class="wdi-controls">
            <button type="button" class="wdi-btn-sound" aria-label="切换序幕声景">声景 · 静</button>
            <button type="button" class="wdi-btn-skip" aria-label="跳过序幕">跳过序幕<span class="wdi-skip-arrow" aria-hidden="true">→</span></button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(rootEl);

    stageEl = rootEl.querySelector('.wdi-stage');
    canvasEl = rootEl.querySelector('.wdi-canvas');
    vignetteEl = rootEl.querySelector('.wdi-vignette');
    ctx2d = canvasEl.getContext('2d', { alpha: false });
    entryVeilEl = rootEl.querySelector('.wdi-entry-veil');
    hudEl = rootEl.querySelector('.wdi-hud');
    counterNumEl = rootEl.querySelector('.wdi-counter-num');
    counterSuffixEl = rootEl.querySelector('.wdi-counter-suffix');
    counterKickerEl = rootEl.querySelector('.wdi-counter-kicker');
    storyTagEl = rootEl.querySelector('.wdi-story-tag');
    subtitleEl = rootEl.querySelector('.wdi-subtitle');
    shotCreditEl = rootEl.querySelector('.wdi-shot-credit');
    soundBtnEl = rootEl.querySelector('.wdi-btn-sound');
    hintEl = rootEl.querySelector('.wdi-hint');
    barItems = Array.from(rootEl.querySelectorAll('.wdi-bar-item'));
    barFills = Array.from(rootEl.querySelectorAll('.wdi-bar-fill'));

    barItems.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ch = Number(btn.dataset.ch) || 0;
        seek(ch + 0.06);
      });
    });

    if (soundBtnEl) {
      soundBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setSound(!audio.isSoundOn());
      });
    }

    rootEl.querySelector('.wdi-btn-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      skip();
    });

    buildGrainPattern();
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!canvasEl || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (canvasEl.width !== w || canvasEl.height !== h || !cachedVignetteGrad) {
      canvasEl.width = w;
      canvasEl.height = h;
      rebuildCanvasGradients();
    }
  }

  function mountChapterSubtitle(chIdx) {
    if (!subtitleEl || renderedChapterIdx === chIdx) return;
    renderedChapterIdx = chIdx;
    const ch = CHAPTERS[chIdx] || CHAPTERS[0];
    storyTagEl.textContent = ch.tag;
    counterSuffixEl.textContent = ch.suffix;
    counterKickerEl.textContent = ch.kicker;

    subtitleEl.innerHTML = '';
    charSpans = [];
    const frag = document.createDocumentFragment();
    for (const char of ch.text) {
      const sp = document.createElement('span');
      sp.className = 'wdi-char';
      sp.textContent = char;
      frag.appendChild(sp);
      charSpans.push(sp);
    }
    subtitleEl.appendChild(frag);
  }

  function isReducedMotion() {
    return typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function drawShotKenBurns(entry, shot, localT, alpha) {
    if (!ctx2d || !canvasEl || !entry || !entry.source) return;
    const cw = canvasEl.width;
    const ch = canvasEl.height;
    const iw = entry.width || 1600;
    const ih = entry.height || 900;

    // Continuous sub-pixel Ken Burns easing (attenuated gently when prefers-reduced-motion is set)
    const rawEase = kbEase(Math.min(1.0, localT)) + Math.max(0.0, localT - 1.0) * 0.45;
    const e = isReducedMotion() ? (0.5 + (rawEase - 0.5) * 0.18) : rawEase;

    const cx = lerp(shot.panFrom[0], shot.panTo[0], e);
    const cy = lerp(shot.panFrom[1], shot.panTo[1], e);
    const zoom = Math.max(1.0, lerp(shot.zoomFrom, shot.zoomTo, e));

    const canvasAR = cw / Math.max(1, ch);
    const imgAR = iw / Math.max(1, ih);
    let baseW;
    let baseH;
    if (imgAR >= canvasAR) {
      baseH = ih;
      baseW = ih * canvasAR;
    } else {
      baseW = iw;
      baseH = iw / canvasAR;
    }

    const sw = Math.max(1, baseW / zoom);
    const sh = Math.max(1, baseH / zoom);
    const sx = Math.max(0, Math.min(Math.max(0, iw - sw), cx * iw - sw * 0.5));
    const sy = Math.max(0, Math.min(Math.max(0, ih - sh), cy * ih - sh * 0.5));

    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = clamp01(alpha);
    ctx2d.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx2d) ctx2d.imageSmoothingQuality = 'high';
    ctx2d.drawImage(entry.source, sx, sy, sw, sh, 0, 0, cw, ch);
  }

  function applyGradeAndFinish(grade, cw, ch) {
    if (!ctx2d) return;

    // 1. Subtle GPU desaturation into calm Song-ink tonality
    if (grade.desat > 0.01) {
      ctx2d.globalCompositeOperation = 'saturation';
      if (ctx2d.globalCompositeOperation === 'saturation') {
        ctx2d.globalAlpha = clamp01(grade.desat);
        ctx2d.fillStyle = '#808080';
        ctx2d.fillRect(0, 0, cw, ch);
      }
    }

    // 2. Song-palette multiply tint wash
    if (grade.mulA > 0.01) {
      ctx2d.globalCompositeOperation = 'multiply';
      ctx2d.globalAlpha = clamp01(grade.mulA);
      ctx2d.fillStyle = `rgb(${Math.round(grade.mulR)},${Math.round(grade.mulG)},${Math.round(grade.mulB)})`;
      ctx2d.fillRect(0, 0, cw, ch);
    }

    // 3. Subtle dark ink anchor (#141920) & calm top-sky veil for HUD legibility
    ctx2d.globalCompositeOperation = 'source-over';
    if (grade.inkA > 0.005) {
      ctx2d.globalAlpha = clamp01(grade.inkA);
      ctx2d.fillStyle = '#141920';
      ctx2d.fillRect(0, 0, cw, ch);
    }
    if (grade.topSkyA > 0.005 && cachedTopSkyGrad) {
      ctx2d.globalAlpha = clamp01(grade.topSkyA);
      ctx2d.fillStyle = cachedTopSkyGrad;
      ctx2d.fillRect(0, 0, cw, ch * 0.54);
    }

    // 4. Delicate warm dawn highlight bloom
    if (grade.glowA > 0.005) {
      ctx2d.globalCompositeOperation = 'screen';
      ctx2d.globalAlpha = clamp01(grade.glowA);
      ctx2d.fillStyle = `rgb(${Math.round(grade.glowR)},${Math.round(grade.glowG)},${Math.round(grade.glowB)})`;
      ctx2d.fillRect(0, 0, cw, ch);
      ctx2d.globalCompositeOperation = 'source-over';
    }

    // 5. Seamless Song celadon-mist bloom for Ch3 -> 3D Terrace 1 mirror handoff
    if (grade.celadonA > 0.005 && cachedCeladonGrad) {
      ctx2d.globalCompositeOperation = 'source-over';
      ctx2d.globalAlpha = clamp01(grade.celadonA);
      ctx2d.fillStyle = cachedCeladonGrad;
      ctx2d.fillRect(0, 0, cw, ch);
    }

    // 6. Smooth cached radial dark vignette (relaxes automatically during celadon handoff)
    if (grade.vigA > 0.01 && cachedVignetteGrad) {
      ctx2d.globalCompositeOperation = 'source-over';
      ctx2d.globalAlpha = clamp01(grade.vigA);
      ctx2d.fillStyle = cachedVignetteGrad;
      ctx2d.fillRect(0, 0, cw, ch);
    }

    // 7. Subtle low-cost tiled micro-grain (~18Hz stepped offset, zero per-frame allocations)
    const grainA = 0.026 * (1.0 - clamp01(grade.celadonA) * 0.72);
    if (cachedGrainPattern && grainA > 0.004) {
      const gx = (grainPhase * 37) & 127;
      const gy = (grainPhase * 59) & 127;
      ctx2d.save();
      ctx2d.globalCompositeOperation = 'overlay';
      if (ctx2d.globalCompositeOperation !== 'overlay') {
        ctx2d.globalCompositeOperation = 'source-over';
      }
      ctx2d.globalAlpha = grainA;
      ctx2d.translate(-gx, -gy);
      ctx2d.fillStyle = cachedGrainPattern;
      ctx2d.fillRect(gx, gy, cw + 128, ch + 128);
      ctx2d.restore();
    }

    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = 1.0;
  }

  function findActiveShotIndices(frameFloat) {
    const hits = [];
    for (let i = 0; i < activeShots.length; i++) {
      const s = activeShots[i];
      if (frameFloat >= s.startFrame && frameFloat <= s.endFrame) {
        hits.push(i);
      }
    }
    if (hits.length > 0) return hits;

    // Fallback to nearest shot if custom manifest has boundary gaps
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < activeShots.length; i++) {
      const s = activeShots[i];
      const mid = (s.startFrame + s.endFrame) * 0.5;
      const d = Math.abs(frameFloat - mid);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return [bestIdx];
  }

  function renderFrameAt(curPos) {
    if (!ctx2d || !canvasEl) return;
    const cw = canvasEl.width;
    const ch = canvasEl.height;

    const lastShot = activeShots[activeShots.length - 1];
    const maxFrame = lastShot ? lastShot.endFrame : (timelineFrames - 1);
    const clampedStory = Math.max(0, Math.min(DISSOLVE_START, curPos));
    // Continuous floating-point timeline mapping (pos in [0, 3.0] -> [0, 359], zero frame quantization!)
    const frameFloat = (clampedStory / DISSOLVE_START) * maxFrame;
    const handoffDrift = curPos > DISSOLVE_START ? (curPos - DISSOLVE_START) * 0.16 : 0.0;

    const hitIndices = findActiveShotIndices(frameFloat);
    const idxA = hitIndices[0];
    const idxB = hitIndices.length > 1 ? hitIndices[hitIndices.length - 1] : -1;
    const shotA = activeShots[idxA];
    const shotB = idxB !== -1 ? activeShots[idxB] : null;

    // Prioritize loading active shot(s) + immediate next shot for zero-stall crossfades
    if (shotA && !mediaCache.has(shotA.src)) loadShotMedia(shotA.src);
    if (shotB && !mediaCache.has(shotB.src)) loadShotMedia(shotB.src);
    const lookaheadIdx = Math.max(idxA, idxB) + 1;
    if (lookaheadIdx < activeShots.length) {
      const nextShot = activeShots[lookaheadIdx];
      if (nextShot && !mediaCache.has(nextShot.src)) loadShotMedia(nextShot.src);
    }

    const entryA = shotA ? mediaCache.get(shotA.src) : null;
    const entryB = shotB ? mediaCache.get(shotB.src) : null;

    const localTA = shotA
      ? (frameFloat - shotA.startFrame) / Math.max(1, shotA.endFrame - shotA.startFrame) + (idxA === activeShots.length - 1 ? handoffDrift : 0)
      : 0;
    const localTB = shotB
      ? (frameFloat - shotB.startFrame) / Math.max(1, shotB.endFrame - shotB.startFrame) + (idxB === activeShots.length - 1 ? handoffDrift : 0)
      : 0;

    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = 1.0;

    if (!entryA && !entryB) {
      const fallbackEntry = getNearestLoadedEntry(frameFloat);
      if (fallbackEntry) {
        drawShotKenBurns(fallbackEntry, shotA || DEFAULT_SHOTS[0], 0.5, 1.0);
        applyGradeAndFinish(evalGrade((shotA && shotA.grade) || 'cool_ink', clamp01(localTA)), cw, ch);
      } else {
        ctx2d.fillStyle = '#141920';
        ctx2d.fillRect(0, 0, cw, ch);
      }
      return;
    }

    let finalGrade;
    if (shotB && entryA && entryB) {
      const ovStart = shotB.startFrame;
      const ovEnd = shotA.endFrame;
      const blend = smoothstep01((frameFloat - ovStart) / Math.max(0.001, ovEnd - ovStart));
      drawShotKenBurns(entryA, shotA, localTA, 1.0);
      if (blend > 0.002) {
        drawShotKenBurns(entryB, shotB, localTB, blend);
      }
      finalGrade = lerpGrade(
        evalGrade(shotA.grade, clamp01(localTA)),
        evalGrade(shotB.grade, clamp01(localTB)),
        blend
      );
    } else if (entryA) {
      drawShotKenBurns(entryA, shotA, localTA, 1.0);
      finalGrade = evalGrade(shotA.grade, clamp01(localTA));
    } else {
      drawShotKenBurns(entryB, shotB, localTB, 1.0);
      finalGrade = evalGrade(shotB.grade, clamp01(localTB));
    }

    applyGradeAndFinish(finalGrade, cw, ch);
    if (shotCreditEl) {
      const creditShot = (shotB && entryB && frameFloat >= (shotB.startFrame + shotA.endFrame) * 0.5) ? shotB : (shotA || shotB);
      const crText = (creditShot && creditShot.credit) || '';
      if (crText !== lastShotCredit) {
        lastShotCredit = crText;
        shotCreditEl.textContent = crText;
      }
    }
  }

  function updateUIAt(curPos) {
    if (!rootEl) return;

    const storyPos = Math.max(0, Math.min(2.9999, curPos));
    const chIdx = Math.min(2, Math.floor(storyPos));
    const chFrac = Math.max(0, Math.min(1, curPos - chIdx));
    const ch = CHAPTERS[chIdx];

    mountChapterSubtitle(chIdx);

    // Smooth era / altitude tabular numeral readout
    const eased = chFrac * chFrac * (3.0 - 2.0 * chFrac);
    const numVal = Math.round(ch.fromVal + (ch.toVal - ch.fromVal) * eased);
    counterNumEl.textContent = String(numVal);

    // Per-character ink-blur-to-clarity reveal (0.03..0.44) & soft exit dissolve (0.90..0.99)
    const totalChars = charSpans.length;
    const isExitingCh = chFrac > 0.90;
    const inProg = Math.max(0.06, Math.min(1, (chFrac + 0.02) / 0.40));
    const outProg = Math.max(0, Math.min(1, (chFrac - 0.90) / 0.09));
    for (let i = 0; i < totalChars; i++) {
      const charGate = (i + 0.5) / Math.max(1, totalChars);
      const sp = charSpans[i];
      if (isExitingCh && outProg > charGate * 0.75) {
        sp.classList.remove('wdi-vis');
        sp.classList.add('wdi-out');
      } else if (inProg >= charGate * 0.88) {
        sp.classList.add('wdi-vis');
        sp.classList.remove('wdi-out');
      } else {
        sp.classList.remove('wdi-vis', 'wdi-out');
      }
    }

    // 3-bar chapter progress indicators
    for (let i = 0; i < 3; i++) {
      const fillPct = curPos >= i + 1 ? 100 : (curPos <= i ? 0 : Math.min(100, (curPos - i) * 100));
      barFills[i].style.width = `${fillPct.toFixed(1)}%`;
      barItems[i].classList.toggle('wdi-cur', i === chIdx);
    }

    // Relax dark ink vignette smoothly as f325..f359 brightens into #b6c8d6 Song celadon dawn mist!
    if (vignetteEl) {
      const vigFade = curPos <= 2.74 ? 1.0 : Math.max(0.0, 1.0 - (curPos - 2.74) / 0.28);
      vignetteEl.style.opacity = String((vigFade * vigFade).toFixed(4));
    }

    // 3.0 -> 3.45 (~1.80s) Seamless Celadon-Mist Scale-Fade Handoff into Live 3D Mirror Pool!
    if (curPos >= DISSOLVE_START) {
      const h = Math.max(0, Math.min(1, (curPos - DISSOLVE_START) / (MAX_POS - DISSOLVE_START)));
      const smoothH = h * h * (3.0 - 2.0 * h);
      const fadeOut = 1.0 - smoothH;
      rootEl.classList.add('wdi-dissolving');
      rootEl.style.background = 'transparent';
      rootEl.style.opacity = String(fadeOut.toFixed(4));
      stageEl.style.transform = `scale(${(1.0 + smoothH * 0.075).toFixed(4)})`;
      hudEl.style.opacity = String(Math.max(0, 1.0 - smoothH * 2.4).toFixed(4));
    } else {
      rootEl.classList.remove('wdi-dissolving');
      rootEl.style.background = '';
      rootEl.style.opacity = '';
      stageEl.style.transform = 'scale(1)';
      const preHudFade = curPos <= 2.88 ? 1.0 : Math.max(0.18, 1.0 - ((curPos - 2.88) / 0.12) * 0.65);
      hudEl.style.opacity = String(preHudFade.toFixed(4));
    }
  }

  // --- Audio & Playback State ---
  const audio = createInterludeAudio();
  let active = false;
  let pos = 0.0;
  let target = 0.0;
  let rafId = 0;
  let lastTs = 0;
  let userPauseUntil = 0;
  let reveal3DFired = false;
  let completeFired = false;
  let touchY = 0;

  function handleWheel(e) {
    if (!active) return;
    e.preventDefault();
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= 480;
    dy = Math.max(-260, Math.min(260, dy));
    target = Math.max(0, Math.min(MAX_POS, target + dy * 0.00058));
    userPauseUntil = performance.now() + USER_PAUSE_MS;
    if (hintEl) hintEl.classList.add('wdi-dim');
  }

  function handleTouchStart(e) {
    if (!active || e.touches.length !== 1) return;
    touchY = e.touches[0].clientY;
  }

  function handleTouchMove(e) {
    if (!active || e.touches.length !== 1) return;
    e.preventDefault();
    const dy = touchY - e.touches[0].clientY;
    touchY = e.touches[0].clientY;
    target = Math.max(0, Math.min(MAX_POS, target + dy * 0.0024));
    userPauseUntil = performance.now() + USER_PAUSE_MS;
    if (hintEl) hintEl.classList.add('wdi-dim');
  }

  function handleKeyDown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      skip();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      target = Math.min(MAX_POS, target + 0.16);
      userPauseUntil = performance.now() + USER_PAUSE_MS;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      target = Math.max(0, target - 0.16);
      userPauseUntil = performance.now() + USER_PAUSE_MS;
    }
  }

  function attachListeners() {
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', resizeCanvas);
  }

  function detachListeners() {
    window.removeEventListener('wheel', handleWheel);
    window.removeEventListener('touchstart', handleTouchStart);
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', resizeCanvas);
  }

  function hideOverlayDOM() {
    if (!rootEl) return;
    rootEl.classList.remove('wdi-dissolving');
    rootEl.classList.remove('wdi-active');
    rootEl.style.background = '';
    rootEl.style.opacity = '';
    if (stageEl) stageEl.style.transform = 'scale(1)';
    if (hudEl) hudEl.style.opacity = '1';
    if (vignetteEl) vignetteEl.style.opacity = '1';
  }

  function scheduleMediaRelease() {
    if (cleanupTimer) clearTimeout(cleanupTimer);
    cleanupTimer = setTimeout(() => {
      cleanupTimer = 0;
      if (!active) releaseDecodedMedia();
    }, 700);
  }

  function finishInterlude(fadeSec = 0.5) {
    if (completeFired) return;
    completeFired = true;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    detachListeners();
    audio.stop(fadeSec);

    if (!reveal3DFired) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    hideOverlayDOM();
    scheduleMediaRelease();

    try { onComplete(); } catch (_) {}
  }

  function tick(ts) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);

    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    grainPhase = Math.floor(ts * 0.018);

    // Gentle auto-play unless paused by recent user wheel/touch/seek
    if (ts >= userPauseUntil) {
      const speed = target >= DISSOLVE_START ? AUTO_SPEED_HANDOFF : AUTO_SPEED_STORY;
      target = Math.min(MAX_POS, target + speed * dt);
    }

    const alpha = 1.0 - Math.exp(-DAMP_RATE * dt);
    pos += (target - pos) * alpha;
    if (Math.abs(target - pos) < 0.0004) pos = target;

    // Fire onReveal3D right when Chapter 3 begins its scale-fade dissolve (pos >= 3.0)
    if (!reveal3DFired && pos >= DISSOLVE_START) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    renderFrameAt(pos);
    updateUIAt(pos);
    audio.updateMix(pos);

    if (pos >= MAX_POS - 0.004) {
      finishInterlude(0.65);
    }
  }

  // --- Public API ---
  function play({ withSound = true } = {}) {
    ensureDOM();
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = 0;
    }
    preloadPass1();

    active = true;
    pos = 0.0;
    target = 0.0;
    lastTs = 0;
    userPauseUntil = 0;
    reveal3DFired = false;
    completeFired = false;
    renderedChapterIdx = -1;

    resizeCanvas();
    if (hintEl) hintEl.classList.remove('wdi-dim');

    entryVeilEl.classList.remove('wdi-instant', 'wdi-cleared');
    rootEl.classList.remove('wdi-dissolving');
    rootEl.style.background = '';
    rootEl.style.opacity = '';
    stageEl.style.transform = 'scale(1)';
    hudEl.style.opacity = '1';
    if (vignetteEl) vignetteEl.style.opacity = '1';
    rootEl.classList.add('wdi-active');
    requestAnimationFrame(() => {
      if (entryVeilEl && active) entryVeilEl.classList.add('wdi-cleared');
    });

    attachListeners();
    audio.start(withSound);
    syncSoundButton(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}

    renderFrameAt(0);
    updateUIAt(0);

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function skip() {
    if (!active && completeFired) return;
    finishInterlude(0.32);
  }

  function stop(fadeSec = 0.35) {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    detachListeners();
    audio.stop(fadeSec);
    hideOverlayDOM();
    scheduleMediaRelease();
  }

  function seek(nextPos) {
    ensureDOM();
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    userPauseUntil = performance.now() + 3000;

    if (entryVeilEl && clamped > 0.04) {
      entryVeilEl.classList.add('wdi-instant', 'wdi-cleared');
    }

    if (clamped >= DISSOLVE_START && !reveal3DFired && active) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    const lastShot = activeShots[activeShots.length - 1];
    const maxFrame = lastShot ? lastShot.endFrame : (timelineFrames - 1);
    const frameFloat = (Math.min(DISSOLVE_START, clamped) / DISSOLVE_START) * maxFrame;
    const hitIndices = findActiveShotIndices(frameFloat);
    const loads = hitIndices.map((idx) => loadShotMedia(activeShots[idx].src));

    renderFrameAt(pos);
    updateUIAt(pos);
    audio.updateMix(pos);

    Promise.all(loads).then(() => {
      if (active) {
        renderFrameAt(pos);
        updateUIAt(pos);
      }
    });
  }

  function syncSoundButton(on) {
    if (!soundBtnEl) return;
    soundBtnEl.classList.toggle('is-on', !!on);
    soundBtnEl.textContent = on ? '声景 · 开' : '声景 · 静';
    soundBtnEl.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function setSound(on) {
    audio.setSound(!!on);
    syncSoundButton(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}
  }

  function getState() {
    const storyPos = Math.max(0, Math.min(2.9999, pos));
    const totalShots = Math.max(1, activeShots.length);
    const loadedShots = countLoadedShots();
    return {
      active,
      mode: 'realtime-kenburns',
      pos: Number(pos.toFixed(4)),
      target: Number(target.toFixed(4)),
      chapterIdx: Math.min(2, Math.floor(storyPos)),
      bitmapCacheSize: mediaCache.size,
      loadedShots,
      totalShots,
      loadedFrames: Math.round((loadedShots / totalShots) * VIRTUAL_HEAD_FRAMES),
      headReady: isHeadReady(),
      soundOn: audio.isSoundOn()
    };
  }

  return {
    preloadPass1,
    play,
    skip,
    stop,
    seek,
    setSound,
    getState
  };
}
