/**
 * Wudang V7 「武当云海时辰帖」 Museum-Edition Postcard & Wallpaper Engine
 *
 * 100% Zero AI Images · 100% Copyright-Clean:
 * - Authentic Public Domain Ming/Qing Wudang Mountain Artworks & Woodblocks (1744 《大岳太和山纪略》, Ming Song Xu 《名山图册·武当山》)
 * - Live real-time snapshot of the visitor's current Three.js Song-Celadon Mirror-Water 3D vista
 * - Exact Asia/Shanghai (UTC+8, 武当山当地时间) 4-layer Daoist timestamp:
 *   干支年 · 二十四节气 · 十二时辰九十六刻 · 《黄帝内经》一昼夜 13,500 息 · 周易卦象
 * - Two archival paper themes:
 *   * 'xuan' (云宣素笺 · 默认，与宋画天青清晓 3D 展厅及终章杂志一脉相承)
 *   * 'ink'  (墨黛夜笺 · 暗金馆藏版)
 * - Exports:
 *   * 'preview'   (760 × 1060)
 *   * 'wallpaper' (1080 × 1920, 9:16 phone lockscreen with clean top 27% system clock zone)
 *   * 'postcard'  (1200 × 1600, 3:4 Palace-Museum-calendar collector postcard)
 */

export const CURATED_SEAL_CHARS = [
  '道', '和', '安', '静', '福', '云', '山', '太',
  '极', '观', '清', '明', '玄', '归', '松', '康',
  '陈', '林', '李', '王', '张', '刘', '杨', '赵'
];

export const V7_MOTIFS = [
  {
    id: 'jinding_dawn',
    alt: 1612,
    title: '天柱金顶 · 朝大顶古图',
    place: '清乾隆九年《大岳太和山纪略》真迹版画',
    eraLabel: '1744 · 馆藏公版古籍',
    img: '/opening_candidates/ancient_maps/map_06_jilue_tianzhu_jinding.jpg',
    crop: [0.055, 0.225, 0.435, 0.675],
    blessing: '天柱破晓，七十二峰朝大顶；祈愿岁岁澄明、行稳致远。'
  },
  {
    id: 'taizipo_redwall',
    alt: 720,
    title: '大岳太和 · 明代武当山图',
    place: '明·宋旭《名山图册·武当山》· 上海博物馆藏',
    eraLabel: '明代真迹 · 公有领域',
    img: '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.jpg',
    crop: [0.506, 0.045, 0.482, 0.91],
    blessing: '九曲丹壁随山就势，一柱十二梁无钉自成；顺势而为，方见从容。'
  },
  {
    id: 'zixiao_music',
    alt: 800,
    title: '紫霄福地 · 皇家道观古图',
    place: '清乾隆九年《大岳太和山紫霄宫图》真迹版画',
    eraLabel: '1744 · 国家级非遗道乐发源地',
    img: '/opening_candidates/ancient_maps/map_04_jilue_zixiao_gong.jpg',
    crop: [0.165, 0.235, 0.745, 0.67],
    blessing: '紫霄崇台闻古琴清磬，动静和合间，安顿当下身心。'
  },
  {
    id: 'nanyan_cliff',
    alt: 1050,
    title: '南岩绝壁 · 峭壁天宫古图',
    place: '清乾隆九年《大岳太和山南岩宫图》真迹版画',
    eraLabel: '1744 · 三十六岩绝胜处',
    img: '/opening_candidates/ancient_maps/map_05_jilue_nanyan_gong.jpg',
    crop: [0.065, 0.23, 0.875, 0.675],
    blessing: '殿依绝壁生，松向云海长；心有定力，行至险峰亦是坦途。'
  },
  {
    id: 'live_mirror',
    alt: 1612,
    title: '此刻天镜 · 云游实景留念',
    place: '《青云问道 · 武当》实时 3D 叠水天镜截帧',
    eraLabel: '数字武当 · 专属此刻定格',
    isLive3D: true,
    img: '/opening_candidates/ancient_maps/map_03_jilue_hanshui_jingle.jpg',
    crop: [0.06, 0.22, 0.88, 0.68],
    blessing: '一轴青云道，步步见武当；山海可赴，太极康养常伴日常。'
  }
];

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const SOLAR_TERMS = [
  { m: 1, d: 5, name: '小寒' }, { m: 1, d: 20, name: '大寒' },
  { m: 2, d: 4, name: '立春' }, { m: 2, d: 19, name: '雨水' },
  { m: 3, d: 5, name: '惊蛰' }, { m: 3, d: 20, name: '春分' },
  { m: 4, d: 5, name: '清明' }, { m: 4, d: 20, name: '谷雨' },
  { m: 5, d: 5, name: '立夏' }, { m: 5, d: 21, name: '小满' },
  { m: 6, d: 5, name: '芒种' }, { m: 6, d: 21, name: '夏至' },
  { m: 7, d: 7, name: '小暑' }, { m: 7, d: 22, name: '大暑' },
  { m: 8, d: 7, name: '立秋' }, { m: 8, d: 23, name: '处暑' },
  { m: 9, d: 7, name: '白露' }, { m: 9, d: 23, name: '秋分' },
  { m: 10, d: 8, name: '寒露' }, { m: 10, d: 23, name: '霜降' },
  { m: 11, d: 7, name: '立冬' }, { m: 11, d: 22, name: '小雪' },
  { m: 12, d: 7, name: '大雪' }, { m: 12, d: 21, name: '冬至' }
];

