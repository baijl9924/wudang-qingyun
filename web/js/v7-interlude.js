/**
 * WudangInterlude — Standalone 3-Chapter Mixed-Cut Prologue Engine (V7)
 * 100% Original Code · Zero AI Assets · Strict <=16 ImageBitmap LRU Cache
 *
 * Palette Iron Law:
 *   墨黛 #141920 | 云宣 #F6F1E7 | 朱墙 #8C2D23 | 鎏金 #D4AF6A
 */

const CHAPTERS = [
  {
    idx: 0,
    tag: '壹 · 敕建',
    kicker: '世界文化遗产基因 · 明永乐敕建',
    fromVal: 1412,
    toVal: 1424,
    suffix: '年',
    text: '明永乐十年，三十万工匠依山就势敕建九宫八观。六百年后，这片世界文化遗产正以数字孪生与数智文旅重新醒来。'
  },
  {
    idx: 1,
    tag: '贰 · 太极',
    kicker: '祈福胜地 · 太极武当 · 海拔递升',
    fromVal: 720,
    toVal: 1050,
    suffix: 'M',
    text: '循太子坡九曲红墙与紫霄非遗道乐入山，过南岩峭壁与山间清茶，在动静刚柔间感受太极武当的当代康养气韵。'
  },
  {
    idx: 2,
    tag: '叁 · 启程',
    kicker: '迈向世界级文化旅游目的地',
    fromVal: 1412,
    toVal: 2026,
    suffix: '年',
    text: '从六百年破晓金顶到「神武峡」文旅主轴与山下《武当一梦》新场景——此刻，自太子坡启步，云游真山真水。'
  }
];

const AUDIO_CORE_SOURCES = {
  theme: '/soundtrack/oss_prologue_meditation01_62s.mp3?v=1',
  stream: '/opening_candidates/audio_lite/stream_lite.mp3',
  bell: '/opening_candidates/audio_lite/bell_lite.mp3'
};

const AUDIO_DEFERRED_SOURCES = {
  wind: '/opening_candidates/audio_lite/wind_lite.mp3',
  chime: '/opening_candidates/audio_lite/chime_lite.mp3'
};

