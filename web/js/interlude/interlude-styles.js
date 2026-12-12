/**
 * WudangInterlude — Scoped Overlay Styles, DOM Template Builder & Spatial Web Audio Adapter
 */

import { wudangAudio, PENTATONIC_RATES } from '../v7-audio-engine.js?v=7';
import { CHAPTERS, DISSOLVE_START, MAX_POS, clamp01 } from './interlude-config.js?v=1';

let stylesInjected = false;

export function injectInterludeStyles() {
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
      padding: calc(22px + env(safe-area-inset-top, 0px)) max(clamp(20px, 3.2vw, 44px), calc(16px + env(safe-area-inset-right, 0px))) calc(clamp(22px, 3.2vh, 36px) + env(safe-area-inset-bottom, 0px)) max(clamp(20px, 3.2vw, 44px), calc(16px + env(safe-area-inset-left, 0px)));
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
      width: 100%;
      transform: scaleX(0);
      transform-origin: left center;
      background: linear-gradient(90deg, #8C2D23 0%, #D4AF6A 100%);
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
      -webkit-backdrop-filter: blur(6px);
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
      .wdi-top { gap: 12px; align-items: flex-start; }
      .wdi-brand { min-width: 0; }
      .wdi-ch-pill { display: none; }
      .wdi-counter-box { flex-shrink: 0; max-width: 52vw; }
      .wdi-counter-num { font-size: clamp(34px, 9.5vw, 52px); }
      .wdi-counter-suffix { font-size: clamp(13px, 3.4vw, 18px); letter-spacing: 1.5px; }
      .wdi-counter-kicker { font-size: 10px; letter-spacing: 1.4px; }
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

export function createInterludeRootDOM() {
  injectInterludeStyles();
  const rootEl = document.createElement('div');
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

  const canvasEl = rootEl.querySelector('.wdi-canvas');
  return {
    rootEl,
    stageEl: rootEl.querySelector('.wdi-stage'),
    canvasEl,
    vignetteEl: rootEl.querySelector('.wdi-vignette'),
    ctx2d: canvasEl.getContext('2d', { alpha: false }),
    entryVeilEl: rootEl.querySelector('.wdi-entry-veil'),
    hudEl: rootEl.querySelector('.wdi-hud'),
    counterNumEl: rootEl.querySelector('.wdi-counter-num'),
    counterSuffixEl: rootEl.querySelector('.wdi-counter-suffix'),
    counterKickerEl: rootEl.querySelector('.wdi-counter-kicker'),
    storyTagEl: rootEl.querySelector('.wdi-story-tag'),
    subtitleEl: rootEl.querySelector('.wdi-subtitle'),
    shotCreditEl: rootEl.querySelector('.wdi-shot-credit'),
    soundBtnEl: rootEl.querySelector('.wdi-btn-sound'),
    skipBtnEl: rootEl.querySelector('.wdi-btn-skip'),
    hintEl: rootEl.querySelector('.wdi-hint'),
    barItems: Array.from(rootEl.querySelectorAll('.wdi-bar-item')),
    barFills: Array.from(rootEl.querySelectorAll('.wdi-bar-fill'))
  };
}

/**
 * Unified Spatial Web Audio Adapter for WudangInterlude
 * Shares the single global AudioContext, 3.2s Mountain/Hall IR reverb, and
 * continuous mountain stream with v7-opening.js & v7-epilogue.js so the
 * Prologue -> Act 1 dissolve never drops a single audio frame.
 */
export function createInterludeAudio() {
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

export function createGrainPattern(ctx2d) {
  if (!ctx2d || typeof document === 'undefined' || typeof ctx2d.createPattern !== 'function') return null;
  try {
    const tile = document.createElement('canvas');
    tile.width = 128;
    tile.height = 128;
    const gctx = tile.getContext('2d');
    if (!gctx || typeof gctx.createImageData !== 'function') return null;
    const imgData = gctx.createImageData(128, 128);
    const data = imgData.data;
    let seed = 14122026;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
    gctx.putImageData(imgData, 0, 0);
    return ctx2d.createPattern(tile, 'repeat');
  } catch (_) {
    return null;
  }
}

export function createCanvasGradients(ctx2d, cw, ch) {
  const maxDim = Math.max(cw, ch, 1);
  let vignetteGrad = null;
  let topSkyGrad = null;
  let celadonGrad = null;

  if (typeof ctx2d.createRadialGradient === 'function') {
    const vg = ctx2d.createRadialGradient(cw * 0.52, ch * 0.48, maxDim * 0.24, cw * 0.50, ch * 0.50, maxDim * 0.78);
    vg.addColorStop(0.0, 'rgba(14, 18, 24, 0)');
    vg.addColorStop(0.55, 'rgba(14, 18, 24, 0.14)');
    vg.addColorStop(0.84, 'rgba(12, 16, 22, 0.42)');
    vg.addColorStop(1.0, 'rgba(10, 13, 18, 0.72)');
    vignetteGrad = vg;
  }

  if (typeof ctx2d.createLinearGradient === 'function') {
    const tg = ctx2d.createLinearGradient(0, 0, 0, ch * 0.52);
    tg.addColorStop(0.0, 'rgba(20, 25, 32, 0.88)');
    tg.addColorStop(0.65, 'rgba(20, 25, 32, 0.24)');
    tg.addColorStop(1.0, 'rgba(20, 25, 32, 0)');
    topSkyGrad = tg;

    const cg = ctx2d.createLinearGradient(0, 0, 0, ch);
    cg.addColorStop(0.0, '#c0ced8');
    cg.addColorStop(0.48, '#b6c8d6');
    cg.addColorStop(1.0, '#a0b4c4');
    celadonGrad = cg;
  }

  return { vignetteGrad, topSkyGrad, celadonGrad };
}

export function applyGradeAndFinish(ctx2d, grade, cw, ch, { topSkyGrad, celadonGrad, vignetteGrad, grainPattern, grainPhase }) {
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
  if (grade.topSkyA > 0.005 && topSkyGrad) {
    ctx2d.globalAlpha = clamp01(grade.topSkyA);
    ctx2d.fillStyle = topSkyGrad;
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
  if (grade.celadonA > 0.005 && celadonGrad) {
    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = clamp01(grade.celadonA);
    ctx2d.fillStyle = celadonGrad;
    ctx2d.fillRect(0, 0, cw, ch);
  }

  // 6. Smooth cached radial dark vignette (relaxes automatically during celadon handoff)
  if (grade.vigA > 0.01 && vignetteGrad) {
    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = clamp01(grade.vigA);
    ctx2d.fillStyle = vignetteGrad;
    ctx2d.fillRect(0, 0, cw, ch);
  }

  // 7. Subtle low-cost tiled micro-grain (~18Hz stepped offset, zero per-frame allocations)
  const grainA = 0.026 * (1.0 - clamp01(grade.celadonA) * 0.72);
  if (grainPattern && grainA > 0.004) {
    const gx = (grainPhase * 37) & 127;
    const gy = (grainPhase * 59) & 127;
    ctx2d.save();
    ctx2d.globalCompositeOperation = 'overlay';
    if (ctx2d.globalCompositeOperation !== 'overlay') ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = grainA;
    ctx2d.translate(-gx, -gy);
    ctx2d.fillStyle = grainPattern;
    ctx2d.fillRect(gx, gy, cw + 128, ch + 128);
    ctx2d.restore();
  }

  ctx2d.globalCompositeOperation = 'source-over';
  ctx2d.globalAlpha = 1.0;
}