const KE_LABELS = ['初一刻', '初二刻', '初三刻', '初四刻', '正一刻', '正二刻', '正三刻', '正四刻'];
const UPPER_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];

const HEXAGRAM_BOOK = {
  '观': { name: '风地观', phrase: '仰观大岳云海，心定则万象自明。' },
  '泰': { name: '地天泰', phrase: '天地交泰，刚柔相济，顺势登高而自成气象。' },
  '谦': { name: '地山谦', phrase: '地中有山，卑以自牧，见六百年巍峨亦见一隅清欢。' },
  '颐': { name: '山雷颐', phrase: '山下有雷，颐养身心，太极康养正合人间四时。' },
  '既济': { name: '水火既济', phrase: '动静相生，松风水月交映，前路皆成坦途。' },
  '丰': { name: '雷火丰', phrase: '破晓登天柱，云海生朝晖，岁岁祈福常安。' },
  '复': { name: '地雷复', phrase: '一阳来复，山深闻清磬，清气长随归途。' }
};

// --- Image Cache for Public Domain Wudang Plates ---
const artworkCache = new Map(); // url -> { img, status: 'loading'|'ready'|'error', listeners: Set }

export function preloadShichenArtworks() {
  if (typeof Image === 'undefined') return;
  for (const m of V7_MOTIFS) {
    if (m.img) ensureArtworkImage(m.img);
  }
}

export function ensureArtworkImage(url, onReady) {
  if (!url || typeof Image === 'undefined') return null;
  let entry = artworkCache.get(url);
  if (entry) {
    if (entry.status === 'ready') return entry.img;
    if (entry.status === 'loading' && typeof onReady === 'function') {
      entry.listeners.add(onReady);
    }
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  entry = { img, status: 'loading', listeners: new Set() };
  if (typeof onReady === 'function') entry.listeners.add(onReady);
  artworkCache.set(url, entry);

  img.onload = () => {
    entry.status = 'ready';
    for (const fn of entry.listeners) {
      try { fn(img); } catch (_) {}
    }
    entry.listeners.clear();
  };
  img.onerror = () => {
    entry.status = 'error';
    entry.listeners.clear();
  };
  img.src = url;
  return null;
}

function toChineseUpperNum(n) {
  const num = Math.max(1, Math.min(999, Math.floor(n)));
  if (num < 10) return `零${UPPER_DIGITS[num]}`;
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const ones = num % 10;
  let out = '';
  if (hundreds > 0) {
    out += `${UPPER_DIGITS[hundreds]}佰`;
    if (tens === 0 && ones > 0) out += '零';
  }
  if (tens > 0) out += `${UPPER_DIGITS[tens]}拾`;
  if (ones > 0) out += UPPER_DIGITS[ones];
  return out;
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

/**
 * Extract exact Asia/Shanghai (UTC+8, 湖北十堰武当山当地时间) wall-clock fields
 * so visitors in any browser/server timezone ALWAYS receive true Wudang shichen!
 */
function getWudangClockParts(dateInput = new Date()) {
  const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime()) ? dateInput : new Date();
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    const map = {};
    for (const p of fmt.formatToParts(d)) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    if (Number.isFinite(map.year) && Number.isFinite(map.hour)) {
      return {
        year: map.year,
        month: map.month,
        day: map.day,
        hour: map.hour === 24 ? 0 : map.hour,
        minute: map.minute || 0,
        second: map.second || 0,
        ms: d.getMilliseconds()
      };
    }
  } catch (_) {}
  // Fallback manual UTC+8 offset if Intl timezone unavailable
  const sh = new Date(d.getTime() + 8 * 3600 * 1000);
  return {
    year: sh.getUTCFullYear(),
    month: sh.getUTCMonth() + 1,
    day: sh.getUTCDate(),
    hour: sh.getUTCHours(),
    minute: sh.getUTCMinutes(),
    second: sh.getUTCSeconds(),
    ms: sh.getUTCMilliseconds()
  };
}

