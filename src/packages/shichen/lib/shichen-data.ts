/**
 * Wudang Shichen Postcard — Curated Data, Palettes, Motifs, Stamps & Artwork Image Cache
 */

import type {
  CloudWonderId,
  CloudWonderMeta,
  LacquerPalette,
  LacquerPaletteId,
  PostcardStamp,
  ShichenConfig,
  ShichenExportArtworks,
  ShichenExportFormat,
  ShichenExportWaiter,
  ShichenMotif,
  ShichenWaitAssetsOptions,
  StampId,
} from './types';

export const CURATED_SEAL_CHARS = [
  '谦',
  '观',
  '泰',
  '丰',
  '道',
  '和',
  '安',
  '静',
  '福',
  '云',
  '山',
  '玄',
  '清',
  '明',
  '归',
  '松',
] as const;

export const CLOUD_WONDER_META: Readonly<Record<CloudWonderId, CloudWonderMeta>> = {
  taiji_cloud: { id: 'taiji_cloud', label: '太极拨云', short: '太极', color: '#1B4B58' },
  feishu_nanyan: { id: 'feishu_nanyan', label: '福鼠临崖', short: '福鼠', color: '#94281E' },
  xuanwu_summit: { id: 'xuanwu_summit', label: '玄武既济', short: '玄武', color: '#6A4B18' },
};

export const LACQUER_PALETTES: Readonly<Record<LacquerPaletteId, LacquerPalette>> = {
  crimson: {
    id: 'crimson',
    name: '宫墙朱红漆金',
    bgTop: '#7B241C',
    bgMid: '#5E1812',
    bgBot: '#3E0E0B',
    brocadeGold: 'rgba(235, 198, 122, 0.13)',
    trimColor: '#7B241C',
    accentColor: '#9E2F24',
    goldLight: '#FFF3CC',
    goldMid: '#DFB664',
    goldDeep: '#9B712A',
    backTint: '#F9F3E6',
    backTintBot: '#EFE4CE',
    qinglvPeak1: '#1E5258',
    qinglvPeak2: '#2E7268',
    qinglvPeak3: '#8A6B3F',
  },
  peacock: {
    id: 'peacock',
    name: '紫霄孔雀青釉',
    bgTop: '#174B58',
    bgMid: '#103641',
    bgBot: '#09222B',
    brocadeGold: 'rgba(228, 194, 124, 0.14)',
    trimColor: '#154754',
    accentColor: '#1D6272',
    goldLight: '#FFF3CE',
    goldMid: '#DCB566',
    goldDeep: '#936D2B',
    backTint: '#F4F6F1',
    backTintBot: '#E6ECE4',
    qinglvPeak1: '#194957',
    qinglvPeak2: '#2B6E6E',
    qinglvPeak3: '#6E7F5E',
  },
  emerald: {
    id: 'emerald',
    name: '松石青绿描金',
    bgTop: '#1D443C',
    bgMid: '#14322C',
    bgBot: '#0B1E1B',
    brocadeGold: 'rgba(232, 196, 120, 0.13)',
    trimColor: '#1B4038',
    accentColor: '#27594D',
    goldLight: '#FFF2C8',
    goldMid: '#DDB563',
    goldDeep: '#946C28',
    backTint: '#F8F4E9',
    backTintBot: '#EAE3D2',
    qinglvPeak1: '#1B4D46',
    qinglvPeak2: '#357463',
    qinglvPeak3: '#8F7648',
  },
  obsidian: {
    id: 'obsidian',
    name: '玄墨鎏金御笺',
    bgTop: '#1D2534',
    bgMid: '#131924',
    bgBot: '#0A0E16',
    brocadeGold: 'rgba(236, 198, 120, 0.14)',
    trimColor: '#18202E',
    accentColor: '#9E3125',
    goldLight: '#FFF5D4',
    goldMid: '#E3BA66',
    goldDeep: '#9C7228',
    backTint: '#F9F3E7',
    backTintBot: '#EDE2CC',
    qinglvPeak1: '#1E3C54',
    qinglvPeak2: '#2C646A',
    qinglvPeak3: '#9C783E',
  },
};

