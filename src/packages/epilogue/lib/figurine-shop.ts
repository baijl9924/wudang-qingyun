/**
 * Wudang Craft Atelier — Pure 3D Cultural-Creative Concept Exhibit Vitrine
 * 《青云问道 · 武当》终章 · 「武当造物 · 文创概念展馆」
 *
 * 100% Zero AI Images · Zero Form Inputs · Zero E-Commerce Chrome · Zero Inline Style Attributes
 */

import { PENTATONIC_RATES, type SpatialAudioEngine } from '../../audio';
import { V7_MOTIFS } from '../../shichen';
import { escapeHtml, isReducedMotion, sanitizeHex } from './dom-security';
import { createVitrineStudio } from './vitrine-studio';
import type {
  EpilogueFetchFn,
  FigurineCatalog,
  FigurineFinish,
  FigurineItem,
  LiveShichenInfo,
  OpenShichenModalOptions,
  VitrineRuntimeState,
  VitrineShopController,
} from './types';

interface VitrineDomRefs {
  shelfRail?: HTMLElement | null;
  vitrinePanel?: HTMLElement | null;
  stageCol?: HTMLElement | null;
  canvasWrap?: HTMLElement | null;
  loaderVeil?: HTMLElement | null;
  loaderRing?: HTMLElement | null;
  loaderText?: HTMLElement | null;
  retryBtn?: HTMLButtonElement | null;
  sealBadge?: HTMLElement | null;
  stageRealm?: HTMLElement | null;
  stageNo?: HTMLElement | null;
  wonderBadge?: HTMLElement | null;
  wonderText?: HTMLElement | null;
  autoRotBtn?: HTMLButtonElement | null;
  lightBtn?: HTMLButtonElement | null;
  zoomInBtn?: HTMLButtonElement | null;
  zoomOutBtn?: HTMLButtonElement | null;
  resetBtn?: HTMLButtonElement | null;
  badgeTag?: HTMLElement | null;
  altTag?: HTMLElement | null;
  title?: HTMLElement | null;
  subtitle?: HTMLElement | null;
  quote?: HTMLElement | null;
  finishGroupLabel?: HTMLElement | null;
  finishName?: HTMLElement | null;
  finishGrid?: HTMLElement | null;
  finishDesc?: HTMLElement | null;
  editionLedger?: HTMLElement | null;
  specsList?: HTMLElement | null;
  contextActions?: HTMLElement | null;
  shelfTabs?: HTMLButtonElement[];
}

export interface FigurineShopOptions {
  readonly mountEl: HTMLElement | null;
  readonly audio: SpatialAudioEngine;
  readonly fetchFn?: EpilogueFetchFn;
  readonly getUnlockedWonders?: () => readonly string[];
  readonly onOpenShichenModal?: ((opts?: OpenShichenModalOptions) => void) | null;
  readonly getLiveShichenState?: () => LiveShichenInfo | null;
}