export function computeDaoistTimestamp(dateInput = new Date(), hexChar = '观') {
  const { year, month, day, hour, minute, second, ms } = getWudangClockParts(dateInput);

  const lunarYear = (month < 2 || (month === 2 && day < 4)) ? year - 1 : year;
  const stem = HEAVENLY_STEMS[((lunarYear - 4) % 10 + 10) % 10];
  const branch = EARTHLY_BRANCHES[((lunarYear - 4) % 12 + 12) % 12];
  const ganzhiYear = `${stem}${branch}`;

  const mdKey = month * 100 + day;
  let solarTerm = '冬至';
  for (let i = 0; i < SOLAR_TERMS.length; i++) {
    if (mdKey >= SOLAR_TERMS[i].m * 100 + SOLAR_TERMS[i].d) solarTerm = SOLAR_TERMS[i].name;
  }

  // 12 Shichen (2h each, 子时 starts at 23:00 -> +3600s shift) & 96 Ke (15min = 900s each)
  const totalSecDay = hour * 3600 + minute * 60 + second + ms * 0.001;
  const shiftedSec = (totalSecDay + 3600) % 86400;
  const shichenIdx = Math.floor(shiftedSec / 7200) % 12;
  const shichenChar = EARTHLY_BRANCHES[shichenIdx];
  const secInShichen = shiftedSec - shichenIdx * 7200;
  const keIdx = Math.min(7, Math.floor(secInShichen / 900));
  const shichenKe = `${shichenChar}${KE_LABELS[keIdx]}`;

  // 《黄帝内经》一昼夜 13,500 息 (~6.4s/息)
  const secInKe = secInShichen - keIdx * 900;
  const breathIndex = Math.min(141, Math.max(1, Math.floor(secInKe / 6.4) + 1));
  const breathText = `${toChineseUpperNum(breathIndex)}息`;

  const cleanHex = String(hexChar || '观').trim() || '观';
  const code = `${ganzhiYear} · ${solarTerm} · ${shichenKe} · ${breathText} · ${cleanHex}`;
  const isoDateStr = `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;
  const clockStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} CST`;

  return {
    ganzhiYear, solarTerm, shichenKe, breathIndex, breathText,
    hexChar: cleanHex, code, isoDateStr, clockStr, hour
  };
}

export function getTimeOfDayTheme(dateInput = new Date(), paperTheme = 'xuan') {
  const { hour: h } = getWudangClockParts(dateInput);
  const periodLabel = h >= 5 && h <= 10 ? '武当清晓' : (h >= 11 && h <= 18 ? '武当晴岚' : '武当夜岚');

  if (paperTheme === 'ink') {
    return {
      id: 'ink',
      label: `${periodLabel} · 墨黛夜笺`,
      isLight: false,
      bgTop: '#161c24',
      bgMid: '#12171e',
      bgBot: '#0e1218',
      panelBg: '#1c222b',
      inkPrimary: '#F6F1E7',
      inkSecondary: 'rgba(246, 241, 231, 0.72)',
      inkMuted: 'rgba(246, 241, 231, 0.48)',
      borderOuter: 'rgba(212, 175, 106, 0.56)',
      borderInner: 'rgba(212, 175, 106, 0.24)',
      accentGold: '#D4AF6A',
      cinnabar: '#9B3227'
    };
  }
  return {
    id: 'xuan',
    label: `${periodLabel} · 云宣素笺`,
    isLight: true,
    bgTop: '#FAF6EE',
    bgMid: '#F5EFE3',
    bgBot: '#EFE7D8',
    panelBg: '#EAE1D0',
    inkPrimary: '#1A212B',
    inkSecondary: '#444E5C',
    inkMuted: '#78808B',
    borderOuter: 'rgba(140, 45, 35, 0.36)',
    borderInner: 'rgba(160, 128, 72, 0.34)',
    accentGold: '#9C7838',
    cinnabar: '#8C2D23'
  };
}