export const V7_MOTIFS: readonly [ShichenMotif, ShichenMotif, ShichenMotif, ShichenMotif] = [
  {
    id: 'taizipo_redwall',
    alt: 600,
    paletteId: 'crimson',
    stampId: 'jinding_gold',
    shortTitle: '九曲丹壁',
    title: '九曲丹壁 · 复真红墙',
    fullTitle: '九曲丹壁 · 复真红墙',
    verticalTitle: '九曲丹壁',
    verticalSub: '太子坡红墙翠瓦',
    leadSeal: '太和',
    eraYear: '明永乐建',
    place: '太子坡 · 复真观',
    placeTag: '太子坡 · 复真观',
    photoCredit: '实景摄影：liuzr99 · CC BY-SA 2.0',
    coords: '32°26\'45"N  111°03\'30"E',
    img: '/real_v7/photos/taizipo_a.webp',
    crop: [0.02, 0.06, 0.96, 0.9],
    hexChar: '谦',
    hexName: '地山谦',
    mountainTitle: '访古客',
    salutation: '见山有信',
    letter: '墙随孤脊九曲，木借一柱承重。昔年磨针回心处，今朝丹壁收山风。愿君行缓而志定。',
  },
  {
    id: 'zixiao_music',
    alt: 780,
    paletteId: 'peacock',
    stampId: 'zixiao_tiles',
    shortTitle: '紫霄福地',
    title: '紫霄福地 · 展旗崇台',
    fullTitle: '紫霄福地 · 展旗崇台',
    verticalTitle: '紫霄福地',
    verticalSub: '展旗峰重檐歇山',
    leadSeal: '清韵',
    eraYear: '皇家敕建',
    place: '紫霄宫 · 展旗峰',
    placeTag: '紫霄宫 · 展旗峰',
    photoCredit: '实景摄影：邓丽芬 · 武当山官方宣传图库',
    coords: '32°25\'36"N  111°01\'21"E',
    img: '/real_v7/official/zixiao_taichi_dawn.webp',
    crop: [0.04, 0.02, 0.92, 0.94],
    hexChar: '观',
    hexName: '风地观',
    mountainTitle: '问道客',
    salutation: '展信如晤',
    letter: '展旗峰前青瓦接云，三层石台托起六百年清寂。浮世多声，且留半日听松，听见自己。',
  },
  {
    id: 'nanyan_cliff',
    alt: 1050,
    paletteId: 'emerald',
    stampId: 'sunrise_wudang',
    shortTitle: '南岩云崖',
    title: '南岩云崖 · 独阳绝壁',
    fullTitle: '南岩云崖 · 独阳绝壁',
    verticalTitle: '南岩云崖',
    verticalSub: '三十六岩悬崖绝胜',
    leadSeal: '云崖',
    eraYear: '元代雕凿',
    place: '南岩宫 · 独阳岩',
    placeTag: '南岩宫 · 独阳岩',
    photoCredit: '实景摄影：liuzr99 · CC BY-SA 2.0',
    coords: '32°25\'24"N  111°00\'42"E',
    img: '/real_v7/photos/nanyan_dragon_hd.webp',
    crop: [0.02, 0.04, 0.96, 0.9],
    hexChar: '泰',
    hexName: '地天泰',
    mountainTitle: '云崖客',
    salutation: '绝壁寄云',
    letter: '石殿生于绝壁，龙梁探入深壑。昔人立碑禁险，原为护生。心定之时，险崖亦是坦途。',
  },
  {
    id: 'jinding_dawn',
    alt: 1612,
    paletteId: 'obsidian',
    stampId: 'taizipo_wall',
    shortTitle: '天柱金顶',
    title: '天柱金顶 · 永乐铜殿',
    fullTitle: '天柱金顶 · 永乐铜殿',
    verticalTitle: '天柱金顶',
    verticalSub: '永乐十四年铜殿',
    leadSeal: '问鼎',
    eraYear: '永乐鎏金',
    place: '天柱峰 · 紫金城',
    placeTag: '天柱峰 · 紫金城',
    photoCredit: '实景摄影：liuzr99 · CC BY-SA 2.0',
    coords: '32°24\'03"N  111°00\'14"E',
    img: '/gallery_real/jinding_classic.webp',
    crop: [0.02, 0.14, 0.96, 0.82],
    hexChar: '丰',
    hexName: '雷火丰',
    mountainTitle: '问鼎客',
    salutation: '金顶寄君',
    letter: '七十二峰低伏云底，永乐铜殿历六百载雷火犹明。晨光破暗之际，山岳与前路皆豁然。',
  },
];