const MAX_POS = 3.45;
const DISSOLVE_START = 3.0;
const AUTO_SPEED_STORY = 3.0 / 34.5; // ~34.5s across 3 chapters (~11.5s/chapter, calm unhurried pace)
const AUTO_SPEED_HANDOFF = 0.25;     // ~1.80s silky celadon-mist scale-fade handoff into live 3D!
const DAMP_RATE = 4.6;
const USER_PAUSE_MS = 1800;
const MAX_BITMAP_CACHE = 16;
const HEAD_CONTINUOUS_COUNT = 48;    // f000..f047 consecutive opening frames
const HEAD_PREDECODE_COUNT = 10;     // f000..f009 pre-decoded into LRU ImageBitmap cache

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
      font-family: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif;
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
        radial-gradient(ellipse 76% 74% at 52% 48%, rgba(20, 25, 32, 0) 44%, rgba(14, 18, 24, 0.56) 84%, rgba(10, 13, 18, 0.84) 100%),
        linear-gradient(90deg, rgba(16, 20, 26, 0.66) 0%, rgba(16, 20, 26, 0.24) 42%, rgba(16, 20, 26, 0.04) 72%, rgba(16, 20, 26, 0.30) 100%),
        linear-gradient(180deg, rgba(14, 18, 24, 0.42) 0%, rgba(14, 18, 24, 0) 24%, rgba(14, 18, 24, 0) 74%, rgba(14, 18, 24, 0.72) 100%);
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
      padding: clamp(22px, 3.4vw, 44px);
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
      gap: 12px;
    }
    .wdi-seal {
      width: 30px;
      height: 30px;
      border-radius: 4px;
      background: #8C2D23;
      border: 1px solid rgba(246, 241, 231, 0.78);
      display: grid;
      place-items: center;
      font-size: 14px;
      font-weight: 700;
      color: #F6F1E7;
      box-shadow: 0 4px 16px rgba(140, 45, 35, 0.42);
    }
    .wdi-brand-text {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .wdi-brand-title {
      font-size: 14px;
      letter-spacing: 3.5px;
      color: #F6F1E7;
      text-shadow: 0 2px 12px rgba(10, 14, 19, 0.85);
    }
    .wdi-ch-pill {
      font-size: 11.5px;
      letter-spacing: 3px;
      color: #D4AF6A;
      font-family: "Noto Sans SC", system-ui, sans-serif;
    }

    /* Top-Right Large Italic Tabular Era / Altitude Readout */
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
      font-family: "Noto Serif SC", Georgia, "Times New Roman", serif;
      font-style: italic;
      font-weight: 300;
      font-variant-numeric: tabular-nums;
      font-size: clamp(54px, 7.2vw, 108px);
      letter-spacing: -0.02em;
      color: #F6F1E7;
      text-shadow: 0 8px 34px rgba(10, 14, 19, 0.76);
    }
    .wdi-counter-suffix {
      font-size: clamp(16px, 2vw, 24px);
      font-style: italic;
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

    /* Bottom Bar: 3-Bar Progress + Scroll Hint + Sound / Skip Controls */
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
      font-family: "Noto Serif SC", serif;
      transition: color 0.35s ease;
    }
    .wdi-bar-item:hover,
    .wdi-bar-item.wdi-cur {
      color: #F6F1E7;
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
      opacity: 0.32;
    }

    .wdi-controls {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 10px;
      pointer-events: auto;
    }
    .wdi-btn {
      background: rgba(20, 25, 32, 0.78);
      border: 1px solid rgba(246, 241, 231, 0.28);
      color: #F6F1E7;
      font-family: "Noto Sans SC", system-ui, sans-serif;
      font-size: 12px;
      letter-spacing: 2px;
      padding: 8px 15px;
      border-radius: 999px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      transition: border-color 0.35s ease, background 0.35s ease, color 0.35s ease;
    }
    .wdi-btn:hover {
      border-color: #D4AF6A;
      background: rgba(20, 25, 32, 0.82);
    }
    .wdi-btn-skip {
      border-color: rgba(212, 175, 106, 0.45);
      color: #F6F1E7;
    }
    .wdi-btn-skip:hover {
      border-color: #D4AF6A;
      background: rgba(140, 45, 35, 0.42);
    }
    .wdi-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #D4AF6A;
      transition: opacity 0.3s ease, background 0.3s ease;
    }
    .wdi-btn.wdi-muted .wdi-dot {
      background: rgba(246, 241, 231, 0.35);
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
 * Dedicated 3-Chapter Minimalist Neo-Classical Web Audio Soundscape for WudangInterlude
 * Plan A Master: 03 Misty Mountain Stillness (solo cello + sparse guqin + Eastern bowed strings)
 * Stage 1 (immediate): theme (728 KB) + stream + bell (~960 KB total, zero frame contention!)
 * Stage 2 (+2.6s deferred): pine wind + bronze singing bowl chime
 */
function createInterludeAudio() {
  let ctx = null;
  let masterGain = null;
  let soundOn = true;
  let running = false;
  let buffers = {};
  let coreLoadPromise = null;
  let deferredLoadPromise = null;
  let deferredTimer = 0;
  let loops = {};
  let lastChIdx = -1;
  let lastPos = 0;
  let ch0BellPlayed = false;
  let ch2BellPlayed = false;

  function loadGroup(sourceMap) {
    if (!ctx) return Promise.resolve();
    return Promise.all(
      Object.entries(sourceMap).map(async ([key, url]) => {
        if (buffers[key]) return;
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          buffers[key] = await ctx.decodeAudioData(arr);
        } catch (_) {
          // Graceful silence if a track fails to decode
        }
      })
    );
  }

  function ensureCoreBuffers() {
    if (!ctx) return Promise.resolve();
    if (!coreLoadPromise) coreLoadPromise = loadGroup(AUDIO_CORE_SOURCES);
    return coreLoadPromise;
  }

  function ensureDeferredBuffers() {
    if (!ctx) return Promise.resolve();
    if (!deferredLoadPromise) {
      deferredLoadPromise = loadGroup(AUDIO_DEFERRED_SOURCES).then(() => {
        if (!running) return;
        startLoop('wind', 0.0001);
        updateMix(lastPos);
      });
    }
    return deferredLoadPromise;
  }

  function startLoop(key, initGain = 0.0001) {
    if (!ctx || !masterGain || !buffers[key] || loops[key]) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffers[key];
      src.loop = true;
      const g = ctx.createGain();
      g.gain.setValueAtTime(initGain, ctx.currentTime);
      if (key === 'stream') {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 2200;
        src.connect(lpf);
        lpf.connect(g);
      } else {
        src.connect(g);
      }
      g.connect(masterGain);
      src.start(0);
      loops[key] = { src, gain: g };
    } catch (_) {}
  }

  function playOneShot(key, vol = 0.35, playbackRate = 1.0) {
    if (!ctx || !masterGain || !soundOn || !running || !buffers[key]) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffers[key];
      src.playbackRate.value = playbackRate;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, ctx.currentTime);
      src.connect(g);
      g.connect(masterGain);
      src.start(0);
    } catch (_) {}
  }

  async function start(withSound = true) {
    soundOn = !!withSound;
    running = true;
    lastChIdx = -1;
    lastPos = 0;
    ch0BellPlayed = false;
    ch2BellPlayed = false;
    if (deferredTimer) {
      clearTimeout(deferredTimer);
      deferredTimer = 0;
    }

    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      if (!ctx) {
        ctx = new AC();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const targetMaster = soundOn ? 0.62 : 0.0001;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(targetMaster, ctx.currentTime, 0.45);

      // Stage 1: Feather-light L1 Sunlit Mirror Pool + whisper stream + delicate crystal chime
      await ensureCoreBuffers();
      if (!running) return;

      startLoop('theme', 0.64);
      startLoop('stream', 0.08);
      if (buffers.wind) startLoop('wind', 0.03);

      if (!ch0BellPlayed) {
        ch0BellPlayed = true;
        playOneShot('bell', 0.13, 1.12);
      }

      // Stage 2: Defer pine wind + singing bowl chime by 2.6s so HTTP/1.1 slots never block opening frames!
      if (!deferredLoadPromise) {
        deferredTimer = setTimeout(() => {
          deferredTimer = 0;
          if (running) ensureDeferredBuffers();
        }, 2600);
      }
    } catch (_) {}
  }

  function updateMix(pos) {
    lastPos = pos;
    if (!ctx || !masterGain || !running) return;
    const now = ctx.currentTime;
    const chIdx = pos < 1.0 ? 0 : (pos < 2.0 ? 1 : 2);

    // If user jumps ahead into Ch2/Ch3 before the 2.6s defer window, pull Stage 2 tracks immediately
    if (pos >= 0.85 && !deferredLoadPromise) {
      if (deferredTimer) {
        clearTimeout(deferredTimer);
        deferredTimer = 0;
      }
      ensureDeferredBuffers();
    }

    // Weightless Monet-100 airy crossfade weights (zero heaviness, zero fatigue!)
    const p = Math.max(0, Math.min(MAX_POS, pos));
    let wTheme = 0.64;
    let wStream = 0.02;
    let wWind = 0.04;

    if (p < 1.0) {
      // Ch1 壹·敕建: Crystalline sunlit water-droplet harmonics + whisper stream
      wTheme = 0.64;
      wStream = 0.08 * (1.0 - p * 0.50);
      wWind = 0.03 + p * 0.03;
    } else if (p < 2.0) {
      // Ch2 贰·太极: Airy floating mist + gentle mountain breeze
      const f = p - 1.0;
      wTheme = 0.66;
      wStream = 0.04 * (1.0 - f * 0.75);
      wWind = 0.06 + f * 0.06;
    } else {
      // Ch3 叁·启程: Seamless crystalline handoff into Act 1 Sunlit Mirror Pool
      const f = Math.min(1.0, p - 2.0);
      const handoffFade = p > DISSOLVE_START
        ? Math.max(0.0001, 1.0 - (p - DISSOLVE_START) / (MAX_POS - DISSOLVE_START))
        : 1.0;
      wTheme = (0.64 - f * 0.04) * handoffFade;
      wStream = 0.01 * handoffFade;
      wWind = (0.12 - f * 0.05) * handoffFade;
    }

    if (loops.theme) loops.theme.gain.gain.setTargetAtTime(Math.max(0.0001, wTheme), now, 0.35);
    if (loops.stream) loops.stream.gain.gain.setTargetAtTime(Math.max(0.0001, wStream), now, 0.35);
    if (loops.wind) loops.wind.gain.gain.setTargetAtTime(Math.max(0.0001, wWind), now, 0.35);

    // Ultra-delicate bright crystal chimes on chapter shifts (never heavy!)
    if (lastChIdx !== -1 && chIdx !== lastChIdx) {
      if (chIdx === 1) {
        playOneShot('chime', 0.14, 1.08);
      } else if (chIdx === 2 && !ch2BellPlayed) {
        ch2BellPlayed = true;
        playOneShot('bell', 0.16, 1.05);
      }
    }
    lastChIdx = chIdx;
  }

  function setSound(on) {
    soundOn = !!on;
    if (!ctx || !masterGain) return;
    if (soundOn && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    masterGain.gain.cancelScheduledValues(ctx.currentTime);
    masterGain.gain.setTargetAtTime(soundOn && running ? 0.62 : 0.0001, ctx.currentTime, 0.25);
  }

  function stop(fadeSec = 0.45) {
    running = false;
    if (deferredTimer) {
      clearTimeout(deferredTimer);
      deferredTimer = 0;
    }
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, Math.max(0.06, fadeSec * 0.35));
    } catch (_) {}

    const activeLoops = loops;
    loops = {};
    setTimeout(() => {
      for (const item of Object.values(activeLoops)) {
        try { item.src.stop(); } catch (_) {}
        try { item.src.disconnect(); } catch (_) {}
        try { item.gain.disconnect(); } catch (_) {}
      }
    }, Math.round(fadeSec * 1000) + 120);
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
  frameUrl = (idx) => `/real_v7/prologue_mix/f${String(idx).padStart(3, '0')}.webp`,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {}
} = {}) {
  const totalFrames = Math.max(3, frameCount);
  const headCount = Math.min(HEAD_CONTINUOUS_COUNT, totalFrames);
  const predecodeCount = Math.min(HEAD_PREDECODE_COUNT, totalFrames);

  // --- Frame Blob Store + Strict <= 16 ImageBitmap LRU Cache ---
  const blobPool = new Map();       // idx -> Blob (compressed ~20-24KB each)
  const fetchingMap = new Map();    // idx -> Promise<Blob|null> in-flight over HTTP
  const bitmapCache = new Map();    // idx -> ImageBitmap (STRICT <= 16, LRU ordered!)
  const decodingMap = new Map();    // idx -> Promise<ImageBitmap|null> in-flight
  let headPromise = null;
  let headWarmed = false;
  let pass1Promise = null;
  let warmingPass1 = false;
  let pass2Started = false;
  let lastDrawnIdx = -1;

  function isHeadReady() {
    if (!headWarmed) return false;
    for (let i = 0; i < headCount; i++) {
      if (!blobPool.has(i)) return false;
    }
    return true;
  }

  function touchBitmap(idx) {
    if (!bitmapCache.has(idx)) return null;
    const bmp = bitmapCache.get(idx);
    bitmapCache.delete(idx);
    bitmapCache.set(idx, bmp);
    return bmp;
  }

  function putBitmap(idx, bmp) {
    if (!bmp) return;
    if (bitmapCache.has(idx)) {
      const prev = bitmapCache.get(idx);
      bitmapCache.delete(idx);
      if (prev && prev !== bmp && typeof prev.close === 'function') {
        try { prev.close(); } catch (_) {}
      }
    }
    // Strictly enforce MAX_BITMAP_CACHE (16) by evicting LRU and calling .close()!
    while (bitmapCache.size >= MAX_BITMAP_CACHE) {
      const oldestKey = bitmapCache.keys().next().value;
      const oldestBmp = bitmapCache.get(oldestKey);
      bitmapCache.delete(oldestKey);
      if (oldestBmp && typeof oldestBmp.close === 'function') {
        try { oldestBmp.close(); } catch (_) {}
      }
    }
    bitmapCache.set(idx, bmp);
  }

  function clearBitmapCache() {
    for (const bmp of bitmapCache.values()) {
      if (bmp && typeof bmp.close === 'function') {
        try { bmp.close(); } catch (_) {}
      }
    }
    bitmapCache.clear();
    lastDrawnIdx = -1;
  }

  function fetchFrameBlob(idx) {
    if (idx < 0 || idx >= totalFrames) return Promise.resolve(null);
    if (blobPool.has(idx)) return Promise.resolve(blobPool.get(idx));
    if (fetchingMap.has(idx)) return fetchingMap.get(idx);
    const p = (async () => {
      try {
        const resp = await fetch(frameUrl(idx));
        if (!resp.ok) return null;
        const blob = await resp.blob();
        blobPool.set(idx, blob);
        return blob;
      } catch (_) {
        return null;
      } finally {
        fetchingMap.delete(idx);
      }
    })();
    fetchingMap.set(idx, p);
    return p;
  }

  function decodeFrame(idx) {
    if (idx < 0 || idx >= totalFrames) return Promise.resolve(null);
    if (bitmapCache.has(idx)) return Promise.resolve(touchBitmap(idx));
    if (decodingMap.has(idx)) return decodingMap.get(idx);

    const p = (async () => {
      let blob = blobPool.get(idx);
      if (!blob) {
        blob = await fetchFrameBlob(idx);
        if (!blob) return null;
      }
      try {
        const bmp = await createImageBitmap(blob);
        if (!active && !warmingPass1) {
          if (typeof bmp.close === 'function') bmp.close();
          return null;
        }
        putBitmap(idx, bmp);
        return bmp;
      } catch (_) {
        return null;
      } finally {
        decodingMap.delete(idx);
      }
    })();
    decodingMap.set(idx, p);
    return p;
  }

  async function runQueue(indices, concurrency = 6, shouldStop = null) {
    let cursor = 0;
    const worker = async () => {
      while (cursor < indices.length) {
        if (shouldStop && shouldStop()) return;
        const idx = indices[cursor++];
        if (!blobPool.has(idx)) {
          await fetchFrameBlob(idx);
        }
      }
    };
    const workers = [];
    const n = Math.min(concurrency, indices.length);
    for (let i = 0; i < n; i++) workers.push(worker());
    await Promise.all(workers);
  }

  function preloadPass1() {
    if (pass1Promise) return pass1Promise;

    // Phase 1A: Continuous f000..f047 FIRST (first 4.6s 100% skip-free!)
    const headIndices = [];
    for (let i = 0; i < headCount; i++) headIndices.push(i);

    // Phase 1B: Skip-4 backbone for f048..f359 (yields cleanly once playhead-sequential Pass 2 takes over)
    const backboneIndices = [];
    for (let i = headCount; i < totalFrames; i += 4) backboneIndices.push(i);
    if (totalFrames > headCount && backboneIndices[backboneIndices.length - 1] !== totalFrames - 1) {
      backboneIndices.push(totalFrames - 1);
    }

    headPromise = (async () => {
      await runQueue(headIndices, 6);
      // Pre-decode f000..f009 into LRU ImageBitmap cache (reverse order so f000 is MRU!)
      warmingPass1 = true;
      try {
        for (let i = predecodeCount - 1; i >= 0; i--) {
          await decodeFrame(i);
        }
      } finally {
        warmingPass1 = false;
        headWarmed = true;
      }
    })();

    pass1Promise = headPromise.then(() => runQueue(backboneIndices, 4, () => pass2Started));
    return pass1Promise;
  }

  function startPass2Infill() {
    if (pass2Started) return;
    pass2Started = true;
    // Playhead-sequential infill: fills f048, f049, f050... in forward order right ahead of playhead!
    (async () => {
      if (headPromise) await headPromise;
      const nextMissingFrom = (startIdx) => {
        for (let i = startIdx; i < totalFrames; i++) {
          if (!blobPool.has(i) && !fetchingMap.has(i)) return i;
        }
        for (let i = headCount; i < startIdx; i++) {
          if (!blobPool.has(i) && !fetchingMap.has(i)) return i;
        }
        return -1;
      };
      const worker = async () => {
        while (true) {
          const playheadIdx = Math.min(
            totalFrames - 1,
            Math.max(headCount, Math.floor((Math.min(DISSOLVE_START, pos) / DISSOLVE_START) * (totalFrames - 1)))
          );
          const idx = nextMissingFrom(playheadIdx);
          if (idx === -1) break;
          await fetchFrameBlob(idx);
        }
      };
      const workers = [];
      for (let w = 0; w < 4; w++) workers.push(worker());
      await Promise.all(workers);
    })();
  }

  function getNearestBitmap(targetIdx) {
    if (bitmapCache.has(targetIdx)) return touchBitmap(targetIdx);
    // Search outward in LRU cache for closest decoded frame (zero black flicker!)
    let bestKey = -1;
    let bestDist = Infinity;
    for (const k of bitmapCache.keys()) {
      const d = Math.abs(k - targetIdx);
      if (d < bestDist) {
        bestDist = d;
        bestKey = k;
      }
    }
    if (bestKey !== -1) return touchBitmap(bestKey);
    return null;
  }

  // --- DOM Construction (Lazy-mounted once on first play/seek) ---
  let rootEl = null;
  let stageEl = null;
  let canvasEl = null;
  let vignetteEl = null;
  let ctx2d = null;
  let entryVeilEl = null;
  let hudEl = null;
  let chPillEl = null;
  let counterNumEl = null;
  let counterSuffixEl = null;
  let counterKickerEl = null;
  let storyTagEl = null;
  let subtitleEl = null;
  let hintEl = null;
  let soundBtnEl = null;
  let soundLabelEl = null;
  let barItems = [];
  let barFills = [];
  let charSpans = [];
  let renderedChapterIdx = -1;

  function ensureDOM() {
    if (rootEl || typeof document === 'undefined') return;
    injectInterludeStyles();

    rootEl = document.createElement('div');
    rootEl.className = 'wdi-root';
    rootEl.id = 'wudangInterlude';
    rootEl.setAttribute('role', 'region');
    rootEl.setAttribute('aria-label', '武当三章混剪序幕');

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
              <div class="wdi-ch-pill">壹 · 敕建</div>
            </div>
          </div>
          <div class="wdi-counter-box">
            <div class="wdi-counter-row">
              <span class="wdi-counter-num">1412</span>
              <span class="wdi-counter-suffix">年</span>
            </div>
            <div class="wdi-counter-kicker">明永乐敕建纪年</div>
          </div>
        </div>
        <div class="wdi-mid">
          <div class="wdi-story-block">
            <div class="wdi-story-tag">壹 · 敕建</div>
            <p class="wdi-subtitle"></p>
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
            <button type="button" class="wdi-btn wdi-btn-sound">
              <span class="wdi-dot"></span>
              <span class="wdi-sound-label">声景 · 开</span>
            </button>
            <button type="button" class="wdi-btn wdi-btn-skip">跳过序幕 (Skip)</button>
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
    chPillEl = rootEl.querySelector('.wdi-ch-pill');
    counterNumEl = rootEl.querySelector('.wdi-counter-num');
    counterSuffixEl = rootEl.querySelector('.wdi-counter-suffix');
    counterKickerEl = rootEl.querySelector('.wdi-counter-kicker');
    storyTagEl = rootEl.querySelector('.wdi-story-tag');
    subtitleEl = rootEl.querySelector('.wdi-subtitle');
    hintEl = rootEl.querySelector('.wdi-hint');
    soundBtnEl = rootEl.querySelector('.wdi-btn-sound');
    soundLabelEl = rootEl.querySelector('.wdi-sound-label');
    barItems = Array.from(rootEl.querySelectorAll('.wdi-bar-item'));
    barFills = Array.from(rootEl.querySelectorAll('.wdi-bar-fill'));

    barItems.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ch = Number(btn.dataset.ch) || 0;
        seek(ch + 0.06);
      });
    });

    soundBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      setSound(!audio.isSoundOn());
    });

    rootEl.querySelector('.wdi-btn-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      skip();
    });

    resizeCanvas();
  }

  function resizeCanvas() {
    if (!canvasEl || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (canvasEl.width !== w || canvasEl.height !== h) {
      canvasEl.width = w;
      canvasEl.height = h;
    }
  }

  function mountChapterSubtitle(chIdx) {
    if (!subtitleEl || renderedChapterIdx === chIdx) return;
    renderedChapterIdx = chIdx;
    const ch = CHAPTERS[chIdx] || CHAPTERS[0];
    chPillEl.textContent = ch.tag;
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

  function drawCoverBitmap(bmp, alpha = 1.0, scaleBoost = 1.015) {
    if (!ctx2d || !canvasEl || !bmp) return;
    const cw = canvasEl.width;
    const ch = canvasEl.height;
    const iw = bmp.width || 1280;
    const ih = bmp.height || 720;
    const scale = Math.max(cw / iw, ch / ih) * scaleBoost;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    ctx2d.globalAlpha = alpha;
    ctx2d.drawImage(bmp, dx, dy, dw, dh);
  }

  function renderFrameAt(curPos) {
    if (!ctx2d || !canvasEl) return;

    const clampedStory = Math.max(0, Math.min(DISSOLVE_START, curPos));
    const floatFrame = (clampedStory / DISSOLVE_START) * (totalFrames - 1);
    const idxA = Math.min(totalFrames - 1, Math.floor(floatFrame));
    const idxB = Math.min(totalFrames - 1, idxA + 1);
    const frac = floatFrame - idxA;

    // Schedule decoding for playhead + smooth 3-frame lookahead without thrashing the 16-slot LRU
    decodeFrame(idxA);
    if (idxB !== idxA) decodeFrame(idxB);
    if (idxA + 2 < totalFrames) decodeFrame(idxA + 2);
    if (idxA + 3 < totalFrames) decodeFrame(idxA + 3);

    const bmpA = getNearestBitmap(idxA);
    const bmpB = bitmapCache.has(idxB) && idxB !== idxA ? touchBitmap(idxB) : null;

    ctx2d.globalAlpha = 1.0;
    if (!bmpA) {
      ctx2d.fillStyle = '#141920';
      ctx2d.fillRect(0, 0, canvasEl.width, canvasEl.height);
      return;
    }

    const chFrac = clampedStory - Math.floor(Math.min(2.9999, clampedStory));
    const subtleBreath = 1.015 + 0.018 * Math.sin(chFrac * Math.PI);

    drawCoverBitmap(bmpA, 1.0, subtleBreath);
    if (bmpB && frac > 0.01 && bmpB !== bmpA) {
      drawCoverBitmap(bmpB, frac, subtleBreath);
    }
    ctx2d.globalAlpha = 1.0;
    lastDrawnIdx = idxA;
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
    const inProg = Math.max(0, Math.min(1, (chFrac - 0.02) / 0.42));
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
      // Gently begin softening HUD right as the dawn celadon mist blooms (2.88 -> 3.0)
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

  function syncSoundButton() {
    if (!soundBtnEl || !soundLabelEl) return;
    const on = audio.isSoundOn();
    soundBtnEl.classList.toggle('wdi-muted', !on);
    soundLabelEl.textContent = on ? '声景 · 开' : '声景 · 静';
  }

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

    if (rootEl) {
      rootEl.classList.remove('wdi-dissolving');
      rootEl.classList.remove('wdi-active');
      rootEl.style.background = '';
      rootEl.style.opacity = '';
      stageEl.style.transform = 'scale(1)';
      hudEl.style.opacity = '1';
      if (vignetteEl) vignetteEl.style.opacity = '1';
    }

    // Release BOTH ImageBitmaps (GPU/RAM) AND 360-frame Blob pool (~8.4 MB heap) once overlay is dismissed;
    // explicit replay reloads quickly from browser HTTP disk cache!
    setTimeout(() => {
      if (!active) {
        clearBitmapCache();
        blobPool.clear();
        fetchingMap.clear();
        pass1Promise = null;
        headPromise = null;
        pass2Started = false;
        headWarmed = false;
      }
    }, 700);

    try { onComplete(); } catch (_) {}
  }

  function tick(ts) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);

    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;

    // Gentle auto-play unless paused by recent user wheel/touch/seek
    if (ts >= userPauseUntil) {
      const speed = target >= DISSOLVE_START ? AUTO_SPEED_HANDOFF : AUTO_SPEED_STORY;
      target = Math.min(MAX_POS, target + speed * dt);
    }

    // Slow exponential damping (damp = 5.2, zero overshoot!)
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
    preloadPass1();
    startPass2Infill();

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

    // Reset & trigger 2.0s entry mist-clearing veil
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
    syncSoundButton();
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}

    renderFrameAt(0);
    updateUIAt(0);
    // Warm opening frames on replay if bitmap cache was previously cleared
    if (bitmapCache.size < 6) {
      for (let i = Math.min(5, totalFrames - 1); i >= 0; i--) {
        if (blobPool.has(i)) decodeFrame(i);
      }
    }
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function skip() {
    if (!active && completeFired) return;
    finishInterlude(0.32);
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

    // Priority fetch + decode target frame & immediate neighbor so seek paints crisply!
    const clampedStory = Math.max(0, Math.min(DISSOLVE_START, clamped));
    const idxA = Math.min(totalFrames - 1, Math.floor((clampedStory / DISSOLVE_START) * (totalFrames - 1)));
    const idxB = Math.min(totalFrames - 1, idxA + 1);

    renderFrameAt(pos);
    updateUIAt(pos);
    audio.updateMix(pos);

    Promise.all([decodeFrame(idxA), decodeFrame(idxB)]).then(() => {
      if (active) {
        renderFrameAt(pos);
        updateUIAt(pos);
      }
    });
  }

  function setSound(on) {
    audio.setSound(!!on);
    syncSoundButton();
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}
  }

  function getState() {
    const storyPos = Math.max(0, Math.min(2.9999, pos));
    return {
      active,
      pos: Number(pos.toFixed(4)),
      target: Number(target.toFixed(4)),
      chapterIdx: Math.min(2, Math.floor(storyPos)),
      bitmapCacheSize: bitmapCache.size,
      loadedFrames: blobPool.size,
      headReady: isHeadReady(),
      soundOn: audio.isSoundOn()
    };
  }

  return {
    preloadPass1,
    play,
    skip,
    seek,
    setSound,
    getState
  };
}
