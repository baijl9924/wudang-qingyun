/**
 * Shichen Postcard & Wallpaper PNG Export Controller
 */

import {
  getRequiredExportArtworks,
  getShichenMissingAssetHint,
  snapshotShichenConfig,
  waitForShichenExportAssets,
} from './shichen-data';
import { renderShichenExport } from './postcard-renderer';
import type {
  ShichenExportController,
  ShichenExportControllerOptions,
  ShichenExportFormat,
  ShichenExportMeta,
  ShichenExportResult,
  ShichenExportWaiter,
  ShichenRetrySnapshot,
} from './types';

function safeRevokeObjectUrl(url: string): void {
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch (_) {
      // Ignore cleanup errors on already-revoked object URLs.
    }
  }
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
  timeoutMs = 6000,
}: ShichenExportControllerOptions = {}): ShichenExportController {
  let inFlight = false;
  let token = 0;
  let waitCancel: (() => void) | null = null;
  let retrySnapshot: ShichenRetrySnapshot | null = null;
  let lastExportMeta: ShichenExportMeta | null = null;

  function cancel({ clearSnapshot = false }: { readonly clearSnapshot?: boolean } = {}): void {
    token += 1;
    inFlight = false;
    if (waitCancel) {
      try {
        waitCancel();
      } catch (_) {
        // Ignore cancellation cleanup errors.
      }
      waitCancel = null;
    }
    if (clearSnapshot) retrySnapshot = null;
  }

  function exportShichen(format: ShichenExportFormat = 'postcard'): ShichenExportMeta | null {
    if (inFlight) return lastExportMeta;
    inFlight = true;
    const myToken = ++token;
    ensureArtworksPreloaded();
    const cfg = getActiveConfig?.() ?? ensureActiveConfig?.();
    if (!cfg) {
      inFlight = false;
      return lastExportMeta;
    }

    const curMotifId = cfg.motif?.id ?? cfg.edition?.id ?? null;
    const curStampId = cfg.stampId ?? cfg.motif?.stampId ?? cfg.edition?.stampId ?? null;
    const curSealChar = cfg.sealChar ?? null;
    const curSourceTs = cfg.sealTimestampMs ?? null;
    const sameRetryCard =
      retrySnapshot !== null &&
      retrySnapshot.motifId === curMotifId &&
      retrySnapshot.stampId === curStampId &&
      retrySnapshot.sealChar === curSealChar &&
      (curSourceTs !== null
        ? retrySnapshot.sourceSealTimestampMs === curSourceTs
        : retrySnapshot.sourceConfig === cfg);
    const snap = sameRetryCard && retrySnapshot ? retrySnapshot.config : snapshotShichenConfig(cfg);
    const forceRetry = Boolean(sameRetryCard && retrySnapshot?.needsForce);
    const { motifUrl, stampUrl } = getRequiredExportArtworks(snap, format);

    const commitExport = () => {
      if (myToken !== token) return;
      let res: ShichenExportResult | null = null;
      const failExport = () => {
        if (myToken !== token) return;
        inFlight = false;
        if (res?.canvas) {
          res.canvas.width = 0;
          res.canvas.height = 0;
        }
        setHint('成图封缄受阻，请稍后重试');
      };

      try {
        res = renderExport(snap, format, { includeDataUrl: false });
        const exported = res;
        const label =
          format === 'wallpaper' ? '9:16 鎏金锁屏壁纸（1080×1920）' : '双面典藏明信片（1200×1600）';
        const isInAppWebView =
          typeof navigator !== 'undefined' &&
          /MicroMessenger|MQQBrowser|Weibo/i.test(navigator.userAgent || '');
        const meta: ShichenExportMeta = {
          format,
          width: exported.width,
          height: exported.height,
          filename: exported.filename,
          fingerprintHex: exported.fingerprintHex,
          dataUrlLength: 0,
        };

        const deliverUrl = (url: string, isObjectUrl: boolean) => {
          if (myToken !== token) {
            if (isObjectUrl) safeRevokeObjectUrl(url);
            return;
          }
          inFlight = false;
          lastExportMeta = meta;
          if (!(
            format === 'wallpaper' &&
            sameRetryCard &&
            retrySnapshot &&
            retrySnapshot.failedFormat === 'postcard'
          )) {
            retrySnapshot = null;
          }
          if (isInAppWebView) {
            openSavePreview(url, label, exported.fingerprintHex, isObjectUrl);
            setHint(`请长按弹出成图保存至相册 · 唯一时辰印记 #${exported.fingerprintHex}`);
            return;
          }
          let anchor: HTMLAnchorElement | null = null;
          try {
            anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = exported.filename;
            document.body.appendChild(anchor);
            anchor.click();
          } catch (_) {
            openSavePreview(url, label, exported.fingerprintHex, isObjectUrl);
            setHint(`请长按弹出成图保存至相册 · 唯一时辰印记 #${exported.fingerprintHex}`);
            return;
          } finally {
            try {
              if (anchor) {
                if (typeof anchor.remove === 'function') anchor.remove();
                else document.body?.removeChild?.(anchor);
              }
            } catch (_) {
              // Ignore anchor cleanup errors.
            }
          }
          if (isObjectUrl) {
            setTimeout(() => safeRevokeObjectUrl(url), 15000);
          }
          setHint(`已保存 ${label} · 唯一时辰印记 #${exported.fingerprintHex}`);
        };

        if (
          exported.canvas &&
          typeof exported.canvas.toBlob === 'function' &&
          typeof URL !== 'undefined' &&
          typeof URL.createObjectURL === 'function'
        ) {
          setHint(`正在封缄高清成图（${label}）……`);
          exported.canvas.toBlob((blob) => {
            try {
              if (myToken !== token) {
                exported.canvas.width = 0;
                exported.canvas.height = 0;
                return;
              }
              if (blob) {
                meta.blobSize = blob.size;
                deliverUrl(URL.createObjectURL(blob), true);
              } else {
                const fallbackUrl = exported.canvas.toDataURL?.('image/png') ?? '';
                meta.dataUrlLength = fallbackUrl.length;
                deliverUrl(fallbackUrl, false);
              }
              exported.canvas.width = 0;
              exported.canvas.height = 0;
            } catch (_) {
              failExport();
            }
          }, 'image/png');
        } else if (exported.canvas) {
          const dataUrl = exported.canvas.toDataURL?.('image/png') ?? '';
          meta.dataUrlLength = dataUrl.length;
          deliverUrl(dataUrl, false);
          exported.canvas.width = 0;
          exported.canvas.height = 0;
        } else {
          inFlight = false;
        }
      } catch (_) {
        failExport();
      }
    };

    let waiter: ShichenExportWaiter | null = null;
    try {
      waiter = waitForAssets({
        motifUrl,
        stampUrl,
        forceRetry,
        timeoutMs,
        isStale: () => myToken !== token,
      });
    } catch (_) {
      if (myToken === token) {
        inFlight = false;
        waitCancel = null;
        setHint('成图封缄受阻，请稍后重试');
      }
      return lastExportMeta;
    }

    waitCancel = waiter?.cancel ?? null;
    if (waiter?.needsWait) {
      setHint(
        waiter.waitKind === 'font' ? '正在加载武当字库……' : '正在准备高清底图与字库，请稍候……',
      );
    } else {
      waitCancel = null;
      commitExport();
      return lastExportMeta;
    }

    Promise.resolve(waiter.promise)
      .then((status) => {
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
            needsForce: true,
          };
          if (waiter?.waitKind === 'image' && (!status?.missingMotif || !status?.missingStamp)) {
            try {
              onAssetsReady?.({
                motifReady: !status?.missingMotif,
                stampReady: !status?.missingStamp,
              });
            } catch (_) {
              // Ignore caller redraw errors.
            }
          }
          setHint(
            getShichenMissingAssetHint(
              Boolean(status?.missingMotif),
              Boolean(status?.missingStamp),
            ) || '成图封缄受阻，请稍后重试',
          );
          return;
        }
        if (waiter?.waitKind === 'image') {
          try {
            onAssetsReady?.({ motifReady: true, stampReady: format !== 'wallpaper' });
          } catch (_) {
            // Ignore caller redraw errors.
          }
        }
        commitExport();
      })
      .catch(() => {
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
    getLastExportMeta: () => lastExportMeta,
  };
}