export function initWudangFigurineShop({
  mountEl,
  audio,
  fetchFn = globalThis.fetch,
  getUnlockedWonders = () => [],
  onOpenShichenModal = null,
  getLiveShichenState = () => null,
}: FigurineShopOptions): VitrineShopController {
  if (!mountEl) {
    return {
      scrollToShop: () => {},
      refreshWonders: () => {},
      wakeLoop: () => {},
      getState: () => ({ loaded: false, activeId: null, exploded: false }),
      dispose: () => {},
    };
  }

  const state: VitrineRuntimeState = {
    loaded: false,
    catalog: null,
    activeIdx: 0,
    selectedFinishByItem: Object.create(null) as Record<string, string>,
    autoRotate: !isReducedMotion(),
    lightMode: 'warm',
    exploded: false,
    explodeVal: 0,
    postcardBack: false,
    inView: false,
    contextLost: false,
    disposed: false,
  };

  let intersectionObserver: IntersectionObserver | null = null;
  let lastRenderedItemId: string | null = null;
  let pendingScrollToShop = false;
  const dom: VitrineDomRefs = {};

  function getActiveItem(): FigurineItem | null {
    if (!state.catalog || !state.catalog.items.length) return null;
    return state.catalog.items[state.activeIdx] ?? state.catalog.items[0] ?? null;
  }

  function getSelectedFinish(item: FigurineItem): FigurineFinish | undefined {
    const fid = state.selectedFinishByItem[item.id] ?? item.finishes[0]?.id;
    return item.finishes.find((f) => f.id === fid) ?? item.finishes[0];
  }

  function playUiFoley(kind: 'qing' | 'wood' | 'paper' | 'finish' = 'qing'): void {
    if (typeof audio.isSoundOn !== 'function' || !audio.isSoundOn()) return;
    try {
      if (kind === 'wood') {
        audio.playWoodMortise({ exploded: state.exploded, gain: 0.32, pan: 0 });
      } else if (kind === 'paper') {
        audio.playPaperFlip({ gain: 0.45 });
      } else if (kind === 'finish') {
        audio.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
      } else {
        audio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
      }
    } catch {
      // Ignore foley playback failures.
    }
  }

  function setLoaderState(
    text: string,
    {
      spinner = true,
      retry = false,
    }: { readonly spinner?: boolean; readonly retry?: boolean } = {},
  ): void {
    if (dom.loaderText) dom.loaderText.textContent = text;
    if (dom.loaderRing) dom.loaderRing.classList.toggle('is-stopped', !spinner);
    if (dom.retryBtn) dom.retryBtn.classList.toggle('is-visible', retry);
    if (dom.loaderVeil) dom.loaderVeil.classList.remove('is-hidden');
  }

  function hideLoader(): void {
    if (dom.loaderVeil) dom.loaderVeil.classList.add('is-hidden');
    if (dom.retryBtn) dom.retryBtn.classList.remove('is-visible');
  }

  function syncAutoRotateUI(): void {
    if (!dom.autoRotBtn) return;
    dom.autoRotBtn.classList.toggle('is-active', state.autoRotate);
    dom.autoRotBtn.setAttribute('aria-pressed', state.autoRotate ? 'true' : 'false');
    dom.autoRotBtn.textContent = state.autoRotate ? '缓转 · 开' : '缓转 · 停';
  }

  function syncExplodeButtonInPlace(): void {
    const btn = dom.contextActions?.querySelector<HTMLButtonElement>('button[data-ctx="explode"]');
    if (!btn) return;
    btn.classList.toggle('is-explode', state.exploded);
    btn.setAttribute('aria-pressed', state.exploded ? 'true' : 'false');
    btn.textContent = state.exploded ? '复位十二梁榫卯' : '拆解十二梁榫卯结构';
  }

  function syncFlipButtonInPlace(): void {
    const btn = dom.contextActions?.querySelector<HTMLButtonElement>('button[data-ctx="flip"]');
    if (!btn) return;
    btn.setAttribute('aria-pressed', state.postcardBack ? 'true' : 'false');
    btn.textContent = state.postcardBack ? '翻回花笺正面 ↻' : '翻看花笺背面 ↻';
  }

  const studio = createVitrineStudio({
    state,
    getActiveItem,
    getSelectedFinish,
    getUnlockedWonders,
    getLiveShichenState,
    getCanvasWrap: () => dom.canvasWrap ?? null,
    getStageCol: () => dom.stageCol ?? null,
    getLightBtn: () => dom.lightBtn ?? null,
    setLoaderState,
    hideLoader,
    syncAutoRotateUI,
    syncExplodeButtonInPlace,
    syncFlipButtonInPlace,
    playUiFoley,
    onDisposeExternal: () => {
      if (intersectionObserver) {
        intersectionObserver.disconnect();
        intersectionObserver = null;
      }
    },
  });

  function renderContextualActions(item: FigurineItem): void {
    if (!dom.contextActions) return;
    if (item.kind === 'postcard') {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-primary" data-ctx="shichen">落印定制此刻《武当云海时辰笺》 ↗</button>
        <button type="button" class="fig-cta-secondary" data-ctx="flip" aria-pressed="${state.postcardBack ? 'true' : 'false'}">${state.postcardBack ? '翻回花笺正面 ↻' : '翻看花笺背面 ↻'}</button>
      `;
    } else if (item.camera?.explodable) {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-secondary${state.exploded ? ' is-explode' : ''}" data-ctx="explode" aria-pressed="${state.exploded ? 'true' : 'false'}">${state.exploded ? '复位十二梁榫卯' : '拆解十二梁榫卯结构'}</button>
      `;
    } else {
      dom.contextActions.innerHTML = `
        <span class="fig-context-cue sans">拖拽左侧展台 360° 细赏肌理 · 切换上方涂装实时映照</span>
      `;
    }
  }

  function resolveItemAltitude(item: FigurineItem, finish: FigurineFinish | undefined): number {
    if (item.kind === 'postcard' && finish?.id) {
      const m = V7_MOTIFS.find((it) => it.id === finish.id);
      if (m?.alt) return m.alt;
    }
    return item.altitudeM;
  }

  function renderFinishGrid(item: FigurineItem, activeFinish: FigurineFinish | undefined): void {
    if (!dom.finishGrid || typeof document === 'undefined') return;
    dom.finishGrid.classList.toggle('is-four', item.finishes.length >= 4);
    dom.finishGrid.textContent = '';
    for (const f of item.finishes) {
      const sw = sanitizeHex(f.swatch, '#444444');
      const ac = sanitizeHex(f.accent, '#D4AF6A');
      const selected = f.id === activeFinish?.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fig-finish-btn${selected ? ' is-selected' : ''}`;
      btn.dataset.finish = f.id;
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');

      const swatch = document.createElement('span');
      swatch.className = 'fig-swatch';
      swatch.style.background = `linear-gradient(135deg, ${sw} 55%, ${ac} 100%)`;

      const nameEl = document.createElement('span');
      nameEl.textContent = f.name;

      btn.append(swatch, nameEl);
      dom.finishGrid.appendChild(btn);
    }
  }

  function renderActiveItemUI({
    finishOnly = false,
  }: { readonly finishOnly?: boolean } = {}): void {
    const item = getActiveItem();
    if (!item || !state.catalog) return;
    const finish = getSelectedFinish(item);
    const activeAltM = resolveItemAltitude(item, finish);
    const unlockedList = getUnlockedWonders() || [];
    const wonderUnlocked = Boolean(item.wonderId && unlockedList.includes(item.wonderId));

    // In-place update when only changing finish on the same exhibit (preserves keyboard focus!)
    if (finishOnly && lastRenderedItemId === item.id) {
      if (dom.finishName) dom.finishName.textContent = finish?.name ?? '';
      if (dom.finishDesc) dom.finishDesc.textContent = finish?.desc ?? '';
      if (dom.stageRealm) dom.stageRealm.textContent = item.realm;
      if (dom.altTag) dom.altTag.textContent = `ALT ${activeAltM}M`;
      dom.finishGrid?.querySelectorAll<HTMLButtonElement>('button[data-finish]').forEach((btn) => {
        const selected = btn.dataset.finish === finish?.id;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });
      return;
    }

    lastRenderedItemId = item.id;
    if (dom.sealBadge) dom.sealBadge.textContent = item.sealChar;
    if (dom.stageRealm) dom.stageRealm.textContent = item.realm;
    if (dom.stageNo) {
      dom.stageNo.textContent = `${item.no} / ${String(state.catalog.items.length).padStart(2, '0')}`;
    }

    if (dom.wonderBadge) {
      dom.wonderBadge.classList.toggle('is-unlocked', Boolean(wonderUnlocked && item.wonderGift));
    }
    if (wonderUnlocked && item.wonderGift && dom.wonderText) {
      dom.wonderText.textContent = item.wonderGift;
    }

    if (dom.badgeTag) dom.badgeTag.textContent = item.badge;
    if (dom.altTag) dom.altTag.textContent = `ALT ${activeAltM}M`;
    if (dom.title) dom.title.textContent = item.title;
    if (dom.subtitle) dom.subtitle.textContent = item.subtitle;
    if (dom.quote) dom.quote.textContent = item.quote;

    if (dom.finishGroupLabel) {
      dom.finishGroupLabel.textContent =
        item.kind === 'postcard' ? '实时切换四境漆金版式' : '实时切换 3D 涂装方案';
    }
    if (dom.finishName) dom.finishName.textContent = finish?.name ?? '';
    if (dom.finishDesc) dom.finishDesc.textContent = finish?.desc ?? '';
    renderFinishGrid(item, finish);

    if (dom.editionLedger) {
      dom.editionLedger.innerHTML = (item.editions ?? [])
        .map(
          (ed) => `
          <div class="fig-ed-entry">
            <div class="fig-ed-head">
              <span class="fig-ed-name">${escapeHtml(ed.name)}</span>
              <span class="fig-ed-tag sans">${escapeHtml(ed.tag ?? '企划版')}</span>
            </div>
            <span class="fig-ed-desc sans">${escapeHtml(ed.desc)}</span>
          </div>
        `,
        )
        .join('');
    }

    if (dom.specsList) {
      dom.specsList.innerHTML = `
        <div class="fig-spec-cell"><dt>尺寸规制</dt><dd>${escapeHtml(item.specs.size)}</dd></div>
        <div class="fig-spec-cell"><dt>主体材质</dt><dd>${escapeHtml(item.specs.material)}</dd></div>
        <div class="fig-spec-cell"><dt>展陈底座</dt><dd>${escapeHtml(item.specs.plinth)}</dd></div>
        <div class="fig-spec-cell"><dt>工艺说明</dt><dd>${escapeHtml(item.specs.craft)}</dd></div>
      `;
    }

    renderContextualActions(item);

    dom.shelfTabs?.forEach((btn, idx) => {
      const active = idx === state.activeIdx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    if (dom.vitrinePanel) {
      dom.vitrinePanel.setAttribute('aria-labelledby', `figTab-${state.activeIdx}`);
    }
  }

  function selectExhibit(
    idx: number,
    { focusTab = false }: { readonly focusTab?: boolean } = {},
  ): void {
    if (!state.catalog || !Number.isFinite(idx)) return;
    const total = state.catalog.items.length;
    const nextIdx = ((idx % total) + total) % total;
    if (nextIdx === state.activeIdx) {
      const existing = dom.shelfTabs?.[nextIdx];
      if (focusTab && existing) existing.focus();
      return;
    }
    state.activeIdx = nextIdx;
    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    studio.cancelFlipAnim();
    playUiFoley('qing');
    renderActiveItemUI();
    const tabEl = dom.shelfTabs?.[nextIdx];
    if (tabEl) {
      if (focusTab) tabEl.focus();
      try {
        tabEl.scrollIntoView({
          behavior: isReducedMotion() ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      } catch {
        // Ignore scrollIntoView errors in virtual DOMs.
      }
    }
    if (!studio.isStageInitialized()) studio.ensureStageReady();
    else studio.loadModelForActiveItem();
  }

  function buildShellDOM(catalog: FigurineCatalog): void {
    if (!mountEl) return;
    mountEl.innerHTML = `
      <div class="fig-shop-head">
        <div>
          <p class="fig-shop-kicker sans">衍生展藏 · 把武当带回案头</p>
          <h3>${escapeHtml(catalog.atelierTitle)}</h3>
          <p class="fig-shop-sub sans">${escapeHtml(catalog.atelierSubtitle)}</p>
        </div>
        <div class="fig-head-colophon sans">
          <strong>武当造物 · 五品</strong>
          <span>实体量产由武当文旅官方统筹</span>
        </div>
      </div>

      <div class="fig-shelf-rail" id="figShelfRail" role="tablist" aria-label="切换五件武当文创 3D 展品">
        ${catalog.items
          .map((it, idx) => {
            const shortTitle = (it.title.split('·')[0] ?? it.title).trim();
            const shortBadge = (it.badge.split('·')[0] ?? it.badge).trim();
            return `
          <button type="button" class="fig-shelf-tab${idx === 0 ? ' is-active' : ''}" id="figTab-${idx}" role="tab" aria-selected="${idx === 0}" aria-controls="figVitrinePanel" tabindex="${idx === 0 ? '0' : '-1'}" data-item-idx="${idx}">
            <span class="fig-shelf-top sans">
              <span>${escapeHtml(it.no)}</span>
              <span class="fig-shelf-seal">${escapeHtml(it.sealChar)}</span>
            </span>
            <span class="fig-shelf-name">${escapeHtml(shortTitle)}</span>
            <span class="fig-shelf-meta sans">${escapeHtml(shortBadge)}</span>
          </button>
        `;
          })
          .join('')}
      </div>

      <div class="fig-vitrine-grid" id="figVitrinePanel" role="tabpanel" aria-labelledby="figTab-0">
        <div class="fig-stage-col" id="figStageCol">
          <div class="fig-stage-viewport">
            <div class="fig-stage-top">
              <div class="fig-stage-stamp">
                <span class="fig-seal-badge" id="figSealBadge">玄</span>
                <div class="fig-stage-meta sans">
                  <span class="fig-stage-realm" id="figStageRealm">第四境 · 天柱峰金顶</span>
                  <span class="fig-stage-no" id="figStageNo">01 / 05</span>
                </div>
              </div>
              <div class="fig-stage-top-right">
                <div class="fig-wonder-badge sans" id="figWonderBadge">
                  <span class="fig-wonder-dot" aria-hidden="true"></span>
                  <span id="figWonderText"></span>
                </div>
              </div>
            </div>

            <div class="fig-canvas-wrap" id="figCanvasWrap">
              <div class="fig-loader-veil sans" id="figLoaderVeil">
                <div class="fig-loader-ring" id="figLoaderRing" aria-hidden="true"></div>
                <span id="figLoaderText">正在点亮武当造物展台……</span>
                <button type="button" class="fig-retry-btn" id="figRetryBtn">重试加载</button>
              </div>
            </div>
          </div>

          <div class="fig-stage-bar">
            <div class="fig-stage-controls">
              <button type="button" class="fig-ctrl-btn" id="figAutoRotBtn" aria-pressed="true">缓转 · 开</button>
              <button type="button" class="fig-ctrl-btn" id="figLightBtn" aria-pressed="false">暖金光</button>
              <button type="button" class="fig-ctrl-btn fig-ctrl-icon" id="figZoomInBtn" aria-label="拉近视角">+</button>
              <button type="button" class="fig-ctrl-btn fig-ctrl-icon" id="figZoomOutBtn" aria-label="拉远视角">−</button>
              <button type="button" class="fig-ctrl-btn" id="figResetBtn">复位</button>
            </div>
            <span class="fig-stage-hint sans">拖拽 360° 细赏 · Ctrl / ⌘ + 滚轮缩放</span>
          </div>
        </div>

        <div class="fig-info-col">
          <div class="fig-info-primary">
            <div class="fig-info-header">
              <div class="fig-badge-row sans">
                <span class="fig-badge-tag" id="figBadgeTag"></span>
                <span class="fig-alt-tag" id="figAltTag"></span>
              </div>
              <h4 class="fig-title" id="figTitle"></h4>
              <p class="fig-subtitle sans" id="figSubtitle"></p>
            </div>

            <p class="fig-quote" id="figQuote"></p>

            <div class="fig-group">
              <div class="fig-group-label sans">
                <span id="figFinishGroupLabel">实时切换 3D 涂装方案</span>
                <em id="figFinishName"></em>
              </div>
              <div class="fig-finish-grid" id="figFinishGrid"></div>
              <p class="fig-finish-desc sans" id="figFinishDesc"></p>
            </div>

            <div class="fig-context-actions" id="figContextActions"></div>
          </div>

          <div class="fig-curatorial-foot">
            <details class="fig-specs-drawer" id="figSpecsDrawer">
              <summary class="fig-specs-summary sans">
                <span>工艺规制与企划说明</span>
                <span class="fig-specs-arrow" aria-hidden="true">↓</span>
              </summary>
              <div class="fig-specs-body">
                <dl class="fig-specs-list sans" id="figSpecsList"></dl>
                <div class="fig-edition-block">
                  <div class="fig-group-label sans">
                    <span>策展形制规划</span>
                    <em>概念设想</em>
                  </div>
                  <div class="fig-edition-ledger" id="figEditionLedger"></div>
                </div>
              </div>
            </details>
            <p class="fig-colophon-official sans">${escapeHtml(catalog.officialChannelNote)}</p>
          </div>
        </div>
      </div>
    `;

    dom.shelfRail = mountEl.querySelector<HTMLElement>('#figShelfRail');
    dom.vitrinePanel = mountEl.querySelector<HTMLElement>('#figVitrinePanel');
    dom.stageCol = mountEl.querySelector<HTMLElement>('#figStageCol');
    dom.canvasWrap = mountEl.querySelector<HTMLElement>('#figCanvasWrap');
    dom.loaderVeil = mountEl.querySelector<HTMLElement>('#figLoaderVeil');
    dom.loaderRing = mountEl.querySelector<HTMLElement>('#figLoaderRing');
    dom.loaderText = mountEl.querySelector<HTMLElement>('#figLoaderText');
    dom.retryBtn = mountEl.querySelector<HTMLButtonElement>('#figRetryBtn');
    dom.sealBadge = mountEl.querySelector<HTMLElement>('#figSealBadge');
    dom.stageRealm = mountEl.querySelector<HTMLElement>('#figStageRealm');
    dom.stageNo = mountEl.querySelector<HTMLElement>('#figStageNo');
    dom.wonderBadge = mountEl.querySelector<HTMLElement>('#figWonderBadge');
    dom.wonderText = mountEl.querySelector<HTMLElement>('#figWonderText');
    dom.autoRotBtn = mountEl.querySelector<HTMLButtonElement>('#figAutoRotBtn');
    dom.lightBtn = mountEl.querySelector<HTMLButtonElement>('#figLightBtn');
    dom.zoomInBtn = mountEl.querySelector<HTMLButtonElement>('#figZoomInBtn');
    dom.zoomOutBtn = mountEl.querySelector<HTMLButtonElement>('#figZoomOutBtn');
    dom.resetBtn = mountEl.querySelector<HTMLButtonElement>('#figResetBtn');
    dom.badgeTag = mountEl.querySelector<HTMLElement>('#figBadgeTag');
    dom.altTag = mountEl.querySelector<HTMLElement>('#figAltTag');
    dom.title = mountEl.querySelector<HTMLElement>('#figTitle');
    dom.subtitle = mountEl.querySelector<HTMLElement>('#figSubtitle');
    dom.quote = mountEl.querySelector<HTMLElement>('#figQuote');
    dom.finishGroupLabel = mountEl.querySelector<HTMLElement>('#figFinishGroupLabel');
    dom.finishName = mountEl.querySelector<HTMLElement>('#figFinishName');
    dom.finishGrid = mountEl.querySelector<HTMLElement>('#figFinishGrid');
    dom.finishDesc = mountEl.querySelector<HTMLElement>('#figFinishDesc');
    dom.editionLedger = mountEl.querySelector<HTMLElement>('#figEditionLedger');
    dom.specsList = mountEl.querySelector<HTMLElement>('#figSpecsList');
    dom.contextActions = mountEl.querySelector<HTMLElement>('#figContextActions');
    dom.shelfTabs = Array.from(mountEl.querySelectorAll<HTMLButtonElement>('.fig-shelf-tab'));

    syncAutoRotateUI();

    dom.shelfTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        selectExhibit(Number(tab.dataset.itemIdx));
      });
    });

    // Full WAI-ARIA Tabs keyboard navigation
    dom.shelfRail?.addEventListener('keydown', (e) => {
      const total = dom.shelfTabs?.length ?? 0;
      if (!total) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(state.activeIdx + 1, { focusTab: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(state.activeIdx - 1, { focusTab: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(0, { focusTab: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(total - 1, { focusTab: true });
      }
    });

    dom.finishGrid?.addEventListener('click', (e) => {
      const target = e.target;
      const btn =
        target instanceof Element ? target.closest<HTMLButtonElement>('button[data-finish]') : null;
      if (!btn) return;
      const item = getActiveItem();
      const fid = btn.dataset.finish;
      if (!item || !fid) return;
      state.selectedFinishByItem[item.id] = fid;
      playUiFoley('finish');
      renderActiveItemUI({ finishOnly: true });
      studio.applyFinishToActiveModel(item, fid);
    });

    dom.autoRotBtn?.addEventListener('click', () => {
      state.autoRotate = !state.autoRotate;
      syncAutoRotateUI();
      studio.wakeLoop();
    });

    dom.lightBtn?.addEventListener('click', () => {
      state.lightMode = state.lightMode === 'warm' ? 'cool' : 'warm';
      studio.applyStudioLighting();
    });

    dom.zoomInBtn?.addEventListener('click', () => studio.zoomBy(-0.14));
    dom.zoomOutBtn?.addEventListener('click', () => studio.zoomBy(0.14));
    dom.resetBtn?.addEventListener('click', () => studio.resetView());
    dom.retryBtn?.addEventListener('click', () => studio.loadModelForActiveItem());

    dom.contextActions?.addEventListener('click', (e) => {
      const target = e.target;
      const btn =
        target instanceof Element ? target.closest<HTMLButtonElement>('button[data-ctx]') : null;
      if (!btn) return;
      const item = getActiveItem();
      if (btn.dataset.ctx === 'shichen' && typeof onOpenShichenModal === 'function') {
        const selectedMotifId = item?.kind === 'postcard' ? getSelectedFinish(item)?.id : undefined;
        onOpenShichenModal({ motifId: selectedMotifId });
      } else if (btn.dataset.ctx === 'flip') {
        studio.togglePostcardFlip();
      } else if (btn.dataset.ctx === 'explode') {
        studio.toggleTwelveBeamsExplode();
      }
    });

    renderActiveItemUI();

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const nextInView = Boolean(entries[0]?.isIntersecting);
          const entered = nextInView && !state.inView;
          state.inView = nextInView;
          if (state.inView) {
            studio.ensureStageReady();
            if (entered && state.loaded) refreshWonders();
            studio.wakeLoop();
          } else {
            studio.stopLoop();
          }
        },
        { rootMargin: '240px 0px', threshold: 0.01 },
      );
      intersectionObserver.observe(mountEl);
      // Immediate viewport check so jumping straight to #epiShopSection lights up the 3D stage without waiting for IO delivery
      try {
        const r = mountEl.getBoundingClientRect();
        const winH = typeof window !== 'undefined' ? window.innerHeight : 900;
        if ((r.width > 0 || r.height > 0) && r.top < winH + 240 && r.bottom > -240) {
          state.inView = true;
          studio.ensureStageReady();
          studio.wakeLoop();
        }
      } catch {
        // Ignore bounding rect checks in synthetic DOMs.
      }
    } else {
      state.inView = true;
      studio.ensureStageReady();
      studio.wakeLoop();
    }
  }

  function renderCatalogFallback(): void {
    if (!mountEl) return;
    mountEl.innerHTML = `
      <div class="fig-catalog-fallback sans">
        <span>武当造物 3D 文创展馆目录暂未载入，请检查网络后重试。</span>
        <button type="button" class="fig-cta-secondary" id="figCatalogRetryBtn">重新载入展馆</button>
      </div>
    `;
    const btn = mountEl.querySelector<HTMLButtonElement>('#figCatalogRetryBtn');
    if (btn) btn.addEventListener('click', () => void bootCatalog(), { once: true });
  }

  async function bootCatalog(): Promise<void> {
    if (state.disposed) return;
    try {
      const res = await fetchFn('/data/wudang-figurines.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FigurineCatalog;
      if (state.disposed) return;
      if (!data || !Array.isArray(data.items) || !data.items.length) {
        throw new Error('Empty catalog');
      }
      state.catalog = data;
      state.loaded = true;
      buildShellDOM(data);
      if (pendingScrollToShop) {
        pendingScrollToShop = false;
        scrollToShop();
      }
    } catch {
      if (state.disposed) return;
      state.loaded = false;
      renderCatalogFallback();
    }
  }

  void bootCatalog();

  function refreshWonders(): void {
    if (!state.loaded) return;
    const item = getActiveItem();
    if (!item) return;
    const unlockedList = getUnlockedWonders() || [];
    const wonderUnlocked = Boolean(item.wonderId && unlockedList.includes(item.wonderId));
    if (dom.wonderBadge) {
      dom.wonderBadge.classList.toggle('is-unlocked', Boolean(wonderUnlocked && item.wonderGift));
    }
    if (wonderUnlocked && item.wonderGift && dom.wonderText) {
      dom.wonderText.textContent = item.wonderGift;
    }
    studio.repaintPostcardIfActive();
  }

  function scrollToShop(): void {
    if (!mountEl) return;
    if (!state.loaded) {
      pendingScrollToShop = true;
      return;
    }
    studio.ensureStageReady();
    try {
      mountEl.scrollIntoView({
        behavior: isReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    } catch {
      // Ignore scrollIntoView errors in virtual DOMs.
    }
  }

  function dispose(): void {
    studio.dispose();
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
  }

  return {
    scrollToShop,
    refreshWonders,
    wakeLoop: () => studio.wakeLoop(),
    getState: () => ({
      loaded: state.loaded,
      activeId: getActiveItem()?.id ?? null,
      exploded: state.exploded,
      postcardBack: state.postcardBack,
    }),
    dispose,
  };
}
