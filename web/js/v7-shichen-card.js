/**
 * Wudang V9 「武当云海时辰笺 · 宫墙鎏金双面明信片」 Engine (Production Main-Site Edition)
 *
 * Visual & Craft Notes:
 * - Vivid real Wudang Mountain photography (Wikimedia Commons CC BY-SA / CC BY with explicit attribution on back)
 * - 4 Destined Imperial Lacquer & Gold-Brocade Editions automatically matched to visitor's longest 3D dwell scene:
 *     * Act 1 (600m  太子坡) -> 宫墙朱红漆金 · 《九曲丹壁》
 *     * Act 2 (780m  紫霄宫) -> 紫霄孔雀青釉 · 《紫霄福地》
 *     * Act 3 (1050m 南岩宫) -> 松石青绿描金 · 《南岩云崖》
 *     * Act 4 (1612m 天柱金顶) -> 玄墨鎏金御笺 · 《天柱金顶》
 * - Front (1440×960, 3:2): Imperial lacquer damask brocade + triple gold-foil chamfered palace window +
 *   embossed metallic gold-foil vertical plaque + oval gold lead seal + carved vermilion intaglio seal (朱砂白文方印)
 * - Back (1440×960, 3:2): Matching imperial trim + Qinglv mineral-pigment mountain-and-gold landscape +
 *   5-column Zhu-si-lan vertical Kaiti flower-letter + real Wudang postal code (442714) + full-color
 *   real-photo perforated commemorative stamp + rotated circular Wudang Shichen postmark (《黄帝内经》昼夜百刻制 · 1刻=135息)
 * - Exports:
 *     * 'postcard' / 'flatlay' (1200×1600): Dual-sided studio desk flatlay PNG (social sharing hero)
 *     * 'wallpaper'            (1080×1920): 9:16 imperial lacquer & gold lockscreen (clean top 27% clock zone)
 */

export const CURATED_SEAL_CHARS = [
  '谦', '观', '泰', '丰', '道', '和', '安', '静',
  '福', '云', '山', '玄', '清', '明', '归', '松'
];

export const CLOUD_WONDER_META = {
  taiji_cloud: { id: 'taiji_cloud', label: '太极拨云', short: '太极', color: '#1B4B58' },
  feishu_nanyan: { id: 'feishu_nanyan', label: '福鼠临崖', short: '福鼠', color: '#94281E' },
  xuanwu_summit: { id: 'xuanwu_summit', label: '玄武既济', short: '玄武', color: '#6A4B18' }
};

export const LACQUER_PALETTES = {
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
    qinglvPeak3: '#8A6B3F'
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
    qinglvPeak3: '#6E7F5E'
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
    qinglvPeak3: '#8F7648'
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
    qinglvPeak3: '#9C783E'
  }
};

export const V7_MOTIFS = [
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
    coords: "32°26'45\"N  111°03'30\"E",
    img: '/real_v7/photos/taizipo_a.jpg',
    crop: [0.02, 0.06, 0.96, 0.90],
    hexChar: '谦',
    hexName: '地山谦',
    mountainTitle: '访古客',
    salutation: '见山有信',
    letter: '墙随孤脊九曲，木借一柱承重。昔年磨针回心处，今朝丹壁收山风。愿君行缓而志定。'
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
    coords: "32°25'36\"N  111°01'21\"E",
    img: '/real_v7/official/zixiao_taichi_dawn.jpg',
    crop: [0.04, 0.02, 0.92, 0.94],
    hexChar: '观',
    hexName: '风地观',
    mountainTitle: '问道客',
    salutation: '展信如晤',
    letter: '展旗峰前青瓦接云，三层石台托起六百年清寂。浮世多声，且留半日听松，听见自己。'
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
    coords: "32°25'24\"N  111°00'42\"E",
    img: '/real_v7/photos/nanyan_dragon_hd.jpg',
    crop: [0.02, 0.04, 0.96, 0.90],
    hexChar: '泰',
    hexName: '地天泰',
    mountainTitle: '云崖客',
    salutation: '绝壁寄云',
    letter: '石殿生于绝壁，龙梁探入深壑。昔人立碑禁险，原为护生。心定之时，险崖亦是坦途。'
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
    coords: "32°24'03\"N  111°00'14\"E",
    img: '/gallery_real/jinding_classic.jpg',
    crop: [0.02, 0.14, 0.96, 0.82],
    hexChar: '丰',
    hexName: '雷火丰',
    mountainTitle: '问鼎客',
    salutation: '金顶寄君',
    letter: '七十二峰低伏云底，永乐铜殿历六百载雷火犹明。晨光破暗之际，山岳与前路皆豁然。'
  }
];

export const POSTCARD_STAMPS = {
  jinding_gold: {
    id: 'jinding_gold',
    name: '天柱金殿',
    value: '永乐铜铸',
    bandColor: '#7B241C',
    goldColor: '#F3D792',
    img: '/gallery_real/jinding_classic.jpg',
    crop: [0.10, 0.18, 0.80, 0.72]
  },
  zixiao_tiles: {
    id: 'zixiao_tiles',
    name: '孔雀琉璃',
    value: '孔雀蓝釉',
    bandColor: '#154A58',
    goldColor: '#F3D792',
    img: '/gallery_real/zixiao_tiles.jpg',
    crop: [0.12, 0.08, 0.76, 0.82]
  },
  sunrise_wudang: {
    id: 'sunrise_wudang',
    name: '仙山破晓',
    value: '天柱破晓',
    bandColor: '#1E463E',
    goldColor: '#F3D792',
    img: '/real_v7/photos/sunrise_wudang.jpg',
    crop: [0.08, 0.02, 0.72, 0.78]
  },
  taizipo_wall: {
    id: 'taizipo_wall',
    name: '九曲红墙',
    value: '九曲丹墙',
    bandColor: '#7B241C',
    goldColor: '#F3D792',
    img: '/real_v7/photos/taizipo_a.jpg',
    crop: [0.08, 0.16, 0.84, 0.76]
  }
};

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 21st-century (2000–2099) astronomical 24-solar-term day constants: floor(Y*0.2422 + C) - leap
const SOLAR_TERM_SPECS = [
  { m: 1,  c: 5.4055, name: '小寒' }, { m: 1,  c: 20.12,  name: '大寒' },
  { m: 2,  c: 3.87,   name: '立春' }, { m: 2,  c: 18.73,  name: '雨水' },
  { m: 3,  c: 5.63,   name: '惊蛰' }, { m: 3,  c: 20.646, name: '春分' },
  { m: 4,  c: 4.81,   name: '清明' }, { m: 4,  c: 20.1,   name: '谷雨' },
  { m: 5,  c: 5.52,   name: '立夏' }, { m: 5,  c: 21.04,  name: '小满' },
  { m: 6,  c: 5.678,  name: '芒种' }, { m: 6,  c: 21.37,  name: '夏至' },
  { m: 7,  c: 7.108,  name: '小暑' }, { m: 7,  c: 22.83,  name: '大暑' },
  { m: 8,  c: 7.5,    name: '立秋' }, { m: 8,  c: 23.13,  name: '处暑' },
  { m: 9,  c: 7.646,  name: '白露' }, { m: 9,  c: 23.042, name: '秋分' },
  { m: 10, c: 8.318,  name: '寒露' }, { m: 10, c: 23.438, name: '霜降' },
  { m: 11, c: 7.438,  name: '立冬' }, { m: 11, c: 22.36,  name: '小雪' },
  { m: 12, c: 7.18,   name: '大雪' }, { m: 12, c: 21.94,  name: '冬至' }
];
const SUB_KE_LABELS = ['初', '一', '二', '三', '四'];
// 武当山经度约 111°00'E，较北京时间中央经线 120°E 偏西 9°，本地平太阳时晚 36 分钟
const WUDANG_SOLAR_OFFSET_MS = -36 * 60 * 1000;

function getSolarTermDay(year, spec) {
  // Exact Purple Mountain Observatory astronomical exception (2026 雨水 falls on Feb 18 23:52 CST)
  if (year === 2026 && spec.m === 2 && spec.name === '雨水') return 18;
  const clampedYear = Math.max(2001, Math.min(2099, Number(year) || 2026));
  const y = clampedYear % 100;
  const leap = spec.m <= 2 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
  return Math.floor(y * 0.2422 + spec.c) - leap;
}
const UPPER_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];

const FONT_SERIF = '"WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif';
const FONT_KAI = '"WudangKai", "Kaiti SC", "STKaiti", "LXGW WenKai", "AR PL UKai CN", "KaiTi", "WudangSerif", serif';
const FONT_SANS = '"Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

const imgCache = new Map();