export function resolveShichenDestiny(behavior = {}, dateInput = new Date(), stops = [], currentAlt = 1612) {
  const { hour } = getWudangClockParts(dateInput);
  const topId = behavior.topArtworkId || behavior.topStopId || null;
  const topStop = (stops || []).find((s) => s.id === topId) || null;

  let motifId = 'jinding_dawn';
  let hexChar = '观';
  let mountainTitle = '问鼎客';
  let memoryLine = '沿一轴青云道登临天柱金顶，此刻武当山色已为你留印。';

  if (topStop) {
    if (topStop.motifId && V7_MOTIFS.some((m) => m.id === topStop.motifId)) {
      motifId = topStop.motifId;
    } else if (topStop.actId === 'act1' || topStop.altitudeM === 720) {
      motifId = 'taizipo_redwall';
    } else if (topStop.actId === 'act2' || topStop.altitudeM === 800) {
      motifId = 'zixiao_music';
    } else if (topStop.actId === 'act3' || topStop.altitudeM === 1050) {
      motifId = 'nanyan_cliff';
    } else {
      motifId = 'jinding_dawn';
    }

    if (topStop.id === 'warm_tea_alcove' || topStop.id === 'nanyan_tea') {
      motifId = 'nanyan_cliff';
      hexChar = '颐';
      mountainTitle = '寻茶客';
      memoryLine = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，崖间清茶与康养暖意已入此帖。`;
    } else if (motifId === 'taizipo_redwall') {
      hexChar = '谦';
      mountainTitle = '访古客';
      memoryLine = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，明代大岳山水已入此帖。`;
    } else if (motifId === 'zixiao_music') {
      hexChar = '既济';
      mountainTitle = '听琴客';
      memoryLine = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前驻足最久，紫霄道乐清韵已化入此帖。`;
    } else if (motifId === 'nanyan_cliff') {
      hexChar = '泰';
      mountainTitle = '观云客';
      memoryLine = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前凝望最久，绝壁松风已化入此帖。`;
    } else {
      hexChar = '丰';
      mountainTitle = '问鼎客';
      memoryLine = `你在海拔 ${topStop.altitudeM}m《${topStop.title}》前久久驻足，天柱破晓气象已留存此帖。`;
    }
  } else if (hour >= 22 || hour <= 4) {
    hexChar = '复';
    mountainTitle = '夜游人';
    memoryLine = '夜深仍来云游武当，愿太极和合之气伴你安眠无忧。';
  } else if (hour >= 5 && hour <= 9) {
    hexChar = '丰';
    mountainTitle = '迎曦客';
    memoryLine = '清晓入山，正逢武当云海初开，愿今日诸事顺遂。';
  } else {
    hexChar = '观';
    mountainTitle = '问道客';
    memoryLine = '自玄岳门至天柱金顶，云游世界文化遗产，愿山海可赴。';
  }

  const motif = V7_MOTIFS.find((m) => m.id === motifId) || V7_MOTIFS[0];
  const hexEntry = HEXAGRAM_BOOK[hexChar] || HEXAGRAM_BOOK['观'];
  const daoist = computeDaoistTimestamp(dateInput, hexChar);
  const paperTheme = behavior.paperTheme || 'xuan';
  const timeTheme = getTimeOfDayTheme(dateInput, paperTheme);

  return {
    motif,
    altitude: topStop ? topStop.altitudeM : (currentAlt || motif.alt || 1612),
    hexChar,
    hexName: hexEntry.name,
    hexPhrase: motif.blessing || hexEntry.phrase,
    mountainTitle,
    memoryLine,
    sealChar: hexChar.slice(0, 1) || '道',
    daoist,
    paperTheme,
    timeTheme
  };
}

