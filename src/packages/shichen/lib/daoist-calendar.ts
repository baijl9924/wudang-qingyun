/**
 * Wudang Shichen Postcard — Daoist Calendar, 111°E True Solar Time (明《大统历》百刻制),
 * Deterministic Seed PRNG & Visitor Destiny Resolver
 */

import { DEFAULT_MOTIF, V7_MOTIFS, isCloudWonderId } from './shichen-data';
import type {
  CloudWonderId,
  DaoistTimestamp,
  MotifId,
  ShichenBehaviorInput,
  ShichenBehaviorStop,
  ShichenConfig,
  ShichenDestiny,
} from './types';

interface SolarTermSpec {
  readonly m: number;
  readonly c: number;
  readonly name: string;
}

interface ClockParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly ms: number;
  readonly eotMin: number;
}

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
const EARTHLY_BRANCHES = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
] as const;

const LICHUN_SPEC: SolarTermSpec = { m: 2, c: 3.87, name: '立春' };

// 21st-century (2000–2099) astronomical 24-solar-term day constants: floor(Y*0.2422 + C) - leap
const SOLAR_TERM_SPECS: readonly SolarTermSpec[] = [
  { m: 1, c: 5.4055, name: '小寒' },
  { m: 1, c: 20.12, name: '大寒' },
  LICHUN_SPEC,
  { m: 2, c: 18.73, name: '雨水' },
  { m: 3, c: 5.63, name: '惊蛰' },
  { m: 3, c: 20.646, name: '春分' },
  { m: 4, c: 4.81, name: '清明' },
  { m: 4, c: 20.1, name: '谷雨' },
  { m: 5, c: 5.52, name: '立夏' },
  { m: 5, c: 21.04, name: '小满' },
  { m: 6, c: 5.678, name: '芒种' },
  { m: 6, c: 21.37, name: '夏至' },
  { m: 7, c: 7.108, name: '小暑' },
  { m: 7, c: 22.83, name: '大暑' },
  { m: 8, c: 7.5, name: '立秋' },
  { m: 8, c: 23.13, name: '处暑' },
  { m: 9, c: 7.646, name: '白露' },
  { m: 9, c: 23.042, name: '秋分' },
  { m: 10, c: 8.318, name: '寒露' },
  { m: 10, c: 23.438, name: '霜降' },
  { m: 11, c: 7.438, name: '立冬' },
  { m: 11, c: 22.36, name: '小雪' },
  { m: 12, c: 7.18, name: '大雪' },
  { m: 12, c: 21.94, name: '冬至' },
];

const SUB_KE_LABELS = ['初', '一', '二', '三', '四'] as const;
// 武当山经度约 111°00'E，较北京时间中央经线 120°E 偏西 9°，本地平太阳时晚 36 分钟
const WUDANG_SOLAR_OFFSET_MS = -36 * 60 * 1000;
const UPPER_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'] as const;

let cachedWudangDateFmt: Intl.DateTimeFormat | null | undefined;

function getWudangDateFormatter(): Intl.DateTimeFormat | null {
  if (cachedWudangDateFmt !== undefined) return cachedWudangDateFmt;
  try {
    cachedWudangDateFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    cachedWudangDateFmt = null;
  }
  return cachedWudangDateFmt;
}

function getSolarTermDay(year: number, spec: SolarTermSpec): number {
  // Exact Purple Mountain Observatory astronomical exception (2026 雨水 falls on Feb 18 23:52 CST)
  if (year === 2026 && spec.m === 2 && spec.name === '雨水') return 18;
  const clampedYear = Math.max(2001, Math.min(2099, Number(year) || 2026));
  const y = clampedYear % 100;
  const leap = spec.m <= 2 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
  return Math.floor(y * 0.2422 + spec.c) - leap;
}

