import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWudangInterlude } from './v7-interlude.js?v=9';
import { buildActs3And4 } from './v7-acts34.js?v=15';
import { initV7Epilogue } from './v7-epilogue.js?v=9';

gsap.registerPlugin(ScrollTrigger);

/* ============================================================================
   1. REAL NON-AI SCENE DATA (Full 5-Act Wudang Journey: 240M -> 1612M)
   ============================================================================ */
const TERRACE1_Y = 0.0;
const TERRACE2_Y = 3.6;
const TERRACE3_Y = 9.2;
const TERRACE4_Y = 16.0;
const STAIR_Z0 = -50.2;
const STAIR_Z1 = -66.2;

// Exact S-curve equation for Terrace 1 Nine-Bend Red Wall so wall segments & mounted photos align to the millimeter!
function redWallCenterX(z) {
  const t = THREE.MathUtils.clamp((4.0 - z) / 55.0, 0, 1);
  return 5.85 + Math.sin(t * Math.PI * 1.8) * 0.34;
}
function redWallInnerX(z) {
  return redWallCenterX(z) - 0.33;
}
function redWallRotY(z) {
  const x0 = redWallCenterX(z + 0.5);
  const x1 = redWallCenterX(z - 0.5);
  return -Math.PI / 2 + Math.atan2(x1 - x0, 1.0);
}

const WINDOWS = [
  {
    id: 'taizipo_wall',
    actId: 'act1',
    motifId: 'taizipo_redwall',
    altitudeM: 720,
    tag: '第一境 · 红墙｜720M',
    title: '九曲黄河墙 · 丹壁随山',
    sub: '太子坡 · 复真观夹道（ALT 720M）',
    img: '/real_v7/taizipo_a.jpg',
    pos: [redWallInnerX(-17.5) - 0.09, 2.25, -17.5],
    rotY: redWallRotY(-17.5),
    w: 3.4, h: 2.15,
    stopP: 0.16,
    quote: '随山势九曲回环的朱红夹墙，绿釉琉璃瓦沿山脊起伏如龙，将尘世喧嚣隔在云墙之外。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '明永乐十年敕建太子坡复真观，以「一里四道门、九曲黄河墙」闻名。摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0。'
  },
  {
    id: 'taizipo_steps',
    actId: 'act1',
    motifId: 'taizipo_redwall',
    altitudeM: 720,
    tag: '第一境 · 红墙｜720M',
    title: '太子坡 · 青阶云门',
    sub: '复真观石阶门洞（ALT 720M）',
    img: '/real_v7/taizipo_b.jpg',
    pos: [redWallInnerX(-29.5) - 0.09, 2.25, -29.5],
    rotY: redWallRotY(-29.5),
    w: 3.1, h: 2.25,
    stopP: 0.21,
    quote: '拾级而上，青石阶与朱红拱门层层递进，每一步都在云雾与树影间慢慢拔高心境。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '太子坡依狮子峰陡坡而建，巧用高台叠落化解地势高差。摄影：Gisling · Wikimedia Commons《武当山太子坡》· CC BY 3.0。'
  },
  {
    id: 'fuzhen_gate',
    actId: 'act1',
    motifId: 'taizipo_redwall',
    altitudeM: 720,
    tag: '第一境 · 红墙｜720M',
    title: '复真观 · 云岩初步',
    sub: '太子坡核心院门（ALT 720M）',
    img: '/real_v7/fuzhen_guan.jpg',
    pos: [redWallInnerX(-40.5) - 0.09, 2.25, -40.5],
    rotY: redWallRotY(-40.5),
    w: 3.1, h: 2.25,
    stopP: 0.26,
    quote: '穿过复真观门洞，内院赫然悬着「云岩初步」四字——登武当仙山，自此真正步入云岩。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '门洞层层框景构成经典东方空间纵深。摄影：Gisling · Wikimedia Commons《武当山复真观》· CC BY-SA 3.0。'
  },
  {
    id: 'zixiao_hall',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 800,
    tag: '第二境 · 道乐｜800M',
    title: '紫霄福地 · 崇台丹墙',
    sub: '紫霄宫中轴崇台（ALT 800M）',
    img: '/gallery_real/zixiao_2025_a.jpg',
    pos: [-5.74, TERRACE2_Y + 2.30, -75.6],
    rotY: Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.43,
    quote: '登临八百米紫霄崇台，三层青石须弥座托起朱红宫阙，远处道乐古琴与清磬穿雾而来。',
    metaLabel: '非遗道乐与实拍溯源（100% 真实摄影）',
    meta: '紫霄宫为武当山保存最完整皇家道观，亦为国家级非遗武当宫观道乐传承重地。摄影：Yumeto（2025 实拍）· CC BY-SA 4.0。'
  },
  {
    id: 'zixiao_tiles',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 800,
    tag: '第二境 · 道乐｜800M',
    title: '紫霄青瓦 · 孔雀天釉',
    sub: '紫霄大殿重檐琉璃（ALT 800M）',
    img: '/gallery_real/zixiao_tiles.jpg',
    pos: [5.74, TERRACE2_Y + 2.30, -84.4],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.47,
    quote: '武当独有的孔雀蓝釉琉璃瓦，将山间晨岚与苍穹色泽烧进了六百年不褪的釉面。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '紫霄宫青琉璃瓦与脊兽特写。摄影：Gisling · Wikimedia Commons《武当山紫霄宫青琉璃瓦》· CC BY-SA 3.0。'
  },
  {
    id: 'zixiao_axis',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 800,
    tag: '第二境 · 道乐｜800M',
    title: '紫霄御道 · 青阶向云',
    sub: '紫霄宫仪门石阶（ALT 800M）',
    img: '/gallery_real/zixiao_2025_b.jpg',
    pos: [-5.74, TERRACE2_Y + 2.30, -92.8],
    rotY: Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.51,
    quote: '回望紫霄重檐与古柏云岚，出宫循北向古神道再赴南岩绝壁与天柱金顶——一步一景，尽显世界文化遗产空间序列。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '摄影：Yumeto（2025 年 5 月实拍于紫霄宫）· Wikimedia Commons · CC BY-SA 4.0。'
  },
  {
    id: 'nanyan_dragon',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1050,
    tag: '第三境 · 悬崖｜1050M',
    title: '绝壁悬亭 · 俯瞰七十二峰',
    sub: '武当绝壁古石殿远眺（ALT 1050M）',
    img: '/real_v7/photos_extra/liuzr_wd_12.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -129.0],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.635,
    quote: '古石殿依悬崖峭壁凌空而立，推窗即是层叠青黛的七十二峰与无边山岚，一步踏入云海之上。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '武当山悬崖古亭与群峰实拍。摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0。'
  },
  {
    id: 'nanyan_overview',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1050,
    tag: '第三境 · 悬崖｜1050M',
    title: '南岩云崖 · 绝壁飞檐',
    sub: '南岩宫丹壁陡阶全景（ALT 1050M）',
    img: '/real_v7/nanyan_overview.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -139.0],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.665,
    quote: '峭壁嵌朱墙，石阶挂云端——古人顺应天然岩窟造宫观，使殿宇与整座南岩绝壁合为一体。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '南岩宫为武当三十六岩中最秀美奇险之境。摄影：Gisling · Wikimedia Commons《武当山南岩宫》· CC BY-SA 3.0。'
  },
  {
    id: 'nanyan_complex',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1050,
    tag: '第三境 · 悬崖｜1050M',
    title: '南岩古建 · 悬崖琼楼',
    sub: '青雾琼楼明代宫观群（ALT 1050M）',
    img: '/real_v7/photos/ancient_complex.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -148.5],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.692,
    quote: '苍岚浮过层叠飞檐，远看犹如悬在半空的天宫琼楼，明代礼制与山野奇峰在此浑然天成。',
    metaLabel: '建筑与实拍溯源（100% 真实摄影）',
    meta: '武当绝壁古建群实拍。摄影：涔水影人 · Wikimedia Commons · CC BY 3.0。'
  },
  {
    id: 'warm_tea_alcove',
    actId: 'act3',
    motifId: 'nanyan_tea',
    altitudeM: 1050,
    tag: '第三境 · 拾暖｜1050M',
    title: '崖间晨茶 · 山雾浮烟',
    sub: '南岩道院暖灯茶席（ALT 1050M）',
    img: '/real_v3/warm_tea_real.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -156.5],
    rotY: -Math.PI / 2,
    w: 3.4, h: 2.28,
    stopP: 0.715,
    quote: '登临千米绝壁之前，在乌鸦岭与南岩道院歇脚品一盏武当道茶——今日武当正以生态康养与慢游旅居，让远客停下来感受山居烟火。',
    metaLabel: '人文拾暖与实拍溯源（100% 真实摄影）',
    meta: '陶壶清茶暗金光影实拍。摄影：Michael.Camilleri · Flickr / Wikimedia · CC BY 2.0。'
  }
];

const DRAGON_INFO = {
  id: 'dragon_incense',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 绝壁实景画境｜1050M',
  title: '南岩绝壁 · 天下第一龙头香',
  sub: '南岩宫两仪殿悬崖石梁（ALT 1050M）· 悬水通透实景画境',
  quote: '雕龙青石梁凌空探出万丈云壑，龙头顶托鎏金香炉；清康熙年间立碑禁烧以护香客，化惊险为敬畏，正合武当「祈福胜地」向善护生之道。',
  metaLabel: '世界文化遗产与实拍溯源（100% 真实摄影）',
  meta: '明代石匠依南岩绝壁凿刻 2.9 米凌空龙首石梁，因正对天柱峰金殿被誉为「天下第一香」。实拍影像：Gisling · Wikimedia Commons · CC BY-SA 3.0。'
};

const GOLDEN_HALL_INFO = {
  id: 'golden_hall_3d',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 360° 云海实景环幕｜1612M',
  title: '天柱金顶 · 永乐铜铸太和殿',
  sub: '武当山天柱峰绝顶（ALT 1612M）· 1994 年列入《世界文化遗产名录》',
  quote: '永乐十四年敕建，二十吨精铜与三百公斤黄金铸就重檐庑殿，在三百六十度云海天镜环幕之中迎着晨曦熠熠生辉。',
  metaLabel: '遗产价值与 2025 实拍溯源（100% 真实摄影）',
  meta: '殿高 5.54 米、面阔三间，为中国现存最大最完整的铜铸鎏金仿木宫殿。正面高精实拍：Yumeto（2025）· CC BY-SA 4.0；双翼云海日出实拍：liuzr99 · CC BY-SA 2.0。'
};

const TWELVE_BEAMS_INFO = {
  tag: '第一境 · 3D 榫卯基因拆解',
  title: '一柱十二梁 · 明代木构智慧',
  sub: '太子坡五云楼（ALT 720M）· 「数字武当」古建轻量化 3D 构件',
  quote: '一根八角楠木主柱以穿斗榫卯凌空承托十二根交叉横梁，全无一颗铁钉，顺应山势化解千斤荷载，暗合武当太极「四两拨千斤」的力学哲学。',
  metaLabel: '数字孪生与交互说明',
  meta: '点击下方按钮可动态拆解与复位十二道交错榫卯横梁；这一明代穿斗式结构，亦是「数字武当」文化遗产数字资产库重点记录的东方建筑基因。'
};

/* ============================================================================
   2. CAMERA ROUTE: FULL 5-ACT IMPERIAL CENTRAL AXIS (240M -> 1612M · 1120vh)
   ============================================================================ */
const CAMERA_ROUTE = [
  // Act 0: Prologue behind Xuan-Yue-Men stone paifang — natural eye-level entry (+1.42m -> +1.52m)
  { p: 0.00,  pos: [0.0,   1.42, 5.4],    look: [0.0,   1.72, -26.0],  alt: 240 },
  { p: 0.06,  pos: [0.0,   1.46, -2.0],   look: [0.0,   1.74, -29.0],  alt: 490 },
  { p: 0.09,  pos: [0.0,   1.48, -8.2],   look: [0.0,   1.76, -33.0],  alt: 675 },
  { p: 0.13,  pos: [-0.15, 1.52, -13.6],  look: [0.15,  1.78, -38.0],  alt: 716 },
  // Act 1: Terrace 1 — Taizipo Nine-Bend Red Wall & Ming Colonnade (+1.54m eye level + gentle gallery weave)
  { p: 0.16,  pos: [-0.38, 1.54, -16.8],  look: [0.42,  1.80, -42.0],  alt: 720 },
  { p: 0.21,  pos: [0.22,  1.54, -27.2],  look: [-0.15, 1.82, -52.0],  alt: 720 },
  { p: 0.26,  pos: [-0.18, 1.56, -38.5],  look: [0.05,  1.95, -60.0],  alt: 720 },
  { p: 0.29,  pos: [0.0,   1.62, -45.2],  look: [0.0,   2.55, -63.0],  alt: 726 },
  // Taiji Cloud Bridge Climb (z = -50.2 -> -66.2, y = 0.0 -> +3.6m; strictly +2.28m clear above every tread)
  { p: 0.33,  pos: [0.0,   3.25, -54.5],  look: [0.0,   4.75, -72.0],  alt: 758 },
  { p: 0.37,  pos: [0.0,   4.78, -61.4],  look: [0.0,   5.48, -80.0],  alt: 785 },
  // Act 2: Terrace 2 — Zixiao Elevated Mirror-Water Terrace (+1.58m..+1.64m eye level + spatial weave)
  { p: 0.41,  pos: [0.0,   5.18, -69.5],  look: [0.0,   5.42, -92.0],  alt: 800 },
  { p: 0.44,  pos: [0.32,  5.18, -76.5],  look: [-0.20, 5.44, -98.0],  alt: 800 },
  { p: 0.49,  pos: [-0.26, 5.20, -86.5],  look: [0.15,  5.50, -104.0], alt: 800 },
  { p: 0.53,  pos: [0.0,   5.26, -96.5],  look: [0.0,   6.05, -116.0], alt: 810 },
  // Zixiao Exit Archway & Open Cliffside Stairway (z = -101.2 -> -121.2, y = +3.6 -> +9.2m; commanding cloud-glider overview!)
  { p: 0.548, pos: [-0.15, 6.55, -102.2], look: [-0.35, 8.20, -124.0], alt: 845 },
  { p: 0.568, pos: [-0.48, 9.05, -108.5], look: [-0.85, 10.15, -138.0], alt: 905 },
  { p: 0.595, pos: [-0.25, 10.82, -116.8], look: [-0.30, 11.20, -144.0], alt: 995 },
  // Act 3: Terrace 3 — Nanyan Cliff Palace & Dragon-Head Incense (+1.65m eye level, sweeping open cliff vista)
  { p: 0.62,  pos: [-0.15, 10.85, -123.5], look: [0.25, 11.25, -144.0], alt: 1050 },
  { p: 0.66,  pos: [0.45,  10.85, -135.5], look: [-0.65, 11.30, -150.0], alt: 1050 },
  { p: 0.69,  pos: [0.22,  10.85, -145.5], look: [-0.30, 11.35, -162.0], alt: 1050 },
  { p: 0.72,  pos: [0.0,   10.92, -156.5], look: [0.0,  12.75, -174.0], alt: 1065 },
  // Three-Heaven-Gates Golden-Mist Ascension (z = -162 -> -184, y = +9.2 -> +16.0m; elevated floating ascent framing Golden Hall!)
  { p: 0.745, pos: [0.0,   12.88, -165.0], look: [0.0,  15.80, -188.0], alt: 1210 },
  { p: 0.768, pos: [0.0,   15.38, -173.0], look: [0.0,  18.45, -206.0], alt: 1385 },
  { p: 0.792, pos: [0.0,   17.65, -180.8], look: [0.0,  19.20, -222.0], alt: 1555 },
  { p: 0.818, pos: [0.0,   18.05, -187.5], look: [0.0,  19.35, -226.0], alt: 1608 },
  // Act 4: Terrace 4 — Tianzhu Golden Summit 360° Sky-Mirror Sanctuary (sweeping elevated hero arc, +2.45m -> +3.65m!)
  { p: 0.855, pos: [-1.85, 18.45, -195.5], look: [0.35,  19.65, -229.2], alt: 1612 },
  { p: 0.895, pos: [0.0,   18.85, -203.0], look: [0.0,   19.95, -229.2], alt: 1612 },
  { p: 0.945, pos: [1.75,  19.25, -209.5], look: [-0.30, 20.15, -229.2], alt: 1612 },
  { p: 1.00,  pos: [0.0,   19.65, -214.0], look: [0.0,   20.35, -229.2], alt: 1612 }
];

const STAGES = [
  { maxP: 0.11,  idx: 0, place: '玄岳门 · 卯时',   kicker: '序 · 启门｜治世玄岳 · 240M',       title: '治世玄岳 · 数智启山', desc: '穿过明代「治世玄岳」石牌坊，步入数字武当叠水天镜，开启世界文化遗产五幕云游之旅。' },
  { maxP: 0.295, idx: 1, place: '太子坡 · 辰时',   kicker: '第一境 · 建筑智慧｜太子坡 · 720M',  title: '九曲朱墙 · 一重天镜', desc: '沿青石御道缓行，感悟「一柱十二梁」暗合太极力学的明代木构智慧，点击画窗或 3D 榫卯即可拆解细赏。' },
  { maxP: 0.395, idx: 2, place: '太极云桥 · 登高', kicker: '太极和合云桥｜720M → 800M',        title: '太极和合 · 踏云登高', desc: '脚下浮石随太极动静韵律拾级而上，鎏金太极云纹在山岚间缓缓流转，衔通太子坡与紫霄福地。' },
  { maxP: 0.565, idx: 3, place: '紫霄宫 · 巳时',   kicker: '第二境 · 非遗道乐｜紫霄崇台 · 800M', title: '紫霄崇台 · 二重镜池', desc: '登临皇家道观紫霄宫，国家级非遗武当宫观道乐与孔雀蓝琉璃瓦共映一池，前方古神道直赴南岩绝壁。' },
  { maxP: 0.785, idx: 4, place: '南岩绝壁 · 午时', kicker: '第三境 · 绝壁康养｜南岩宫 · 1050M',  title: '绝壁生观 · 祈福问道', desc: '天人合一的崖窟丹宫与 3D「龙头香」悬于云壑，一隅暖灯道茶尽显康养慢游温度；穿一二三天门即赴金顶。' },
  { maxP: 0.965, idx: 5, place: '天柱金顶 · 破晓', kicker: '第四境 · 世界遗产｜天柱金顶 · 1612M', title: '祈福胜地 · 太极武当', desc: '破云登临 1612 米天柱金顶，仰观永乐铜铸太和殿；可点击金殿细赏，或长按太极落印求取明清真迹武当云海时辰帖。' },
  { maxP: 1.05,  idx: 6, place: '终章 · 全域行旅', kicker: '终 · 落地｜山上山下全域联动',       title: '云端漫游 · 山海可赴', desc: '继续向下滚动展开云宣纸行旅志：查阅武当百景实拍、山下《武当一梦》与“太极之夜”全域攻略及官方预约。' }
];

/* ============================================================================
   3. RENDERER, SCENE, COMPOSER (Strict #141920 墨黛 Palette & Mobile Tiering)
   ============================================================================ */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.getElementById('gl-stage');

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: 'high-performance'
});
const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 2);
let curDpr = maxDpr;
renderer.setPixelRatio(curDpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Procedural HDR PMREM Environment Maps (Morning Song-Celadon & Golden Summit Dawn)
// Gives all metallic PBR materials (bronze, gilded trim, glazed tiles) authentic sky & sun specular reflections
// with 0 KB extra download instead of black reflections propped up by fake emissive!
function buildWudangEnvMap({ zenith, horizon, ground, sunColor, sunDirVec, sunPower = 5.5 }) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(20, 32, 16);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uZenith: { value: new THREE.Color(zenith) },
      uHorizon: { value: new THREE.Color(horizon) },
      uGround: { value: new THREE.Color(ground) },
      uSunCol: { value: new THREE.Color(sunColor) },
      uSunDir: { value: sunDirVec.clone().normalize() },
      uSunPower: { value: sunPower }
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround;
      uniform vec3 uSunCol; uniform vec3 uSunDir; uniform float uSunPower;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        float down = clamp(-d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(up, 0.55));
        col = mix(col, uGround, pow(down, 0.45));
        float sunCos = max(dot(d, uSunDir), 0.0);
        col += uSunCol * (pow(sunCos, 96.0) * uSunPower + pow(sunCos, 8.0) * 0.65);
        // Subtle architectural sky-bounce band so vertical bronze edges catch crisp highlights from both sides
        float rimBand = exp(-pow((d.y - 0.14) / 0.22, 2.0));
        col += uHorizon * rimBand * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(envGeo, envMat));
  const rt = pmrem.fromScene(envScene, 0.032);
  envGeo.dispose();
  envMat.dispose();
  pmrem.dispose();
  return rt;
}

const envMorningRT = buildWudangEnvMap({
  zenith: 0x6ea0c8,
  horizon: 0xdbe6ef,
  ground: 0x4b6274,
  sunColor: 0xfff0cc,
  sunDirVec: new THREE.Vector3(-14, 22, 10),
  sunPower: 5.8
});
const envDawnRT = buildWudangEnvMap({
  zenith: 0x8ea7c4,
  horizon: 0xf4d2a4,
  ground: 0x6e5c4a,
  sunColor: 0xffd588,
  sunDirVec: new THREE.Vector3(-4, 14, -22),
  sunPower: 7.0
});
scene.environment = envMorningRT.texture;
scene.environmentIntensity = 0.92;
let activeEnvKey = 'morning';
const FOG_ACT1 = new THREE.Color(0xc2d5e4);      // 晓雾天青 · 清透山岚
const FOG_ACT2 = new THREE.Color(0xcfdde8);      // 巳时晴岚 · 宣纸天光
const FOG_ACT3 = new THREE.Color(0xb2c6d6);      // 南岩青岚 · 崖谷云带
const FOG_MIST_GATE = new THREE.Color(0xe8d9c2); // 三天门暖金流云微曦
const FOG_ACT4 = new THREE.Color(0xedd9bc);      // 金顶破晓晨霞
scene.background = FOG_ACT1.clone();
scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);

const camera = new THREE.PerspectiveCamera(44.5, window.innerWidth / window.innerHeight, 0.15, 420);
camera.position.set(0, 1.42, 5.4);
camera.lookAt(0.0, 1.72, -26.0);

const enterBtn = document.getElementById('enterBtn');
const enterMutedBtn = document.getElementById('enterMutedBtn');
const heroVeilEl = document.getElementById('heroVeil');
const entryMistVeilEl = document.getElementById('entryMistVeil');
const portalFlashVeilEl = document.getElementById('portalFlashVeil');
const odoNumEl = document.getElementById('odoNum');
const odoFillEl = document.getElementById('odoFill');
const odoTagEl = document.getElementById('odoTag');
const loadNote = document.getElementById('loadNote');
const replayIntroBtn = document.getElementById('replayIntroBtn');

let assetsReady = false;
let preloadTimedOut = false;
let rawLoadProgress = 0.0;
let odoPct = 0.0;
let heroReady = false;
let compiledOnce = false;
let pass1Preloaded = false;
let interlude = null;

function triggerSilentPreloadAndCompile() {
  if (!compiledOnce && assetsReady && renderer.compileAsync) {
    compiledOnce = true;
    renderer.compileAsync(scene, camera).catch(() => {});
  }
  if (!pass1Preloaded && interlude) {
    pass1Preloaded = true;
    interlude.preloadPass1();
  }
}

function isInterludeHeadReady() {
  if (!interlude) return false;
  const st = interlude.getState();
  if (typeof st.headReady === 'boolean') return st.headReady;
  return (st.loadedFrames || 0) >= 48;
}

function completeHeroPreloader() {
  if (heroReady) return;
  heroReady = true;
  assetsReady = true;
  rawLoadProgress = 1.0;
  odoPct = 100.0;
  if (odoNumEl) odoNumEl.textContent = '100';
  if (odoFillEl) odoFillEl.style.width = '100%';
  if (odoTagEl) odoTagEl.textContent = '云台已备';
  if (loadNote) loadNote.textContent = '明清古图实拍序幕与两重水镜云台已就绪';
  if (enterBtn) enterBtn.disabled = false;
  if (enterMutedBtn) enterMutedBtn.disabled = false;
  if (heroVeilEl) heroVeilEl.classList.add('ready');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  triggerSilentPreloadAndCompile();
}

function updatePreloader(dt) {
  if (heroReady) return;
  const ist = interlude ? interlude.getState() : null;
  const headRatio = ist ? Math.min(1.0, (ist.loadedFrames || 0) / 48.0) : 0.0;
  const headDone = isInterludeHeadReady();
  const readyNow = (assetsReady && headDone) || preloadTimedOut;

  if (prefersReduced && readyNow) {
    completeHeroPreloader();
    return;
  }
  const combined = rawLoadProgress * 0.45 + headRatio * 0.55;
  const targetPct = readyNow ? 100.0 : Math.min(96.0, Math.max(12.0, combined * 95.0));
  const step = Math.max(42.0, (targetPct - odoPct) * 6.4) * dt;
  odoPct = Math.min(targetPct, odoPct + step);
  const shown = Math.min(100, Math.floor(odoPct));
  if (odoNumEl) odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
  if (odoFillEl) odoFillEl.style.width = `${odoPct.toFixed(1)}%`;
  if (readyNow && odoPct >= 99.6) {
    completeHeroPreloader();
  }
}

const loadMgr = new THREE.LoadingManager(
  () => {
    rawLoadProgress = 1.0;
    assetsReady = true;
    triggerSilentPreloadAndCompile();
  },
  (_u, l, t) => {
    if (t > 0) rawLoadProgress = Math.max(rawLoadProgress, l / t);
    if (loadNote && !heroReady) {
      loadNote.textContent = `正在铺展武当实拍与序幕帧序（${l} / ${t}）...`;
    }
  }
);
setTimeout(() => {
  if (!assetsReady) {
    rawLoadProgress = 1.0;
    assetsReady = true;
    triggerSilentPreloadAndCompile();
  }
}, 4000);
setTimeout(() => {
  if (!heroReady) {
    preloadTimedOut = true;
  }
}, 6500);