// --- Archival Paper Fiber Texture (Whisper-subtle, zero distracting shapes) ---
function drawXuanPaperGrain(ctx, W, H, seed, isLight) {
  ctx.save();
  let s = seed >>> 0;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.lineWidth = 0.8;
  const count = 90;
  for (let i = 0; i < count; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = 12 + rnd() * 34;
    const ang = (rnd() - 0.5) * 0.6;
    ctx.strokeStyle = isLight
      ? `rgba(130, 108, 76, ${(0.03 + rnd() * 0.035).toFixed(3)})`
      : `rgba(212, 175, 106, ${(0.025 + rnd() * 0.03).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Museum Plate Drawer (Real Public Domain Artwork OR Live 3D Mirror Snapshot!) ---
function drawMuseumPlate(ctx, ax, ay, aw, ah, config, theme, onAsyncReady) {
  const motif = config.motif || V7_MOTIFS[0];
  let sourceDrawable = null;
  let cropSpec = motif.crop || null;

  if (motif.isLive3D && config.liveSnapshot) {
    sourceDrawable = config.liveSnapshot;
    cropSpec = null; // center-cover full live 3D render
  } else if (motif.img) {
    sourceDrawable = ensureArtworkImage(motif.img, onAsyncReady);
  }

  ctx.save();
  // Outer recessed museum mat
  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(ax, ay, aw, ah);

  // Inner plate clipping box
  ctx.beginPath();
  ctx.rect(ax, ay, aw, ah);
  ctx.clip();

  if (sourceDrawable) {
    const iw = sourceDrawable.naturalWidth || sourceDrawable.width || 1;
    const ih = sourceDrawable.naturalHeight || sourceDrawable.height || 1;

    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (cropSpec) {
      sx = iw * cropSpec[0];
      sy = ih * cropSpec[1];
      sw = iw * cropSpec[2];
      sh = ih * cropSpec[3];
    }

    // Center-cover inside (ax, ay, aw, ah) without any distortion
    const srcAR = sw / sh;
    const dstAR = aw / ah;
    let fx = sx, fy = sy, fw = sw, fh = sh;
    if (srcAR > dstAR) {
      fw = sh * dstAR;
      fx = sx + (sw - fw) * 0.5;
    } else {
      fh = sw / dstAR;
      fy = sy + (sh - fh) * 0.5;
    }

    ctx.drawImage(sourceDrawable, fx, fy, fw, fh, ax, ay, aw, ah);

    // Subtle archival tone harmonization (keeps real woodblock ink crisp & warm!)
    if (!motif.isLive3D) {
      if (theme.isLight) {
        // Gentle warm ivory wash so museum woodblock melts harmoniously into Xuan-paper mat
        const tint = ctx.createLinearGradient(ax, ay, ax, ay + ah);
        tint.addColorStop(0, 'rgba(246, 241, 231, 0.08)');
        tint.addColorStop(1, 'rgba(120, 96, 62, 0.10)');
        ctx.fillStyle = tint;
        ctx.fillRect(ax, ay, aw, ah);
      } else {
        // Refined warm antique darkening on dark-ink theme so parchment isn't harsh
        ctx.fillStyle = 'rgba(18, 22, 28, 0.34)';
        ctx.fillRect(ax, ay, aw, ah);
      }
    }

    // Subtle inner edge museum-frame depth shadow
    const vig = ctx.createRadialGradient(
      ax + aw * 0.5, ay + ah * 0.5, Math.min(aw, ah) * 0.35,
      ax + aw * 0.5, ay + ah * 0.5, Math.max(aw, ah) * 0.72
    );
    vig.addColorStop(0, 'rgba(20, 25, 32, 0)');
    vig.addColorStop(1, theme.isLight ? 'rgba(42, 34, 24, 0.16)' : 'rgba(8, 11, 16, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(ax, ay, aw, ah);
  } else {
    // Clean graceful loading state while local image decodes (~10ms)
    ctx.fillStyle = theme.isLight ? '#E7DEC9' : '#1E2530';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = theme.inkMuted;
    ctx.font = `400 ${Math.round(aw * 0.032)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('正在展卷武当馆藏真迹…', ax + aw * 0.5, ay + ah * 0.5);
  }

  // Subtle translucent provenance badge tucked cleanly in top-left corner of plate
  const badgeH = Math.round(ah * 0.068);
  const badgeText = motif.eraLabel || '公有领域真迹';
  ctx.font = `500 ${Math.round(badgeH * 0.44)}px "Noto Sans SC", system-ui, sans-serif`;
  const bw = ctx.measureText(badgeText).width + badgeH * 0.9;
  const bx = ax + Math.round(aw * 0.032);
  const by = ay + Math.round(aw * 0.032);
  ctx.fillStyle = theme.isLight ? 'rgba(246, 241, 231, 0.86)' : 'rgba(20, 25, 32, 0.78)';
  ctx.fillRect(bx, by, bw, badgeH);
  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, badgeH);
  ctx.fillStyle = theme.isLight ? '#4a3a24' : '#D4AF6A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, bx + badgeH * 0.45, by + badgeH * 0.52);

  ctx.restore();

  // Crisp Song-edition double hairline frame around artwork plate
  ctx.save();
  ctx.strokeStyle = theme.borderOuter;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ax, ay, aw, ah);
  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 1.0;
  ctx.strokeRect(ax + 5, ay + 5, aw - 10, ah - 10);
  ctx.restore();
}