export const DEFAULT_MOTIF: ShichenMotif = V7_MOTIFS[3];

export const POSTCARD_STAMPS: Readonly<Record<StampId, PostcardStamp>> = {
  jinding_gold: {
    id: 'jinding_gold',
    name: '天柱金殿',
    value: '永乐铜铸',
    bandColor: '#7B241C',
    goldColor: '#F3D792',
    img: '/gallery_real/jinding_classic.webp',
    crop: [0.1, 0.18, 0.8, 0.72],
  },
  zixiao_tiles: {
    id: 'zixiao_tiles',
    name: '孔雀琉璃',
    value: '紫霄重檐',
    bandColor: '#154A58',
    goldColor: '#F3D792',
    img: '/gallery_real/zixiao_tiles.webp',
    crop: [0.12, 0.08, 0.76, 0.82],
  },
  sunrise_wudang: {
    id: 'sunrise_wudang',
    name: '仙山破晓',
    value: '大岳朝晖',
    bandColor: '#1E463E',
    goldColor: '#F3D792',
    img: '/real_v7/photos/sunrise_wudang.webp',
    crop: [0.08, 0.02, 0.72, 0.78],
  },
  taizipo_wall: {
    id: 'taizipo_wall',
    name: '九曲红墙',
    value: '复真古观',
    bandColor: '#7B241C',
    goldColor: '#F3D792',
    img: '/real_v7/photos/taizipo_a.webp',
    crop: [0.08, 0.16, 0.84, 0.76],
  },
};

export const FONT_SERIF =
  '"WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif';
export const FONT_KAI =
  '"WudangKai", "LXGW WenKai", "Kaiti SC", "STKaiti", "KaiTi", "WudangSerif", serif';
export const FONT_SANS =
  '"WudangSans", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
export const FONT_SEAL = '"WudangSeal", "WudangSerif", serif';
export const FONT_DISPLAY = '"WudangDisplay", "WudangSerif", Georgia, serif';

export function isCloudWonderId(id: string): id is CloudWonderId {
  return Object.hasOwn(CLOUD_WONDER_META, id);
}

export function resolveLacquerPalette(paletteId: string | undefined): LacquerPalette {
  if (paletteId && Object.hasOwn(LACQUER_PALETTES, paletteId)) {
    return LACQUER_PALETTES[paletteId as LacquerPaletteId];
  }
  return LACQUER_PALETTES.crimson;
}

export function resolvePostcardStamp(stampId: string | undefined): PostcardStamp {
  if (stampId && Object.hasOwn(POSTCARD_STAMPS, stampId)) {
    return POSTCARD_STAMPS[stampId as StampId];
  }
  return POSTCARD_STAMPS.jinding_gold;
}

type ArtworkReadyCallback = (img: HTMLImageElement | null) => void;

interface ImageCacheRecord {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
  stale: boolean;
  listeners: Set<ArtworkReadyCallback>;
}

const imgCache = new Map<string, ImageCacheRecord>();

function notifyListeners(rec: ImageCacheRecord, img: HTMLImageElement | null): void {
  for (const fn of rec.listeners) {
    try {
      fn(img);
    } catch (_) {
      // Listener errors should not abort remaining artwork notifications.
    }
  }
  rec.listeners.clear();
}