const texLoader = new THREE.TextureLoader(loadMgr);
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function loadTex(url, srgb = true, rx = 1, ry = 1) {
  const t = texLoader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (rx !== 1 || ry !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}

/* ============================================================================
   4. DUAL-SCROLL FFT NORMAL + 8-TAP VOGEL DISK MIRROR WATER (1 ACTIVE AT A TIME!)
   ============================================================================ */
const waterNormalTex = loadTex('/real_v3/water_normal_wudang.png', false, 1, 1);
waterNormalTex.wrapS = THREE.RepeatWrapping;
waterNormalTex.wrapT = THREE.RepeatWrapping;

const MAX_RIPPLES = 12;
let rippleCursor = 0;

function makeMirrorWater(width, length, yPos, zCenter, xCenter = 0, circleRadius = 0) {
  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
  const shader = {
    name: 'V7SteppedMirrorWater',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uNormalMap: { value: waterNormalTex },
      uTime: { value: 0 },
      uRipples: { value: ripples },
      uCursorWorld: { value: new THREE.Vector3(999, yPos, 999) },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0108 },
      uWaterTint: { value: new THREE.Color(0x5c798c) },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uReflectMix: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform sampler2D uNormalMap;
      uniform float uTime;
      uniform vec4 uRipples[12];
      uniform vec3 uCursorWorld;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uWaterTint;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uReflectMix;
      varying vec4 vUv;
      varying vec3 vWorldPos;

      void main() {
        float t = uTime;
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        float detailFade = 1.0 - smoothstep(5.0, 28.0, camDist);

        // Dual-scroll periodic FFT water normal map
        vec2 n1 = texture2D(uNormalMap, p * 0.14 + vec2(t * 0.011, t * 0.016)).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, p * 0.25 - vec2(t * 0.009, t * 0.013)).rg * 2.0 - 1.0;
        vec2 nMix = n1 * 0.65 + n2 * (0.35 * detailFade);
        vec2 distort = nMix * 0.0085;

        // Interactive cursor & click concentric ripples (strict GLSL ES NaN-safe!)
        float glint = 0.0;
        float inkTrough = 0.0;
        for (int i = 0; i < 12; i++) {
          vec4 rp = uRipples[i];
          float age = t - rp.z;
          if (age > 0.0 && age < 3.6 && rp.w > 0.01) {
            vec2 dv = p - rp.xy;
            float d = length(dv);
            float rad = age * 2.75;
            float dr = (d - rad) * 1.85;
            float env = exp(-(dr * dr));
            float fade = exp(-age * 0.78) * rp.w;
            float waveSin = sin((d - rad) * 13.5);
            distort += (dv / (d + 0.001)) * env * waveSin * fade * 0.044;
            float drg = (d - rad) * 2.8;
            glint += exp(-(drg * drg)) * fade * 0.24;
            float drt = (d - (rad - 0.18)) * 3.2;
            inkTrough += exp(-(drt * drt)) * fade * 0.14;
          }
        }

        // 8-tap Golden-Angle Vogel Disk softened reflection (painterly Monet-100 silk!)
        vec4 baseUv = vUv;
        float wSafe = max(baseUv.w, 0.001);
        baseUv.xy += distort * wSafe;
        vec3 refl = vec3(0.0);
        float blurR = (0.0022 + 0.0018 * (1.0 - detailFade)) * wSafe;
        for (int k = 0; k < 8; k++) {
          float fk = float(k);
          float ang = fk * 2.3999632;
          float rr = sqrt((fk + 0.5) / 8.0) * blurR;
          vec4 suv = baseUv;
          suv.xy += vec2(cos(ang), sin(ang)) * rr;
          refl += texture2DProj(tDiffuse, suv).rgb;
        }
        refl *= 0.125;

        // Matching analytical sky reflection fallback so uReflectMix fades seamlessly from dormant water!
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(V.y, 0.0, 1.0);
        float oneMinus = max(1.0 - ndv, 0.0001);
        float fres = oneMinus * oneMinus * oneMinus;
        vec3 skyZen = mix(vec3(0.42, 0.58, 0.72), vec3(0.62, 0.68, 0.76), uMorningMix);
        skyZen = mix(skyZen, vec3(0.76, 0.62, 0.44), uDawnMix);
        vec3 skyHor = mix(uFogColor * 0.96, vec3(0.96, 0.84, 0.64), uDawnMix * 0.65);
        vec3 skyRefl = mix(skyZen, skyHor, smoothstep(0.0, 0.9, 1.0 - ndv)) * (0.94 + 0.10 * nMix.x);
        vec3 blendedRefl = mix(skyRefl, refl * color * 1.02, clamp(uReflectMix, 0.0, 1.0));
        vec3 waterCol = mix(uWaterTint, blendedRefl, 0.78 + 0.18 * fres);

        // Localized sunlit cursor micro-caustics + crisp dual-tone click wave crests (gold highlight + ink trough!)
        float cd = length(p - uCursorWorld.xz);
        float csMask = exp(-(cd * cd) * 0.95) * detailFade;
        float csLine = smoothstep(0.18, 0.45, length(n1 - n2));
        waterCol = mix(waterCol, waterCol * vec3(0.76, 0.84, 0.90), clamp(inkTrough, 0.0, 0.32));
        waterCol += vec3(1.0, 0.91, 0.66) * (glint * 0.95 + csMask * csLine * 0.16);

        // Exponential Song-painting morning mist fog
        float fd = uFogDensity * camDist;
        float fogF = 1.0 - exp(-(fd * fd));
        vec3 finalCol = mix(waterCol, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  };

  const geo = circleRadius > 0
    ? new THREE.CircleGeometry(circleRadius, 64)
    : new THREE.PlaneGeometry(width, length);
  const refl = new Reflector(geo, {
    clipBias: 0.004,
    textureWidth: isMobile ? 512 : 1024,
    textureHeight: isMobile ? 512 : 1024,
    color: 0xeef5fa,
    multisample: isMobile ? 0 : 2,
    shader
  });
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(xCenter, yPos, zCenter);
  scene.add(refl);

  // Matching animated sky-reflecting water shader shown on sleeping terraces (ZERO dead-gray slab pop-in!)
  const dormantGeo = circleRadius > 0
    ? new THREE.CircleGeometry(circleRadius, 64)
    : new THREE.PlaneGeometry(width, length);
  const dormantMat = new THREE.ShaderMaterial({
    uniforms: {
      uNormalMap: { value: waterNormalTex },
      uTime: { value: 0 },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0108 },
      uWaterTint: { value: new THREE.Color(0x5c798c) },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNormalMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uWaterTint;
      uniform float uMorningMix;
      uniform float uDawnMix;
      varying vec3 vWorldPos;
      void main() {
        float t = uTime;
        vec2 p = vWorldPos.xz;
        float camDist = length(cameraPosition - vWorldPos);
        vec2 n1 = texture2D(uNormalMap, p * 0.14 + vec2(t * 0.011, t * 0.016)).rg * 2.0 - 1.0;
        vec2 n2 = texture2D(uNormalMap, p * 0.25 - vec2(t * 0.009, t * 0.013)).rg * 2.0 - 1.0;
        vec2 nMix = n1 * 0.65 + n2 * 0.35;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(V.y, 0.0, 1.0);
        float oneMinus = max(1.0 - ndv, 0.0001);
        float fres = oneMinus * oneMinus * oneMinus;
        vec3 skyZen = mix(vec3(0.42, 0.58, 0.72), vec3(0.62, 0.68, 0.76), uMorningMix);
        skyZen = mix(skyZen, vec3(0.76, 0.62, 0.44), uDawnMix);
        vec3 skyHor = mix(uFogColor * 0.96, vec3(0.96, 0.84, 0.64), uDawnMix * 0.65);
        vec3 skyRefl = mix(skyZen, skyHor, smoothstep(0.0, 0.9, 1.0 - ndv)) * (0.94 + 0.10 * nMix.x);
        vec3 waterCol = mix(uWaterTint, skyRefl, 0.78 + 0.18 * fres);
        float glint = pow(max(0.0, 0.5 + 0.5 * nMix.y), 14.0) * 0.12;
        waterCol += vec3(1.0, 0.92, 0.72) * glint;
        float fd = uFogDensity * camDist;
        float fogF = 1.0 - exp(-(fd * fd));
        vec3 finalCol = mix(waterCol, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dormant = new THREE.Mesh(dormantGeo, dormantMat);
  dormant.rotation.x = -Math.PI / 2;
  dormant.position.set(xCenter, yPos - 0.015, zCenter);
  dormant.visible = false;
  scene.add(dormant);

  return { refl, dormant, dormantMat, yPos, reflectMix: 1.0 };
}

const mirrorTerrace1 = makeMirrorWater(10.5, 56.8, TERRACE1_Y, -21.8, 0.85);
const mirrorTerrace2 = makeMirrorWater(11.6, 44.0, TERRACE2_Y, -88.2, 0.0);
const mirrorTerrace3 = makeMirrorWater(10.8, 42.0, TERRACE3_Y, -141.6, 0.0);
const mirrorTerrace4 = makeMirrorWater(50.0, 50.0, TERRACE4_Y, -206.0, 0.0, 24.75);
const mirrorTerraces = [mirrorTerrace1, mirrorTerrace2, mirrorTerrace3, mirrorTerrace4];

function getActiveTerraceIdx(z) {
  return z > -58.5 ? 1 : (z > -112.0 ? 2 : (z > -173.0 ? 3 : 4));
}
function getActiveMirrorByIdx(idx) {
  return mirrorTerraces[Math.max(0, Math.min(3, idx - 1))];
}
function setActiveTerrace(idx, camZ = null) {
  // Smooth blend factor near staircase handoff boundaries so reflection gently enters instead of snapping!
  let mixAmt = 1.0;
  if (typeof camZ === 'number') {
    const d1 = Math.abs(camZ - (-58.5));
    const d2 = Math.abs(camZ - (-112.0));
    const d3 = Math.abs(camZ - (-173.0));
    const nearEdge = Math.min(d1, d2, d3);
    mixAmt = THREE.MathUtils.smoothstep(nearEdge, 0.0, 3.8);
  }
  for (let i = 0; i < mirrorTerraces.length; i++) {
    const on = (i === idx - 1);
    mirrorTerraces[i].refl.visible = on;
    mirrorTerraces[i].dormant.visible = !on;
    mirrorTerraces[i].reflectMix = on ? mixAmt : 0.0;
    mirrorTerraces[i].refl.material.uniforms.uReflectMix.value = on ? mixAmt : 0.0;
  }
}
// Start with ONLY Terrace 1 Reflector active (strictly 1 active Reflector at any time!)
setActiveTerrace(1);

function triggerRipple(targetMirror, wx, wz, strength, nowSec) {
  const arr = targetMirror.refl.material.uniforms.uRipples.value;
  arr[rippleCursor].set(wx, wz, nowSec, strength);
  rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
}

// Invisible hit planes for raycasting cursor ripples on active terrace (Terraces 1..4)
const hitPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 60), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane1.rotation.x = -Math.PI / 2; hitPlane1.position.set(0.5, TERRACE1_Y + 0.01, -22); scene.add(hitPlane1);
const hitPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 48), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane2.rotation.x = -Math.PI / 2; hitPlane2.position.set(0, TERRACE2_Y + 0.01, -88); scene.add(hitPlane2);
const hitPlane3 = new THREE.Mesh(new THREE.PlaneGeometry(14, 46), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane3.rotation.x = -Math.PI / 2; hitPlane3.position.set(0, TERRACE3_Y + 0.01, -141.6); scene.add(hitPlane3);
const hitPlane4 = new THREE.Mesh(new THREE.CircleGeometry(24.9, 48), new THREE.MeshBasicMaterial({ visible: false }));
hitPlane4.rotation.x = -Math.PI / 2; hitPlane4.position.set(0, TERRACE4_Y + 0.01, -206.0); scene.add(hitPlane4);
const hitPlanes = [hitPlane1, hitPlane2, hitPlane3, hitPlane4];

/* ============================================================================
   5. BUILDHALL.JS-INSPIRED SCULPTURAL ARCHITECTURE + REAL PBR BUMP RELIEF & SDF
   ============================================================================ */
const plasterDiff = loadTex('/pbr/painted_plaster_wall_diff.jpg', true, 1, 1);
plasterDiff.wrapS = plasterDiff.wrapT = THREE.RepeatWrapping;
const plasterNor = loadTex('/pbr/painted_plaster_wall_nor.jpg', false, 1, 1);
plasterNor.wrapS = plasterNor.wrapT = THREE.RepeatWrapping;
const plasterRough = loadTex('/pbr/painted_plaster_wall_rough.jpg', false, 1, 1);
plasterRough.wrapS = plasterRough.wrapT = THREE.RepeatWrapping;

const stoneDiff = loadTex('/pbr/coast_sand_rocks_02_diff.jpg', true, 1, 1);
stoneDiff.wrapS = stoneDiff.wrapT = THREE.RepeatWrapping;
const stoneNor = loadTex('/pbr/coast_sand_rocks_02_nor.jpg', false, 1, 1);
stoneNor.wrapS = stoneNor.wrapT = THREE.RepeatWrapping;
const stoneRough = loadTex('/pbr/coast_sand_rocks_02_rough.jpg', false, 1, 1);
stoneRough.wrapS = stoneRough.wrapT = THREE.RepeatWrapping;

const woodDiff = loadTex('/pbr/wood_table_worn_diff.jpg', true, 1, 1);
woodDiff.wrapS = woodDiff.wrapT = THREE.RepeatWrapping;
const woodNor = loadTex('/pbr/wood_table_worn_nor.jpg', false, 1, 1);
woodNor.wrapS = woodNor.wrapT = THREE.RepeatWrapping;
const woodRough = loadTex('/pbr/wood_table_worn_rough.jpg', false, 1, 1);
woodRough.wrapS = woodRough.wrapT = THREE.RepeatWrapping;

// Procedural fluted Ming peacock-blue glazed roof tile maps (筒瓦/板瓦凹凸法线 + 釉面粗糙度 + 瓦垄色差)
function makeGlazedTileMaps() {
  const S = 512;
  const cols = 10;
  const rows = 4;

  // Heightfield: cylindrical semi-round ribs along X + overlapping stepped tile courses along Y
  const hBuf = new Float32Array(S * S);
  const diffCv = document.createElement('canvas');
  diffCv.width = diffCv.height = S;
  const dCtx = diffCv.getContext('2d');
  const dImg = dCtx.createImageData(S, S);

  const roughCv = document.createElement('canvas');
  roughCv.width = roughCv.height = S;
  const rCtx = roughCv.getContext('2d');
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const v = (y / S) * rows;
    const fy = v - Math.floor(v);
    // Tile course overlap lip (slight ramp + sharp shadow drop at seam)
    const courseSlope = fy * 0.28 + (fy < 0.08 ? -0.22 * (1.0 - fy / 0.08) : 0.0);
    for (let x = 0; x < S; x++) {
      const u = (x / S) * cols;
      const fx = u - Math.floor(u);
      // Alternating semi-cylindrical ridge tile (筒瓦) and concave pan trough (板瓦)
      const rib = Math.pow(Math.max(0, Math.sin(fx * Math.PI)), 0.72);
      const groove = fx < 0.07 || fx > 0.93 ? -0.18 : 0.0;
      const idx = y * S + x;
      const micro = (Math.sin(x * 0.37 + y * 0.21) * 0.5 + Math.cos(x * 0.19 - y * 0.43) * 0.5) * 0.025;
      const h = rib * 0.82 + courseSlope + groove + micro;
      hBuf[idx] = h;

      // Peacock-blue imperial Ming glaze color variation (richer teal in troughs, brighter celadon on sunlit ribs)
      const seamAO = (fy < 0.09 ? 0.62 + 0.38 * (fy / 0.09) : 1.0) * (groove < 0 ? 0.72 : 1.0);
      const glaze = 0.78 + 0.26 * rib;
      const p4 = idx * 4;
      dImg.data[p4 + 0] = Math.round(THREE.MathUtils.clamp((22 + 16 * rib + micro * 80) * seamAO * glaze, 0, 255));
      dImg.data[p4 + 1] = Math.round(THREE.MathUtils.clamp((96 + 34 * rib + micro * 90) * seamAO * glaze, 0, 255));
      dImg.data[p4 + 2] = Math.round(THREE.MathUtils.clamp((116 + 38 * rib + micro * 90) * seamAO * glaze, 0, 255));
      dImg.data[p4 + 3] = 255;

      // Glossy ceramic glaze on tile crowns (~0.18), slightly weathered matte dust in mortar seams (~0.58)
      const roughVal = Math.round(THREE.MathUtils.clamp((0.20 + (1.0 - rib) * 0.14 + (seamAO < 0.9 ? 0.26 : 0.0)) * 255, 36, 220));
      rImg.data[p4 + 0] = roughVal;
      rImg.data[p4 + 1] = roughVal;
      rImg.data[p4 + 2] = roughVal;
      rImg.data[p4 + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Convert heightfield to tangent-space normal map via central differences
  const norCv = document.createElement('canvas');
  norCv.width = norCv.height = S;
  const nCtx = norCv.getContext('2d');
  const nImg = nCtx.createImageData(S, S);
  const strength = 5.2;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S;
    const yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S;
      const xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const invL = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invL; ny *= invL; nz *= invL;
      const p4 = (y * S + x) * 4;
      nImg.data[p4 + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const mkTex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.anisotropy = maxAniso;
    return t;
  };
  return {
    diff: mkTex(diffCv, true),
    nor: mkTex(norCv, false),
    rough: mkTex(roughCv, false)
  };
}
const glazedTileMaps = makeGlazedTileMaps();

// Pack all 13 real palace windows (padded to 14) for analytical daylight gallery wash + rotated 2D Box SDF contact shadows!
const MAX_SPOTS = 14;
const spotPosArr = [];
const spotSizeArr = [];
const spotLiftArr = new Float32Array(MAX_SPOTS);
for (let i = 0; i < MAX_SPOTS; i++) {
  const w = WINDOWS[i];
  if (w) {
    spotPosArr.push(new THREE.Vector4(w.pos[0], w.pos[1], w.pos[2], w.rotY));
    spotSizeArr.push(new THREE.Vector4(w.w * 0.52, w.h * 0.52, 0, 0));
  } else {
    spotPosArr.push(new THREE.Vector4(0, -999, 0, 0));
    spotSizeArr.push(new THREE.Vector4(0, 0, 0, 0));
  }
}

const sharedSunDir = new THREE.Vector3(-14, 22, 10).normalize();

function makeArchitecturalMat({ baseColorHex, texMap, norMap, roughMap, uvScale = 0.24, bumpGain = 0.42, isWall = 1.0, spotGain = 1.0 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texMap },
      uNorMap: { value: norMap },
      uRoughMap: { value: roughMap },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uUvScale: { value: uvScale },
      uBumpGain: { value: bumpGain },
      uIsWall: { value: isWall },
      uSpotGain: { value: spotGain },
      uSpotPos: { value: spotPosArr },
      uSpotSize: { value: spotSizeArr },
      uSpotLift: { value: spotLiftArr },
      uSunDir: { value: sharedSunDir },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0108 },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 localPos = vec4(position, 1.0);
        vec3 localNor = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNor = mat3(instanceMatrix) * localNor;
        #endif
        vec4 wp = modelMatrix * localPos;
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * localNor);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uNorMap;
      uniform sampler2D uRoughMap;
      uniform vec3 uBaseColor;
      uniform float uUvScale;
      uniform float uBumpGain;
      uniform float uIsWall;
      uniform float uSpotGain;
      uniform vec4 uSpotPos[14];
      uniform vec4 uSpotSize[14];
      uniform float uSpotLift[14];
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uMorningMix;
      uniform float uDawnMix;
      varying vec3 vW;
      varying vec3 vN;

      // Continuous piecewise-linear floor elevation matching all 4 terraces & 3 stair slopes (zero mid-stair waterline snap!)
      float terraceFloorY(float z) {
        if (z >= -50.2) return 0.0;
        if (z > -66.2) return mix(0.0, 3.6, clamp((-50.2 - z) / 16.0, 0.0, 1.0));
        if (z >= -101.2) return 3.6;
        if (z > -121.2) return mix(3.6, 9.2, clamp((-101.2 - z) / 20.0, 0.0, 1.0));
        if (z >= -162.0) return 9.2;
        if (z > -184.0) return mix(9.2, 16.0, clamp((-162.0 - z) / 22.0, 0.0, 1.0));
        return 16.0;
      }

      void main() {
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        // Smooth power-blended triplanar weights (eliminates UV hard seams on curved Nine-Bend Red Wall & sloped stone!)
        vec3 wTri = pow(an, vec3(4.0));
        wTri /= max(wTri.x + wTri.y + wTri.z, 0.0001);

        vec2 uvX = vW.zy * uUvScale;
        vec2 uvY = vW.xz * uUvScale;
        vec2 uvZ = vW.xy * uUvScale;

        vec3 tx = texture2D(uMap, uvX).rgb * wTri.x
                + texture2D(uMap, uvY).rgb * wTri.y
                + texture2D(uMap, uvZ).rgb * wTri.z;
        vec3 txFar = texture2D(uMap, uvX * 0.27 + vec2(0.31, 0.17)).rgb * wTri.x
                   + texture2D(uMap, uvY * 0.27 + vec2(0.31, 0.17)).rgb * wTri.y
                   + texture2D(uMap, uvZ * 0.27 + vec2(0.31, 0.17)).rgb * wTri.z;

        // Whiteout-style blended triplanar normal perturbation with proper face handedness
        vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
        vec3 worldPerturb =
            vec3(0.0, nX.y, nX.x * sign(N0.x)) * wTri.x +
            vec3(nY.x, 0.0, nY.y * sign(N0.y)) * wTri.y +
            vec3(nZ.x * sign(N0.z), nZ.y, 0.0) * wTri.z;
        vec3 N = normalize(N0 + worldPerturb * uBumpGain);

        float rough = clamp(
          texture2D(uRoughMap, uvX).r * wTri.x +
          texture2D(uRoughMap, uvY).r * wTri.y +
          texture2D(uRoughMap, uvZ).r * wTri.z,
          0.26, 0.96
        );

        // Preserve chromatic mineral patina variation from real PBR diffuse instead of collapsing to flat grayscale
        float lumaFine = max(dot(tx, vec3(0.299, 0.587, 0.114)), 0.04);
        float lumaMacro = dot(txFar, vec3(0.299, 0.587, 0.114));
        vec3 chromaShift = mix(vec3(1.0), clamp(tx / lumaFine, vec3(0.78), vec3(1.25)), 0.34);
        vec3 texMod = chromaShift * (0.68 + 0.52 * lumaFine) * (0.88 + 0.24 * lumaMacro);

        // Chiselled stone slab joints & Ming imperial bay seams with subtle bevel shadow
        float joint = 1.0;
        if (an.y > 0.7) {
          float jz = smoothstep(0.010, 0.038, abs(fract(vW.z * 0.55) - 0.5));
          float jx = smoothstep(0.010, 0.038, abs(fract(vW.x * 0.55) - 0.5));
          joint = mix(0.72, 1.0, jz * jx);
        } else if (uIsWall > 0.5) {
          float along = an.x > 0.5 ? vW.z : vW.x;
          float seamV = smoothstep(0.007, 0.022, abs(fract(along / 3.25) - 0.5));
          float courseH = smoothstep(0.006, 0.024, abs(fract(vW.y * 0.78) - 0.5));
          joint = mix(0.82, 1.0, seamV) * mix(0.91, 1.0, courseH);
        }

        // Authentic continuous architectural patina: damp waterline ONLY on flat pool edges (zero mid-stair stripe!)
        float floorY = terraceFloorY(vW.z);
        float onStairSlope =
          (step(-66.2, vW.z) * step(vW.z, -50.2)) +
          (step(-121.2, vW.z) * step(vW.z, -101.2)) +
          (step(-184.0, vW.z) * step(vW.z, -162.0));
        float wetMask = 1.0 - clamp(onStairSlope, 0.0, 1.0);
        float relY = max(vW.y - floorY, 0.0);
        float aoBase = mix(mix(0.82, 0.58, wetMask), 1.0, smoothstep(0.0, 0.85, relY));
        float wetBand = (1.0 - smoothstep(0.0, 0.52, relY)) * wetMask;
        float eaveH = vW.z < -173.0 ? 6.20 : (vW.z < -112.0 ? 5.60 : (vW.z < -62.0 ? 5.35 : 4.55));
        float aoTop = uIsWall > 0.5 ? mix(0.60, 1.0, smoothstep(0.0, 0.72, max(eaveH - relY, 0.0))) : 1.0;

        // Physically inspired GGX microfacet specular + dynamic sun synced to scene dirLight
        vec3 sunDir = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vW);
        float ndl = max(dot(N, sunDir), 0.0);
        float ndv = max(dot(N, V), 0.001);
        float skyWash = mix(0.46, 0.58, uMorningMix) * (0.52 + 0.48 * max(N.y, 0.0));
        float sunDiff = ndl * mix(0.76, 0.92, uMorningMix);
        float bounceFill = (1.0 - smoothstep(0.0, 2.8, relY)) * (1.0 - an.y) * 0.22 * wetMask;

        vec3 H = normalize(sunDir + V);
        float ndh = max(dot(N, H), 0.0);
        float vdh = max(dot(V, H), 0.0);
        float effRough = clamp(rough * (1.0 - wetBand * 0.48), 0.14, 0.96);
        float a2 = pow(effRough, 4.0);
        float denom = (ndh * ndh * (a2 - 1.0) + 1.0);
        float D_ggx = a2 / max(3.1415926 * denom * denom, 0.001);
        float F_schlick = mix(0.04, 0.14, wetBand) + (1.0 - mix(0.04, 0.14, wetBand)) * pow(1.0 - vdh, 5.0);
        float specAmt = clamp(D_ggx * F_schlick * ndl / max(4.0 * ndv * max(ndl, 0.15), 0.08), 0.0, 0.65);

        vec3 albedo = uBaseColor * texMod * joint * aoBase * aoTop;
        albedo = mix(albedo, albedo * vec3(0.76, 0.82, 0.84), wetBand * 0.50);

        vec3 skyCol = mix(vec3(0.74, 0.84, 0.94), vec3(0.94, 0.86, 0.74), uDawnMix * 0.65);
        vec3 sunCol = mix(vec3(1.04, 0.94, 0.78), vec3(1.22, 0.96, 0.68), uDawnMix);
        vec3 lightAcc = skyCol * skyWash
                      + sunCol * sunDiff
                      + vec3(0.72, 0.84, 0.94) * bounceFill;

        // Warm museum picture-lamp highlight + properly rotated 2D Box SDF contact shadow that softens on lift!
        float fShadow = 1.0;
        for (int i = 0; i < 14; i++) {
          vec3 sp = uSpotPos[i].xyz;
          vec2 hs = uSpotSize[i].xy;
          float d3 = length(vW - sp);
          if (d3 > 11.5) continue;

          float dx = abs(vW.x - sp.x);
          float dz = abs(vW.z - sp.z);
          float dy = vW.y - sp.y;
          float cone = exp(-((dx * dx) * 0.16 + (dz * dz) * 0.18 + ((dy - 0.32) * (dy - 0.32)) * 0.22));
          lightAcc += vec3(1.0, 0.88, 0.66) * cone * 0.46 * uSpotGain;

          if (uIsWall > 0.5) {
            // Rotate world delta into frame-local space using uSpotPos[i].w (rotY) so curved red-wall shadows align!
            float rot = uSpotPos[i].w;
            float cr = cos(rot), sr = sin(rot);
            vec3 rel = vW - sp;
            float localX =  rel.x * cr - rel.z * sr;
            float localZ =  rel.x * sr + rel.z * cr;
            if (abs(localZ) < 0.75) {
              float lift = uSpotLift[i];
              vec2 q = abs(vec2(localX, rel.y + 0.08 + lift * 0.06)) - (hs - vec2(0.04, 0.03) + vec2(lift * 0.08));
              float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
              float penumbra = 0.18 + lift * 0.36;
              float darkMin = mix(0.52, 0.78, lift);
              fShadow *= mix(darkMin, 1.0, smoothstep(-0.08, penumbra, sdf));
            }
          }
        }

        vec3 col = albedo * lightAcc * fShadow + sunCol * specAmt;
        // Damp morning granite grazing sheen
        if (an.y > 0.65) {
          float rf = max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001);
          col += vec3(0.76, 0.86, 0.94) * (rf * rf * rf) * (0.22 + wetBand * 0.22);
        }

        // Airy height-weighted mountain mist (keeps near architecture crisp, soft valley mist low near waterline!)
        float dist = length(cameraPosition - vW);
        float heightMist = mix(0.42, 1.0, exp(-max(relY - 0.5, 0.0) * 0.24));
        float fd = uFogDensity * dist * heightMist;
        float fogF = 1.0 - exp(-(fd * fd));
        col = mix(col, uFogColor, clamp(fogF * 0.85, 0.0, 0.85));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

const redWallMat = makeArchitecturalMat({ baseColorHex: 0x923326, texMap: plasterDiff, norMap: plasterNor, roughMap: plasterRough, uvScale: 0.28, bumpGain: 0.45, isWall: 1.0, spotGain: 1.0 });
const slateWallMat = makeArchitecturalMat({ baseColorHex: 0x8e98a3, texMap: plasterDiff, norMap: plasterNor, roughMap: plasterRough, uvScale: 0.25, bumpGain: 0.42, isWall: 1.0, spotGain: 0.95 });
const stoneMat = makeArchitecturalMat({ baseColorHex: 0x677480, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.38, bumpGain: 0.54, isWall: 0.0, spotGain: 0.85 });
const archMats = [redWallMat, slateWallMat, stoneMat];

const copingMat = new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, roughnessMap: stoneRough, color: 0x64727e, roughness: 0.72, metalness: 0.06 });
const glazedTileMat = new THREE.MeshStandardMaterial({
  map: glazedTileMaps.diff,
  normalMap: glazedTileMaps.nor,
  normalScale: new THREE.Vector2(1.15, 1.15),
  roughnessMap: glazedTileMaps.rough,
  color: 0xffffff,
  roughness: 0.24,
  metalness: 0.14
});
const bronzeMat = new THREE.MeshStandardMaterial({
  color: 0xd0ab62,
  roughness: 0.28,
  metalness: 0.84
});
const timberMat = new THREE.MeshStandardMaterial({ map: woodDiff, normalMap: woodNor, roughnessMap: woodRough, color: 0x9b6b42, roughness: 0.56, metalness: 0.04 });
const redPillarMat = new THREE.MeshStandardMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.55, 0.55),
  roughnessMap: woodRough,
  color: 0x963124,
  roughness: 0.36,
  metalness: 0.06
});
const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

// Fresh Song-painting morning hemisphere & sunlit directional lights with dynamic corridor shadow frustum!
const hemiLight = new THREE.HemisphereLight(0xedf5fc, 0x7e8e9d, 1.35);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
dirLight.position.set(-14, 22, 10);
dirLight.castShadow = true;
const shadowRes = isMobile ? 512 : 1024;
dirLight.shadow.mapSize.set(shadowRes, shadowRes);
dirLight.shadow.camera.left = -16;
dirLight.shadow.camera.right = 16;
dirLight.shadow.camera.top = 16;
dirLight.shadow.camera.bottom = -16;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 68;
dirLight.shadow.bias = -0.0004;
dirLight.shadow.normalBias = 0.024;
dirLight.shadow.intensity = 0.55;
scene.add(dirLight.target);
scene.add(dirLight);
const artifactSpot = new THREE.PointLight(0xffe9c2, 16, 16, 1.5);
artifactSpot.position.set(-1.7, 3.4, -42.5);
scene.add(artifactSpot);

// Real CC0 Poly Haven Pure Skies 360° Photographic Cloud Domes (Morning Cerulean Clouds <-> Golden Summit Dawn Clouds!)
const skyMorningTex = loadTex('/real_v7/skies/sky_morning_clouds.webp', true);
skyMorningTex.wrapS = THREE.RepeatWrapping;
skyMorningTex.wrapT = THREE.ClampToEdgeWrapping;
const skyDawnTex = loadTex('/real_v7/skies/sky_summit_dawn.webp', true);
skyDawnTex.wrapS = THREE.RepeatWrapping;
skyDawnTex.wrapT = THREE.ClampToEdgeWrapping;
const cloudPuffTexs = [1, 2, 3, 4].map((i) => loadTex(`/real_v7/skies/cloud_puff_${i}.webp`, true));
const cloudSeaRealTex = loadTex('/real_v7/skies/cloud_sea_real.webp', true, 1, 1);
cloudSeaRealTex.wrapS = cloudSeaRealTex.wrapT = THREE.RepeatWrapping;

const skyDomeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uSkyMorning: { value: skyMorningTex },
    uSkyDawn: { value: skyDawnTex },
    uTime: { value: 0.0 },
    uMorningMix: { value: 0.0 },
    uDawnMix: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vDir;
    void main() {
      vUv = uv;
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uSkyMorning;
    uniform sampler2D uSkyDawn;
    uniform float uTime;
    uniform float uMorningMix;
    uniform float uDawnMix;
    varying vec2 vUv;
    varying vec3 vDir;
    void main() {
      // Azimuth-tuned real-sky cloud drift: places crisp cerulean sky + backlit alto-cumulus clouds ahead (-Z) & overhead!
      vec2 suvMorn = vec2(fract(vUv.x - 0.17 + uTime * 0.0014), clamp(vUv.y, 0.01, 0.99));
      vec2 suvDawn = vec2(fract(vUv.x + uTime * 0.0012), clamp(vUv.y, 0.01, 0.99));
      vec3 cMorn = texture2D(uSkyMorning, suvMorn).rgb;
      vec3 cDawn = texture2D(uSkyDawn, suvDawn).rgb;

      // Crisp Song-celadon sky clarity in linear RGB (zero milky additive smog!)
      float h = clamp(vDir.y, 0.0, 1.0);
      cMorn = pow(max(cMorn, vec3(0.0001)), vec3(1.12, 1.03, 0.94)) * vec3(0.96, 1.01, 1.07);
      cDawn = pow(max(cDawn, vec3(0.0001)), vec3(0.96, 1.00, 1.04)) * vec3(1.06, 1.00, 0.93);
      vec3 col = mix(cMorn, cDawn, uDawnMix);

      // Tight low horizon haze (only y < 0.08, linear-calibrated so mid-sky clouds stay crystal clear!)
      float horBand = exp(-pow(vDir.y / 0.078, 2.0));
      vec3 horMist = mix(vec3(0.46, 0.58, 0.69), vec3(0.76, 0.56, 0.36), uDawnMix);
      col = mix(col, horMist, horBand * 0.26);

      // Subtle radiant golden dawn sun-bloom straight ahead behind the Golden Hall at 1612M
      float sunAhead = max(-vDir.z, 0.0);
      float dawnBloom = sunAhead * sunAhead * (1.0 - smoothstep(0.0, 0.45, h)) * uDawnMix;
      col += vec3(0.24, 0.14, 0.04) * dawnBloom;

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyDomeMat);
skyDome.position.set(0, 6, -45);
scene.add(skyDome);

// --- A. TERRACE 1: TAIZIPO NINE-BEND RED WALL (Right) & WET BLUESTONE WALKWAY (Left) ---
// Continuous miter-swept S-curving Nine-Bend Cinnabar Wall (#8C2D23) with authentic sloped curved Ming glazed roof!
// Eliminates 140 overlapping BoxGeometry draw calls & coplanar seam Z-fighting -> 4 seamless watertight meshes!
function buildSweptCurveGeometry(spinePts, profilePts, uvRunScale = 0.55) {
  const N = spinePts.length;
  const K = profilePts.length;
  // Compute smooth perpendicular normal (nx, nz) at each spine station
  const normals = [];
  const cumLen = [0];
  for (let i = 0; i < N; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(N - 1, i + 1);
    const tx = spinePts[i1][0] - spinePts[i0][0];
    const tz = spinePts[i1][1] - spinePts[i0][1];
    const tl = Math.hypot(tx, tz) || 1;
    // Spine runs +Z -> -Z (tz < 0), so local +right points +X (outer wall) and -right points -X (corridor face)
    const rx = -tz / tl;
    const rz = tx / tl;
    normals.push([rx, rz]);
    if (i > 0) {
      cumLen.push(cumLen[i - 1] + Math.hypot(spinePts[i][0] - spinePts[i - 1][0], spinePts[i][1] - spinePts[i - 1][1]));
    }
  }

  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  let vOff = 0;

  // Compute profile perimeter distance for clean V UVs
  const pDist = [0];
  for (let k = 0; k < K; k++) {
    const kn = (k + 1) % K;
    pDist.push(pDist[k] + Math.hypot(profilePts[kn][0] - profilePts[k][0], profilePts[kn][1] - profilePts[k][1]));
  }
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();

  // Separate sharp-shaded strips along each profile edge so roofs & walls keep crisp architectural bevel creases!
  for (let k = 0; k < K; k++) {
    const kn = (k + 1) % K;
    const [px0, py0] = profilePts[k];
    const [px1, py1] = profilePts[kn];
    const v0 = pDist[k] * uvRunScale;
    const v1 = pDist[k + 1] * uvRunScale;
    for (let i = 0; i < N - 1; i++) {
      const [sx0, sz0] = spinePts[i];
      const [sx1, sz1] = spinePts[i + 1];
      const [rx0, rz0] = normals[i];
      const [rx1, rz1] = normals[i + 1];

      const p00 = [sx0 + rx0 * px0, py0, sz0 + rz0 * px0];
      const p01 = [sx0 + rx0 * px1, py1, sz0 + rz0 * px1];
      const p11 = [sx1 + rx1 * px1, py1, sz1 + rz1 * px1];
      const p10 = [sx1 + rx1 * px0, py0, sz1 + rz1 * px0];

      vA.set(p00[0], p00[1], p00[2]);
      vB.set(p10[0], p10[1], p10[2]);
      vC.set(p11[0], p11[1], p11[2]);
      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      fn.crossVectors(e1, e2).normalize();

      const u0 = cumLen[i] * uvRunScale;
      const u1 = cumLen[i + 1] * uvRunScale;
      pos.push(...p00, ...p10, ...p11, ...p01);
      nor.push(fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }
  }

  // End caps at i=0 (+Z) and i=N-1 (-Z)
  for (const endIdx of [0, N - 1]) {
    const [sx, sz] = spinePts[endIdx];
    const [rx, rz] = normals[endIdx];
    const signZ = endIdx === 0 ? 1 : -1;
    let cx = 0, cy = 0;
    for (const [px, py] of profilePts) { cx += px; cy += py; }
    cx /= K; cy /= K;
    const cOff = vOff;
    pos.push(sx + rx * cx, cy, sz + rz * cx);
    nor.push(0, 0, signZ);
    uv.push(0.5, 0.5);
    vOff++;
    const ringOff = vOff;
    for (const [px, py] of profilePts) {
      pos.push(sx + rx * px, py, sz + rz * px);
      nor.push(0, 0, signZ);
      uv.push(px * uvRunScale + 0.5, py * uvRunScale);
      vOff++;
    }
    for (let k = 0; k < K; k++) {
      const kn = (k + 1) % K;
      if (signZ > 0) idx.push(cOff, ringOff + k, ringOff + kn);
      else idx.push(cOff, ringOff + kn, ringOff + k);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

const wallSegs = 40;
const rwPts = [];
for (let i = 0; i <= wallSegs; i++) {
  const t = i / wallSegs;
  const z = 4.0 - t * 55.0; // z = +4 .. -51
  const x = redWallCenterX(z);
  rwPts.push([x, z]);
}
const wallH = 4.65;

// 1. Continuous curved Nine-Bend Cinnabar Red Wall body (CCW in x-y so outward normals face corridor & sky!)
const redWallMesh = new THREE.Mesh(
  buildSweptCurveGeometry(rwPts, [
    [-0.31, -0.12],
    [ 0.31, -0.12],
    [ 0.31, wallH - 0.14],
    [-0.31, wallH - 0.14]
  ], 0.32),
  redWallMat
);
redWallMesh.castShadow = true;
scene.add(redWallMesh);

// 2. Continuous curved timber eave fascia beam (檐下枋木)
const redWallTimber = new THREE.Mesh(
  buildSweptCurveGeometry(rwPts, [
    [-0.44, wallH - 0.18],
    [ 0.38, wallH - 0.18],
    [ 0.38, wallH - 0.02],
    [-0.44, wallH - 0.02]
  ], 0.45),
  timberMat
);
redWallTimber.castShadow = true;
redWallTimber.receiveShadow = true;
scene.add(redWallTimber);

// 3. Sculpted concave-pitched Ming Peacock-Blue Glazed Tile Roof (真实反宇坡檐曲线 + 筒瓦凹凸法线!)
const redWallRoof = new THREE.Mesh(
  buildSweptCurveGeometry(rwPts, [
    [-0.72, wallH + 0.01], // upturned outer eave lip facing corridor
    [-0.68, wallH - 0.05], // eave drip soffit
    [ 0.62, wallH - 0.05], // back soffit
    [ 0.66, wallH + 0.01], // back upturned eave lip
    [ 0.34, wallH + 0.16], // gentle concave Ming roof slope (举折)
    [ 0.05, wallH + 0.42], // upper ridge shoulder
    [-0.05, wallH + 0.42], // upper ridge shoulder
    [-0.38, wallH + 0.16]  // gentle concave front roof slope (举折)
  ], 0.65),
  glazedTileMat
);
redWallRoof.castShadow = true;
redWallRoof.receiveShadow = true;
scene.add(redWallRoof);

// 4. Continuous Ming bronze roof ridge spine (鎏金脊线)
const redWallRidge = new THREE.Mesh(
  buildSweptCurveGeometry(rwPts, [
    [-0.08, wallH + 0.40],
    [ 0.08, wallH + 0.40],
    [ 0.06, wallH + 0.50],
    [-0.06, wallH + 0.50]
  ], 0.5),
  bronzeMat
);
scene.add(redWallRidge);

// Recessed Ming bronze-framed circular moon-lattice windows (红墙漏窗) with true view-parallax alcove depth!
const alcoveGlowMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uFogColor: { value: FOG_ACT1.clone() }, uFogDensity: { value: 0.0108 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vW; varying vec3 vN;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uFogColor; uniform float uFogDensity;
    varying vec2 vUv; varying vec3 vW; varying vec3 vN;
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      // View-ray parallax offset simulating real recessed garden depth behind the circular wall opening!
      vec2 par = vec2(V.z, -V.y) * 0.16;
      vec2 c = (vUv - 0.5) * 2.0;
      float r = length(c);
      vec2 cp = c + par;
      float sky = smoothstep(-0.75, 0.85, cp.y);
      // Distant soft Song mountain silhouette shifting gently with viewing parallax inside the moon window
      float mtnH = -0.18 + 0.16 * sin(cp.x * 2.8 + 0.6) + 0.08 * cos(cp.x * 5.2);
      float mtnMask = 1.0 - smoothstep(mtnH - 0.05, mtnH + 0.05, cp.y);
      vec3 skyCol = mix(vec3(0.66, 0.76, 0.83), vec3(0.95, 0.93, 0.88), sky * 0.88);
      vec3 peakCol = vec3(0.32, 0.45, 0.55);
      vec3 col = mix(skyCol, peakCol, mtnMask * 0.42);
      // Deep inner barrel vignette shadow around rim so aperture reads as genuinely carved into the wall!
      float rimAO = smoothstep(0.98, 0.62, r);
      col *= mix(0.36, 1.0, rimAO);
      float dist = length(cameraPosition - vW);
      float fd = uFogDensity * dist;
      col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.80));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const alcoveBarrelMat = new THREE.MeshStandardMaterial({ color: 0x3b1b15, roughness: 0.88, metalness: 0.04, side: THREE.BackSide });
for (const az of [-10.2, -23.5, -35.0]) {
  const alc = new THREE.Group();
  alc.position.set(redWallInnerX(az) - 0.02, 2.38, az);
  alc.rotation.y = redWallRotY(az);
  // Sculpted stone-and-bronze protruding surround collar + recessed inner shadow barrel
  const outerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.18, 28, 1, true), bronzeMat);
  outerCollar.rotation.x = Math.PI / 2;
  outerCollar.position.z = 0.06;
  const innerBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.22, 28, 1, true), alcoveBarrelMat);
  innerBarrel.rotation.x = Math.PI / 2;
  innerBarrel.position.z = 0.05;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.058, 10, 32), bronzeMat);
  ring.position.z = 0.14;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 8, 24), bronzeMat);
  innerRing.position.z = 0.125;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.68, 28), alcoveGlowMat);
  disc.position.z = 0.015;
  const barH = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.032, 0.038), bronzeMat);
  barH.position.z = 0.12;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.36, 0.038), bronzeMat);
  barV.position.z = 0.12;
  alc.add(outerCollar, innerBarrel, disc, ring, innerRing, barH, barV);
  scene.add(alc);
}

// Left wet granite walkway + OPEN-AIR MING IMPERIAL COLONNADE (明代通透朱红游廊 + 青瓦单坡廊檐 + 雕石望柱!)
// Pure sculptural Eastern architecture framing the Song-painting blue-green mountains — ZERO fake 3D sticker trees!
const walkL1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 57.0), stoneMat);
walkL1.position.set(-5.15, -0.02, -21.8);
scene.add(walkL1);
const curbL1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 57.0), stoneMat);
curbL1.position.set(-4.12, 0.09, -21.8);
scene.add(curbL1);
// Low carved pale-granite cliffside balustrade & railing (美人靠矮栏) overlooking the misty blue-green gorge!
const parapetL1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 55.0), stoneMat);
parapetL1.position.set(-6.05, 0.45, -21.8);
scene.add(parapetL1);
const railCapL1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 55.0), copingMat);
railCapL1.position.set(-6.05, 0.78, -21.8);
scene.add(railCapL1);

// Slender Ming Cinnabar Colonnade Columns spaced every 6.8m -> batched with InstancedMesh (40 draw calls -> 5!)
const colZList = [];
const midPostZList = [];
for (let z = 1.0; z >= -47.0; z -= 6.8) {
  colZList.push(z);
  if (z - 3.4 >= -48.0) midPostZList.push(z - 3.4);
}
const _instDummy = new THREE.Object3D();
const instPlinth = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.20, 0.24, 0.28, 12), stoneMat, colZList.length);
const instPillar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.125, 0.138, 3.35, 12), redPillarMat, colZList.length);
const instCollar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.155, 0.155, 0.09, 12), bronzeMat, colZList.length);
instPillar.castShadow = true;
instPillar.receiveShadow = true;
instPlinth.receiveShadow = true;
colZList.forEach((z, idx) => {
  _instDummy.scale.set(1, 1, 1);
  _instDummy.rotation.set(0, 0, 0);
  _instDummy.position.set(-6.02, 0.92, z); _instDummy.updateMatrix(); instPlinth.setMatrixAt(idx, _instDummy.matrix);
  _instDummy.position.set(-6.02, 2.72, z); _instDummy.updateMatrix(); instPillar.setMatrixAt(idx, _instDummy.matrix);
  _instDummy.position.set(-6.02, 4.22, z); _instDummy.updateMatrix(); instCollar.setMatrixAt(idx, _instDummy.matrix);
});
scene.add(instPlinth, instPillar, instCollar);

const instMidPost = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.94, 0.26), stoneMat, midPostZList.length);
const instLotusBud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), bronzeMat, midPostZList.length);
midPostZList.forEach((z, idx) => {
  _instDummy.rotation.set(0, 0, 0);
  _instDummy.scale.set(1, 1, 1);
  _instDummy.position.set(-6.05, 0.60, z); _instDummy.updateMatrix(); instMidPost.setMatrixAt(idx, _instDummy.matrix);
  _instDummy.scale.set(1, 1.35, 1);
  _instDummy.position.set(-6.05, 1.15, z); _instDummy.updateMatrix(); instLotusBud.setMatrixAt(idx, _instDummy.matrix);
});
scene.add(instMidPost, instLotusBud);
// Continuous Ming colonnade tie-beam (额枋), bronze frieze, & sculpted single-slope concave peacock-blue tile roof!
const colBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 51.0), timberMat);
colBeam.position.set(-6.02, 4.38, -23.0);
colBeam.castShadow = true;
scene.add(colBeam);
const colGoldRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 51.0), bronzeMat);
colGoldRail.position.set(-5.90, 4.02, -23.0);
scene.add(colGoldRail);
const colSpine = [[-6.02, 2.8], [-6.02, -48.8]];
const colRoofMesh = new THREE.Mesh(
  buildSweptCurveGeometry(colSpine, [
    [-0.78, 4.72], // outer valley crest
    [ 0.98, 4.26], // cantilevered inner corridor drip eave (seated flush on colBeam top y=4.49!)
    [ 1.02, 4.32], // upturned Ming eave lip facing water mirror
    [ 0.12, 4.50], // concave single-slope Ming roof curve (举折)
    [-0.74, 4.82]  // upper ridge shoulder
  ], 0.58),
  glazedTileMat
);
colRoofMesh.castShadow = true;
colRoofMesh.receiveShadow = true;
scene.add(colRoofMesh);
const colRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 51.6), bronzeMat);
colRidgeGold.position.set(-6.74, 4.84, -23.0);
scene.add(colRidgeGold);

// --- B. ETHEREAL WUDANG ASCENSION: 「太极浮石云桥 · 凌波登仙桥」 (z = -50.2 -> -66.2, y = 0 -> +3.6m!) ---
// Replaces blocky gray stairs & concrete weir boxes with levitating carved bluestone-and-gold cloud stepping slabs,
// a rotating ethereal golden Taiji-Bagua cloud array suspended in the mist gorge, & a filigree golden archway halo!
const CLOUD_STEP_COUNT = 14;
const stepRun = (STAIR_Z0 - STAIR_Z1) / CLOUD_STEP_COUNT;
const stepRise = (TERRACE2_Y - TERRACE1_Y) / CLOUD_STEP_COUNT;
const floatingSteps = [];

for (let i = 0; i < CLOUD_STEP_COUNT; i++) {
  const u = (i + 0.5) / CLOUD_STEP_COUNT;
  const yBase = TERRACE1_Y + (i + 1) * stepRise;
  const zMid = STAIR_Z0 - (i + 0.5) * stepRun;
  // Subtle graceful Taiji S-curve alignment & rhythmic organic width tapering (feels ethereal, NOT a rigid box staircase!)
  const sWaveX = Math.sin(u * Math.PI * 2.0) * 0.42;
  const slabW = 4.35 - Math.sin(u * Math.PI) * 0.85;
  const slabD = stepRun * 0.72;

  const stepGrp = new THREE.Group();
  stepGrp.position.set(sWaveX, yBase, zMid);

  // Slender cantilevered dark-weathered Wudang granite slab (ONLY 0.13m thin -> truly levitating!)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.13, slabD), stoneMat);
  slab.position.y = -0.065;
  stepGrp.add(slab);

  // Subtle tapered dark underside bevel plinth for museum-sculpture floating lightness
  const under = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.82, 0.06, slabD * 0.72), copingMat);
  under.position.y = -0.155;
  stepGrp.add(under);

  // Delicate antique-gold bronze leading edge & side inlay line
  const frontGold = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.04, 0.026, 0.036), bronzeMat);
  frontGold.position.set(0, -0.01, slabD * 0.5 + 0.01);
  stepGrp.add(frontGold);

  // Ethereal soft cloud-aura mist shadow suspended right below each levitating stone!
  scene.add(stepGrp);
  floatingSteps.push({ grp: stepGrp, baseY: yBase, phase: i * 0.45 });
}

// Sculptural Ming Ceremonial Bridge Pillars rising straight out of the mirror water (zero awkward floating column stubs!)
for (const sd of [-1, 1]) {
  for (let p = 0; p < 3; p++) {
    const frac = p / 2;
    const pz = STAIR_Z0 - 1.5 - frac * 13.0;
    const pyTop = TERRACE1_Y + frac * TERRACE2_Y + 3.45 - frac * 0.15;
    const colH = pyTop - 0.12;
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 12), stoneMat);
    colBase.position.set(sd * 3.85, 0.12, pz);
    scene.add(colBase);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.148, colH, 12), redPillarMat);
    colShaft.position.set(sd * 3.85, 0.22 + colH * 0.5, pz);
    scene.add(colShaft);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), bronzeMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.set(sd * 3.85, pyTop + 0.10, pz);
    scene.add(capRing);
    const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bronzeMat);
    lotus.scale.set(1, 1.4, 1);
    lotus.position.set(sd * 3.85, pyTop + 0.28, pz);
    scene.add(lotus);
  }
  // Slender inclined antique-gold ceremonial cloud-rail soaring gracefully alongside the floating steps!
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sd * 3.85, 1.45, STAIR_Z0 - 1.2),
    new THREE.Vector3(sd * 3.85, 1.45 + TERRACE2_Y * 0.5, (STAIR_Z0 + STAIR_Z1) * 0.5),
    new THREE.Vector3(sd * 3.85, 1.45 + TERRACE2_Y, STAIR_Z1 + 1.2)
  ]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 18, 0.032, 6, false), bronzeMat));
}

// Soft sculpted cloud-bank apron veiling the underside of the elevated Zixiao sanctuary (so it floats on clouds!)
const underCloudMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main() {
      vec2 p = vUv * vec2(4.2, 2.0) + vec2(uTime * 0.06, 0.0);
      float f = n(p) * 0.62 + n(p * 2.2 + 3.0) * 0.38;
      vec2 c = (vUv - 0.5) * 2.0;
      float mask = (1.0 - smoothstep(0.15, 0.98, dot(c, c))) * smoothstep(0.24, 0.78, f);
      gl_FragColor = vec4(vec3(0.87, 0.91, 0.94), mask * 0.86);
    }
  `
});
const underClouds = [
  [0, TERRACE2_Y - 0.45, STAIR_Z1 + 0.8, 17.5, 4.2],
  [-4.6, TERRACE2_Y - 0.6, STAIR_Z1 - 1.2, 11.5, 3.8],
  [4.6,  TERRACE2_Y - 0.6, STAIR_Z1 - 1.2, 11.5, 3.8]
];
for (const [ux, uy, uz, uw, uh] of underClouds) {
  const um = new THREE.Mesh(new THREE.PlaneGeometry(uw, uh), underCloudMat);
  um.position.set(ux, uy, uz);
  scene.add(um);
}

// Rotating Ethereal Song-Gold Taiji-Bagua Cloud Array (凌空鎏金太极八卦云阵) floating inside the cloud gorge!
function makeTaijiArrayTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);

  // Delicate double concentric celestial rings
  ctx.strokeStyle = 'rgba(198, 158, 88, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 232, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(198, 158, 88, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 178, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();

  // 8 Authentic Trigram bars around the compass ring
  const trigrams = [
    [1,1,1], [1,1,0], [0,1,0], [1,0,0],
    [0,0,0], [0,0,1], [1,0,1], [0,1,1]
  ];
  ctx.strokeStyle = 'rgba(165, 118, 52, 0.85)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5.5;
  trigrams.forEach((bars, idx) => {
    ctx.save();
    ctx.rotate((idx * Math.PI) / 4);
    bars.forEach((solid, row) => {
      const y = -194 - row * 12;
      if (solid) {
        ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(22, y); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(-4, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(22, y); ctx.stroke();
      }
    });
    ctx.restore();
  });

  // Minimalist fine-line center Taiji Yin-Yang S-curve (airy filigree, NOT a heavy black/white decal!)
  ctx.strokeStyle = 'rgba(198, 158, 88, 0.88)';
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -43, 43, -Math.PI / 2, Math.PI / 2);
  ctx.arc(0, 43, 43, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();
  ctx.fillStyle = 'rgba(198, 158, 88, 0.75)';
  ctx.beginPath(); ctx.arc(0, -43, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 43, 9, 0, Math.PI * 2); ctx.fill();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const taijiArrayTex = makeTaijiArrayTexture();
const taijiArrayMat = new THREE.MeshBasicMaterial({
  map: taijiArrayTex,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
  side: THREE.DoubleSide
});
// Ground cloud-gorge Taiji array floating gracefully beneath the levitating stepping stones!
const taijiBridgeArray = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), taijiArrayMat);
taijiBridgeArray.rotation.x = -Math.PI / 2 + 0.14;
taijiBridgeArray.position.set(0, 1.35, (STAIR_Z0 + STAIR_Z1) * 0.5);
scene.add(taijiBridgeArray);

// Ethereal Floating Gold Filigree Archway Halo framing the Zixiao Archway opening!
const archHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), taijiArrayMat.clone());
archHaloMesh.material.opacity = 0.34;
archHaloMesh.position.set(0, TERRACE2_Y + 3.1, STAIR_Z1 + 0.25);
scene.add(archHaloMesh);

/* ============================================================================
   5B. RESTRAINED ZEN WATER-CLICK CEREMONY (清逸点水 · 宋画微澜 + 晨露轻珠!)
   Subtle Song-painting understatement: delicate ink-ivory concentric ripples,
   fleeting Taiji watermark whisper, tiny spring-mist crown & 14 morning dewdrops!
   ============================================================================ */
const WATER_RING_POOL = 6;
const WATER_RING_DUR = 2.15;
const waterRingGeo = new THREE.PlaneGeometry(4.6, 4.6);
const waterSpireGeo = new THREE.PlaneGeometry(1.15, 0.72);

const waterClickRings = Array.from({ length: WATER_RING_POOL }, () => {
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTaiji: { value: taijiArrayTex },
      uAge: { value: 9.0 },
      uTime: { value: 0.0 },
      // Strict pool interior mask (minX, maxX, minZ, maxZ) + plinth exclusion -> ZERO curb/wall/plinth clipping!
      uPoolBounds: { value: new THREE.Vector4(-3.9, 5.2, -49.5, 5.0) },
      uExclCircle: { value: new THREE.Vector3(-2.35, -43.2, 0.92) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTaiji;
      uniform float uAge;
      uniform float uTime;
      uniform vec4 uPoolBounds;
      uniform vec3 uExclCircle;
      varying vec2 vUv;
      varying vec3 vW;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        if (uAge >= 1.0 || uAge < 0.0) discard;
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        // Softly clip ripples before touching walkways, red wall, or stone plinths!
        float bx = smoothstep(uPoolBounds.x, uPoolBounds.x + 0.35, vW.x)
                 * (1.0 - smoothstep(uPoolBounds.y - 0.35, uPoolBounds.y, vW.x));
        float bz = smoothstep(uPoolBounds.z, uPoolBounds.z + 0.35, vW.z)
                 * (1.0 - smoothstep(uPoolBounds.w - 0.35, uPoolBounds.w, vW.z));
        float plinthClear = uExclCircle.z > 0.01
          ? smoothstep(uExclCircle.z, uExclCircle.z + 0.28, length(vW.xz - uExclCircle.xy))
          : 1.0;
        float poolMask = bx * bz * plinthClear;
        if (poolMask < 0.01) discard;
        float ang = atan(c.y, c.x);

        float ease = 1.0 - pow(1.0 - uAge, 2.35);
        float lifeFade = (1.0 - smoothstep(0.45, 1.0, uAge)) * smoothstep(0.0, 0.03, uAge);
        float nBreak = 0.74 + 0.26 * vnoise(vec2(ang * 4.0 + uTime * 0.4, r * 10.0));

        // 1. Fleeting whisper-light Taiji-Bagua watermark (brief poetic glimpse, never loud!)
        float sealScale = mix(0.24, 0.52, ease);
        float rot = uAge * 1.1;
        mat2 R = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec2 suv = (R * c) / max(sealScale, 0.001) + 0.5;
        float sealIn = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
        float sealA = texture2D(uTaiji, clamp(suv, 0.0, 1.0)).a * sealIn * (1.0 - smoothstep(0.10, 0.48, uAge)) * smoothstep(0.0, 0.03, uAge);

        // 2. Three ultra-refined Song-ivory & pine-ink hairline ripple rings
        float r1 = 0.06 + ease * 0.88;
        float r2 = 0.02 + max(0.0, ease - 0.11) * 0.78;
        float r3 = 0.00 + max(0.0, ease - 0.22) * 0.68;

        float ring1Hi  = exp(-pow((r - r1) / 0.017, 2.0)) * 0.78;
        float ring1Ink = exp(-pow((r - (r1 - 0.025)) / 0.020, 2.0)) * 0.52;
        float ring2Hi  = exp(-pow((r - r2) / 0.015, 2.0)) * 0.56 * step(0.09, ease);
        float ring2Ink = exp(-pow((r - (r2 - 0.022)) / 0.018, 2.0)) * 0.36 * step(0.09, ease);
        float ring3Hi  = exp(-pow((r - r3) / 0.013, 2.0)) * 0.34 * step(0.20, ease);

        float coreDrop = exp(-r * r * 52.0) * (1.0 - smoothstep(0.0, 0.24, uAge)) * 0.55;

        float hiAmt  = (ring1Hi + ring2Hi + ring3Hi) * nBreak * lifeFade + sealA * 0.42 + coreDrop;
        float inkAmt = (ring1Ink + ring2Ink) * nBreak * lifeFade + sealA * 0.26;
        float edgeGuard = 1.0 - smoothstep(0.84, 1.0, r);
        float totalA = clamp((hiAmt + inkAmt) * edgeGuard * poolMask * 0.64, 0.0, 0.48);
        if (totalA < 0.004) discard;

        // Restrained Song-painting palette: pale champagne-ivory water glint + muted celadon-ink trough
        vec3 hiCol  = vec3(0.92, 0.87, 0.74);
        vec3 inkCol = vec3(0.06, 0.14, 0.21);
        vec3 col = mix(inkCol, hiCol, clamp(hiAmt / max(hiAmt + inkAmt, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(col, totalA);
      }
    `
  });
  const mesh = new THREE.Mesh(waterRingGeo, ringMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 5;
  mesh.visible = false;
  scene.add(mesh);

  // Delicate low spring-water mist splash crown (tiny 0.45m celadon-ivory splash, fades within 0.6s!)
  const spireMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uAge: { value: 9.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAge;
      uniform float uTime;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        if (uAge >= 0.45 || uAge < 0.0) discard;
        float u = uAge / 0.45;
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float ease = 1.0 - pow(1.0 - u, 2.0);
        float life = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.32, 1.0, u));

        // Tiny sculpted water-drop crown & delicate mist puff right at waterline
        float arch = exp(-pow((abs(x) - (0.12 + ease * 0.36)) / 0.12, 2.0))
                   * exp(-pow((y - (0.28 + ease * 0.22)) / 0.28, 2.0));
        float stem = exp(-x * x * 48.0) * (1.0 - smoothstep(0.10, 0.72 * ease + 0.15, y));
        float n = 0.65 + 0.35 * vnoise(vec2(x * 7.0, y * 6.0 - u * 5.0));

        float a = (arch * 0.55 + stem * 0.62) * n * life * smoothstep(0.0, 0.08, y);
        if (a < 0.006) discard;
        vec3 col = mix(vec3(0.80, 0.89, 0.94), vec3(0.96, 0.93, 0.84), clamp(stem, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(a * 0.38, 0.0, 0.38));
      }
    `
  });
  const spire = new THREE.Mesh(waterSpireGeo, spireMat);
  spire.renderOrder = 6;
  spire.visible = false;
  scene.add(spire);

  return { mesh, mat: ringMat, spire, spireMat, startTime: -99 };
});
let waterRingCursor = 0;

// GPU Restrained Morning Dewdrop Pearls (6 bursts x 14 fine water dewdrops — crisp, subtle & Zen!)
const SPLASH_BURSTS = 6;
const SPLASH_PER_BURST = 14;
const SPLASH_TOTAL = SPLASH_BURSTS * SPLASH_PER_BURST;
const splashGeo = new THREE.BufferGeometry();
const spPos = new Float32Array(SPLASH_TOTAL * 3);
const spVel = new Float32Array(SPLASH_TOTAL * 3);
const spStart = new Float32Array(SPLASH_TOTAL);
const spSeed = new Float32Array(SPLASH_TOTAL);
spStart.fill(-99);
for (let i = 0; i < SPLASH_TOTAL; i++) {
  spSeed[i] = Math.random();
}
splashGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
splashGeo.setAttribute('aVel', new THREE.BufferAttribute(spVel, 3));
splashGeo.setAttribute('aStart', new THREE.BufferAttribute(spStart, 1));
splashGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));

const waterSplashMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: curDpr }
  },
  vertexShader: /* glsl */ `
    attribute vec3 aVel;
    attribute float aStart;
    attribute float aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vLife;
    varying float vSeed;
    void main() {
      float age = uTime - aStart;
      float dur = 0.95 + aSeed * 0.45;
      if (age <= 0.0 || age >= dur) {
        vLife = 0.0;
        gl_PointSize = 0.0;
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
      float u = age / dur;
      vLife = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.40, 1.0, u));
      vSeed = aSeed;
      float grav = mix(2.8, 0.9, step(0.76, aSeed));
      vec3 p = position + aVel * age + vec3(0.0, -0.5 * grav * age * age, 0.0);
      p.y = max(position.y, p.y);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float sz = (36.0 + aSeed * 42.0) * uPixelRatio * (1.0 - u * 0.45) / max(-mv.z, 1.2);
      gl_PointSize = clamp(sz, 2.4, 10.5);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vLife;
    varying float vSeed;
    void main() {
      if (vLife <= 0.004) discard;
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d) * 2.0;
      if (r > 1.0) discard;
      float core = smoothstep(0.65, 0.08, r);
      // Translucent spring-water dewdrop with subtle champagne-gold glint on the lightest sparks
      vec3 col = mix(vec3(0.86, 0.93, 0.97), vec3(1.05, 0.90, 0.56), smoothstep(0.65, 0.92, vSeed));
      gl_FragColor = vec4(col, core * vLife * 0.72);
    }
  `
});
const waterSplashPoints = new THREE.Points(splashGeo, waterSplashMat);
waterSplashPoints.frustumCulled = false;
waterSplashPoints.renderOrder = 7;
scene.add(waterSplashPoints);
let splashBurstCursor = 0;

function spawnWaterClickFX(wx, wy, wz, targetMirror, nowSec, tIdx = 1) {
  // 1. Clean natural mirror-water refraction ripple + subtle delayed harmonic
  triggerRipple(targetMirror, wx, wz, 1.35, nowSec);
  setTimeout(() => {
    if (!glPaused) triggerRipple(targetMirror, wx, wz, 0.75, simTime);
  }, 210);

  // 2. Restrained 4.6m Ink-Ivory Concentric Ripple & Tiny Spring-Mist Crown (clipped cleanly to pool bounds!)
  const ring = waterClickRings[waterRingCursor];
  waterRingCursor = (waterRingCursor + 1) % WATER_RING_POOL;
  ring.mesh.position.set(wx, wy + 0.024, wz);
  ring.spire.position.set(wx, wy + 0.36, wz);
  if (tIdx === 1) {
    ring.mat.uniforms.uPoolBounds.value.set(-3.95, redWallInnerX(wz) - 0.12, -49.8, 5.2);
    ring.mat.uniforms.uExclCircle.value.set(-2.35, -43.2, 0.88);
  } else if (tIdx === 2) {
    ring.mat.uniforms.uPoolBounds.value.set(-4.15, 4.15, -100.8, -66.6);
    ring.mat.uniforms.uExclCircle.value.set(0, 0, 0);
  } else if (tIdx === 3) {
    ring.mat.uniforms.uPoolBounds.value.set(-4.45, 4.55, -161.6, -121.6);
    ring.mat.uniforms.uExclCircle.value.set(-3.35, -144.5, 1.15);
  } else {
    ring.mat.uniforms.uPoolBounds.value.set(-22.5, 22.5, -228.5, -184.6);
    ring.mat.uniforms.uExclCircle.value.set(0, 0, 0);
  }
  ring.startTime = nowSec;
  ring.mat.uniforms.uAge.value = 0.01;
  ring.spireMat.uniforms.uAge.value = 0.01;
  ring.mesh.visible = true;
  ring.spire.visible = true;

  // 3. 14 Fine Morning Dewdrop Pearls arcing gently ~0.5m above the water
  const baseIdx = splashBurstCursor * SPLASH_PER_BURST;
  splashBurstCursor = (splashBurstCursor + 1) % SPLASH_BURSTS;
  for (let i = 0; i < SPLASH_PER_BURST; i++) {
    const idx = baseIdx + i;
    const ang = (i / SPLASH_PER_BURST) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const spd = 0.18 + Math.random() * 0.68;
    const isMist = spSeed[idx] >= 0.76;
    spPos[idx * 3 + 0] = wx + Math.cos(ang) * 0.07;
    spPos[idx * 3 + 1] = wy + 0.03;
    spPos[idx * 3 + 2] = wz + Math.sin(ang) * 0.07;
    spVel[idx * 3 + 0] = Math.cos(ang) * spd;
    spVel[idx * 3 + 1] = isMist ? (0.36 + Math.random() * 0.36) : (0.68 + Math.random() * 0.68);
    spVel[idx * 3 + 2] = Math.sin(ang) * spd;
    spStart[idx] = nowSec + Math.random() * 0.03;
  }
  splashGeo.attributes.position.needsUpdate = true;
  splashGeo.attributes.aVel.needsUpdate = true;
  splashGeo.attributes.aStart.needsUpdate = true;

  // 4. Gentle radial ripple push on nearby floating golden ginkgo leaves
  const isUpperClick = wy > 1.5;
  for (const lf of floatingLeaves) {
    if (lf.isUpper !== isUpperClick) continue;
    const dx = lf.mesh.position.x - wx;
    const dz = lf.mesh.position.z - wz;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05 && dist < 3.8) {
      const imp = (1.0 - dist / 3.8) * 1.85;
      lf.vx += (dx / dist) * imp;
      lf.vz += (dz / dist) * imp;
      lf.angV += (Math.random() - 0.5) * imp * 1.1;
    }
  }

  // 5. Crisp Pentatonic Daoist Water-Drop Harmonic Chime (水镜抚琴)
  playWaterDropChime(wx, wz);
}

// Whisper-delicate Zen Water-Mist Curtain (薄雾水帘) veiling the elevation jump!
const cascadeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uFogColor: { value: FOG_ACT1.clone() }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      float f1 = vnoise(vec2(vUv.x * 32.0, vUv.y * 4.0 + uTime * 1.4));
      float f2 = vnoise(vec2(vUv.x * 64.0 + 7.0, vUv.y * 7.0 + uTime * 2.2));
      float threads = smoothstep(0.52, 0.90, f1 * 0.55 + f2 * 0.45);
      float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
      float vertFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
      vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.98, 0.97, 0.94), threads * 0.7);
      float alpha = (0.06 + threads * 0.16) * edgeFade * vertFade;
      gl_FragColor = vec4(col, alpha);
    }
  `
});
// Soft thin floating cloud-veil curtains flanking the levitating cloud steps (zero solid weir cubes!)
for (const sd of [-1, 1]) {
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4.6, TERRACE2_Y + 0.6), cascadeMat);
  spill.position.set(sd * 5.2, TERRACE2_Y * 0.5, STAIR_Z1 + 1.8);
  scene.add(spill);
}

