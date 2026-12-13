/**
 * Wudang V7 Epilogue — Static Catalogs, Pure Filters, Sanitization & Shichen Config Helpers
 */

import {
  V7_MOTIFS,
  computeDaoistTimestamp,
  resolveShichenDestiny,
  snapshotShichenConfig,
  getRequiredExportArtworks,
  getShichenMissingAssetHint,
  waitForShichenExportAssets,
  renderShichenExport
} from '../v7-shichen-card.js?v=18';

// Built-in stop catalog mirroring all active 3D windows & Zixiao hotspots so behavior memory resolves cleanly
export const DEFAULT_STOP_CATALOG = [
  { id: 'taizipo_wall',       title: '九曲黄河墙 · 丹壁随山行', altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taizipo_steps',      title: '一里四门 · 青阶云道',     altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'fuzhen_gate',        title: '复真仪门 · 云岩初步',     altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'twelve_beams',       title: '一柱十二梁 · 全木榫卯构', altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taiji_master',       title: '云深见势 · 孤崖云手',     altitudeM: 600,  actId: 'act1', motifId: 'taizipo_redwall' },
  { id: 'taiji_cloud',        title: '太极拨云 · 以柔克刚',     altitudeM: 720,  actId: 'act2', motifId: 'zixiao_music' },
  { id: 'zixiao_plaque',      title: '紫霄大殿 · 云外清都',     altitudeM: 780,  actId: 'act2', motifId: 'zixiao_music' },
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

export const REALM_CHAPTERS = [
  { id: 'gate',    label: '启门', altFallback: 180,  rulerLabel: '180M · 启门', shortLabel: '180M' },
  { id: 'redwall', label: '红墙', altFallback: 600,  rulerLabel: '600M · 红墙', shortLabel: '600M' },
  { id: 'zixiao',  label: '紫霄', altFallback: 780,  rulerLabel: '780M · 紫霄', shortLabel: '780M' },
  { id: 'nanyan',  label: '绝壁', altFallback: 1050, rulerLabel: '1050M · 南岩', shortLabel: '1050M' },
  { id: 'jinding', label: '金顶', altFallback: 1612, rulerLabel: '1612M · 金顶', shortLabel: '1612M' }
];

export function mapAtlasItemFilter(item) {
  const cat = String(item.category || '');
  const act = String(item.act || '');
  const id = String(item.id || '').toLowerCase();
  if (cat.includes('金顶') || act.includes('第四境') || id.includes('jindian') || id.includes('jinding') || id.includes('sunrise') || id.includes('taihe') || id.includes('zijincheng')) return 'jinding';
  if (cat.includes('南岩') || act.includes('第三境') || id.includes('nanyan')) return 'nanyan';
  if (cat.includes('紫霄') || act.includes('第二境') || act.includes('琼台') || id.includes('zixiao') || id.includes('qiongtai') || id.includes('sanqing')) return 'zixiao';
  if (cat.includes('红墙') || act.includes('第一境') || id.includes('taizipo') || id.includes('fuzhen') || id.includes('yunyan') || id.includes('mozhen') || id.includes('wulong')) return 'redwall';
  return 'gate';
}

export function parseAltitudeM(item, chapterId) {
  const src = `${item.place || ''} ${item.act || ''}`;
  const m = src.match(/(\d{3,4})\s*m/i);
  if (m) return Number(m[1]);
  const ch = REALM_CHAPTERS.find((c) => c.id === chapterId);
  return ch ? ch.altFallback : 600;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeImagePath(url) {
  const s = String(url || '').trim();
  if (!/^\/(real_v7|gallery_real|real_v3|opening_candidates)\//.test(s)) return '';
  return s;
}

export function sanitizeExternalUrl(url) {
  const s = String(url || '').trim();
  if (!/^https?:\/\//i.test(s)) return '#';
  return s;
}

export function buildResolvedShichenConfig(opts = {}, getBehaviorStats = () => ({})) {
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

export function trapDialogFocus(dialogEl, e) {
  if (!dialogEl) return false;
  const focusables = Array.from(dialogEl.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((el) => {
      if (el.closest('[inert]')) return false;
      const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      return typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : el.offsetParent !== null;
    });
  if (!focusables.length) return false;
  const idx = focusables.indexOf(document.activeElement);
  e.preventDefault();
  if (idx === -1) {
    (e.shiftKey ? focusables[focusables.length - 1] : focusables[0]).focus();
  } else {
    focusables[(idx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
  }
  return true;
}

/* ---------- Pure 3D Shichen Postcard Tactile Spring & Drag-Snap Math ---------- */
export function faceIndexFromAngle(deg) {
  return Math.round(deg / 180);
}

export function isBackFaceIndex(idx) {
  return ((idx % 2) + 2) % 2 === 1;
}

export function createCard3DState() {
  return {
    rafId: 0, lastTs: 0,
    rotY: 0, rotX: 0, scale: 1,
    renderRotY: 0, renderRotX: 0, renderScale: 1,
    targetRotY: 0, targetRotX: 0,
    velY: 0, velX: 0, scaleVel: 0,
    entranceActive: false, entranceStartTs: 0, entranceDuration: 1.2, entranceFromY: -26, entranceFromX: 8,
    idlePhase: 0, idleBlend: 0,
    hovering: false, hoverNX: 0, hoverNY: 0, hoverCurX: 0, hoverCurY: 0,
    pointerDown: false, pointerId: null, hasDragged: false,
    startX: 0, startY: 0, lastX: 0, lastY: 0, lastMoveTs: 0, totalTravel: 0, dragVelY: 0,
    lastFaceIdx: 0, lastFlipSoundTs: 0,
    sheenX: 0, sheenY: 0, sheenOp: 0
  };
}

export function stepCard3DPhysics(card3D, dt, now, reduced) {
  let renderY = card3D.rotY;
  let renderX = card3D.rotX;
  let renderS = card3D.scale;
  let targetSheenX = 0, targetSheenY = 0, targetSheenOp = 0;
  let keepRunning = !reduced;

  if (card3D.entranceActive) {
    const t = Math.min(1, Math.max(0, (now - card3D.entranceStartTs) / 1000) / card3D.entranceDuration);
    const ease = 1 - Math.pow(1 - t, 3.6);
    card3D.rotY = card3D.entranceFromY * (1 - ease);
    card3D.rotX = card3D.entranceFromX * (1 - ease);
    card3D.scale = 0.955 + 0.045 * ease;

    const sweep = Math.min(1, t / 0.92);
    const sweepEase = 1 - Math.pow(1 - sweep, 2.2);
    card3D.sheenX = -0.82 + 1.64 * sweepEase;
    card3D.sheenY = -0.32 + 0.64 * sweepEase;
    card3D.sheenOp = Math.sin(Math.PI * sweep) * 0.74;

    if (t >= 1) {
      card3D.entranceActive = false;
      card3D.rotY = 0; card3D.rotX = 0; card3D.scale = 1;
      card3D.targetRotY = 0; card3D.targetRotX = 0;
      card3D.velY = 0; card3D.velX = 0;
      card3D.idlePhase = 0; card3D.idleBlend = 0;
    }
    return { renderY: card3D.rotY, renderX: card3D.rotX, renderS: card3D.scale, keepRunning: true };
  }

  if (card3D.pointerDown) {
    keepRunning = true;
    card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 7);
    const decay = 1 - Math.exp(-12 * dt);
    card3D.hoverCurX -= card3D.hoverCurX * decay;
    card3D.hoverCurY -= card3D.hoverCurY * decay;
    const radY = (renderY * Math.PI) / 180;
    targetSheenX = Math.sin(radY) * 0.78;
    targetSheenY = Math.max(-0.5, Math.min(0.5, -renderX / 22));
    targetSheenOp = card3D.hasDragged ? (0.34 + 0.42 * Math.abs(Math.sin(radY * 1.35))) : 0.48;
  } else {
    const subSteps = Math.min(10, Math.max(1, Math.ceil(dt / 0.014)));
    const h = dt / subSteps;
    for (let i = 0; i < subSteps; i++) {
      card3D.velY += ((card3D.targetRotY - card3D.rotY) * 48 - card3D.velY * 12.2) * h;
      card3D.rotY += card3D.velY * h;
      card3D.velX += ((card3D.targetRotX - card3D.rotX) * 64 - card3D.velX * 14.4) * h;
      card3D.rotX += card3D.velX * h;
      card3D.scaleVel += ((1 - card3D.scale) * 140 - card3D.scaleVel * 20) * h;
      card3D.scale += card3D.scaleVel * h;
    }

    const settledY = Math.abs(card3D.targetRotY - card3D.rotY) < 0.22 && Math.abs(card3D.velY) < 0.6;
    const settledX = Math.abs(card3D.targetRotX - card3D.rotX) < 0.12 && Math.abs(card3D.velX) < 0.35;
    const settledS = Math.abs(1 - card3D.scale) < 0.001 && Math.abs(card3D.scaleVel) < 0.008;

    if (settledY) {
      const normY = isBackFaceIndex(faceIndexFromAngle(card3D.targetRotY)) ? 180 : 0;
      card3D.rotY = normY; card3D.targetRotY = normY; card3D.velY = 0;
      card3D.lastFaceIdx = normY === 180 ? 1 : 0;
    }
    if (settledX) { card3D.rotX = card3D.targetRotX; card3D.velX = 0; }
    if (settledS) { card3D.scale = 1; card3D.scaleVel = 0; }

    const isSpinning = Math.abs(card3D.targetRotY - card3D.rotY) > 1.8 || Math.abs(card3D.velY) > 8;
    if (isSpinning || !settledY || !settledX || !settledS) keepRunning = true;

    const hoverLerp = 1 - Math.exp(-9 * dt);
    const wantHoverY = (!reduced && card3D.hovering && !isSpinning) ? card3D.hoverNX * 15.5 : 0;
    const wantHoverX = (!reduced && card3D.hovering && !isSpinning) ? -card3D.hoverNY * 10.5 : 0;
    card3D.hoverCurY += (wantHoverY - card3D.hoverCurY) * hoverLerp;
    card3D.hoverCurX += (wantHoverX - card3D.hoverCurX) * hoverLerp;

    if (!reduced && !card3D.hovering && !isSpinning) {
      card3D.idleBlend = Math.min(1, card3D.idleBlend + dt * 1.15);
      card3D.idlePhase += dt;
    } else {
      card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 4.5);
    }

    renderY = card3D.rotY + Math.sin(card3D.idlePhase * 0.78) * 6.0 * card3D.idleBlend + card3D.hoverCurY;
    renderX = card3D.rotX + Math.sin(card3D.idlePhase * 0.56 + 0.7) * 1.8 * card3D.idleBlend + card3D.hoverCurX;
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
    }
  }

  const sheenLerp = 1 - Math.exp(-8.5 * dt);
  card3D.sheenX += (targetSheenX - card3D.sheenX) * sheenLerp;
  card3D.sheenY += (targetSheenY - card3D.sheenY) * sheenLerp;
  card3D.sheenOp += (targetSheenOp - card3D.sheenOp) * sheenLerp;

  return { renderY, renderX, renderS, keepRunning };
}

export function computeCardDragRelease(card3D, now) {
  const releaseVel = (now - card3D.lastMoveTs) > 110
    ? 0 : Math.max(-960, Math.min(960, card3D.dragVelY));
  let projected = card3D.rotY + releaseVel * 0.20;
  const curIdx = faceIndexFromAngle(card3D.rotY);
  if (faceIndexFromAngle(projected) === curIdx && Math.abs(releaseVel) > 150) {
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
  return snapIdx;
}

export function createShichenExportController({
  getActiveConfig,
  ensureActiveConfig,
  ensureArtworksPreloaded = () => {},
  setHint = () => {},
  openSavePreview = () => {},
  onAssetsReady = null,
  renderExport = renderShichenExport,
  waitForAssets = waitForShichenExportAssets,
  timeoutMs = 6000
} = {}) {
  let inFlight = false;
  let token = 0;
  let waitCancel = null;
  let retrySnapshot = null;
  let lastExportMeta = null;

  function cancel({ clearSnapshot = false } = {}) {
    token += 1;
    inFlight = false;
    if (waitCancel) {
      try { waitCancel(); } catch (_) {}
      waitCancel = null;
    }
    if (clearSnapshot) retrySnapshot = null;
  }

  function exportShichen(format = 'postcard') {
    if (inFlight) return lastExportMeta;
    inFlight = true;
    const myToken = ++token;
    ensureArtworksPreloaded();
    const cfg = getActiveConfig?.() || ensureActiveConfig?.();
    if (!cfg) { inFlight = false; return lastExportMeta; }

    const curMotifId = cfg?.motif?.id || cfg?.edition?.id || null;
    const curStampId = cfg?.stampId || cfg?.motif?.stampId || cfg?.edition?.stampId || null;
    const curSealChar = cfg?.sealChar || null;
    const curSourceTs = cfg?.sealTimestampMs ?? null;
    const sameRetryCard = retrySnapshot
      && retrySnapshot.motifId === curMotifId
      && retrySnapshot.stampId === curStampId
      && retrySnapshot.sealChar === curSealChar
      && (curSourceTs !== null
        ? retrySnapshot.sourceSealTimestampMs === curSourceTs
        : retrySnapshot.sourceConfig === cfg);
    const snap = sameRetryCard ? retrySnapshot.config : snapshotShichenConfig(cfg);
    const forceRetry = Boolean(sameRetryCard && retrySnapshot.needsForce);
    const { motifUrl, stampUrl } = getRequiredExportArtworks(snap, format);

    const commitExport = () => {
      if (myToken !== token) return;
      let res = null;
      const failExport = () => {
        if (myToken !== token) return;
        inFlight = false;
        if (res?.canvas) res.canvas.width = res.canvas.height = 0;
        setHint('成图封缄受阻，请稍后重试');
      };
      try {
        res = renderExport(snap, format, { includeDataUrl: false });
        const label = format === 'wallpaper' ? '9:16 鎏金锁屏壁纸（1080×1920）' : '双面典藏明信片（1200×1600）';
        const isInAppWebView = typeof navigator !== 'undefined' && /MicroMessenger|MQQBrowser|Weibo/i.test(navigator.userAgent || '');
        const meta = { format, width: res.width, height: res.height, filename: res.filename, fingerprintHex: res.fingerprintHex, dataUrlLength: 0 };
        const deliverUrl = (url, isObjectUrl) => {
          if (myToken !== token) {
            if (isObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
              try { URL.revokeObjectURL(url); } catch (_) {}
            }
            return;
          }
          inFlight = false;
          lastExportMeta = meta;
          if (!(format === 'wallpaper' && sameRetryCard && retrySnapshot.failedFormat === 'postcard')) {
            retrySnapshot = null;
          }
          if (isInAppWebView) {
            openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
            setHint(`请长按弹出成图保存至相册 · 唯一时辰印记 #${res.fingerprintHex}`);
            return;
          }
          let a = null;
          try {
            a = document.createElement('a');
            a.href = url; a.download = res.filename;
            document.body.appendChild(a);
            a.click();
          } catch (_) {
            openSavePreview(url, label, res.fingerprintHex, isObjectUrl);
            setHint(`请长按弹出成图保存至相册 · 唯一时辰印记 #${res.fingerprintHex}`);
            return;
          } finally {
            try { a?.remove ? a.remove() : (a && document.body?.removeChild?.(a)); } catch (_) {}
          }
          if (isObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
            setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 15000);
          }
          setHint(`已保存 ${label} · 唯一时辰印记 #${res.fingerprintHex}`);
        };
        if (res.canvas && typeof res.canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          setHint(`正在封缄高清成图（${label}）……`);
          res.canvas.toBlob((blob) => {
            try {
              if (myToken !== token) { res.canvas.width = res.canvas.height = 0; return; }
              if (blob) {
                meta.blobSize = blob.size;
                deliverUrl(URL.createObjectURL(blob), true);
              } else {
                const fallbackUrl = res.canvas.toDataURL('image/png');
                meta.dataUrlLength = fallbackUrl.length;
                deliverUrl(fallbackUrl, false);
              }
              res.canvas.width = res.canvas.height = 0;
            } catch (_) { failExport(); }
          }, 'image/png');
        } else if (res.canvas) {
          const dataUrl = res.canvas.toDataURL('image/png');
          meta.dataUrlLength = dataUrl.length;
          deliverUrl(dataUrl, false);
          res.canvas.width = res.canvas.height = 0;
        } else {
          inFlight = false;
        }
      } catch (_) { failExport(); }
    };

    let waiter = null;
    try {
      waiter = waitForAssets({
        motifUrl,
        stampUrl,
        forceRetry,
        timeoutMs,
        isStale: () => myToken !== token
      });
    } catch (_) {
      if (myToken === token) {
        inFlight = false;
        waitCancel = null;
        setHint('成图封缄受阻，请稍后重试');
      }
      return lastExportMeta;
    }
    waitCancel = waiter?.cancel || null;
    if (waiter?.needsWait) {
      setHint(waiter.waitKind === 'font' ? '正在加载武当宋楷字库…' : '正在准备高清底图与字体，请稍候…');
    } else {
      waitCancel = null;
      commitExport();
      return lastExportMeta;
    }
    Promise.resolve(waiter.promise).then((status) => {
      if (myToken !== token) return;
      waitCancel = null;
      if (!status || !status.ok) {
        inFlight = false;
        retrySnapshot = {
          config: snap,
          sourceConfig: cfg,
          motifId: curMotifId,
          stampId: curStampId,
          sealChar: curSealChar,
          sourceSealTimestampMs: curSourceTs,
          failedFormat: format,
          needsForce: true
        };
        if (waiter.waitKind === 'image' && (!status?.missingMotif || !status?.missingStamp)) {
          try { onAssetsReady?.({ motifReady: !status?.missingMotif, stampReady: !status?.missingStamp }); } catch (_) {}
        }
        setHint(getShichenMissingAssetHint(status?.missingMotif, status?.missingStamp) || '成图封缄受阻，请稍后重试');
        return;
      }
      if (waiter.waitKind === 'image') {
        try { onAssetsReady?.({ motifReady: true, stampReady: format !== 'wallpaper' }); } catch (_) {}
      }
      commitExport();
    }).catch(() => {
      if (myToken !== token) return;
      waitCancel = null;
      inFlight = false;
      setHint('成图封缄受阻，请稍后重试');
    });
    return lastExportMeta;
  }

  return {
    exportShichen,
    cancel,
    isInFlight: () => inFlight,
    getRetrySnapshot: () => retrySnapshot,
    getLastExportMeta: () => lastExportMeta
  };
}
