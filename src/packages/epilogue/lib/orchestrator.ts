/**
 * Wudang Epilogue Atelier Orchestrator (`mountEpilogueAtelier`)
 * Coordinates the 1.2s Gather-Qi Seal Ritual, 3D Shichen Postcard Modal,
 * 34-View Perspective Gallery, 5-Volume Travel Routes Accordion, and Lazy 3D Cultural Vitrine.
 */

import { wudangAudio } from '../../audio';
import { preloadShichenArtworks } from '../../shichen';
import { createAtlasAndRoutesController } from './atlas-and-routes';
import { isReducedMotion, trapDialogFocus } from './dom-security';
import { createSealAndModalController } from './seal-ritual';
import type {
  EpilogueAtelierController,
  EpilogueMountOptions,
  EpilogueState,
  OpenShichenModalOptions,
} from './types';

export function mountEpilogueAtelier({
  onReturnTo3D = () => {},
  onReturnToGate = null,
  onToggleAudio = null,
  onPlayBell = () => {},
  onSealChargeChange = null,
  onModalOpened = null,
  onModalClosed = null,
  getBehaviorStats = () => ({}),
  captureLive3DSnapshot = null,
  audio = wudangAudio,
  fetchFn = globalThis.fetch,
}: EpilogueMountOptions = {}): EpilogueAtelierController {
  void captureLive3DSnapshot;

  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const epilogueEl = byId<HTMLElement>('epilogueSection');
  const epiGotoShopBtn = byId<HTMLButtonElement>('epiGotoShopBtn');
  const epiTopShopBtn = byId<HTMLButtonElement>('epiTopShopBtn');
  const epiTopRoutesBtn = byId<HTMLButtonElement>('epiTopRoutesBtn');
  const epiFinShopBtn = byId<HTMLButtonElement>('epiFinShopBtn');
  const epiOpenShichenBtn = byId<HTMLButtonElement>('epiOpenShichenBtn');
  const epiReturn3DBtn = byId<HTMLButtonElement>('epiReturn3DBtn');
  const epiTopShichenBtn = byId<HTMLButtonElement>('epiTopShichenBtn');
  const epiTopReturnBtn = byId<HTMLButtonElement>('epiTopReturnBtn');
  const epiAudioBtn = byId<HTMLButtonElement>('epiAudioBtn');
  const epiFinShichenBtn = byId<HTMLButtonElement>('epiFinShichenBtn');
  const epiFinGateBtn = byId<HTMLButtonElement>('epiFinGateBtn');

  let shichenArtworksPreloaded = false;
  function ensureArtworksPreloaded(): void {
    if (shichenArtworksPreloaded) return;
    shichenArtworksPreloaded = true;
    preloadShichenArtworks();
  }

  let disposed = false;

  const getState = (): EpilogueState => {
    const ritualState = sealModal.getRitualAndModalState();
    const atlasState = atlasRoutes.getAtlasAndRoutesState();
    return {
      triggerVisible: ritualState.triggerVisible,
      modalOpen: ritualState.modalOpen,
      holdPhase: ritualState.holdPhase,
      holdProgress: ritualState.holdProgress,
      holdDurationMs: ritualState.holdDurationMs,
      shopState: atlasState.shopState,
      isCardBack: ritualState.isCardBack,
      cardRotY: ritualState.cardRotY,
      cardRotX: ritualState.cardRotX,
      cardTargetRotY: ritualState.cardTargetRotY,
      cardDragging: ritualState.cardDragging,
      cardEntranceActive: ritualState.cardEntranceActive,
      cardIdleBlend: ritualState.cardIdleBlend,
      dataLoaded: atlasState.dataLoaded,
      atlasTotal: atlasState.atlasTotal,
      atlasRendered: atlasState.atlasRendered,
      activeAtlasIdx: atlasState.activeAtlasIdx,
      routesCount: atlasState.routesCount,
      motifId: ritualState.motifId,
      sealChar: ritualState.sealChar,
      daoistCode: ritualState.daoistCode,
      memoryLine: ritualState.memoryLine,
      lastExport: ritualState.lastExport,
    };
  };

  const triggerOpenShichen = (opts: OpenShichenModalOptions = {}): void => {
    try {
      onPlayBell();
    } catch {
      // Ignore bell callback errors.
    }
    sealModal.openShichenModal({
      pressX: 0.5,
      pressY: 0.48,
      motifId: typeof opts.motifId === 'string' ? opts.motifId : undefined,
    });
  };

  const sealModal = createSealAndModalController({
    audio,
    onPlayBell,
    onSealChargeChange,
    getBehaviorStats,
    ensureArtworksPreloaded,
    isLightboxOpen: () => atlasRoutes.isLightboxOpen(),
    onModalOpened,
    onModalClosed: (info) => {
      atlasRoutes.refreshShopWonders();
      atlasRoutes.wakeShopLoop();
      atlasRoutes.retryGalleryEntranceNudge();
      try {
        onModalClosed?.(info);
      } catch {
        // Ignore host callback errors after modal dismissal.
      }
    },
    getFullState: getState,
  });

  const atlasRoutes = createAtlasAndRoutesController({
    audio,
    fetchFn,
    getBehaviorStats,
    onOpenShichenModal: triggerOpenShichen,
    isModalOpen: () => sealModal.isModalOpen(),
    getLiveShichenState: () => sealModal.getLiveShichenState(),
  });

  const cleanups: Array<() => void> = [];
  const listen = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler);
    cleanups.push(() => target.removeEventListener(type, handler));
  };

  // Unified keyboard accessibility & shortcuts across save sheet, lightbox, modal & 3D gallery
  if (typeof window !== 'undefined') {
    listen(window, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (disposed) return;
      const saveOpen = sealModal.isSaveSheetOpen();
      const lbOpen = atlasRoutes.isLightboxOpen();
      const modalOpen = sealModal.isModalOpen();

      if (e.key === 'Tab') {
        if (saveOpen) {
          trapDialogFocus(sealModal.getSaveSheetEl(), e);
          return;
        }
        if (lbOpen) {
          trapDialogFocus(atlasRoutes.getLightboxEl(), e);
          return;
        }
        if (modalOpen) {
          trapDialogFocus(sealModal.getModalEl(), e);
          return;
        }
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
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          atlasRoutes.openLightbox(atlasRoutes.getLightboxIdx() - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          atlasRoutes.openLightbox(atlasRoutes.getLightboxIdx() + 1);
        }
      } else if (
        typeof document !== 'undefined' &&
        document.body.classList.contains('in-epilogue') &&
        !modalOpen &&
        !e.defaultPrevented &&
        e.target !== atlasRoutes.getRulerEl() &&
        !(
          e.target instanceof Element &&
          e.target.closest(
            '#epiShopSection, [role="tablist"], [role="slider"], input, textarea, select',
          )
        ) &&
        atlasRoutes.hasAtlasItems()
      ) {
        if (e.key === 'ArrowLeft') atlasRoutes.stepGallery(-1);
        else if (e.key === 'ArrowRight') atlasRoutes.stepGallery(1);
      }
    });
  }

  function scrollToEpilogue(): void {
    void atlasRoutes.ensureEpilogueDataLoaded();
    void atlasRoutes.ensureFigurineShopMounted();
    if (!epilogueEl) return;
    sealModal.closeShichenModal({ suppressCallback: true });
    atlasRoutes.refreshShopWonders();
    try {
      epilogueEl.scrollIntoView({
        behavior: isReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    } catch {
      // Ignore scrollIntoView errors in virtual DOMs.
    }
  }

  // Explicit manual preload entry point (not invoked automatically on cold Hero load)
  function ensureEpiloguePreloaded(): void {
    ensureArtworksPreloaded();
    void atlasRoutes.ensureEpilogueDataLoaded();
    void atlasRoutes.ensureFigurineShopMounted();
  }

  const handleOpenShichenClick = (): void => triggerOpenShichen();
  listen(epiOpenShichenBtn, 'click', handleOpenShichenClick);
  listen(epiTopShichenBtn, 'click', handleOpenShichenClick);
  listen(epiFinShichenBtn, 'click', handleOpenShichenClick);

  const triggerGotoShop = (): void => {
    void atlasRoutes.gotoShop();
  };
  listen(epiGotoShopBtn, 'click', triggerGotoShop);
  listen(epiTopShopBtn, 'click', triggerGotoShop);
  listen(epiFinShopBtn, 'click', triggerGotoShop);
  listen(epiTopRoutesBtn, 'click', () => {
    void atlasRoutes.gotoRoutes();
  });

  const triggerReturn3D = (): void => {
    try {
      onReturnTo3D();
    } catch {
      // Ignore navigation callback errors.
    }
  };
  listen(epiReturn3DBtn, 'click', triggerReturn3D);
  listen(epiTopReturnBtn, 'click', triggerReturn3D);

  if (epiFinGateBtn) {
    listen(epiFinGateBtn, 'click', () => {
      try {
        if (typeof onReturnToGate === 'function') onReturnToGate();
        else onReturnTo3D();
      } catch {
        // Ignore navigation callback errors.
      }
    });
  }
  if (epiAudioBtn && typeof onToggleAudio === 'function') {
    listen(epiAudioBtn, 'click', () => {
      try {
        onToggleAudio();
      } catch {
        // Ignore audio toggle callback errors.
      }
    });
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Ignore cleanup errors.
      }
    }
    cleanups.length = 0;
    sealModal.dispose();
    atlasRoutes.dispose();
  }

  return {
    setSummitTriggerVisible: sealModal.setSummitTriggerVisible,
    openShichenModal: (opts) => {
      sealModal.openShichenModal(opts);
      return getState();
    },
    closeShichenModal: () => sealModal.closeShichenModal(),
    scrollToEpilogue,
    gotoShop: async () => {
      await atlasRoutes.gotoShop();
    },
    gotoRoutes: async () => {
      await atlasRoutes.gotoRoutes();
    },
    exportShichen: sealModal.exportShichen,
    ensureEpiloguePreloaded,
    releaseVitrine: atlasRoutes.releaseFigurineShop,
    getState,
    dispose,
  };
}