// --- C. TERRACE 2: ZIXIAO ELEVATED IMPERIAL TERRACE (y = +3.6m, z = -66.2 .. -108) ---
// Monumental sculpted Cinnabar & Slate Archway crowning the top of the 16 bluestone steps!
const archShape = new THREE.Shape();
archShape.moveTo(-6.6, 0);
archShape.lineTo(6.6, 0);
archShape.lineTo(6.6, 6.2);
archShape.lineTo(-6.6, 6.2);
archShape.closePath();
const archHole = new THREE.Path();
archHole.moveTo(-2.85, 0);
archHole.lineTo(-2.85, 3.1);
archHole.absarc(0, 3.1, 2.85, Math.PI, 0, true);
archHole.lineTo(2.85, 0);
archHole.closePath();
archShape.holes.push(archHole);
const zixiaoArch = new THREE.Mesh(
  new THREE.ExtrudeGeometry(archShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 }),
  redWallMat
);
zixiaoArch.position.set(0, TERRACE2_Y, STAIR_Z1 - 0.72);
scene.add(zixiaoArch);

// Arched Cloud-Light Portal Curtain (紫霄拱门光幕: radial mist parting with sunlit gold ring on ascent!)
const archPortalMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uOpen: { value: 0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uOpen;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(1.7, 3.1); a *= 0.5; }
      return v;
    }
    void main() {
      // Exact local arch coordinates matching archHole (width 5.7m, height 5.95m, arc center y=3.1, r=2.85)
      float lx = (vUv.x - 0.5) * 6.0;
      float ly = vUv.y * 6.1;
      float ad = ly < 3.1 ? abs(lx) - 2.86 : length(vec2(lx, ly - 3.1)) - 2.86;
      if (ad > 0.0) discard;

      vec2 cc = vec2(lx, ly - 2.75);
      float r = length(cc / vec2(2.7, 3.0));
      float f = fbm(vec2(lx, ly) * 0.52 + vec2(uTime * 0.07, -uTime * 0.05));
      float ang = r * 2.1 - uTime * 0.16;
      vec2 rc = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * cc;
      float sw = fbm(rc * 0.48 + f * 1.3 + vec2(0.0, -uTime * 0.06));

      // Luminous Song-celadon mist silk + soft warm gold arch-rim aura (linear space!)
      vec3 mistCol = mix(vec3(0.58, 0.69, 0.78), vec3(0.86, 0.89, 0.90), smoothstep(0.25, 0.82, sw));
      mistCol += vec3(0.95, 0.82, 0.54) * exp(-r * r * 5.0) * (0.10 + 0.12 * f);
      mistCol += vec3(0.96, 0.86, 0.62) * exp(ad * 5.0) * 0.18;

      // Radial parting opening as viewer climbs the Taiji Cloud Bridge into Zixiao Terrace 2
      float openRad = uOpen * 1.65;
      float rr = r + (f - 0.5) * 0.34;
      float baseAlpha = smoothstep(openRad - 0.07, openRad + 0.04, rr) * (0.46 + 0.24 * sw);
      if (uOpen < 0.001) baseAlpha = 0.46 + 0.24 * sw;
      float ring = exp(-abs(rr - openRad) * 18.0) * step(0.002, uOpen) * (1.0 - uOpen);
      mistCol += vec3(1.25, 0.92, 0.36) * ring * 1.1;
      float alpha = max(baseAlpha, ring * 0.85) * smoothstep(0.0, 0.12, -ad);
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(mistCol, alpha);
    }
  `
});
const archPortalMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.1), archPortalMat);
archPortalMesh.position.set(0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36);
archPortalMesh.renderOrder = 4;
scene.add(archPortalMesh);

/* ============================================================================
   8B. 3D WORLD-SPACE CALLIGRAPHIC LIGHT-CURTAINS (Monet-100-Grade Spatial Shader!)
   Real 3D ShaderMaterial planes suspended right above the mirror water so the
   Reflector automatically mirrors every letter, gold dissolve & cursor lens!
   ============================================================================ */
function drawTrackedText(ctx, text, cx, y, trackPx) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackPx * Math.max(0, chars.length - 1);
  let x = cx - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x + widths[i] * 0.5, y);
    x += widths[i] + trackPx;
  }
}

function makeLightCurtainTexture(line1, line2, sub) {
  const W = 2048, H = 768;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  const paint = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Pure white alpha mask (shader colors the strokes directly -> ZERO dark bilinear edge halo!)
    const mainSize = Math.max(line1.length, line2.length) > 6 ? 116 : 128;
    ctx.font = `500 ${mainSize}px "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif`;
    drawTrackedText(ctx, line1, W * 0.5, 256, 26);
    drawTrackedText(ctx, line2, W * 0.5, 426, 26);

    // Fine ceremonial cloud hairline + diamond ornament separating verse & altitude note
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(W * 0.5 - 165, 496, 146, 2.2);
    ctx.fillRect(W * 0.5 + 19, 496, 146, 2.2);
    ctx.save();
    ctx.translate(W * 0.5, 497.1);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();

    // Crisp tracked subtitle below the hairline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '500 40px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    drawTrackedText(ctx, sub, W * 0.5, 588, 9);
  };

  paint();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      paint();
      tex.needsUpdate = true;
    }).catch(() => {});
  }
  return tex;
}

function makeLightCurtainMaterial(tex, aspect) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uDissolve: { value: 0 },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector3(-9, -9, 0) },
      uAspect: { value: aspect }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uReveal;
      uniform float uDissolve;
      uniform float uTime;
      uniform vec3 uLight;
      uniform float uAspect;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.02 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        // Subtle weightless air-silk micro-drift
        uv.x += sin(uv.y * 26.0 + uTime * 1.15) * 0.0014;
        uv.y += cos(uv.x * 18.0 + uTime * 0.92) * 0.0016;

        // Interactive Bagua cursor liquid lens refraction across the floating strokes!
        vec2 dl = (uv - uLight.xy) * vec2(uAspect, 1.0);
        float rCur = length(dl);
        float lens = exp(-rCur * rCur * 8.5) * uLight.z;
        uv -= (dl / vec2(uAspect, 1.0)) * lens * 0.062;
        uv.y += sin(uv.x * uAspect * 8.5 - uTime * 2.8) * 0.0042 * lens;

        // Pure crisp Song-serif glyph alpha (ZERO harsh sticker outline -> Monet-100 ethereal purity!)
        float aGlyph = texture2D(uMap, uv).a;

        // 1. Organic FBM + radial condensation on approach (uReveal: 0 -> 1) with warm gold forming rim
        float rv = fbm(vUv * vec2(uAspect * 1.25, 2.0) * 1.35 + vec2(2.8, 1.4)) * 0.56
                 + (1.0 - length((vUv - vec2(0.5, 0.54)) * vec2(0.95, 1.45))) * 0.44;
        float thR = 1.0 - uReveal * 1.14;
        float keepR = smoothstep(thR, thR + 0.055, rv);
        float rimR = smoothstep(thR + 0.10, thR + 0.006, rv) * keepR * step(uReveal, 0.992);

        // 2. Fine isotropic Xuan-paper & incense-ash grain erosion as viewer glides through (uDissolve: 0 -> 1)
        float grain = vnoise(vUv * vec2(92.0, 34.0)) * 0.62 + vnoise(vUv * vec2(230.0, 86.0)) * 0.38;
        float edgeD = uDissolve * 1.24 - 0.12;
        float keepD = smoothstep(edgeD, edgeD + 0.032, grain);
        float burn = step(0.001, uDissolve);
        float dz = grain - edgeD;

        // 3. Deep Song Pine-Soot Ink (main verse) & Wudang Cinnabar (ornament + subtitle) in linear RGB!
        float isSub = 1.0 - smoothstep(0.32, 0.38, vUv.y);
        vec3 inkCol = mix(vec3(0.015, 0.028, 0.046), vec3(0.36, 0.042, 0.022), isSub);

        // Sunlit gold-leaf sheen following the Bagua cursor across the calligraphy strokes!
        float spot = exp(-dot(dl, dl) * 6.5) * uLight.z;
        float band = exp(-pow((vUv.x - uLight.x) * uAspect * 1.5 + (vUv.y - uLight.y) * 0.9, 2.0) * 3.0) * uLight.z;
        vec3 goldSheen = vec3(1.16, 0.80, 0.24);
        inkCol = mix(inkCol, goldSheen, clamp(spot * 0.75 + band * 0.34, 0.0, 0.88));

        // Reveal warm gold shimmer along condensing mist frontier
        inkCol = mix(inkCol, vec3(1.22, 0.90, 0.38), clamp(rimR * 1.25, 0.0, 1.0));

        // Dissolve gilded incense-ember edge (Song ink -> antique bronze -> fine sunlit gold sparks -> mist!)
        float scorch = burn * max(1.0 - smoothstep(0.06, 0.42, dz), smoothstep(0.0, 0.18, uDissolve));
        inkCol = mix(inkCol, vec3(0.54, 0.30, 0.08), scorch * 0.82);
        float ember = burn * (1.0 - smoothstep(0.0, 0.036, dz));
        inkCol += vec3(1.48, 0.96, 0.28) * ember * 1.42;

        // Ultra-delicate wide radial Xuan-morning atmospheric light-veil behind the inscription (zero stroke edge!)
        vec2 vc = (vUv - vec2(0.5, 0.52)) * vec2(2.2, 2.4);
        float mistVeil = exp(-dot(vc, vc) * 1.65) * 0.14 * (1.0 - uDissolve) * uReveal;
        vec3 auraCol = vec3(0.90, 0.93, 0.95);

        float strokeA = aGlyph * keepR * keepD;
        float totalA = clamp((strokeA + mistVeil) * uOpacity, 0.0, 1.0);
        if (totalA < 0.004) discard;

        vec3 finalCol = mix(auraCol, inkCol, clamp(strokeA / max(strokeA + mistVeil, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(finalCol, totalA);
      }
    `
  });
}

const CURTAIN_SPECS = [
  {
    x: 0.0, yBase: 0.36, z: -22.5,
    inFar: 16.5, inNear: 9.2, outFar: 7.0, outNear: 3.1,
    line1: '一轴青云道', line2: '步步见武当',
    sub: '第一境 · 太子坡九曲红墙 · ALT 720M'
  },
  {
    x: 0.0, yBase: 0.52, z: -47.0,
    inFar: 15.0, inNear: 8.8, outFar: 6.8, outNear: 3.1,
    line1: '一柱凌空十二梁', line2: '六百年无钉自成',
    sub: '五云楼明代穿斗榫卯 · 720M → 800M'
  },
  {
    x: 0.0, yBase: 2.75, z: -62.5,
    inFar: 14.5, inNear: 8.4, outFar: 6.8, outNear: 3.1,
    line1: '太极和合越清岚', line2: '一步抬升一重天',
    sub: '太极云桥 · 踏云登高 · 720M → 800M'
  },
  {
    x: 0.0, yBase: TERRACE2_Y + 0.44, z: -84.6,
    inFar: 17.5, inNear: 10.0, outFar: 7.2, outNear: 3.1,
    line1: '紫霄崇台映晴空', line2: '古琴清磬出云间',
    sub: '第二境 · 紫霄福地 · ALT 800M'
  },
  {
    x: 0.0, yBase: TERRACE3_Y + 0.52, z: -134.0,
    inFar: 18.0, inNear: 10.2, outFar: 7.4, outNear: 3.1,
    line1: '绝壁生观', line2: '云崖问道',
    sub: '第三境 · 南岩绝壁 · ALT 1050M'
  },
  {
    x: 0.0, yBase: TERRACE4_Y + 3.05, z: -202.0,
    inFar: 20.0, inNear: 11.2, outFar: 7.8, outNear: 3.2,
    line1: '祈福胜地', line2: '太极武当',
    sub: '第四境 · 世界文化遗产天柱金顶 · ALT 1612M'
  }
];

const CURTAIN_W = 6.6;
const CURTAIN_H = CURTAIN_W * (768 / 2048);
const curtainEntries = CURTAIN_SPECS.map((spec, idx) => {
  const tex = makeLightCurtainTexture(spec.line1, spec.line2, spec.sub);
  const mat = makeLightCurtainMaterial(tex, 2048 / 768);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CURTAIN_W, CURTAIN_H), mat);
  const baseY = spec.yBase + CURTAIN_H * 0.5;
  mesh.position.set(spec.x, baseY, spec.z);
  mesh.renderOrder = 6;
  mesh.visible = false;
  scene.add(mesh);
  return {
    ...spec,
    idx,
    mesh,
    mat,
    baseY,
    ov: 0,
    tx: 0,
    ty: 0
  };
});
let curtainWordGate = 1.0;

// Clean carved stone & bronze imperial cornice finials aligned strictly with bay pilasters (ZERO painting overlap!)
for (const sd of [-1, 1]) {
  for (const lz of [-71.2, -88.8]) {
    // Elegant Ming bronze & Xuan-paper daylight decorative wall bracket on Zixiao cinnabar pilasters
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), bronzeMat);
    bracket.position.set(sd * 5.62, TERRACE2_Y + 3.08, lz);
    scene.add(bracket);
    const frameBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), lampGlowMat);
    frameBody.position.set(sd * 5.46, TERRACE2_Y + 2.90, lz);
    scene.add(frameBody);
    const capRoof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 4), glazedTileMat);
    capRoof.rotation.y = Math.PI / 4;
    capRoof.position.set(sd * 5.46, TERRACE2_Y + 3.09, lz);
    scene.add(capRoof);
  }
}

// Glazed Peacock-Blue Tile Crown on top of Zixiao Archway
const archCap = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.28, 1.32), glazedTileMat);
archCap.position.set(0, TERRACE2_Y + 6.28, STAIR_Z1 - 0.36);
scene.add(archCap);
const archCapTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.24, 0.88), glazedTileMat);
archCapTop.position.set(0, TERRACE2_Y + 6.54, STAIR_Z1 - 0.36);
scene.add(archCapTop);
const archRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.09, 0.16), bronzeMat);
archRidgeGold.position.set(0, TERRACE2_Y + 6.72, STAIR_Z1 - 0.36);
scene.add(archRidgeGold);

// Symmetrical solemn Zixiao Terrace flanking walls, cinnabar pilasters & upper stone walkways (y = +3.6m)
for (const sd of [-1, 1]) {
  const uw = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.4, 42.0), slateWallMat);
  uw.position.set(sd * 6.15, TERRACE2_Y + 2.7, -87.2);
  scene.add(uw);
  const uc = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 42.2), copingMat);
  uc.position.set(sd * 6.15, TERRACE2_Y + 5.45, -87.2);
  scene.add(uc);
  // Cinnabar imperial frieze band + gold hairline trim linking Terrace 1 -> Terrace 2
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 41.6), redWallMat);
  trim.position.set(sd * 5.79, TERRACE2_Y + 5.05, -87.2);
  scene.add(trim);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 41.6), bronzeMat);
  goldTrim.position.set(sd * 5.76, TERRACE2_Y + 4.86, -87.2);
  scene.add(goldTrim);

  // Sculpted Cinnabar architectural pilasters framing each 8.8m painting bay cleanly (ZERO clipping across paintings!)
  for (const pz of [-71.2, -80.0, -88.8, -96.8]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.34), redWallMat);
    pil.position.set(sd * 5.78, TERRACE2_Y + 2.6, pz);
    scene.add(pil);
  }

  const walkway2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 42.0), stoneMat);
  walkway2.position.set(sd * 5.05, TERRACE2_Y + 0.02, -87.2);
  scene.add(walkway2);
}
// Open north end of Terrace 2 (z = -101.2) hands off cleanly to buildActs3And4's sculpted 「紫霄出云门」 archway!

for (let rz = -71; rz >= -98; rz -= 6.5) {
  const rib = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 0.18), bronzeMat);
  rib.position.set(0, TERRACE2_Y + 5.45, rz);
  scene.add(rib);
}
for (const rx of [-2.4, 2.4]) {
  const longRib = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 34.0), bronzeMat);
  longRib.position.set(rx, TERRACE2_Y + 5.48, -84.0);
  scene.add(longRib);
}

// Delicate real photographic sunlit cloud veil drifting across the Zixiao bronze skylight (letting real Pure Skies shine through!)
const skylightCloudMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uMap: { value: cloudSeaRealTex }, uTime: { value: 0 }, uMorningMix: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uMorningMix;
    varying vec2 vUv;
    void main() {
      vec2 uv1 = vUv * vec2(1.4, 2.8) + vec2(uTime * 0.012, uTime * 0.009);
      vec2 uv2 = vUv * vec2(2.4, 4.4) - vec2(uTime * 0.008, -uTime * 0.011);
      float c1 = texture2D(uMap, uv1).r;
      float c2 = texture2D(uMap, uv2).r;
      float cloud = smoothstep(0.68, 0.94, c1 * 0.65 + c2 * 0.35);
      vec3 cldCol = mix(vec3(0.95, 0.97, 0.99), vec3(1.00, 0.98, 0.93), uMorningMix);
      float edgeFade = sin(vUv.x * 3.14159) * sin(vUv.y * 3.14159);
      gl_FragColor = vec4(cldCol, cloud * edgeFade * 0.22);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const zixiaoCloudCanopy = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 36.5), skylightCloudMat);
zixiaoCloudCanopy.rotation.x = Math.PI / 2;
zixiaoCloudCanopy.position.set(0, TERRACE2_Y + 6.35, -84.0);
scene.add(zixiaoCloudCanopy);

// Volumetric Diagonal Morning Sunbeams (丁达尔晨光斜射光束 — soft Fresnel-faded, zero hard edges!)
const sunbeamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform float uMorningMix;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      float face = pow(abs(dot(normalize(vN), V)), 0.85);
      float horiz = sin(vUv.x * 3.14159);
      horiz = horiz * horiz;
      float vert = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
      float rays = 0.65 + 0.35 * sin(vUv.x * 16.0 + uTime * 0.25);
      float alpha = horiz * vert * face * rays * mix(0.055, 0.095, uMorningMix);
      vec3 col = mix(vec3(0.98, 0.94, 0.84), vec3(1.00, 0.95, 0.82), uMorningMix);
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const beamConfigs = [
  // Subtle dawn shafts grazing across Terrace 1 stairs & Twelve-Beams
  { pos: [-1.2, 4.2, -39.5], rot: [0.0, 0.25, -0.32], size: [5.5, 9.0] },
  { pos: [0.6, 5.8, -56.0],  rot: [0.0, -0.18, -0.28], size: [6.0, 10.5] },
  // Slanted 巳时 morning shafts streaming through the Zixiao skylight coffers!
  { pos: [-1.8, TERRACE2_Y + 3.0, -84.0], rot: [0.0, 0.18, -0.28], size: [4.6, 7.6] },
  { pos: [1.6,  TERRACE2_Y + 3.0, -91.5], rot: [0.0, -0.16, -0.28], size: [5.0, 7.8] }
];
for (const bc of beamConfigs) {
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(bc.size[0], bc.size[1]), sunbeamMat);
  bm.position.set(bc.pos[0], bc.pos[1], bc.pos[2]);
  bm.rotation.set(bc.rot[0], bc.rot[1], bc.rot[2]);
  scene.add(bm);
}

/* ============================================================================
   6. 3-TIER LAYERED WUDANG MOUNTAINS (近/中/远三层叠嶂), INK PINES, FLOATING LEAVES & MIST
   ============================================================================ */
// Multi-tier Wudang mountain silhouette rings (fog: false so aerial ink-wash perspective stays 100% legible!)
function makeMountainRing({ radius, height, yPos, seed, baseH, amp, peakColA, peakColB, rimGain, cloudBelt, hasPavilion }) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uFogColor: { value: FOG_ACT1.clone() },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uMorningMix;
      uniform float uDawnMix;
      varying vec2 vUv;
      void main() {
        float a = vUv.x * 6.2831853 + ${seed.toFixed(2)};
        // Layered jagged Wudang 72-peaks craggy silhouette
        float h = ${baseH.toFixed(3)}
          + ${(amp * 0.46).toFixed(3)} * sin(a * 3.0 + 0.5)
          + ${(amp * 0.28).toFixed(3)} * abs(cos(a * 5.0 - 1.2))
          + ${(amp * 0.16).toFixed(3)} * sin(a * 11.0 + 2.1)
          + ${(amp * 0.08).toFixed(3)} * cos(a * 23.0 - 0.7)
          + ${(amp * 0.04).toFixed(3)} * sin(a * 41.0 + 1.4);

        // Optional anti-aliased curved-eave Ming cliff pavilion silhouette (zero pixelated step() rectangles!)
        float pav = 0.0;
        ${hasPavilion ? `
        float dp = abs(fract(vUv.x - 0.34 + 0.5) - 0.5);
        float baseY = h - 0.004;
        // Sub-hall walls + upturned concave lower & upper Ming hip-gable eaves + slender spire
        float body = (1.0 - smoothstep(0.0042, 0.0052, dp)) * smoothstep(baseY - 0.006, baseY + 0.003, vUv.y) * (1.0 - smoothstep(baseY + 0.018, baseY + 0.022, vUv.y));
        float curve1 = baseY + 0.029 - 0.014 * (dp / 0.0095) + 0.007 * pow(dp / 0.0095, 2.2);
        float roof1 = (1.0 - smoothstep(0.0085, 0.0102, dp)) * smoothstep(baseY + 0.014, baseY + 0.018, vUv.y) * (1.0 - smoothstep(curve1 - 0.0025, curve1 + 0.0025, vUv.y));
        float curve2 = baseY + 0.047 - 0.013 * (dp / 0.0065) + 0.006 * pow(dp / 0.0065, 2.2);
        float roof2 = (1.0 - smoothstep(0.0058, 0.0072, dp)) * smoothstep(baseY + 0.030, baseY + 0.034, vUv.y) * (1.0 - smoothstep(curve2 - 0.0022, curve2 + 0.0022, vUv.y));
        float spire = (1.0 - smoothstep(0.0007, 0.0014, dp)) * smoothstep(baseY + 0.044, baseY + 0.048, vUv.y) * (1.0 - smoothstep(baseY + 0.056, baseY + 0.060, vUv.y));
        pav = max(max(body, roof1), max(roof2, spire));
        ` : ''}

        float mtn = max(1.0 - smoothstep(h - 0.010, h + 0.010, vUv.y), pav);
        if (mtn < 0.01) discard;

        // Song-painting blue-green aerial perspective synchronized with live uFogColor!
        float valleyMist = smoothstep(0.10, 0.54, vUv.y);
        float ridgeBand = smoothstep(h - 0.07, h, vUv.y);
        vec3 baseCol = mix(vec3(${peakColA}), vec3(${peakColB}), uMorningMix);
        baseCol = mix(baseCol, baseCol * vec3(1.05, 0.94, 0.82), uDawnMix * 0.55);
        vec3 mistBase = mix(uFogColor * 0.94, vec3(0.94, 0.86, 0.72), uDawnMix * 0.55);
        vec3 col = mix(mistBase, baseCol, valleyMist);
        // Subtle morning sunlight cream-gold kissing the mountain crests (brightening to dawn gold in Act 4!)
        vec3 rimCol = mix(vec3(0.88, 0.86, 0.78), vec3(0.95, 0.91, 0.80), uMorningMix);
        rimCol = mix(rimCol, vec3(1.00, 0.85, 0.56), uDawnMix);
        col = mix(col, rimCol, ridgeBand * (${rimGain.toFixed(2)} + uDawnMix * 0.34));

        // Sweeping luminous Xuan-white mountain-waist cloud sea ribbon!
        float cWave = 0.5 + 0.5 * sin(a * 4.0 + uTime * 0.08 + vUv.y * 12.0);
        float beltD = (vUv.y - 0.34) / 0.13;
        float belt = exp(-(beltD * beltD)) * (0.55 + 0.45 * cWave) * ${cloudBelt.toFixed(2)};
        vec3 cloudCol = mix(uFogColor * 1.02, vec3(0.97, 0.89, 0.74), uDawnMix * 0.72);
        col = mix(col, cloudCol, clamp(belt, 0.0, 0.82));

        float bottomFade = smoothstep(0.0, 0.08, vUv.y);
        gl_FragColor = vec4(col, mtn * bottomFade * 0.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 84, 1, true), mat);
  mesh.position.set(0, yPos, -48);
  scene.add(mesh);
  return { mat, mesh, baseY: yPos, baseZ: -48 };
}

const mountainRingEntries = [
  // Far Tianzhu 72-peaks range (Song-painting azurite-celadon peaks + distant Golden Hall silhouette)
  makeMountainRing({
    radius: 124, height: 118, yPos: 35, seed: 0.7, baseH: 0.49, amp: 0.25,
    peakColA: '0.38, 0.52, 0.63', peakColB: '0.46, 0.59, 0.70',
    rimGain: 0.26, cloudBelt: 0.64, hasPavilion: true
  }),
  // Mid Wudang layered peaks (richer celadon-blue-green ridges separated by luminous valley cloud sea!)
  makeMountainRing({
    radius: 90, height: 80, yPos: 20, seed: 2.6, baseH: 0.43, amp: 0.24,
    peakColA: '0.24, 0.39, 0.50', peakColB: '0.31, 0.46, 0.56',
    rimGain: 0.18, cloudBelt: 0.72, hasPavilion: false
  })
];
const mountainMats = mountainRingEntries.map(e => e.mat);

// Near Left-Valley Song Blue-Green Cliff Shoulder (framed gracefully between the open Ming colonnade pillars!)
const nearCliffMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uFogColor: { value: FOG_ACT1.clone() }, uMorningMix: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uFogColor; uniform float uMorningMix;
    varying vec2 vUv;
    void main() {
      float x = vUv.x * 8.5;
      float h = 0.42 + 0.20 * sin(x * 1.15 + 0.5) + 0.12 * cos(x * 2.6 - 0.3) + 0.06 * sin(x * 6.2);
      float mask = 1.0 - smoothstep(h - 0.012, h + 0.012, vUv.y);
      float edgeFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
      vec3 rock = mix(vec3(0.18, 0.31, 0.41), vec3(0.25, 0.38, 0.48), uMorningMix);
      float mist = exp(-pow((vUv.y - 0.18) / 0.15, 2.0)) * (0.58 + 0.28 * sin(x * 2.0 + uTime * 0.14));
      vec3 mistCol = mix(vec3(0.80, 0.86, 0.90), vec3(0.89, 0.92, 0.94), uMorningMix);
      vec3 col = mix(rock, mistCol, clamp(mist * 0.78, 0.0, 0.82));
      gl_FragColor = vec4(col, mask * edgeFade * 0.94);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const nearCliffL = new THREE.Mesh(new THREE.PlaneGeometry(92, 36), nearCliffMat);
nearCliffL.position.set(-23.5, 9.5, -34.0);
nearCliffL.rotation.y = Math.PI / 2 - 0.06;
scene.add(nearCliffL);
mountainMats.push(nearCliffMat);

// Interactive Cursor-Pushed Floating Pine Needles & Ginkgo Leaves (Monet-100 physics adapted to Wudang!)
function makeLeafTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Crisp minimalist golden-amber ginkgo fan leaf (zero AI, 100% vector botanical silhouette!)
  ctx.save();
  ctx.translate(64, 72);
  ctx.fillStyle = '#c89b4f';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.bezierCurveTo(-10, 10, -46, -6, -42, -32);
  ctx.quadraticCurveTo(-20, -48, -3, -24);
  ctx.quadraticCurveTo(0, -18, 3, -24);
  ctx.quadraticCurveTo(20, -48, 42, -32);
  ctx.bezierCurveTo(46, -6, 10, 10, 0, 26);
  ctx.closePath();
  ctx.fill();
  // Subtle leaf veins & dark stem
  ctx.strokeStyle = 'rgba(72, 46, 16, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 24); ctx.lineTo(0, 44);
  ctx.moveTo(0, 18); ctx.lineTo(-22, -22);
  ctx.moveTo(0, 18); ctx.lineTo(22, -22);
  ctx.moveTo(0, 18); ctx.lineTo(-10, -28);
  ctx.moveTo(0, 18); ctx.lineTo(10, -28);
  ctx.stroke();
  ctx.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const leafTex = makeLeafTexture();
const leafMat = new THREE.MeshBasicMaterial({
  map: leafTex,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
  side: THREE.DoubleSide
});
const floatingLeaves = [];
const leafGeo = new THREE.PlaneGeometry(0.34, 0.34);
// 18 leaves gently drifting across Terrace 1 mirror pool, 10 across Terrace 2 elevated pool!
for (let i = 0; i < 28; i++) {
  const isUpper = i >= 18;
  const x = isUpper
    ? (Math.sin(i * 4.7) * 3.2)
    : (-2.8 + ((i * 1.73) % 1) * 6.8);
  const z = isUpper
    ? (-70.5 - ((i - 18) * 2.6))
    : (-5.5 - (i * 2.35));
  const y = (isUpper ? TERRACE2_Y : TERRACE1_Y) + 0.016;
  const sc = 0.72 + ((i * 0.37) % 0.65);
  const mesh = new THREE.Mesh(leafGeo, leafMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = (i * 1.9) % (Math.PI * 2);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(sc);
  scene.add(mesh);
  floatingLeaves.push({
    mesh,
    isUpper,
    homeX: x,
    homeZ: z,
    vx: 0,
    vz: 0,
    angV: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.025),
    ph: i * 1.37
  });
}

// 160 ultra-delicate golden-mist atmospheric dust motes drifting across terraces & ascending steps!
const MOTE_COUNT = isMobile ? 80 : 160;
const motePos = new Float32Array(MOTE_COUNT * 3);
const motePhase = new Float32Array(MOTE_COUNT);
for (let i = 0; i < MOTE_COUNT; i++) {
  const z = 2.0 - Math.random() * 100.0;
  const baseY = z < -64 ? TERRACE2_Y : (z < -50 ? TERRACE2_Y * ((-50 - z) / 14) : 0);
  motePos[i * 3] = (Math.random() - 0.5) * 11.5;
  motePos[i * 3 + 1] = baseY + 0.35 + Math.random() * 4.6;
  motePos[i * 3 + 2] = z;
  motePhase[i] = Math.random() * 6.283;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 }, uPixelRatio: { value: curDpr } },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime; uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.x += sin(uTime * 0.28 + aPhase) * 0.35;
      p.y += mod(uTime * 0.09 + aPhase * 0.3, 1.4) - 0.7;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = max(-mv.z, 1.0);
      gl_PointSize = clamp((24.0 * uPixelRatio) / dist, 1.5, 6.5);
      vAlpha = (0.30 + 0.26 * sin(uTime * 0.9 + aPhase * 2.0)) * (1.0 - smoothstep(18.0, 52.0, dist));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uMorningMix;
    varying float vAlpha;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r = length(c);
      if (r > 0.5) discard;
      float soft = exp(-r * r * 14.0);
      vec3 col = mix(vec3(0.84, 0.74, 0.56), vec3(0.96, 0.88, 0.70), uMorningMix);
      gl_FragColor = vec4(col, soft * vAlpha * 0.65);
    }
  `
});
const mistMotes = new THREE.Points(moteGeo, moteMat);
scene.add(mistMotes);