export function ensureArtworkImage(url, onReady) {
  if (!url || typeof Image === 'undefined') return null;
  let rec = imgCache.get(url);
  if (rec) {
    if (rec.status === 'ready') return rec.img;
    if (rec.status === 'loading' && typeof onReady === 'function') rec.listeners.add(onReady);
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  rec = { img, status: 'loading', listeners: new Set() };
  if (typeof onReady === 'function') rec.listeners.add(onReady);
  imgCache.set(url, rec);
  img.onload = () => {
    rec.status = 'ready';
    for (const fn of rec.listeners) { try { fn(img); } catch (_) {} }
    rec.listeners.clear();
  };
  img.onerror = () => {
    rec.status = 'error';
    rec.listeners.clear();
  };
  img.src = url;
  return null;
}

export function preloadShichenArtworks(onAnyReady = null) {
  if (typeof Image === 'undefined') return;
  const urls = new Set();
  for (const m of V7_MOTIFS) if (m.img) urls.add(m.img);
  for (const s of Object.values(POSTCARD_STAMPS)) if (s.img) urls.add(s.img);
  for (const u of urls) ensureArtworkImage(u, onAnyReady);
}

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashSeed(pressX, pressY, sealTimestampMs, extraSeed = 0) {
  let h = 2166136261 >>> 0;
  const mix = (v) => {
    h ^= (Math.floor(v) >>> 0);
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix((pressX ?? 0.5) * 100000);
  mix((pressY ?? 0.5) * 100000);
  mix((sealTimestampMs ?? Date.now()) % 100000000);
  mix(extraSeed);
  return h >>> 0;
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function toChineseUpperNum(n) {
  const num = Math.max(1, Math.min(999, Math.floor(n)));
  if (num < 10) return `零${UPPER_DIGITS[num]}`;
  const h = Math.floor(num / 100);
  const t = Math.floor((num % 100) / 10);
  const o = num % 10;
  let out = '';
  if (h > 0) {
    out += `${UPPER_DIGITS[h]}佰`;
    if (t === 0 && o > 0) out += '零';
  }
  if (t > 0) out += `${UPPER_DIGITS[t]}拾`;
  if (o > 0) out += UPPER_DIGITS[o];
  return out;
}

function getWudangClockParts(dateInput = new Date()) {
  const raw = dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  // 武当山 111°E 真太阳时：以武当 111°E 本地平太阳时日期求均时差（EoT），再叠加得真太阳时
  const meanLocal = new Date(raw.getTime() + WUDANG_SOLAR_OFFSET_MS + 8 * 3600 * 1000);
  const yearStartUtc = Date.UTC(meanLocal.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((Date.UTC(meanLocal.getUTCFullYear(), meanLocal.getUTCMonth(), meanLocal.getUTCDate()) - yearStartUtc) / 86400000) + 1;
  const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eotMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const d = new Date(raw.getTime() + WUDANG_SOLAR_OFFSET_MS + Math.round(eotMin * 60 * 1000));
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    });
    const map = {};
    for (const p of fmt.formatToParts(d)) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    if (Number.isFinite(map.year)) {
      return {
        year: map.year, month: map.month, day: map.day,
        hour: map.hour === 24 ? 0 : map.hour,
        minute: map.minute || 0, second: map.second || 0, ms: d.getMilliseconds(),
        eotMin
      };
    }
  } catch (_) {}
  const sh = new Date(d.getTime() + 8 * 3600 * 1000);
  return {
    year: sh.getUTCFullYear(), month: sh.getUTCMonth() + 1, day: sh.getUTCDate(),
    hour: sh.getUTCHours(), minute: sh.getUTCMinutes(), second: sh.getUTCSeconds(), ms: sh.getUTCMilliseconds(),
    eotMin
  };
}

export function computeDaoistTimestamp(dateInput = new Date(), hexChar = '丰') {
  const { year, month, day, hour, minute, second, ms, eotMin } = getWudangClockParts(dateInput);
  const lichunDay = getSolarTermDay(year, SOLAR_TERM_SPECS[2]);
  const lunarYear = (month < 2 || (month === 2 && day < lichunDay)) ? year - 1 : year;
  const stem = HEAVENLY_STEMS[((lunarYear - 4) % 10 + 10) % 10];
  const branch = EARTHLY_BRANCHES[((lunarYear - 4) % 12 + 12) % 12];
  const ganzhiYear = `${stem}${branch}`;

  const mdKey = month * 100 + day;
  let solarTerm = '冬至';
  for (let i = 0; i < SOLAR_TERM_SPECS.length; i++) {
    const tDay = getSolarTermDay(year, SOLAR_TERM_SPECS[i]);
    if (mdKey >= SOLAR_TERM_SPECS[i].m * 100 + tDay) solarTerm = SOLAR_TERM_SPECS[i].name;
  }

  // 明《大统历》昼夜百刻制（自夜半子正 00:00 武当 111°E 真太阳时起第 1 刻）
  // 1 昼夜 = 86,400s = 100 刻（1 刻 = 864s = 14m24s）；每整刻整除 135 息（1 息 = 6.4s），昼夜总计 13,500 息
  // 十二时辰初/正两半（shichenHalf）与连续昼夜百刻（ke100Num）严格同相零漂移
  const totalSecDay = hour * 3600 + minute * 60 + second + ms * 0.001;
  const shiftedSec = (totalSecDay + 3600) % 86400; // 十二时辰自子初（23:00）划分
  const shichenIdx = Math.floor(shiftedSec / 7200) % 12;
  const shichenChar = EARTHLY_BRANCHES[shichenIdx];

  const inShichenSec = shiftedSec % 7200;
  const isZheng = inShichenSec >= 3600;
  const secInHalf = isZheng ? (inShichenSec - 3600) : inShichenSec;
  const subKeIdx = secInHalf < 144 ? 0 : Math.min(4, Math.floor((secInHalf - 144) / 864) + 1);
  const shichenHalf = `${shichenChar}${isZheng ? '正' : '初'}`;
  const shichenKe = `${shichenHalf}${SUB_KE_LABELS[subKeIdx]}刻`;

  const ke100Idx = Math.min(99, Math.floor(totalSecDay / 864));
  const ke100Num = ke100Idx + 1; // 昼夜百刻第 1..100 刻（自夜半子正 00:00 起算）

  // 严格同相连续百刻格：totalBreathDay === (ke100Num - 1) * 135 + breathIndex，绝无正初刻跨界错相！
  const secInKe100 = totalSecDay - ke100Idx * 864;
  const breathIndex = Math.min(135, Math.max(1, Math.floor(secInKe100 / 6.4) + 1));
  const totalBreathDay = Math.min(13500, Math.max(1, ke100Idx * 135 + breathIndex)); // 昼夜累计 1..13,500 息
  const breathText = `${toChineseUpperNum(breathIndex)}息`;

  const cleanHex = String(hexChar || '丰').trim() || '丰';
  return {
    ganzhiYear, solarTerm, shichenHalf, shichenKe, ke100Num, breathIndex, totalBreathDay, breathText, hexChar: cleanHex,
    eotMin: Number(eotMin.toFixed(2)),
    code: `${ganzhiYear} · ${solarTerm} · ${shichenHalf} · 百刻第${ke100Num}刻${breathText} · ${cleanHex}`,
    shortBand: `${ganzhiYear}·${solarTerm}`,
    isoDateStr: `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`,
    clockStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} 111°E真太阳时`,
    hour
  };
}

/**
 * Automatically maps visitor's real 3D dwell stop + current altitude + live Wudang time
 * to one of the 4 Imperial Lacquer & Gold-Foil Collector Postcard Editions (ZERO choices needed!)
 */
export function resolveShichenDestiny(behavior = {}, dateInput = new Date(), stops = [], currentAlt = 1612) {
  const topId = behavior.topArtworkId || behavior.topStopId || null;
  const topStop = (stops || []).find((s) => s.id === topId) || null;

  let editionId = 'jinding_dawn';
  let customMemory = null;

  if (topStop) {
    if (topStop.id === 'taiji_master') {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，孤崖墨松间的云手山岚，已随此刻真太阳时落入此笺。`;
    } else if (topStop.id === 'twelve_beams') {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前细察最久，五云楼孤柱承十二梁的榫卯筋骨，已随丹墙晨色入笺。`;
    } else if (topStop.id === 'feishu_nanyan') {
      editionId = 'nanyan_cliff';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前停留最久，南岩绝壁间红白鼯鼠掠云之姿，已与山风一并封缄。`;
    } else if (topStop.id === 'xuanwu_summit') {
      editionId = 'jinding_dawn';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前久久仰望，天柱云穹的玄武双映与破晓金殿，已随此刻百刻时辰落印。`;
    } else if (topStop.actId === 'act1' || topStop.altitudeM <= 640 || topStop.motifId === 'taizipo_redwall') {
      editionId = 'taizipo_redwall';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，九曲丹墙与磨针回心处的一缕晨光，已为你落印封缄。`;
    } else if (topStop.actId === 'act2' || (topStop.altitudeM > 640 && topStop.altitudeM <= 820) || topStop.motifId === 'zixiao_music') {
      editionId = 'zixiao_music';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，展旗峰重檐歇山与孔雀蓝釉瓦色，已随清韵化入此笺。`;
    } else if (topStop.actId === 'act3' || (topStop.altitudeM > 820 && topStop.altitudeM <= 1520) || topStop.motifId === 'nanyan_cliff') {
      editionId = 'nanyan_cliff';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前凝望最久，独阳绝壁的元代石龙与百丈松风，已为你封入此笺。`;
    } else {
      editionId = 'jinding_dawn';
      customMemory = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前久久驻足，天柱峰永乐铜殿与紫金城晨光，已为你落印封缄。`;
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

  const motif = V7_MOTIFS.find((m) => m.id === editionId) || V7_MOTIFS[3];
  const daoist = computeDaoistTimestamp(dateInput, motif.hexChar);
  const memoryLine = customMemory || `沿一轴青云道登临海拔 ${motif.alt}m《${motif.fullTitle}》，此刻武当山色与四重时辰已为你鎏金封缄。`;

  const unlockedWonders = Array.isArray(behavior.unlockedWonders)
    ? behavior.unlockedWonders.filter((w) => !!CLOUD_WONDER_META[w])
    : [];

  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: topStop ? topStop.altitudeM : (motif.alt || currentAlt || 1612),
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine,
    sealChar: motif.hexChar,
    unlockedWonders,
    daoist,
    postmarkTilt: -0.17
  };
}

// --- Metallic Gold-Foil Linear Gradient Helper ---
function makeGoldFoilGradient(ctx, x0, y0, x1, y1, pal) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, pal.goldMid);
  g.addColorStop(0.28, pal.goldLight);
  g.addColorStop(0.54, pal.goldMid);
  g.addColorStop(0.78, pal.goldDeep);
  g.addColorStop(1.0, pal.goldLight);
  return g;
}

// --- Cached Imperial Gold Brocade Damask Tile ---
const brocadeCache = new Map();
function getBrocadeTile(palId) {
  if (brocadeCache.has(palId)) return brocadeCache.get(palId);
  const pal = LACQUER_PALETTES[palId] || LACQUER_PALETTES.crimson;
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const c = tile.getContext('2d');

  c.strokeStyle = 'rgba(255, 240, 200, 0.028)';
  c.lineWidth = 0.6;
  for (let i = 0; i < 128; i += 4) {
    c.beginPath(); c.moveTo(0, i); c.lineTo(128, i); c.stroke();
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.stroke();
  }

  c.strokeStyle = pal.brocadeGold;
  c.lineWidth = 1.05;
  const drawMotif = (cx, cy) => {
    c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, 17, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - 13);
    c.quadraticCurveTo(cx + 5, cy - 5, cx + 13, cy);
    c.quadraticCurveTo(cx + 5, cy + 5, cx, cy + 13);
    c.quadraticCurveTo(cx - 5, cy + 5, cx - 13, cy);
    c.quadraticCurveTo(cx - 5, cy - 5, cx, cy - 13);
    c.stroke();
    c.fillStyle = pal.brocadeGold;
    c.beginPath(); c.arc(cx, cy, 2.1, 0, Math.PI * 2); c.fill();
  };
  drawMotif(64, 64);
  drawMotif(0, 0); drawMotif(128, 0); drawMotif(0, 128); drawMotif(128, 128);

  c.strokeStyle = 'rgba(235, 198, 122, 0.08)';
  c.beginPath();
  c.moveTo(24, 64); c.lineTo(40, 64); c.moveTo(88, 64); c.lineTo(104, 64);
  c.moveTo(64, 24); c.lineTo(64, 40); c.moveTo(64, 88); c.lineTo(64, 104);
  c.stroke();

  brocadeCache.set(palId, tile);
  return tile;
}

// --- Cached Luminous Xuan Gold-Fleck Paper Tile for Back ---
const backPaperCache = new Map();
function getBackPaperTile(palId) {
  if (backPaperCache.has(palId)) return backPaperCache.get(palId);
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const tctx = tile.getContext('2d');
  const rnd = makeRng(hashString(palId) ^ 0x89f1);

  const imgData = tctx.createImageData(256, 256);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = rnd();
    const alpha = v > 0.70 ? Math.floor((v - 0.70) * 38) : 0;
    d[i] = 128; d[i + 1] = 114; d[i + 2] = 92; d[i + 3] = alpha;
  }
  tctx.putImageData(imgData, 0, 0);

  tctx.strokeStyle = 'rgba(138, 112, 74, 0.032)';
  tctx.lineWidth = 0.7;
  for (let y = 0; y < 256; y += 8) {
    tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(256, y); tctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const w = 1.2 + rnd() * 3.0, h = 0.9 + rnd() * 2.2;
    tctx.save();
    tctx.translate(x, y);
    tctx.rotate(rnd() * Math.PI);
    tctx.fillStyle = 'rgba(208, 166, 82, 0.36)';
    tctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    tctx.restore();
  }

  backPaperCache.set(palId, tile);
  return tile;
}

function tracePalaceWindowPath(ctx, x, y, w, h, cut) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.quadraticCurveTo(x + w - cut * 0.78, y + cut * 0.78, x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.quadraticCurveTo(x + w - cut * 0.78, y + h - cut * 0.78, x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.quadraticCurveTo(x + cut * 0.78, y + h - cut * 0.78, x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.quadraticCurveTo(x + cut * 0.78, y + cut * 0.78, x + cut, y);
  ctx.closePath();
}

function drawCornerFret(ctx, cx, cy, sx, sy, size, strokeStyle, lw) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(0, size); ctx.lineTo(0, 0); ctx.lineTo(size, 0);
  ctx.moveTo(size * 0.24, size * 0.76); ctx.lineTo(size * 0.24, size * 0.24);
  ctx.lineTo(size * 0.76, size * 0.24); ctx.lineTo(size * 0.76, size * 0.48);
  ctx.lineTo(size * 0.48, size * 0.48); ctx.lineTo(size * 0.48, size * 0.76);
  ctx.stroke();
  ctx.restore();
}

function drawAuspiciousCloud(ctx, cx, cy, w, strokeStyle, lw) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.48, cy + w * 0.08);
  ctx.bezierCurveTo(cx - w * 0.42, cy - w * 0.08, cx - w * 0.26, cy - w * 0.06, cx - w * 0.20, cy + w * 0.02);
  ctx.bezierCurveTo(cx - w * 0.14, cy - w * 0.18, cx + w * 0.14, cy - w * 0.18, cx + w * 0.20, cy + w * 0.02);
  ctx.bezierCurveTo(cx + w * 0.26, cy - w * 0.06, cx + w * 0.42, cy - w * 0.08, cx + w * 0.48, cy + w * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.30, cy + w * 0.10);
  ctx.quadraticCurveTo(cx, cy + w * 0.02, cx + w * 0.30, cy + w * 0.10);
  ctx.stroke();
  ctx.restore();
}

// Pure Canvas 2D Xuanwu Water-Fire Subtle Paper Watermark (玄武水火既济鎏金暗纹)
function drawXuanwuWatermark(ctx, cx, cy, r, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = pal.goldDeep;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = Math.max(1.2, r * 0.015);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer celestial compass halo + Northern 7-mansion star ticks
  ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();

  // Domed tortoise carapace + hexagonal center scute
  ctx.beginPath();
  ctx.moveTo(-r * 0.46, r * 0.24);
  ctx.bezierCurveTo(-r * 0.36, -r * 0.34, r * 0.36, -r * 0.34, r * 0.46, r * 0.24);
  ctx.quadraticCurveTo(0, r * 0.38, -r * 0.46, r * 0.24);
  ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    const px = Math.cos(a) * r * 0.18;
    const py = r * 0.05 + Math.sin(a) * r * 0.14;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Coiling celestial serpent S-curve arching over shell
  ctx.beginPath();
  ctx.moveTo(r * 0.48, r * 0.18);
  ctx.bezierCurveTo(r * 0.64, -r * 0.04, r * 0.44, -r * 0.44, r * 0.10, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.18, -r * 0.50, -r * 0.26, -r * 0.22, -r * 0.06, -r * 0.16);
  ctx.bezierCurveTo(r * 0.12, -r * 0.10, -r * 0.16, -r * 0.38, -r * 0.42, -r * 0.20);
  ctx.stroke();

  // Subtle Bagua cardinal ticks
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
    ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    ctx.stroke();
  }
  ctx.restore();
}

// Unlocked Cloud-Sea IP Collector Cachets (太极拨云 / 福鼠临崖 / 玄武既济)
function drawCloudWonderCachets(ctx, startX, cy, sc, unlockedIds) {
  if (!Array.isArray(unlockedIds) || !unlockedIds.length) return;
  const r = Math.round(31 * sc);
  const gap = Math.round(74 * sc);
  unlockedIds.slice(0, 3).forEach((id, idx) => {
    const meta = CLOUD_WONDER_META[id];
    if (!meta) return;
    const cx = startX + idx * gap;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((idx - 1) * 0.07);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.84;
    ctx.strokeStyle = meta.color;
    ctx.fillStyle = meta.color;
    ctx.lineWidth = Math.max(1.3, 1.5 * sc);

    // Double vintage postal cachet ring
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 0.85 * sc);
    ctx.beginPath(); ctx.arc(0, 0, r - Math.round(3.5 * sc), 0, Math.PI * 2); ctx.stroke();

    // Minimalist vector emblem in upper half of cachet
    ctx.lineWidth = Math.max(1.1, 1.3 * sc);
    ctx.lineCap = 'round';
    if (id === 'feishu_nanyan') {
      // Gliding flying squirrel silhouette (winged diamond + curled tail!)
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.36, -r * 0.30, r * 0.40, -r * 0.04);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.06, 0, r * 0.08);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.06, -r * 0.40, -r * 0.04);
      ctx.quadraticCurveTo(-r * 0.36, -r * 0.30, 0, -r * 0.46);
      ctx.stroke();
    } else if (id === 'taiji_cloud') {
      const tr = r * 0.25;
      ctx.beginPath(); ctx.arc(0, -r * 0.22, tr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.22 - tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, -r * 0.22 + tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, true);
      ctx.stroke();
    } else {
      // Xuanwu star-arc + carapace curve
      ctx.beginPath();
      ctx.arc(0, -r * 0.06, r * 0.30, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      for (const [sx, sy] of [[-r * 0.22, -r * 0.38], [0, -r * 0.46], [r * 0.22, -r * 0.38]]) {
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.3, 1.5 * sc), 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.font = `700 ${Math.round(10.5 * sc)}px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.label, 0, r * 0.36);
    ctx.restore();
  });
}