export function ensureArtworkImage(
  url: string | null | undefined,
  onReady?: ArtworkReadyCallback | null,
  { forceRetry = false }: { readonly forceRetry?: boolean } = {},
): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;

  let rec = imgCache.get(url);
  // Waiters are waiting for this URL, not for one Image instance: when a
  // force-retry replaces an in-flight load, carry them to the new record
  // instead of dropping them (e.g. the postcard preview redraw callback).
  let carriedListeners: Set<ArtworkReadyCallback> | null = null;
  if (rec) {
    if (rec.status === 'ready') return rec.img;
    if (!forceRetry && rec.status === 'loading') {
      if (typeof onReady === 'function') rec.listeners.add(onReady);
      return null;
    }
    rec.stale = true;
    try {
      rec.img.onload = null;
      rec.img.onerror = null;
    } catch (_) {
      // Ignore DOM cleanup errors on detached image objects.
    }
    carriedListeners = rec.listeners;
    if (imgCache.get(url) === rec) imgCache.delete(url);
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  const nextRec: ImageCacheRecord = {
    img,
    status: 'loading',
    stale: false,
    listeners: carriedListeners ?? new Set(),
  };
  rec = nextRec;
  if (typeof onReady === 'function') nextRec.listeners.add(onReady);
  imgCache.set(url, nextRec);

  img.onload = () => {
    if (nextRec.stale || imgCache.get(url) !== nextRec) return;
    const ok = (img.naturalWidth || img.width || 0) > 0;
    if (!ok) {
      nextRec.status = 'error';
      imgCache.delete(url);
      notifyListeners(nextRec, null);
      return;
    }
    nextRec.status = 'ready';
    notifyListeners(nextRec, img);
  };

  img.onerror = () => {
    if (nextRec.stale || imgCache.get(url) !== nextRec) return;
    nextRec.status = 'error';
    imgCache.delete(url);
    notifyListeners(nextRec, null);
  };

  img.src = url;
  return null;
}

export function snapshotShichenConfig(cfg: ShichenConfig): ShichenConfig;
export function snapshotShichenConfig(cfg: ShichenConfig | null | undefined): ShichenConfig | null;
export function snapshotShichenConfig(cfg: ShichenConfig | null | undefined): ShichenConfig | null {
  if (!cfg) return null;
  const motif = cfg.motif ? { ...cfg.motif } : cfg.edition ? { ...cfg.edition } : null;
  return {
    ...cfg,
    motif,
    edition: motif,
    daoist: cfg.daoist ? { ...cfg.daoist } : cfg.daoist,
    unlockedWonders: Array.isArray(cfg.unlockedWonders) ? [...cfg.unlockedWonders] : [],
    sealTimestampMs: cfg.sealTimestampMs ?? Date.now(),
  };
}

export function getRequiredExportArtworks(
  cfg: ShichenConfig | null | undefined,
  format: ShichenExportFormat = 'postcard',
): ShichenExportArtworks {
  const motifUrl = cfg?.motif?.img ?? cfg?.edition?.img ?? null;
  let stampUrl: string | null = null;
  if (format !== 'wallpaper') {
    const stampObj = resolvePostcardStamp(
      cfg?.stampId ?? cfg?.motif?.stampId ?? cfg?.edition?.stampId,
    );
    stampUrl = stampObj.img ?? null;
  }
  return { motifUrl, stampUrl };
}

export function getShichenMissingAssetHint(
  missingMotif: boolean,
  missingStamp: boolean,
): string | null {
  if (missingMotif) return '山景底图尚未载入 · 印记已留，请稍候重试';
  if (missingStamp) return '纪念票贴尚未载入 · 可稍候重试，或先存锁屏壁纸';
  return null;
}

export function getReadyArtworkImage(url: string | null | undefined): HTMLImageElement | null {
  if (!url) return null;
  const rec = imgCache.get(url);
  return rec && rec.status === 'ready' ? rec.img : null;
}

