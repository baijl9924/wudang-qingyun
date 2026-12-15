/**
 * Wudang Epilogue — Atlas Taxonomy Mapping & Shichen Config Resolution
 * Reuses Layer 0 `STOP_CATALOG` / `REALM_CHAPTERS` from `@wudang/topography`
 * and `V7_MOTIFS` / `resolveShichenDestiny` from `@wudang/shichen`.
 */

import {
  V7_MOTIFS,
  computeDaoistTimestamp,
  resolveShichenDestiny,
  type ShichenConfig,
} from '../../shichen';
import { REALM_CHAPTERS, STOP_CATALOG, type RealmChapterId } from '../../topography';
import type { AtlasItemRaw, EpilogueBehaviorStats, OpenShichenModalOptions } from './types';

export function mapAtlasItemFilter(item: AtlasItemRaw): RealmChapterId {
  const cat = String(item.category ?? '');
  const act = String(item.act ?? '');
  const id = String(item.id ?? '').toLowerCase();
  if (
    cat.includes('金顶') ||
    act.includes('第四境') ||
    id.includes('jindian') ||
    id.includes('jinding') ||
    id.includes('sunrise') ||
    id.includes('taihe') ||
    id.includes('zijincheng')
  ) {
    return 'jinding';
  }
  if (cat.includes('南岩') || act.includes('第三境') || id.includes('nanyan')) {
    return 'nanyan';
  }
  if (
    cat.includes('紫霄') ||
    act.includes('第二境') ||
    act.includes('琼台') ||
    id.includes('zixiao') ||
    id.includes('qiongtai') ||
    id.includes('sanqing')
  ) {
    return 'zixiao';
  }
  if (
    cat.includes('红墙') ||
    act.includes('第一境') ||
    id.includes('taizipo') ||
    id.includes('fuzhen') ||
    id.includes('yunyan') ||
    id.includes('mozhen') ||
    id.includes('wulong')
  ) {
    return 'redwall';
  }
  return 'gate';
}

export function parseAltitudeM(item: AtlasItemRaw, chapterId: RealmChapterId): number {
  const src = `${item.place ?? ''} ${item.act ?? ''}`;
  const match = src.match(/(\d{3,4})\s*m/i);
  if (match && match[1]) return Number(match[1]);
  const ch = REALM_CHAPTERS.find((c) => c.id === chapterId);
  return ch ? ch.altFallback : 600;
}

export function buildResolvedShichenConfig(
  opts: OpenShichenModalOptions = {},
  getBehaviorStats: () => EpilogueBehaviorStats = () => ({}),
): ShichenConfig {
  let rawBehavior: EpilogueBehaviorStats = {};
  try {
    rawBehavior = getBehaviorStats() || {};
  } catch {
    rawBehavior = {};
  }

  let topArtworkId = opts.behavior?.topArtworkId ?? rawBehavior.topArtworkId ?? null;
  const topStopId = opts.behavior?.topStopId ?? rawBehavior.topStopId ?? null;
  const dwellByWindow = opts.behavior?.dwellByWindow ?? rawBehavior.dwellByWindow;

  if (!topArtworkId && !topStopId && dwellByWindow) {
    let bestId: string | null = null;
    let bestSec = 0;
    for (const [wid, sec] of Object.entries(dwellByWindow)) {
      if (Number(sec) > bestSec) {
        bestSec = Number(sec);
        bestId = wid;
      }
    }
    if (bestId && bestSec > 0.5) topArtworkId = bestId;
  }

  const rawStops = opts.behavior?.stops ?? rawBehavior.stops;
  const catalog = Array.isArray(rawStops) && rawStops.length ? rawStops : STOP_CATALOG;
  const unlockedWonders = opts.behavior?.unlockedWonders ?? rawBehavior.unlockedWonders;
  const now = opts.date instanceof Date ? opts.date : new Date();
  const currentAlt = Number(
    opts.altitude ?? opts.behavior?.currentAlt ?? rawBehavior.currentAlt ?? 1612,
  );

  const destiny = resolveShichenDestiny(
    {
      topArtworkId,
      topStopId,
      unlockedWonders,
    },
    now,
    catalog,
    currentAlt,
  );

  if (opts.motifId) {
    const explicitMotif = V7_MOTIFS.find((m) => m.id === opts.motifId);
    if (explicitMotif) {
      return {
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
        memoryLine: `在武当造物展馆细赏海拔 ${explicitMotif.alt} 米「${explicitMotif.fullTitle}」，此刻武当山色与四重纪时已为你鎏金封缄。`,
        liveSnapshot: null,
        pressX: opts.pressX ?? 0.5,
        pressY: opts.pressY ?? 0.48,
        sealTimestampMs: now.getTime(),
      };
    }
  }

  return {
    ...destiny,
    liveSnapshot: null,
    pressX: opts.pressX ?? 0.5,
    pressY: opts.pressY ?? 0.48,
    sealTimestampMs: now.getTime(),
  };
}