// 朱砂白文方印（阴文：朱红印底 + 浅色/留白文字，符合传统篆刻白文规制）
function drawImperialSeal(ctx, x, y, size, ch, pal, seed = 42, onDark = false) {
  const charClean = String(ch || '道').trim().slice(0, 1) || '道';
  const rnd = makeRng((seed >>> 0) ^ charClean.charCodeAt(0) * 9973);
  const px = Math.max(96, Math.ceil(size * 2.2));
  const off = document.createElement('canvas');
  off.width = px;
  off.height = px;
  const octx = off.getContext('2d');
  const pad = px * 0.055;
  const inner = px - pad * 2;
  const sealBg = onDark ? '#A5291E' : '#94281E';

  octx.save();
  octx.fillStyle = sealBg;
  octx.beginPath();
  const segs = 12;
  const jit = () => (rnd() - 0.5) * px * 0.018;
  octx.moveTo(pad + jit(), pad + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + (inner * i) / segs + jit(), pad + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + inner + jit(), pad + (inner * i) / segs + jit());
  for (let i = 1; i <= segs; i++) octx.lineTo(pad + inner - (inner * i) / segs + jit(), pad + inner + jit());
  for (let i = 1; i < segs; i++) octx.lineTo(pad + jit(), pad + inner - (inner * i) / segs + jit());
  octx.closePath();
  octx.fill();

  const bPad = px * 0.135;
  if (onDark) {
    octx.strokeStyle = '#F9E6B3';
    octx.lineWidth = Math.max(2.2, px * 0.030);
    octx.strokeRect(bPad, bPad, px - bPad * 2, px - bPad * 2);
    octx.fillStyle = '#FDF2D2';
    octx.font = `700 ${Math.round(px * 0.54)}px ${FONT_SERIF}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(charClean, px * 0.5, px * 0.535);
  } else {
    octx.globalCompositeOperation = 'destination-out';
    octx.strokeStyle = 'rgba(0,0,0,0.92)';
    octx.lineWidth = Math.max(2, px * 0.026);
    octx.strokeRect(bPad, bPad, px - bPad * 2, px - bPad * 2);
    octx.fillStyle = 'rgba(0,0,0,0.97)';
    octx.font = `700 ${Math.round(px * 0.54)}px ${FONT_SERIF}`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(charClean, px * 0.5, px * 0.535);
    for (let i = 0; i < 46; i++) {
      const sx = pad + rnd() * inner, sy = pad + rnd() * inner;
      octx.fillStyle = `rgba(0,0,0,${(0.14 + rnd() * 0.36).toFixed(2)})`;
      octx.beginPath(); octx.arc(sx, sy, (0.007 + rnd() * 0.018) * px, 0, Math.PI * 2); octx.fill();
    }
  }
  octx.restore();

  ctx.save();
  ctx.translate(x + size * 0.5, y + size * 0.5);
  if (onDark) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = size * 0.16;
    ctx.shadowOffsetY = size * 0.06;
    ctx.drawImage(off, -size * 0.5, -size * 0.5, size, size);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.2, size * 0.025);
    ctx.strokeRect(-size * 0.53, -size * 0.53, size * 1.06, size * 1.06);
  } else {
    ctx.rotate((rnd() - 0.5) * 0.04);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(off, -size * 0.5, -size * 0.5, size, size);
  }
  ctx.restore();
}

function drawGoldLeadSeal(ctx, cx, cy, w, h, text, pal) {
  const chars = Array.from(String(text || '太和')).slice(0, 2);
  ctx.save();
  ctx.translate(cx, cy);
  const g = makeGoldFoilGradient(ctx, -w * 0.5, -h * 0.5, w * 0.5, h * 0.5, pal);
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(1.4, w * 0.085);
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.5, w, h, w * 0.46);
  ctx.stroke();
  ctx.fillStyle = g;
  ctx.font = `700 ${Math.round(w * 0.52)}px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chars[0] || '太', 0, -h * 0.19);
  ctx.fillText(chars[1] || '和', 0, h * 0.21);
  ctx.restore();
}

