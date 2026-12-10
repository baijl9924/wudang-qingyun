/**
 * Wudang V7 Epilogue & 「武当云海时辰帖」 Controller
 *
 * Strictly Zero-AI Assets · Editorial Xuan-Paper (#F6F1E7) + Ink (#141920) + Cinnabar (#8C2D23) + Gold (#D4AF6A)
 * Exported API Contract:
 *   export function initV7Epilogue({ onReturnTo3D, onPlayBell, getBehaviorStats } = {})
 *   -> { setSummitTriggerVisible(v), openShichenModal(opts), closeShichenModal(), scrollToEpilogue(), exportShichen(format), getState() }
 */

import {
  CURATED_SEAL_CHARS,
  preloadShichenArtworks,
  computeDaoistTimestamp,
  resolveShichenDestiny,
  renderPostcardFront,
  renderPostcardBack,
  renderShichenExport
} from './v7-shichen-card.js?v=9';

// Built-in stop catalog mirroring all 13 non-AI 3D windows so behavior memory resolves cleanly
const DEFAULT_STOP_CATALOG = [
  { id: 'taizipo_wall',     title: '九曲黄河墙 · 丹壁随山', altitudeM: 720,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taizipo_steps',    title: '太子坡 · 青阶云门',     altitudeM: 720,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'fuzhen_gate',      title: '复真观 · 云岩初步',     altitudeM: 720,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'zixiao_hall',      title: '紫霄福地 · 崇台丹墙',   altitudeM: 800,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_tiles',     title: '紫霄青瓦 · 孔雀天釉',   altitudeM: 800,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_axis',      title: '紫霄御道 · 青阶向云',   altitudeM: 800,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'nanyan_dragon',    title: '南岩绝壁 · 龙头香',     altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'nanyan_overview',  title: '南岩云崖 · 绝壁飞檐',   altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'nanyan_complex',   title: '南岩古建 · 悬崖琼楼',   altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'warm_tea_alcove',  title: '崖间晨茶 · 山雾浮烟',   altitudeM: 1050, actId: 'act3', motifId: 'nanyan_tea' },
  { id: 'jindian_2025',     title: '天柱金殿 · 铜铸飞檐',   altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' },
  { id: 'jinding_classic',  title: '金顶太和殿 · 苍穹剪影', altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' },
  { id: 'xiq_jinding_b',    title: '天柱金顶 · 双鹤迎晨',   altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' }
];

const REALM_CHAPTERS = [
  { id: 'gate',    label: '启门', altFallback: 240,  rulerLabel: '240M · 启门', shortLabel: '240M' },
  { id: 'redwall', label: '红墙', altFallback: 720,  rulerLabel: '720M · 红墙', shortLabel: '720M' },
  { id: 'zixiao',  label: '道乐', altFallback: 800,  rulerLabel: '800M · 紫霄', shortLabel: '800M' },
  { id: 'nanyan',  label: '绝壁', altFallback: 1050, rulerLabel: '1050M · 南岩', shortLabel: '1050M' },
  { id: 'jinding', label: '金顶', altFallback: 1612, rulerLabel: '1612M · 金顶', shortLabel: '1612M' },
  { id: 'warm',    label: '拾暖', altFallback: 1650, rulerLabel: '山间拾暖',     shortLabel: '拾暖' }
];

function mapAtlasItemFilter(item) {
  const cat = String(item.category || '');
  const act = String(item.act || '');
  const id = String(item.id || '').toLowerCase();
  if (cat.includes('拾暖') || id.startsWith('warm_')) return 'warm';
  if (cat.includes('金顶') || act.includes('第四境') || id.includes('jindian') || id.includes('jinding') || id.includes('sunrise')) return 'jinding';
  if (cat.includes('南岩') || act.includes('第三境') || id.includes('nanyan') || id.includes('wulong') || id.includes('qiongtai')) return 'nanyan';
  if (cat.includes('紫霄') || act.includes('第二境') || id.includes('zixiao')) return 'zixiao';
  if (cat.includes('红墙') || cat.includes('木构') || act.includes('第一境') || id.includes('taizipo') || id.includes('fuzhen') || id.includes('sanqing') || id.includes('mozhen')) return 'redwall';
  return 'gate';
}

function parseAltitudeM(item, chapterId) {
  const src = `${item.place || ''} ${item.act || ''}`;
  const m = src.match(/(\d{3,4})\s*m/i);
  if (m) return Number(m[1]);
  const ch = REALM_CHAPTERS.find((c) => c.id === chapterId);
  return ch ? ch.altFallback : 720;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImagePath(url) {
  const s = String(url || '').trim();
  if (!/^\/(real_v7|gallery_real|real_v3|opening_candidates)\//.test(s)) return '';
  return s;
}

export function initV7Epilogue({
  onReturnTo3D = () => {},
  onReturnToGate = null,
  onToggleAudio = null,
  onPlayBell = () => {},
  getBehaviorStats = () => ({}),
  captureLive3DSnapshot = null
} = {}) {
  // Preload the 4 authentic Public Domain Ming/Qing Wudang woodblock/painting plates silently
  preloadShichenArtworks();
  // DOM references
  const triggerEl = document.getElementById('shichenTrigger');
  const holdBtn = document.getElementById('shichenHoldBtn');
  const holdArc = document.getElementById('shichenHoldArc');
  const holdStatusEl = document.getElementById('shichenHoldStatus');
  const quickBtn = document.getElementById('shichenQuickBtn');

  const modalEl = document.getElementById('shichenModal');
  const modalBackdrop = document.getElementById('shichenBackdrop');
  const closeBtn = document.getElementById('shichenCloseBtn');
  const daoistCodeEl = document.getElementById('shichenDaoistCode');
  const memoryLineEl = document.getElementById('shichenMemoryLine');
  const cardStageEl = document.getElementById('shichenCardStage');
  const cardTiltEl = document.getElementById('shichenCardTilt');
  const cardFlipperEl = document.getElementById('shichenCardFlipper');
  const frontCanvasEl = document.getElementById('shichenFrontCanvas');
  const backCanvasEl = document.getElementById('shichenBackCanvas');
  const flipBtn = document.getElementById('shichenFlipBtn');
  const flipLabelEl = document.getElementById('shichenFlipLabel');
  const exportWallBtn = document.getElementById('shichenExportWallBtn');
  const exportCardBtn = document.getElementById('shichenExportCardBtn');
  const exportHintEl = document.getElementById('shichenExportHint');

  const epilogueEl = document.getElementById('epilogueSection');
  const epiOpenShichenBtn = document.getElementById('epiOpenShichenBtn');
  const epiReturn3DBtn = document.getElementById('epiReturn3DBtn');
  const epiTopShichenBtn = document.getElementById('epiTopShichenBtn');
  const epiTopReturnBtn = document.getElementById('epiTopReturnBtn');
  const epiAudioBtn = document.getElementById('epiAudioBtn');
  const epiFinShichenBtn = document.getElementById('epiFinShichenBtn');
  const epiFinGateBtn = document.getElementById('epiFinGateBtn');

  // Monet-100-style 3D Perspective Gallery & Altitude Comb Ruler DOM
  const wcatAltNumEl = document.getElementById('wcatAltNum');
  const wcatAltUnitEl = document.getElementById('wcatAltUnit');
  const wcatTitleEl = document.getElementById('wcatTitle');
  const wcatMetaEl = document.getElementById('wcatMeta');
  const wcatCountEl = document.getElementById('wcatCount');
  const wcatChaptersEl = document.getElementById('wcatChapters');
  const wcatStageEl = document.getElementById('wcatStage');
  const wcatRowEl = document.getElementById('wcatRow');
  const wcatPrevBtn = document.getElementById('wcatPrevBtn');
  const wcatNextBtn = document.getElementById('wcatNextBtn');
  const wcatRulerEl = document.getElementById('wcatRuler');
  const wcatCombEl = document.getElementById('wcatComb');
  const wcatRulerPosEl = document.getElementById('wcatRulerPos');
  const wcatRulerGuideEl = document.getElementById('wcatRulerGuide');
  const wcatRulerLabelsEl = document.getElementById('wcatRulerLabels');

  // Hairline Accordion Index & Minimalist Footer DOM
  const epiAccordionListEl = document.getElementById('epiAccordionList');
  const epiFinOfficialEl = document.getElementById('epiFinOfficial');
  const epiProvBriefEl = document.getElementById('epiProvBrief');
  const epiProvDrawerEl = document.getElementById('epiProvDrawer');

  const lightboxEl = document.getElementById('epiLightbox');
  const lbImgEl = document.getElementById('epiLbImg');
  const lbTitleEl = document.getElementById('epiLbTitle');
  const lbMetaEl = document.getElementById('epiLbMeta');
  const lbCreditEl = document.getElementById('epiLbCredit');
  const lbCloseBtn = document.getElementById('epiLbClose');
  const lbPrevBtn = document.getElementById('epiLbPrev');
  const lbNextBtn = document.getElementById('epiLbNext');

  // State
  let triggerVisible = false;
  let modalOpen = false;
  let activeConfig = null;
  let lastRenderMeta = null;
  let lastExportMeta = null;

  let atlasItems = [];
  let chapterStarts = {};
  let lightboxIdx = -1;
  let routesData = null;
  let dataLoaded = false;

  // Perspective Gallery physics state
  let catCur = 0;
  let catTarget = 0;
  let catActiveIdx = -1;
  let catRaf = 0;
  const catCards = new Map();
  let catBaseH = 340;
  let catStageW = 1280;
  let catStageH = 460;

  // Press-and-hold 1.0s Taiji ring state
  const HOLD_DURATION_MS = 1000;
  const ARC_CIRCUMFERENCE = 2 * Math.PI * 44; // r = 44 in SVG viewBox 0 0 100 100
  let holdActive = false;
  let holdStartTs = 0;
  let holdRaf = 0;
  let holdPressX = 0.5;
  let holdPressY = 0.5;

  if (holdArc) {
    holdArc.style.strokeDasharray = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
    holdArc.style.strokeDashoffset = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
  }

  /* ==========================================================================
     1. ACT 4 FLOATING 1-SECOND PRESS-AND-HOLD TAIJI TRIGGER
     ========================================================================== */
  function setSummitTriggerVisible(visible) {
    const next = !!visible && !modalOpen;
    if (triggerVisible === next) return;
    triggerVisible = next;
    if (triggerEl) {
      triggerEl.classList.toggle('visible', triggerVisible);
      triggerEl.setAttribute('aria-hidden', triggerVisible ? 'false' : 'true');
    }
    if (!triggerVisible && holdActive) cancelHold();
  }

  function setHoldProgress(u) {
    const clamped = Math.max(0, Math.min(1, u));
    if (holdArc) {
      holdArc.style.strokeDashoffset = `${(ARC_CIRCUMFERENCE * (1 - clamped)).toFixed(2)}`;
    }
    if (holdBtn) {
      holdBtn.style.setProperty('--hold-p', clamped.toFixed(3));
    }
  }

  function cancelHold() {
    holdActive = false;
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = 0;
    }
    if (holdBtn) holdBtn.classList.remove('is-holding');
    setHoldProgress(0);
    if (holdStatusEl) holdStatusEl.textContent = '长按太极 1 秒 · 落印求取云海时辰帖';
  }

  function tickHold(now) {
    if (!holdActive) return;
    const elapsed = now - holdStartTs;
    const u = Math.min(1, elapsed / HOLD_DURATION_MS);
    setHoldProgress(u);
    if (holdStatusEl) {
      holdStatusEl.textContent = u < 0.99 ? `凝息落印中 · ${Math.round(u * 100)}%` : '太极印成 · 启帖';
    }
    if (u >= 1) {
      holdActive = false;
      holdRaf = 0;
      if (holdBtn) {
        holdBtn.classList.remove('is-holding');
        holdBtn.classList.add('is-sealed');
        setTimeout(() => holdBtn.classList.remove('is-sealed'), 650);
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(20); } catch (_) {}
      }
      try { onPlayBell(); } catch (_) {}
      setTimeout(() => {
        setHoldProgress(0);
        if (holdStatusEl) holdStatusEl.textContent = '长按太极 1 秒 · 落印求取云海时辰帖';
        openShichenModal({ pressX: holdPressX, pressY: holdPressY });
      }, 140);
      return;
    }
    holdRaf = requestAnimationFrame(tickHold);
  }

  if (holdBtn) {
    holdBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      holdPressX = Math.max(0.05, Math.min(0.95, e.clientX / Math.max(1, window.innerWidth)));
      holdPressY = Math.max(0.05, Math.min(0.95, e.clientY / Math.max(1, window.innerHeight)));
      holdActive = true;
      holdStartTs = performance.now();
      holdBtn.classList.add('is-holding');
      if (holdBtn.setPointerCapture && e.pointerId !== undefined) {
        try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (holdRaf) cancelAnimationFrame(holdRaf);
      holdRaf = requestAnimationFrame(tickHold);
    });
    holdBtn.addEventListener('pointerup', () => { if (holdActive) cancelHold(); });
    holdBtn.addEventListener('pointercancel', () => { if (holdActive) cancelHold(); });
    holdBtn.addEventListener('pointerleave', (e) => {
      if (holdActive && (!holdBtn.hasPointerCapture || !holdBtn.hasPointerCapture(e.pointerId))) {
        cancelHold();
      }
    });
    // Keyboard Enter/Space accessibility fallback
    holdBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        try { onPlayBell(); } catch (_) {}
        openShichenModal({ pressX: 0.5, pressY: 0.48 });
      }
    });
  }

  if (quickBtn) {
    quickBtn.addEventListener('click', () => {
      try { onPlayBell(); } catch (_) {}
      openShichenModal({ pressX: 0.52, pressY: 0.44 });
    });
  }

  /* ==========================================================================
     2. V9 ZERO-CONFIG CENTERED 3D DUAL-SIDED 「武当云海时辰笺」 MODAL
     ========================================================================== */
  let isCardBack = false;
  let frontMeta = null;
  let backMeta = null;
  let modalClockTimer = 0;
  let foleyCtx = null;

  function ensureFoleyAudio() {
    if (!foleyCtx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      try { foleyCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
    }
    if (foleyCtx && foleyCtx.state === 'suspended') {
      foleyCtx.resume().catch(() => {});
    }
    return foleyCtx;
  }

  function playCardFlipFoley() {
    const ctx = ensureFoleyAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.16;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950, now);
      bp.frequency.exponentialRampToValueAtTime(2100, now + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
    } catch (_) {}
  }

  function playSealStampFoley() {
    const ctx = ensureFoleyAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);

      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(528, now + 0.02);
      cg.gain.setValueAtTime(0.001, now + 0.02);
      cg.gain.linearRampToValueAtTime(0.045, now + 0.05);
      cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
      chime.connect(cg).connect(ctx.destination);
      chime.start(now + 0.02);
      chime.stop(now + 0.88);
    } catch (_) {}
  }

  function buildResolvedConfig(opts = {}) {
    let rawBehavior = {};
    try { rawBehavior = getBehaviorStats() || {}; } catch (_) {}
    const mergedBehavior = { ...rawBehavior, ...(opts.behavior || {}) };

    const catalog = Array.isArray(mergedBehavior.stops) && mergedBehavior.stops.length
      ? mergedBehavior.stops
      : DEFAULT_STOP_CATALOG;

    if (!mergedBehavior.topArtworkId && !mergedBehavior.topStopId && mergedBehavior.dwellByWindow) {
      let bestId = null;
      let bestSec = 0;
      for (const [wid, sec] of Object.entries(mergedBehavior.dwellByWindow)) {
        if (Number(sec) > bestSec) {
          bestSec = Number(sec);
          bestId = wid;
        }
      }
      if (bestId && bestSec > 0.5) mergedBehavior.topArtworkId = bestId;
    }

    const now = opts.date instanceof Date ? opts.date : new Date();
    const currentAlt = Number(opts.altitude || mergedBehavior.currentAlt || 1612);
    const destiny = resolveShichenDestiny(mergedBehavior, now, catalog, currentAlt);

    let liveSnapshot = null;
    if (typeof captureLive3DSnapshot === 'function') {
      try { liveSnapshot = captureLive3DSnapshot(); } catch (_) {}
    }

    return {
      ...destiny,
      liveSnapshot,
      pressX: opts.pressX ?? 0.5,
      pressY: opts.pressY ?? 0.48,
      sealTimestampMs: now.getTime()
    };
  }

  function syncShichenHeader() {
    if (!activeConfig) return;
    const altVal = activeConfig.altitude || activeConfig.motif?.alt || 1612;
    if (daoistCodeEl) daoistCodeEl.textContent = `${activeConfig.daoist.code}  ·  ALT ${altVal}M`;
    if (memoryLineEl) memoryLineEl.textContent = activeConfig.memoryLine;
  }

  function redrawShichenPreview() {
    if (!activeConfig) return null;
    const onReady = () => { if (modalOpen && activeConfig) redrawShichenPreview(); };
    if (frontCanvasEl) frontMeta = renderPostcardFront(frontCanvasEl, activeConfig, onReady);
    if (backCanvasEl) backMeta = renderPostcardBack(backCanvasEl, activeConfig, onReady);
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    syncShichenHeader();
    return lastRenderMeta;
  }

  function setCardSide(nextBack, withSound = true) {
    isCardBack = !!nextBack;
    if (cardFlipperEl) cardFlipperEl.classList.toggle('is-back', isCardBack);
    if (flipBtn) flipBtn.classList.toggle('on-back', isCardBack);
    if (flipLabelEl) flipLabelEl.textContent = isCardBack ? '翻回正面 · 细赏馆藏画境' : '翻面细赏花笺背面';
    if (withSound) playCardFlipFoley();
  }

  function openShichenModal(opts = {}) {
    activeConfig = buildResolvedConfig(opts);
    modalOpen = true;
    setSummitTriggerVisible(false);
    setCardSide(false, false);
    if (exportHintEl) exportHintEl.textContent = '轻点卡片翻看正反双面 · 轻点朱印可换一字 · 零 AI 武当实景鎏金典藏';

    if (modalEl) {
      modalEl.classList.add('open');
      modalEl.setAttribute('aria-hidden', 'false');
    }
    document.body.classList.add('shichen-open');

    redrawShichenPreview();
    if (modalClockTimer) clearInterval(modalClockTimer);
    modalClockTimer = setInterval(() => {
      if (!modalOpen || !activeConfig) return;
      activeConfig.daoist = computeDaoistTimestamp(new Date(), activeConfig.hexChar || activeConfig.motif?.hexChar || '丰');
      redrawShichenPreview();
    }, 6400);
    return getState();
  }

  function closeShichenModal() {
    if (!modalOpen) return;
    modalOpen = false;
    if (modalClockTimer) {
      clearInterval(modalClockTimer);
      modalClockTimer = 0;
    }
    if (modalEl) {
      modalEl.classList.remove('open');
      modalEl.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('shichen-open');
  }

  function exportShichen(format = 'postcard') {
    if (!activeConfig) activeConfig = buildResolvedConfig();
    const res = renderShichenExport(activeConfig, format);
    lastExportMeta = {
      format,
      width: res.width,
      height: res.height,
      filename: res.filename,
      fingerprintHex: res.fingerprintHex,
      dataUrlLength: res.dataUrl ? res.dataUrl.length : 0
    };
    try {
      const a = document.createElement('a');
      a.href = res.dataUrl;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (_) {}
    if (exportHintEl) {
      const label = format === 'wallpaper'
        ? '9:16 鎏金锁屏壁纸（1080×1920）'
        : '双面典藏明信片（1200×1600）';
      exportHintEl.textContent = `已保存 ${label} · 唯一时辰印记 #${res.fingerprintHex}`;
    }
    return lastExportMeta;
  }

  // Smooth mouse-tracked 3D tilt + metallic gold-foil shimmer
  if (cardStageEl && cardTiltEl) {
    cardStageEl.addEventListener('pointermove', (e) => {
      const rect = cardStageEl.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      cardTiltEl.style.transform = `rotateX(${(-ny * 6.5).toFixed(2)}deg) rotateY(${(nx * 8.5).toFixed(2)}deg)`;
      const mx = `${((nx + 0.5) * 100).toFixed(1)}%`;
      const my = `${((ny + 0.5) * 100).toFixed(1)}%`;
      cardStageEl.querySelectorAll('.sh-card-sheen').forEach((s) => {
        s.style.setProperty('--mx', mx);
        s.style.setProperty('--my', my);
      });
    });
    cardStageEl.addEventListener('pointerleave', () => {
      cardTiltEl.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });
  }

  // Click carved red seal -> cycle seal char; click anywhere else on card -> flip 3D!
  function bindCardFaceInteraction(canvasNode, getMeta) {
    if (!canvasNode) return;
    canvasNode.addEventListener('click', (e) => {
      if (!activeConfig) return;
      const meta = getMeta();
      if (meta?.sealBox) {
        const rect = canvasNode.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvasNode.width;
        const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvasNode.height;
        const sb = meta.sealBox;
        if (cx >= sb.x - 24 && cx <= sb.x + sb.size + 24 && cy >= sb.y - 24 && cy <= sb.y + sb.size + 24) {
          const curIdx = CURATED_SEAL_CHARS.indexOf(activeConfig.sealChar);
          activeConfig.sealChar = CURATED_SEAL_CHARS[(curIdx + 1) % CURATED_SEAL_CHARS.length];
          playSealStampFoley();
          redrawShichenPreview();
          if (exportHintEl) exportHintEl.textContent = `已重落朱砂篆印「${activeConfig.sealChar}」`;
          return;
        }
      }
      setCardSide(!isCardBack, true);
    });
  }
  bindCardFaceInteraction(frontCanvasEl, () => frontMeta);
  bindCardFaceInteraction(backCanvasEl, () => backMeta);

  if (flipBtn) flipBtn.addEventListener('click', () => setCardSide(!isCardBack, true));
  if (closeBtn) closeBtn.addEventListener('click', closeShichenModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeShichenModal);
  if (exportWallBtn) exportWallBtn.addEventListener('click', () => exportShichen('wallpaper'));
  if (exportCardBtn) exportCardBtn.addEventListener('click', () => exportShichen('postcard'));

  /* ==========================================================================
     3. ACT 5 · 终 · 墨黛暗幕极简画册（3D 透视无框画廊 + 1px 细线行旅索引）
     ========================================================================== */
  function openLightbox(idx) {
    if (!lightboxEl || !atlasItems.length) return;
    lightboxIdx = ((idx % atlasItems.length) + atlasItems.length) % atlasItems.length;
    const item = atlasItems[lightboxIdx];
    if (lbImgEl) {
      lbImgEl.src = item.img;
      lbImgEl.alt = item.title;
    }
    if (lbTitleEl) lbTitleEl.textContent = item.title;
    if (lbMetaEl) lbMetaEl.textContent = `${item.act || ''} · ${item.place || item.category || '武当山实景'}`;
    if (lbCreditEl) lbCreditEl.textContent = `实拍署名：${item.credit || `${item.artist || 'Wikimedia'} · ${item.license || 'CC'}`}`;
    lightboxEl.classList.add('open');
    lightboxEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('open');
    lightboxEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    lightboxIdx = -1;
  }

  if (lbCloseBtn) lbCloseBtn.addEventListener('click', closeLightbox);
  if (lbPrevBtn) lbPrevBtn.addEventListener('click', () => openLightbox(lightboxIdx - 1));
  if (lbNextBtn) lbNextBtn.addEventListener('click', () => openLightbox(lightboxIdx + 1));
  if (lightboxEl) {
    lightboxEl.addEventListener('click', (e) => {
      if (e.target === lightboxEl) closeLightbox();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lightboxEl && lightboxEl.classList.contains('open')) {
        closeLightbox();
      } else if (modalOpen) {
        closeShichenModal();
      }
    } else if (modalOpen && e.code === 'Space') {
      e.preventDefault();
      setCardSide(!isCardBack, true);
    } else if (lightboxEl && lightboxEl.classList.contains('open')) {
      if (e.key === 'ArrowLeft') openLightbox(lightboxIdx - 1);
      else if (e.key === 'ArrowRight') openLightbox(lightboxIdx + 1);
    } else if (document.body.classList.contains('in-epilogue') && !modalOpen && atlasItems.length) {
      if (e.key === 'ArrowLeft') stepGallery(-1);
      else if (e.key === 'ArrowRight') stepGallery(1);
    }
  });

  function measureGallery() {
    if (!wcatStageEl) return;
    const rect = wcatStageEl.getBoundingClientRect();
    catStageW = Math.max(320, rect.width || window.innerWidth);
    catStageH = Math.max(280, rect.height || 440);
    catBaseH = Math.round(Math.min(
      catStageH * 0.72,
      catStageW * (catStageW < 720 ? 0.54 : 0.34),
      380
    ));
  }

  function createGalleryCard(idx) {
    const it = atlasItems[idx];
    const ratio = Math.min(1.58, Math.max(0.75, (Number(it.width) || 4) / (Number(it.height) || 3)));
    const h = catBaseH;
    const w = Math.round(h * ratio);

    const card = document.createElement('article');
    card.className = 'wcat-card';
    card.dataset.idx = String(idx);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '-1');
    card.setAttribute('aria-label', `${it.title} · 点击细赏`);
    card.innerHTML = `
      <div class="wcat-plate" style="width:${w}px;height:${h}px">
        <img src="${escapeHtml(it.img)}" alt="${escapeHtml(it.title)}" loading="${idx < 8 ? 'eager' : 'lazy'}" decoding="async" />
      </div>
      <div class="wcat-card-cap">
        <span>${escapeHtml(it.place || it.act || '武当实拍')}</span>
        <strong>点击全屏细赏 ↗</strong>
      </div>
    `;
    const imgEl = card.querySelector('img');
    if (imgEl) {
      if (imgEl.complete && imgEl.naturalWidth > 0) imgEl.classList.add('loaded');
      else imgEl.addEventListener('load', () => imgEl.classList.add('loaded'), { once: true });
    }
    card._w = w;
    if (wcatRowEl) wcatRowEl.appendChild(card);
    return { el: card, w };
  }

  function updateGalleryHud(idx) {
    const it = atlasItems[idx];
    if (!it) return;
    if (wcatAltNumEl && wcatAltUnitEl) {
      if (it._filter === 'warm') {
        wcatAltNumEl.textContent = '拾暖';
        wcatAltUnitEl.textContent = '人文';
      } else {
        wcatAltNumEl.textContent = String(it._altM);
        wcatAltUnitEl.textContent = 'M';
      }
    }
    if (wcatTitleEl) wcatTitleEl.textContent = it.title || '';
    if (wcatMetaEl) {
      wcatMetaEl.innerHTML = [
        `<span><b>${escapeHtml(it.act || '武当真景')}</b></span>`,
        `<span>${escapeHtml(it.place || it.category || '武当山')}</span>`,
        `<span>${escapeHtml(it.credit || `${it.artist || 'Wikimedia'} · ${it.license || 'CC'}`)}</span>`
      ].join('');
    }
    if (wcatCountEl) {
      const n = String(idx + 1).padStart(2, '0');
      const total = String(atlasItems.length).padStart(2, '0');
      wcatCountEl.textContent = `NO. ${n} / ${total}`;
    }
    if (wcatRulerEl) {
      wcatRulerEl.setAttribute('aria-valuenow', String(idx + 1));
    }
    if (wcatRulerPosEl && atlasItems.length > 1) {
      const pct = (idx / (atlasItems.length - 1)) * 100;
      wcatRulerPosEl.style.left = `${pct.toFixed(2)}%`;
    }
    if (wcatChaptersEl) {
      wcatChaptersEl.querySelectorAll('.wcat-ch-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.ch === it._filter);
      });
    }
  }

  function renderGalleryFrame() {
    catRaf = 0;
    const total = atlasItems.length;
    if (!total || !wcatRowEl) return;

    const diff = catTarget - catCur;
    if (Math.abs(diff) < 0.0006) {
      catCur = catTarget;
    } else {
      catCur += diff * 0.125;
    }

    const winMin = Math.max(0, Math.floor(catCur) - 5);
    const winMax = Math.min(total - 1, Math.ceil(catCur) + 5);

    for (const [idx, rec] of catCards) {
      if (idx < winMin || idx > winMax) {
        rec.el.remove();
        catCards.delete(idx);
      }
    }
    for (let i = winMin; i <= winMax; i++) {
      if (!catCards.has(i)) catCards.set(i, createGalleryCard(i));
    }

    const persp = 1200;
    const rotDeg = (d) => Math.min(68, Math.min(d, 1) * 44 + Math.max(0, d - 1) * 4);
    const zOff = (d) => -Math.min(d, 1) * catBaseH * 0.46 - Math.max(0, d - 1) * catBaseH * 0.22;
    const halfProj = (i, d) => {
      const rec = catCards.get(i);
      const w = rec ? rec.w : catBaseH * 1.25;
      const scale = persp / (persp - zOff(d));
      return w * 0.5 * Math.cos((rotDeg(d) * Math.PI) / 180) * scale;
    };

    function layoutFromAnchor(anchor) {
      const map = new Map();
      map.set(anchor, 0);
      for (const dir of [1, -1]) {
        let x = 0;
        let prev = anchor;
        for (let j = anchor + dir; dir > 0 ? j <= winMax : j >= winMin; j += dir) {
          const step = Math.abs(j - anchor);
          const gap = step === 1 ? catBaseH * 0.16 : catBaseH * 0.045;
          const weight = step === 1 ? 1.0 : 0.56;
          x += dir * ((step === 1 ? halfProj(prev, 0) : halfProj(prev, step - 1)) * weight + halfProj(j, step) * weight + gap);
          map.set(j, x);
          prev = j;
        }
      }
      return map;
    }

    const base = Math.max(winMin, Math.min(winMax, Math.floor(catCur)));
    const next = Math.max(winMin, Math.min(winMax, base + 1));
    const frac = catCur - base;
    const smooth = frac * frac * (3 - 2 * frac);
    const mapA = layoutFromAnchor(base);
    const mapB = layoutFromAnchor(next);

    const cx = catStageW * 0.5;
    const cy = catStageH * 0.47;

    for (let i = winMin; i <= winMax; i++) {
      const rec = catCards.get(i);
      if (!rec) continue;
      const xA = mapA.get(i) ?? 0;
      const xB = mapB.get(i) ?? 0;
      const x = xA + (xB - xA) * smooth;
      const delta = i - catCur;
      const dist = Math.abs(delta);
      const sign = Math.sign(delta);
      const z = zOff(dist);
      const angle = -sign * rotDeg(dist);
      const opacity = Math.max(0, Math.min(1, (5.2 - dist) / 1.4));
      const dim = Math.max(0, Math.min(0.74, (dist - 0.28) * 0.24));

      rec.el.style.transform = `translate3d(${(cx + x).toFixed(1)}px, ${cy.toFixed(1)}px, ${z.toFixed(1)}px) translate(-50%, -50%) rotateY(${angle.toFixed(2)}deg)`;
      rec.el.style.opacity = opacity.toFixed(3);
      rec.el.style.zIndex = String(500 - Math.round(dist * 10));
      rec.el.style.pointerEvents = opacity > 0.25 ? 'auto' : 'none';
      const plate = rec.el.firstElementChild;
      if (plate) plate.style.setProperty('--dim', dim.toFixed(3));
      rec.el.classList.toggle('is-center', dist < 0.38);
    }

    const active = Math.max(0, Math.min(total - 1, Math.round(catCur)));
    if (active !== catActiveIdx) {
      catActiveIdx = active;
      updateGalleryHud(active);
    }

    if (Math.abs(catTarget - catCur) >= 0.0006) {
      catRaf = requestAnimationFrame(renderGalleryFrame);
    }
  }

  function scheduleGalleryRender() {
    if (!catRaf) catRaf = requestAnimationFrame(renderGalleryFrame);
  }

  function jumpGalleryTo(idx) {
    if (!atlasItems.length) return;
    catTarget = Math.max(0, Math.min(atlasItems.length - 1, idx));
    if (Math.abs(catTarget - catCur) > 6) {
      catCur = catTarget - Math.sign(catTarget - catCur) * 4.5;
    }
    scheduleGalleryRender();
  }

  function stepGallery(delta) {
    if (!atlasItems.length) return;
    const base = Math.round(catTarget);
    jumpGalleryTo(Math.max(0, Math.min(atlasItems.length - 1, base + delta)));
  }

  function renderRulerLabels() {
    if (!wcatRulerLabelsEl || !atlasItems.length) return;
    const denom = Math.max(1, atlasItems.length - 1);
    const compact = window.innerWidth < 720;
    const milestones = REALM_CHAPTERS.filter((ch) =>
      chapterStarts[ch.id] !== undefined && !(compact && ch.id === 'redwall')
    );
    const minGap = compact ? 18 : 12;
    let lastPct = -99;
    wcatRulerLabelsEl.innerHTML = milestones.map((ch, mIdx) => {
      const idx = chapterStarts[ch.id];
      let leftPct = (idx / denom) * 100;
      if (mIdx === milestones.length - 1 && leftPct > 91) {
        leftPct = 100;
      } else if (mIdx > 0 && leftPct - lastPct < minGap) {
        leftPct = Math.min(86, lastPct + minGap);
      }
      lastPct = leftPct;
      const edgeCls = mIdx === 0 ? ' is-edge-left' : (leftPct >= 96 ? ' is-edge-right' : '');
      const txt = compact ? ch.shortLabel : ch.rulerLabel;
      return `<span class="wcat-ruler-lbl${edgeCls}" style="left:${leftPct.toFixed(2)}%">${escapeHtml(txt)}</span>`;
    }).join('');
  }

  function buildGalleryChrome() {
    if (!atlasItems.length) return;
    measureGallery();

    // Build chapter quick-jump hairline links
    chapterStarts = {};
    atlasItems.forEach((it, idx) => {
      if (chapterStarts[it._filter] === undefined) chapterStarts[it._filter] = idx;
    });

    if (wcatChaptersEl) {
      wcatChaptersEl.innerHTML = REALM_CHAPTERS
        .filter((ch) => chapterStarts[ch.id] !== undefined)
        .map((ch) => `<button type="button" class="wcat-ch-btn" data-ch="${ch.id}">${escapeHtml(ch.label)}</button>`)
        .join('');
      wcatChaptersEl.querySelectorAll('.wcat-ch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = chapterStarts[btn.dataset.ch];
          if (idx !== undefined) jumpGalleryTo(idx);
        });
      });
    }

    // Build Monet-100-style comb ruler teeth & chapter milestone labels
    const total = atlasItems.length;
    const denom = Math.max(1, total - 1);
    const majorIndices = new Set(Object.values(chapterStarts));
    if (wcatCombEl) {
      let html = '';
      for (let i = 0; i < total; i++) {
        const leftPct = (i / denom) * 100;
        const isMajor = majorIndices.has(i) || i === total - 1;
        html += `<i class="${isMajor ? 'major' : ''}" style="left:${leftPct.toFixed(2)}%"></i>`;
      }
      wcatCombEl.innerHTML = html;
    }
    renderRulerLabels();
    if (wcatRulerEl) {
      wcatRulerEl.setAttribute('aria-valuemax', String(total));
    }

    catCards.forEach((rec) => rec.el.remove());
    catCards.clear();
    catCur = 0;
    catTarget = 0;
    catActiveIdx = -1;
    updateGalleryHud(0);
    scheduleGalleryRender();
  }

  // Bind gallery stage interactions (click center -> lightbox, click side -> glide, drag -> scrub!)
  if (wcatStageEl) {
    let stageDrag = false;
    let stageStartX = 0;
    let stageStartTarget = 0;
    let stageMoved = 0;

    wcatStageEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('.wcat-arrow')) return;
      if (e.button !== undefined && e.button !== 0) return;
      stageDrag = true;
      stageStartX = e.clientX;
      stageStartTarget = catTarget;
      stageMoved = 0;
      wcatStageEl.classList.add('is-drag');
    });

    window.addEventListener('pointermove', (e) => {
      if (!stageDrag || !atlasItems.length) return;
      const dx = e.clientX - stageStartX;
      stageMoved = Math.max(stageMoved, Math.abs(dx));
      const sensitivity = Math.max(150, catBaseH * 0.72);
      catTarget = Math.max(0, Math.min(atlasItems.length - 1, stageStartTarget - dx / sensitivity));
      scheduleGalleryRender();
    }, { passive: true });

    const endStageDrag = () => {
      if (!stageDrag) return;
      stageDrag = false;
      wcatStageEl.classList.remove('is-drag');
      if (stageMoved >= 8) {
        catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catTarget)));
        scheduleGalleryRender();
      }
    };
    window.addEventListener('pointerup', endStageDrag, { passive: true });
    window.addEventListener('pointercancel', endStageDrag, { passive: true });

    wcatStageEl.addEventListener('click', (e) => {
      if (stageMoved >= 8) {
        stageMoved = 0;
        return;
      }
      const card = e.target.closest && e.target.closest('.wcat-card');
      if (!card) return;
      const idx = Number(card.dataset.idx);
      if (!Number.isFinite(idx)) return;
      if (Math.abs(idx - catCur) < 0.38) {
        openLightbox(idx);
      } else {
        jumpGalleryTo(idx);
      }
    });

    // Horizontal trackpad swipe glides smoothly without ever blocking vertical page scroll!
    wcatStageEl.addEventListener('wheel', (e) => {
      if (!atlasItems.length) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 4) {
        e.preventDefault();
        catTarget = Math.max(0, Math.min(atlasItems.length - 1, catTarget + e.deltaX * 0.0045));
        scheduleGalleryRender();
      }
    }, { passive: false });
  }

  if (wcatPrevBtn) wcatPrevBtn.addEventListener('click', () => stepGallery(-1));
  if (wcatNextBtn) wcatNextBtn.addEventListener('click', () => stepGallery(1));

  // Bind Monet-100-style altitude comb ruler scrubbing
  if (wcatRulerEl) {
    let rulerDrag = false;
    const scrubFromClientX = (clientX, commit = true) => {
      if (!atlasItems.length) return;
      const rect = wcatRulerEl.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const idx = Math.round(u * (atlasItems.length - 1));
      if (wcatRulerGuideEl) {
        wcatRulerGuideEl.style.left = `${(u * 100).toFixed(2)}%`;
        const it = atlasItems[idx];
        const b = wcatRulerGuideEl.firstElementChild;
        if (b && it) {
          b.textContent = it._filter === 'warm' ? `拾暖 · ${it.title.split('·')[0].trim()}` : `${it._altM}M · ${it.title.split('·')[0].trim()}`;
        }
      }
      if (commit) {
        catTarget = u * (atlasItems.length - 1);
        scheduleGalleryRender();
      }
    };

    wcatRulerEl.addEventListener('pointermove', (e) => {
      scrubFromClientX(e.clientX, rulerDrag);
    });
    wcatRulerEl.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      rulerDrag = true;
      wcatRulerEl.classList.add('is-drag');
      try { wcatRulerEl.setPointerCapture(e.pointerId); } catch (_) {}
      scrubFromClientX(e.clientX, true);
    });
    const endRuler = (e) => {
      if (!rulerDrag) return;
      rulerDrag = false;
      wcatRulerEl.classList.remove('is-drag');
      try { wcatRulerEl.releasePointerCapture(e.pointerId); } catch (_) {}
      catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catTarget)));
      scheduleGalleryRender();
    };
    wcatRulerEl.addEventListener('pointerup', endRuler);
    wcatRulerEl.addEventListener('pointercancel', endRuler);
    wcatRulerEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepGallery(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepGallery(1); }
    });
  }

  let catResizeTimer = 0;
  window.addEventListener('resize', () => {
    if (!atlasItems.length) return;
    clearTimeout(catResizeTimer);
    catResizeTimer = setTimeout(() => {
      measureGallery();
      renderRulerLabels();
      catCards.forEach((rec) => rec.el.remove());
      catCards.clear();
      scheduleGalleryRender();
    }, 180);
  });

  /* ---------- 1px Architectural Hairline Travel Index ---------- */
  function renderTravelAccordion(data) {
    if (!epiAccordionListEl || !data) return;
    const rows = [];

    // 01 & 02: Classic Climbing Routes
    (data.routes || []).forEach((rt, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const stopsHtml = (rt.stops || []).map((st) => `
        <li class="epi-stop-row">
          <span class="epi-stop-m">${st.altitudeM}M</span>
          <div>
            <strong>${escapeHtml(st.name)}</strong>
            <small class="sans">${escapeHtml(st.transport)} · ${escapeHtml(st.duration)}</small>
            <p class="sans">${escapeHtml(st.tip)}</p>
          </div>
        </li>
      `).join('');

      rows.push(`
        <details class="epi-acc-item" data-route-id="${escapeHtml(rt.id)}">
          <summary>
            <span class="epi-acc-num">${num}</span>
            <span class="epi-acc-title">${escapeHtml(rt.name)}</span>
            <span class="epi-acc-summary">${escapeHtml(rt.elevationGain)} · ${escapeHtml(rt.duration)}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">${escapeHtml(rt.tagline)}</p>
            <div class="epi-acc-facts sans">
              <span><b>参考时长</b>${escapeHtml(rt.duration)}</span>
              <span><b>适配旅人</b>${escapeHtml(rt.difficulty)}</span>
              <span><b>核心亮点</b>${escapeHtml((rt.highlights || []).join(' / '))}</span>
            </div>
            <ol class="epi-stops-grid">${stopsHtml}</ol>
          </div>
        </details>
      `);
    });

    // 03: Mountain-to-Valley Ecosystem (《武当一梦》、太极之夜、康养、神武峡)
    if (Array.isArray(data.ecosystemCards) && data.ecosystemCards.length) {
      const ecoHtml = data.ecosystemCards.map((ec) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(ec.kicker)}</div>
          <h4>${escapeHtml(ec.title)}</h4>
          <p class="sans">${escapeHtml(ec.summary)}</p>
          <div class="epi-col-tags sans">${escapeHtml((ec.highlights || []).join(' · '))}</div>
        </div>
      `).join('');

      rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">03</span>
            <span class="epi-acc-title">山上朝山 · 山下沉浸与全域康养</span>
            <span class="epi-acc-summary">《武当一梦》 · 太极之夜 · 太极康养 · 神武峡黄金走廊</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">白天沿明代古道祈福问道，入夜于山下剧场与太极街区沉浸漫游，构成山上山下联动的当代武当全域文旅生态。</p>
            <div class="epi-cols-grid">${ecoHtml}</div>
          </div>
        </details>
      `);
    }

    // 04: Tickets, High-Speed Rail, Seasons & Official Booking
    if (Array.isArray(data.practicalCards) && data.practicalCards.length) {
      const pracHtml = data.practicalCards.map((card) => {
        const itemsHtml = (card.items || []).map((it) => `
          <li>
            <strong>${escapeHtml(it.label)}</strong>
            <span>${escapeHtml(it.detail)}</span>
          </li>
        `).join('');
        return `
          <div class="epi-col-block">
            <div class="epi-col-kicker sans">${escapeHtml(card.kicker)}</div>
            <h4>${escapeHtml(card.title)}</h4>
            <p class="sans">${escapeHtml(card.summary)}</p>
            <ul class="epi-col-list sans">${itemsHtml}</ul>
          </div>
        `;
      }).join('');

      rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">04</span>
            <span class="epi-acc-title">高铁 · 票务 · 四季与官方分时预约</span>
            <span class="epi-acc-summary">武当山西站 25 分钟直达山门 · 联票 · 四时赏景贴士</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">出行前请通过武当山官方文旅平台核验实时天气、金顶索道运行状态与实名分时预约名额。</p>
            <div class="epi-cols-grid">${pracHtml}</div>
          </div>
        </details>
      `);
    }

    epiAccordionListEl.innerHTML = rows.join('');
  }

  function renderFooterMeta(data) {
    if (!data) return;
    if (epiProvBriefEl && data.provenance?.declaration) {
      epiProvBriefEl.textContent = data.provenance.declaration;
    }
    if (epiProvDrawerEl && Array.isArray(data.provenance?.layers)) {
      epiProvDrawerEl.innerHTML = data.provenance.layers.map((ly) => `
        <div class="epi-prov-line">
          <div><strong>${escapeHtml(ly.layer)}</strong><em>${escapeHtml(ly.aiStatus)}</em></div>
          <span>${escapeHtml(ly.source)}</span>
        </div>
      `).join('');
    }
    if (epiFinOfficialEl && Array.isArray(data.practicalCards)) {
      const officialCard = data.practicalCards.find((c) => c.id === 'official');
      if (officialCard && Array.isArray(officialCard.links)) {
        const merged = [
          { label: '武当山官方文旅', href: 'https://www.wdszwd.com/', external: true },
          { label: '武当文旅平台', href: 'https://www.wudangwenlv.com', external: true },
          ...officialCard.links
        ];
        epiFinOfficialEl.innerHTML = merged.map((lk) => `
          <a href="${escapeHtml(lk.href)}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
            ${escapeHtml(lk.label)}${lk.external ? ' ↗' : ''}
          </a>
        `).join('');
      }
    }
  }

  async function loadEpilogueData() {
    try {
      const [atlasRes, routesRes] = await Promise.all([
        fetch('/real_v7/wudang_atlas.json'),
        fetch('/data/wudang-routes.json')
      ]);

      let rawItems = [];
      if (atlasRes.ok) {
        const atlasJson = await atlasRes.json();
        rawItems = Array.isArray(atlasJson.items) ? atlasJson.items : [];
      }

      atlasItems = rawItems
        .filter((it) => !!sanitizeImagePath(it.img))
        .map((it) => {
          let filter = mapAtlasItemFilter(it);
          const altM = parseAltitudeM(it, filter);
          // Keep monotonic altitude progression along the mountain ascent (warm humanistic shots form closing encore)
          if (filter !== 'warm') {
            if (altM <= 300) filter = 'gate';
            else if (altM <= 790) filter = 'redwall';
            else if (altM <= 860) filter = 'zixiao';
            else if (altM <= 1490) filter = 'nanyan';
            else filter = 'jinding';
          }
          return {
            ...it,
            img: sanitizeImagePath(it.img),
            _filter: filter,
            _altM: altM
          };
        })
        .sort((a, b) => {
          const aWarm = a._filter === 'warm' ? 1 : 0;
          const bWarm = b._filter === 'warm' ? 1 : 0;
          if (aWarm !== bWarm) return aWarm - bWarm;
          return a._altM - b._altM;
        });

      if (routesRes.ok) {
        routesData = await routesRes.json();
      }
      dataLoaded = true;
      buildGalleryChrome();
      if (routesData) {
        renderTravelAccordion(routesData);
        renderFooterMeta(routesData);
      }
    } catch (_) {
      dataLoaded = false;
    }
  }

  function scrollToEpilogue() {
    if (!epilogueEl) return;
    closeShichenModal();
    epilogueEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const triggerOpenShichen = () => {
    try { onPlayBell(); } catch (_) {}
    openShichenModal({ pressX: 0.5, pressY: 0.48 });
  };
  if (epiOpenShichenBtn) epiOpenShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiTopShichenBtn) epiTopShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiFinShichenBtn) epiFinShichenBtn.addEventListener('click', triggerOpenShichen);

  const triggerReturn3D = () => {
    try { onReturnTo3D(); } catch (_) {}
  };
  if (epiReturn3DBtn) epiReturn3DBtn.addEventListener('click', triggerReturn3D);
  if (epiTopReturnBtn) epiTopReturnBtn.addEventListener('click', triggerReturn3D);

  if (epiFinGateBtn) {
    epiFinGateBtn.addEventListener('click', () => {
      try {
        if (typeof onReturnToGate === 'function') onReturnToGate();
        else onReturnTo3D();
      } catch (_) {}
    });
  }
  if (epiAudioBtn && typeof onToggleAudio === 'function') {
    epiAudioBtn.addEventListener('click', () => {
      try { onToggleAudio(); } catch (_) {}
    });
  }

  // Kick off background fetch immediately so Act 5 is pre-populated before viewer reaches the bottom
  loadEpilogueData();

  function getState() {
    return {
      triggerVisible,
      modalOpen,
      dataLoaded,
      atlasTotal: atlasItems.length,
      atlasRendered: atlasItems.length,
      activeAtlasIdx: Math.max(0, catActiveIdx),
      routesCount: routesData?.routes?.length || 0,
      motifId: activeConfig?.motif?.id || null,
      sealChar: activeConfig?.sealChar || null,
      daoistCode: activeConfig?.daoist?.code || null,
      memoryLine: activeConfig?.memoryLine || null,
      lastExport: lastExportMeta
    };
  }

  return {
    setSummitTriggerVisible,
    openShichenModal,
    closeShichenModal,
    scrollToEpilogue,
    exportShichen,
    getState
  };
}