// REAL Photographic Drifting Sunlit Mountain Cloud Sprites with oblique grazing-angle dissolution!
const cloudSheetMats = cloudPuffTexs.map((tex) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: {
    uMap: { value: tex },
    uTime: { value: 0 },
    uMorningMix: { value: 0.0 },
    uOpacity: { value: 0.52 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uMorningMix;
    uniform float uOpacity;
    varying vec2 vUv;
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec4 s = texture2D(uMap, vUv);
      if (s.a < 0.015) discard;
      // Soft near-camera fade + view-angle grazing dissolution so flat cloud cards NEVER expose thin paper profiles!
      vec3 toCam = cameraPosition - vW;
      float camDist = length(toCam);
      float nearFade = smoothstep(4.5, 13.0, camDist);
      float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.65);
      // Sunlit silver-cream crown + cool azure-slate cloud underside (linear RGB)
      float topLight = smoothstep(0.14, 0.90, vUv.y);
      vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.54, 0.64, 0.74), uMorningMix);
      vec3 crown = mix(vec3(1.04, 1.02, 0.98), vec3(1.06, 1.00, 0.90), uMorningMix);
      vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, crown, topLight);
      float finalA = s.a * uOpacity * nearFade * faceFade;
      if (finalA < 0.006) discard;
      gl_FragColor = vec4(col, finalA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
}));
const cloudSheetMat = cloudSheetMats[0];

const cloudSheets = [];
// Placed organically along the open left valley cliff & low beneath the Taiji cloud steps (NEVER blocking clear air!)
const cloudConfigs = [
  [-15.5, 1.8, -14, 24, 9.5, 0, 0.56],
  [-19.0, 3.6, -34, 28, 11.5, 2, 0.52],
  [-14.5, 1.4, -48, 22, 8.2, 1, 0.54],
  [-8.2,  0.8, -51, 14, 4.6, 3, 0.44],
  [ 8.2,  1.2, -55, 15, 5.0, 0, 0.44],
  [-14.0, 4.8, -64, 24, 9.0, 2, 0.50]
];
for (const [cx, cy, cz, cw, ch, texIdx, op] of cloudConfigs) {
  const mat = cloudSheetMats[texIdx % cloudSheetMats.length].clone();
  mat.uniforms.uOpacity.value = op;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mat);
  m.position.set(cx, cy, cz);
  scene.add(m);
  cloudSheets.push({ mesh: m, mat, baseX: cx, ph: cz * 0.13 });
}

/* ============================================================================
   7. REAL PALACE WINDOW VIEWS (GLSL LIVING CLOUD-LIGHT & HOVER INK-REVEAL!)
   ============================================================================ */
const interactables = [];
const windowEntries = [];

WINDOWS.forEach((win) => {
  const grp = new THREE.Group();
  grp.position.set(win.pos[0], win.pos[1], win.pos[2]);
  grp.rotation.y = win.rotY;

  // Hollow 4-rail bronze museum frame (own cloned material so focused painting frame softly glows!)
  const frameMat = bronzeMat.clone();
  const border = 0.075;
  const fDepth = 0.09;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  topRail.position.set(0, (win.h + border) * 0.5, 0.02);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  botRail.position.set(0, -(win.h + border) * 0.5, 0.02);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  leftRail.position.set(-(win.w + border) * 0.5, 0, 0.02);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  rightRail.position.set((win.w + border) * 0.5, 0, 0.02);
  grp.add(topRail, botRail, leftRail, rightRail);

  // Stationary wall-mounted picture-lamp fixture stays bolted to the wall when the painting lifts forward!
  const wallFixtureGrp = new THREE.Group();
  wallFixtureGrp.position.set(win.pos[0], win.pos[1], win.pos[2]);
  wallFixtureGrp.rotation.y = win.rotY;
  scene.add(wallFixtureGrp);

  const lampW = win.w * 0.54;
  const lampY = win.h * 0.5 + 0.34;
  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.045, 0.075), bronzeMat);
  lampBar.position.set(0, lampY, 0.36);
  const lampFilament = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.88, 0.016, 0.036), lampGlowMat);
  lampFilament.position.set(0, lampY - 0.025, 0.36);
  for (const ax of [-lampW * 0.34, lampW * 0.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.36), bronzeMat);
    arm.position.set(ax, lampY + 0.01, 0.18);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.03, 10), bronzeMat);
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(ax, lampY + 0.01, 0.015);
    wallFixtureGrp.add(arm, rosette);
  }
  // Soft Fresnel-faded overhead gallery wall-wash right along wall plane (zero floating side-view card!)
  const spotConeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.22 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float face = pow(max(dot(normalize(vN), V), 0.0), 1.5);
        float y = 1.0 - vUv.y; // 0 at lamp -> 1 at bottom of frame
        float halfW = mix(0.20, 0.50, y);
        float x = abs(vUv.x - 0.5);
        float cone = (1.0 - smoothstep(halfW * 0.35, halfW, x)) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.28, 1.0, y));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6);
        float a = cone * face * uIntensity * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.48), a);
      }
    `
  });
  const spotCone = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.38, win.h * 1.32), spotConeMat);
  spotCone.position.set(0, 0.14, 0.015);
  spotCone.renderOrder = 4;
  wallFixtureGrp.add(spotCone, lampBar, lampFilament);

  const tex = loadTex(win.img, true);
  // LIVING PALACE PAINTING SHADER:
  // Corridor: subtle living cloud/foliage breath + overhead museum spotlight
  // Focused Click: Song Xuan-paper ink-line blueprint (白描) -> mineral brushwork bloom (丹青) -> sunlit photo + cursor loupe!
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uLit: { value: 0.45 },
      uInspect: { value: 0 },
      uAnim: { value: 1.0 },
      uCurUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
      uAspect: { value: win.w / win.h },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0085 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      uniform float uLit;
      uniform float uInspect;
      uniform float uAnim;
      uniform vec3 uCurUv;
      uniform float uAspect;
      uniform vec2 uParallax;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vW;

      float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x),
                   mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return pn(p) * 0.56 + pn(p * 2.1 + 3.1) * 0.30 + pn(p * 4.2 + 7.4) * 0.14; }

      void main() {
        float t = uTime;
        float live = 0.42 + 0.58 * max(max(uHover, uInspect), uLit * 0.72);
        vec2 q = vUv * vec2(uAspect, 1.0);

        // 1. Organic flowing brushwork motion + subtle museum-loupe magnification right under Bagua cursor!
        vec2 fl = vec2(
          fbm(q * 2.4 + vec2(t * 0.085, 0.0)) - 0.5,
          fbm(q * 2.4 + vec2(5.2, 1.7) - vec2(0.0, t * 0.065)) - 0.5
        );
        float skyWeight = smoothstep(0.12, 0.88, vUv.y) * 0.85 + 0.15;
        float breath = 1.0 - 0.016 * (0.5 + 0.5 * sin(t * 0.55 + vW.z * 0.25)) * live;
        vec2 pUv = (vUv - 0.5) * breath + 0.5
                 + uParallax * (0.011 * skyWeight * (1.0 - uInspect * 0.5))
                 + fl * (0.009 * live * skyWeight);

        // Subtle tactile 1.06x optical loupe zoom + sunlit gallery spot under Bagua cursor during inspection!
        vec2 cd = (vUv - uCurUv.xy) * vec2(uAspect, 1.0);
        float cr2 = dot(cd, cd);
        float loupe = exp(-cr2 * 16.0) * uCurUv.z * uInspect;
        pUv -= (cd / vec2(uAspect, 1.0)) * loupe * 0.042;
        pUv = clamp(pUv, vec2(0.006), vec2(0.994));

        vec3 img = texture2D(uMap, pUv).rgb;
        vec3 paintDab = texture2D(uMap, clamp(pUv + fl * 0.007, vec2(0.006), vec2(0.994))).rgb;
        vec3 col = mix(img, paintDab, 0.22 * live * (1.0 - uInspect * 0.55));

        // 2. LIVE SONG-DYNASTY WET-INK XUAN-PAPER DIFFUSION (界画白描墨稿 -> 宣纸水墨晕染 -> 丹青实景武当!)
        if (uInspect > 0.005 && uAnim < 0.998) {
          // 4-neighbor architectural fine-line ink drawing (界画白描) on warm woven Xuan paper
          vec2 px = vec2(0.0020, 0.0020 * uAspect);
          float lL = dot(texture2D(uMap, clamp(pUv - vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lR = dot(texture2D(uMap, clamp(pUv + vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lD = dot(texture2D(uMap, clamp(pUv - vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lU = dot(texture2D(uMap, clamp(pUv + vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float edgeInk = smoothstep(0.032, 0.18, abs(lR - lL) + abs(lU - lD));
          float lum = dot(img, vec3(0.299, 0.587, 0.114));
          float paperFiber = 0.935 + 0.065 * (pn(vUv * vec2(380.0, 280.0)) * 0.65 + pn(vUv * vec2(90.0, 70.0)) * 0.35);

          // Authentic Song monochrome Xuan-paper sketch (warm cream paper + fine pine-soot ink + light ink wash)
          vec3 xuanPaper = vec3(0.86, 0.82, 0.74) * paperFiber;
          vec3 inkWash = mix(xuanPaper, vec3(0.11, 0.15, 0.19), clamp((1.0 - lum) * 0.42 + edgeInk * 0.78, 0.0, 0.92));

          // Domain-warped organic wet-on-wet ink diffusion (水墨晕染 — ZERO grid/dots, pure flowing Xuan wash!)
          vec2 warp = vec2(
            fbm(q * 2.1 + vec2(1.4, 3.2)),
            fbm(q * 2.1 + vec2(5.8, 2.7))
          ) - 0.5;
          float cloudWash = fbm((q + warp * 0.58) * 2.35 + vec2(0.8, -0.4));
          float fineBleed = fbm((q + warp * 0.35) * 6.8 + vec2(3.1, 7.4));

          // Blooms organically from center plaque/architecture outward along curved Xuan paper grain
          float rad = length((vUv - vec2(0.5, 0.50)) * vec2(0.88, 1.05));
          float field = rad * 0.54 + cloudWash * 0.38 + fineBleed * 0.14;
          float front = uAnim * 1.24 - 0.06;

          // Smooth wet-paper pigment saturation + subtle wet-water absorption halo ahead of color
          float colorMask = smoothstep(field - 0.08, field + 0.06, front);
          float wetRim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
          float fadeEnd = 1.0 - smoothstep(0.84, 1.0, uAnim);

          // Slightly desaturated mineral-celadon intermediate wash that blooms into full crisp color
          vec3 mineralTone = mix(vec3(lum) * vec3(0.76, 0.86, 0.85), col, smoothstep(0.28, 0.88, colorMask));
          vec3 revealCol = mix(inkWash, mineralTone, colorMask);
          // Subtle wet-paper ink edge + whisper-fine sunlit gold leaf glint right at the blooming boundary
          revealCol = mix(revealCol, revealCol * vec3(0.84, 0.82, 0.78) + vec3(0.56, 0.40, 0.14) * 0.42, wetRim * fadeEnd * 0.85);
          col = mix(col, revealCol, uInspect);
        }

        // 3. Drifting sunlight, silky periodic diagonal gallery-glass highlight sweep (高光扫掠 -> invites click!) & cursor beam
        float sunWave = fbm(q * 1.6 + vec2(-t * 0.11, t * 0.04));
        float mistRibbon = smoothstep(0.46, 0.84, sunWave) * smoothstep(0.28, 0.96, vUv.y);
        col += vec3(0.96, 0.94, 0.88) * mistRibbon * (0.08 + 0.04 * live) * (1.0 - uInspect * 0.45);

        // Periodic aristocratic warm-gold sheen gliding diagonally across nearby clickable paintings!
        float sweepCycle = mod(t * 0.22 + vW.z * 0.07, 1.35);
        float diagCoord = vUv.x * 0.72 + vUv.y * 0.52;
        float sheenBand = exp(-pow((diagCoord - (sweepCycle - 0.12)) / 0.095, 2.0));
        float sheenAmt = sheenBand * smoothstep(0.25, 0.85, uLit) * (1.0 - uInspect) * (0.16 + 0.14 * uHover);
        // Subtle warm golden inner border shimmer when approaching or hovering
        float borderDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float goldEdgeGlint = (1.0 - smoothstep(0.0, 0.055, borderDist)) * (0.14 * smoothstep(0.35, 0.9, uLit) + 0.28 * uHover) * (1.0 - uInspect);
        col += vec3(1.0, 0.91, 0.68) * (sheenAmt + goldEdgeGlint);
        col *= 1.0 + loupe * 0.14 + uHover * (1.0 - uInspect) * 0.10;

        // 4. Fine archival silk-canvas weave grain + real overhead gallery spotlight ellipse!
        float weave = 0.97 + 0.045 * ph(floor(vUv * vec2(780.0, 560.0)));
        vec2 sq = vUv - vec2(0.5, 1.04);
        float spot = exp(-dot(sq * vec2(1.15, 0.92), sq * vec2(1.15, 0.92)) * 1.45);
        vec3 lampTint = mix(vec3(0.84, 0.88, 0.92), vec3(1.07, 1.03, 0.96), mix(0.35 + 0.65 * spot, 0.95, max(uHover, uInspect)));
        col *= lampTint * weave * mix(0.82, 1.04, max(uLit, uInspect));

        // Soft recessed museum inner-bevel edge shadow
        float edge = smoothstep(0.0, 0.04, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        col *= mix(0.78, 1.0, edge);
        col = min(col, vec3(0.98));

        // Clear atmospheric fog away completely when inspecting close up!
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * (1.0 - uInspect * 0.92);
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.72));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), mat);
  plane.position.z = 0.05;
  plane.userData = { kind: 'window', win, group: grp };
  grp.add(plane);

  // Sculptural Ming stele backing & slender bronze plinth supports for open-air Act 4 summit gallery monoliths
  if (win.freestanding) {
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2.4, win.h + border * 2.4, 0.14), slateWallMat);
    backSlab.position.set(0, 0, -0.09);
    grp.add(backSlab);
    const legH = Math.max(0.5, (win.pos[1] - win.h * 0.5) - TERRACE4_Y + 0.08);
    for (const lx of [-win.w * 0.34, win.w * 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, legH, 8), bronzeMat);
      leg.position.set(lx, -(win.h * 0.5 + legH * 0.5), -0.05);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8), stoneMat);
      foot.position.set(lx, -(win.h * 0.5 + legH) + 0.06, -0.05);
      grp.add(leg, foot);
    }
  }

  scene.add(grp);
  interactables.push(plane);
  const basePos = grp.position.clone();
  const baseQuat = grp.quaternion.clone();
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(baseQuat).normalize();
  windowEntries.push({
    win,
    group: grp,
    plane,
    mat,
    frameMat,
    spotConeMat,
    basePos,
    baseQuat,
    normal,
    hoverVal: 0,
    litVal: 0.45,
    inspectMix: 0,
    animVal: 1.0,
    tiltX: 0,
    tiltY: 0
  });
});

/* ============================================================================
   8. INTERACTIVE 3D 「一柱十二梁」 HIGH-DETAIL BAKED-AO GLB ARTIFACT
      Upgraded from placeholder sticks to Option 2 chamfered multi-node glTF 2.0
      (/twelve_beams_baked.glb, 8,256 tris + baked Vertex AO + Poly Haven PBR!)
   ============================================================================ */
const artifactGroup = new THREE.Group();
artifactGroup.position.set(-2.35, 1.55, -43.2);
scene.add(artifactGroup);

// Dark stone museum plinth rising out of the mirror pool
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 1.25, 16), stoneMat);
plinth.position.y = -1.0;
artifactGroup.add(plinth);
const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.026, 10, 32), bronzeMat);
plinthRing.rotation.x = Math.PI / 2;
plinthRing.position.y = -0.37;
artifactGroup.add(plinthRing);

const beamsCore = new THREE.Group();
beamsCore.position.y = -0.37;
artifactGroup.add(beamsCore);

// Lightweight fallback silhouette (hidden the instant /twelve_beams_baked.glb loads)
const fallbackBeamsGroup = new THREE.Group();
fallbackBeamsGroup.position.y = 1.02;
beamsCore.add(fallbackBeamsGroup);
const masterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 1.95, 8), timberMat);
fallbackBeamsGroup.add(masterCol);

const twelveBeams = [];
const tierHeights = [-0.42, 0.06, 0.54];
for (let tier = 0; tier < 3; tier++) {
  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI) / 2 + tier * (Math.PI / 6);
    const len = 1.15 - tier * 0.10;
    const beam = new THREE.Group();
    const woodBar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.105, len), timberMat);
    const tenonCap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.115, 0.08), bronzeMat);
    tenonCap.position.z = len * 0.45;
    beam.add(woodBar, tenonCap);
    beam.rotation.y = ang;
    beam.position.y = tierHeights[tier];
    fallbackBeamsGroup.add(beam);
    twelveBeams.push({
      mesh: beam,
      baseY: tierHeights[tier],
      dirX: Math.sin(ang),
      dirZ: Math.cos(ang),
      tier
    });
  }
}

// High-Detail Baked-AO glTF 2.0 「一柱十二梁」 (Option 2: 覆盆莲花柱础 + 八角收分主柱 + 卯眼雀替 + 一斗三升斗拱)
const glbMovables = [];
let beamsGlbLoaded = false;
const beamsGltfLoader = new GLTFLoader(loadMgr);
beamsGltfLoader.load('/twelve_beams_baked.glb?v=3', (gltf) => {
  const glbRoot = gltf.scene;
  glbRoot.scale.setScalar(0.68);
  glbRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    const mName = obj.material?.name || '';
    if (mName.includes('Stone')) {
      obj.material = new THREE.MeshStandardMaterial({
        map: stoneDiff,
        normalMap: stoneNor,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: stoneRough,
        color: 0x737e8a,
        roughness: 0.78,
        metalness: 0.08,
        vertexColors: true
      });
    } else if (mName.includes('Bronze')) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0xe0bc74,
        roughness: 0.24,
        metalness: 0.86,
        vertexColors: true
      });
    } else if (mName.includes('Mortise')) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0x100a07,
        roughness: 0.94,
        metalness: 0.0,
        vertexColors: true
      });
    } else if (mName.includes('Vermilion')) {
      obj.material = new THREE.MeshStandardMaterial({
        map: woodDiff,
        normalMap: woodNor,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: woodRough,
        color: 0x993227,
        roughness: 0.40,
        metalness: 0.06,
        vertexColors: true
      });
    } else {
      obj.material = new THREE.MeshStandardMaterial({
        map: woodDiff,
        normalMap: woodNor,
        normalScale: new THREE.Vector2(0.92, 0.92),
        roughnessMap: woodRough,
        color: 0xa66940,
        roughness: 0.52,
        metalness: 0.04,
        vertexColors: true
      });
    }
    obj.castShadow = true;
    obj.receiveShadow = true;

    const ex = obj.userData || {};
    if (ex.kind === 'beam' && Array.isArray(ex.dir)) {
      glbMovables.push({
        obj,
        kind: 'beam',
        tier: ex.tier || 0,
        dirX: ex.dir[0],
        dirZ: ex.dir[1],
        basePos: obj.position.clone()
      });
    } else if (ex.kind === 'crown') {
      glbMovables.push({
        obj,
        kind: 'crown',
        basePos: obj.position.clone()
      });
    }
  });
  beamsCore.add(glbRoot);
  fallbackBeamsGroup.visible = false;
  beamsGlbLoaded = true;
}, undefined, () => {
  // Fallback geometry remains visible if GLB fails to load
});

// Clickable invisible bounding cylinder for effortless Raycaster selection
const artifactHit = new THREE.Mesh(
  new THREE.CylinderGeometry(0.95, 0.95, 2.45, 12),
  new THREE.MeshBasicMaterial({ visible: false })
);
artifactHit.position.y = 0.72;
artifactHit.userData = { kind: 'artifact' };
artifactGroup.add(artifactHit);
interactables.push(artifactHit);

let beamsExploded = false;
let beamsExplodeVal = 0.0;

/* ============================================================================
   8B. SCULPTURAL ACTS 3 & 4 (紫霄出云门 -> 南岩绝壁龙头香 -> 三天门 -> 天柱金顶)
   ============================================================================ */
const acts34 = buildActs3And4({
  THREE,
  scene,
  materials: {
    redWallMat,
    slateWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedTileMat,
    fogColor: FOG_ACT1
  },
  loadTex,
  skyAssets: {
    cloudPuffTexs,
    cloudSeaRealTex
  },
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  interactables,
  windowMeta: WINDOWS
});

/* ============================================================================
   9. SUBTLE CINEMATIC POST-PROCESSING (Cloud-Parting Ink Veil + Clean Focus)
   ============================================================================ */
let composer = null;
let composerTarget = null;
let cinePass = null;
if (!isMobile) {
  // Explicit multisampled HalfFloat render target preserves 4x MSAA through EffectComposer!
  composerTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  composer = new EffectComposer(renderer, composerTarget);
  composer.setPixelRatio(curDpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  // OutputPass performs ACES tone-mapping + sRGB encoding ONCE before perceptual sRGB vignette & micro-grain!
  composer.addPass(new OutputPass());
  cinePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uPortalMist: { value: 0 },
      uInspectVig: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uPortalMist;
      uniform float uInspectVig;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        vec2 c = vUv - 0.5;
        float r2 = dot(c, c);

        // Perceptual sRGB cloud-parting mist veil when passing Xuan-Yue-Men or ascending stairs
        if (uPortalMist > 0.005) {
          float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.05, 0.45, r2));
          col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.30));
        }

        // Ultra-airy Song-painting daylight edge vignette in sRGB space
        float vigAmt = 0.07 + 0.16 * uInspectVig;
        float vig = 1.0 - smoothstep(0.32, 0.84, r2) * vigAmt;
        col *= vig;

        // Ultra-subtle Xuan-paper micro-grain in sRGB space (18 fps locked, zero dark-shadow banding)
        float gt = floor(uTime * 18.0);
        float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.010;
        col += vec3(gr);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.0)), 1.0);
      }
    `
  });
  composer.addPass(cinePass);
}