const VERT_PUNCT_TOP_RIGHT = new Set(['，', '。', '、', '；', '：', '！', '？']);
const VERT_PUNCT_ROTATE = new Set(['「', '」', '『', '』', '《', '》', '（', '）', '—', '…']);

function drawVerticalText(ctx, text, cx, topY, stepY) {
  const chars = Array.from(String(text || ''));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const y = topY + idx * stepY;
    if (VERT_PUNCT_TOP_RIGHT.has(ch)) {
      // Authentic traditional East Asian vertical typography: place commas & periods in upper-right cell corner!
      ctx.fillText(ch, cx + stepY * 0.28, y - stepY * 0.22);
    } else if (VERT_PUNCT_ROTATE.has(ch)) {
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(ch, cx, y);
    }
  });
  return topY + chars.length * stepY;
}

function drawColorPhotoStamp(ctx, sx, sy, sw, sh, stamp, onAsyncReady) {
  ctx.save();
  ctx.shadowColor = 'rgba(24, 18, 12, 0.26)';
  ctx.shadowBlur = Math.max(6, sw * 0.075);
  ctx.shadowOffsetX = Math.max(1, sw * 0.015);
  ctx.shadowOffsetY = Math.max(3, sw * 0.028);

  const scale = 2;
  const cw = Math.ceil(sw * scale);
  const ch = Math.ceil(sh * scale);
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const octx = off.getContext('2d');

  octx.fillStyle = '#FCF7EC';
  octx.fillRect(0, 0, cw, ch);

  const pad = Math.round(cw * 0.082);
  const ix = pad, iy = pad, iw = cw - pad * 2, ih = ch - pad * 2;

  octx.save();
  octx.beginPath();
  octx.rect(ix, iy, iw, ih);
  octx.clip();

  octx.fillStyle = stamp.bandColor;
  octx.fillRect(ix, iy, iw, ih);

  const img = stamp.img ? ensureArtworkImage(stamp.img, onAsyncReady) : null;
  if (img) {
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const [cx, cy, cwR, chR] = stamp.crop || [0.05, 0.05, 0.9, 0.9];
    const srcW = nw * cwR, srcH = nh * chR;
    const dstH = ih * 0.77;
    const srcAR = srcW / srcH, dstAR = iw / dstH;
    let fx = nw * cx, fy = nh * cy, fw = srcW, fh = srcH;
    if (srcAR > dstAR) { fw = srcH * dstAR; fx += (srcW - fw) * 0.5; }
    else { fh = srcW / dstAR; fy += (srcH - fh) * 0.5; }
    octx.filter = 'contrast(1.10) saturate(1.18)';
    octx.drawImage(img, fx, fy, fw, fh, ix, iy, iw, dstH);
    octx.filter = 'none';

    const tg = octx.createLinearGradient(ix, iy, ix, iy + ih * 0.22);
    tg.addColorStop(0, 'rgba(18, 14, 10, 0.48)');
    tg.addColorStop(1, 'rgba(18, 14, 10, 0)');
    octx.fillStyle = tg;
    octx.fillRect(ix, iy, iw, ih * 0.22);
  }

  octx.fillStyle = stamp.bandColor;
  octx.fillRect(ix, iy + ih * 0.76, iw, ih * 0.24);

  octx.strokeStyle = stamp.goldColor;
  octx.lineWidth = Math.max(1.8, cw * 0.008);
  octx.strokeRect(ix + 5, iy + 5, iw - 10, ih - 10);

  octx.fillStyle = '#FCF7EC';
  octx.font = `600 ${Math.round(cw * 0.088)}px ${FONT_SERIF}`;
  octx.textAlign = 'left';
  octx.textBaseline = 'bottom';
  octx.fillText(stamp.name, ix + iw * 0.08, iy + ih * 0.945);

  octx.fillStyle = stamp.goldColor;
  octx.font = `600 ${Math.round(cw * 0.068)}px ${FONT_SERIF}`;
  octx.textAlign = 'right';
  octx.fillText(stamp.value, ix + iw * 0.92, iy + ih * 0.945);

  octx.fillStyle = 'rgba(255, 248, 232, 0.95)';
  octx.font = `500 ${Math.round(cw * 0.056)}px ${FONT_SERIF}`;
  octx.textAlign = 'left';
  octx.textBaseline = 'top';
  octx.fillText('武当邮驿 · 仙山', ix + iw * 0.08, iy + ih * 0.06);

  octx.restore();

  octx.globalCompositeOperation = 'destination-out';
  const toothR = cw * 0.028;
  const stepX = cw / 10, stepY = ch / 12;
  for (let i = 1; i < 10; i++) {
    octx.beginPath(); octx.arc(i * stepX, 0, toothR, 0, Math.PI * 2); octx.fill();
    octx.beginPath(); octx.arc(i * stepX, ch, toothR, 0, Math.PI * 2); octx.fill();
  }
  for (let j = 1; j < 12; j++) {
    octx.beginPath(); octx.arc(0, j * stepY, toothR, 0, Math.PI * 2); octx.fill();
    octx.beginPath(); octx.arc(cw, j * stepY, toothR, 0, Math.PI * 2); octx.fill();
  }

  ctx.drawImage(off, sx, sy, sw, sh);
  ctx.restore();
}

