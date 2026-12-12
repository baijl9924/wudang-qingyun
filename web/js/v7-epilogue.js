/**
 * Wudang V7 Epilogue & 「武当云海时辰笺」 Orchestrator
 *
 * Editorial Xuan-Paper (#F6F1E7) + Ink (#141920) + Cinnabar (#8C2D23) + Gold (#D4AF6A)
 * Exported API Contract:
 *   export function initV7Epilogue({ onReturnTo3D, onReturnToGate, onToggleAudio, onPlayBell, onSealChargeChange, getBehaviorStats, captureLive3DSnapshot } = {})
 *   -> { setSummitTriggerVisible(v), openShichenModal(opts), closeShichenModal(), scrollToEpilogue(), exportShichen(format), ensureEpiloguePreloaded(), getState() }
 */

import { preloadShichenArtworks } from './v7-shichen-card.js?v=17';
import { trapDialogFocus } from './epilogue/epilogue-data.js?v=2';
import { createSealAndModalController } from './epilogue/seal-ritual.js?v=2';
import { createAtlasAndRoutesController } from './epilogue/atlas-and-routes.js?v=2';

export function initV7Epilogue({
  onReturnTo3D = () => {},
  onReturnToGate = null,
  onToggleAudio = null,
  onPlayBell = () => {},
  onSealChargeChange = null,
  getBehaviorStats = () => ({}),
  captureLive3DSnapshot = null
} = {}) {
  void captureLive3DSnapshot;

  const $ = (id) => document.getElementById(id);
  const epilogueEl = $('epilogueSection');
  const epiGotoShopBtn = $('epiGotoShopBtn');
  const epiTopShopBtn = $('epiTopShopBtn');
  const epiFinShopBtn = $('epiFinShopBtn');
  const epiOpenShichenBtn = $('epiOpenShichenBtn');
  const epiReturn3DBtn = $('epiReturn3DBtn');
  const epiTopShichenBtn = $('epiTopShichenBtn');
  const epiTopReturnBtn = $('epiTopReturnBtn');
  const epiAudioBtn = $('epiAudioBtn');
  const epiFinShichenBtn = $('epiFinShichenBtn');
  const epiFinGateBtn = $('epiFinGateBtn');

  // Lazily preloads Shichen postcard artworks ONLY on Act 4 summit trigger or modal/export open
  let shichenArtworksPreloaded = false;
  function ensureArtworksPreloaded() {
    if (shichenArtworksPreloaded) return;
    shichenArtworksPreloaded = true;
    preloadShichenArtworks();
  }

  let sealModal = null;
  let atlasRoutes = null;

  function getState() {
    const ritualState = sealModal ? sealModal.getRitualAndModalState() : {};
    const atlasState = atlasRoutes ? atlasRoutes.getAtlasAndRoutesState() : {};
    return {
      triggerVisible: ritualState.triggerVisible ?? false,
      modalOpen: ritualState.modalOpen ?? false,
      holdPhase: ritualState.holdPhase ?? 'idle',
      holdProgress: ritualState.holdProgress ?? 0,
      holdDurationMs: ritualState.holdDurationMs ?? 1200,
      shopState: atlasState.shopState ?? null,
      isCardBack: ritualState.isCardBack ?? false,
      cardRotY: ritualState.cardRotY ?? 0,
      cardRotX: ritualState.cardRotX ?? 0,
      cardTargetRotY: ritualState.cardTargetRotY ?? 0,
      cardDragging: ritualState.cardDragging ?? false,
      cardEntranceActive: ritualState.cardEntranceActive ?? false,
      cardIdleBlend: ritualState.cardIdleBlend ?? 0,
      dataLoaded: atlasState.dataLoaded ?? false,
      atlasTotal: atlasState.atlasTotal ?? 0,
      atlasRendered: atlasState.atlasRendered ?? 0,
      activeAtlasIdx: atlasState.activeAtlasIdx ?? 0,
      routesCount: atlasState.routesCount ?? 0,
      motifId: ritualState.motifId ?? null,
      sealChar: ritualState.sealChar ?? null,
      daoistCode: ritualState.daoistCode ?? null,
      memoryLine: ritualState.memoryLine ?? null,
      lastExport: ritualState.lastExport ?? null
    };
  }

  const triggerOpenShichen = (opts = {}) => {
    try { onPlayBell(); } catch (_) {}
    sealModal.openShichenModal({
      pressX: 0.5,
      pressY: 0.48,
      motifId: opts && typeof opts.motifId === 'string' ? opts.motifId : undefined
    });
  };

  sealModal = createSealAndModalController({
    onPlayBell,
    onSealChargeChange,
    getBehaviorStats,
    ensureArtworksPreloaded,
    isLightboxOpen: () => Boolean(atlasRoutes && atlasRoutes.isLightboxOpen()),
    onModalClosed: () => { if (atlasRoutes) { atlasRoutes.refreshShopWonders(); atlasRoutes.wakeShopLoop(); } },
    getFullState: getState
  });

  atlasRoutes = createAtlasAndRoutesController({
    getBehaviorStats,
    onOpenShichenModal: triggerOpenShichen,
    isModalOpen: () => Boolean(sealModal && sealModal.isModalOpen()),
    getLiveShichenState: () => sealModal.getLiveShichenState?.() || null
  });

  // Unified keyboard accessibility & shortcuts across save sheet, lightbox, modal & 3D gallery
  window.addEventListener('keydown', (e) => {
    const saveOpen = sealModal.isSaveSheetOpen();
    const lbOpen = atlasRoutes.isLightboxOpen();
    const modalOpen = sealModal.isModalOpen();

    if (e.key === 'Tab') {
      if (saveOpen) { trapDialogFocus(sealModal.getSaveSheetEl(), e); return; }
      if (lbOpen) { trapDialogFocus(atlasRoutes.getLightboxEl(), e); return; }
      if (modalOpen) { trapDialogFocus(sealModal.getModalEl(), e); return; }
    }
    if (e.key === 'Escape') {
      if (saveOpen) sealModal.closeSavePreview();
      else if (lbOpen) atlasRoutes.closeLightbox();
      else if (modalOpen) sealModal.closeShichenModal();
    } else if (modalOpen && e.code === 'Space') {
      const ae = typeof document !== 'undefined' ? document.activeElement : null;
      const onInteractive = ae && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
      if (!onInteractive) {
        e.preventDefault();
        sealModal.flipCardByStep(1, true);
      }
    } else if (modalOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      sealModal.flipCardByStep(e.key === 'ArrowRight' ? 1 : -1, true);
    } else if (lbOpen) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); atlasRoutes.openLightbox(atlasRoutes.getLightboxIdx() - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); atlasRoutes.openLightbox(atlasRoutes.getLightboxIdx() + 1); }
    } else if (
      document.body.classList.contains('in-epilogue')
      && !modalOpen
      && !e.defaultPrevented
      && e.target !== atlasRoutes.getRulerEl()
      && !(e.target && e.target.closest && e.target.closest('#epiShopSection, [role="tablist"], [role="slider"], input, textarea, select'))
      && atlasRoutes.hasAtlasItems()
    ) {
      if (e.key === 'ArrowLeft') atlasRoutes.stepGallery(-1);
      else if (e.key === 'ArrowRight') atlasRoutes.stepGallery(1);
    }
  });

  function scrollToEpilogue() {
    atlasRoutes.ensureEpilogueDataLoaded();
    atlasRoutes.ensureFigurineShopMounted();
    if (!epilogueEl) return;
    sealModal.closeShichenModal();
    atlasRoutes.refreshShopWonders();
    const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    epilogueEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  // Explicit manual preload entry point (not invoked automatically on cold Hero load)
  function ensureEpiloguePreloaded() {
    ensureArtworksPreloaded();
    atlasRoutes.ensureEpilogueDataLoaded();
    atlasRoutes.ensureFigurineShopMounted();
  }

  if (epiOpenShichenBtn) epiOpenShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiTopShichenBtn) epiTopShichenBtn.addEventListener('click', triggerOpenShichen);
  if (epiFinShichenBtn) epiFinShichenBtn.addEventListener('click', triggerOpenShichen);

  const triggerGotoShop = () => { atlasRoutes.gotoShop(); };
  if (epiGotoShopBtn) epiGotoShopBtn.addEventListener('click', triggerGotoShop);
  if (epiTopShopBtn) epiTopShopBtn.addEventListener('click', triggerGotoShop);
  if (epiFinShopBtn) epiFinShopBtn.addEventListener('click', triggerGotoShop);

  const triggerReturn3D = () => { try { onReturnTo3D(); } catch (_) {} };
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

  return {
    setSummitTriggerVisible: sealModal.setSummitTriggerVisible,
    openShichenModal: sealModal.openShichenModal,
    closeShichenModal: sealModal.closeShichenModal,
    scrollToEpilogue,
    exportShichen: sealModal.exportShichen,
    ensureEpiloguePreloaded,
    getState
  };
}