/* ============================================================================
   10. WEB AUDIO PLAN-A 5-ACT ADAPTIVE SOUNDTRACK (D Pentatonic Unified!)
       Act 1 (720m Red Wall)   : 06 Wudang Mist (zero-fatigue museum air) + soft stream
       Act 2-3 (Zixiao->Nanyan): 05 Misty Canyon Xiao (distant LPF -> open cliff) + pine wind
       Act 4 (1612m Summit)    : 02 Golden Sea of Clouds (starts cleanly at 0:00 gong on arrival!)
       Act 5 (2D Epilogue)     : Whisper-soft 06 Wudang Mist reading ambience
   ============================================================================ */
let audioCtx = null;
let audioOn = false;
let masterGain = null;
let streamGain = null;
let mistGain = null;
let xiaoGain = null;
let xiaoLPF = null;
let windGain = null;
let summitGain = null;
let summitBuf = null;
let summitSrc = null;
let bellBuf = null;
let lastChimeTerrace = 0;
let midTracksRequested = false;
let summitTrackRequested = false;
let midDeferTimer = 0;
let summitDeferTimer = 0;
let lastEpilogueAudioFrac = 0;

function maybeStartSummitTrack() {
  if (!audioCtx || !summitBuf || !summitGain || summitSrc) return;
  try {
    const s = audioCtx.createBufferSource();
    s.buffer = summitBuf;
    s.loop = true;
    s.connect(summitGain);
    s.start(0);
    summitSrc = s;
  } catch (_) {}
}

function stopSummitTrack() {
  if (!summitSrc) return;
  const old = summitSrc;
  summitSrc = null;
  setTimeout(() => {
    try { old.stop(); } catch (_) {}
    try { old.disconnect(); } catch (_) {}
  }, 950);
}

function ensureMidTracks() {
  if (!audioCtx || !masterGain || midTracksRequested) return;
  midTracksRequested = true;
  if (midDeferTimer) { clearTimeout(midDeferTimer); midDeferTimer = 0; }

  // Act 2 Zixiao -> Act 3 Nanyan & Act 5 Epilogue: Meditation Impromptu 02 (Kevin MacLeod, CC BY 4.0)
  fetch('/soundtrack/oss_act23_meditation02.mp3?v=1')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b || !audioCtx || !masterGain || xiaoGain) return;
      const s = audioCtx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      xiaoLPF = audioCtx.createBiquadFilter();
      xiaoLPF.type = 'lowpass';
      xiaoLPF.frequency.value = 9500;
      xiaoGain = audioCtx.createGain();
      xiaoGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      s.connect(xiaoLPF);
      xiaoLPF.connect(xiaoGain);
      xiaoGain.connect(masterGain);
      s.start(0);
      if (inEpilogue) updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
    })
    .catch(() => {});

  // Act 3 Nanyan & Three-Heaven-Gates real pine wind
  fetch('/opening_candidates/audio_lite/wind_lite.mp3')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b || !audioCtx || !masterGain || windGain) return;
      const s = audioCtx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      windGain = audioCtx.createGain();
      windGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      s.connect(windGain);
      windGain.connect(masterGain);
      s.start(0);
    })
    .catch(() => {});
}

function ensureSummitTrack() {
  if (!audioCtx || !masterGain || summitTrackRequested) return;
  summitTrackRequested = true;
  if (summitDeferTimer) { clearTimeout(summitDeferTimer); summitDeferTimer = 0; }

  // Act 4 1612m Golden Summit: Water Lily (Kevin MacLeod, CC BY 4.0 — poetic warm piano & soft strings!)
  fetch('/soundtrack/oss_act4_waterlily.mp3?v=1')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b || !audioCtx || !masterGain) return;
      summitBuf = b;
      if (!summitGain) {
        summitGain = audioCtx.createGain();
        summitGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        summitGain.connect(masterGain);
      }
      if (currentP >= 0.75 && !inEpilogue) {
        maybeStartSummitTrack();
      }
    })
    .catch(() => {});
}

function updateEpilogueAudio(frac) {
  lastEpilogueAudioFrac = frac;
  if (!audioCtx || !audioOn) return;
  const now = audioCtx.currentTime;
  if (frac > 0.02) {
    // Whisper-light museum reading lounge (Meditation Impromptu 02, or gentle Ripples fallback while loading)
    ensureMidTracks();
    const epiVol = 0.28 * Math.min(1, frac * 1.15);
    if (xiaoGain) {
      xiaoGain.gain.setTargetAtTime(epiVol, now, 0.55);
      if (mistGain) mistGain.gain.setTargetAtTime(0.0005, now, 0.50);
    } else if (mistGain) {
      mistGain.gain.setTargetAtTime(epiVol * 0.85, now, 0.55);
    }
    if (summitGain) summitGain.gain.setTargetAtTime(0.0005, now, 0.55);
    if (windGain) windGain.gain.setTargetAtTime(0.0005, now, 0.45);
    if (streamGain) streamGain.gain.setTargetAtTime(0.0005, now, 0.45);
  }
}

async function initAudio({ fadeSec = 1.6, playEntryBell = true } = {}) {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    audioOn = true;
    masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
    masterGain.gain.setTargetAtTime(0.62, audioCtx.currentTime, Math.max(0.25, fadeSec * 0.35));
    syncAudioUI();
    if (currentP >= 0.28) ensureMidTracks();
    if (currentP >= 0.62) ensureSummitTrack();
    if (inEpilogue) updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  masterGain.gain.exponentialRampToValueAtTime(0.62, audioCtx.currentTime + Math.max(0.4, fadeSec));
  masterGain.connect(audioCtx.destination);
  audioOn = true;
  syncAudioUI();

  // Priority 1A: Ripples (Kevin MacLeod, CC BY 4.0) — sparse Eastern koto/guzheng for Act 1 Mirror Pool!
  fetch('/soundtrack/oss_act1_ripples.mp3?v=1')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b || !audioCtx || !masterGain || mistGain) return;
      const s = audioCtx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      mistGain = audioCtx.createGain();
      const initMist = inEpilogue ? 0.22 : (currentP < 0.45 ? 0.56 : 0.001);
      mistGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      mistGain.gain.setTargetAtTime(initMist, audioCtx.currentTime, 0.65);
      s.connect(mistGain);
      mistGain.connect(masterGain);
      s.start(0);
    })
    .catch(() => {});

  // Priority 1B: Real mountain stream (already browser-cached from prologue, whisper-soft)
  fetch('/opening_candidates/audio_lite/stream_lite.mp3')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b || !audioCtx || !masterGain || streamGain) return;
      const s = audioCtx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const lpf = audioCtx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 2400;
      streamGain = audioCtx.createGain();
      streamGain.gain.setValueAtTime(inEpilogue ? 0.0005 : 0.08, audioCtx.currentTime);
      s.connect(lpf);
      lpf.connect(streamGain);
      streamGain.connect(masterGain);
      s.start(0);
    })
    .catch(() => {});

  // Priority 1C: Delicate crystal chime accent
  fetch('/opening_candidates/audio_lite/bell_lite.mp3')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((arr) => (arr && audioCtx ? audioCtx.decodeAudioData(arr) : null))
    .then((b) => {
      if (!b) return;
      bellBuf = b;
      if (playEntryBell) playChime(0.14, 1.12);
    })
    .catch(() => {});

  // Staged deferred preloading for Acts 2–4 (zero network contention on Act 1 reveal!)
  if (currentP >= 0.28) {
    ensureMidTracks();
  } else {
    midDeferTimer = setTimeout(() => { midDeferTimer = 0; ensureMidTracks(); }, 1500);
  }
  if (currentP >= 0.62) {
    ensureSummitTrack();
  } else {
    summitDeferTimer = setTimeout(() => { summitDeferTimer = 0; ensureSummitTrack(); }, 3200);
  }
}

function playChime(vol = 0.22, rate = 1.08) {
  if (!audioCtx || !audioOn || !bellBuf) return;
  try {
    const s = audioCtx.createBufferSource();
    s.buffer = bellBuf;
    s.playbackRate.value = Math.max(0.95, rate);
    const g = audioCtx.createGain(); g.gain.value = vol * 0.68;
    s.connect(g); g.connect(masterGain);
    s.start(0);
  } catch (_) {}
}

// Pure procedural Web Audio D-Pentatonic Daoist Water-Drop & Guqin Harmonic (D-E-G-A-B · 与全站配乐同调!)
const PENTATONIC_HZ = [587.33, 659.25, 783.99, 880.00, 987.77, 1174.66];
function playWaterDropChime(wx, wz) {
  if (!audioCtx || !audioOn) return;
  try {
    const now = audioCtx.currentTime;
    const idx = Math.abs(Math.floor((wx + wz) * 0.75)) % PENTATONIC_HZ.length;
    const baseHz = PENTATONIC_HZ[idx];

    // 1. Liquid water-droplet upward pitch-blip (48ms, soft museum blend)
    const dropOsc = audioCtx.createOscillator();
    const dropGain = audioCtx.createGain();
    dropOsc.type = 'sine';
    dropOsc.frequency.setValueAtTime(baseHz * 0.74, now);
    dropOsc.frequency.exponentialRampToValueAtTime(baseHz * 1.22, now + 0.048);
    dropGain.gain.setValueAtTime(0.0001, now);
    dropGain.gain.exponentialRampToValueAtTime(0.095, now + 0.008);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    dropOsc.connect(dropGain);
    dropGain.connect(masterGain);
    dropOsc.start(now);
    dropOsc.stop(now + 0.16);

    // 2. Shimmering Guqin-harmonic overtone resonance (1.65s warm tail)
    const bellOsc = audioCtx.createOscillator();
    const bellGain = audioCtx.createGain();
    bellOsc.type = 'triangle';
    bellOsc.frequency.setValueAtTime(baseHz, now + 0.015);
    bellGain.gain.setValueAtTime(0.0001, now + 0.015);
    bellGain.gain.exponentialRampToValueAtTime(0.055, now + 0.048);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
    bellOsc.connect(bellGain);
    bellGain.connect(masterGain);
    bellOsc.start(now + 0.015);
    bellOsc.stop(now + 1.70);
  } catch (_) {}
}

const audioBtn = document.getElementById('audioBtn');
const audioTxt = document.getElementById('audioTxt');
function syncAudioUI() {
  audioBtn.classList.toggle('on', audioOn);
  audioTxt.textContent = audioOn ? '海拔声景已开' : '开启山涧声景';
  const epiAudioBtn = document.getElementById('epiAudioBtn');
  if (epiAudioBtn) {
    epiAudioBtn.textContent = audioOn ? '声景 · 开' : '声景 · 静';
    epiAudioBtn.classList.toggle('is-on', audioOn);
  }
}
audioBtn.addEventListener('click', () => {
  if (interludeActive && interlude) {
    preferredSound = !preferredSound;
    interlude.setSound(preferredSound);
    return;
  }
  if (!audioCtx) {
    preferredSound = true;
    initAudio();
    return;
  }
  audioOn = !audioOn;
  preferredSound = audioOn;
  masterGain.gain.setTargetAtTime(audioOn ? 0.62 : 0.0001, audioCtx.currentTime, 0.25);
  syncAudioUI();
});

/* ============================================================================
   11. GSAP SCROLLTRIGGER + SLOW-DAMPED MOTION ENGINE (DAMP 4.6, ZERO BOUNCE!)
   ============================================================================ */
let entered = false;
let targetP = 0.0;
let currentP = 0.0;
let prevP = 0.0;
let inspecting = null; // { camPos, lookPos, kind, win }
let portalZooming = false;
let portalTween = null;
let portalProgress = 0.0;
let entryGlideTween = null;
let entryRippleTimer = 0;
let interludeActive = false;
let glPaused = false;
let epiloguePaused = false;
let inEpilogue = false;
let preferredSound = true;
let revealed3DForRun = false;

// Silent per-window & per-stage dwell tracker for 「武当云海时辰帖」 personal behavior memory
const dwellByWindow = Object.create(null);
const dwellByStage = Object.create(null);
let lastKnownAlt = 240;

const SHICHEN_STOPS = [
  ...WINDOWS.map((w) => ({
    id: w.id,
    title: w.title,
    altitudeM: w.altitudeM,
    actId: w.actId,
    motifId: w.motifId
  })),
  { id: 'twelve_beams', title: TWELVE_BEAMS_INFO.title, altitudeM: 720, actId: 'act1', motifId: 'taizipo_redwall' },
  { id: DRAGON_INFO.id, title: DRAGON_INFO.title, altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: GOLDEN_HALL_INFO.id, title: GOLDEN_HALL_INFO.title, altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' }
];

function getBehaviorStats() {
  let topArtworkId = null;
  let topSec = 0;
  for (const [wid, sec] of Object.entries(dwellByWindow)) {
    if (sec > topSec) {
      topSec = sec;
      topArtworkId = wid;
    }
  }
  return {
    topArtworkId: topSec > 0.6 ? topArtworkId : null,
    topStopId: topSec > 0.6 ? topArtworkId : null,
    dwellByWindow: { ...dwellByWindow },
    dwellByStage: { ...dwellByStage },
    currentAlt: lastKnownAlt,
    stops: SHICHEN_STOPS
  };
}
const mouseNdc = new THREE.Vector2(0, 0);
const mouseSmooth = new THREE.Vector2(0, 0);
const cursorWorld = new THREE.Vector3(999, 0, 999);
let pointerDown = { x: 0, y: 0 };
let hoveredObj = null;
let lastRippleTs = -10;
let lastWakeTs = -10;

const camCurPos = new THREE.Vector3(0, 1.42, 5.4);
const camCurLook = new THREE.Vector3(0.0, 1.72, -26.0);
const raycaster = new THREE.Raycaster();

function sampleRoute(p) {
  const pc = THREE.MathUtils.clamp(p, 0, 1);
  let i = 0;
  while (i < CAMERA_ROUTE.length - 2 && CAMERA_ROUTE[i + 1].p < pc) i++;
  const a = CAMERA_ROUTE[i], b = CAMERA_ROUTE[i + 1];
  const span = Math.max(1e-5, b.p - a.p);
  const u = THREE.MathUtils.clamp((pc - a.p) / span, 0, 1);
  // Smooth Hermite S-curve between stops (zero overshoot!)
  const s = u * u * (3 - 2 * u);
  return {
    pos: new THREE.Vector3(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], s),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], s),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], s)
    ),
    look: new THREE.Vector3(
      THREE.MathUtils.lerp(a.look[0], b.look[0], s),
      THREE.MathUtils.lerp(a.look[1], b.look[1], s),
      THREE.MathUtils.lerp(a.look[2], b.look[2], s)
    ),
    alt: Math.round(THREE.MathUtils.lerp(a.alt, b.alt, s))
  };
}

const trackEl = document.getElementById('openingTrack');
const epilogueSectionEl = document.getElementById('epilogueSection');
let isVirtualScrollSync = false;
let lastProgrammaticScrollY = -9999;
let scrollProgressTween = null;

function setProgrammaticScrollY(y) {
  const clampedY = Math.max(0, Math.round(y));
  lastProgrammaticScrollY = clampedY;
  isVirtualScrollSync = true;
  window.scrollTo(0, clampedY);
  requestAnimationFrame(() => { isVirtualScrollSync = false; });
}

function getTrackMaxScroll() {
  return Math.max(1, trackEl.offsetHeight - window.innerHeight);
}

function clear3DHoverChrome() {
  hoveredObj = null;
  const pill = document.getElementById('hoverPill');
  if (pill) pill.classList.remove('show');
  if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'default';
  const cur = document.getElementById('baguaCursor');
  if (cur) cur.classList.remove('is-hot', 'visible');
}

function syncEpilogueScrollState() {
  if (!entered || interludeActive || portalZooming) return;
  const maxS = getTrackMaxScroll();
  const sy = window.scrollY || window.pageYOffset || 0;
  const over = sy - maxS;
  if (over > 4) {
    const frac = THREE.MathUtils.clamp(over / Math.max(1, window.innerHeight * 0.64), 0, 1);
    const nextInEpi = frac > 0.08;
    inEpilogue = nextInEpi;
    epiloguePaused = frac >= 0.94;
    if (nextInEpi) {
      document.body.classList.add('in-epilogue');
      clear3DHoverChrome();
      bgVisible = false;
    } else {
      document.body.classList.remove('in-epilogue');
    }
    stageEl.style.opacity = (1.0 - frac).toFixed(3);
    stageEl.style.pointerEvents = frac > 0.08 ? 'none' : '';
    const hideHud = frac > 0.08;
    if (altRulerEl) altRulerEl.style.opacity = hideHud ? '0' : '';
    if (stageCaption) stageCaption.style.opacity = hideHud ? '0' : '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = hideHud ? '0' : '';
    if (scrollCue && hideHud) scrollCue.classList.remove('show');
    if (epilogue) epilogue.setSummitTriggerVisible(false);
    updateEpilogueAudio(frac);
  } else if (inEpilogue || epiloguePaused || stageEl.style.opacity !== '' || document.body.classList.contains('in-epilogue')) {
    inEpilogue = false;
    epiloguePaused = false;
    updateEpilogueAudio(0);
    document.body.classList.remove('in-epilogue');
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
  }
}

window.addEventListener('scroll', syncEpilogueScrollState, { passive: true });

ScrollTrigger.create({
  trigger: trackEl,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    if (!entered || isVirtualScrollSync || scrollProgressTween) return;
    const curSy = Math.round(window.scrollY || window.pageYOffset || 0);
    if (Math.abs(curSy - lastProgrammaticScrollY) <= 6) return;
    targetP = self.progress;
    wakeAltRuler();
    syncEpilogueScrollState();
  }
});

function cancelEntryGlide() {
  if (entryGlideTween) {
    entryGlideTween.kill();
    entryGlideTween = null;
  }
  if (scrollProgressTween) {
    scrollProgressTween.kill();
    scrollProgressTween = null;
  }
  if (entryRippleTimer) {
    clearTimeout(entryRippleTimer);
    entryRippleTimer = 0;
  }
}

// Single-stage brisk & silky virtual wheel & touch scroll engine (yields cleanly to 2D Epilogue & Modals!)
let lastTouchY = null;
let wheelExitGuard = 0;
window.addEventListener('wheel', (e) => {
  if (!entered || interludeActive || portalZooming) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  const maxS = getTrackMaxScroll();
  const sy = window.scrollY || window.pageYOffset || 0;
  if (sy > maxS + 4) return;
  cancelEntryGlide();
  if (inspecting) {
    e.preventDefault();
    if (performance.now() - wheelExitGuard > 450 && Math.abs(e.deltaY) > 12) {
      closeDrawer();
    }
    return;
  }
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 34;
  else if (e.deltaMode === 2) dy *= 480;
  // Seamlessly hand off to native scroll into Act 5 2D Epilogue when at the summit end!
  if (targetP >= 0.996 && dy > 0 && epilogueSectionEl) return;
  e.preventDefault();
  dy = THREE.MathUtils.clamp(dy, -360, 360);
  targetP = THREE.MathUtils.clamp(targetP + dy * 0.00046, 0, 1);
  wakeAltRuler();
}, { passive: false });

window.addEventListener('touchstart', (e) => {
  if (!entered || interludeActive || portalZooming || inspecting || e.touches.length !== 1) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if ((window.scrollY || window.pageYOffset || 0) > getTrackMaxScroll() + 4) return;
  cancelEntryGlide();
  lastTouchY = e.touches[0].clientY;
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (lastTouchY === null || !entered || interludeActive || portalZooming || inspecting || e.touches.length !== 1) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if ((window.scrollY || window.pageYOffset || 0) > getTrackMaxScroll() + 4) { lastTouchY = null; return; }
  const y = e.touches[0].clientY;
  const dy = lastTouchY - y;
  lastTouchY = y;
  if (targetP >= 0.996 && dy > 0 && epilogueSectionEl) { lastTouchY = null; return; }
  targetP = THREE.MathUtils.clamp(targetP + dy * 0.0011, 0, 1);
  wakeAltRuler();
}, { passive: true });
window.addEventListener('touchend', () => { lastTouchY = null; }, { passive: true });

function restore3DFromEpilogue(p = 0.88) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  inEpilogue = false;
  epiloguePaused = false;
  document.body.classList.remove('in-epilogue');
  clear3DHoverChrome();
  stageEl.style.opacity = '';
  stageEl.style.pointerEvents = '';
  if (altRulerEl) altRulerEl.style.opacity = '';
  if (stageCaption) stageCaption.style.opacity = '';
  if (floatLabelsEl) floatLabelsEl.style.opacity = '';
  const maxS = getTrackMaxScroll();
  isVirtualScrollSync = true;
  window.scrollTo({ top: clamped * maxS, behavior: prefersReduced ? 'auto' : 'smooth' });
  setTimeout(() => { isVirtualScrollSync = false; }, 650);
  targetP = clamped;
  currentP = clamped;
  const s = sampleRoute(clamped);
  camCurPos.copy(s.pos);
  camCurLook.copy(s.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);
  setActiveTerrace(getActiveTerraceIdx(camera.position.z));
  updateStageUI(clamped, s.alt);
  wakeAltRuler();
}

function skipInterludeImmediate() {
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
    portalZooming = false;
  }
  if (interludeActive) {
    interlude.skip();
  } else {
    reveal3DTerrace1({ glide: false });
    document.body.classList.remove('interlude-active');
    document.getElementById('altRuler').classList.add('visible');
    document.getElementById('stageCaption').classList.add('visible');
    document.getElementById('scrollCue').classList.add('show');
    if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
  }
}

function scrollToEpilogue(instant = false) {
  if (portalZooming || interludeActive) {
    skipInterludeImmediate();
  }
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  closeDrawer();
  clear3DHoverChrome();
  bgVisible = false;
  targetP = 1.0;
  currentP = 1.0;
  ScrollTrigger.refresh();
  const maxS = getTrackMaxScroll();
  if (epilogueSectionEl) {
    const destY = epilogueSectionEl.offsetTop;
    if (instant || prefersReduced) {
      isVirtualScrollSync = true;
      window.scrollTo(0, destY);
      isVirtualScrollSync = false;
      syncEpilogueScrollState();
    } else {
      // Pre-position right at the bottom border of the 1120vh track if far above so smooth glide lands briskly!
      if ((window.scrollY || 0) < maxS - 180) {
        isVirtualScrollSync = true;
        window.scrollTo(0, maxS);
        isVirtualScrollSync = false;
      }
      if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
        epilogue.scrollToEpilogue();
      } else {
        epilogueSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  } else if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
    epilogue.scrollToEpilogue();
  }
}

function captureLive3DSnapshot() {
  try {
    renderOne3DFrame();
    const glCanvas = renderer.domElement;
    if (!glCanvas || !glCanvas.width || !glCanvas.height) return null;
    const snap = document.createElement('canvas');
    snap.width = glCanvas.width;
    snap.height = glCanvas.height;
    const sctx = snap.getContext('2d');
    sctx.drawImage(glCanvas, 0, 0);
    return snap;
  } catch (_) {
    return null;
  }
}

const epilogue = initV7Epilogue({
  onReturnTo3D: () => restore3DFromEpilogue(0.88),
  onReturnToGate: () => restore3DFromEpilogue(0.13),
  onToggleAudio: () => { audioBtn.click(); return audioOn; },
  onPlayBell: () => playChime(0.48, 0.78),
  getBehaviorStats,
  captureLive3DSnapshot
});

function scrollToProgress(p, dur = 1.45) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  if (inEpilogue || epiloguePaused || (window.scrollY || 0) > getTrackMaxScroll() + 4 || document.body.classList.contains('in-epilogue')) {
    inEpilogue = false;
    epiloguePaused = false;
    document.body.classList.remove('in-epilogue');
    clear3DHoverChrome();
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
    isVirtualScrollSync = true;
    window.scrollTo(0, THREE.MathUtils.clamp(p, 0, 1) * getTrackMaxScroll());
    isVirtualScrollSync = false;
  }
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  wakeAltRuler();
  if (prefersReduced) {
    targetP = clamped;
    currentP = clamped;
    return;
  }
  const obj = { v: targetP };
  scrollProgressTween = gsap.to(obj, {
    v: clamped,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => { targetP = obj.v; },
    onComplete: () => { scrollProgressTween = null; }
  });
}

function renderOne3DFrame() {
  if (cinePass) composer.render();
  else renderer.render(scene, camera);
}

function reveal3DTerrace1({ glide = true } = {}) {
  if (revealed3DForRun) return;
  revealed3DForRun = true;
  cancelEntryGlide();
  glPaused = false;
  entered = true;
  document.body.classList.remove('locked');
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
  gateLayer.style.opacity = '0';

  ScrollTrigger.refresh();
  const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight);
  const useGlide = glide && !prefersReduced;
  const pStart = useGlide ? 0.09 : 0.13;
  const pEnd = 0.13;

  isVirtualScrollSync = true;
  window.scrollTo(0, pStart * maxScroll);
  requestAnimationFrame(() => { isVirtualScrollSync = false; });

  targetP = pStart;
  currentP = pStart;
  prevP = pStart;

  const s0 = sampleRoute(pStart);
  camCurPos.copy(s0.pos);
  camCurLook.copy(s0.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);

  // Guarantee ONLY Terrace 1 Nine-Bend Red Wall mirror pool is active underneath the dissolve!
  setActiveTerrace(1);

  // Drop first gentle welcome water ripple on Terrace 1 mirror pool as the celadon mist parts!
  const nowSec = timer.getElapsed();
  triggerRipple(mirrorTerrace1, 0.0, -9.5, 0.72, nowSec);

  updateStageUI(pStart, s0.alt);
  renderOne3DFrame();

  // Monet-100-style 2.6s silky forward water-glide arrival (p = 0.14 -> 0.25; yields instantly on user scroll/touch!)
  if (useGlide) {
    const glideObj = { p: pStart };
    entryGlideTween = gsap.to(glideObj, {
      p: pEnd,
      duration: 2.6,
      ease: 'power2.out',
      onUpdate: () => {
        targetP = glideObj.p;
      },
      onComplete: () => {
        entryGlideTween = null;
      }
    });
    entryRippleTimer = setTimeout(() => {
      entryRippleTimer = 0;
      if (!interludeActive && !glPaused) {
        triggerRipple(mirrorTerrace1, -0.35, -13.2, 0.54, timer.getElapsed());
      }
    }, 680);
  }
}

interlude = createWudangInterlude({
  frameCount: 360,
  frameUrl: (idx) => `/real_v7/prologue_mix/f${String(idx).padStart(3, '0')}.webp?v=3`,
  onReveal3D: () => {
    reveal3DTerrace1({ glide: true });
    // Advance 3D soundscape fade-in by 1.6s right as the interlude starts its 1.8s celadon dissolve (seamless audio crossfade!)
    if (preferredSound) {
      initAudio({ fadeSec: 1.6, playEntryBell: false });
    }
  },
  onComplete: () => {
    reveal3DTerrace1({ glide: false });
    interludeActive = false;
    portalZooming = false;
    glPaused = false;
    document.body.classList.remove('interlude-active');
    document.getElementById('altRuler').classList.add('visible');
    document.getElementById('stageCaption').classList.add('visible');
    document.getElementById('scrollCue').classList.add('show');
    if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
    // Ensure audio state stays synced cleanly (no jarring re-chime if already crossfading from onReveal3D!)
    if (preferredSound) {
      initAudio({ fadeSec: 1.2, playEntryBell: false });
    } else {
      audioOn = false;
      if (audioCtx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.2);
      }
      syncAudioUI();
    }
  },
  onSoundChange: (on) => {
    preferredSound = !!on;
    audioOn = !!on;
    syncAudioUI();
  }
});

