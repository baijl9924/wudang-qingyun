/**
 * Wudang Epilogue — Section 3:
 * 34-Photo 3D Perspective Gallery, Altitude Comb Ruler, Lightbox Viewer,
 * 5-Volume Hairline Travel Index Accordion & Lazy-Loaded 3D Cultural Vitrine Mount
 */

import type { SpatialAudioEngine } from '../../audio';
import { REALM_CHAPTERS } from '../../topography';
import {
  escapeHtml,
  isReducedMotion,
  sanitizeExternalUrl,
  sanitizeImagePath,
  setDialogVisibility,
} from './dom-security';
import { mapAtlasItemFilter, parseAltitudeM } from './epilogue-data';
import type {
  AtlasAndRoutesState,
  AtlasItem,
  AtlasItemRaw,
  EpilogueBehaviorStats,
  EpilogueFetchFn,
  LiveShichenInfo,
  OpenShichenModalOptions,
  RoutesData,
  VitrineShopController,
} from './types';

interface GalleryCardRecord {
  readonly el: HTMLElement;
  readonly w: number;
}

export interface AtlasAndRoutesOptions {
  readonly audio: SpatialAudioEngine;
  readonly fetchFn?: EpilogueFetchFn;
  readonly getBehaviorStats?: () => EpilogueBehaviorStats;
  readonly onOpenShichenModal?: (opts?: OpenShichenModalOptions) => void;
  readonly isModalOpen?: () => boolean;
  readonly getLiveShichenState?: () => LiveShichenInfo | null;
}

export interface AtlasAndRoutesController {
  readonly ensureEpilogueDataLoaded: () => Promise<void>;
  readonly ensureFigurineShopMounted: (opts?: {
    readonly scrollAfter?: boolean;
  }) => Promise<VitrineShopController | null>;
  readonly releaseFigurineShop: () => void;
  readonly gotoShop: () => Promise<VitrineShopController | null>;
  readonly gotoRoutes: () => Promise<void>;
  readonly refreshShopWonders: () => void;
  readonly wakeShopLoop: () => void;
  readonly retryGalleryEntranceNudge: () => void;
  readonly stepGallery: (delta: number) => void;
  readonly openLightbox: (idx: number) => void;
  readonly closeLightbox: () => void;
  readonly isLightboxOpen: () => boolean;
  readonly getLightboxEl: () => HTMLElement | null;
  readonly getLightboxIdx: () => number;
  readonly getRulerEl: () => HTMLElement | null;
  readonly hasAtlasItems: () => boolean;
  readonly getAtlasAndRoutesState: () => AtlasAndRoutesState;
  readonly dispose: () => void;
}