export function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hashSeed(
  pressX: number | undefined,
  pressY: number | undefined,
  sealTimestampMs: number | undefined,
  extraSeed = 0,
): number {
  let h = 2166136261 >>> 0;
  const mix = (v: number) => {
    h ^= Math.floor(v) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix((pressX ?? 0.5) * 100000);
  mix((pressY ?? 0.5) * 100000);
  mix((sealTimestampMs ?? Date.now()) % 100000000);
  mix(extraSeed);
  return h >>> 0;
}

export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function toChineseUpperNum(n: number): string {
  const num = Math.max(1, Math.min(999, Math.floor(n)));
  const digitAt = (idx: number): string => UPPER_DIGITS[idx] ?? '零';
  if (num < 10) return `零${digitAt(num)}`;
  const h = Math.floor(num / 100);
  const t = Math.floor((num % 100) / 10);
  const o = num % 10;
  let out = '';
  if (h > 0) {
    out += `${digitAt(h)}佰`;
    if (t === 0 && o > 0) out += '零';
  }
  if (t > 0) out += `${digitAt(t)}拾`;
  if (o > 0) out += digitAt(o);
  return out;
}

export function getWudangClockParts(dateInput: Date = new Date()): ClockParts {
  const raw =
    dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  // 武当山 111°E 真太阳时：以武当 111°E 本地平太阳时日期求均时差（EoT），再叠加得真太阳时
  const meanLocal = new Date(raw.getTime() + WUDANG_SOLAR_OFFSET_MS + 8 * 3600 * 1000);
  const yearStartUtc = Date.UTC(meanLocal.getUTCFullYear(), 0, 1);
  const dayOfYear =
    Math.floor(
      (Date.UTC(meanLocal.getUTCFullYear(), meanLocal.getUTCMonth(), meanLocal.getUTCDate()) -
        yearStartUtc) /
        86400000,
    ) + 1;
  const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const d = new Date(raw.getTime() + WUDANG_SOLAR_OFFSET_MS + Math.round(eotMin * 60 * 1000));
  try {
    const fmt = getWudangDateFormatter();
    if (fmt) {
      const map: Record<string, number> = {};
      for (const p of fmt.formatToParts(d)) {
        if (p.type !== 'literal') map[p.type] = Number(p.value);
      }
      if (
        map.year !== undefined &&
        Number.isFinite(map.year) &&
        map.month !== undefined &&
        map.day !== undefined &&
        map.hour !== undefined
      ) {
        return {
          year: map.year,
          month: map.month,
          day: map.day,
          hour: map.hour === 24 ? 0 : map.hour,
          minute: map.minute ?? 0,
          second: map.second ?? 0,
          ms: d.getMilliseconds(),
          eotMin,
        };
      }
    }
  } catch (_) {
    // Fallback to fixed UTC+8 math if Intl timezone data is unavailable.
  }
  const sh = new Date(d.getTime() + 8 * 3600 * 1000);
  return {
    year: sh.getUTCFullYear(),
    month: sh.getUTCMonth() + 1,
    day: sh.getUTCDate(),
    hour: sh.getUTCHours(),
    minute: sh.getUTCMinutes(),
    second: sh.getUTCSeconds(),
    ms: sh.getUTCMilliseconds(),
    eotMin,
  };
}

export function computeDaoistTimestamp(
  dateInput: Date = new Date(),
  hexChar = '丰',
): DaoistTimestamp {
  const { year, month, day, hour, minute, second, ms, eotMin } = getWudangClockParts(dateInput);
  const lichunDay = getSolarTermDay(year, LICHUN_SPEC);
  const lunarYear = month < 2 || (month === 2 && day < lichunDay) ? year - 1 : year;
  const stem = HEAVENLY_STEMS[(((lunarYear - 4) % 10) + 10) % 10] ?? '甲';
  const branch = EARTHLY_BRANCHES[(((lunarYear - 4) % 12) + 12) % 12] ?? '子';
  const ganzhiYear = `${stem}${branch}`;

  const mdKey = month * 100 + day;
  let solarTerm = '冬至';
  for (const spec of SOLAR_TERM_SPECS) {
    const tDay = getSolarTermDay(year, spec);
    if (mdKey >= spec.m * 100 + tDay) solarTerm = spec.name;
  }

  // 明《大统历》昼夜百刻制（自夜半子正 00:00 武当 111°E 真太阳时起第 1 刻）
  // 1 昼夜 = 86,400s = 100 刻（1 刻 = 864s = 14m24s）；每整刻整除 135 息（1 息 = 6.4s），昼夜总计 13,500 息
  // 十二时辰初/正两半（shichenHalf）与连续昼夜百刻（ke100Num）严格同相零漂移
  const totalSecDay = hour * 3600 + minute * 60 + second + ms * 0.001;
  const shiftedSec = (totalSecDay + 3600) % 86400; // 十二时辰自子初（23:00）划分
  const shichenIdx = Math.floor(shiftedSec / 7200) % 12;
  const shichenChar = EARTHLY_BRANCHES[shichenIdx] ?? '子';

  const inShichenSec = shiftedSec % 7200;
  const isZheng = inShichenSec >= 3600;
  const secInHalf = isZheng ? inShichenSec - 3600 : inShichenSec;
  const subKeIdx = secInHalf < 144 ? 0 : Math.min(4, Math.floor((secInHalf - 144) / 864) + 1);
  const shichenHalf = `${shichenChar}${isZheng ? '正' : '初'}`;
  const shichenKe = `${shichenHalf}${SUB_KE_LABELS[subKeIdx] ?? '初'}刻`;

  const ke100Idx = Math.min(99, Math.floor(totalSecDay / 864));
  const ke100Num = ke100Idx + 1; // 昼夜百刻第 1..100 刻（自夜半子正 00:00 起算）

  // 严格同相连续百刻格：totalBreathDay === (ke100Num - 1) * 135 + breathIndex，绝无正初刻跨界错相！
  const secInKe100 = totalSecDay - ke100Idx * 864;
  const breathIndex = Math.min(135, Math.max(1, Math.floor(secInKe100 / 6.4) + 1));
  const totalBreathDay = Math.min(13500, Math.max(1, ke100Idx * 135 + breathIndex)); // 昼夜累计 1..13,500 息
  const breathText = `${toChineseUpperNum(breathIndex)}息`;

  const cleanHex = String(hexChar || '丰').trim() || '丰';
  return {
    ganzhiYear,
    solarTerm,
    shichenHalf,
    shichenKe,
    ke100Num,
    breathIndex,
    totalBreathDay,
    breathText,
    hexChar: cleanHex,
    eotMin: Number(eotMin.toFixed(2)),
    code: `${ganzhiYear} · ${solarTerm} · ${shichenHalf} · 百刻第${ke100Num}刻${breathText} · ${cleanHex}`,
    shortBand: `${ganzhiYear}·${solarTerm}`,
    isoDateStr: `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`,
    clockStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} 111°E真太阳时`,
    hour,
  };
}

/**
 * Automatically maps visitor's real 3D dwell stop + current altitude + live Wudang time
 * to one of the 4 Imperial Lacquer & Gold-Foil Collector Postcard Editions (ZERO choices needed!)
 */
export function resolveShichenDestiny(
  behavior: ShichenBehaviorInput = {},
  dateInput: Date = new Date(),
  stops: readonly ShichenBehaviorStop[] = [],
  currentAlt = 1612,
): ShichenDestiny {
  const topId = behavior.topArtworkId || behavior.topStopId || null;
  const topStop = (stops || []).find((s) => s.id === topId) || null;

  let editionId: MotifId = 'jinding_dawn';
  let customMemory: string | null = null;

  if (topStop) {
    if (topStop.id === 'taiji_master') {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前驻足最久，孤崖墨松间的云手山岚，已随此刻真太阳时落入此笺。`;
    } else if (topStop.id === 'twelve_beams') {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前细察最久，五云楼孤柱承十二梁的榫卯筋骨，已随丹墙晨色入笺。`;
    } else if (topStop.id === 'feishu_nanyan') {
      editionId = 'nanyan_cliff';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前停留最久，南岩绝壁间红白鼯鼠掠云之姿，已与山风一并封缄。`;
    } else if (topStop.id === 'xuanwu_summit') {
      editionId = 'jinding_dawn';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前久久仰望，天柱云穹的玄武双映与破晓金殿，已随此刻百刻纪时落印。`;
    } else if (
      topStop.actId === 'act1' ||
      topStop.altitudeM <= 640 ||
      topStop.motifId === 'taizipo_redwall'
    ) {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前驻足最久，九曲丹墙与磨针回心处的一缕晨光，已为你落印封缄。`;
    } else if (
      topStop.actId === 'act2' ||
      (topStop.altitudeM > 640 && topStop.altitudeM <= 820) ||
      topStop.motifId === 'zixiao_music'
    ) {
      editionId = 'zixiao_music';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前驻足最久，展旗峰重檐歇山与孔雀蓝釉瓦色，已随清韵化入此笺。`;
    } else if (
      topStop.actId === 'act3' ||
      (topStop.altitudeM > 820 && topStop.altitudeM <= 1520) ||
      topStop.motifId === 'nanyan_cliff'
    ) {
      editionId = 'nanyan_cliff';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前凝望最久，独阳绝壁的元代石龙与百丈松风，已为你封入此笺。`;
    } else {
      editionId = 'jinding_dawn';
      customMemory = `你在海拔 ${topStop.altitudeM} 米「${topStop.title}」前久久驻足，天柱峰永乐铜殿与紫金城晨光，已为你落印封缄。`;
    }
  } else if (currentAlt <= 660) {
    editionId = 'taizipo_redwall';
  } else if (currentAlt <= 820) {
    editionId = 'zixiao_music';
  } else if (currentAlt <= 1520) {
    editionId = 'nanyan_cliff';
  } else {
    editionId = 'jinding_dawn';
  }

  const motif = V7_MOTIFS.find((m) => m.id === editionId) ?? DEFAULT_MOTIF;
  const daoist = computeDaoistTimestamp(dateInput, motif.hexChar);
  const memoryLine =
    customMemory ??
    `沿一轴青云道登临海拔 ${motif.alt} 米「${motif.fullTitle}」，此刻武当山色与四重纪时已为你鎏金封缄。`;

  const unlockedWonders: CloudWonderId[] = Array.isArray(behavior.unlockedWonders)
    ? behavior.unlockedWonders.filter((w): w is CloudWonderId => isCloudWonderId(w))
    : [];

  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: topStop ? topStop.altitudeM : motif.alt || currentAlt || 1612,
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine,
    sealChar: motif.hexChar,
    unlockedWonders,
    daoist,
    postmarkTilt: -0.17,
  };
}

export function getCardSeed(config: ShichenConfig): number {
  return hashSeed(
    config.pressX ?? 0.5,
    config.pressY ?? 0.48,
    config.sealTimestampMs ?? Date.now(),
    config.altitude ?? 1612,
  );
}