// Immediately start head-first continuous preload (f000..f047 + pre-decoded bitmaps) at startup!
pass1Preloaded = true;
interlude.preloadPass1();
if (assetsReady) {
  triggerSilentPreloadAndCompile();
}

function startPortalToInterlude({ withSound = true, instant = false } = {}) {
  if (interludeActive) return;
  if (portalZooming && !instant) return;
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
  }
  cancelEntryGlide();
  if (!heroReady) completeHeroPreloader();
  closeDrawer();

  preferredSound = !!withSound;
  revealed3DForRun = false;
  // Immediately pause 3D WebGL BEFORE portal zoom so the 1.45s CSS zoom & interlude launch have 100% GPU headroom!
  glPaused = true;
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');

  if (instant) {
    portalZooming = false;
    portalProgress = 1.0;
    gateLayer.style.opacity = '0';
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    interludeActive = true;
    document.body.classList.add('interlude-active');
    interlude.play({ withSound: preferredSound });
    return;
  }

  // Stage 2: Butter-smooth 1.45s Ming 「治世玄岳」 Portal Zoom (scale 1.0 -> 2.35) -> launches WudangInterlude at 55%!
  portalZooming = true;
  portalProgress = 0.0;
  let kickedInterlude = false;
  const dur = prefersReduced ? 0.20 : 1.45;
  const zoomState = { t: 0 };
  gateArchWrap.style.transformOrigin = '50% 62%';

  portalTween = gsap.to(zoomState, {
    t: 1,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => {
      const u = zoomState.t;
      portalProgress = u;
      const archScale = 1.0 + u * 1.35; // 1.0 -> 2.35 straight through the Ming stone archway!
      const archY = u * 44;
      gateArchWrap.style.transform = `translate3d(0px, ${archY.toFixed(1)}px, 0) scale(${archScale.toFixed(4)})`;
      gatePeaks.style.transform = `translate3d(0px, ${(u * 12).toFixed(1)}px, 0) scale(${(1.0 + u * 0.42).toFixed(4)})`;
      gateCloudBand.style.transform = `translate3d(0px, ${(u * 68).toFixed(1)}px, 0) scale(${(1.0 + u * 0.28).toFixed(4)})`;
      gateLayer.style.opacity = (1.0 - THREE.MathUtils.smoothstep(u, 0.46, 0.92)).toFixed(3);

      // Soft warm mist veil swelling cleanly across the 55% interlude handoff
      if (portalFlashVeilEl) {
        const swell = THREE.MathUtils.smoothstep(u, 0.24, 0.60) * (1.0 - THREE.MathUtils.smoothstep(u, 0.72, 1.0));
        portalFlashVeilEl.style.opacity = (swell * 0.86).toFixed(3);
      }

      // Launch WudangInterlude smoothly at 55% of the 1.45s portal zoom
      if (!kickedInterlude && u >= 0.55) {
        kickedInterlude = true;
        interludeActive = true;
        document.body.classList.add('interlude-active');
        interlude.play({ withSound: preferredSound });
      }
    },
    onComplete: () => {
      portalZooming = false;
      portalTween = null;
      gateLayer.style.opacity = '0';
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (!kickedInterlude) {
        interludeActive = true;
        document.body.classList.add('interlude-active');
        interlude.play({ withSound: preferredSound });
      }
      if (interludeActive) glPaused = true;
    }
  });
}

function replayInterlude() {
  if (interludeActive || portalZooming) return;
  closeDrawer();
  revealed3DForRun = false;
  // Quietly fade out 3D scene audio so WudangInterlude's 6-track soundscape plays cleanly
  if (audioCtx && masterGain) {
    masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.22);
  }
  interludeActive = true;
  glPaused = true;
  document.body.classList.add('interlude-active');
  interlude.play({ withSound: preferredSound });
}

function enterExperience(autoGlide = true) {
  if (!heroReady) completeHeroPreloader();
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
  }
  cancelEntryGlide();
  portalZooming = false;
  if (interludeActive) {
    interlude.skip();
    return;
  }
  if (entered) return;
  entered = true;
  glPaused = false;
  document.body.classList.remove('locked');
  document.body.classList.remove('interlude-active');
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
  document.getElementById('altRuler').classList.add('visible');
  document.getElementById('stageCaption').classList.add('visible');
  document.getElementById('scrollCue').classList.add('show');
  if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
  if (preferredSound) initAudio();
  ScrollTrigger.refresh();
  if (autoGlide) {
    scrollToProgress(0.16, 2.2);
  }
}

enterBtn.addEventListener('click', () => startPortalToInterlude({ withSound: true }));
if (enterMutedBtn) {
  enterMutedBtn.addEventListener('click', () => startPortalToInterlude({ withSound: false }));
}
if (replayIntroBtn) {
  replayIntroBtn.addEventListener('click', () => replayInterlude());
}

// Right-side Altitude Ruler direct jumps (all 7 stops: 0.00 -> 1.00 Act 5 Epilogue!)
document.querySelectorAll('.alt-stop[data-p]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (inspecting) closeDrawer();
    const p = parseFloat(btn.dataset.p || '0');
    if (p >= 0.995 && epilogueSectionEl) {
      scrollToEpilogue(false);
    } else {
      scrollToProgress(p, 1.8);
    }
  });
});

/* ============================================================================
   12. INTERACTION: RAYCASTER HOVER & MONET-GRADE MUSEUM-CINEMA INSPECTION STAGE
   ============================================================================ */
const hoverPill = document.getElementById('hoverPill');
const hoverTitle = document.getElementById('hoverTitle');
const hoverSub = document.getElementById('hoverSub');
const inspectStage = document.getElementById('inspectStage');
const insPrevBtn = document.getElementById('insPrevBtn');
const insNextBtn = document.getElementById('insNextBtn');
const insRepaintBtn = document.getElementById('insRepaintBtn');
const insExplodeBtn = document.getElementById('insExplodeBtn');
let focusMixGlobal = 0.0;
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpTargetQuat = new THREE.Quaternion();

function populateInspectStage(info, { kind, winIdx = -1 }) {
  const parts = info.title.split('·').map(s => s.trim());
  const sealMap = { artifact: '构', dragon: '香', golden_hall: '鼎', window: '赏' };
  const idxLabelMap = {
    artifact: '明代木构细赏',
    dragon: '绝壁石雕圣迹',
    golden_hall: '铜铸鎏金太和殿',
    window: '武当实景鉴赏'
  };
  const idxNumMap = {
    artifact: '3D · 榫卯',
    dragon: '实景 · 龙头香',
    golden_hall: '环幕 · 天柱金殿',
    window: `${String(winIdx + 1).padStart(2, '0')} / ${String(WINDOWS.length).padStart(2, '0')}`
  };
  const hintMap = {
    artifact: '点击下方可动态拆解十二道交错榫卯<br />轻滚滚轮或按 ESC 返回云道',
    dragon: '已为你引燃绝壁青烟，近赏明代悬崖雕龙石梁<br />轻滚滚轮或按 ESC 返回云道',
    golden_hall: '近观永乐铜铸鎏金重檐庑殿与破晓云海<br />轻滚滚轮或按 ESC 返回云道',
    window: '移动八卦光标可微倾画框并流光细察<br />左右键切换画窗 · 轻滚或 ESC 返回'
  };

  document.getElementById('insSeal').textContent = sealMap[kind] || '赏';
  document.getElementById('insTag').textContent = info.tag;
  document.getElementById('insTitle').textContent = parts.length > 1 ? `${parts[0]}\n${parts[1]}` : info.title;
  document.getElementById('insSub').textContent = info.sub;
  document.getElementById('insQuote').textContent = `“${info.quote}”`;
  document.getElementById('insMeta').textContent = info.meta;
  document.getElementById('insIndexLabel').textContent = idxLabelMap[kind] || '武当实景鉴赏';
  document.getElementById('insIndexNum').textContent = idxNumMap[kind] || `${String(winIdx + 1).padStart(2, '0')} / ${String(WINDOWS.length).padStart(2, '0')}`;
  document.getElementById('insHint').innerHTML = hintMap[kind] || hintMap.window;

  insPrevBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insNextBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insRepaintBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insExplodeBtn.style.display = kind === 'artifact' ? 'inline-flex' : 'none';

  document.body.classList.add('inspecting');
  inspectStage.classList.add('open');
  inspectStage.setAttribute('aria-hidden', 'false');
}

function inspectWindow(win, { replayInk = true } = {}) {
  const winIdx = windowEntries.findIndex(e => e.win.id === win.id);
  if (winIdx === -1) return;
  const entry = windowEntries[winIdx];

  // Golden-ratio museum framing (painting occupies ~42% center width -> generous margin from both left title & right notes!)
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(38.0 * 0.5));
  const isWide = window.innerWidth > 820;
  const wFrac = isWide ? 0.39 : 0.78;
  const hFrac = isWide ? 0.54 : 0.42;
  const maxCorridorDist = Math.abs(entry.normal.z) > 0.7 ? 9.4 : 7.35;
  const dist = Math.min(
    maxCorridorDist,
    Math.max(win.h / (2 * tanHalf * hFrac), win.w / (2 * tanHalf * camera.aspect * wFrac))
  );
  // Subtle forward lift of the painting off the wall (+0.36m) is accounted for in look/camera!
  const focusCenter = entry.basePos.clone().addScaledVector(entry.normal, 0.36);

  // Keep corridor scroll synced cleanly if switching across paintings/terraces
  if (typeof win.stopP === 'number') {
    targetP = win.stopP;
    currentP = win.stopP;
  }
  if (replayInk) {
    entry.animVal = 0.0; // Triggers live 「白描墨稿 -> 青绿丹青 -> 真实武当」 2.8s reveal!
  }
  wheelExitGuard = performance.now();
  inspecting = {
    kind: 'window',
    win,
    entry,
    winIdx,
    camPos: focusCenter.clone().addScaledVector(entry.normal, dist),
    lookPos: focusCenter.clone()
  };
  populateInspectStage(win, { kind: 'window', winIdx });
  hoverPill.classList.remove('show');
  playChime(0.28, 1.15);
}

function inspectArtifact() {
  const c = artifactGroup.position.clone();
  wheelExitGuard = performance.now();
  inspecting = {
    kind: 'artifact',
    camPos: new THREE.Vector3(c.x + 2.55, c.y + 1.05, c.z + 2.95),
    lookPos: new THREE.Vector3(c.x, c.y + 0.72, c.z)
  };
  populateInspectStage(TWELVE_BEAMS_INFO, { kind: 'artifact' });
  hoverPill.classList.remove('show');
  playChime(0.32, 1.28);
}

function inspectDragon() {
  const grp = acts34 && acts34.dragonArtifactGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(-3.35, TERRACE3_Y + 2.22, -144.5);
  const fwd = grp
    ? new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion).normalize()
    : new THREE.Vector3(0.53, 0, 0.85);
  wheelExitGuard = performance.now();
  targetP = 0.685;
  currentP = 0.685;
  inspecting = {
    kind: 'dragon',
    camPos: c.clone().addScaledVector(fwd, 4.6).add(new THREE.Vector3(0, 0.12, 0)),
    lookPos: c.clone()
  };
  if (acts34 && typeof acts34.triggerDragonIncense === 'function') {
    acts34.triggerDragonIncense();
  }
  populateInspectStage(DRAGON_INFO, { kind: 'dragon' });
  hoverPill.classList.remove('show');
  playChime(0.38, 0.92);
}

function inspectGoldenHall() {
  const grp = acts34 && acts34.goldenHallGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(0, TERRACE4_Y, -229.2);
  wheelExitGuard = performance.now();
  targetP = 0.90;
  currentP = 0.90;
  inspecting = {
    kind: 'golden_hall',
    camPos: new THREE.Vector3(c.x, c.y + 4.55, c.z + 19.5),
    lookPos: new THREE.Vector3(c.x, c.y + 4.65, c.z)
  };
  populateInspectStage(GOLDEN_HALL_INFO, { kind: 'golden_hall' });
  hoverPill.classList.remove('show');
  playChime(0.46, 0.74);
}

function closeDrawer() {
  inspecting = null;
  beamsExploded = false;
  document.body.classList.remove('inspecting');
  inspectStage.classList.remove('open');
  inspectStage.setAttribute('aria-hidden', 'true');
}

document.getElementById('insCloseBtn').addEventListener('click', closeDrawer);
insPrevBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window') return;
  const nextIdx = (inspecting.winIdx - 1 + WINDOWS.length) % WINDOWS.length;
  inspectWindow(WINDOWS[nextIdx], { replayInk: true });
});
insNextBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window') return;
  const nextIdx = (inspecting.winIdx + 1) % WINDOWS.length;
  inspectWindow(WINDOWS[nextIdx], { replayInk: true });
});
insRepaintBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window' || !inspecting.entry) return;
  inspecting.entry.animVal = 0.0;
  playChime(0.24, 1.24);
});
insExplodeBtn.addEventListener('click', () => {
  beamsExploded = !beamsExploded;
  playChime(0.24, beamsExploded ? 1.35 : 0.98);
});
document.getElementById('routeBtn').addEventListener('click', () => {
  if (epilogueSectionEl) scrollToEpilogue(false);
});

window.addEventListener('keydown', (e) => {
  if (interludeActive) return;
  if (e.key === 'Escape') {
    closeDrawer();
    if (epilogue && typeof epilogue.closeShichenModal === 'function') epilogue.closeShichenModal();
    return;
  }
  if (epilogue && epilogue.getState().modalOpen) return;
  if (inspecting && inspecting.kind === 'window') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      inspectWindow(WINDOWS[(inspecting.winIdx + 1) % WINDOWS.length], { replayInk: true });
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      inspectWindow(WINDOWS[(inspecting.winIdx - 1 + WINDOWS.length) % WINDOWS.length], { replayInk: true });
      return;
    }
  }
  if (!entered || portalZooming || inspecting || inEpilogue) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    targetP = THREE.MathUtils.clamp(targetP + (e.key === 'PageDown' ? 0.08 : 0.035), 0, 1);
    wakeAltRuler();
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    targetP = THREE.MathUtils.clamp(targetP - (e.key === 'PageUp' ? 0.08 : 0.035), 0, 1);
    wakeAltRuler();
  }
});

window.addEventListener('pointermove', (e) => {
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (!entered || interludeActive || portalZooming || inEpilogue) return;
  if (epilogue && epilogue.getState().modalOpen) return;

  raycaster.setFromCamera(mouseNdc, camera);
  const tIdx = getActiveTerraceIdx(camera.position.z);
  const activeMirror = getActiveMirrorByIdx(tIdx);
  const activeHit = hitPlanes[tIdx - 1];
  const wh = raycaster.intersectObject(activeHit);
  if (wh.length > 0) {
    cursorWorld.copy(wh[0].point);
    if (simTime - lastRippleTs > 0.18) {
      triggerRipple(activeMirror, cursorWorld.x, cursorWorld.z, 0.55, simTime);
      lastRippleTs = simTime;
    }
  }

  if (inspecting) {
    hoverPill.classList.remove('show');
    return;
  }
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0 && hits[0].distance < 48) {
    hoveredObj = hits[0].object;
    renderer.domElement.style.cursor = 'pointer';
    const k = hoveredObj.userData.kind;
    if (k === 'artifact') {
      hoverTitle.textContent = '一柱十二梁 · 3D 榫卯构件';
      hoverSub.textContent = '点击近观并拆解十二道榫卯横梁';
    } else if (k === 'dragon') {
      hoverTitle.textContent = '南岩绝壁 · 天下第一龙头香';
      hoverSub.textContent = '点击引香细赏明代实景画境';
    } else if (k === 'golden_hall') {
      hoverTitle.textContent = '天柱金顶 · 永乐铜铸太和殿';
      hoverSub.textContent = '点击细赏 360° 曲面实景环幕';
    } else if (hoveredObj.userData.win) {
      hoverTitle.textContent = hoveredObj.userData.win.title;
      hoverSub.textContent = '点击水墨细赏实拍与建筑解读';
    }
    hoverPill.style.left = `${e.clientX}px`;
    hoverPill.style.top = `${e.clientY}px`;
    hoverPill.classList.add('show');
  } else {
    hoveredObj = null;
    renderer.domElement.style.cursor = 'default';
    hoverPill.classList.remove('show');
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!entered || interludeActive || portalZooming || inEpilogue) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) return;
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNdc, camera);

  // Check painting / 3D artifact click first (only when not already inspecting!)
  if (!inspecting) {
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0 && hits[0].distance < 52) {
      const obj = hits[0].object;
      const k = obj.userData.kind;
      if (k === 'artifact') inspectArtifact();
      else if (k === 'dragon') inspectDragon();
      else if (k === 'golden_hall') inspectGoldenHall();
      else if (obj.userData.win) inspectWindow(obj.userData.win);
      return;
    }

    // Clicked open mirror water -> Trigger full 3D Taiji Ink-Gold Ripple + Rising Pearls + Pentatonic Chime!
    const tIdx = getActiveTerraceIdx(camera.position.z);
    const activeMirror = getActiveMirrorByIdx(tIdx);
    const activeHit = hitPlanes[tIdx - 1];
    const wh = raycaster.intersectObject(activeHit);
    if (wh.length > 0 && wh[0].distance < 65) {
      const pt = wh[0].point;
      let inWater = false;
      if (tIdx === 1) {
        const distPlinth = Math.hypot(pt.x - (-2.35), pt.z - (-43.2));
        inWater = (pt.x > -3.9 && pt.x < redWallInnerX(pt.z) - 0.25 && pt.z < 5.0 && pt.z > -49.5 && distPlinth > 1.05);
      } else if (tIdx === 2) inWater = (pt.x > -4.1 && pt.x < 4.1 && pt.z < -66.8 && pt.z > -100.6);
      else if (tIdx === 3) {
        const distDragon = Math.hypot(pt.x - (-3.35), pt.z - (-144.5));
        inWater = (pt.x > -4.4 && pt.x < 4.5 && pt.z < -121.6 && pt.z > -161.4 && distDragon > 1.25);
      } else {
        const distSummit = Math.hypot(pt.x, pt.z - (-206.0));
        inWater = (distSummit < 22.8 && pt.z < -184.6);
      }
      if (inWater) {
        spawnWaterClickFX(pt.x, activeMirror.yPos, pt.z, activeMirror, simTime, tIdx);
      }
    }
  } else {
    closeDrawer();
  }
});

/* ============================================================================
   13. UI SYNC, AUTO-FADE EDGE RULER, DAOIST BAGUA CURSOR, POETIC LIGHT-CURTAINS
   ============================================================================ */
const gateLayer = document.getElementById('gateLayer');
const gateArchWrap = document.getElementById('gateArchWrap');
const gatePeaks = document.getElementById('gatePeaks');
const gateCloudBand = document.getElementById('gateCloudBand');
const altRulerEl = document.getElementById('altRuler');
const altReadoutNum = document.getElementById('altReadoutNum');
const altReadoutPlace = document.getElementById('altReadoutPlace');
const altFill = document.getElementById('altFill');
const altStops = Array.from(document.querySelectorAll('.alt-stop[data-p]'));
const stageCaption = document.getElementById('stageCaption');
const scrollCue = document.getElementById('scrollCue');

// Auto-fade right Altitude Ruler (labels gracefully retract to thin hairline 1.9s after scrolling stops!)
let altWakeTimer = 0;
function wakeAltRuler() {
  if (!altRulerEl) return;
  altRulerEl.classList.add('awake');
  clearTimeout(altWakeTimer);
  altWakeTimer = setTimeout(() => {
    if (altRulerEl) altRulerEl.classList.remove('awake');
  }, 1900);
}

// Auto-fade bottom-left caption description after 4.2s so mirror water stays 100% unobstructed!
let capRestTimer = 0;
function wakeStageCaption() {
  if (!stageCaption) return;
  stageCaption.classList.remove('resting');
  clearTimeout(capRestTimer);
  capRestTimer = setTimeout(() => {
    if (stageCaption) stageCaption.classList.add('resting');
  }, 4200);
}

// Update 3D World-Space Calligraphic Light-Curtains (Monet-100 spatial reveal/dissolve + cursor UV lens + water reflection!)
function smooth01(val, edge0, edge1) {
  const x = THREE.MathUtils.clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

function update3DLightCurtains(t, dt) {
  const gateTarget = (entered && !interludeActive && !portalZooming && !inspecting) ? 1 : 0;
  curtainWordGate = gateTarget
    ? Math.min(1, curtainWordGate + dt / 0.9)
    : Math.max(0, curtainWordGate - dt / 0.35);

  const aspectScale = Math.min(1.0, camera.aspect / 1.48) * (camera.aspect < 1 ? 1.38 : 1.0);
  raycaster.setFromCamera(mouseNdc, camera);

  for (const c of curtainEntries) {
    c.mesh.scale.setScalar(aspectScale);
    const dist = camera.position.z - c.z; // positive when camera is in front of curtain (approaching)
    const rev = 1.0 - smooth01(dist, c.inNear, c.inFar);
    const rawDis = THREE.MathUtils.clamp((c.outFar - dist) / (c.outFar - c.outNear), 0, 1);

    // Smooth rate-limited dissolve progression (matching Monet 100's unhurried forward glide-through!)
    if (dist < -9.0) c.ov = rawDis;
    else c.ov = rawDis > c.ov ? Math.min(rawDis, c.ov + dt / 0.55) : Math.max(rawDis, c.ov - dt / 0.85);
    const dis = c.ov * c.ov * (3.0 - 2.0 * c.ov);

    // Gently rides slightly ahead during dissolve so strokes disperse cleanly before camera clipping
    c.mesh.position.z = Math.min(c.z, camera.position.z - (c.outFar - c.ov * (c.outFar - c.outNear)));
    // Rises smoothly out of the mirror water as mist condenses into calligraphy
    c.mesh.position.y = c.baseY - (1.0 - rev) * (1.0 - rev) * 0.85 + Math.sin(t * 0.85 + c.idx * 1.4) * 0.04;

    // Subtle weightless 3D silk tilt following cursor NDC
    c.tx = THREE.MathUtils.damp(c.tx, mouseSmooth.x, 3.2, dt);
    c.ty = THREE.MathUtils.damp(c.ty, mouseSmooth.y, 3.2, dt);
    c.mesh.rotation.set(-c.ty * 0.055, c.tx * 0.095, 0);

    const vis = curtainWordGate > 0.005 && rev > 0.003 && dis < 0.998 && dist > -3.0;
    c.mesh.visible = vis;

    const u = c.mat.uniforms;
    u.uTime.value = t;
    u.uReveal.value = rev;
    u.uDissolve.value = dis;
    u.uOpacity.value = Math.min(1.0, rev * 5.5) * (1.0 - dis * 0.35) * (curtainWordGate * curtainWordGate);

    if (vis) {
      const hit = raycaster.intersectObject(c.mesh, false)[0];
      const lv = u.uLight.value;
      if (hit && hit.uv) {
        lv.x = THREE.MathUtils.damp(lv.x, hit.uv.x, 8.5, dt);
        lv.y = THREE.MathUtils.damp(lv.y, hit.uv.y, 8.5, dt);
        lv.z = THREE.MathUtils.damp(lv.z, 1.0, 5.5, dt);
      } else {
        lv.z = THREE.MathUtils.damp(lv.z, 0.0, 3.5, dt);
      }
    }
  }

  // Update Arched Cloud-Light Portal Curtain inside Zixiao Archway (z = -66.56)
  const archDist = camera.position.z - (STAIR_Z1 - 0.36); // >0 approaching from Terrace 1 / Cloud Bridge
  const archOpen = 1.0 - smooth01(archDist, 1.6, 10.5);
  archPortalMat.uniforms.uTime.value = t;
  archPortalMat.uniforms.uOpen.value = archOpen;
  archPortalMesh.visible = archOpen < 0.996 && archDist > -2.0;
}

// 3D-Projected Clickable Floating Artwork Cues (Monet-100 style · pulsing beacon · ZERO boxes!)
const floatLabelsEl = document.getElementById('floatLabels');
const floatLabelNodes = windowEntries.map((we) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'fl-tag';
  const shortTitle = we.win.title.split('·')[0].trim();
  const altMatch = we.win.tag.match(/(\d+M)/);
  const altStr = altMatch ? altMatch[1] : `${we.win.altitudeM || 720}M`;
  el.innerHTML = `<em>${shortTitle}</em><small><i class="fl-dot"></i>点击入画细赏 · ${altStr}</small>`;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectWindow(we.win);
    }
  });
  if (floatLabelsEl) floatLabelsEl.appendChild(el);
  return { el, kind: 'window', we };
});
// Also add clickable beacon cues for the 3D 「一柱十二梁」, 「南岩龙头香」, and 「天柱金殿」!
if (floatLabelsEl) {
  const artEl = document.createElement('button');
  artEl.type = 'button';
  artEl.className = 'fl-tag';
  artEl.innerHTML = `<em>一柱十二梁</em><small><i class="fl-dot"></i>点击拆解 3D 榫卯</small>`;
  artEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectArtifact();
    }
  });
  floatLabelsEl.appendChild(artEl);
  floatLabelNodes.push({ el: artEl, kind: 'artifact' });

  const dragonEl = document.createElement('button');
  dragonEl.type = 'button';
  dragonEl.className = 'fl-tag';
  dragonEl.innerHTML = `<em>南岩龙头香</em><small><i class="fl-dot"></i>点击细赏明代绝壁实景 · 1050M</small>`;
  dragonEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectDragon();
    }
  });
  floatLabelsEl.appendChild(dragonEl);
  floatLabelNodes.push({ el: dragonEl, kind: 'dragon' });

  const hallEl = document.createElement('button');
  hallEl.type = 'button';
  hallEl.className = 'fl-tag';
  hallEl.innerHTML = `<em>天柱金殿</em><small><i class="fl-dot"></i>点击细赏曲面实景环幕 · 1612M</small>`;
  hallEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectGoldenHall();
    }
  });
  floatLabelsEl.appendChild(hallEl);
  floatLabelNodes.push({ el: hallEl, kind: 'golden_hall' });
}
const projVec = new THREE.Vector3();