export function waitForShichenExportAssets({
  motifUrl = null,
  stampUrl = null,
  forceRetry = false,
  timeoutMs = 6000,
  fontTimeoutMs = 1200,
  isStale = () => false,
}: ShichenWaitAssetsOptions = {}): ShichenExportWaiter {
  let fontTimer: ReturnType<typeof setTimeout> | null = null;
  let resolveFontTimer: (() => void) | null = null;

  const clearFontTimer = () => {
    if (fontTimer !== null) {
      clearTimeout(fontTimer);
      fontTimer = null;
    }
    if (resolveFontTimer) {
      const r = resolveFontTimer;
      resolveFontTimer = null;
      r();
    }
  };

  const awaitFonts = (): Promise<void> => {
    if (
      typeof document === 'undefined' ||
      !document.fonts ||
      typeof document.fonts.load !== 'function'
    ) {
      return Promise.resolve();
    }
    const specs = [
      '400 32px "WudangSerif"',
      '700 32px "WudangSerif"',
      '400 32px "WudangSans"',
      '500 32px "WudangSans"',
      '400 32px "WudangKai"',
      '500 32px "WudangKai"',
      '400 48px "WudangSeal"',
      '600 32px "WudangDisplay"',
    ];
    const loads = Promise.allSettled(
      specs.map((spec) => Promise.resolve().then(() => document.fonts.load(spec))),
    );
    const timeoutP = new Promise<void>((resolve) => {
      resolveFontTimer = resolve;
      fontTimer = setTimeout(() => {
        fontTimer = null;
        resolveFontTimer = null;
        resolve();
      }, fontTimeoutMs);
    });
    return Promise.race([loads, timeoutP])
      .then(() => undefined)
      .finally(clearFontTimer);
  };

  const reqUrls = [...new Set([motifUrl, stampUrl].filter((u): u is string => Boolean(u)))];
  if (typeof Image === 'undefined' || !reqUrls.length) {
    const needFont =
      typeof document !== 'undefined' &&
      Boolean(document.fonts) &&
      document.fonts.status !== 'loaded';
    return {
      needsWait: needFont,
      waitKind: needFont ? 'font' : 'none',
      cancel: clearFontTimer,
      promise: (needFont ? awaitFonts() : Promise.resolve()).then(() => ({
        ok: !isStale(),
        stale: isStale(),
        missingMotif: false,
        missingStamp: false,
      })),
    };
  }

  const pending = reqUrls.filter((u) => !getReadyArtworkImage(u));
  if (!pending.length) {
    const needFont =
      typeof document !== 'undefined' &&
      Boolean(document.fonts) &&
      document.fonts.status !== 'loaded';
    return {
      needsWait: needFont,
      waitKind: needFont ? 'font' : 'none',
      cancel: clearFontTimer,
      promise: (needFont ? awaitFonts() : Promise.resolve()).then(() => {
        if (isStale()) {
          return { ok: false, stale: true, missingMotif: false, missingStamp: false };
        }
        const missingMotif = Boolean(motifUrl && !getReadyArtworkImage(motifUrl));
        const missingStamp = Boolean(stampUrl && !getReadyArtworkImage(stampUrl));
        return { ok: !missingMotif && !missingStamp, stale: false, missingMotif, missingStamp };
      }),
    };
  }

  let waitTimer: ReturnType<typeof setTimeout> | null = null;
  let resolveWait: ((cancelled: boolean) => void) | null = null;
  let settled = false;

  const finish = (cancelled = false) => {
    if (settled) return;
    settled = true;
    if (waitTimer !== null) {
      clearTimeout(waitTimer);
      waitTimer = null;
    }
    if (cancelled) clearFontTimer();
    resolveWait?.(cancelled);
  };

  const imgPromise = new Promise<boolean>((resolve) => {
    resolveWait = resolve;
    waitTimer = setTimeout(() => finish(false), timeoutMs);
    let left = pending.length;
    const onSettled = () => {
      left -= 1;
      if (left <= 0) finish(false);
    };
    for (const u of pending) {
      const readyNow = ensureArtworkImage(u, onSettled, { forceRetry });
      if (readyNow) onSettled();
    }
  });

  const promise = imgPromise.then((cancelled) => {
    if (cancelled || isStale()) {
      return { ok: false, stale: true, missingMotif: false, missingStamp: false };
    }
    const missingMotif = Boolean(motifUrl && !getReadyArtworkImage(motifUrl));
    const missingStamp = Boolean(stampUrl && !getReadyArtworkImage(stampUrl));
    if (missingMotif || missingStamp) {
      return { ok: false, stale: false, missingMotif, missingStamp };
    }
    return awaitFonts().then(() => {
      if (isStale()) {
        return { ok: false, stale: true, missingMotif: false, missingStamp: false };
      }
      const m2 = Boolean(motifUrl && !getReadyArtworkImage(motifUrl));
      const s2 = Boolean(stampUrl && !getReadyArtworkImage(stampUrl));
      return { ok: !m2 && !s2, stale: false, missingMotif: m2, missingStamp: s2 };
    });
  });

  return { needsWait: true, waitKind: 'image', cancel: () => finish(true), promise };
}

export function preloadShichenArtworks(onAnyReady: ArtworkReadyCallback | null = null): void {
  if (typeof Image === 'undefined') return;
  const urls = new Set<string>();
  for (const m of V7_MOTIFS) {
    if (m.img) urls.add(m.img);
  }
  for (const s of Object.values(POSTCARD_STAMPS)) {
    if (s.img) urls.add(s.img);
  }
  for (const u of urls) {
    ensureArtworkImage(u, onAnyReady);
  }
}