function drawVermilionSeal(ctx, x, y, size, sealChar = '道') {
  const ch = String(sealChar || '道').trim().slice(0, 1) || '道';
  ctx.save();
  // Authentic carved cinnabar square seal (朱文白框方印)
  ctx.fillStyle = '#8C2D23';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.07);
  ctx.fill();

  const pad = size * 0.095;
  ctx.strokeStyle = 'rgba(246, 241, 231, 0.92)';
  ctx.lineWidth = Math.max(1.5, size * 0.028);
  ctx.beginPath();
  ctx.roundRect(x + pad, y + pad, size - pad * 2, size - pad * 2, size * 0.035);
  ctx.stroke();

  ctx.fillStyle = '#F6F1E7';
  ctx.font = `700 ${Math.round(size * 0.56)}px "Noto Serif SC", "Source Han Serif SC", "Songti SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, x + size * 0.5, y + size * 0.53);
  ctx.restore();
}

function drawWrappedText(ctx, text, x, y, maxW, lineH, align = 'left') {
  ctx.textAlign = align;
  let line = '';
  let curY = y;
  for (const ch of String(text || '')) {
    if (ctx.measureText(line + ch).width > maxW && line) {
      ctx.fillText(line, x, curY);
      line = ch;
      curY += lineH;
    } else line += ch;
  }
  if (line) { ctx.fillText(line, x, curY); curY += lineH; }
  return curY;
}

/**
 * Draw authentic Song-book decorative corner brackets inside outer frame
 */
function drawCornerMarks(ctx, x, y, w, h, len, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const corners = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1]
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderShichenCanvas(canvas, config, format = 'preview', onAsyncReady = null) {
  if (!canvas) return null;
  const dims =
    format === 'wallpaper'
      ? { W: 1080, H: 1920 }
      : format === 'postcard'
        ? { W: 1200, H: 1600 }
        : { W: 760, H: 1060 };

  if (canvas.width !== dims.W) canvas.width = dims.W;
  if (canvas.height !== dims.H) canvas.height = dims.H;

  const { W, H } = dims;
  const ctx = canvas.getContext('2d');
  const paperTheme = config.paperTheme || 'xuan';
  const theme = getTimeOfDayTheme(new Date(config.sealTimestampMs || Date.now()), paperTheme);
  const daoist = config.daoist || computeDaoistTimestamp(new Date(), config.hexChar || '观');
  const seed = hashSeed(
    config.pressX ?? 0.5,
    config.pressY ?? 0.5,
    config.sealTimestampMs ?? Date.now(),
    config.altitude ?? 1612
  );
  const fingerprintHex = seed.toString(16).toUpperCase().padStart(8, '0');

  // 1. Archival Xuan-paper (or Dark-Ink) background + subtle fiber grain
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bgMid);
  bg.addColorStop(1, theme.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawXuanPaperGrain(ctx, W, H, seed, theme.isLight);

  const motif = config.motif || V7_MOTIFS[0];
  const altNum = motif.isLive3D ? Math.round(config.altitude || 1612) : Math.round(motif.alt || config.altitude || 1612);
  const altStr = `ALT ${altNum}M`;
  const titleClean = String(motif.title || '天柱金顶 · 七十二峰朝大顶').replace(/[《》]/g, '');
  const sealChar = config.sealChar || '道';
  const mountainTitle = config.mountainTitle || '问道客';
  const memoryLine = config.memoryLine || '一轴青云道，步步见武当。';
  const blessing = motif.blessing || config.hexPhrase || '祈福胜地 · 太极武当，岁岁澄明。';
  const hexName = config.hexName || '风地观';

  let sealBox = { x: 0, y: 0, size: 0 };

  if (format === 'wallpaper') {
    // 9:16 Phone Lockscreen (1080 × 1920) — Top 27% kept ultra-clean for system clock!
    const m = 54;
    ctx.strokeStyle = theme.borderOuter;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.strokeStyle = theme.borderInner;
    ctx.lineWidth = 1.0;
    ctx.strokeRect(m + 9, m + 9, W - (m + 9) * 2, H - (m + 9) * 2);
    drawCornerMarks(ctx, m + 18, m + 18, W - (m + 18) * 2, H - (m + 18) * 2, 18, theme.accentGold);

    // Subtle whisper header above clock breathing space
    ctx.fillStyle = theme.inkMuted;
    ctx.font = '500 20px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('祈福胜地 · 太极武当', m + 36, m + 56);
    ctx.textAlign = 'right';
    ctx.fillText(altStr, W - m - 36, m + 56);

    // Museum Plate starting cleanly below 27% system clock zone
    const ax = m + 34;
    const ay = Math.round(H * 0.275);
    const aw = W - ax * 2;
    const ah = Math.round(H * 0.415);
    drawMuseumPlate(ctx, ax, ay, aw, ah, config, theme, onAsyncReady);

    // Editorial Colophon below plate
    const cy = ay + ah + 64;
    ctx.fillStyle = theme.cinnabar;
    ctx.font = '600 22px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${daoist.code} · ${hexName}`, ax, cy);

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = '700 46px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(titleClean, ax, cy + 62);

    ctx.fillStyle = theme.inkMuted;
    ctx.font = '400 22px "Noto Sans SC", system-ui, sans-serif';
    ctx.fillText(`${motif.place} · ${altStr}`, ax, cy + 102);

    ctx.strokeStyle = theme.borderInner;
    ctx.beginPath();
    ctx.moveTo(ax, cy + 128);
    ctx.lineTo(W - ax, cy + 128);
    ctx.stroke();

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = '400 28px "Noto Serif SC", serif';
    const nextY = drawWrappedText(ctx, `“${blessing}”`, ax, cy + 178, aw - 148, 44, 'left');

    ctx.fillStyle = theme.inkSecondary;
    ctx.font = '400 22px "Noto Sans SC", system-ui, sans-serif';
    drawWrappedText(ctx, memoryLine, ax, nextY + 14, aw - 148, 34, 'left');

    const sealSize = 112;
    sealBox = { x: W - ax - sealSize, y: cy + 150, size: sealSize };
    drawVermilionSeal(ctx, sealBox.x, sealBox.y, sealBox.size, sealChar);

    // Footer
    const fy = H - m - 44;
    ctx.fillStyle = theme.inkMuted;
    ctx.font = '500 20px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`青云问道 · ${mountainTitle}  |  ${daoist.isoDateStr} · ${daoist.clockStr}`, ax, fy);
    ctx.textAlign = 'right';
    ctx.fillText(`典藏印记 #${fingerprintHex}`, W - ax, fy);
  } else {
    // 3:4 Collector Postcard (1200×1600) & Live Preview (760×1060)
    const sc = W / 760;
    const m = Math.round(28 * sc);

    // Classic Song-edition double-border card frame
    ctx.strokeStyle = theme.borderOuter;
    ctx.lineWidth = Math.max(1.2, 1.4 * sc);
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.strokeStyle = theme.borderInner;
    ctx.lineWidth = Math.max(0.8, 0.9 * sc);
    ctx.strokeRect(m + Math.round(7 * sc), m + Math.round(7 * sc), W - (m + Math.round(7 * sc)) * 2, H - (m + Math.round(7 * sc)) * 2);
    drawCornerMarks(ctx, m + Math.round(13 * sc), m + Math.round(13 * sc), W - (m + Math.round(13 * sc)) * 2, H - (m + Math.round(13 * sc)) * 2, Math.round(12 * sc), theme.accentGold);

    // Top archival header strip
    const padX = m + Math.round(24 * sc);
    const topY = m + Math.round(35 * sc);
    ctx.fillStyle = theme.cinnabar;
    ctx.font = `600 ${Math.round(13.5 * sc)}px "Noto Sans SC", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${daoist.code}`, padX, topY);

    ctx.fillStyle = theme.inkMuted;
    ctx.font = `500 ${Math.round(13 * sc)}px "Noto Sans SC", system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`祈福胜地 · 太极武当  |  ${altStr}`, W - padX, topY);

    // Centerpiece Museum Artwork Plate (generous 56% of card height!)
    const ax = padX;
    const ay = topY + Math.round(16 * sc);
    const aw = W - padX * 2;
    const ah = Math.round(H * 0.555);
    drawMuseumPlate(ctx, ax, ay, aw, ah, config, theme, onAsyncReady);

    // Lower Song-book typography colophon
    const textY = ay + ah + Math.round(44 * sc);
    const sealSize = Math.round(76 * sc);
    const textMaxW = aw - sealSize - Math.round(26 * sc);

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = `700 ${Math.round(28 * sc)}px "Noto Serif SC", "Songti SC", serif`;
    ctx.textAlign = 'left';
    ctx.fillText(titleClean, ax, textY);

    ctx.fillStyle = theme.accentGold;
    ctx.font = `500 ${Math.round(15 * sc)}px "Noto Sans SC", system-ui, sans-serif`;
    ctx.fillText(`${motif.place} · ${hexName}`, ax, textY + Math.round(30 * sc));

    ctx.strokeStyle = theme.borderInner;
    ctx.lineWidth = Math.max(0.8, 0.9 * sc);
    ctx.beginPath();
    ctx.moveTo(ax, textY + Math.round(48 * sc));
    ctx.lineTo(ax + textMaxW, textY + Math.round(48 * sc));
    ctx.stroke();

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = `400 ${Math.round(20 * sc)}px "Noto Serif SC", serif`;
    const afterQuoteY = drawWrappedText(
      ctx,
      `“${blessing}”`,
      ax,
      textY + Math.round(82 * sc),
      textMaxW,
      Math.round(32 * sc),
      'left'
    );

    ctx.fillStyle = theme.inkSecondary;
    ctx.font = `400 ${Math.round(15.5 * sc)}px "Noto Sans SC", system-ui, sans-serif`;
    drawWrappedText(
      ctx,
      memoryLine,
      ax,
      afterQuoteY + Math.round(10 * sc),
      textMaxW,
      Math.round(25 * sc),
      'left'
    );

    // Interactive Vermilion Seal (right side, cleanly aligned with colophon!)
    sealBox = {
      x: W - padX - sealSize,
      y: textY - Math.round(8 * sc),
      size: sealSize
    };
    drawVermilionSeal(ctx, sealBox.x, sealBox.y, sealBox.size, sealChar);

    // Vertical tiny caption right under the seal
    ctx.fillStyle = theme.inkMuted;
    ctx.font = `500 ${Math.round(11.5 * sc)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${mountainTitle}印`, sealBox.x + sealSize * 0.5, sealBox.y + sealSize + Math.round(20 * sc));

    // Bottom museum footer strip
    const footY = H - m - Math.round(22 * sc);
    ctx.strokeStyle = theme.borderInner;
    ctx.beginPath();
    ctx.moveTo(ax, footY - Math.round(20 * sc));
    ctx.lineTo(W - padX, footY - Math.round(20 * sc));
    ctx.stroke();

    ctx.fillStyle = theme.inkMuted;
    ctx.font = `500 ${Math.round(13.5 * sc)}px "Noto Sans SC", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`青云问道 · 武当数字文创  ·  ${daoist.isoDateStr} ${daoist.clockStr}`, ax, footY);
    ctx.textAlign = 'right';
    ctx.fillText(`典藏印记 #${fingerprintHex}`, W - padX, footY);
  }

  return { width: W, height: H, fingerprintHex, sealBox, daoist };
}

export function renderShichenExport(config, format = 'wallpaper') {
  const off = document.createElement('canvas');
  const meta = renderShichenCanvas(off, config, format);
  const suffix = format === 'postcard' ? '3x4典藏明信片' : '9x16手机锁屏壁纸';
  const paperTag = config.paperTheme === 'ink' ? '墨黛' : '云宣';
  const stamp = meta?.daoist?.isoDateStr?.replace(/\./g, '') || '2026';
  return {
    ...meta,
    dataUrl: off.toDataURL('image/png'),
    filename: `武当云海时辰帖_${paperTag}_${suffix}_${stamp}_${meta?.fingerprintHex || 'WD'}.png`
  };
}
