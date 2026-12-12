/**
 * Wudang V7 Epilogue — Section 3:
 * 34-Photo 3D Perspective Gallery, Altitude Comb Ruler, Lightbox Viewer,
 * 5-Volume Hairline Travel Index Accordion & Lazy-Loaded 3D Figurine Shop Mount
 */

import { wudangAudio } from '../v7-audio-engine.js?v=8';
import {
  REALM_CHAPTERS,
  mapAtlasItemFilter,
  parseAltitudeM,
  escapeHtml,
  sanitizeImagePath,
  sanitizeExternalUrl
} from './epilogue-data.js?v=3';

export function createAtlasAndRoutesController({
  getBehaviorStats = () => ({}),
  onOpenShichenModal = () => {},
  isModalOpen = () => false,
  getLiveShichenState = () => null
} = {}) {
  const $ = (id) => document.getElementById(id);

  const epilogueEl = $('epilogueSection');
  const epiShopEl = $('epiShopSection') || $('epiFigurineShop');
  const epiRoutesEl = $('epiRoutesSection');

  // 3D Perspective Gallery & Altitude Comb Ruler DOM
  const wcatAltNumEl = $('wcatAltNum');
  const wcatAltUnitEl = $('wcatAltUnit');
  const wcatTitleEl = $('wcatTitle');
  const wcatMetaEl = $('wcatMeta');
  const wcatCountEl = $('wcatCount');
  const wcatChaptersEl = $('wcatChapters');
  const wcatStageEl = $('wcatStage');
  const wcatRowEl = $('wcatRow');
  const wcatPrevBtn = $('wcatPrevBtn');
  const wcatNextBtn = $('wcatNextBtn');
  const wcatRulerEl = $('wcatRuler');
  const wcatCombEl = $('wcatComb');
  const wcatRulerPosEl = $('wcatRulerPos');
  const wcatRulerGuideEl = $('wcatRulerGuide');
  const wcatRulerLabelsEl = $('wcatRulerLabels');

  // Hairline Accordion Index & Minimalist Footer DOM
  const epiAccordionListEl = $('epiAccordionList');
  const epiFinOfficialEl = $('epiFinOfficial');
  const epiProvBriefEl = $('epiProvBrief');
  const epiProvDrawerEl = $('epiProvDrawer');

  // Lightbox DOM
  const lightboxEl = $('epiLightbox');
  const lbImgEl = $('epiLbImg');
  const lbTitleEl = $('epiLbTitle');
  const lbMetaEl = $('epiLbMeta');
  const lbCreditEl = $('epiLbCredit');
  const lbCloseBtn = $('epiLbClose');
  const lbPrevBtn = $('epiLbPrev');
  const lbNextBtn = $('epiLbNext');

  if (lightboxEl) lightboxEl.inert = true;

  // Data & lazy-loading state
  let atlasItems = [];
  let chapterStarts = {};
  let lightboxIdx = -1;
  let lbReturnFocusEl = null;
  let routesData = null;
  let dataLoaded = false;
  let dataLoadPromise = null;
  let epilogueDataObserver = null;

  // Lazy 3D Figurine Shop state (dynamically imported only near #epiShopSection or on click)
  let figurineShop = null;
  let figurineShopPromise = null;
  let pendingShopScroll = false;
  let shopObserver = null;

  // Perspective Gallery physics state
  let catCur = 0;
  let catTarget = 0;
  let catActiveIdx = -1;
  let catRaf = 0;
  const catCards = new Map();
  let catBaseH = 340;
  let catStageW = 1280;
  let catStageH = 460;

  /* ---------- Lazy Dynamic Figurine Shop Mount (79 KB deferred off cold start) ---------- */
  function wakeShopLoop() {
    if (figurineShop && typeof figurineShop.wakeLoop === 'function') figurineShop.wakeLoop();
  }

  function refreshShopWonders() {
    if (figurineShop && typeof figurineShop.refreshWonders === 'function') figurineShop.refreshWonders();
  }

  function ensureFigurineShopMounted({ scrollAfter = false } = {}) {
    if (scrollAfter) pendingShopScroll = true;
    if (!epiShopEl) return Promise.resolve(null);
    if (figurineShop) {
      figurineShop.refreshWonders();
      if (pendingShopScroll) {
        pendingShopScroll = false;
        figurineShop.scrollToShop();
      }
      return Promise.resolve(figurineShop);
    }
    if (shopObserver) {
      shopObserver.disconnect();
      shopObserver = null;
    }
    if (!figurineShopPromise) {
      figurineShopPromise = import('../v7-figurine-shop.js?v=11')
        .then((mod) => {
          const initShop = mod?.initWudangFigurineShop;
          if (typeof initShop !== 'function') return null;
          figurineShop = initShop({
            mountEl: epiShopEl,
            getUnlockedWonders: () => {
              try {
                const stats = typeof getBehaviorStats === 'function' ? getBehaviorStats() : null;
                return Array.isArray(stats?.unlockedWonders) ? stats.unlockedWonders : [];
              } catch (_) {
                return [];
              }
            },
            onOpenShichenModal,
            getLiveShichenState
          });
          if (figurineShop && pendingShopScroll) {
            pendingShopScroll = false;
            figurineShop.refreshWonders();
            figurineShop.scrollToShop();
          }
          return figurineShop;
        })
        .catch(() => {
          figurineShopPromise = null;
          return null;
        });
    }
    return figurineShopPromise;
  }

  function gotoShop() {
    ensureEpilogueDataLoaded();
    return ensureFigurineShopMounted({ scrollAfter: true });
  }

  /* ---------- Lightbox Viewer ---------- */
  function openLightbox(idx) {
    if (!lightboxEl || !atlasItems.length) return;
    const wasOpen = lightboxEl.classList.contains('open');
    if (!wasOpen) lbReturnFocusEl = document.activeElement;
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
    if (!wasOpen && lbCloseBtn) requestAnimationFrame(() => lbCloseBtn.focus({ preventScroll: true }));
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('open');
    lightboxEl.inert = true;
    lightboxEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    lightboxIdx = -1;
    if (!isModalOpen()) wudangAudio?.setInspectDucking?.(false);
    if (lbReturnFocusEl && lbReturnFocusEl.isConnected && typeof lbReturnFocusEl.focus === 'function') {
      try { lbReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    lbReturnFocusEl = null;
    wakeShopLoop();
  }

  if (lbCloseBtn) lbCloseBtn.addEventListener('click', closeLightbox);
  if (lbPrevBtn) lbPrevBtn.addEventListener('click', () => openLightbox(lightboxIdx - 1));
  if (lbNextBtn) lbNextBtn.addEventListener('click', () => openLightbox(lightboxIdx + 1));
  if (lightboxEl) {
    lightboxEl.addEventListener('click', (e) => {
      if (e.target === lightboxEl) closeLightbox();
    });
  }

  /* ---------- 34-Photo 3D Perspective Gallery & Altitude Comb Ruler ---------- */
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
        <img src="${escapeHtml(it.img)}" width="${w}" height="${h}" alt="${escapeHtml(it.title)}" loading="${isNearCenter ? 'eager' : 'lazy'}" decoding="async" />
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
        imgEl.addEventListener('error', () => { imgEl.classList.add('loaded', 'is-error'); }, { once: true });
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
      wcatRulerEl.setAttribute('aria-valuetext', `${it._altM}M · ${it.title || ''}`);
    }
    if (wcatRulerPosEl && atlasItems.length > 1) {
      wcatRulerPosEl.style.left = `${((idx / (atlasItems.length - 1)) * 100).toFixed(2)}%`;
    }
    if (wcatChaptersEl) {
      wcatChaptersEl.querySelectorAll('.wcat-ch-btn').forEach((btn) => {
        const active = btn.dataset.ch === it._filter;
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }
  }

  function renderGalleryFrame() {
    catRaf = 0;
    const total = atlasItems.length;
    if (!total || !wcatRowEl) return;

    const diff = catTarget - catCur;
    if (Math.abs(diff) < 0.0006 || (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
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
      const isCenter = dist < 0.38;
      rec.el.classList.toggle('is-center', isCenter);
      rec.el.tabIndex = isCenter ? 0 : -1;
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
    const compact = window.innerWidth < 960;
    const milestones = REALM_CHAPTERS.filter((ch) =>
      chapterStarts[ch.id] !== undefined && !(compact && ch.id === 'redwall')
    );
    const minGap = compact ? 25 : 13;
    let lastPct = -99;
    wcatRulerLabelsEl.innerHTML = milestones.map((ch, mIdx) => {
      const idx = chapterStarts[ch.id];
      let leftPct = (idx / denom) * 100;
      if (mIdx === milestones.length - 1 && leftPct > 91) leftPct = 100;
      else if (mIdx > 0 && leftPct - lastPct < minGap) leftPct = Math.min(86, lastPct + minGap);
      lastPct = leftPct;
      const edgeCls = mIdx === 0 ? ' is-edge-left' : (leftPct >= 96 ? ' is-edge-right' : '');
      const txt = compact ? ch.shortLabel : ch.rulerLabel;
      return `<span class="wcat-ruler-lbl${edgeCls}" style="left:${leftPct.toFixed(2)}%">${escapeHtml(txt)}</span>`;
    }).join('');
  }

  function buildGalleryChrome() {
    if (!atlasItems.length) return;
    measureGallery();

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
    if (wcatRulerEl) wcatRulerEl.setAttribute('aria-valuemax', String(total));

    catCards.forEach((rec) => rec.el.remove());
    catCards.clear();
    catCur = 0; catTarget = 0; catActiveIdx = -1;
    updateGalleryHud(0);
    scheduleGalleryRender();
  }

  // Bind gallery stage interactions (click center -> lightbox, click side -> glide, drag -> scrub!)
  if (wcatStageEl) {
    let stageDrag = false, stageStartX = 0, stageStartTarget = 0, stageMoved = 0;

    wcatStageEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('.wcat-arrow')) return;
      if (e.button !== undefined && e.button !== 0) return;
      stageDrag = true; stageStartX = e.clientX; stageStartTarget = catTarget; stageMoved = 0;
      wcatStageEl.classList.add('is-drag');
    });

    window.addEventListener('pointermove', (e) => {
      if (!stageDrag || !atlasItems.length) return;
      const dx = e.clientX - stageStartX;
      stageMoved = Math.max(stageMoved, Math.abs(dx));
      catTarget = Math.max(0, Math.min(atlasItems.length - 1, stageStartTarget - dx / Math.max(150, catBaseH * 0.72)));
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
      if (stageMoved >= 8) { stageMoved = 0; return; }
      const card = e.target.closest && e.target.closest('.wcat-card');
      if (!card) return;
      const idx = Number(card.dataset.idx);
      if (!Number.isFinite(idx)) return;
      if (Math.abs(idx - catCur) < 0.38) openLightbox(idx);
      else jumpGalleryTo(idx);
    });
    wcatStageEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest && e.target.closest('.wcat-card');
      if (!card) return;
      e.preventDefault();
      const idx = Number(card.dataset.idx);
      if (!Number.isFinite(idx)) return;
      if (Math.abs(idx - catCur) < 0.38) openLightbox(idx);
      else jumpGalleryTo(idx);
    });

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
        wcatRulerGuideEl.classList.toggle('is-right', u > 0.72);
        const it = atlasItems[idx];
        const b = wcatRulerGuideEl.firstElementChild;
        if (b && it) b.textContent = `${it._altM}M · ${it.title.split('·')[0].trim()}`;
      }
      if (commit) {
        catTarget = u * (atlasItems.length - 1);
        scheduleGalleryRender();
      }
    };

    wcatRulerEl.addEventListener('pointermove', (e) => scrubFromClientX(e.clientX, rulerDrag));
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
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); stepGallery(-1); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); stepGallery(1); }
      else if (e.key === 'PageDown') { e.preventDefault(); e.stopPropagation(); stepGallery(-5); }
      else if (e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); stepGallery(5); }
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

  /* ---------- 1px Architectural Hairline Travel Index (5-Volume Accordion) ---------- */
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

  /* ---------- Deferred JSON Fetch (only within 800px of Epilogue or on scrollToEpilogue) ---------- */
  function ensureEpilogueDataLoaded() {
    if (epilogueDataObserver) {
      epilogueDataObserver.disconnect();
      epilogueDataObserver = null;
    }
    if (dataLoadPromise) return dataLoadPromise;
    dataLoadPromise = (async () => {
      try {
        const [atlasRes, routesRes] = await Promise.all([
          fetch('/real_v7/wudang_atlas.json?v=7'),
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

        if (routesRes.ok) routesData = await routesRes.json();
        dataLoaded = true;
        buildGalleryChrome();
        if (routesData) {
          renderTravelAccordion(routesData);
          renderFooterMeta(routesData);
        }
      } catch (_) {
        dataLoaded = false;
        dataLoadPromise = null;
      }
    })();
    return dataLoadPromise;
  }

  // Viewport-proximity lazy triggers (zero cold-start fetches or 79 KB shop JS parsing!)
  if (typeof IntersectionObserver !== 'undefined') {
    if (epilogueEl) {
      epilogueDataObserver = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) ensureEpilogueDataLoaded();
      }, { rootMargin: '800px 0px', threshold: 0.01 });
      epilogueDataObserver.observe(epilogueEl);
    }

    if (epiShopEl) {
      // Note: .fig-shop-section:empty has display:none until mounted, so also observe its immediate
      // layout sibling (#epiRoutesSection), whose top edge marks the exact vertical position of #epiShopSection.
      shopObserver = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) ensureFigurineShopMounted();
      }, { rootMargin: '600px 0px', threshold: 0.01 });
      shopObserver.observe(epiShopEl);
      if (epiRoutesEl) shopObserver.observe(epiRoutesEl);
    }
  }

  // Direct WebGL-unavailable / ?view=epilogue entry immediately loads Epilogue data
  if (typeof document !== 'undefined' && document.body?.classList?.contains('in-epilogue')) {
    ensureEpilogueDataLoaded();
  }

  function getAtlasAndRoutesState() {
    return {
      shopState: figurineShop ? figurineShop.getState() : null,
      dataLoaded,
      atlasTotal: atlasItems.length,
      atlasRendered: atlasItems.length,
      activeAtlasIdx: Math.max(0, catActiveIdx),
      routesCount: routesData?.routes?.length || 0
    };
  }

  return {
    ensureEpilogueDataLoaded,
    ensureFigurineShopMounted,
    gotoShop,
    refreshShopWonders,
    wakeShopLoop,
    stepGallery,
    openLightbox,
    closeLightbox,
    isLightboxOpen: () => Boolean(lightboxEl && lightboxEl.classList.contains('open')),
    getLightboxEl: () => lightboxEl,
    getLightboxIdx: () => lightboxIdx,
    getRulerEl: () => wcatRulerEl,
    hasAtlasItems: () => atlasItems.length > 0,
    getAtlasAndRoutesState
  };
}