export function createAtlasAndRoutesController({
  audio,
  fetchFn = globalThis.fetch,
  getBehaviorStats = () => ({}),
  onOpenShichenModal = () => {},
  isModalOpen = () => false,
  getLiveShichenState = () => null,
}: AtlasAndRoutesOptions): AtlasAndRoutesController {
  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const epilogueEl = byId<HTMLElement>('epilogueSection');
  const epiShopEl = byId<HTMLElement>('epiShopSection') ?? byId<HTMLElement>('epiFigurineShop');
  const epiRoutesEl = byId<HTMLElement>('epiRoutesSection');

  // 3D Perspective Gallery & Altitude Comb Ruler DOM
  const epiAtlasSectionEl = byId<HTMLElement>('epiAtlasSection');
  const wcatAltNumEl = byId<HTMLElement>('wcatAltNum');
  const wcatAltUnitEl = byId<HTMLElement>('wcatAltUnit');
  const wcatTitleEl = byId<HTMLElement>('wcatTitle');
  const wcatMetaEl = byId<HTMLElement>('wcatMeta');
  const wcatCountEl = byId<HTMLElement>('wcatCount');
  const wcatChaptersEl = byId<HTMLElement>('wcatChapters');
  const wcatStageEl = byId<HTMLElement>('wcatStage');
  const wcatRowEl = byId<HTMLElement>('wcatRow');
  const wcatPrevBtn = byId<HTMLButtonElement>('wcatPrevBtn');
  const wcatNextBtn = byId<HTMLButtonElement>('wcatNextBtn');
  const wcatRulerEl = byId<HTMLElement>('wcatRuler');
  const wcatCombEl = byId<HTMLElement>('wcatComb');
  const wcatRulerPosEl = byId<HTMLElement>('wcatRulerPos');
  const wcatRulerGuideEl = byId<HTMLElement>('wcatRulerGuide');
  const wcatRulerLabelsEl = byId<HTMLElement>('wcatRulerLabels');

  // Hairline Accordion Index & Minimalist Footer DOM
  const epiAccordionListEl = byId<HTMLElement>('epiAccordionList');
  const epiFinOfficialEl = byId<HTMLElement>('epiFinOfficial');
  const epiProvBriefEl = byId<HTMLElement>('epiProvBrief');
  const epiProvDrawerEl = byId<HTMLElement>('epiProvDrawer');

  // Lightbox DOM
  const lightboxEl = byId<HTMLElement>('epiLightbox');
  const lbImgEl = byId<HTMLImageElement>('epiLbImg');
  const lbCountEl = byId<HTMLElement>('epiLbCount');
  const lbTitleEl = byId<HTMLElement>('epiLbTitle');
  const lbMetaEl = byId<HTMLElement>('epiLbMeta');
  const lbCreditEl = byId<HTMLElement>('epiLbCredit');
  const lbCloseBtn = byId<HTMLButtonElement>('epiLbClose');
  const lbPrevBtn = byId<HTMLButtonElement>('epiLbPrev');
  const lbNextBtn = byId<HTMLButtonElement>('epiLbNext');

  if (lightboxEl) lightboxEl.inert = true;

  const cleanups: Array<() => void> = [];
  const listen = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  // Data & lazy-loading state
  let atlasItems: AtlasItem[] = [];
  let chapterStarts: Partial<Record<string, number>> = {};
  let chapterEnds: Partial<Record<string, number>> = {};
  let lightboxIdx = -1;
  let lbReturnFocusEl: Element | null = null;
  let lbSuppressBackdropClose = false;
  let routesData: RoutesData | null = null;
  let atlasLoaded = false;
  let routesLoaded = false;
  let dataLoaded = false;
  let dataLoadPromise: Promise<void> | null = null;
  let epilogueDataObserver: IntersectionObserver | null = null;
  let disposed = false;

  // Lazy 3D Figurine Shop state (dynamically imported only near #epiShopSection or on click)
  let figurineShop: VitrineShopController | null = null;
  let figurineShopPromise: Promise<VitrineShopController | null> | null = null;
  let pendingShopScroll = false;
  let shopObserver: IntersectionObserver | null = null;

  // Perspective Gallery physics state (one-shot entrance glide only; no continuous slow cruise)
  const GALLERY_NUDGE_DELAY_MS = 280;
  const GALLERY_NUDGE_PEAK = 0.37;
  const GALLERY_NUDGE_OUT_MS = 780;
  const GALLERY_NUDGE_HOLD_MS = 220;
  const GALLERY_NUDGE_BACK_MS = 720;
  const GALLERY_NUDGE_TOTAL_MS =
    GALLERY_NUDGE_OUT_MS + GALLERY_NUDGE_HOLD_MS + GALLERY_NUDGE_BACK_MS;

  let catCur = 0;
  let catTarget = 0;
  let catActiveIdx = -1;
  let catRaf = 0;
  let catLastTs = 0;
  let catWheelSnapTimer = 0;
  let galleryNudgeObserver: IntersectionObserver | null = null;
  let galleryNudgeUnblockObserver: MutationObserver | null = null;
  let galleryNudgeDelayTimer = 0;
  let galleryNudgeElapsedMs = -1;
  let galleryStageInView = false;
  let galleryNudgeDone = false;
  let galleryNudgeInFlight = false;
  let galleryUserInteracted = false;
  const catCards = new Map<number, GalleryCardRecord>();
  let catBaseH = 340;
  let catStageW = 1280;
  let catStageH = 460;
  let catResizeTimer = 0;

  const formatAltUnit = (text: string): string => text.replace(/(\d+)\s*m\b/g, '$1M');

  function wakeShopLoop(): void {
    if (figurineShop) figurineShop.wakeLoop();
  }

  function refreshShopWonders(): void {
    if (figurineShop) figurineShop.refreshWonders();
  }

  function ensureFigurineShopMounted({
    scrollAfter = false,
  }: { readonly scrollAfter?: boolean } = {}): Promise<VitrineShopController | null> {
    if (scrollAfter) pendingShopScroll = true;
    if (!epiShopEl || disposed) return Promise.resolve(null);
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
      figurineShopPromise = import('./figurine-shop')
        .then((mod) => {
          if (disposed) return null;
          figurineShop = mod.initWudangFigurineShop({
            mountEl: epiShopEl,
            audio,
            fetchFn,
            getUnlockedWonders: () => {
              try {
                const stats = getBehaviorStats();
                return Array.isArray(stats.unlockedWonders) ? stats.unlockedWonders : [];
              } catch {
                return [];
              }
            },
            onOpenShichenModal,
            getLiveShichenState,
          });
          if (pendingShopScroll) {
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

  function gotoShop(): Promise<VitrineShopController | null> {
    void ensureEpilogueDataLoaded();
    return ensureFigurineShopMounted({ scrollAfter: true });
  }

  async function gotoRoutes(): Promise<void> {
    await ensureEpilogueDataLoaded();
    if (disposed || !epiRoutesEl) return;
    if (epiAccordionListEl && !epiAccordionListEl.querySelector('.epi-acc-item[open]')) {
      const firstVol = epiAccordionListEl.querySelector<HTMLDetailsElement>('.epi-acc-item');
      if (firstVol) firstVol.open = true;
    }
    try {
      epiRoutesEl.scrollIntoView({
        behavior: isReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    } catch {
      // Ignore scrollIntoView errors in virtual DOMs.
    }
  }

  /* ---------- Lightbox Viewer ---------- */
  function preloadAdjacentLightboxImages(idx: number): void {
    if (typeof Image === 'undefined' || atlasItems.length < 2) return;
    const total = atlasItems.length;
    for (const offset of [-1, 1] as const) {
      const neighbor = atlasItems[(idx + offset + total) % total];
      if (!neighbor?.img) continue;
      const pre = new Image();
      pre.decoding = 'async';
      pre.src = neighbor.img;
    }
  }

  function openLightbox(idx: number): void {
    if (!lightboxEl || !atlasItems.length || disposed) return;
    cancelGalleryEntranceNudge({ markUserInteracted: true, snapIfInFlight: true });
    const wasOpen = lightboxEl.classList.contains('open');
    if (!wasOpen && typeof document !== 'undefined') lbReturnFocusEl = document.activeElement;
    lightboxIdx = ((idx % atlasItems.length) + atlasItems.length) % atlasItems.length;
    const item = atlasItems[lightboxIdx];
    if (!item) return;
    if (lbImgEl) {
      lbImgEl.src = item.img;
      lbImgEl.alt = item.title;
    }
    if (lbCountEl) {
      const n = String(lightboxIdx + 1).padStart(2, '0');
      const total = String(atlasItems.length).padStart(2, '0');
      lbCountEl.textContent = `NO. ${n} / ${total}`;
    }
    if (lbTitleEl) lbTitleEl.textContent = item.title;
    if (lbMetaEl) {
      const place = formatAltUnit(item.place || item.category || '武当山实景');
      lbMetaEl.textContent = `${item.act || ''} · ${place}`;
    }
    if (lbCreditEl) {
      lbCreditEl.textContent = `实拍署名：${item.credit || `${item.artist || 'Wikimedia'} · ${item.license || 'CC'}`}`;
    }
    preloadAdjacentLightboxImages(lightboxIdx);
    setDialogVisibility(lightboxEl, true);
    if (typeof document !== 'undefined') document.body.classList.add('lightbox-open');
    try {
      audio.setInspectDucking(true);
    } catch {
      // Ignore audio ducking errors.
    }
    if (!wasOpen && lbCloseBtn) {
      requestAnimationFrame(() => lbCloseBtn.focus({ preventScroll: true }));
    }
  }

  function closeLightbox(): void {
    if (!lightboxEl) return;
    const closedIdx = lightboxIdx;
    setDialogVisibility(lightboxEl, false);
    if (typeof document !== 'undefined') document.body.classList.remove('lightbox-open');
    lightboxIdx = -1;
    if (closedIdx >= 0 && closedIdx < atlasItems.length && closedIdx !== catActiveIdx) {
      jumpGalleryTo(closedIdx);
    }
    if (!isModalOpen()) {
      try {
        audio.setInspectDucking(false);
      } catch {
        // Ignore audio ducking errors.
      }
    }
    if (lbReturnFocusEl && lbReturnFocusEl.isConnected && lbReturnFocusEl instanceof HTMLElement) {
      try {
        lbReturnFocusEl.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors.
      }
    }
    lbReturnFocusEl = null;
    wakeShopLoop();
  }

  listen(lbCloseBtn, 'click', closeLightbox);
  listen(lbPrevBtn, 'click', () => openLightbox(lightboxIdx - 1));
  listen(lbNextBtn, 'click', () => openLightbox(lightboxIdx + 1));
  listen(lightboxEl, 'click', (e) => {
    if (lbSuppressBackdropClose) {
      lbSuppressBackdropClose = false;
      return;
    }
    if (e.target === lightboxEl) closeLightbox();
  });

  if (lightboxEl) {
    let lbSwipeId: number | null = null;
    let lbSwipeStartX = 0;
    let lbSwipeStartY = 0;
    listen(lightboxEl, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (!lightboxEl.classList.contains('open') || lbSwipeId !== null || e.isPrimary === false) {
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('button')) return;
      lbSwipeId = e.pointerId ?? 0;
      lbSwipeStartX = e.clientX;
      lbSwipeStartY = e.clientY;
    });
    const endLightboxSwipe = (ev: Event): void => {
      const e = ev as PointerEvent;
      if (lbSwipeId === null || (e.pointerId ?? 0) !== lbSwipeId) return;
      lbSwipeId = null;
      if (e.type !== 'pointerup' || !lightboxEl.classList.contains('open')) return;
      const dx = e.clientX - lbSwipeStartX;
      const dy = e.clientY - lbSwipeStartY;
      if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        lbSuppressBackdropClose = true;
        openLightbox(lightboxIdx + (dx < 0 ? 1 : -1));
      }
    };
    listen(lightboxEl, 'pointerup', endLightboxSwipe);
    listen(lightboxEl, 'pointercancel', endLightboxSwipe);
  }

  /* ---------- 34-Photo 3D Perspective Gallery & Altitude Comb Ruler ---------- */
  function measureGallery(): void {
    if (!wcatStageEl) return;
    const rect = wcatStageEl.getBoundingClientRect();
    const fallbackW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    catStageW = Math.max(320, rect.width || fallbackW);
    catStageH = Math.max(280, rect.height || 440);
    catBaseH = Math.round(
      Math.min(catStageH * 0.72, catStageW * (catStageW < 720 ? 0.54 : 0.34), 380),
    );
  }

  function createGalleryCard(idx: number): GalleryCardRecord {
    const it = atlasItems[idx];
    const ratio = Math.min(
      1.58,
      Math.max(0.75, (Number(it?.width) || 4) / (Number(it?.height) || 3)),
    );
    const h = catBaseH;
    const w = Math.round(h * ratio);

    const card = document.createElement('article');
    card.className = 'wcat-card';
    card.dataset.idx = String(idx);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '-1');
    card.setAttribute('aria-label', `${it?.title ?? ''} · 点击细赏`);
    const isNearCenter = Math.abs(idx - Math.round(catCur)) <= 2;

    const plate = document.createElement('div');
    plate.className = 'wcat-plate';
    plate.style.width = `${w}px`;
    plate.style.height = `${h}px`;

    const imgEl = document.createElement('img');
    imgEl.src = it?.img ?? '';
    imgEl.width = w;
    imgEl.height = h;
    imgEl.alt = it?.title ?? '';
    imgEl.loading = isNearCenter ? 'eager' : 'lazy';
    imgEl.decoding = 'async';
    plate.appendChild(imgEl);

    const cap = document.createElement('div');
    cap.className = 'wcat-card-cap';
    const capPlace = document.createElement('span');
    capPlace.textContent = formatAltUnit(it?.place || it?.act || '武当实拍');
    const capAction = document.createElement('strong');
    capAction.textContent = '点击全屏细赏 ↗';
    cap.append(capPlace, capAction);

    card.append(plate, cap);
    if (wcatRowEl) wcatRowEl.appendChild(card);

    const markLoaded = (): void => imgEl.classList.add('loaded');
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      markLoaded();
    } else {
      imgEl.addEventListener('load', markLoaded, { once: true });
      imgEl.addEventListener(
        'error',
        () => {
          imgEl.classList.add('loaded', 'is-error');
        },
        { once: true },
      );
      // Only decode near-center eager cards upfront so loading="lazy" offscreen images are not force-fetched
      if (isNearCenter && typeof imgEl.decode === 'function')
        imgEl
          .decode()
          .then(markLoaded)
          .catch(() => {});
    }
    return { el: card, w };
  }

  function updateGalleryHud(idx: number): void {
    const it = atlasItems[idx];
    if (!it) return;
    if (wcatAltNumEl && wcatAltUnitEl) {
      wcatAltNumEl.textContent = String(it._altM);
      wcatAltUnitEl.textContent = 'M';
    }
    if (wcatTitleEl) wcatTitleEl.textContent = it.title || '';
    if (wcatMetaEl) {
      const place = formatAltUnit(it.place || it.category || '武当山');
      const credit = it.credit || `${it.artist || 'Wikimedia'} · ${it.license || 'CC'}`;
      wcatMetaEl.innerHTML = `<span class="wcat-meta-main"><b>${escapeHtml(it.act || '武当真景')}</b><span class="wcat-meta-dot" aria-hidden="true">·</span><span>${escapeHtml(place)}</span></span><span class="wcat-meta-credit">${escapeHtml(credit)}</span>`;
    }
    if (wcatPrevBtn) wcatPrevBtn.disabled = idx <= 0;
    if (wcatNextBtn) wcatNextBtn.disabled = idx >= atlasItems.length - 1;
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
      wcatChaptersEl.querySelectorAll<HTMLButtonElement>('.wcat-ch-btn').forEach((btn) => {
        const active = btn.dataset.ch === it._filter;
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }
  }

  function renderGalleryFrame(now?: number): void {
    catRaf = 0;
    const total = atlasItems.length;
    if (!total || !wcatRowEl || disposed) {
      catLastTs = 0;
      return;
    }

    const frameTs =
      typeof now === 'number' && Number.isFinite(now)
        ? now
        : typeof performance !== 'undefined'
          ? performance.now()
          : Date.now();
    const rawDt = catLastTs > 0 ? (frameTs - catLastTs) / 1000 : 1 / 60;
    catLastTs = frameTs;
    const dt = Math.max(0.001, Math.min(0.1, rawDt));

    if (galleryNudgeInFlight) {
      if (isReducedMotion() || isGalleryEntranceBlocked()) {
        cancelGalleryEntranceNudge({ markUserInteracted: false, snapIfInFlight: true });
      } else {
        // Advance using clamped dt (<= 100ms/frame) so a one-off main-thread stall
        // (e.g. 3D Vitrine WebGL initialization) never skips the one-shot entrance glide.
        if (galleryNudgeElapsedMs < 0) galleryNudgeElapsedMs = 0;
        else galleryNudgeElapsedMs += dt * 1000;
        const elapsed = galleryNudgeElapsedMs;
        let pos = 0;
        if (elapsed < GALLERY_NUDGE_OUT_MS) {
          const u = elapsed / GALLERY_NUDGE_OUT_MS;
          pos = GALLERY_NUDGE_PEAK * (0.5 - 0.5 * Math.cos(Math.PI * u));
        } else if (elapsed < GALLERY_NUDGE_OUT_MS + GALLERY_NUDGE_HOLD_MS) {
          pos = GALLERY_NUDGE_PEAK;
        } else if (elapsed < GALLERY_NUDGE_TOTAL_MS) {
          const u =
            (elapsed - GALLERY_NUDGE_OUT_MS - GALLERY_NUDGE_HOLD_MS) / GALLERY_NUDGE_BACK_MS;
          pos = GALLERY_NUDGE_PEAK * (0.5 + 0.5 * Math.cos(Math.PI * u));
        } else {
          pos = 0;
          galleryNudgeInFlight = false;
          galleryNudgeElapsedMs = -1;
        }
        catCur = pos;
        catTarget = pos;
      }
    } else {
      const diff = catTarget - catCur;
      if (Math.abs(diff) < 0.0006 || isReducedMotion()) {
        catCur = catTarget;
      } else {
        catCur += diff * (1 - Math.exp(-9.5 * dt));
        if (Math.abs(catTarget - catCur) < 0.0006) catCur = catTarget;
      }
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
    const rotDeg = (d: number): number =>
      Math.min(68, Math.min(d, 1) * 44 + Math.max(0, d - 1) * 4);
    const zOff = (d: number): number =>
      -Math.min(d, 1) * catBaseH * 0.46 - Math.max(0, d - 1) * catBaseH * 0.22;
    const halfProj = (i: number, d: number): number => {
      const rec = catCards.get(i);
      const w = rec ? rec.w : catBaseH * 1.25;
      const scale = persp / (persp - zOff(d));
      return w * 0.5 * Math.cos((rotDeg(d) * Math.PI) / 180) * scale;
    };

    const layoutFromAnchor = (anchor: number): Map<number, number> => {
      const map = new Map<number, number>();
      map.set(anchor, 0);
      for (const dir of [1, -1] as const) {
        let x = 0;
        let prev = anchor;
        for (let j = anchor + dir; dir > 0 ? j <= winMax : j >= winMin; j += dir) {
          const step = Math.abs(j - anchor);
          const gap = step === 1 ? catBaseH * 0.16 : catBaseH * 0.045;
          const weight = step === 1 ? 1.0 : 0.56;
          x +=
            dir *
            ((step === 1 ? halfProj(prev, 0) : halfProj(prev, step - 1)) * weight +
              halfProj(j, step) * weight +
              gap);
          map.set(j, x);
          prev = j;
        }
      }
      return map;
    };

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
      if (plate instanceof HTMLElement) plate.style.setProperty('--dim', dim.toFixed(3));
      const isCenter = dist < 0.38;
      rec.el.classList.toggle('is-center', isCenter);
      rec.el.tabIndex = isCenter ? 0 : -1;
    }

    const active = Math.max(0, Math.min(total - 1, Math.round(catCur)));
    if (active !== catActiveIdx) {
      catActiveIdx = active;
      updateGalleryHud(active);
    }

    if (galleryNudgeInFlight || Math.abs(catTarget - catCur) >= 0.0006) {
      catRaf = requestAnimationFrame(renderGalleryFrame);
    } else {
      catLastTs = 0;
    }
  }

  function clearWheelSnapTimer(): void {
    if (catWheelSnapTimer) {
      clearTimeout(catWheelSnapTimer);
      catWheelSnapTimer = 0;
    }
  }

  function isGalleryEntranceBlocked(): boolean {
    return (
      isModalOpen() ||
      Boolean(lightboxEl?.classList.contains('open')) ||
      (typeof document !== 'undefined' &&
        (document.hidden ||
          Boolean(document.body?.classList?.contains('epilogue-fading')) ||
          Boolean(document.body?.classList?.contains('locked'))))
    );
  }

  function disconnectGalleryNudgeUnblockObserver(): void {
    if (galleryNudgeUnblockObserver) {
      galleryNudgeUnblockObserver.disconnect();
      galleryNudgeUnblockObserver = null;
    }
  }

  function watchForGalleryNudgeUnblock(): void {
    if (
      disposed ||
      galleryNudgeDone ||
      galleryUserInteracted ||
      galleryNudgeUnblockObserver ||
      typeof MutationObserver === 'undefined' ||
      typeof document === 'undefined' ||
      !document.body
    ) {
      return;
    }
    galleryNudgeUnblockObserver = new MutationObserver(() => {
      if (
        !document.body.classList.contains('epilogue-fading') &&
        !document.body.classList.contains('locked')
      ) {
        disconnectGalleryNudgeUnblockObserver();
        triggerGalleryEntranceNudge();
      }
    });
    galleryNudgeUnblockObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  function cancelGalleryEntranceNudge({
    markUserInteracted = true,
    snapIfInFlight = false,
  }: { readonly markUserInteracted?: boolean; readonly snapIfInFlight?: boolean } = {}): void {
    if (markUserInteracted) galleryUserInteracted = true;
    if (galleryNudgeDelayTimer) {
      clearTimeout(galleryNudgeDelayTimer);
      galleryNudgeDelayTimer = 0;
    }
    disconnectGalleryNudgeUnblockObserver();
    if (galleryNudgeObserver && (galleryUserInteracted || galleryNudgeDone || disposed)) {
      galleryNudgeObserver.disconnect();
      galleryNudgeObserver = null;
    }
    if (galleryNudgeInFlight) {
      galleryNudgeInFlight = false;
      galleryNudgeElapsedMs = -1;
      if (snapIfInFlight && atlasItems.length) {
        catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catCur)));
        scheduleGalleryRender();
      } else {
        // Freeze autoplay immediately in place so pointerdown never drifts further forward.
        catTarget = catCur;
      }
    }
  }

  function triggerGalleryEntranceNudge(): void {
    if (
      disposed ||
      galleryNudgeDone ||
      galleryUserInteracted ||
      galleryNudgeDelayTimer ||
      galleryNudgeInFlight ||
      !galleryStageInView ||
      atlasItems.length < 2 ||
      isReducedMotion()
    ) {
      return;
    }
    if (isGalleryEntranceBlocked()) {
      if (
        typeof document !== 'undefined' &&
        (document.body?.classList?.contains('epilogue-fading') ||
          document.body?.classList?.contains('locked'))
      ) {
        watchForGalleryNudgeUnblock();
      }
      return;
    }
    if (catActiveIdx > 0 || Math.abs(catTarget) >= 0.01) {
      galleryNudgeDone = true;
      cancelGalleryEntranceNudge({ markUserInteracted: false });
      return;
    }
    if (typeof window === 'undefined') return;
    galleryNudgeDelayTimer = window.setTimeout(() => {
      galleryNudgeDelayTimer = 0;
      if (disposed || galleryNudgeDone || galleryUserInteracted || isReducedMotion()) {
        return;
      }
      if (!galleryStageInView || isGalleryEntranceBlocked()) {
        if (
          galleryStageInView &&
          typeof document !== 'undefined' &&
          (document.body?.classList?.contains('epilogue-fading') ||
            document.body?.classList?.contains('locked'))
        ) {
          watchForGalleryNudgeUnblock();
        }
        return;
      }
      if (catActiveIdx > 0 || Math.abs(catTarget) >= 0.01) {
        galleryNudgeDone = true;
        cancelGalleryEntranceNudge({ markUserInteracted: false });
        return;
      }
      galleryNudgeDone = true;
      disconnectGalleryNudgeUnblockObserver();
      if (galleryNudgeObserver) {
        galleryNudgeObserver.disconnect();
        galleryNudgeObserver = null;
      }
      galleryNudgeInFlight = true;
      galleryNudgeElapsedMs = -1;
      catLastTs = 0;
      scheduleGalleryRender();
    }, GALLERY_NUDGE_DELAY_MS);
  }

  function observeGalleryEntranceNudge(): void {
    if (
      disposed ||
      galleryNudgeDone ||
      galleryUserInteracted ||
      galleryNudgeObserver ||
      !wcatStageEl ||
      atlasItems.length < 2 ||
      typeof IntersectionObserver === 'undefined' ||
      isReducedMotion()
    ) {
      return;
    }
    const winH = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 900;
    const stageH = Math.max(1, catStageH);
    const threshold = Number(Math.min(0.72, Math.max(0.35, (winH / stageH) * 0.72)).toFixed(2));
    galleryNudgeObserver = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (!last) return;
        galleryStageInView = last.isIntersecting;
        if (galleryStageInView) {
          triggerGalleryEntranceNudge();
        } else if (galleryNudgeDelayTimer) {
          clearTimeout(galleryNudgeDelayTimer);
          galleryNudgeDelayTimer = 0;
        }
      },
      { threshold },
    );
    galleryNudgeObserver.observe(wcatStageEl);
  }

  function scheduleGalleryRender(): void {
    if (!catRaf && !disposed) catRaf = requestAnimationFrame(renderGalleryFrame);
  }

  function jumpGalleryTo(idx: number): void {
    if (!atlasItems.length) return;
    cancelGalleryEntranceNudge({ markUserInteracted: true });
    clearWheelSnapTimer();
    catTarget = Math.max(0, Math.min(atlasItems.length - 1, idx));
    if (Math.abs(catTarget - catCur) > 6) {
      catCur = catTarget - Math.sign(catTarget - catCur) * 4.5;
    }
    scheduleGalleryRender();
  }

  function stepGallery(delta: number): void {
    if (!atlasItems.length) return;
    const base = Math.round(catTarget);
    jumpGalleryTo(Math.max(0, Math.min(atlasItems.length - 1, base + delta)));
  }

  function renderRulerLabels(): void {
    if (!wcatRulerLabelsEl || !atlasItems.length || typeof document === 'undefined') return;
    const denom = Math.max(1, atlasItems.length - 1);
    const compact = typeof window !== 'undefined' && window.innerWidth < 960;
    const milestones = REALM_CHAPTERS.filter(
      (ch) => chapterStarts[ch.id] !== undefined && !(compact && ch.id === 'redwall'),
    );
    const minGap = compact ? 22 : 14;
    let lastPct = -99;
    wcatRulerLabelsEl.textContent = '';
    const frag = document.createDocumentFragment();
    for (let mIdx = 0; mIdx < milestones.length; mIdx++) {
      const ch = milestones[mIdx];
      if (!ch) continue;
      const startIdx = chapterStarts[ch.id];
      const endIdx = chapterEnds[ch.id] ?? startIdx;
      if (startIdx === undefined || endIdx === undefined) continue;
      let leftPct: number;
      if (mIdx === 0) {
        leftPct = 0;
      } else if (mIdx === milestones.length - 1) {
        // Anchor summit 1612M label directly beneath the 1612M summit end tick
        leftPct = 100;
      } else {
        // Place intermediate chapter labels at their true span midpoints for collision-free alignment
        leftPct = (((startIdx + endIdx) * 0.5) / denom) * 100;
        if (leftPct - lastPct < minGap) leftPct = Math.min(84, lastPct + minGap);
      }
      lastPct = leftPct;

      const edgeCls = mIdx === 0 ? ' is-edge-left' : leftPct >= 96 ? ' is-edge-right' : '';
      const span = document.createElement('span');
      span.className = `wcat-ruler-lbl${edgeCls}`;
      span.style.left = `${leftPct.toFixed(2)}%`;
      span.textContent = compact ? ch.shortLabel : ch.rulerLabel;
      frag.appendChild(span);
    }
    wcatRulerLabelsEl.appendChild(frag);
  }

  function buildGalleryChrome(): void {
    if (!atlasItems.length) return;
    measureGallery();

    chapterStarts = {};
    chapterEnds = {};
    atlasItems.forEach((it, idx) => {
      if (chapterStarts[it._filter] === undefined) chapterStarts[it._filter] = idx;
      chapterEnds[it._filter] = idx;
    });

    if (wcatChaptersEl) {
      wcatChaptersEl.innerHTML = REALM_CHAPTERS.filter((ch) => chapterStarts[ch.id] !== undefined)
        .map(
          (ch) =>
            `<button type="button" class="wcat-ch-btn" data-ch="${escapeHtml(ch.id)}">${escapeHtml(ch.label)}</button>`,
        )
        .join('');
      wcatChaptersEl.querySelectorAll<HTMLButtonElement>('.wcat-ch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chId = btn.dataset.ch;
          const idx = chId ? chapterStarts[chId] : undefined;
          if (idx !== undefined) jumpGalleryTo(idx);
        });
      });
    }

    const total = atlasItems.length;
    const denom = Math.max(1, total - 1);
    const majorIndices = new Set(Object.values(chapterStarts));
    if (wcatCombEl && typeof document !== 'undefined') {
      wcatCombEl.textContent = '';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < total; i++) {
        const leftPct = (i / denom) * 100;
        const isMajor = majorIndices.has(i) || i === total - 1;
        const tick = document.createElement('i');
        if (isMajor) tick.className = 'major';
        tick.style.left = `${leftPct.toFixed(2)}%`;
        frag.appendChild(tick);
      }
      wcatCombEl.appendChild(frag);
    }
    renderRulerLabels();
    if (wcatRulerEl) wcatRulerEl.setAttribute('aria-valuemax', String(total));

    catCards.forEach((rec) => rec.el.remove());
    catCards.clear();
    catCur = 0;
    catTarget = 0;
    catActiveIdx = -1;
    updateGalleryHud(0);
    scheduleGalleryRender();
    observeGalleryEntranceNudge();
  }

  // Clicking anywhere inside #epiAtlasSection immediately stops the one-shot entrance glide.
  if (epiAtlasSectionEl) {
    listen(epiAtlasSectionEl, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.isPrimary === false) return;
      const targetEl = e.target instanceof Element ? e.target : null;
      if (targetEl?.closest('#wcatStage') && !targetEl.closest('.wcat-arrow')) return;
      if (targetEl?.closest('#wcatRuler')) return;
      cancelGalleryEntranceNudge({ markUserInteracted: true, snapIfInFlight: true });
    });
  }

  if (typeof document !== 'undefined') {
    listen(document, 'visibilitychange', () => {
      if (!document.hidden && galleryStageInView) {
        triggerGalleryEntranceNudge();
      }
    });
  }

  // Bind gallery stage interactions (click center -> lightbox, click side -> glide, drag -> scrub + inertia!)
  if (wcatStageEl) {
    let stageDrag = false;
    let stagePointerId: number | null = null;
    let stageStartX = 0;
    let stageStartTarget = 0;
    let stageMoved = 0;
    let stageLastTs = 0;
    let stageVel = 0;

    listen(wcatStageEl, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (e.target instanceof Element && e.target.closest('.wcat-arrow')) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (stageDrag || e.isPrimary === false) return;
      const wasNudging = galleryNudgeInFlight;
      cancelGalleryEntranceNudge({ markUserInteracted: true });
      clearWheelSnapTimer();
      stageDrag = true;
      stagePointerId = e.pointerId ?? 0;
      stageStartX = e.clientX;
      stageStartTarget = wasNudging ? catCur : catTarget;
      stageMoved = 0;
      stageVel = 0;
      stageLastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    });

    if (typeof window !== 'undefined') {
      listen(
        window,
        'pointermove',
        (ev) => {
          const e = ev as PointerEvent;
          if (!stageDrag || (e.pointerId ?? 0) !== stagePointerId || !atlasItems.length) return;
          const dx = e.clientX - stageStartX;
          stageMoved = Math.max(stageMoved, Math.abs(dx));
          if (stageMoved >= 6) {
            wcatStageEl.classList.add('is-drag');
          }
          const prevTarget = catTarget;
          catTarget = Math.max(
            0,
            Math.min(atlasItems.length - 1, stageStartTarget - dx / Math.max(150, catBaseH * 0.72)),
          );
          const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const dtSec = Math.max(0.008, Math.min(0.06, (nowTs - stageLastTs) / 1000));
          stageVel = stageVel * 0.5 + ((catTarget - prevTarget) / dtSec) * 0.5;
          stageLastTs = nowTs;
          scheduleGalleryRender();
        },
        { passive: true },
      );

      const finishStageDrag = (cancelled = false): void => {
        if (!stageDrag) return;
        stageDrag = false;
        stagePointerId = null;
        wcatStageEl.classList.remove('is-drag');
        if (stageMoved >= 8) {
          const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const releaseVel =
            cancelled || nowTs - stageLastTs > 110 ? 0 : Math.max(-14, Math.min(14, stageVel));
          let projected = catTarget + releaseVel * 0.14;
          const startIdx = Math.round(stageStartTarget);
          if (
            Math.round(projected) === startIdx &&
            Math.abs(releaseVel) > 1.2 &&
            stageMoved >= 18
          ) {
            projected = startIdx + Math.sign(releaseVel);
          }
          catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(projected)));
          scheduleGalleryRender();
        } else if (Math.abs(catTarget - Math.round(catTarget)) > 0.005) {
          catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catCur)));
          scheduleGalleryRender();
        }
      };

      const endStageDrag = (ev: Event): void => {
        const e = ev as PointerEvent;
        if (!stageDrag || (e.pointerId ?? 0) !== stagePointerId) return;
        finishStageDrag(e.type === 'pointercancel');
      };
      listen(window, 'pointerup', endStageDrag, { passive: true });
      listen(window, 'pointercancel', endStageDrag, { passive: true });
      listen(window, 'blur', () => finishStageDrag(true));
    }

    listen(wcatStageEl, 'click', (e) => {
      if (stageMoved >= 8) {
        stageMoved = 0;
        return;
      }
      const card = e.target instanceof Element ? e.target.closest<HTMLElement>('.wcat-card') : null;
      if (!card) return;
      const idx = Number(card.dataset.idx);
      if (!Number.isFinite(idx)) return;
      if (Math.abs(idx - catCur) < 0.38) openLightbox(idx);
      else jumpGalleryTo(idx);
    });

    listen(wcatStageEl, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target instanceof Element ? e.target.closest<HTMLElement>('.wcat-card') : null;
      if (!card) return;
      e.preventDefault();
      const idx = Number(card.dataset.idx);
      if (!Number.isFinite(idx)) return;
      if (Math.abs(idx - catCur) < 0.38) openLightbox(idx);
      else jumpGalleryTo(idx);
    });

    listen(
      wcatStageEl,
      'wheel',
      (ev) => {
        const e = ev as WheelEvent;
        if (!atlasItems.length) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 4) {
          e.preventDefault();
          cancelGalleryEntranceNudge({ markUserInteracted: true });
          catTarget = Math.max(0, Math.min(atlasItems.length - 1, catTarget + e.deltaX * 0.0045));
          scheduleGalleryRender();
          clearWheelSnapTimer();
          if (typeof window !== 'undefined') {
            catWheelSnapTimer = window.setTimeout(() => {
              catWheelSnapTimer = 0;
              if (disposed || !atlasItems.length) return;
              catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catTarget)));
              scheduleGalleryRender();
            }, 130);
          }
        }
      },
      { passive: false },
    );
  }

  listen(wcatPrevBtn, 'click', () => stepGallery(-1));
  listen(wcatNextBtn, 'click', () => stepGallery(1));

  // Bind altitude comb ruler scrubbing
  if (wcatRulerEl) {
    let rulerDrag = false;
    let rulerPointerId: number | null = null;
    const scrubFromClientX = (clientX: number, commit = true): void => {
      if (!atlasItems.length) return;
      const rect = wcatRulerEl.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const idx = Math.round(u * (atlasItems.length - 1));
      if (wcatRulerGuideEl) {
        wcatRulerGuideEl.style.left = `${(u * 100).toFixed(2)}%`;
        wcatRulerGuideEl.classList.toggle('is-right', u > 0.72);
        const it = atlasItems[idx];
        const b = wcatRulerGuideEl.firstElementChild;
        if (b && it) {
          const shortTitle = (it.title.split('·')[0] ?? it.title).trim();
          b.textContent = `${it._altM}M · ${shortTitle}`;
        }
      }
      if (commit) {
        cancelGalleryEntranceNudge({ markUserInteracted: true });
        catTarget = u * (atlasItems.length - 1);
        scheduleGalleryRender();
      }
    };

    listen(wcatRulerEl, 'pointermove', (ev) => {
      const e = ev as PointerEvent;
      const ownsDrag = rulerDrag && (e.pointerId ?? 0) === rulerPointerId;
      scrubFromClientX(e.clientX, ownsDrag);
    });
    listen(wcatRulerEl, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (e.button !== undefined && e.button !== 0) return;
      if (rulerDrag || e.isPrimary === false) return;
      e.preventDefault();
      clearWheelSnapTimer();
      rulerDrag = true;
      rulerPointerId = e.pointerId ?? 0;
      wcatRulerEl.classList.add('is-drag');
      try {
        wcatRulerEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors.
      }
      scrubFromClientX(e.clientX, true);
    });
    const endRuler = (ev: Event): void => {
      const e = ev as PointerEvent;
      if (!rulerDrag || (e.pointerId ?? 0) !== rulerPointerId) return;
      rulerDrag = false;
      rulerPointerId = null;
      wcatRulerEl.classList.remove('is-drag');
      try {
        wcatRulerEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture release errors.
      }
      catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catTarget)));
      scheduleGalleryRender();
    };
    listen(wcatRulerEl, 'pointerup', endRuler);
    listen(wcatRulerEl, 'pointercancel', endRuler);
    if (typeof window !== 'undefined') {
      listen(window, 'blur', () => {
        if (!rulerDrag) return;
        rulerDrag = false;
        rulerPointerId = null;
        wcatRulerEl.classList.remove('is-drag');
        catTarget = Math.max(0, Math.min(atlasItems.length - 1, Math.round(catTarget)));
        scheduleGalleryRender();
      });
    }
    listen(wcatRulerEl, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        stepGallery(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        stepGallery(1);
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        e.stopPropagation();
        stepGallery(-5);
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        e.stopPropagation();
        stepGallery(5);
      } else if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        jumpGalleryTo(0);
      } else if (e.key === 'End' && atlasItems.length) {
        e.preventDefault();
        e.stopPropagation();
        jumpGalleryTo(atlasItems.length - 1);
      }
    });
  }

  if (typeof window !== 'undefined') {
    listen(window, 'resize', () => {
      if (!atlasItems.length || disposed) return;
      clearTimeout(catResizeTimer);
      catResizeTimer = window.setTimeout(() => {
        catResizeTimer = 0;
        measureGallery();
        renderRulerLabels();
        catCards.forEach((rec) => rec.el.remove());
        catCards.clear();
        scheduleGalleryRender();
      }, 180);
    });
  }

  /* ---------- 1px Architectural Hairline Travel Index (5-Volume Accordion) ---------- */
  function renderTravelAccordion(data: RoutesData): void {
    if (!epiAccordionListEl) return;
    const rows: string[] = [];

    // 01 & 02: Classic Climbing Routes
    (data.routes ?? []).forEach((rt, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const stopsHtml = (rt.stops ?? [])
        .map(
          (st, sIdx) => `
        <li class="epi-stop-row">
          <span class="epi-stop-m"><em class="epi-stop-order">${String(st.order ?? sIdx + 1).padStart(2, '0')}</em>${st.altitudeM}M</span>
          <div>
            <strong>${escapeHtml(st.name)}</strong>
            <small class="sans">${escapeHtml(st.transport)} · ${escapeHtml(st.duration)}</small>
            <p class="sans">${escapeHtml(st.tip)}</p>
          </div>
        </li>
      `,
        )
        .join('');

      rows.push(`
        <details class="epi-acc-item" data-route-id="${escapeHtml(rt.id)}">
          <summary>
            <span class="epi-acc-num">${num}</span>
            <span class="epi-acc-title">${escapeHtml(rt.name)}</span>
            <span class="epi-acc-summary">${escapeHtml(formatAltUnit(rt.elevationGain))} · ${escapeHtml(rt.duration)}</span>
            <span class="epi-acc-plus" aria-hidden="true"></span>
          </summary>
          <div class="epi-acc-body">
            <p class="epi-acc-lead sans">${escapeHtml(rt.tagline)}</p>
            <div class="epi-acc-facts sans">
              <span><b>参考时长</b>${escapeHtml(rt.duration)}</span>
              <span><b>适配旅人</b>${escapeHtml(rt.difficulty)}</span>
              <span><b>核心亮点</b>${escapeHtml((rt.highlights ?? []).join(' / '))}</span>
            </div>
            <ol class="epi-stops-grid">${stopsHtml}</ol>
          </div>
        </details>
      `);
    });

    // 03: Mountain-to-Valley Ecosystem (《武当一梦》、太极之夜、康养、神武峡)
    if (data.ecosystemCards && data.ecosystemCards.length) {
      const ecoHtml = data.ecosystemCards
        .map(
          (ec) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(ec.kicker)}</div>
          <h4>${escapeHtml(ec.title)}</h4>
          <p class="sans">${escapeHtml(ec.summary)}</p>
          <div class="epi-col-tags sans">${escapeHtml((ec.highlights ?? []).join(' · '))}</div>
        </div>
      `,
        )
        .join('');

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
    if (data.practicalCards && data.practicalCards.length) {
      const pracHtml = data.practicalCards
        .map((card) => {
          const itemsHtml = (card.items ?? [])
            .map(
              (it) => `
          <li>
            <strong>${escapeHtml(it.label)}</strong>
            <span>${escapeHtml(it.detail)}</span>
          </li>
        `,
            )
            .join('');
          const linksHtml = card.links?.length
            ? `<nav class="epi-col-links sans" aria-label="${escapeHtml(card.title)}">${card.links
                .map(
                  (lk) =>
                    `<a href="${escapeHtml(sanitizeExternalUrl(lk.href))}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(lk.label)}${lk.external ? ' ↗' : ''}</a>`,
                )
                .join('')}</nav>`
            : '';
          return `
          <div class="epi-col-block">
            <div class="epi-col-kicker sans">${escapeHtml(card.kicker)}</div>
            <h4>${escapeHtml(card.title)}</h4>
            <p class="sans">${escapeHtml(card.summary)}</p>
            <ul class="epi-col-list sans">${itemsHtml}</ul>
            ${linksHtml}
          </div>
        `;
        })
        .join('');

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
    if (data.ipSpectrum && data.ipSpectrum.length) {
      const ipHtml = data.ipSpectrum
        .map(
          (sp) => `
        <div class="epi-col-block">
          <div class="epi-col-kicker sans">${escapeHtml(sp.kicker)}</div>
          <h4>${escapeHtml(sp.title)}</h4>
          <p class="sans">${escapeHtml(sp.summary)}</p>
          <div class="epi-col-tags sans">${escapeHtml((sp.highlights ?? []).join(' · '))}</div>
        </div>
      `,
        )
        .join('');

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

  function renderFooterMeta(data: RoutesData): void {
    if (epiProvBriefEl && data.provenance?.declaration) {
      epiProvBriefEl.textContent = data.provenance.declaration;
    }
    if (epiProvDrawerEl && data.provenance?.layers?.length) {
      epiProvDrawerEl.innerHTML = data.provenance.layers
        .map(
          (ly) => `
        <div class="epi-prov-line">
          <div><strong>${escapeHtml(ly.layer)}</strong><em>${escapeHtml(ly.aiStatus)}</em></div>
          <span>${escapeHtml(ly.source)}</span>
        </div>
      `,
        )
        .join('');
    }
    if (epiFinOfficialEl && data.practicalCards?.length) {
      const officialCard = data.practicalCards.find((c) => c.id === 'official');
      if (officialCard?.links?.length) {
        epiFinOfficialEl.innerHTML = officialCard.links
          .map(
            (lk) =>
              `<a href="${escapeHtml(sanitizeExternalUrl(lk.href))}"${lk.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(lk.label)}${lk.external ? ' ↗' : ''}</a>`,
          )
          .join('');
      }
    }
  }

  /* ---------- Deferred JSON Fetch (only within 800px of Epilogue or on scrollToEpilogue) ---------- */
  function safeFetchJsonSource(url: string): Promise<Response | null> {
    try {
      return Promise.resolve(fetchFn(url)).catch(() => null);
    } catch {
      return Promise.resolve(null);
    }
  }

  function ensureEpilogueDataLoaded(): Promise<void> {
    if (disposed || dataLoaded) return Promise.resolve();
    if (dataLoadPromise) return dataLoadPromise;
    let settled = false;
    let pending: Promise<void> | null = null;
    pending = (async () => {
      try {
        const [atlasRes, routesRes] = await Promise.all([
          atlasLoaded ? Promise.resolve(null) : safeFetchJsonSource('/real_v7/wudang_atlas.json'),
          routesLoaded ? Promise.resolve(null) : safeFetchJsonSource('/data/wudang-routes.json'),
        ]);
        if (disposed) return;

        if (!atlasLoaded && atlasRes?.ok) {
          try {
            const atlasJson = (await atlasRes.json()) as { items?: AtlasItemRaw[] };
            if (disposed) return;
            const rawItems = Array.isArray(atlasJson.items) ? atlasJson.items : [];
            atlasItems = rawItems
              .filter((it) => Boolean(sanitizeImagePath(it.img)))
              .map((it): AtlasItem => {
                const filter = mapAtlasItemFilter(it);
                const altM = parseAltitudeM(it, filter);
                return {
                  id: it.id ?? '',
                  img: sanitizeImagePath(it.img),
                  act: it.act ?? '',
                  category: it.category ?? '',
                  title: it.title ?? '',
                  place: it.place ?? '',
                  artist: it.artist ?? '',
                  license: it.license ?? '',
                  credit: it.credit ?? '',
                  width: Number(it.width) || 1600,
                  height: Number(it.height) || 1200,
                  _filter: filter,
                  _altM: altM,
                };
              })
              .sort((a, b) => a._altM - b._altM);
            atlasLoaded = true;
            buildGalleryChrome();
          } catch {
            // Keep atlasLoaded false so a subsequent retry can recover from malformed JSON.
          }
        }

        if (!routesLoaded && routesRes?.ok) {
          try {
            const parsedRoutes = (await routesRes.json()) as RoutesData;
            if (disposed) return;
            routesData = parsedRoutes;
            routesLoaded = true;
            renderTravelAccordion(routesData);
            renderFooterMeta(routesData);
          } catch {
            // Keep routesLoaded false so a subsequent retry can recover from malformed JSON.
          }
        }

        if (disposed) return;
        dataLoaded = atlasLoaded && routesLoaded;
        if (dataLoaded && epilogueDataObserver) {
          epilogueDataObserver.disconnect();
          epilogueDataObserver = null;
        }
      } finally {
        settled = true;
        if (dataLoadPromise === pending && !dataLoaded) {
          dataLoadPromise = null;
        }
      }
    })();
    if (!settled) {
      dataLoadPromise = pending;
    }
    return pending;
  }

  function attachShopObserver(): void {
    if (typeof IntersectionObserver === 'undefined' || !epiShopEl || shopObserver || disposed) {
      return;
    }
    // .fig-shop-section:empty has display:none until mounted, so also observe #epiRoutesSection
    shopObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void ensureFigurineShopMounted();
      },
      { rootMargin: '180px 0px', threshold: 0.01 },
    );
    shopObserver.observe(epiShopEl);
    if (epiRoutesEl) shopObserver.observe(epiRoutesEl);
  }

  function releaseFigurineShop(): void {
    if (figurineShop) {
      figurineShop.dispose();
      figurineShop = null;
    }
    figurineShopPromise = null;
    if (epiShopEl) epiShopEl.innerHTML = '';
    if (!disposed) attachShopObserver();
  }

  // Viewport-proximity lazy triggers (zero cold-start fetches or vitrine WebGL init!)
  if (typeof IntersectionObserver !== 'undefined') {
    if (epilogueEl) {
      epilogueDataObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) void ensureEpilogueDataLoaded();
        },
        { rootMargin: '120px 0px', threshold: 0.01 },
      );
      epilogueDataObserver.observe(epilogueEl);
    }

    attachShopObserver();
  }

  // Direct WebGL-unavailable / ?view=epilogue entry immediately loads Epilogue data
  if (typeof document !== 'undefined' && document.body?.classList?.contains('in-epilogue')) {
    void ensureEpilogueDataLoaded();
  }

  function getAtlasAndRoutesState(): AtlasAndRoutesState {
    return {
      shopState: figurineShop ? figurineShop.getState() : null,
      dataLoaded,
      atlasTotal: atlasItems.length,
      atlasRendered: atlasItems.length,
      activeAtlasIdx: Math.max(0, catActiveIdx),
      routesCount: routesData?.routes?.length ?? 0,
    };
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    if (epilogueDataObserver) {
      epilogueDataObserver.disconnect();
      epilogueDataObserver = null;
    }
    if (shopObserver) {
      shopObserver.disconnect();
      shopObserver = null;
    }
    if (catRaf) {
      cancelAnimationFrame(catRaf);
      catRaf = 0;
    }
    catLastTs = 0;
    clearWheelSnapTimer();
    cancelGalleryEntranceNudge({ markUserInteracted: false });
    if (catResizeTimer) {
      clearTimeout(catResizeTimer);
      catResizeTimer = 0;
    }
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Ignore listener cleanup errors.
      }
    }
    cleanups.length = 0;
    catCards.forEach((rec) => rec.el.remove());
    catCards.clear();
    figurineShop?.dispose();
    figurineShop = null;
    figurineShopPromise = null;
    if (lightboxEl?.classList.contains('open')) {
      closeLightbox();
    }
  }

  return {
    ensureEpilogueDataLoaded,
    ensureFigurineShopMounted,
    releaseFigurineShop,
    gotoShop,
    gotoRoutes,
    refreshShopWonders,
    wakeShopLoop,
    retryGalleryEntranceNudge: triggerGalleryEntranceNudge,
    stepGallery,
    openLightbox,
    closeLightbox,
    isLightboxOpen: () => Boolean(lightboxEl && lightboxEl.classList.contains('open')),
    getLightboxEl: () => lightboxEl,
    getLightboxIdx: () => lightboxIdx,
    getRulerEl: () => wcatRulerEl,
    hasAtlasItems: () => atlasItems.length > 0,
    getAtlasAndRoutesState,
    dispose,
  };
}