function updateFloatingArtworkLabels() {
  if (!floatLabelsEl) return;
  const modalOpen = Boolean(epilogue && epilogue.getState().modalOpen);
  const show = entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue && !modalOpen;
  for (const item of floatLabelNodes) {
    if (!show) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    let maxDist = 23.5;
    if (item.kind === 'artifact') {
      projVec.set(artifactGroup.position.x, artifactGroup.position.y + 1.82, artifactGroup.position.z);
    } else if (item.kind === 'dragon') {
      const dp = acts34 && acts34.dragonArtifactGroup ? acts34.dragonArtifactGroup.position : new THREE.Vector3(-3.52, TERRACE3_Y + 2.02, -144.8);
      projVec.set(dp.x, dp.y + 1.82, dp.z);
      maxDist = 24.5;
    } else if (item.kind === 'golden_hall') {
      const hp = acts34 && acts34.goldenHallGroup ? acts34.goldenHallGroup.position : new THREE.Vector3(0, TERRACE4_Y, -229.2);
      projVec.set(hp.x, hp.y + 7.15, hp.z);
      maxDist = 38.0;
    } else {
      const w = item.we.win;
      projVec.set(w.pos[0], w.pos[1] + w.h * 0.5 + 0.56, w.pos[2]);
    }
    const dist = projVec.distanceTo(camera.position);
    projVec.project(camera);
    if (projVec.z >= 1 || dist > maxDist || dist < 4.2) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
    if (sx < 60 || sx > window.innerWidth - 110 || sy < 65 || sy > window.innerHeight - 95) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    const fadeStart = maxDist - 6.0;
    const op = THREE.MathUtils.smoothstep(dist, 4.2, 7.6) * (1.0 - THREE.MathUtils.smoothstep(dist, fadeStart, maxDist)) * 0.94;
    const sc = THREE.MathUtils.clamp(1.06 - dist * 0.014, 0.80, 1.0);
    item.el.style.opacity = op.toFixed(3);
    item.el.classList.toggle('is-live', op > 0.25);
    item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${sc.toFixed(3)})`;
  }
}

// Custom Daoist Taiji-Bagua SVG Cursor Controller (太极八卦悬墨光标!)
const baguaCursorEl = document.getElementById('baguaCursor');
const bgCoreEl = document.getElementById('bgCore');
const bgRingEl = document.getElementById('bgRing');
const bgPulseEl = document.getElementById('bgPulse');
const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
let bgX = -100, bgY = -100, bgRingX = -100, bgRingY = -100, bgVisible = false;
if (finePointer && baguaCursorEl) {
  document.body.classList.add('bagua-on');
  window.addEventListener('pointermove', (e) => {
    if (inEpilogue) {
      if (bgVisible) {
        bgVisible = false;
        baguaCursorEl.classList.remove('visible', 'is-hot');
      }
      return;
    }
    bgX = e.clientX;
    bgY = e.clientY;
    if (!bgVisible) {
      bgVisible = true;
      bgRingX = bgX;
      bgRingY = bgY;
      baguaCursorEl.classList.add('visible');
    }
    const hotEl = e.target && e.target.closest && e.target.closest('button, a, .alt-stop');
    const shichenOpen = Boolean(epilogue && epilogue.getState().modalOpen);
    baguaCursorEl.classList.toggle('is-hot', Boolean(hoveredObj || hotEl));
    baguaCursorEl.classList.toggle('is-dark-bg', Boolean(interludeActive || !entered || inspecting || shichenOpen));
  }, { passive: true });
  document.addEventListener('mouseleave', () => {
    bgVisible = false;
    baguaCursorEl.classList.remove('visible');
  });
  window.addEventListener('pointerdown', (e) => {
    if (!bgPulseEl || inEpilogue) return;
    bgPulseEl.style.setProperty('--px', `${e.clientX}px`);
    bgPulseEl.style.setProperty('--py', `${e.clientY}px`);
    bgPulseEl.classList.remove('fire');
    void bgPulseEl.offsetWidth;
    bgPulseEl.classList.add('fire');
  }, { passive: true });
}

let activeStageIdx = -1;
function updateStageUI(p, alt) {
  lastKnownAlt = alt;
  altReadoutNum.textContent = `ALT ${alt}M`;
  altFill.style.height = `${Math.round(THREE.MathUtils.clamp(p, 0, 1) * 100)}%`;
  if (p > 0.16 && scrollCue) scrollCue.classList.remove('show');

  const st = STAGES.find(s => p <= s.maxP) || STAGES[STAGES.length - 1];
  if (st.idx !== activeStageIdx) {
    activeStageIdx = st.idx;
    altReadoutPlace.textContent = st.place;
    altStops.forEach((b, i) => b.classList.toggle('active', i === st.idx));
    wakeAltRuler();
    wakeStageCaption();
    stageCaption.classList.add('morphing');
    setTimeout(() => {
      document.getElementById('capKicker').textContent = st.kicker;
      document.getElementById('capTitle').textContent = st.title;
      document.getElementById('capDesc').textContent = st.desc;
      stageCaption.classList.remove('morphing');
    }, 220);
  }
}

// EMA adaptive DPR guard (Monet 100 technique)
let emaMs = 16.6;
let lowCount = 0;

const timer = new THREE.Timer();
timer.connect(document);
let simTime = 0;
const curFog = new THREE.Color();
const curWaterTint = new THREE.Color();
const dirLightDawnCol = new THREE.Color(0xffdba2);
const tintAct1 = new THREE.Color(0x5c798c);
const tintAct2 = new THREE.Color(0x6e8fa3);
const tintAct3 = new THREE.Color(0x4b6374);
const tintAct4 = new THREE.Color(0x988164);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});

let lastCascadeRipple = 0;
renderer.setAnimationLoop(() => {
  if (document.hidden) return;
  timer.update();
  const dt = Math.min(0.05, timer.getDelta());
  simTime += dt;
  const t = simTime;

  // Always drive smooth 00 -> 100 preloader odometer until ready
  if (!heroReady) updatePreloader(dt);

  // Update custom Daoist Taiji-Bagua cursor even while interlude plays!
  if (bgVisible && bgCoreEl && bgRingEl) {
    bgCoreEl.style.transform = `translate3d(${bgX}px, ${bgY}px, 0)`;
    bgRingX += (bgX - bgRingX) * Math.min(1, dt * 11.5);
    bgRingY += (bgY - bgRingY) * Math.min(1, dt * 11.5);
    bgRingEl.style.transform = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;
  }

  // Sync 3D -> 2D Epilogue fade & pause state before skipping WebGL work
  syncEpilogueScrollState();

  // Pause 3D WebGL loop while fullscreen WudangInterlude plays OR while reading 2D Epilogue (100% GPU savings!)
  if (glPaused || epiloguePaused) return;

  // Adaptive DPR check (keeps composer pixel ratio synchronized!)
  emaMs = emaMs * 0.94 + (dt * 1000) * 0.06;
  if (emaMs > 23.0) {
    lowCount++;
    if (lowCount > 45 && curDpr > 1.0) {
      curDpr = Math.max(1.0, curDpr - 0.15);
      renderer.setPixelRatio(curDpr);
      if (composer) composer.setPixelRatio(curDpr);
      lowCount = 0;
    }
  } else lowCount = 0;

  // 1. Brisk, fluid single-stage virtual scroll inertia across all 3 stairways (immediate wheel response, velvety deceleration!)
  const onStair1 = THREE.MathUtils.smoothstep(currentP, 0.29, 0.34) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.37, 0.41));
  const onStair2 = THREE.MathUtils.smoothstep(currentP, 0.53, 0.57) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.60, 0.63));
  const onStair3 = THREE.MathUtils.smoothstep(currentP, 0.72, 0.76) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.80, 0.83));
  const onStairs = Math.max(onStair1, onStair2, onStair3);
  const dampRate = THREE.MathUtils.lerp(7.2, 4.8, onStairs);
  currentP += (targetP - currentP) * (1.0 - Math.exp(-dampRate * dt));
  const vel = Math.abs(currentP - prevP) / Math.max(dt, 0.001);
  prevP = currentP;

  // Quietly mirror native scrollbar using exact target-Y tracking so delayed browser scroll events NEVER clobber targetP!
  const maxS = getTrackMaxScroll();
  if (entered && !inEpilogue && (window.scrollY || 0) <= maxS + 2 && Math.abs(targetP - currentP) > 0.0003) {
    const desiredScrollY = currentP * maxS;
    if (Math.abs((window.scrollY || 0) - desiredScrollY) > 2.0) {
      setProgrammaticScrollY(desiredScrollY);
    }
  }

  // Smooth mouse parallax
  mouseSmooth.lerp(mouseNdc, Math.min(1, dt * 4.5));

  // 2. Drive the 4-layer real 「治世玄岳」 stone paifang hero parallax before entry; stay cleanly hidden once entered!
  if (!portalZooming) {
    if (entered || revealed3DForRun || interludeActive) {
      gateLayer.style.opacity = '0';
    } else {
      const px = -mouseSmooth.x * 16;
      const py = mouseSmooth.y * 10;
      gateArchWrap.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(1.0000)`;
      gatePeaks.style.transform = `translate3d(${(px * 0.4).toFixed(1)}px, ${(py * 0.4).toFixed(1)}px, 0) scale(1.0000)`;
      gateCloudBand.style.transform = `translate3d(${(-px * 1.3 + Math.sin(t * 0.35) * 20).toFixed(1)}px, 0.0px, 0)`;
      gateLayer.style.opacity = '1.000';
    }
  }

  // 3. Camera spline pose (low water skim -> focus weave -> physical climb -> elevated mirror!)
  const sample = sampleRoute(currentP);
  updateStageUI(currentP, sample.alt);

  const desiredPos = inspecting ? inspecting.camPos : sample.pos.clone();
  const desiredLook = inspecting ? inspecting.lookPos : sample.look.clone();
  if (portalZooming) {
    // Subtle 3D forward glide straight down the imperial axis during the 1.7s portal zoom
    desiredPos.set(0, 1.42 + portalProgress * 0.06, 5.4 - portalProgress * 7.2);
    desiredLook.set(0.0, 1.74, -26.0);
  } else if (!inspecting) {
    // Restrained central-axis breathing parallax (keeps Zixiao Archway & corridor rock-steady on axis!)
    desiredPos.x += mouseSmooth.x * 0.14;
    desiredPos.y += mouseSmooth.y * 0.10 + Math.sin(t * 0.9) * 0.016;
    desiredLook.x += mouseSmooth.x * 0.36;
    desiredLook.y += mouseSmooth.y * 0.28;
  }
  const camTight = inspecting ? 5.0 : 12.0;
  camCurPos.lerp(desiredPos, 1.0 - Math.exp(-camTight * dt));
  camCurLook.lerp(desiredLook, 1.0 - Math.exp(-camTight * dt));
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);

  // Update 3D world-space calligraphic light-curtains & archway portal veil + 3D artwork labels!
  update3DLightCurtains(t, dt);
  updateFloatingArtworkLabels();

  // Dynamic cinematic FOV bloom: opens gently on Nanyan cliffside overlook & expands majestically at 1612M Golden Summit!
  const cliffFovBoost = THREE.MathUtils.smoothstep(currentP, 0.54, 0.64) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.73, 0.80)) * 2.4;
  const summitFovBoost = THREE.MathUtils.smoothstep(currentP, 0.80, 0.92) * 5.8;
  const targetFov = inspecting ? 38.0 : (44.5 + cliffFovBoost + summitFovBoost + Math.min(vel * 6.5, 2.0));
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4.2);
    camera.updateProjectionMatrix();
  }

  // 4. Smoothly Blended 1-Active-Reflector Handoff across ALL 4 Elevated Mirror Terraces (0m, +3.6m, +9.2m, +16.0m)!
  const activeTIdx = getActiveTerraceIdx(camera.position.z);
  setActiveTerrace(activeTIdx, camera.position.z);
  const activeMirrorNow = getActiveMirrorByIdx(activeTIdx);

  // Depth-proportional parallax for skyDome, distant 72-peaks rings, and near valley cliff!
  skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.65);
  for (const mr of mountainRingEntries) {
    mr.mesh.position.z = mr.baseZ + camera.position.z * 0.65;
    mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
  }
  nearCliffL.position.z = -34.0 + camera.position.z * 0.22;

  // Periodic subtle walking wake ripples + cascade splash ripples at foot of Terrace 1 stairs!
  const onMirrorPool =
    (activeTIdx === 1 && camera.position.z > -49) ||
    (activeTIdx === 2 && camera.position.z < -67 && camera.position.z > -100.5) ||
    (activeTIdx === 3 && camera.position.z < -122 && camera.position.z > -161.5) ||
    (activeTIdx === 4 && camera.position.z < -185);
  if (vel > 0.010 && t - lastWakeTs > 0.42 && onMirrorPool) {
    triggerRipple(activeMirrorNow, camera.position.x, camera.position.z - 2.4, 0.42, t);
    lastWakeTs = t;
  }
  if (activeTIdx === 1 && t - lastCascadeRipple > 0.65) {
    triggerRipple(mirrorTerrace1, -4.4, STAIR_Z0 + 0.6, 0.46, t);
    triggerRipple(mirrorTerrace1, 4.4, STAIR_Z0 + 0.6, 0.46, t);
    lastCascadeRipple = t;
  }

  // 5. Full 5-Act Atmospheric Progression:
  //    Act 1 (晓雾天青) -> Act 2 (巳时晴岚) -> Act 3 (苍茫崖雾) -> Three-Heaven-Gates (浓雾 0.028) -> Act 4 (金顶破晓 0.0058)!
  const morningMix = THREE.MathUtils.smoothstep(currentP, 0.34, 0.48);
  const nanyanEnter = THREE.MathUtils.smoothstep(currentP, 0.54, 0.64);
  const summitMix = THREE.MathUtils.smoothstep(currentP, 0.78, 0.86);
  const nanyanMix = nanyanEnter * (1.0 - summitMix);
  const mistGateMix = Math.exp(-Math.pow((currentP - 0.765) / 0.042, 2));

  curFog.copy(FOG_ACT1).lerp(FOG_ACT2, morningMix);
  curFog.lerp(FOG_ACT3, nanyanEnter);
  curFog.lerp(FOG_ACT4, summitMix);
  curFog.lerp(FOG_MIST_GATE, mistGateMix * 0.68);

  let baseDensity = THREE.MathUtils.lerp(0.0044, 0.0036, morningMix);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0042, nanyanEnter);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0024, summitMix);
  // Genuine dense cloud-piercing mist through the Three Heaven Gates (masks Act 4 arrival cleanly!)
  const finalDensity = THREE.MathUtils.lerp(baseDensity, 0.0145, mistGateMix);

  scene.background.copy(curFog);
  scene.fog.color.copy(curFog);
  scene.fog.density = finalDensity;

  // Dynamically shift sun direction, shadow frustum (grid-snapped to prevent shimmer), and HDR IBL environment!
  const sunX = THREE.MathUtils.lerp(-14.0, -4.0, summitMix);
  const sunY = THREE.MathUtils.lerp(22.0, 14.0, summitMix);
  const sunZ = THREE.MathUtils.lerp(10.0, -22.0, summitMix);
  sharedSunDir.set(sunX, sunY, sunZ).normalize();
  const snapZ = Math.round((camera.position.z - 12.0) * 0.5) * 2.0;
  const snapY = Math.round(camera.position.y * 0.5) * 2.0;
  dirLight.target.position.set(0, snapY, snapZ);
  dirLight.position.set(sunX, snapY + sunY, snapZ + sunZ);
  dirLight.color.setHex(0xfff1d6).lerp(dirLightDawnCol, summitMix * 0.72);

  const wantEnvKey = summitMix > 0.52 ? 'dawn' : 'morning';
  if (wantEnvKey !== activeEnvKey) {
    activeEnvKey = wantEnvKey;
    scene.environment = activeEnvKey === 'dawn' ? envDawnRT.texture : envMorningRT.texture;
  }
  scene.environmentIntensity = THREE.MathUtils.lerp(0.92, 1.12, summitMix);

  curWaterTint.copy(tintAct1).lerp(tintAct2, morningMix);
  curWaterTint.lerp(tintAct3, nanyanEnter);
  curWaterTint.lerp(tintAct4, summitMix);

  for (const m of mirrorTerraces) {
    const u = m.refl.material.uniforms;
    u.uTime.value = t;
    u.uFogColor.value.copy(curFog);
    u.uFogDensity.value = finalDensity;
    u.uWaterTint.value.copy(curWaterTint);
    u.uCursorWorld.value.copy(cursorWorld);
    u.uMorningMix.value = Math.max(morningMix, summitMix);
    u.uDawnMix.value = summitMix;
    const du = m.dormantMat.uniforms;
    du.uTime.value = t;
    du.uFogColor.value.copy(curFog);
    du.uFogDensity.value = finalDensity;
    du.uWaterTint.value.copy(curWaterTint);
    du.uMorningMix.value = Math.max(morningMix, summitMix);
    du.uDawnMix.value = summitMix;
  }
  for (const am of archMats) {
    am.uniforms.uFogColor.value.copy(curFog);
    am.uniforms.uFogDensity.value = finalDensity;
    am.uniforms.uMorningMix.value = morningMix;
    am.uniforms.uDawnMix.value = summitMix;
  }
  cascadeMat.uniforms.uTime.value = t;
  underCloudMat.uniforms.uTime.value = t;
  alcoveGlowMat.uniforms.uTime.value = t;
  alcoveGlowMat.uniforms.uFogColor.value.copy(curFog);
  alcoveGlowMat.uniforms.uFogDensity.value = finalDensity;
  for (const mm of mountainMats) {
    mm.uniforms.uTime.value = t;
    mm.uniforms.uFogColor.value.copy(curFog);
    mm.uniforms.uMorningMix.value = morningMix;
    if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = summitMix;
  }
  skylightCloudMat.uniforms.uTime.value = t;
  skylightCloudMat.uniforms.uMorningMix.value = morningMix;
  sunbeamMat.uniforms.uTime.value = t;
  sunbeamMat.uniforms.uMorningMix.value = Math.max(morningMix, summitMix);
  moteMat.uniforms.uTime.value = t;
  moteMat.uniforms.uMorningMix.value = Math.max(morningMix, summitMix);
  moteMat.uniforms.uPixelRatio.value = curDpr;
  skyDomeMat.uniforms.uTime.value = t;
  skyDomeMat.uniforms.uMorningMix.value = morningMix;
  skyDomeMat.uniforms.uDawnMix.value = summitMix;
  for (const cs of cloudSheets) {
    cs.mat.uniforms.uTime.value = t;
    cs.mat.uniforms.uMorningMix.value = morningMix;
    cs.mesh.position.x = cs.baseX + Math.sin(t * 0.14 + cs.ph) * 2.0;
  }

  // Update Sculptural Acts 3 & 4 (Dragon incense smoke, parting Three-Heaven-Gates mist, Golden Summit cloud-sea & dawn rays!)
  if (acts34) {
    acts34.update(t, dt, camera.position, { nanyanMix, mistGateMix, summitMix });
    if (typeof acts34.setFog === 'function') {
      acts34.setFog(curFog, finalDensity);
    }
  }

  // Interactive 2D water physics for floating Wudang ginkgo leaves (cursor push + gentle breeze return!)
  for (const lf of floatingLeaves) {
    const p = lf.mesh.position;
    if ((lf.isUpper && activeTIdx === 2) || (!lf.isUpper && activeTIdx === 1)) {
      const dx = p.x - cursorWorld.x;
      const dz = p.z - cursorWorld.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.02 && d < 2.3) {
        const push = (1.0 - d / 2.3) * 1.65 * dt;
        lf.vx += (dx / d) * push;
        lf.vz += (dz / d) * push;
      }
      // Subtle camera wake push when gliding through the mirror pool
      const cdx = p.x - camera.position.x;
      const cdz = p.z - (camera.position.z - 2.0);
      const cd = Math.hypot(cdx, cdz);
      if (vel > 0.01 && cd > 0.05 && cd < 2.2) {
        const wp = (1.0 - cd / 2.2) * vel * 3.8 * dt;
        lf.vx += (cdx / cd) * wp;
        lf.vz += (cdz / cd) * wp;
      }
    }
    const tx = lf.homeX + Math.sin(t * 0.28 + lf.ph) * 0.24;
    const tz = lf.homeZ + Math.cos(t * 0.22 + lf.ph) * 0.20;
    lf.vx += (tx - p.x) * 0.35 * dt;
    lf.vz += (tz - p.z) * 0.35 * dt;
    lf.vx *= Math.exp(-dt * 2.4);
    lf.vz *= Math.exp(-dt * 2.4);
    p.x += lf.vx * dt;
    p.z += lf.vz * dt;
    lf.mesh.rotation.z += lf.angV * dt + (lf.vx - lf.vz) * 0.35 * dt;
  }

  // Ethereal levitating cloud stepping stones & slowly rotating Taiji-Bagua cloud array + archway halo!
  for (const fs of floatingSteps) {
    fs.grp.position.y = fs.baseY + Math.sin(t * 1.05 + fs.phase) * 0.028;
  }
  taijiBridgeArray.rotation.z = t * 0.14;
  archHaloMesh.rotation.z = -t * 0.10;

  // Animate 3D Water-Click Ceremony (Taiji-Bagua Water Mandalas, Rising Mist-Lotus Crowns & Bokeh Pearls!)
  for (const wr of waterClickRings) {
    if (!wr.mesh.visible) continue;
    const age = (t - wr.startTime) / WATER_RING_DUR;
    if (age >= 1.0) {
      wr.mesh.visible = false;
      wr.spire.visible = false;
    } else {
      wr.mat.uniforms.uAge.value = age;
      wr.mat.uniforms.uTime.value = t;
      wr.spireMat.uniforms.uAge.value = age;
      wr.spireMat.uniforms.uTime.value = t;
      wr.spire.rotation.y = Math.atan2(camera.position.x - wr.spire.position.x, camera.position.z - wr.spire.position.z);
    }
  }
  waterSplashMat.uniforms.uTime.value = t;
  waterSplashMat.uniforms.uPixelRatio.value = curDpr;

  // Living breathing palace paintings + Monet-grade 3D detach/tilt, live Xuan-paper ink-wash bloom & cursor loupe!
  focusMixGlobal = THREE.MathUtils.damp(focusMixGlobal, inspecting ? 1.0 : 0.0, 4.5, dt);
  if (inspecting && inspecting.kind === 'window') {
    raycaster.setFromCamera(mouseNdc, camera);
  }
  for (let wIdx = 0; wIdx < windowEntries.length; wIdx++) {
    const we = windowEntries[wIdx];
    const isFocused = Boolean(inspecting && inspecting.kind === 'window' && inspecting.win === we.win);
    const targetH = (hoveredObj === we.plane || isFocused) ? 1.0 : 0.0;
    we.hoverVal += (targetH - we.hoverVal) * Math.min(1, dt * 5.0);
    we.inspectMix = THREE.MathUtils.damp(we.inspectMix, isFocused ? 1.0 : 0.0, 5.2, dt);
    if (wIdx < MAX_SPOTS) spotLiftArr[wIdx] = we.inspectMix;

    // Advance live Song-painting Xuan-paper ink-line -> mineral brushwork -> real photo reveal over 2.8s!
    if (isFocused) {
      we.animVal = Math.min(1.0, we.animVal + dt / 2.85);
    } else if (we.inspectMix < 0.02) {
      we.animVal = 1.0;
    }

    // Physical 3D detachment (+0.36m off wall) + sculptural Bagua-cursor 3D tilt during inspection!
    const lift = we.inspectMix * 0.36;
    we.group.position.copy(we.basePos).addScaledVector(we.normal, lift);
    const targetTX = isFocused ? mouseSmooth.x * 0.062 : 0.0;
    const targetTY = isFocused ? -mouseSmooth.y * 0.042 : 0.0;
    we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
    we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
    tmpEuler.set(we.tiltY, we.tiltX, 0);
    tmpQuat.setFromEuler(tmpEuler);
    tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
    we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));

    // Breathing antique-gold museum frame highlight + overhead gallery spotlight cone (signals clickability!)
    const distW = Math.hypot(camera.position.x - we.win.pos[0], camera.position.z - we.win.pos[2]);
    const nearBeacon = (1.0 - THREE.MathUtils.smoothstep(distW, 12.0, 25.0)) * (1.0 - we.inspectMix);
    const frameBreath = 0.5 + 0.5 * Math.sin(t * 2.1 + we.win.pos[2] * 0.4);
    const glowAmt = Math.max(nearBeacon * (0.36 + 0.34 * frameBreath), we.hoverVal * 0.95, we.inspectMix * 0.72);
    we.frameMat.emissive.setHex(0xe2b155);
    we.frameMat.emissiveIntensity = glowAmt * 0.56;
    we.spotConeMat.uniforms.uTime.value = t;
    we.spotConeMat.uniforms.uIntensity.value = (nearBeacon * 0.24 + we.hoverVal * 0.16) * (1.0 - we.inspectMix);

    // Cursor UV optical loupe & warm gallery beam on focused painting
    const cv = we.mat.uniforms.uCurUv.value;
    if (isFocused) {
      const pHit = raycaster.intersectObject(we.plane, false)[0];
      if (pHit && pHit.uv) {
        cv.x = THREE.MathUtils.damp(cv.x, pHit.uv.x, 8.5, dt);
        cv.y = THREE.MathUtils.damp(cv.y, pHit.uv.y, 8.5, dt);
        cv.z = THREE.MathUtils.damp(cv.z, 1.0, 5.0, dt);
      } else {
        cv.z = THREE.MathUtils.damp(cv.z, 0.0, 3.5, dt);
      }
    } else {
      cv.z = THREE.MathUtils.damp(cv.z, 0.0, 5.0, dt);
    }

    const otherDim = (inspecting && !isFocused) ? 0.35 : 1.0;
    const targetLit = (1.0 - THREE.MathUtils.smoothstep(distW, 8.0, 26.0)) * otherDim;
    we.litVal += (targetLit - we.litVal) * Math.min(1, dt * 3.5);
    we.mat.uniforms.uTime.value = t;
    we.mat.uniforms.uHover.value = we.hoverVal;
    we.mat.uniforms.uLit.value = isFocused ? 1.0 : Math.max(we.litVal, we.hoverVal);
    we.mat.uniforms.uInspect.value = we.inspectMix;
    we.mat.uniforms.uAnim.value = we.animVal;
    we.mat.uniforms.uParallax.value.set(mouseSmooth.x, mouseSmooth.y);
    we.mat.uniforms.uFogColor.value.copy(curFog);
  }

  // Rotating & explodable high-detail baked-AO 3D 「一柱十二梁」 mortise-and-tenon model!
  beamsCore.rotation.y = t * 0.24;
  beamsExplodeVal += ((beamsExploded ? 1.0 : 0.0) - beamsExplodeVal) * Math.min(1, dt * 4.5);
  if (beamsGlbLoaded && glbMovables.length > 0) {
    const beamE = THREE.MathUtils.smoothstep(beamsExplodeVal, 0.08, 1.0);
    for (const m of glbMovables) {
      if (m.kind === 'beam') {
        m.obj.position.x = m.basePos.x + m.dirX * beamE * 0.44;
        m.obj.position.z = m.basePos.z + m.dirZ * beamE * 0.44;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * beamE * 0.14;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + beamE * 0.36;
      }
    }
  } else {
    for (const b of twelveBeams) {
      b.mesh.position.x = b.dirX * beamsExplodeVal * 0.42;
      b.mesh.position.z = b.dirZ * beamsExplodeVal * 0.42;
      b.mesh.position.y = b.baseY + (b.tier - 1) * beamsExplodeVal * 0.26;
    }
  }

  // Silent personal dwell tracker for 「武当云海时辰帖」 behavior memory
  if (entered && !interludeActive && !portalZooming && !inEpilogue) {
    if (activeStageIdx >= 0) {
      dwellByStage[activeStageIdx] = (dwellByStage[activeStageIdx] || 0) + dt;
    }
    if (inspecting) {
      const k = inspecting.kind === 'window' && inspecting.win
        ? inspecting.win.id
        : (inspecting.kind === 'dragon' ? DRAGON_INFO.id : (inspecting.kind === 'golden_hall' ? GOLDEN_HALL_INFO.id : 'twelve_beams'));
      dwellByWindow[k] = (dwellByWindow[k] || 0) + dt * 3.0;
    } else if (vel < 0.045) {
      let nearestId = null;
      let nearestD = 11.5;
      for (const we of windowEntries) {
        const d = Math.hypot(camera.position.x - we.win.pos[0], camera.position.z - we.win.pos[2]);
        if (d < nearestD) {
          nearestD = d;
          nearestId = we.win.id;
        }
      }
      if (nearestId) dwellByWindow[nearestId] = (dwellByWindow[nearestId] || 0) + dt;
    }
  }

  // Show Act 4 Floating 1-Second Press-and-Hold Taiji Shichen Talisman Trigger cleanly on Golden Summit!
  if (epilogue) {
    epilogue.setSummitTriggerVisible(
      entered && currentP >= 0.84 && currentP <= 0.96 && !inspecting && !interludeActive && !inEpilogue
    );
  }

  // Weightless Celadon 5-Act Crossfade (L1 Sunlit Mirror Pool -> L2 Celadon Morning Mist -> L3 Sea of Clouds Sunrise!)
  if (audioCtx && audioOn && !inEpilogue) {
    const nowA = audioCtx.currentTime;
    if (currentP >= 0.26) ensureMidTracks();
    if (currentP >= 0.60) ensureSummitTrack();

    // Start L3 Sea of Clouds Sunrise cleanly from 0:00 shimmering harp sparkles on Summit approach
    if (currentP >= 0.75) {
      maybeStartSummitTrack();
    } else if (currentP < 0.54 && summitSrc) {
      stopSummitTrack();
    }

    const act1Mist = THREE.MathUtils.lerp(0.56, 0.05, morningMix) * (1.0 - nanyanEnter * 0.90) * (1.0 - summitMix);
    const act1Stream = THREE.MathUtils.lerp(0.08, 0.015, morningMix) * (1.0 - nanyanEnter * 0.85);
    const act23Xiao = THREE.MathUtils.lerp(0.001, 0.56, morningMix)
      * (1.0 - mistGateMix * 0.52)
      * (1.0 - summitMix);
    const act3Wind = 0.003 + nanyanMix * 0.14 + mistGateMix * 0.16 + summitMix * 0.04;
    const act4Summit = THREE.MathUtils.smoothstep(currentP, 0.75, 0.83) * 0.66;

    if (mistGain) mistGain.gain.setTargetAtTime(Math.max(0.0005, act1Mist), nowA, 0.55);
    if (streamGain) streamGain.gain.setTargetAtTime(Math.max(0.0005, act1Stream), nowA, 0.45);
    if (xiaoGain) xiaoGain.gain.setTargetAtTime(Math.max(0.0005, act23Xiao), nowA, 0.50);
    if (xiaoLPF) {
      // Bright luminous celadon clarity (never dark or muddy!)
      const targetCutoff = THREE.MathUtils.lerp(9500, 14500, nanyanEnter);
      xiaoLPF.frequency.setTargetAtTime(targetCutoff, nowA, 0.55);
    }
    if (windGain) windGain.gain.setTargetAtTime(Math.max(0.0005, act3Wind), nowA, 0.45);
    if (summitGain) summitGain.gain.setTargetAtTime(Math.max(0.0005, act4Summit), nowA, 0.55);

    // Whisper-light chime only on Act 2 Zixiao entry
    if (morningMix > 0.65 && lastChimeTerrace < 1) {
      lastChimeTerrace = 1;
      playChime(0.14, 1.12);
    } else if (currentP < 0.20) {
      lastChimeTerrace = 0;
    }
  }

  // Post-processing subtle cloud-parting mist at Gate (p~0.09), Taiji Bridge (p~0.35), Three-Heaven-Gates (p~0.765) & focus!
  if (cinePass) {
    const gateMist = Math.exp(-Math.pow((currentP - 0.09) / 0.045, 2)) * 0.45;
    const stairMist = Math.exp(-Math.pow((currentP - 0.35) / 0.05, 2)) * 0.30;
    const heavenMist = mistGateMix * 0.16;
    const focusBreath = Math.sin(Math.PI * THREE.MathUtils.clamp(focusMixGlobal, 0, 1)) * 0.24;
    cinePass.uniforms.uTime.value = t;
    cinePass.uniforms.uPortalMist.value = Math.max(gateMist, stairMist, heavenMist, focusBreath);
    cinePass.uniforms.uInspectVig.value = focusMixGlobal;
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
});

// Clean GPU resource disposal on page unload to prevent WebGL context & render-target leaks
window.addEventListener('pagehide', () => {
  try {
    renderer.setAnimationLoop(null);
    envMorningRT.dispose();
    envDawnRT.dispose();
    glazedTileMaps.diff.dispose();
    glazedTileMaps.nor.dispose();
    glazedTileMaps.rough.dispose();
    if (composerTarget) composerTarget.dispose();
    if (composer) composer.dispose();
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') m.dispose();
        }
      }
    });
    renderer.dispose();
  } catch (_) {}
});
