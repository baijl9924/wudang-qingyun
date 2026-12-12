/**
 * Wudang V7 Epilogue & 「武当云海时辰笺」 Controller
 *
 * Editorial Xuan-Paper (#F6F1E7) + Ink (#141920) + Cinnabar (#8C2D23) + Gold (#D4AF6A)
 * Exported API Contract:
 *   export function initV7Epilogue({ onReturnTo3D, onPlayBell, getBehaviorStats } = {})
 *   -> { setSummitTriggerVisible(v), openShichenModal(opts), closeShichenModal(), scrollToEpilogue(), exportShichen(format), getState() }
 */

import { wudangAudio } from './v7-audio-engine.js?v=5';
import { initWudangFigurineShop } from './v7-figurine-shop.js?v=7';
import {
  V7_MOTIFS,
  CURATED_SEAL_CHARS,
  CLOUD_WONDER_META,
  POSTCARD_STAMPS,
  ensureArtworkImage,
  preloadShichenArtworks,
  computeDaoistTimestamp,
  resolveShichenDestiny,
  renderPostcardFront,
  renderPostcardBack,
  renderShichenExport
} from './v7-shichen-card.js?v=15';

// Built-in stop catalog mirroring all active 3D windows & Zixiao hotspots so behavior memory resolves cleanly
const DEFAULT_STOP_CATALOG = [
  { id: 'taizipo_wall',       title: '九曲黄河墙 · 丹壁随山行', altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taizipo_steps',      title: '一里四门 · 青阶云道',     altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'fuzhen_gate',        title: '复真仪门 · 云岩初步',     altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'twelve_beams',       title: '一柱十二梁 · 全木榫卯构', altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taiji_master',       title: '云深见势 · 孤崖云手',     altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taiji_cloud',        title: '太极拨云 · 以柔克刚',     altitudeM: 720,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_plaque',      title: '紫霄大殿 · 云外清都',     altitudeM: 780, actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_dougong',     title: '紫霄古殿 · 彩绘斗拱',     altitudeM: 780,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_tiles',       title: '紫霄青瓦 · 孔雀蓝釉',     altitudeM: 780,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_censer',      title: '紫霄宝鼎 · 崇台清烟',     altitudeM: 780,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'nanyan_dragon',      title: '龙头香远眺 · 俯看万峰低', altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'nanyan_overview',    title: '南岩云崖 · 绝壁飞檐',     altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'feishu_nanyan',      title: '南岩小飞鼠 · 灵鼯掠云壑', altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'nanyan_ancient_path',title: '南岩古道 · 悬崖暮岚',     altitudeM: 1180, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'wudang_mists_cliff', title: '大岳太和 · 云海天柱',     altitudeM: 1310, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'dragon_incense',     title: '元代龙头香 · 绝壁悬石梁', altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: 'golden_hall_3d',     title: '天柱金顶 · 永乐铜殿',     altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' },
  { id: 'xuanwu_summit',      title: '玄武龟蛇 · 水火既济',     altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' }
];

const REALM_CHAPTERS = [
  { id: 'gate',    label: '启门', altFallback: 180,  rulerLabel: '180M · 启门', shortLabel: '180M' },
  { id: 'redwall', label: '红墙', altFallback: 600,  rulerLabel: '600M · 红墙', shortLabel: '600M' },
  { id: 'zixiao',  label: '紫霄', altFallback: 780,  rulerLabel: '780M · 紫霄', shortLabel: '780M' },
  { id: 'nanyan',  label: '绝壁', altFallback: 1050, rulerLabel: '1050M · 南岩', shortLabel: '1050M' },
  { id: 'jinding', label: '金顶', altFallback: 1612, rulerLabel: '1612M · 金顶', shortLabel: '1612M' }
];

function mapAtlasItemFilter(item) {
  const cat = String(item.category || '');
  const act = String(item.act || '');
  const id = String(item.id || '').toLowerCase();
  if (cat.includes('金顶') || act.includes('第四境') || id.includes('jindian') || id.includes('jinding') || id.includes('sunrise') || id.includes('taihe') || id.includes('zijincheng')) return 'jinding';
  if (cat.includes('南岩') || act.includes('第三境') || id.includes('nanyan')) return 'nanyan';
  if (cat.includes('紫霄') || act.includes('第二境') || act.includes('琼台') || id.includes('zixiao') || id.includes('qiongtai') || id.includes('sanqing')) return 'zixiao';
  if (cat.includes('红墙') || act.includes('第一境') || id.includes('taizipo') || id.includes('fuzhen') || id.includes('yunyan') || id.includes('mozhen') || id.includes('wulong')) return 'redwall';
  return 'gate';
}

function parseAltitudeM(item, chapterId) {
  const src = `${item.place || ''} ${item.act || ''}`;
  const m = src.match(/(\d{3,4})\s*m/i);
  if (m) return Number(m[1]);
  const ch = REALM_CHAPTERS.find((c) => c.id === chapterId);
  return ch ? ch.altFallback : 600;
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

function sanitizeExternalUrl(url) {
  const s = String(url || '').trim();
  if (!/^https?:\/\//i.test(s)) return '#';
  return s;
}

export function initV7Epilogue({
  onReturnTo3D = () => {},
  onReturnToGate = null,
  onToggleAudio = null,
  onPlayBell = () => {},
  onSealChargeChange = null,
  getBehaviorStats = () => ({}),
  captureLive3DSnapshot = null
} = {}) {
  // Deferred preload state (kept off cold t=0 Hero landing waterfall while body.locked is active)
  let epiloguePreloaded = false;
  let epiloguePreloadTimer = 0;
  let bodyLockObserver = null;

  // DOM references
  const triggerEl = document.getElementById('shichenTrigger');
  const holdBtn = document.getElementById('shichenHoldBtn');
  const holdArc = document.getElementById('shichenHoldArc');
  const holdStatusEl = document.getElementById('shichenHoldStatus');
  const quickBtn = document.getElementById('shichenQuickBtn');
  const qiStageEl = document.getElementById('shichenQiStage');
  const sealBloomEl = document.getElementById('shichenSealBloom');

  const modalEl = document.getElementById('shichenModal');
  const modalBackdrop = document.getElementById('shichenBackdrop');
  const closeBtn = document.getElementById('shichenCloseBtn');
  const daoistCodeEl = document.getElementById('shichenDaoistCode');
  const memoryLineEl = document.getElementById('shichenMemoryLine');
  const cardStageEl = document.getElementById('shichenCardStage');
  const cardGlowEl = document.getElementById('shichenCardGlow');
  const cardTiltEl = document.getElementById('shichenCardTilt');
  const cardFlipperEl = document.getElementById('shichenCardFlipper');
  const frontCanvasEl = document.getElementById('shichenFrontCanvas');
  const backCanvasEl = document.getElementById('shichenBackCanvas');
  const frontSheenEl = cardStageEl ? cardStageEl.querySelector('.sh-card-sheen-front') : null;
  const backSheenEl = cardStageEl ? cardStageEl.querySelector('.sh-card-sheen-back') : null;
  const edgeGlintEls = cardStageEl ? Array.from(cardStageEl.querySelectorAll('.sh-edge-glint')) : [];
  const flipBtn = document.getElementById('shichenFlipBtn');
  const flipLabelEl = document.getElementById('shichenFlipLabel');
  const exportWallBtn = document.getElementById('shichenExportWallBtn');
  const exportCardBtn = document.getElementById('shichenExportCardBtn');
  const exportHintEl = document.getElementById('shichenExportHint');

  const epilogueEl = document.getElementById('epilogueSection');
  const epiShopEl = document.getElementById('epiShopSection');
  const epiGotoShopBtn = document.getElementById('epiGotoShopBtn');
  const epiTopShopBtn = document.getElementById('epiTopShopBtn');
  const epiFinShopBtn = document.getElementById('epiFinShopBtn');
  const epiOpenShichenBtn = document.getElementById('epiOpenShichenBtn');
  const epiReturn3DBtn = document.getElementById('epiReturn3DBtn');
  const epiTopShichenBtn = document.getElementById('epiTopShichenBtn');
  const epiTopReturnBtn = document.getElementById('epiTopReturnBtn');
  const epiAudioBtn = document.getElementById('epiAudioBtn');
  const epiFinShichenBtn = document.getElementById('epiFinShichenBtn');
  const epiFinGateBtn = document.getElementById('epiFinGateBtn');

  // 3D Perspective Gallery & Altitude Comb Ruler DOM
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
  let figurineShop = null;

  // Perspective Gallery physics state
  let catCur = 0;
  let catTarget = 0;
  let catActiveIdx = -1;
  let catRaf = 0;
  const catCards = new Map();
  let catBaseH = 340;
  let catStageW = 1280;
  let catStageH = 460;

  // Press-and-hold 1.2s Gather-Qi & Release-to-Cinnabar-Seal state machine
  // Phases: 'idle' -> 'charging' (0..1.2s) -> 'ready' (hold peak, awaiting release) -> 'stamping' (ink bloom)
  const HOLD_DURATION_MS = 1200;
  const AUTO_COMMIT_AFTER_FULL_MS = 1150;
  const HOLD_DEFAULT_TEXT = '长按太极 1.2 秒 · 聚气松手落印取笺';
  const ARC_CIRCUMFERENCE = 2 * Math.PI * 44; // r = 44 in SVG viewBox 0 0 100 100
  let holdPhase = 'idle';
  let holdProgressVal = 0;
  let holdStartTs = 0;
  let holdRaf = 0;
  let holdMidVibrated = false;
  let holdAutoCommitTimer = 0;
  let holdHintResetTimer = 0;
  let sealOpenTimer = 0;
  let sealResetTimer = 0;
  let holdBtnSealedTimer = 0;
  let holdPressX = 0.5;
  let holdPressY = 0.5;

  let modalReturnFocusEl = null;
  let lbReturnFocusEl = null;

  if (holdArc) {
    holdArc.style.strokeDasharray = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
    holdArc.style.strokeDashoffset = `${ARC_CIRCUMFERENCE.toFixed(2)}`;
  }
  if (triggerEl) triggerEl.inert = true;
  if (modalEl) modalEl.inert = true;
  if (lightboxEl) lightboxEl.inert = true;

  /* ==========================================================================
     1. ACT 4 FLOATING 1.2-SECOND GATHER-QI & RELEASE-TO-SEAL TAIJI RITUAL
     ========================================================================== */
  function clearHoldTimers() {
    if (holdRaf) { cancelAnimationFrame(holdRaf); holdRaf = 0; }
    if (holdAutoCommitTimer) { clearTimeout(holdAutoCommitTimer); holdAutoCommitTimer = 0; }
    if (holdHintResetTimer) { clearTimeout(holdHintResetTimer); holdHintResetTimer = 0; }
  }

  function syncQiStageOrigin() {
    if (!qiStageEl || !holdBtn) return;
    const rect = holdBtn.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      qiStageEl.style.setProperty('--qi-x', `${(rect.left + rect.width * 0.5).toFixed(1)}px`);
      qiStageEl.style.setProperty('--qi-y', `${(rect.top + rect.height * 0.5).toFixed(1)}px`);
    }
  }

  function setHoldStatusText(text, mode = '') {
    if (!holdStatusEl) return;
    holdStatusEl.textContent = text;
    holdStatusEl.classList.toggle('is-holding', mode === 'charging');
    holdStatusEl.classList.toggle('is-charged', mode === 'ready');
    holdStatusEl.classList.toggle('is-hint', mode === 'hint');
  }

  function setSummitTriggerVisible(visible) {
    if (visible) ensureEpiloguePreloaded();
    const next = !!visible && !modalOpen;
    if (triggerVisible === next) return;
    triggerVisible = next;
    if (triggerEl) {
      triggerEl.classList.toggle('visible', triggerVisible);
      triggerEl.inert = !triggerVisible;
      triggerEl.setAttribute('aria-hidden', triggerVisible ? 'false' : 'true');
    }
    if (!triggerVisible && (holdPhase === 'charging' || holdPhase === 'ready')) {
      cancelHold({ early: false });
    }
  }

  function setHoldProgress(u) {
    const clamped = Math.max(0, Math.min(1, u));
    holdProgressVal = clamped;
    const eased = clamped * clamped * (3 - 2 * clamped);
    if (holdArc) {
      holdArc.style.strokeDashoffset = `${(ARC_CIRCUMFERENCE * (1 - clamped)).toFixed(2)}`;
    }
    if (holdBtn) {
      holdBtn.style.setProperty('--hold-p', clamped.toFixed(3));
      holdBtn.style.setProperty('--taiji-rot', `${(eased * 360).toFixed(1)}deg`);
      holdBtn.style.setProperty('--bagua-rot', `${(-clamped * 180).toFixed(1)}deg`);
    }
    if (qiStageEl) {
      qiStageEl.style.setProperty('--qi', eased.toFixed(3));
    }
    try { onSealChargeChange?.(eased, holdPhase); } catch (_) {}
  }

  function cancelHold({ early = false } = {}) {
    const wasActive = holdPhase === 'charging' || holdPhase === 'ready';
    clearHoldTimers();
    holdPhase = 'idle';
    holdMidVibrated = false;
    if (holdBtn) holdBtn.classList.remove('is-holding', 'is-charged');
    if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged');
    setHoldProgress(0);
    if (wasActive) {
      try { wudangAudio?.releaseSealCharge?.({ completed: false }); } catch (_) {}
    }
    if (early) {
      setHoldStatusText('气未蓄满 · 长按 1.2 秒聚气后松手', 'hint');
      holdHintResetTimer = setTimeout(() => {
        holdHintResetTimer = 0;
        if (holdPhase === 'idle') setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      }, 1500);
    } else {
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
    }
  }

  function commitCinnabarSealBloom({ pressX = holdPressX, pressY = holdPressY, quick = false } = {}) {
    if (holdPhase === 'stamping' || modalOpen) return;
    clearHoldTimers();
    if (sealOpenTimer) { clearTimeout(sealOpenTimer); sealOpenTimer = 0; }
    if (sealResetTimer) { clearTimeout(sealResetTimer); sealResetTimer = 0; }

    const hadCharge = holdPhase === 'ready' || holdPhase === 'charging';
    holdPhase = 'stamping';
    syncQiStageOrigin();

    if (holdBtn) {
      if (holdBtnSealedTimer) { clearTimeout(holdBtnSealedTimer); holdBtnSealedTimer = 0; }
      holdBtn.classList.remove('is-holding', 'is-charged');
      holdBtn.classList.add('is-sealed');
      holdBtnSealedTimer = setTimeout(() => {
        holdBtnSealedTimer = 0;
        holdBtn.classList.remove('is-sealed');
      }, 650);
    }
    setHoldStatusText('朱砂落纸 · 启笺', 'ready');

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(24); } catch (_) {}
    }

    if (hadCharge && typeof wudangAudio?.releaseSealCharge === 'function') {
      try { wudangAudio.releaseSealCharge({ completed: true }); } catch (_) {}
    } else {
      try { wudangAudio?.playSealStamp?.({ gain: 0.58, pan: 0 }); } catch (_) {}
      try { wudangAudio?.playPaperFlip?.({ gain: 0.28, pan: 0.05 }); } catch (_) {}
      try { onPlayBell(); } catch (_) {}
    }

    // Release 3D camera breath cleanly as cinnabar ink blooms outward
    try { onSealChargeChange?.(0, 'stamped'); } catch (_) {}

    if (isReducedMotion()) {
      if (qiStageEl) qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
      setHoldProgress(0);
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      holdPhase = 'idle';
      openShichenModal({ pressX, pressY, fromSealBloom: true });
      return;
    }

    if (qiStageEl) {
      qiStageEl.classList.remove('is-active', 'is-charged', 'is-stamping');
      if (sealBloomEl) void sealBloomEl.offsetWidth; // restart keyframe cleanly on repeat stamps
      qiStageEl.classList.add('is-stamping');
    }

    const openDelayMs = quick ? 170 : 215;
    sealOpenTimer = setTimeout(() => {
      sealOpenTimer = 0;
      setHoldProgress(0);
      setHoldStatusText(HOLD_DEFAULT_TEXT, '');
      openShichenModal({ pressX, pressY, fromSealBloom: true });
    }, openDelayMs);

    sealResetTimer = setTimeout(() => {
      sealResetTimer = 0;
      if (qiStageEl) qiStageEl.classList.remove('is-stamping');
      if (holdPhase === 'stamping') holdPhase = 'idle';
    }, 760);
  }

  function tickHold(now) {
    if (holdPhase !== 'charging') return;
    const elapsed = now - holdStartTs;
    const u = Math.min(1, elapsed / HOLD_DURATION_MS);
    setHoldProgress(u);
    try { wudangAudio?.updateSealCharge?.(u); } catch (_) {}

    if (!holdMidVibrated && u >= 0.55) {
      holdMidVibrated = true;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(8); } catch (_) {}
      }
    }

    if (u < 0.36) {
      setHoldStatusText(`凝息聚气 · 云岚初聚 ${Math.round(u * 100)}%`, 'charging');
    } else if (u < 0.74) {
      setHoldStatusText(`铜罄渐鸣 · 灵气归元 ${Math.round(u * 100)}%`, 'charging');
    } else if (u < 1.0) {
      setHoldStatusText(`朱砂欲成 · 势满将发 ${Math.round(u * 100)}%`, 'charging');
    }

    if (u >= 1) {
      holdPhase = 'ready';
      holdRaf = 0;
      if (holdBtn) {
        holdBtn.classList.remove('is-holding');
        holdBtn.classList.add('is-charged');
      }
      if (qiStageEl) qiStageEl.classList.add('is-charged');
      setHoldStatusText('势满印成 · 松手落纸启笺', 'ready');
      try { onSealChargeChange?.(1.0, 'ready'); } catch (_) {}
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate([14, 28, 18]); } catch (_) {}
      }
      // Graceful safety auto-commit if user continues holding past peak without lifting finger
      holdAutoCommitTimer = setTimeout(() => {
        holdAutoCommitTimer = 0;
        if (holdPhase === 'ready') {
          commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
        }
      }, AUTO_COMMIT_AFTER_FULL_MS);
      return;
    }
    holdRaf = requestAnimationFrame(tickHold);
  }

  function beginHoldCharge(clientX, clientY) {
    if (holdPhase !== 'idle' || modalOpen) return;
    clearHoldTimers();
    holdPressX = Math.max(0.05, Math.min(0.95, clientX / Math.max(1, window.innerWidth)));
    holdPressY = Math.max(0.05, Math.min(0.95, clientY / Math.max(1, window.innerHeight)));
    holdPhase = 'charging';
    holdMidVibrated = false;
    holdStartTs = performance.now();
    syncQiStageOrigin();
    if (holdBtn) {
      if (holdBtnSealedTimer) { clearTimeout(holdBtnSealedTimer); holdBtnSealedTimer = 0; }
      holdBtn.classList.remove('is-sealed');
      holdBtn.classList.add('is-holding');
    }
    if (qiStageEl) qiStageEl.classList.add('is-active');
    setHoldStatusText('凝息聚气 · 云岚初聚 0%', 'charging');
    try { wudangAudio?.startSealCharge?.(); } catch (_) {}
    setHoldProgress(0.01);
    holdRaf = requestAnimationFrame(tickHold);
  }

  if (holdBtn) {
    holdBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      if (holdBtn.setPointerCapture && e.pointerId !== undefined) {
        try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (isReducedMotion()) {
        holdPressX = Math.max(0.05, Math.min(0.95, e.clientX / Math.max(1, window.innerWidth)));
        holdPressY = Math.max(0.05, Math.min(0.95, e.clientY / Math.max(1, window.innerHeight)));
        commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: true });
        return;
      }
      beginHoldCharge(e.clientX, e.clientY);
    });
    holdBtn.addEventListener('pointerup', (e) => {
      if (holdBtn.releasePointerCapture && e.pointerId !== undefined) {
        try { if (holdBtn.hasPointerCapture?.(e.pointerId)) holdBtn.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      if (holdPhase === 'ready') {
        commitCinnabarSealBloom({ pressX: holdPressX, pressY: holdPressY, quick: false });
      } else if (holdPhase === 'charging') {
        cancelHold({ early: true });
      }
    });
    holdBtn.addEventListener('pointercancel', () => {
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
    });
    holdBtn.addEventListener('pointerleave', (e) => {
      if ((holdPhase === 'charging' || holdPhase === 'ready') && (!holdBtn.hasPointerCapture || !holdBtn.hasPointerCapture(e.pointerId))) {
        cancelHold({ early: holdPhase === 'charging' });
      }
    });
    // Keyboard Enter/Space accessibility: quick press blooms seal cleanly
    holdBtn.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        commitCinnabarSealBloom({ pressX: 0.5, pressY: 0.48, quick: true });
      }
    });
    window.addEventListener('blur', () => {
      if (holdPhase === 'charging' || holdPhase === 'ready') cancelHold({ early: false });
    });
  }

  if (quickBtn) {
    quickBtn.addEventListener('click', () => {
      commitCinnabarSealBloom({ pressX: 0.52, pressY: 0.44, quick: true });
    });
  }

  /* ==========================================================================
     2. V9 ZERO-CONFIG CENTERED 3D DUAL-SIDED 「武当云海时辰笺」 MODAL
        3-Layer Tactile Motion:
          (1) 1.2s 3D Spin-In Entrance + Gold-Foil Sweep
          (2) Idle Gilded Breathing Sway (~8s cycle, ±6° Y / ±1.8° X)
          (3) 360° Horizontal Drag-to-Spin + Inertia + Magnetic Snap + 8px Gold Edges
     ========================================================================== */
  const SHICHEN_DEFAULT_HINT = '左右拖拽 360° 盘玩或轻点翻面 · 轻点朱砂白文印可换一字 · 武当实景鎏金典藏';
  const reducedMotionMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const isReducedMotion = () => Boolean(reducedMotionMq && reducedMotionMq.matches);

  let isCardBack = false;
  let frontMeta = null;
  let backMeta = null;
  let modalClockTimer = 0;

  const card3D = {
    rafId: 0,
    lastTs: 0,
    rotY: 0,
    rotX: 0,
    scale: 1,
    renderRotY: 0,
    renderRotX: 0,
    renderScale: 1,
    targetRotY: 0,
    targetRotX: 0,
    velY: 0,
    velX: 0,
    scaleVel: 0,
    entranceActive: false,
    entranceStartTs: 0,
    entranceDuration: 1.2,
    entranceFromY: -26,
    entranceFromX: 8,
    idlePhase: 0,
    idleBlend: 0,
    hovering: false,
    hoverNX: 0,
    hoverNY: 0,
    hoverCurX: 0,
    hoverCurY: 0,
    pointerDown: false,
    pointerId: null,
    hasDragged: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastMoveTs: 0,
    totalTravel: 0,
    dragVelY: 0,
    lastFaceIdx: 0,
    lastFlipSoundTs: 0,
    sheenX: 0,
    sheenY: 0,
    sheenOp: 0
  };

  function playCardFlipFoley() {
    // Routed through unified spatial Web Audio engine (respects global mute + courtyard IR!)
    wudangAudio.playPaperFlip({ gain: 0.44, pan: isCardBack ? 0.14 : -0.14 });
  }

  function playSealStampFoley() {
    // Physically modeled Shoushan stone seal on Xuan paper (replaces raw 528Hz sine beep!)
    wudangAudio.playSealStamp({ gain: 0.56, pan: 0 });
  }

  function faceIndexFromAngle(deg) {
    return Math.round(deg / 180);
  }

  function isBackFaceIndex(idx) {
    return ((idx % 2) + 2) % 2 === 1;
  }

  function syncCardSideUI(nextBack, withSound = false) {
    isCardBack = !!nextBack;
    if (cardFlipperEl) cardFlipperEl.classList.toggle('is-back', isCardBack);
    if (flipBtn) flipBtn.classList.toggle('on-back', isCardBack);
    if (flipLabelEl) flipLabelEl.textContent = isCardBack ? '翻回正面 · 细赏馆藏画境' : '翻面细赏花笺背面';
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    if (withSound) {
      const now = performance.now();
      if (now - card3D.lastFlipSoundTs > 180) {
        card3D.lastFlipSoundTs = now;
        playCardFlipFoley();
      }
    }
  }

  function syncFaceFromAngle(deg, withSound = false) {
    const idx = faceIndexFromAngle(deg);
    if (idx !== card3D.lastFaceIdx) {
      card3D.lastFaceIdx = idx;
      syncCardSideUI(isBackFaceIndex(idx), withSound);
    }
  }

  function applyCard3DVisuals(ry, rx, sc, sx, sy, sOp) {
    card3D.renderRotY = ry;
    card3D.renderRotX = rx;
    card3D.renderScale = sc;

    const radY = (ry * Math.PI) / 180;
    const sinY = Math.sin(radY);
    const absSinY = Math.abs(sinY);
    const absCosY = Math.abs(Math.cos(radY));

    // Gently recede along -Z as card turns toward ±90° so the near edge never overlaps header text or dock buttons
    const pullZ = -(absSinY * 220);

    if (cardTiltEl) {
      cardTiltEl.style.transform = `translate3d(0, 0, ${pullZ.toFixed(1)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateX(${rx.toFixed(2)}deg)`;
    }
    if (cardFlipperEl) {
      cardFlipperEl.style.transform = `rotateY(${ry.toFixed(2)}deg)`;
    }

    // Dynamic metallic glint along the 8px brushed-gold side rims peaking near ±90°
    if (edgeGlintEls.length) {
      const glintOp = (0.16 + 0.84 * Math.pow(absSinY, 1.25)).toFixed(3);
      for (let i = 0; i < edgeGlintEls.length; i++) {
        edgeGlintEls[i].style.opacity = glintOp;
      }
    }

    // Dynamic museum plinth floor glow narrows naturally as card rotates edge-on
    if (cardGlowEl) {
      const glowScaleX = (0.28 + 0.72 * absCosY).toFixed(3);
      const glowShiftX = (sinY * 14).toFixed(1);
      const glowOp = (0.52 + 0.48 * absCosY).toFixed(3);
      cardGlowEl.style.transform = `translate3d(${glowShiftX}px, 0, 0) scaleX(${glowScaleX})`;
      cardGlowEl.style.opacity = glowOp;
    }

    // Composite-only specular foil sweep (translate3d + opacity, zero paint repaints)
    const tx = Math.max(-24, Math.min(24, sx * 24));
    const ty = Math.max(-18, Math.min(18, sy * 18));
    const clampedOp = Math.max(0, Math.min(0.85, sOp)).toFixed(3);
    if (frontSheenEl) {
      frontSheenEl.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0)`;
      frontSheenEl.style.opacity = clampedOp;
    }
    if (backSheenEl) {
      backSheenEl.style.transform = `translate3d(${(-tx).toFixed(2)}%, ${ty.toFixed(2)}%, 0)`;
      backSheenEl.style.opacity = clampedOp;
    }
  }

  function stopCard3DLoop() {
    if (card3D.rafId) {
      cancelAnimationFrame(card3D.rafId);
      card3D.rafId = 0;
    }
  }

  function stepCard3D(now) {
    card3D.rafId = 0;
    if (!modalOpen) return;

    const rawDt = card3D.lastTs ? (now - card3D.lastTs) / 1000 : 1 / 60;
    card3D.lastTs = now;
    const dt = Math.max(0.001, Math.min(0.16, rawDt));
    const reduced = isReducedMotion();

    let renderY = card3D.rotY;
    let renderX = card3D.rotX;
    let renderS = card3D.scale;
    let targetSheenX = 0;
    let targetSheenY = 0;
    let targetSheenOp = 0;
    let keepRunning = !reduced;

    if (card3D.entranceActive) {
      const elapsedSec = Math.max(0, (now - card3D.entranceStartTs) / 1000);
      const t = Math.min(1, elapsedSec / card3D.entranceDuration);
      const ease = 1 - Math.pow(1 - t, 3.6);
      card3D.rotY = card3D.entranceFromY * (1 - ease);
      card3D.rotX = card3D.entranceFromX * (1 - ease);
      card3D.scale = 0.955 + 0.045 * ease;
      renderY = card3D.rotY;
      renderX = card3D.rotX;
      renderS = card3D.scale;

      // Diagonal gold-foil light sweep during 1.2s entrance spin-in
      const sweep = Math.min(1, t / 0.92);
      const sweepEase = 1 - Math.pow(1 - sweep, 2.2);
      card3D.sheenX = -0.82 + 1.64 * sweepEase;
      card3D.sheenY = -0.32 + 0.64 * sweepEase;
      card3D.sheenOp = Math.sin(Math.PI * sweep) * 0.74;

      if (t >= 1) {
        card3D.entranceActive = false;
        card3D.rotY = 0;
        card3D.rotX = 0;
        card3D.scale = 1;
        card3D.targetRotY = 0;
        card3D.targetRotX = 0;
        card3D.velY = 0;
        card3D.velX = 0;
        card3D.idlePhase = 0;
        card3D.idleBlend = 0;
      }
      applyCard3DVisuals(renderY, renderX, renderS, card3D.sheenX, card3D.sheenY, card3D.sheenOp);
      card3D.rafId = requestAnimationFrame(stepCard3D);
      return;
    }

    if (card3D.pointerDown) {
      keepRunning = true;
      card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 7);
      card3D.hoverCurX += (0 - card3D.hoverCurX) * (1 - Math.exp(-12 * dt));
      card3D.hoverCurY += (0 - card3D.hoverCurY) * (1 - Math.exp(-12 * dt));
      renderY = card3D.rotY;
      renderX = card3D.rotX;
      renderS = card3D.scale;

      const radY = (renderY * Math.PI) / 180;
      targetSheenX = Math.sin(radY) * 0.78;
      targetSheenY = Math.max(-0.5, Math.min(0.5, -renderX / 22));
      targetSheenOp = card3D.hasDragged ? (0.34 + 0.42 * Math.abs(Math.sin(radY * 1.35))) : 0.48;
    } else {
      // Critically/near-critically damped magnetic spring to nearest 0° / 180° face (sub-stepped for frame-rate independence)
      const subSteps = Math.min(10, Math.max(1, Math.ceil(dt / 0.014)));
      const h = dt / subSteps;
      const kY = 48;
      const cY = 12.2;
      const kX = 64;
      const cX = 14.4;
      const kS = 140;
      const cS = 20;

      for (let i = 0; i < subSteps; i++) {
        const ay = (card3D.targetRotY - card3D.rotY) * kY - card3D.velY * cY;
        card3D.velY += ay * h;
        card3D.rotY += card3D.velY * h;

        const ax = (card3D.targetRotX - card3D.rotX) * kX - card3D.velX * cX;
        card3D.velX += ax * h;
        card3D.rotX += card3D.velX * h;

        const as = (1 - card3D.scale) * kS - card3D.scaleVel * cS;
        card3D.scaleVel += as * h;
        card3D.scale += card3D.scaleVel * h;
      }

      const settledY = Math.abs(card3D.targetRotY - card3D.rotY) < 0.22 && Math.abs(card3D.velY) < 0.6;
      const settledX = Math.abs(card3D.targetRotX - card3D.rotX) < 0.12 && Math.abs(card3D.velX) < 0.35;
      const settledS = Math.abs(1 - card3D.scale) < 0.001 && Math.abs(card3D.scaleVel) < 0.008;

      if (settledY) {
        card3D.rotY = card3D.targetRotY;
        card3D.velY = 0;
        // Silently normalize multi-turn angles modulo 360° (0° front / 180° back) with zero visual jump
        const normY = isBackFaceIndex(faceIndexFromAngle(card3D.targetRotY)) ? 180 : 0;
        card3D.rotY = normY;
        card3D.targetRotY = normY;
        card3D.lastFaceIdx = normY === 180 ? 1 : 0;
      }
      if (settledX) {
        card3D.rotX = card3D.targetRotX;
        card3D.velX = 0;
      }
      if (settledS) {
        card3D.scale = 1;
        card3D.scaleVel = 0;
      }

      const isSpinning = Math.abs(card3D.targetRotY - card3D.rotY) > 1.8 || Math.abs(card3D.velY) > 8;
      if (isSpinning || !settledY || !settledX || !settledS) {
        keepRunning = true;
      }

      // Smooth hover tilt (desktop fine pointer only)
      const hoverLerp = 1 - Math.exp(-9 * dt);
      const wantHoverY = (!reduced && card3D.hovering && !isSpinning) ? card3D.hoverNX * 15.5 : 0;
      const wantHoverX = (!reduced && card3D.hovering && !isSpinning) ? -card3D.hoverNY * 10.5 : 0;
      card3D.hoverCurY += (wantHoverY - card3D.hoverCurY) * hoverLerp;
      card3D.hoverCurX += (wantHoverX - card3D.hoverCurX) * hoverLerp;

      // Gentle idle "gilded breathing sway" (~8.1s period, ±6° Y / ±1.8° X) when untouched
      if (!reduced && !card3D.hovering && !isSpinning) {
        card3D.idleBlend = Math.min(1, card3D.idleBlend + dt * 1.15);
        card3D.idlePhase += dt;
      } else {
        card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 4.5);
      }

      const swayY = Math.sin(card3D.idlePhase * 0.78) * 6.0 * card3D.idleBlend;
      const swayX = Math.sin(card3D.idlePhase * 0.56 + 0.7) * 1.8 * card3D.idleBlend;

      renderY = card3D.rotY + swayY + card3D.hoverCurY;
      renderX = card3D.rotX + swayX + card3D.hoverCurX;
      renderS = card3D.scale;

      if (isSpinning) {
        const radY = (renderY * Math.PI) / 180;
        targetSheenX = Math.sin(radY) * 0.75;
        targetSheenY = -renderX / 24;
        targetSheenOp = 0.28 + 0.44 * Math.abs(Math.sin(radY * 1.3));
      } else if (card3D.hovering && !reduced) {
        targetSheenX = card3D.hoverNX * 1.45;
        targetSheenY = card3D.hoverNY * 1.05;
        targetSheenOp = 0.62;
      } else if (!reduced && card3D.idleBlend > 0.01) {
        targetSheenX = Math.sin(card3D.idlePhase * 0.78) * 0.56;
        targetSheenY = Math.cos(card3D.idlePhase * 0.56 + 0.7) * 0.22;
        targetSheenOp = (0.20 + 0.18 * (0.5 + 0.5 * Math.cos(card3D.idlePhase * 0.78))) * card3D.idleBlend;
      } else {
        targetSheenX = 0;
        targetSheenY = 0;
        targetSheenOp = 0;
      }
    }

    const sheenLerp = 1 - Math.exp(-8.5 * dt);
    card3D.sheenX += (targetSheenX - card3D.sheenX) * sheenLerp;
    card3D.sheenY += (targetSheenY - card3D.sheenY) * sheenLerp;
    card3D.sheenOp += (targetSheenOp - card3D.sheenOp) * sheenLerp;

    applyCard3DVisuals(renderY, renderX, renderS, card3D.sheenX, card3D.sheenY, card3D.sheenOp);

    if (keepRunning) {
      card3D.rafId = requestAnimationFrame(stepCard3D);
    }
  }

  function startCard3DLoop() {
    if (!modalOpen || card3D.rafId) return;
    card3D.lastTs = performance.now();
    card3D.rafId = requestAnimationFrame(stepCard3D);
  }

  function flipCardByStep(dir = 1, withSound = true) {
    card3D.entranceActive = false;
    card3D.idleBlend = 0;
    const baseIdx = faceIndexFromAngle(card3D.targetRotY);
    const nextIdx = baseIdx + (dir < 0 ? -1 : 1);
    card3D.targetRotY = nextIdx * 180;
    card3D.targetRotX = 0;
    card3D.lastFaceIdx = nextIdx;
    syncCardSideUI(isBackFaceIndex(nextIdx), withSound);

    if (isReducedMotion()) {
      const normY = isBackFaceIndex(nextIdx) ? 180 : 0;
      card3D.rotY = normY;
      card3D.targetRotY = normY;
      card3D.rotX = 0;
      card3D.velY = 0;
      card3D.velX = 0;
      card3D.lastFaceIdx = normY === 180 ? 1 : 0;
      applyCard3DVisuals(normY, 0, 1, 0, 0, 0);
    } else {
      startCard3DLoop();
    }
  }

  function setCardSide(nextBack, withSound = true) {
    const wantBack = !!nextBack;
    if (wantBack === isCardBack && !card3D.entranceActive) {
      syncCardSideUI(wantBack, false);
      return;
    }
    flipCardByStep(1, withSound);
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
    let destiny = resolveShichenDestiny(mergedBehavior, now, catalog, currentAlt);
    if (opts.motifId) {
      const explicitMotif = V7_MOTIFS.find((m) => m.id === opts.motifId);
      if (explicitMotif) {
        destiny = {
          ...destiny,
          motif: explicitMotif,
          edition: explicitMotif,
          paletteId: explicitMotif.paletteId,
          stampId: explicitMotif.stampId,
          altitude: explicitMotif.alt || currentAlt || 1612,
          hexChar: explicitMotif.hexChar,
          hexName: explicitMotif.hexName,
          mountainTitle: explicitMotif.mountainTitle,
          sealChar: explicitMotif.hexChar,
          daoist: computeDaoistTimestamp(now, explicitMotif.hexChar),
          memoryLine: `在武当造物展馆细赏海拔 ${explicitMotif.alt}m《${explicitMotif.fullTitle}》，此刻武当山色与昼夜百刻时辰已为你鎏金封缄。`
        };
      }
    }

    return {
      ...destiny,
      liveSnapshot: null,
      pressX: opts.pressX ?? 0.5,
      pressY: opts.pressY ?? 0.48,
      sealTimestampMs: now.getTime()
    };
  }

  function syncShichenHeader() {
    if (!activeConfig) return;
    const altVal = activeConfig.altitude || activeConfig.motif?.alt || 1612;
    const wonderNames = (activeConfig.unlockedWonders || [])
      .map((id) => CLOUD_WONDER_META[id]?.label)
      .filter(Boolean);
    if (daoistCodeEl) {
      daoistCodeEl.textContent = '';
      daoistCodeEl.appendChild(document.createTextNode(`${activeConfig.daoist.code}  ·  ALT ${altVal}M`));
      if (wonderNames.length) {
        const badgeLine = document.createElement('span');
        badgeLine.style.display = 'block';
        badgeLine.style.marginTop = '4px';
        badgeLine.style.opacity = '0.92';
        badgeLine.textContent = `云海印记：${wonderNames.join(' · ')}`;
        daoistCodeEl.appendChild(badgeLine);
      }
    }
    if (memoryLineEl) memoryLineEl.textContent = activeConfig.memoryLine;
  }

  function redrawShichenPreview({ backOnly = false } = {}) {
    if (!activeConfig) return null;
    const onReady = () => { if (modalOpen && activeConfig) redrawShichenPreview(); };
    if (!backOnly && frontCanvasEl) frontMeta = renderPostcardFront(frontCanvasEl, activeConfig, onReady);
    if (backCanvasEl) backMeta = renderPostcardBack(backCanvasEl, activeConfig, onReady);
    lastRenderMeta = isCardBack ? backMeta : frontMeta;
    syncShichenHeader();
    return lastRenderMeta;
  }

  function openShichenModal(opts = {}) {
    ensureEpiloguePreloaded();
    if (!modalOpen) modalReturnFocusEl = document.activeElement;
    activeConfig = buildResolvedConfig(opts);
    modalOpen = true;
    setSummitTriggerVisible(false);
    stopCard3DLoop();

    card3D.lastFaceIdx = 0;
    syncCardSideUI(false, false);
    if (exportHintEl) exportHintEl.textContent = SHICHEN_DEFAULT_HINT;

    card3D.pointerDown = false;
    card3D.pointerId = null;
    card3D.hasDragged = false;
    card3D.hovering = false;
    card3D.hoverCurX = 0;
    card3D.hoverCurY = 0;
    card3D.velY = 0;
    card3D.velX = 0;
    card3D.scaleVel = 0;
    card3D.idlePhase = 0;
    card3D.idleBlend = 0;
    card3D.targetRotY = 0;
    card3D.targetRotX = 0;
    if (cardStageEl) {
      cardStageEl.classList.remove('is-dragging', 'is-seal-hover');
    }

    if (isReducedMotion()) {
      card3D.entranceActive = false;
      card3D.rotY = 0;
      card3D.rotX = 0;
      card3D.scale = 1;
      applyCard3DVisuals(0, 0, 1, 0, 0, 0);
    } else {
      card3D.entranceActive = true;
      card3D.entranceStartTs = performance.now();
      card3D.rotY = card3D.entranceFromY;
      card3D.rotX = card3D.entranceFromX;
      card3D.scale = 0.955;
      card3D.sheenX = -0.82;
      card3D.sheenY = -0.32;
      card3D.sheenOp = 0;
      applyCard3DVisuals(card3D.rotY, card3D.rotX, card3D.scale, card3D.sheenX, card3D.sheenY, 0);
    }

    if (modalEl) {
      modalEl.classList.toggle('from-seal', Boolean(opts.fromSealBloom));
      modalEl.classList.add('open');
      modalEl.inert = false;
      modalEl.setAttribute('aria-hidden', 'false');
    }
    document.body.classList.add('shichen-open');
    wudangAudio?.setInspectDucking?.(true);
    if (closeBtn) requestAnimationFrame(() => { if (modalOpen) closeBtn.focus({ preventScroll: true }); });

    redrawShichenPreview();
    if (!isReducedMotion()) startCard3DLoop();
    if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
      Promise.allSettled([
        document.fonts.load('400 32px "WudangSerif"'),
        document.fonts.load('600 32px "WudangSerif"'),
        document.fonts.load('400 32px "WudangKai"')
      ]).then(() => {
        if (modalOpen && activeConfig) redrawShichenPreview();
      });
    }
    if (modalClockTimer) clearInterval(modalClockTimer);
    modalClockTimer = setInterval(() => {
      if (!modalOpen || !activeConfig) return;
      const prevKe100 = activeConfig.daoist?.ke100Num;
      activeConfig.daoist = computeDaoistTimestamp(new Date(), activeConfig.hexChar || activeConfig.motif?.hexChar || '丰');
      redrawShichenPreview({ backOnly: activeConfig.daoist.ke100Num === prevKe100 });
    }, 6400);
    return getState();
  }

  let saveSheetEl = null;
  let saveSheetBlobUrl = null;
  function closeSavePreview() {
    if (saveSheetEl) {
      saveSheetEl.classList.remove('open');
      saveSheetEl.inert = true;
      saveSheetEl.setAttribute('aria-hidden', 'true');
    }
    if (saveSheetBlobUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(saveSheetBlobUrl); } catch (_) {}
      saveSheetBlobUrl = null;
    }
  }
  function openSavePreview(imgUrl, label, fingerprintHex, isObjectUrl = false) {
    if (!modalEl) return;
    if (saveSheetBlobUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(saveSheetBlobUrl); } catch (_) {}
    }
    saveSheetBlobUrl = isObjectUrl ? imgUrl : null;
    if (!saveSheetEl) {
      saveSheetEl = document.createElement('div');
      saveSheetEl.className = 'sh-save-sheet';
      saveSheetEl.setAttribute('role', 'dialog');
      saveSheetEl.setAttribute('aria-modal', 'true');
      saveSheetEl.innerHTML = `
        <div class="sh-save-card">
          <div class="sh-save-head sans">
            <span class="sh-save-tip">长按下方图片即可保存至手机相册</span>
            <button class="sh-save-close" type="button">关闭</button>
          </div>
          <img class="sh-save-img" alt="武当云海时辰笺成图" />
          <p class="sh-save-sub sans"></p>
        </div>
      `;
      saveSheetEl.addEventListener('click', (e) => {
        if (e.target === saveSheetEl || (e.target.closest && e.target.closest('.sh-save-close'))) {
          closeSavePreview();
        }
      });
      modalEl.appendChild(saveSheetEl);
    }
    const imgEl = saveSheetEl.querySelector('.sh-save-img');
    const subEl = saveSheetEl.querySelector('.sh-save-sub');
    if (imgEl) imgEl.src = imgUrl;
    if (subEl) subEl.textContent = `${label} · 唯一时辰印记 #${fingerprintHex}`;
    saveSheetEl.classList.add('open');
    saveSheetEl.inert = false;
    saveSheetEl.setAttribute('aria-hidden', 'false');
    const scBtn = saveSheetEl.querySelector('.sh-save-close');
    if (scBtn) requestAnimationFrame(() => scBtn.focus({ preventScroll: true }));
  }

  function closeShichenModal() {
    if (!modalOpen) return;
    closeSavePreview();
    modalOpen = false;
    stopCard3DLoop();
    card3D.pointerDown = false;
    card3D.pointerId = null;
    card3D.hasDragged = false;
    card3D.hovering = false;
    card3D.entranceActive = false;
    if (cardStageEl) {
      cardStageEl.classList.remove('is-dragging', 'is-seal-hover');
    }
    if (modalClockTimer) {
      clearInterval(modalClockTimer);
      modalClockTimer = 0;
    }
    if (modalEl) {
      modalEl.classList.remove('open', 'from-seal');
      modalEl.inert = true;
      modalEl.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('shichen-open');
    if (lightboxIdx < 0) wudangAudio?.setInspectDucking?.(false);
    if (modalReturnFocusEl && modalReturnFocusEl.isConnected && typeof modalReturnFocusEl.focus === 'function') {
      try { modalReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    modalReturnFocusEl = null;
    if (figurineShop && typeof figurineShop.wakeLoop === 'function') figurineShop.wakeLoop();
  }

  function exportShichen(format = 'postcard', _imgAwaited = false) {
    ensureEpiloguePreloaded();
    if (!activeConfig) activeConfig = buildResolvedConfig();
    if (!_imgAwaited) {
      const pending = [];
      const motifImg = activeConfig?.motif?.img;
      if (motifImg && !ensureArtworkImage(motifImg)) pending.push(motifImg);
      if (format !== 'wallpaper') {
        const stampObj = POSTCARD_STAMPS[activeConfig?.stampId || activeConfig?.motif?.stampId] || POSTCARD_STAMPS.jinding;
        if (stampObj?.img && !ensureArtworkImage(stampObj.img)) pending.push(stampObj.img);
      }
      if (pending.length) {
        let left = pending.length;
        const done = () => {
          left -= 1;
          if (left <= 0) exportShichen(format, true);
        };
        pending.forEach((u) => ensureArtworkImage(u, done));
        return;
      }
    }
    const res = renderShichenExport(activeConfig, format, { includeDataUrl: false });
    const label = format === 'wallpaper'
      ? '9:16 鎏金锁屏壁纸（1080×1920）'
      : '双面典藏明信片（1200×1600）';
    const isInAppWebView = typeof navigator !== 'undefined' && /MicroMessenger|MQQBrowser|Weibo/i.test(navigator.userAgent || '');

    lastExportMeta = {
      format,
      width: res.width,
      height: res.height,
      filename: res.filename,
      fingerprintHex: res.fingerprintHex,
      dataUrlLength: 0
    };

    const deliverUrl = (url, isObjectUrl) => {
      if (isInAppWebView) {
        openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
        if (exportHintEl) {
          exportHintEl.textContent = `请长按弹出成图保存至相册 · 唯一时辰印记 #${res.fingerprintHex}`;
        }
        return;
      }
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch (_) {
        openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
        return;
      }
      if (isObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 15000);
      }
      if (exportHintEl) {
        exportHintEl.textContent = `已保存 ${label} · 唯一时辰印记 #${res.fingerprintHex}`;
      }
    };

    if (res.canvas && typeof res.canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      if (exportHintEl) exportHintEl.textContent = `正在封缄高清成图（${label}）……`;
      res.canvas.toBlob((blob) => {
        if (blob) {
          lastExportMeta.blobSize = blob.size;
          deliverUrl(URL.createObjectURL(blob), true);
        } else {
          const fallbackUrl = res.canvas.toDataURL('image/png');
          lastExportMeta.dataUrlLength = fallbackUrl.length;
          deliverUrl(fallbackUrl, false);
        }
      }, 'image/png');
    } else if (res.canvas) {
      const dataUrl = res.canvas.toDataURL('image/png');
      lastExportMeta.dataUrlLength = dataUrl.length;
      deliverUrl(dataUrl, false);
    }
    return lastExportMeta;
  }

  function isPointOverSeal(clientX, clientY) {
    if (!activeConfig) return false;
    const cosY = Math.cos((card3D.renderRotY * Math.PI) / 180);
    if (Math.abs(cosY) < 0.42) return false;
    const showingBack = cosY < 0;
    const canvasNode = showingBack ? backCanvasEl : frontCanvasEl;
    const meta = showingBack ? backMeta : frontMeta;
    if (!canvasNode || !meta?.sealBox) return false;
    const rect = canvasNode.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return false;
    const cx = ((clientX - rect.left) / rect.width) * canvasNode.width;
    const cy = ((clientY - rect.top) / rect.height) * canvasNode.height;
    const sb = meta.sealBox;
    return cx >= sb.x - 24 && cx <= sb.x + sb.size + 24 && cy >= sb.y - 24 && cy <= sb.y + sb.size + 24;
  }

  function triggerSealCycle() {
    if (!activeConfig) return;
    const curIdx = CURATED_SEAL_CHARS.indexOf(activeConfig.sealChar);
    activeConfig.sealChar = CURATED_SEAL_CHARS[(curIdx + 1) % CURATED_SEAL_CHARS.length];
    playSealStampFoley();
    redrawShichenPreview();
    if (exportHintEl) exportHintEl.textContent = `已重落朱砂白文印「${activeConfig.sealChar}」`;
    // Subtle physical stamp recoil on the gilded card
    if (!isReducedMotion()) {
      card3D.scaleVel = -0.34;
      card3D.velX += 26;
      startCard3DLoop();
    }
  }

  // Unified 360° Drag-to-Spin + Hover Tilt + Click-vs-Drag Decoupling on #shichenCardStage
  if (cardStageEl && cardTiltEl && cardFlipperEl) {
    const DRAG_THRESHOLD_PX = 6;

    cardStageEl.addEventListener('pointerdown', (e) => {
      if (!modalOpen) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      // Bake currently rendered pose into base pose so handoff from entrance/sway/hover has zero jump
      card3D.rotY = card3D.renderRotY;
      card3D.rotX = card3D.renderRotX;
      card3D.scale = card3D.renderScale;
      card3D.entranceActive = false;
      card3D.idleBlend = 0;
      card3D.hoverCurX = 0;
      card3D.hoverCurY = 0;
      card3D.velY = 0;
      card3D.velX = 0;
      card3D.dragVelY = 0;

      card3D.pointerDown = true;
      card3D.pointerId = e.pointerId;
      card3D.hasDragged = false;
      card3D.startX = e.clientX;
      card3D.startY = e.clientY;
      card3D.lastX = e.clientX;
      card3D.lastY = e.clientY;
      card3D.lastMoveTs = performance.now();
      card3D.totalTravel = 0;

      try { cardStageEl.setPointerCapture(e.pointerId); } catch (_) {}
      startCard3DLoop();
    });

    cardStageEl.addEventListener('pointermove', (e) => {
      if (!modalOpen) return;

      if (card3D.pointerDown && e.pointerId === card3D.pointerId) {
        const dx = e.clientX - card3D.lastX;
        const dy = e.clientY - card3D.lastY;
        card3D.totalTravel += Math.hypot(dx, dy);
        card3D.lastX = e.clientX;
        card3D.lastY = e.clientY;

        const now = performance.now();
        const dtSec = Math.max(0.008, Math.min(0.06, (now - card3D.lastMoveTs) / 1000));
        card3D.lastMoveTs = now;

        if (!card3D.hasDragged && card3D.totalTravel >= DRAG_THRESHOLD_PX) {
          card3D.hasDragged = true;
          cardStageEl.classList.add('is-dragging');
          cardStageEl.classList.remove('is-seal-hover');
        }

        if (card3D.hasDragged) {
          const stageW = Math.max(260, cardStageEl.clientWidth || 640);
          const degPerPx = Math.min(0.68, Math.max(0.42, 310 / stageW));
          const dRotY = dx * degPerPx;
          card3D.rotY += dRotY;
          card3D.rotX = Math.max(-15, Math.min(15, card3D.rotX - dy * 0.16));

          const instVelY = dRotY / dtSec;
          card3D.dragVelY = card3D.dragVelY * 0.52 + instVelY * 0.48;
          syncFaceFromAngle(card3D.rotY, true);
        }
        return;
      }

      if (e.pointerType === 'mouse' && !card3D.pointerDown) {
        const rect = cardStageEl.getBoundingClientRect();
        card3D.hovering = true;
        card3D.hoverNX = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5));
        card3D.hoverNY = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5));
        cardStageEl.classList.toggle('is-seal-hover', isPointOverSeal(e.clientX, e.clientY));
      }
    });

    const finishCardPointer = (e) => {
      if (!card3D.pointerDown || e.pointerId !== card3D.pointerId) return;
      card3D.pointerDown = false;
      card3D.pointerId = null;
      try {
        if (cardStageEl.hasPointerCapture(e.pointerId)) {
          cardStageEl.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      cardStageEl.classList.remove('is-dragging');

      if (e.type === 'pointerup' && !card3D.hasDragged) {
        // Crisp click/tap (<6px travel): seal cycles character; card body flips 180°
        if (isPointOverSeal(e.clientX, e.clientY)) {
          const nearestIdx = faceIndexFromAngle(card3D.rotY);
          card3D.targetRotY = nearestIdx * 180;
          card3D.targetRotX = 0;
          triggerSealCycle();
          return;
        }
        const rect = cardStageEl.getBoundingClientRect();
        const clickRatioX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const dir = clickRatioX < 0.35 ? -1 : 1;
        card3D.targetRotY = faceIndexFromAngle(card3D.rotY) * 180;
        flipCardByStep(dir, true);
        return;
      }

      // Drag release: project angular momentum and magnetically snap to nearest 0° / 180° face
      const sinceMove = performance.now() - card3D.lastMoveTs;
      const releaseVel = sinceMove > 110
        ? 0
        : Math.max(-960, Math.min(960, card3D.dragVelY));

      let projected = card3D.rotY + releaseVel * 0.20;
      const curIdx = faceIndexFromAngle(card3D.rotY);
      const projIdx = faceIndexFromAngle(projected);
      if (projIdx === curIdx && Math.abs(releaseVel) > 150) {
        const deltaFromBase = card3D.rotY - curIdx * 180;
        if (Math.abs(deltaFromBase) > 22 && Math.sign(deltaFromBase) === Math.sign(releaseVel)) {
          projected = (curIdx + Math.sign(releaseVel)) * 180;
        }
      }

      const snapIdx = faceIndexFromAngle(projected);
      card3D.targetRotY = snapIdx * 180;
      card3D.targetRotX = 0;
      card3D.velY = releaseVel * 0.72;
      card3D.velX = 0;
      card3D.hasDragged = false;

      if (snapIdx !== card3D.lastFaceIdx) {
        card3D.lastFaceIdx = snapIdx;
        syncCardSideUI(isBackFaceIndex(snapIdx), true);
      } else {
        syncCardSideUI(isBackFaceIndex(snapIdx), false);
      }

      if (isReducedMotion()) {
        const normY = isBackFaceIndex(snapIdx) ? 180 : 0;
        card3D.rotY = normY;
        card3D.targetRotY = normY;
        card3D.rotX = 0;
        card3D.velY = 0;
        card3D.velX = 0;
        card3D.lastFaceIdx = normY === 180 ? 1 : 0;
        applyCard3DVisuals(normY, 0, 1, 0, 0, 0);
      } else {
        startCard3DLoop();
      }
    };

    cardStageEl.addEventListener('pointerup', finishCardPointer);
    cardStageEl.addEventListener('pointercancel', finishCardPointer);
    cardStageEl.addEventListener('pointerleave', () => {
      card3D.hovering = false;
      cardStageEl.classList.remove('is-seal-hover');
    });
  }

  if (flipBtn) flipBtn.addEventListener('click', () => flipCardByStep(1, true));
  if (closeBtn) closeBtn.addEventListener('click', closeShichenModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeShichenModal);
  if (exportWallBtn) exportWallBtn.addEventListener('click', () => exportShichen('wallpaper'));
  if (exportCardBtn) exportCardBtn.addEventListener('click', () => exportShichen('postcard'));

  /* ==========================================================================
     3. ACT 5 · 终 · 墨黛暗幕极简画册（3D 透视无框画廊 + 1px 细线行旅索引）
     ========================================================================== */
  function openLightbox(idx) {
    if (!lightboxEl || !atlasItems.length) return;
    if (!lightboxEl.classList.contains('open')) lbReturnFocusEl = document.activeElement;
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
    lightboxEl.inert = false;
    lightboxEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    wudangAudio?.setInspectDucking?.(true);
    if (lbCloseBtn) requestAnimationFrame(() => lbCloseBtn.focus({ preventScroll: true }));
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('open');
    lightboxEl.inert = true;
    lightboxEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    lightboxIdx = -1;
    if (!modalOpen) wudangAudio?.setInspectDucking?.(false);
    if (lbReturnFocusEl && lbReturnFocusEl.isConnected && typeof lbReturnFocusEl.focus === 'function') {
      try { lbReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    lbReturnFocusEl = null;
    if (figurineShop && typeof figurineShop.wakeLoop === 'function') figurineShop.wakeLoop();
  }

  if (lbCloseBtn) lbCloseBtn.addEventListener('click', closeLightbox);
  if (lbPrevBtn) lbPrevBtn.addEventListener('click', () => openLightbox(lightboxIdx - 1));
  if (lbNextBtn) lbNextBtn.addEventListener('click', () => openLightbox(lightboxIdx + 1));
  if (lightboxEl) {
    lightboxEl.addEventListener('click', (e) => {
      if (e.target === lightboxEl) closeLightbox();
    });
  }

  function trapDialogFocus(dialogEl, e) {
    if (!dialogEl) return false;
    const focusables = Array.from(dialogEl.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.closest('[inert]') && el.offsetParent !== null);
    if (!focusables.length) return false;
    const idx = focusables.indexOf(document.activeElement);
    e.preventDefault();
    focusables[(idx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
    return true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      if (saveSheetEl && saveSheetEl.classList.contains('open')) { trapDialogFocus(saveSheetEl, e); return; }
      if (lightboxEl && lightboxEl.classList.contains('open')) { trapDialogFocus(lightboxEl, e); return; }
      if (modalOpen && modalEl) { trapDialogFocus(modalEl, e); return; }
    }
    if (e.key === 'Escape') {
      if (saveSheetEl && saveSheetEl.classList.contains('open')) {
        closeSavePreview();
      } else if (lightboxEl && lightboxEl.classList.contains('open')) {
        closeLightbox();
      } else if (modalOpen) {
        closeShichenModal();
      }
    } else if (modalOpen && e.code === 'Space') {
      const ae = typeof document !== 'undefined' ? document.activeElement : null;
      const onInteractive = ae && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
      if (!onInteractive) {
        e.preventDefault();
        flipCardByStep(1, true);
      }
    } else if (modalOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      flipCardByStep(e.key === 'ArrowRight' ? 1 : -1, true);
    } else if (lightboxEl && lightboxEl.classList.contains('open')) {
      if (e.key === 'ArrowLeft') openLightbox(lightboxIdx - 1);
      else if (e.key === 'ArrowRight') openLightbox(lightboxIdx + 1);
    } else if (
      document.body.classList.contains('in-epilogue')
      && !modalOpen
      && !e.defaultPrevented
      && e.target !== wcatRulerEl
      && !(e.target && e.target.closest && e.target.closest('#epiShopSection, [role="tablist"], [role="slider"], input, textarea, select'))
      && atlasItems.length
    ) {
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
    const isNearCenter = Math.abs(idx - Math.round(catCur)) <= 2;
    card.innerHTML = `
      <div class="wcat-plate" style="width:${w}px;height:${h}px">
        <img src="${escapeHtml(it.img)}" alt="${escapeHtml(it.title)}" loading="${isNearCenter ? 'eager' : 'lazy'}" decoding="async" />
      </div>
      <div class="wcat-card-cap">
        <span>${escapeHtml(it.place || it.act || '武当实拍')}</span>
        <strong>点击全屏细赏 ↗</strong>
      </div>
    `;
    card._w = w;
    if (wcatRowEl) wcatRowEl.appendChild(card);
    const imgEl = card.querySelector('img');
    if (imgEl) {
      const markLoaded = () => imgEl.classList.add('loaded');
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        markLoaded();
      } else {
        imgEl.addEventListener('load', markLoaded, { once: true });
        imgEl.addEventListener('error', markLoaded, { once: true });
        if (typeof imgEl.decode === 'function') imgEl.decode().then(markLoaded).catch(() => {});
      }
    }
    return { el: card, w };
  }

  function updateGalleryHud(idx) {
    const it = atlasItems[idx];
    if (!it) return;
    if (wcatAltNumEl && wcatAltUnitEl) {
      wcatAltNumEl.textContent = String(it._altM);
      wcatAltUnitEl.textContent = 'M';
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
    const minGap = compact ? 25 : 13;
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

    // Build altitude comb ruler teeth & chapter milestone labels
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

  // Bind altitude comb ruler scrubbing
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
          b.textContent = `${it._altM}M · ${it.title.split('·')[0].trim()}`;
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
      if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); stepGallery(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); stepGallery(1); }
      else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); jumpGalleryTo(0); }
      else if (e.key === 'End' && atlasItems.length) { e.preventDefault(); e.stopPropagation(); jumpGalleryTo(atlasItems.length - 1); }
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
            <span class="epi-acc-title">山上访古 · 山下夜游</span>
            <span class="epi-acc-summary">《武当一梦》 · 太极之夜 · 太极康养 · 神武峡走廊</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">白日沿明代古道登高访殿，入夜于山脚剧场与太极街区漫行，让一座山的气息从白昼延入夜色。</p>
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
            <span class="epi-acc-title">交通票务 · 四时预约</span>
            <span class="epi-acc-summary">武当山西站 301 路约 40 分钟（打车约 20–25 分钟）直达山门 · 联票 · 四时赏景贴士</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">出行前请通过武当山官方文旅平台核验实时天气、金顶索道运行状态与实名分时预约名额。</p>
            <div class="epi-cols-grid">${pracHtml}</div>
          </div>
        </details>
      `);
    }

    // 05: Wudang Five Realms, Museum IP System & Global Cultural Resonance
    if (Array.isArray(data.ipSpectrum) && data.ipSpectrum.length) {
      const ipHtml = data.ipSpectrum.map((sp) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(sp.kicker)}</div>
          <h4>${escapeHtml(sp.title)}</h4>
          <p class="sans">${escapeHtml(sp.summary)}</p>
          <div class="epi-col-tags sans">${escapeHtml((sp.highlights || []).join(' · '))}</div>
        </div>
      `).join('');

      rows.push(`
        <details class="epi-acc-item">
          <summary>
            <span class="epi-acc-num">05</span>
            <span class="epi-acc-title">武当五境 · 文脉回响</span>
            <span class="epi-acc-summary">张三丰太极 · 玄武龟蛇 · 武当小飞鼠 · 武当博物馆 · 跨文化当代回响</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">自明代敕建古观与玄武图腾，到武当博物馆藏品、南岩红白鼯鼠，再到跨越国界的武侠与太极回响。</p>
            <div class="epi-cols-grid">${ipHtml}</div>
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
      if (officialCard && Array.isArray(officialCard.links) && officialCard.links.length) {
        epiFinOfficialEl.innerHTML = officialCard.links.map((lk) => `
          <a href="${escapeHtml(sanitizeExternalUrl(lk.href))}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
            ${escapeHtml(lk.label)}${lk.external ? ' ↗' : ''}
          </a>
        `).join('');
      }
    }
  }

  async function loadEpilogueData() {
    try {
      const [atlasRes, routesRes] = await Promise.all([
        fetch('/real_v7/wudang_atlas.json?v=6'),
        fetch('/data/wudang-routes.json?v=7')
      ]);

      let rawItems = [];
      if (atlasRes.ok) {
        const atlasJson = await atlasRes.json();
        rawItems = Array.isArray(atlasJson.items) ? atlasJson.items : [];
      }

      atlasItems = rawItems
        .filter((it) => !!sanitizeImagePath(it.img))
        .map((it) => {
          const filter = mapAtlasItemFilter(it);
          const altM = parseAltitudeM(it, filter);
          return {
            ...it,
            img: sanitizeImagePath(it.img),
            _filter: filter,
            _altM: altM
          };
        })
        .sort((a, b) => a._altM - b._altM);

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
    ensureEpiloguePreloaded();
    if (!epilogueEl) return;
    closeShichenModal();
    if (figurineShop) figurineShop.refreshWonders();
    epilogueEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const triggerOpenShichen = (opts = {}) => {
    try { onPlayBell(); } catch (_) {}
    openShichenModal({
      pressX: 0.5,
      pressY: 0.48,
      motifId: opts && typeof opts.motifId === 'string' ? opts.motifId : undefined
    });
  };
  if (epiOpenShichenBtn) epiOpenShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiTopShichenBtn) epiTopShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiFinShichenBtn) epiFinShichenBtn.addEventListener('click', triggerOpenShichen);

  figurineShop = initWudangFigurineShop({
    mountEl: epiShopEl,
    getUnlockedWonders: () => {
      try {
        const stats = typeof getBehaviorStats === 'function' ? getBehaviorStats() : null;
        return Array.isArray(stats?.unlockedWonders) ? stats.unlockedWonders : [];
      } catch (_) {
        return [];
      }
    },
    onOpenShichenModal: triggerOpenShichen
  });

  const triggerGotoShop = () => {
    if (figurineShop) {
      figurineShop.refreshWonders();
      figurineShop.scrollToShop();
    }
  };
  if (epiGotoShopBtn) epiGotoShopBtn.addEventListener('click', triggerGotoShop);
  if (epiTopShopBtn) epiTopShopBtn.addEventListener('click', triggerGotoShop);
  if (epiFinShopBtn) epiFinShopBtn.addEventListener('click', triggerGotoShop);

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

  // Idempotent lazy preload for Act 5 data & Shichen artworks (deferred off cold t=0 Hero waterfall)
  function ensureEpiloguePreloaded() {
    if (epiloguePreloadTimer) {
      clearTimeout(epiloguePreloadTimer);
      epiloguePreloadTimer = 0;
    }
    if (bodyLockObserver) {
      bodyLockObserver.disconnect();
      bodyLockObserver = null;
    }
    if (epiloguePreloaded) return;
    epiloguePreloaded = true;
    preloadShichenArtworks();
    loadEpilogueData();
  }

  function scheduleDeferredEpiloguePreload() {
    if (epiloguePreloaded || epiloguePreloadTimer) return;
    epiloguePreloadTimer = setTimeout(() => {
      epiloguePreloadTimer = 0;
      ensureEpiloguePreloaded();
    }, 1500);
  }

  function checkBodyForEpiloguePreload() {
    if (epiloguePreloaded || typeof document === 'undefined' || !document.body) return;
    if (document.body.classList.contains('in-epilogue')) {
      ensureEpiloguePreloaded();
    } else if (!document.body.classList.contains('locked')) {
      scheduleDeferredEpiloguePreload();
    }
  }

  if (typeof document !== 'undefined' && document.body) {
    if (document.body.classList.contains('in-epilogue')) {
      ensureEpiloguePreloaded();
    } else if (document.body.classList.contains('locked')) {
      if (typeof MutationObserver !== 'undefined') {
        bodyLockObserver = new MutationObserver(checkBodyForEpiloguePreload);
        bodyLockObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
    } else {
      scheduleDeferredEpiloguePreload();
    }
  }

  function getState() {
    const shopState = figurineShop ? figurineShop.getState() : null;
    return {
      triggerVisible,
      modalOpen,
      holdPhase,
      holdProgress: Math.round(holdProgressVal * 1000) / 1000,
      holdDurationMs: HOLD_DURATION_MS,
      shopState,
      isCardBack,
      cardRotY: Math.round(card3D.renderRotY * 10) / 10,
      cardRotX: Math.round(card3D.renderRotX * 10) / 10,
      cardTargetRotY: Math.round(card3D.targetRotY * 10) / 10,
      cardDragging: card3D.hasDragged,
      cardEntranceActive: card3D.entranceActive,
      cardIdleBlend: Math.round(card3D.idleBlend * 100) / 100,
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
    ensureEpiloguePreloaded,
    getState
  };
}