function drawCircularPostmark(ctx, cx, cy, radius, config, pal, seed) {
  const daoist = config.daoist;
  const ed = config.motif || config.edition || V7_MOTIFS[0];
  const rnd = makeRng((seed || 101) ^ 0x3b81);
  const tilt = config.postmarkTilt ?? -0.17;

  const bufW = Math.ceil(radius * 4.4);
  const bufH = Math.ceil(radius * 2.7);
  const off = document.createElement('canvas');
  off.width = bufW;
  off.height = bufH;
  const octx = off.getContext('2d');
  const ox = radius * 1.32;
  const oy = bufH * 0.5;
  const ink = pal.id === 'crimson' ? 'rgba(130, 34, 26, 0.84)' : 'rgba(26, 52, 62, 0.84)';

  octx.save();
  octx.strokeStyle = ink;
  octx.fillStyle = ink;

  octx.lineWidth = Math.max(2.3, radius * 0.042);
  octx.beginPath(); octx.arc(ox, oy, radius, 0, Math.PI * 2); octx.stroke();

  octx.lineWidth = Math.max(1.0, radius * 0.017);
  octx.beginPath(); octx.arc(ox, oy, radius * 0.89, 0, Math.PI * 2); octx.stroke();

  const railY = radius * 0.255;
  const railX = Math.sqrt(Math.max(0, (radius * 0.88) ** 2 - railY ** 2));
  octx.lineWidth = Math.max(1.2, radius * 0.02);
  octx.beginPath();
  octx.moveTo(ox - railX, oy - railY); octx.lineTo(ox + railX, oy - railY);
  octx.moveTo(ox - railX, oy + railY); octx.lineTo(ox + railX, oy + railY);
  octx.stroke();

  const topChars = Array.from('中国·湖北武当山');
  octx.font = `600 ${Math.round(radius * 0.165)}px ${FONT_SERIF}`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  const topSpan = Math.PI * 0.64;
  topChars.forEach((ch, idx) => {
    const a = -Math.PI / 2 - topSpan / 2 + (topSpan * idx) / (topChars.length - 1);
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a + Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  const botChars = Array.from(`ALT ${ed.alt}M·${daoist.hexChar}`);
  octx.font = `600 ${Math.round(radius * 0.134)}px ${FONT_SANS}`;
  const botSpan = Math.PI * 0.54;
  botChars.forEach((ch, idx) => {
    const a = Math.PI / 2 + botSpan / 2 - (botSpan * idx) / (botChars.length - 1);
    octx.save();
    octx.translate(ox + Math.cos(a) * radius * 0.68, oy + Math.sin(a) * radius * 0.68);
    octx.rotate(a - Math.PI / 2);
    octx.fillText(ch, 0, 0);
    octx.restore();
  });

  octx.font = `700 ${Math.round(radius * 0.128)}px ${FONT_SERIF}`;
  octx.fillText(`${daoist.shortBand}·${daoist.shichenHalf}第${daoist.ke100Num}刻`, ox, oy - radius * 0.058, radius * 1.16);
  octx.font = `500 ${Math.round(radius * 0.112)}px ${FONT_SANS}`;
  octx.fillText(`${daoist.isoDateStr}·${daoist.breathText}`, ox, oy + radius * 0.115, radius * 1.16);

  octx.lineWidth = Math.max(1.3, radius * 0.023);
  const waveStart = ox + radius * 1.08;
  const waveLen = radius * 1.66;
  [-0.34, 0, 0.34].forEach((offsetFrac) => {
    const baseY = oy + offsetFrac * radius;
    octx.beginPath();
    for (let x = 0; x <= waveLen; x += 3) {
      const y = baseY + Math.sin((x / waveLen) * Math.PI * 4.2) * radius * 0.085;
      if (x === 0) octx.moveTo(waveStart + x, y); else octx.lineTo(waveStart + x, y);
    }
    octx.stroke();
  });

  octx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 110; i++) {
    const gx = rnd() * bufW, gy = rnd() * bufH;
    octx.fillStyle = `rgba(0,0,0,${(0.12 + rnd() * 0.34).toFixed(2)})`;
    octx.beginPath(); octx.arc(gx, gy, 0.7 + rnd() * (radius * 0.020), 0, Math.PI * 2); octx.fill();
  }
  octx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(off, -ox, -oy);
  ctx.restore();
}

function drawQinglvGoldLandscape(ctx, W, H, pal, sc) {
  ctx.save();
  const clipM = Math.round(32 * sc);
  ctx.beginPath();
  ctx.rect(clipM, H * 0.58, W - clipM * 2, H - clipM - H * 0.58);
  ctx.clip();

  const drawPeakLayer = (pts, topCol, botCol, goldRimAlpha, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const minY = Math.min(...pts.map((p) => p[1]));
    const grad = ctx.createLinearGradient(0, minY, 0, H - clipM);
    grad.addColorStop(0, topCol);
    grad.addColorStop(0.68, botCol);
    grad.addColorStop(1, 'rgba(249, 243, 230, 0.05)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(pts[0][0], H);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [nx, ny] = pts[i];
      ctx.quadraticCurveTo(px, py, (px + nx) * 0.5, (py + ny) * 0.5);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.lineTo(last[0], H);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = goldRimAlpha;
    ctx.strokeStyle = pal.goldMid;
    ctx.lineWidth = Math.max(1.1, 1.5 * sc);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [nx, ny] = pts[i];
      ctx.quadraticCurveTo(px, py, (px + nx) * 0.5, (py + ny) * 0.5);
    }
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
    ctx.restore();
  };

  drawPeakLayer(
    [
      [0, H * 0.89], [W * 0.14, H * 0.78], [W * 0.28, H * 0.85], [W * 0.45, H * 0.76],
      [W * 0.62, H * 0.82], [W * 0.76, H * 0.68], [W * 0.87, H * 0.74], [W, H * 0.83]
    ],
    pal.qinglvPeak1, pal.qinglvPeak2, 0.45, 0.24
  );
  drawPeakLayer(
    [
      [0, H * 0.93], [W * 0.10, H * 0.84], [W * 0.24, H * 0.89], [W * 0.40, H * 0.83],
      [W * 0.56, H * 0.88], [W * 0.71, H * 0.75], [W * 0.84, H * 0.79], [W * 0.93, H * 0.73], [W, H * 0.86]
    ],
    pal.qinglvPeak2, pal.qinglvPeak3, 0.65, 0.30
  );
  drawPeakLayer(
    [
      [0, H * 0.96], [W * 0.22, H * 0.90], [W * 0.52, H * 0.92],
      [W * 0.74, H * 0.84], [W * 0.90, H * 0.88], [W, H * 0.94]
    ],
    pal.qinglvPeak3, '#D4B06A', 0.55, 0.22
  );

  const gx = W * 0.762, gy = H * 0.708;
  ctx.save();
  ctx.fillStyle = pal.goldDeep;
  ctx.globalAlpha = 0.68;
  ctx.beginPath();
  ctx.moveTo(gx - 22 * sc, gy + 6 * sc);
  ctx.quadraticCurveTo(gx, gy - 11 * sc, gx + 22 * sc, gy + 6 * sc);
  ctx.lineTo(gx + 15 * sc, gy + 12 * sc);
  ctx.lineTo(gx - 15 * sc, gy + 12 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(gx - 10 * sc, gy + 12 * sc, 20 * sc, 10 * sc);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.65)';
  ctx.lineWidth = Math.max(2, 3.2 * sc);
  ctx.beginPath();
  ctx.moveTo(W * 0.54, H * 0.845);
  ctx.bezierCurveTo(W * 0.65, H * 0.81, W * 0.76, H * 0.86, W * 0.92, H * 0.82);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function wrapCharsToLines(ctx, text, maxW, maxLines = 4) {
  const lines = [];
  let cur = '';
  for (const ch of Array.from(String(text || ''))) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
      if (lines.length >= maxLines) return lines;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function getCardSeed(config) {
  return hashSeed(
    config.pressX ?? 0.5,
    config.pressY ?? 0.48,
    config.sealTimestampMs ?? Date.now(),
    config.altitude ?? 1612
  );
}

/* ============================================================================
   1. RENDER FRONT SIDE (正面 · 宫墙漆金织锦 + 烫金雕花宫窗 + 实拍武当彩色大片)
   ============================================================================ */
export function renderPostcardFront(canvas, config, onAsyncReady = null) {
  if (!canvas || !config) return null;
  if (canvas.width !== 1440) canvas.width = 1440;
  if (canvas.height !== 960) canvas.height = 960;
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const sc = W / 1440;

  const bg = ctx.createRadialGradient(W * 0.34, H * 0.38, W * 0.06, W * 0.52, H * 0.50, W * 0.82);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(0.58, pal.bgMid);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const pat = ctx.createPattern(getBrocadeTile(pal.id), 'repeat');
  if (pat) {
    ctx.save(); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  const m = Math.round(30 * sc);
  const goldGrad = makeGoldFoilGradient(ctx, 0, 0, W, H, pal);
  ctx.save();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2.0, 2.6 * sc);
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  const m2 = m + Math.round(10 * sc);
  ctx.strokeStyle = 'rgba(235, 198, 122, 0.45)';
  ctx.lineWidth = Math.max(1.0, 1.1 * sc);
  ctx.strokeRect(m2, m2, W - m2 * 2, H - m2 * 2);

  const fSize = Math.round(44 * sc);
  const fOff = m + Math.round(14 * sc);
  drawCornerFret(ctx, fOff, fOff, 1, 1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, W - fOff, fOff, -1, 1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, fOff, H - fOff, 1, -1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  drawCornerFret(ctx, W - fOff, H - fOff, -1, -1, fSize, goldGrad, Math.max(1.5, 1.8 * sc));
  ctx.restore();

  const wx = m + Math.round(42 * sc);
  const wy = m + Math.round(44 * sc);
  const ww = Math.round(W * 0.678);
  const wh = H - m * 2 - Math.round(112 * sc);
  const wCut = Math.round(44 * sc);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.56)';
  ctx.shadowBlur = Math.round(28 * sc);
  ctx.shadowOffsetY = Math.round(10 * sc);
  tracePalaceWindowPath(ctx, wx - Math.round(10 * sc), wy - Math.round(10 * sc), ww + Math.round(20 * sc), wh + Math.round(20 * sc), wCut + Math.round(4 * sc));
  ctx.fillStyle = pal.bgBot;
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.clip();

  const srcImg = ed.img ? ensureArtworkImage(ed.img, onAsyncReady) : null;
  if (srcImg) {
    const iw = srcImg.naturalWidth || srcImg.width || 1;
    const ih = srcImg.naturalHeight || srcImg.height || 1;
    const [cx, cy, cwR, chR] = ed.crop || [0, 0, 1, 1];
    const sx = iw * cx, sy = ih * cy, sw = iw * cwR, sh = ih * chR;
    const srcAR = sw / sh, dstAR = ww / wh;
    let fx = sx, fy = sy, fw = sw, fh = sh;
    if (srcAR > dstAR) { fw = sh * dstAR; fx = sx + (sw - fw) * 0.5; }
    else { fh = sw / dstAR; fy = sy + (sh - fh) * 0.5; }
    ctx.filter = 'contrast(1.08) saturate(1.18)';
    ctx.drawImage(srcImg, fx, fy, fw, fh, wx, wy, ww, wh);
    ctx.filter = 'none';

    const glow = ctx.createRadialGradient(wx + ww * 0.32, wy + wh * 0.22, ww * 0.05, wx + ww * 0.5, wy + wh * 0.5, ww * 0.72);
    glow.addColorStop(0, 'rgba(255, 232, 178, 0.14)');
    glow.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
    glow.addColorStop(1, 'rgba(10, 8, 6, 0.34)');
    ctx.fillStyle = glow;
    ctx.fillRect(wx, wy, ww, wh);
  } else {
    ctx.fillStyle = '#18202A';
    ctx.fillRect(wx, wy, ww, wh);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.lineWidth = Math.round(14 * sc);
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  const winGold = makeGoldFoilGradient(ctx, wx, wy, wx + ww, wy + wh, pal);
  ctx.strokeStyle = winGold;
  ctx.lineWidth = Math.max(2.6, 3.4 * sc);
  tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 242, 200, 0.62)';
  ctx.lineWidth = Math.max(1.1, 1.4 * sc);
  tracePalaceWindowPath(ctx, wx - Math.round(9 * sc), wy - Math.round(9 * sc), ww + Math.round(18 * sc), wh + Math.round(18 * sc), wCut + Math.round(3 * sc));
  ctx.stroke();
  ctx.restore();

  const capY = wy + wh + Math.round(38 * sc);
  ctx.save();
  ctx.fillStyle = 'rgba(246, 224, 170, 0.84)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`大岳太和 · 太极武当  ｜  ${ed.placeTag}`, wx + Math.round(28 * sc), capY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(246, 224, 170, 0.68)';
  ctx.fillText(`ALT ${ed.alt}M  ·  ${ed.coords}`, wx + ww - Math.round(14 * sc), capY);
  ctx.restore();

  const rLeft = wx + ww + Math.round(36 * sc);
  const rRight = W - m - Math.round(32 * sc);
  const rCx = (rLeft + rRight) * 0.5;

  ctx.save();
  const haloY = wy + Math.round(230 * sc);
  const haloR = Math.round(132 * sc);
  ctx.strokeStyle = 'rgba(235, 198, 122, 0.22)';
  ctx.lineWidth = Math.max(1, 1.3 * sc);
  ctx.beginPath(); ctx.arc(rCx, haloY, haloR, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([4 * sc, 5 * sc]);
  ctx.beginPath(); ctx.arc(rCx, haloY, haloR - Math.round(11 * sc), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const cartW = Math.round(88 * sc);
  const cartH = Math.round(310 * sc);
  const cartX = rCx - cartW * 0.5;
  const cartY = wy + Math.round(52 * sc);
  const plaqueGold = makeGoldFoilGradient(ctx, cartX, cartY, cartX + cartW, cartY + cartH, pal);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.50)';
  ctx.shadowBlur = Math.round(22 * sc);
  ctx.shadowOffsetY = Math.round(8 * sc);
  ctx.fillStyle = pal.bgBot;
  ctx.fillRect(cartX, cartY, cartW, cartH);
  ctx.restore();

  ctx.save();
  const innerGlow = ctx.createLinearGradient(cartX, cartY, cartX + cartW, cartY + cartH);
  innerGlow.addColorStop(0, 'rgba(255, 240, 196, 0.14)');
  innerGlow.addColorStop(0.5, 'rgba(212, 175, 106, 0.04)');
  innerGlow.addColorStop(1, 'rgba(255, 240, 196, 0.10)');
  ctx.fillStyle = innerGlow;
  ctx.fillRect(cartX, cartY, cartW, cartH);

  ctx.strokeStyle = plaqueGold;
  ctx.lineWidth = Math.max(2.2, 2.8 * sc);
  ctx.strokeRect(cartX, cartY, cartW, cartH);
  ctx.strokeStyle = 'rgba(255, 243, 204, 0.55)';
  ctx.lineWidth = Math.max(0.9, 1.1 * sc);
  ctx.strokeRect(cartX + Math.round(7 * sc), cartY + Math.round(7 * sc), cartW - Math.round(14 * sc), cartH - Math.round(14 * sc));

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = Math.round(6 * sc);
  ctx.shadowOffsetY = Math.round(2.5 * sc);
  ctx.fillStyle = plaqueGold;
  ctx.font = `700 ${Math.round(48 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.verticalTitle, cartX + cartW * 0.5, cartY + Math.round(62 * sc), Math.round(62 * sc));
  ctx.restore();

  drawGoldLeadSeal(ctx, cartX + cartW + Math.round(32 * sc), cartY + Math.round(32 * sc), Math.round(28 * sc), Math.round(58 * sc), ed.leadSeal, pal);
  ctx.save();
  ctx.fillStyle = 'rgba(248, 228, 176, 0.78)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.eraYear, cartX + cartW + Math.round(32 * sc), cartY + Math.round(88 * sc), Math.round(22 * sc));

  const subX = cartX - Math.round(34 * sc);
  ctx.fillStyle = 'rgba(252, 240, 212, 0.85)';
  ctx.font = `400 ${Math.round(16.5 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, ed.verticalSub, subX, cartY + Math.round(28 * sc), Math.round(24 * sc));

  ctx.fillStyle = pal.goldMid;
  ctx.font = `500 ${Math.round(14 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, `${daoist.ganzhiYear}${daoist.solarTerm}${daoist.shichenHalf}第${daoist.ke100Num}刻`, subX, cartY + Math.round(256 * sc), Math.round(21 * sc));
  ctx.restore();

  const sealSize = Math.round(88 * sc);
  const sealX = rCx - sealSize * 0.5;
  const sealY = wy + wh - sealSize - Math.round(34 * sc);
  drawAuspiciousCloud(ctx, rCx, sealY - Math.round(44 * sc), Math.round(108 * sc), plaqueGold, Math.max(1.4, 1.8 * sc));
  drawImperialSeal(ctx, sealX, sealY, sealSize, config.sealChar || ed.hexChar, pal, seed, true);

  ctx.save();
  ctx.fillStyle = 'rgba(246, 224, 170, 0.84)';
  ctx.font = `500 ${Math.round(15 * sc)}px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${ed.mountainTitle}典藏印`, rCx, sealY + sealSize + Math.round(30 * sc));
  ctx.restore();

  return { sealBox: { x: sealX, y: sealY, size: sealSize }, fingerprintHex: seed.toString(16).toUpperCase().padStart(8, '0') };
}

/* ============================================================================
   2. RENDER BACK SIDE (背面 · 漆金包边 + 千里江山青绿描金 + 5栏朱丝栏花笺 + 真彩齿孔邮票)
   ============================================================================ */
export function renderPostcardBack(canvas, config, onAsyncReady = null) {
  if (!canvas || !config) return null;
  if (canvas.width !== 1440) canvas.width = 1440;
  if (canvas.height !== 960) canvas.height = 960;
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const stamp = POSTCARD_STAMPS[config.stampId || ed.stampId] || POSTCARD_STAMPS.jinding_gold;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const sc = W / 1440;

  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, pal.backTint);
  bg.addColorStop(1, pal.backTintBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const bPat = ctx.createPattern(getBackPaperTile(pal.id), 'repeat');
  if (bPat) {
    ctx.save(); ctx.fillStyle = bPat; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  drawQinglvGoldLandscape(ctx, W, H, pal, sc);

  const trim = Math.round(14 * sc);
  ctx.save();
  ctx.strokeStyle = pal.trimColor;
  ctx.lineWidth = trim * 2;
  ctx.strokeRect(0, 0, W, H);

  const m = Math.round(30 * sc);
  const goldGrad = makeGoldFoilGradient(ctx, m, m, W - m, H - m, pal);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(1.5, 2.0 * sc);
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  const cf = Math.round(28 * sc);
  drawCornerFret(ctx, m + Math.round(7 * sc), m + Math.round(7 * sc), 1, 1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, W - m - Math.round(7 * sc), m + Math.round(7 * sc), -1, 1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, m + Math.round(7 * sc), H - m - Math.round(7 * sc), 1, -1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));
  drawCornerFret(ctx, W - m - Math.round(7 * sc), H - m - Math.round(7 * sc), -1, -1, cf, pal.goldMid, Math.max(1.1, 1.3 * sc));

  const zipX = m + Math.round(44 * sc);
  const zipY = m + Math.round(34 * sc);
  const boxW = Math.round(38 * sc);
  const boxH = Math.round(44 * sc);
  const boxGap = Math.round(10 * sc);
  ['4', '4', '2', '7', '1', '4'].forEach((d, idx) => {
    const bx = zipX + idx * (boxW + boxGap);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
    ctx.fillRect(bx, zipY, boxW, boxH);
    ctx.strokeStyle = 'rgba(148, 40, 30, 0.56)';
    ctx.lineWidth = Math.max(1.3, 1.6 * sc);
    ctx.strokeRect(bx, zipY, boxW, boxH);
    ctx.fillStyle = '#8E261C';
    ctx.font = `700 ${Math.round(23 * sc)}px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d, bx + boxW * 0.5, zipY + boxH * 0.54);
  });

  ctx.fillStyle = '#6B6256';
  ctx.font = `500 ${Math.round(13.5 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('武当山时辰纪念笺  ·  湖北十堰', zipX, zipY + boxH + Math.round(25 * sc));

  const midX = Math.round(W * 0.538);
  const divTop = m + Math.round(48 * sc);
  const divBot = H - m - Math.round(62 * sc);
  const divMidY = (divTop + divBot) * 0.5;
  const medR = Math.round(13 * sc);

  ctx.strokeStyle = 'rgba(166, 130, 64, 0.42)';
  ctx.lineWidth = Math.max(1.1, 1.3 * sc);
  ctx.beginPath();
  ctx.moveTo(midX, divTop); ctx.lineTo(midX, divMidY - medR - Math.round(14 * sc));
  ctx.moveTo(midX, divMidY + medR + Math.round(14 * sc)); ctx.lineTo(midX, divBot);
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = pal.goldDeep;
  ctx.lineWidth = Math.max(1.3, 1.6 * sc);
  ctx.beginPath(); ctx.arc(midX, divMidY, medR, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, divMidY - medR * 0.5, medR * 0.5, -Math.PI / 2, Math.PI / 2);
  ctx.arc(midX, divMidY + medR * 0.5, medR * 0.5, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#6A5126';
  ctx.font = `600 ${Math.round(13 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('POSTCARD  ·  武当云海时辰笺', midX, m + Math.round(28 * sc));

  const fLeft = zipX;
  const fRight = midX - Math.round(44 * sc);
  const fW = fRight - fLeft;
  const fTop = zipY + boxH + Math.round(54 * sc);
  const fBot = H - m - Math.round(78 * sc);
  const fH = fBot - fTop;

  const colCount = 5;
  const colW = fW / colCount;

  ctx.fillStyle = 'rgba(252, 247, 238, 0.56)';
  ctx.fillRect(fLeft, fTop, fW, fH);

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 40, 30, 0.48)';
  ctx.lineWidth = Math.max(1.3, 1.6 * sc);
  ctx.strokeRect(fLeft, fTop, fW, fH);

  const railGap = Math.round(7 * sc);
  ctx.lineWidth = Math.max(0.8, 0.95 * sc);
  ctx.beginPath();
  ctx.moveTo(fLeft, fTop + railGap); ctx.lineTo(fRight, fTop + railGap);
  ctx.moveTo(fLeft, fBot - railGap); ctx.lineTo(fRight, fBot - railGap);
  for (let i = 1; i < colCount; i++) {
    const lx = fLeft + i * colW;
    ctx.moveTo(lx, fTop + railGap);
    ctx.lineTo(lx, fBot - railGap);
  }
  ctx.stroke();

  const fyX = fLeft + fW * 0.5;
  ctx.fillStyle = 'rgba(148, 40, 30, 0.56)';
  ctx.beginPath();
  ctx.moveTo(fyX - 20 * sc, fTop); ctx.lineTo(fyX + 20 * sc, fTop);
  ctx.lineTo(fyX + 12 * sc, fTop + railGap); ctx.lineTo(fyX - 12 * sc, fTop + railGap);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const rColX = fLeft + (colCount - 0.5) * colW;
  ctx.fillStyle = '#1C222B';
  ctx.font = `700 ${Math.round(31 * sc)}px ${FONT_KAI}`;
  drawVerticalText(ctx, ed.salutation, rColX, fTop + Math.round(62 * sc), Math.round(42 * sc));

  ctx.fillStyle = '#735520';
  ctx.font = `600 ${Math.round(16.5 * sc)}px ${FONT_SERIF}`;
  drawVerticalText(ctx, `${daoist.ganzhiYear}${daoist.solarTerm}`, rColX, fBot - Math.round(146 * sc), Math.round(24 * sc));

  const NO_HEAD_PUNCT = new Set(['，', '。', '、', '；', '：', '！', '？', '”', '’', '》', '）']);
  const msgChars = Array.from(ed.letter.replace(/\s+/g, ''));
  const targetPerCol = Math.ceil(msgChars.length / 3);
  const stepV = Math.min(Math.round(38 * sc), Math.floor((fH - Math.round(92 * sc)) / Math.max(10, targetPerCol + 1)));

  ctx.fillStyle = '#242B34';
  ctx.font = `400 ${Math.round(29 * sc)}px ${FONT_KAI}`;
  let idx = 0;
  for (let col = colCount - 2; col >= 1 && idx < msgChars.length; col--) {
    const cx = fLeft + (col + 0.5) * colW;
    let end = Math.min(msgChars.length, idx + targetPerCol);
    if (end < msgChars.length && NO_HEAD_PUNCT.has(msgChars[end])) end = Math.min(msgChars.length, end + 1);
    drawVerticalText(ctx, msgChars.slice(idx, end).join(''), cx, fTop + Math.round(58 * sc), stepV);
    idx = end;
  }

  const lColX = fLeft + 0.5 * colW;
  const sealSize = Math.round(64 * sc);
  const sealBox = {
    x: lColX - sealSize * 0.5,
    y: fBot - railGap - sealSize - Math.round(22 * sc),
    size: sealSize
  };
  ctx.fillStyle = '#4A5058';
  ctx.font = `500 ${Math.round(23.5 * sc)}px ${FONT_KAI}`;
  const sigText = `${ed.mountainTitle}寄于武当`;
  const sigStep = Math.round(31 * sc);
  const sigTop = sealBox.y - Math.round(24 * sc) - (sigText.length - 1) * sigStep;
  drawVerticalText(ctx, sigText, lColX, Math.max(fTop + Math.round(52 * sc), sigTop), sigStep);
  drawImperialSeal(ctx, sealBox.x, sealBox.y, sealBox.size, config.sealChar || ed.hexChar, pal, seed, false);

  const stampW = Math.round(170 * sc);
  const stampH = Math.round(204 * sc);
  const stampX = W - m - Math.round(44 * sc) - stampW;
  const stampY = m + Math.round(34 * sc);
  drawColorPhotoStamp(ctx, stampX, stampY, stampW, stampH, stamp, onAsyncReady);

  const pmR = Math.round(78 * sc);
  const pmCx = stampX - Math.round(62 * sc);
  const pmCy = stampY + stampH - Math.round(64 * sc);
  drawCircularPostmark(ctx, pmCx, pmCy, pmR, config, pal, seed);

  const rLeft = midX + Math.round(46 * sc);
  const rRight = W - m - Math.round(44 * sc);
  const unlockedWonders = Array.isArray(config.unlockedWonders) ? config.unlockedWonders : [];
  const rTopY = stampY + stampH + Math.round((unlockedWonders.length ? 196 : 138) * sc);
  const rStep = Math.round((unlockedWonders.length ? 68 : 76) * sc);

  if (ed.id === 'jinding_dawn' || unlockedWonders.includes('xuanwu_summit')) {
    drawXuanwuWatermark(ctx, (rLeft + rRight) * 0.5 + Math.round(92 * sc), rTopY + Math.round(88 * sc), Math.round(112 * sc), pal);
  }
  if (unlockedWonders.length) {
    // Dedicated collector cachet row strictly below postmark/stamp with generous clearance above FROM header!
    drawCloudWonderCachets(ctx, rLeft + Math.round(38 * sc), stampY + stampH + Math.round(48 * sc), sc, unlockedWonders);
  }

  ctx.fillStyle = pal.accentColor;
  ctx.font = `700 ${Math.round(14.5 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('FROM  ·  湖北十堰武当山', rLeft, rTopY - Math.round(62 * sc));

  const postalLines = [
    { label: '此行驻足', text: `${ed.placeTag} · ALT ${ed.alt}M`, font: `700 ${Math.round(23 * sc)}px ${FONT_SERIF}`, color: '#1A2029' },
    { label: '四重纪时（武当 111°E 真太阳时 · 明百刻制 1刻=135息）', text: `${daoist.ganzhiYear}年 · ${daoist.solarTerm} · ${daoist.shichenHalf} · 百刻第${daoist.ke100Num}刻${daoist.breathText}`, font: `400 ${Math.round(18.5 * sc)}px ${FONT_SERIF}`, color: '#2B323C' },
    { label: '山赐雅号', text: `${ed.mountainTitle}  ｜  本卦 · ${ed.hexName}`, font: `400 ${Math.round(20.5 * sc)}px ${FONT_SERIF}`, color: '#2B323C' }
  ];

  postalLines.forEach((row, i) => {
    const ry = rTopY + i * rStep;
    ctx.strokeStyle = 'rgba(140, 112, 68, 0.34)';
    ctx.lineWidth = Math.max(0.9, 1.1 * sc);
    ctx.beginPath(); ctx.moveTo(rLeft, ry); ctx.lineTo(rRight, ry); ctx.stroke();

    ctx.fillStyle = '#5C5449';
    ctx.font = `500 ${Math.round(12.5 * sc)}px ${FONT_SANS}`;
    ctx.fillText(row.label, rLeft, ry - Math.round(40 * sc));

    ctx.fillStyle = row.color;
    ctx.font = row.font;
    ctx.fillText(row.text, rLeft, ry - Math.round(12 * sc));
  });

  const mottoY = rTopY + 3 * rStep - Math.round(4 * sc);
  drawAuspiciousCloud(ctx, rLeft + Math.round(36 * sc), mottoY - Math.round(2 * sc), Math.round(68 * sc), pal.goldDeep, Math.max(1.2, 1.5 * sc));
  ctx.fillStyle = '#4B4338';
  ctx.font = `500 ${Math.round(17.5 * sc)}px ${FONT_KAI}`;
  ctx.fillText('一轴青云道 · 步步见武当', rLeft + Math.round(80 * sc), mottoY + Math.round(6 * sc));

  const footY = H - m - Math.round(18 * sc);
  const fp = seed.toString(16).toUpperCase().padStart(8, '0');
  ctx.fillStyle = '#5C5449';
  ctx.font = `400 ${Math.round(13 * sc)}px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(`青云问道 · 数字武当文创  ｜  ${ed.photoCredit}`, zipX, footY);
  ctx.textAlign = 'right';
  ctx.fillText(`时辰印记 #${fp}`, rRight, footY);

  ctx.restore();
  return { sealBox, fingerprintHex: fp };
}

// Backwards-compatible alias
export function renderShichenCanvas(canvas, config, format = 'preview', onAsyncReady = null) {
  return format === 'back'
    ? renderPostcardBack(canvas, config, onAsyncReady)
    : renderPostcardFront(canvas, config, onAsyncReady);
}

/* ============================================================================
   3. EXPORTS ('postcard'/'flatlay' 1200×1600 dual-sided + 'wallpaper' 1080×1920)
   ============================================================================ */
export function renderShichenExport(config, format = 'postcard', { includeDataUrl = true } = {}) {
  const ed = config.motif || config.edition || V7_MOTIFS[3];
  const pal = LACQUER_PALETTES[config.paletteId || ed.paletteId] || LACQUER_PALETTES.crimson;
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), ed.hexChar);
  const seed = getCardSeed(config);
  const fp = seed.toString(16).toUpperCase().padStart(8, '0');

  if (format === 'wallpaper') {
    const W = 1080, H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.5, H * 0.72);
    bg.addColorStop(0, pal.bgTop);
    bg.addColorStop(0.6, pal.bgMid);
    bg.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const pat = ctx.createPattern(getBrocadeTile(pal.id), 'repeat');
    if (pat) { ctx.save(); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore(); }

    const m = 48;
    const goldG = makeGoldFoilGradient(ctx, m, m, W - m, H - m, pal);
    ctx.strokeStyle = goldG;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);

    const cf = 42;
    drawCornerFret(ctx, m + 12, m + 12, 1, 1, cf, goldG, 1.8);
    drawCornerFret(ctx, W - m - 12, m + 12, -1, 1, cf, goldG, 1.8);
    drawCornerFret(ctx, m + 12, H - m - 12, 1, -1, cf, goldG, 1.8);
    drawCornerFret(ctx, W - m - 12, H - m - 12, -1, -1, cf, goldG, 1.8);

    ctx.fillStyle = 'rgba(248, 228, 176, 0.72)';
    ctx.font = `500 20px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText('大岳太和 · 太极武当', m + 44, m + 54);
    ctx.textAlign = 'right';
    ctx.fillText(`ALT ${ed.alt}M`, W - m - 44, m + 54);

    const wx = m + 54, wy = Math.round(H * 0.278), ww = W - wx * 2, wh = Math.round(ww * 0.78), wCut = 38;
    ctx.save();
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.clip();
    const img = ed.img ? ensureArtworkImage(ed.img) : null;
    if (img) {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const [cx, cy, cwR, chR] = ed.crop || [0, 0, 1, 1];
      const sx = iw * cx, sy = ih * cy, sw = iw * cwR, sh = ih * chR;
      const srcAR = sw / sh, dstAR = ww / wh;
      let fx = sx, fy = sy, fw = sw, fh = sh;
      if (srcAR > dstAR) { fw = sh * dstAR; fx = sx + (sw - fw) * 0.5; }
      else { fh = sw / dstAR; fy = sy + (sh - fh) * 0.5; }
      ctx.filter = 'contrast(1.08) saturate(1.18)';
      ctx.drawImage(img, fx, fy, fw, fh, wx, wy, ww, wh);
      ctx.filter = 'none';
    }
    ctx.restore();

    ctx.strokeStyle = goldG;
    ctx.lineWidth = 3.2;
    tracePalaceWindowPath(ctx, wx, wy, ww, wh, wCut);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 243, 204, 0.52)';
    ctx.lineWidth = 1.2;
    tracePalaceWindowPath(ctx, wx - 8, wy - 8, ww + 16, wh + 16, wCut + 3);
    ctx.stroke();

    const cy = wy + wh + 78;
    ctx.fillStyle = pal.goldMid;
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${daoist.code} · ${ed.hexName}`, wx, cy);

    ctx.fillStyle = goldG;
    ctx.font = `700 48px ${FONT_SERIF}`;
    ctx.fillText(ed.fullTitle, wx, cy + 68);

    ctx.fillStyle = 'rgba(248, 232, 194, 0.64)';
    ctx.font = `400 20px ${FONT_SANS}`;
    ctx.fillText(`${ed.placeTag}  ·  ${ed.photoCredit}`, wx, cy + 108);

    ctx.strokeStyle = 'rgba(235, 198, 122, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(wx, cy + 136); ctx.lineTo(W - wx, cy + 136); ctx.stroke();

    const sealSize = 114;
    const maxTextW = ww - sealSize - 42;
    ctx.fillStyle = '#F9F0DD';
    ctx.font = `400 32px ${FONT_KAI}`;
    const lines = wrapCharsToLines(ctx, `“${ed.letter}”`, maxTextW, 4);
    lines.forEach((ln, idx) => ctx.fillText(ln, wx, cy + 194 + idx * 50));

    ctx.fillStyle = 'rgba(235, 198, 122, 0.85)';
    ctx.font = `500 23px ${FONT_KAI}`;
    ctx.fillText(`—— ${ed.mountainTitle} · 寄自武当云海`, wx, cy + 194 + lines.length * 50 + 20);

    drawImperialSeal(ctx, W - wx - sealSize, cy + 166, sealSize, config.sealChar || ed.hexChar, pal, seed, true);

    const fy = H - m - 34;
    ctx.fillStyle = 'rgba(246, 224, 170, 0.56)';
    ctx.font = `400 18.5px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(`青云问道 · 武当云海时辰笺  ｜  ${daoist.isoDateStr} ${daoist.clockStr}`, m + 66, fy);
    ctx.textAlign = 'right';
    ctx.fillText(`#${fp}`, W - m - 66, fy);

    return {
      canvas,
      width: W, height: H, fingerprintHex: fp,
      filename: `武当鎏金锁屏壁纸_${daoist.ganzhiYear}_${ed.shortTitle}.png`,
      dataUrl: includeDataUrl ? canvas.toDataURL('image/png') : null
    };
  }

  // Default: 1200×1600 Dual-Sided Studio Flatlay PNG!
  const W = 1200, H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 90, W * 0.5, H * 0.5, H * 0.80);
  bg.addColorStop(0, '#222832');
  bg.addColorStop(0.56, '#131820');
  bg.addColorStop(1, '#090C11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = pal.goldMid;
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('青云问道 · 武当云海时辰笺', W * 0.5, 72);

  ctx.fillStyle = 'rgba(246, 241, 231, 0.58)';
  ctx.font = `400 15px ${FONT_SERIF}`;
  ctx.fillText(`${daoist.code}  ·  ${ed.shortTitle}`, W * 0.5, 104);

  const cardW = 972, cardH = 648;
  const frontBuf = document.createElement('canvas');
  frontBuf.width = 1440; frontBuf.height = 960;
  renderPostcardFront(frontBuf, config);

  const backBuf = document.createElement('canvas');
  backBuf.width = 1440; backBuf.height = 960;
  renderPostcardBack(backBuf, config);

  const layCard = (buf, cx, cy, angle) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 26;
    ctx.drawImage(buf, -cardW * 0.5, -cardH * 0.5, cardW, cardH);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(246, 224, 170, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
    ctx.restore();
  };

  layCard(frontBuf, W * 0.49, 488, -0.024);
  layCard(backBuf, W * 0.51, 1148, 0.020);

  ctx.fillStyle = 'rgba(246, 241, 231, 0.46)';
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`大岳太和 · 武当云海时辰笺  ｜  ${pal.name}`, W * 0.5, H - 40);

  return {
    canvas,
    width: W, height: H, fingerprintHex: fp,
    filename: `武当云海时辰笺_鎏金双面_${daoist.ganzhiYear}_${ed.shortTitle}.png`,
    dataUrl: includeDataUrl ? canvas.toDataURL('image/png') : null
  };
}
