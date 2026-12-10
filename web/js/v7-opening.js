import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWudangInterlude } from './v7-interlude.js?v=12';
import { buildActs3And4 } from './v7-acts34.js?v=18';
import { initV7Epilogue } from './v7-epilogue.js?v=12';
import { wudangAudio } from './v7-audio-engine.js?v=1';

gsap.registerPlugin(ScrollTrigger);

/* ============================================================================
   1. REAL NON-AI SCENE DATA (Full 5-Act Wudang Journey: 180M -> 1612M)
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
    altitudeM: 600,
    tag: '第一境 · 红墙｜600M',
    title: '九曲黄河墙 · 丹壁随山',
    sub: '太子坡 · 复真观夹道（ALT 600M）',
    img: '/real_v7/photos/taizipo_a.jpg',
    pos: [redWallInnerX(-17.5) - 0.09, 2.25, -17.5],
    rotY: redWallRotY(-17.5),
    w: 3.4, h: 2.15,
    stopP: 0.16,
    quote: '随山势九曲回环的朱红夹墙，绿釉琉璃瓦沿山脊起伏如龙，将尘世喧嚣隔在云墙之外。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '明永乐十年（1412）敕建太子坡复真观，以「一里四道门、九曲黄河墙」闻名。摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0。'
  },
  {
    id: 'taizipo_steps',
    actId: 'act1',
    motifId: 'taizipo_redwall',
    altitudeM: 600,
    tag: '第一境 · 红墙｜600M',
    title: '太子坡 · 青阶云门',
    sub: '复真观石阶门洞（ALT 600M）',
    img: '/real_v7/photos/taizipo_b.jpg',
    pos: [redWallInnerX(-29.5) - 0.09, 2.25, -29.5],
    rotY: redWallRotY(-29.5),
    w: 3.1, h: 2.25,
    stopP: 0.21,
    quote: '拾级而上，青石阶与朱红拱门层层递进，每一步都在云雾与树影间慢慢拔高心境。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '太子坡依狮子峰 60° 陡坡而建，巧用高台叠落化解地势高差。摄影：Gisling · Wikimedia Commons《武当山太子坡》· CC BY 3.0。'
  },
  {
    id: 'fuzhen_gate',
    actId: 'act1',
    motifId: 'taizipo_redwall',
    altitudeM: 600,
    tag: '第一境 · 红墙｜600M',
    title: '复真观 · 云岩初步',
    sub: '太子坡核心院门（ALT 600M）',
    img: '/real_v7/photos/fuzhen_guan.jpg',
    pos: [redWallInnerX(-40.5) - 0.09, 2.25, -40.5],
    rotY: redWallRotY(-40.5),
    w: 3.1, h: 2.25,
    stopP: 0.26,
    quote: '穿过复真观门洞，内院赫然悬着「云岩初步」四字——登武当仙山，自此真正步入云岩。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '门洞层层框景构成经典东方空间纵深。摄影：Gisling · Wikimedia Commons《武当山复真观》· CC BY-SA 3.0。'
  },
  {
    id: 'zixiao_hall',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    tag: '第二境 · 紫霄｜780M',
    title: '紫霄福地 · 崇台丹墙',
    sub: '紫霄宫中轴崇台（ALT 780M）',
    img: '/gallery_real/zixiao_2025_a.jpg',
    pos: [-5.74, TERRACE2_Y + 2.30, -75.6],
    rotY: Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.43,
    quote: '登临紫霄崇台，三层青石须弥座托起武当现存唯一的重檐歇山式木构大殿，丹墙古柏间清雅意境配乐穿雾而来。',
    metaLabel: '非遗文化与实拍溯源（武当山实景摄影）',
    meta: '紫霄宫（1982 年第二批国保）为武当山保存最完整的明代皇家道观及国家级非遗「武当山宫观道乐」核心传承宫观；本展厅以 CC BY 4.0 东方意境开源配乐致敬道乐氛围。摄影：Yumeto（2025 实拍）· CC BY-SA 4.0。'
  },
  {
    id: 'zixiao_tiles',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    tag: '第二境 · 紫霄｜780M',
    title: '紫霄青瓦 · 孔雀天釉',
    sub: '紫霄大殿重檐歇山琉璃（ALT 780M）',
    img: '/gallery_real/zixiao_tiles.jpg',
    pos: [5.74, TERRACE2_Y + 2.30, -84.4],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.47,
    quote: '紫霄大殿重檐歇山顶覆以武当独有的孔雀蓝釉琉璃瓦，将山间晨岚与苍穹色泽烧进了六百年不褪的釉面。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '紫霄宫青琉璃瓦与脊兽特写。摄影：Gisling · Wikimedia Commons《武当山紫霄宫青琉璃瓦》· CC BY-SA 3.0。'
  },
  {
    id: 'zixiao_axis',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    tag: '第二境 · 紫霄｜780M',
    title: '紫霄御道 · 青阶向云',
    sub: '紫霄宫仪门石阶（ALT 780M）',
    img: '/gallery_real/zixiao_2025_b.jpg',
    pos: [-5.74, TERRACE2_Y + 2.30, -92.8],
    rotY: Math.PI / 2,
    w: 3.5, h: 2.4,
    stopP: 0.51,
    quote: '回望紫霄重檐歇山与古柏云岚，出宫循西南向古神道再赴南岩绝壁与天柱金顶——一步一景，尽显世界文化遗产空间序列。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '摄影：Yumeto（2025 年 5 月实拍于紫霄宫）· Wikimedia Commons · CC BY-SA 4.0。'
  },
  {
    id: 'nanyan_dragon',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1050,
    tag: '第三境 · 悬崖｜1050M',
    title: '龙头香远眺 · 俯瞰七十二峰',
    sub: '南岩宫两仪殿外绝壁（ALT 1050M）',
    img: '/real_v7/photos/nanyan_dragon_hd.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -129.0],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.635,
    quote: '元代雕凿的龙首石梁自南岩悬崖凌空探出，远眺即是层叠青黛的七十二峰与无边山岚，一步踏入云壑之上。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '南岩宫龙头香与武当群峰远景实拍。摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0。'
  },
  {
    id: 'nanyan_overview',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1050,
    tag: '第三境 · 悬崖｜1050M',
    title: '南岩云崖 · 绝壁飞檐',
    sub: '南岩宫两仪殿陡阶全景（ALT 1050M）',
    img: '/real_v7/photos/nanyan_palace.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -139.0],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.665,
    quote: '峭壁嵌朱墙，石阶挂云端——元明工匠顺应天然岩窟造宫观，使殿宇与整座南岩绝壁合为一体。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '南岩宫（1996 年第四批国保）为武当三十六岩中最秀美奇险之境。摄影：Gisling · Wikimedia Commons《武当山南岩宫》· CC BY-SA 3.0。'
  },
  {
    id: 'wulong_zhenwu',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 920,
    tag: '第三境 · 古观｜920M',
    title: '五龙宫 · 真武古殿',
    sub: '武当古建筑群 · 五龙宫遗址（ALT 920M）',
    img: '/real_v7/photos/wulong_zhenwu.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -148.5],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.692,
    quote: '始建于唐代的五龙宫为武当道教发祥重地之一，丹墙青瓦与苍翠群峰在山岚中静静守望千年。',
    metaLabel: '建筑与实拍溯源（武当山实景摄影）',
    meta: '武当山五龙宫真武殿实拍。摄影：折金扇 · Wikimedia Commons · CC BY 2.5。'
  },
  {
    id: 'wudang_mists_cliff',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1100,
    tag: '第三境 · 云壑｜1100M',
    title: '七十二峰 · 墨黛云岚',
    sub: '武当群峰高海拔山岚实景（ALT 1100M）',
    img: '/real_v3/wudang_mists_real.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -156.5],
    rotY: -Math.PI / 2,
    w: 3.4, h: 2.28,
    stopP: 0.715,
    quote: '过南岩古神道拾级而上，七十二峰在墨黛云岚间层叠起伏，前行过一二三天门与大岳太和宫即抵天柱金顶。',
    metaLabel: '山景实拍溯源（武当山实景摄影）',
    meta: '武当山群峰云雾实拍。摄影：kl.fitness · Wikimedia Commons《Wudang mountain mists》· CC BY 2.0。'
  }
];

const DRAGON_INFO = {
  id: 'dragon_incense',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 元代绝壁实景｜1050M',
  title: '南岩绝壁 · 天下第一龙头香',
  sub: '南岩宫两仪殿悬崖石梁（ALT 1050M）· 元代延祐年间雕凿',
  quote: '元代延祐年间（约 1314 年前后）雕凿的青石龙梁凌空探出万丈云壑，龙头顶托石刻/铜铸香炉；清康熙十二年（1673）川湖总督蔡毓荣立碑禁烧以护香客，化惊险为敬畏，正合武当向善护生之道。',
  metaLabel: '全国重点文物保护单位与实拍溯源',
  meta: '南岩宫为第四批全国重点文物保护单位；龙头香系元代雕凿 2.9 米凌空龙首石梁，因正对天柱峰金殿被誉为「天下第一香」。实拍影像：Gisling · Wikimedia Commons · CC BY-SA 3.0。'
};

const GOLDEN_HALL_INFO = {
  id: 'golden_hall_3d',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 360° 云海实景环幕｜1612M',
  title: '天柱金顶 · 大岳太和宫金殿',
  sub: '武当山天柱峰紫金城（ALT 1612M）· 第一批国保 · 1994 年世界文化遗产',
  quote: '明永乐十四年（1416）北京铸造、水运登顶榫卯拼装，通高 5.54 米、面阔进深均三间，主体及铜构件重逾百吨，为中国现存最大、等级最高的铜铸鎏金仿木结构重檐庑殿建筑。',
  metaLabel: '遗产价值与 2025 实拍溯源（武当山实景摄影）',
  meta: '1961 年列为第一批全国重点文物保护单位「武当山金殿」（2006 年并入「武当山古建筑群」），1994 年列入 UNESCO《世界遗产名录》（编号 705）。正面实拍：Yumeto（2025）· CC BY-SA 4.0；双翼云海实拍：liuzr99 · CC BY-SA 2.0。'
};

const TWELVE_BEAMS_INFO = {
  tag: '第一境 · 3D 榫卯力学示意',
  title: '一柱十二梁 · 榫卯原理示意',
  sub: '太子坡五云楼顶层节点（60° 陡坡 · 地上五层高 15.8M）· 概念示意模型',
  quote: '明永乐十年始建、清康熙重修的五云楼依狮子峰 60° 陡坡而建，地上五层高 15.8 米；顶层局部以单柱错层穿插交叠十二根不同方向梁枋，全木榫卯无钉无铆，暗合武当太极「四两拨千斤」的力学哲学。',
  metaLabel: '概念示意与交互说明',
  meta: '本三维构件为「一柱十二梁」穿斗式榫卯力学原理概念示意模型（非五云楼建筑 1:1 激光测绘），全木梁枋配木楔榫头（无金属箍钉）；点击下方按钮可动态拆解与复位十二道交错梁枋。'
};

/* ============================================================================
   2. CAMERA ROUTE: FULL 5-ACT IMPERIAL CENTRAL AXIS (180M -> 1612M · 1120vh)
   ============================================================================ */
const CAMERA_ROUTE = [
  // Act 0: Prologue behind Xuan-Yue-Men stone paifang — natural eye-level entry (+1.42m -> +1.52m)
  { p: 0.00,  pos: [0.0,   1.42, 5.4],    look: [0.0,   1.72, -26.0],  alt: 180 },
  { p: 0.06,  pos: [0.0,   1.46, -2.0],   look: [0.0,   1.74, -29.0],  alt: 390 },
  { p: 0.09,  pos: [0.0,   1.48, -8.2],   look: [0.0,   1.76, -33.0],  alt: 540 },
  { p: 0.13,  pos: [-0.15, 1.52, -13.6],  look: [0.15,  1.78, -38.0],  alt: 590 },
  // Act 1: Terrace 1 — Taizipo Nine-Bend Red Wall & Ming Colonnade (+1.54m eye level + gentle gallery weave)
  { p: 0.16,  pos: [-0.38, 1.54, -16.8],  look: [0.42,  1.80, -42.0],  alt: 600 },
  { p: 0.21,  pos: [0.22,  1.54, -27.2],  look: [-0.15, 1.82, -52.0],  alt: 600 },
  { p: 0.26,  pos: [-0.18, 1.56, -38.5],  look: [0.05,  1.95, -60.0],  alt: 600 },
  { p: 0.29,  pos: [0.0,   1.62, -45.2],  look: [0.0,   2.55, -63.0],  alt: 615 },
  // Taiji Cloud Bridge Climb (z = -50.2 -> -66.2, y = 0.0 -> +3.6m; strictly +2.28m clear above every tread)
  { p: 0.33,  pos: [0.0,   3.25, -54.5],  look: [0.0,   4.75, -72.0],  alt: 685 },
  { p: 0.37,  pos: [0.0,   4.78, -61.4],  look: [0.0,   5.48, -80.0],  alt: 745 },
  // Act 2: Terrace 2 — Zixiao Elevated Mirror-Water Terrace (+1.58m..+1.64m eye level + spatial weave)
  { p: 0.41,  pos: [0.0,   5.18, -69.5],  look: [0.0,   5.42, -92.0],  alt: 780 },
  { p: 0.44,  pos: [0.32,  5.18, -76.5],  look: [-0.20, 5.44, -98.0],  alt: 780 },
  { p: 0.49,  pos: [-0.26, 5.20, -86.5],  look: [0.15,  5.50, -104.0], alt: 780 },
  { p: 0.53,  pos: [0.0,   5.26, -96.5],  look: [0.0,   6.05, -116.0], alt: 795 },
  // Zixiao Exit Archway & Open Cliffside Stairway (z = -101.2 -> -121.2, y = +3.6 -> +9.2m; commanding cloud-glider overview!)
  { p: 0.548, pos: [-0.15, 6.55, -102.2], look: [-0.35, 8.20, -124.0], alt: 840 },
  { p: 0.568, pos: [-0.48, 9.05, -108.5], look: [-0.85, 10.15, -138.0], alt: 910 },
  { p: 0.595, pos: [-0.25, 10.82, -116.8], look: [-0.30, 11.20, -144.0], alt: 995 },
  // Act 3: Terrace 3 — Nanyan Cliff Palace & Dragon-Head Incense (+1.65m eye level, sweeping open cliff vista)
  { p: 0.62,  pos: [-0.15, 10.85, -123.5], look: [0.25, 11.25, -144.0], alt: 1050 },
  { p: 0.66,  pos: [0.45,  10.85, -135.5], look: [-0.65, 11.30, -150.0], alt: 1050 },
  { p: 0.69,  pos: [0.22,  10.85, -145.5], look: [-0.30, 11.35, -162.0], alt: 1050 },
  { p: 0.72,  pos: [0.0,   10.92, -156.5], look: [0.0,  12.75, -174.0], alt: 1080 },
  // Three-Heaven-Gates Golden-Mist Ascension (z = -162 -> -184, y = +9.2 -> +16.0m; elevated floating ascent framing Golden Hall!)
  { p: 0.745, pos: [0.0,   12.88, -165.0], look: [0.0,  15.80, -188.0], alt: 1200 },
  { p: 0.768, pos: [0.0,   15.38, -173.0], look: [0.0,  18.45, -206.0], alt: 1380 },
  { p: 0.792, pos: [0.0,   17.65, -180.8], look: [0.0,  19.20, -222.0], alt: 1540 },
  { p: 0.818, pos: [0.0,   18.05, -187.5], look: [0.0,  19.35, -226.0], alt: 1595 },
  // Act 4: Terrace 4 — Tianzhu Golden Summit 360° Sky-Mirror Sanctuary (sweeping elevated hero arc, +2.45m -> +3.65m!)
  { p: 0.855, pos: [-1.85, 18.45, -195.5], look: [0.35,  19.65, -229.2], alt: 1612 },
  { p: 0.895, pos: [0.0,   18.85, -203.0], look: [0.0,   19.95, -229.2], alt: 1612 },
  { p: 0.945, pos: [1.75,  19.25, -209.5], look: [-0.30, 20.15, -229.2], alt: 1612 },
  { p: 1.00,  pos: [0.0,   19.65, -214.0], look: [0.0,   20.35, -229.2], alt: 1612 }
];

const STAGES = [
  { maxP: 0.085, idx: 0, place: '玄岳门 · 寅时',   kicker: '序 · 启门｜治世玄岳 · 180M',       title: '治世玄岳 · 数智启山', desc: '穿过山门外围明代「治世玄岳」石牌坊，步入数字武当叠水天镜，开启世界文化遗产五幕云游之旅。' },
  { maxP: 0.295, idx: 1, place: '太子坡 · 卯时',   kicker: '第一境 · 建筑智慧｜太子坡 · 600M',  title: '九曲朱墙 · 一重天镜', desc: '沿青石御道缓行，感悟五云楼「一柱十二梁」暗合太极力学的榫卯原理，点击画窗或 3D 示意模型即可拆解细赏。' },
  { maxP: 0.395, idx: 2, place: '太极云桥 · 登高', kicker: '太极和合云桥｜600M → 780M',        title: '太极和合 · 踏云登高', desc: '脚下浮石随太极动静韵律拾级而上，鎏金太极云纹在山岚间缓缓流转，衔通太子坡与紫霄福地。' },
  { maxP: 0.565, idx: 3, place: '紫霄宫 · 辰时',   kicker: '第二境 · 皇家道观｜紫霄崇台 · 780M', title: '紫霄崇台 · 二重镜池', desc: '登临皇家道观紫霄宫，远瞻重檐歇山木构大殿与孔雀蓝琉璃瓦共映一池，伴清雅意境配乐致敬武当山宫观道乐非遗。' },
  { maxP: 0.785, idx: 4, place: '南岩绝壁 · 巳时', kicker: '第三境 · 绝壁古观｜南岩宫 · 1050M',  title: '绝壁生观 · 祈福问道', desc: '天人合一的崖窟丹宫与元代绝壁「龙头香」悬于云壑，远眺七十二峰云岚；穿一二三天门与太和宫即赴金顶。' },
  { maxP: 0.965, idx: 5, place: '天柱金顶 · 申时', kicker: '第四境 · 世界遗产｜天柱金顶 · 1612M', title: '祈福胜地 · 太极武当', desc: '穿云登临 1612 米天柱峰紫金城，仰观永乐铜铸太和宫金殿；可点击金殿细赏，或长按太极落印求取武当云海时辰笺。' },
  { maxP: 1.05,  idx: 6, place: '终章 · 全域行旅', kicker: '终 · 落地｜山上山下全域联动',       title: '云端漫游 · 山海可赴', desc: '继续向下滚动展开墨黛暗幕实拍画册与行旅索引：查阅武当实拍长卷、山下《武当一梦》与“太极之夜”攻略及官方指引。' }
];

/* ============================================================================
   3. RENDERER, SCENE, COMPOSER (Strict #141920 墨黛 Palette & Mobile Tiering)
   ============================================================================ */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.getElementById('gl-stage');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
let curDpr = maxDpr;
renderer.setPixelRatio(curDpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_ACT1 = new THREE.Color(0xc2d5e4);      // 晓雾天青 · 清透山岚
const FOG_ACT2 = new THREE.Color(0xcfdde8);      // 巳时晴岚 · 宣纸天光
const FOG_ACT3 = new THREE.Color(0xb2c6d6);      // 南岩青岚 · 崖谷云带
const FOG_MIST_GATE = new THREE.Color(0xe8d9c2); // 三天门暖金流云微曦
const FOG_ACT4 = new THREE.Color(0xedd9bc);      // 金顶破晓晨霞
scene.background = FOG_ACT1.clone();
scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);

// True Physically-Based IBL: Instant PMREM RoomEnvironment -> Dual Poly Haven 1K HDRI (Dawn Acts 1-3 & Sunrise Act 4)
const pmremGen = new THREE.PMREMGenerator(renderer);
pmremGen.compileEquirectangularShader();
let envFallbackTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
let envDawnTex = null;
let envSunriseTex = null;
let activeEnvKey = 'fallback';
scene.environment = envFallbackTex;
scene.environmentIntensity = 0.78;

const hdrLoader = new HDRLoader();
hdrLoader.load('/pbr/kiara_1_dawn_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  envDawnTex = pmremGen.fromEquirectangular(hdr).texture;
  hdr.dispose();
  if (activeEnvKey === 'fallback') {
    scene.environment = envDawnTex;
    activeEnvKey = 'dawn';
  }
}, undefined, () => {});
hdrLoader.load('/pbr/spruit_sunrise_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  envSunriseTex = pmremGen.fromEquirectangular(hdr).texture;
  hdr.dispose();
}, undefined, () => {});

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
  if (loadNote) loadNote.textContent = '武当古图实拍序幕与四重水镜云台已就绪';
  if (enterBtn) enterBtn.disabled = false;
  if (enterMutedBtn) enterMutedBtn.disabled = false;
  if (heroVeilEl) heroVeilEl.classList.add('ready');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  triggerSilentPreloadAndCompile();
}

function updatePreloader(dt) {
  if (heroReady) return;
  if (preloadTimedOut) {
    completeHeroPreloader();
    return;
  }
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
      uNormalMap: { value: null },
      uTime: { value: 0 },
      uRipples: { value: ripples },
      uCursorWorld: { value: new THREE.Vector3(999, yPos, 999) },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0108 },
      uWaterTint: { value: new THREE.Color(0x5c798c) },
      uMorningMix: { value: 0.0 }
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

        // Schlick Fresnel grazing mirror boost
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(V.y, 0.0, 1.0);
        float oneMinus = max(1.0 - ndv, 0.0001);
        float fres = oneMinus * oneMinus * oneMinus;
        vec3 waterCol = mix(uWaterTint, refl * color * 1.02, 0.78 + 0.18 * fres);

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
  // Assign shared waterNormalTex AFTER UniformsUtils.clone inside Reflector (prevents cloning unloaded Texture!)
  refl.material.uniforms.uNormalMap.value = waterNormalTex;
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(xCenter, yPos, zCenter);
  scene.add(refl);

  // High-gloss HDRI-reflecting celadon water plane shown ONLY when far away from this terrace
  const dormantGeo = circleRadius > 0
    ? new THREE.CircleGeometry(circleRadius, 64)
    : new THREE.PlaneGeometry(width, length);
  const dormant = new THREE.Mesh(
    dormantGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x3b586c,
      roughness: 0.08,
      metalness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45
    })
  );
  dormant.rotation.x = -Math.PI / 2;
  dormant.position.set(xCenter, yPos - 0.015, zCenter);
  dormant.visible = false;
  scene.add(dormant);

  return { refl, dormant, yPos };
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
  // Visual-perfection handoff: keep BOTH adjacent Reflectors active simultaneously across every stair transition
  // so no mirror pool ever snaps from dormant to mirror while visible in the frustum!
  const onFlags = [false, false, false, false];
  if (typeof camZ === 'number') {
    onFlags[0] = camZ > -76.0;
    onFlags[1] = camZ < -42.0 && camZ > -130.0;
    onFlags[2] = camZ < -92.0 && camZ > -192.0;
    onFlags[3] = camZ < -150.0;
  } else {
    onFlags[Math.max(0, Math.min(3, idx - 1))] = true;
  }
  for (let i = 0; i < mirrorTerraces.length; i++) {
    mirrorTerraces[i].refl.visible = onFlags[i];
    mirrorTerraces[i].dormant.visible = !onFlags[i];
  }
}
setActiveTerrace(1, 5.4);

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

// Procedural Authentic Ming Chiseled Wudang Bluestone Flagstone PBR Maps (replaces beach pebbles!)
function makeBluestoneMaps() {
  const S = 512;
  const hBuf = new Float32Array(S * S);
  const diffCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = norCv.width = rghCv.width = S;
  diffCv.height = norCv.height = rghCv.height = S;
  const dCtx = diffCv.getContext('2d');
  const nCtx = norCv.getContext('2d');
  const rCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(S, S);
  const nImg = nCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const hash2 = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const vnoise = (x, y, p) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(((ix % p) + p) % p, ((iy % p) + p) % p);
    const b = hash2((((ix + 1) % p) + p) % p, ((iy % p) + p) % p);
    const c = hash2(((ix % p) + p) % p, (((iy + 1) % p) + p) % p);
    const d = hash2((((ix + 1) % p) + p) % p, (((iy + 1) % p) + p) % p);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
  };

  const rows = 4, cols = 2;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const rowIdx = Math.floor(v * rows);
    const rowF = (v * rows) - rowIdx;
    const stagger = (rowIdx % 2) * 0.5;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const uStag = (u * cols + stagger) % cols;
      const colIdx = Math.floor(uStag);
      const colF = uStag - colIdx;

      const blockSeed = hash2(colIdx + rowIdx * 7.3, rowIdx * 13.7);
      const jv = Math.min(rowF, 1 - rowF) * rows;
      const jh = Math.min(colF, 1 - colF) * cols;
      const joint = Math.min(1, Math.min(jv, jh) / 0.042);
      const bevel = joint * joint * (3 - 2 * joint);

      // Authentic Ming hand-dressed parallel stone chisel tooling + mineral micro-grain
      const macro = vnoise(u * 8, v * 8, 8) * 0.55 + vnoise(u * 20, v * 20, 20) * 0.30 + vnoise(u * 48, v * 48, 48) * 0.15;
      const chisel = Math.sin((u * 96 + v * 28 + blockSeed * 9.0) * Math.PI * 2) * 0.5 + 0.5;
      const vein = Math.pow(Math.max(0, 1 - Math.abs(vnoise(u * 10 + 3, v * 10 + 1, 10) - 0.5) * 9.0), 2.0);

      const h = bevel * (0.64 + 0.22 * macro + 0.08 * chisel + 0.06 * blockSeed) + (1 - bevel) * 0.08;
      hBuf[y * S + x] = h;

      const idx = (y * S + x) * 4;
      const baseTone = 0.72 + (blockSeed - 0.5) * 0.14 + (macro - 0.5) * 0.18 + (chisel - 0.5) * 0.04;
      const jointDark = 0.42 + 0.58 * bevel;
      const r = Math.min(255, Math.max(0, Math.round((134 * baseTone + vein * 34) * jointDark)));
      const g = Math.min(255, Math.max(0, Math.round((146 * baseTone + vein * 36) * jointDark)));
      const b = Math.min(255, Math.max(0, Math.round((158 * baseTone + vein * 32) * jointDark)));
      dImg.data[idx] = r; dImg.data[idx + 1] = g; dImg.data[idx + 2] = b; dImg.data[idx + 3] = 255;

      const roughVal = Math.min(255, Math.max(80, Math.round((0.88 - bevel * 0.30 + (0.5 - macro) * 0.18) * 255)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal; rImg.data[idx + 3] = 255;
    }
  }
  const strength = 4.2;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * S + x) * 4;
      nImg.data[idx]     = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  };
  return { diff: mk(diffCv, true), nor: mk(norCv, false), rough: mk(rghCv, false) };
}

// Procedural Authentic Ming Peacock-Blue Glazed Cylindrical Barrel Tile PBR Maps (孔雀蓝筒瓦/板瓦瓦垄!)
function makeGlazedTileMaps() {
  const S = 512;
  const hBuf = new Float32Array(S * S);
  const diffCv = document.createElement('canvas');
  const norCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = norCv.width = rghCv.width = S;
  diffCv.height = norCv.height = rghCv.height = S;
  const dCtx = diffCv.getContext('2d');
  const nCtx = norCv.getContext('2d');
  const rCtx = rghCv.getContext('2d');
  const dImg = dCtx.createImageData(S, S);
  const nImg = nCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const flutes = 10;  // 10 semicircular barrel-tile flutes across UV.x
  const courses = 6;  // 6 stepped tile overlap joints along UV.y
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const cIdx = Math.floor(v * courses);
    const cF = (v * courses) - cIdx;
    // Overlapping tile step lip
    const stepLip = Math.min(1, cF / 0.14);
    const lapHeight = (0.18 * (1 - cF)) * stepLip;
    const lapAO = 0.62 + 0.38 * Math.min(1, cF / 0.22);

    for (let x = 0; x < S; x++) {
      const u = x / S;
      const fIdx = Math.floor(u * flutes);
      const fF = (u * flutes) - fIdx; // 0..1 within one barrel-tile + pan-tile cycle
      // Semicircular barrel ridge centered at fF = 0.5, concave pan valley near 0 & 1
      const distRidge = Math.abs(fF - 0.5) * 2.0; // 0 at crown, 1 at trough
      let barrelH;
      if (distRidge < 0.52) {
        const t = distRidge / 0.52;
        barrelH = 0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - t * t));
      } else {
        const t = (distRidge - 0.52) / 0.48;
        barrelH = 0.12 + 0.20 * (1 - Math.sin(t * Math.PI));
      }
      const kilnVar = Math.sin(fIdx * 4.7 + cIdx * 7.3) * 0.5 + 0.5;
      const glazeMicro = Math.sin((u * 42 + v * 36) * Math.PI * 2) * 0.015;
      const h = barrelH * 0.82 + lapHeight + glazeMicro;
      hBuf[y * S + x] = h;

      // Authentic kiln-fired Ming Wudang peacock-blue glaze (deep jewel jade-indigo valleys -> luminous turquoise crowns)
      const crownGlow = Math.pow(Math.max(0, barrelH), 1.35);
      const idx = (y * S + x) * 4;
      const r = Math.min(255, Math.max(0, Math.round((8 + crownGlow * 18 + kilnVar * 7) * lapAO)));
      const g = Math.min(255, Math.max(0, Math.round((44 + crownGlow * 54 + kilnVar * 14) * lapAO)));
      const b = Math.min(255, Math.max(0, Math.round((58 + crownGlow * 66 + kilnVar * 12) * lapAO)));
      dImg.data[idx] = r; dImg.data[idx + 1] = g; dImg.data[idx + 2] = b; dImg.data[idx + 3] = 255;

      // Vitrified ceramic glaze on convex crowns (roughness ~0.16), rain-patinated troughs (~0.44)
      const rgh = Math.min(255, Math.max(34, Math.round((0.46 - crownGlow * 0.28 + (1 - lapAO) * 0.16) * 255)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rgh; rImg.data[idx + 3] = 255;
    }
  }
  const strength = 5.5;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * S + x) * 4;
      nImg.data[idx]     = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  };
  return { diff: mk(diffCv, true), nor: mk(norCv, false), rough: mk(rghCv, false) };
}

const bluestoneMaps = makeBluestoneMaps();
const stoneDiff = bluestoneMaps.diff;
const stoneNor = bluestoneMaps.nor;
const stoneRough = bluestoneMaps.rough;
const tileMaps = makeGlazedTileMaps();

const woodDiff = loadTex('/pbr/wood_table_worn_diff.jpg', true, 1, 1);
woodDiff.wrapS = woodDiff.wrapT = THREE.RepeatWrapping;
const woodNor = loadTex('/pbr/wood_table_worn_nor.jpg', false, 1, 1);
woodNor.wrapS = woodNor.wrapT = THREE.RepeatWrapping;
const woodRough = loadTex('/pbr/wood_table_worn_rough.jpg', false, 1, 1);
woodRough.wrapS = woodRough.wrapT = THREE.RepeatWrapping;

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

const curSunDir = new THREE.Vector3(-0.56, 0.58, 0.34).normalize();
const curSunColor = new THREE.Color(1.06, 0.94, 0.78);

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
      uSunDir: { value: curSunDir.clone() },
      uSunColor: { value: curSunColor.clone() },
      uFogColor: { value: FOG_ACT1.clone() },
      uFogDensity: { value: 0.0108 },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        vec4 wp = wm * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(transpose(inverse(mat3(wm))) * normal);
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
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uMorningMix;
      uniform float uDawnMix;
      varying vec3 vW;
      varying vec3 vN;

      void main() {
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);

        // Smooth triplanar blending weights (eliminates UV tearing & seam pops on curved/angled walls!)
        vec3 tw = pow(an, vec3(5.0));
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        vec2 uvX = vW.zy * uUvScale;
        vec2 uvY = vW.xz * uUvScale;
        vec2 uvZ = vW.xy * uUvScale;

        vec3 tx = texture2D(uMap, uvX).rgb * tw.x
                + texture2D(uMap, uvY).rgb * tw.y
                + texture2D(uMap, uvZ).rgb * tw.z;
        vec3 txFar = texture2D(uMap, uvX * 0.27 + vec2(0.31, 0.17)).rgb * tw.x
                   + texture2D(uMap, uvY * 0.27 + vec2(0.31, 0.17)).rgb * tw.y
                   + texture2D(uMap, uvZ * 0.27 + vec2(0.31, 0.17)).rgb * tw.z;
        vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
        float rough = clamp(
          texture2D(uRoughMap, uvX).r * tw.x +
          texture2D(uRoughMap, uvY).r * tw.y +
          texture2D(uRoughMap, uvZ).r * tw.z,
          0.22, 0.96
        );

        // Smooth triplanar world-space normal perturbation
        vec3 worldPerturb = vec3(0.0, nX.y, nX.x) * tw.x
                          + vec3(nY.x, 0.0, nY.y) * tw.y
                          + vec3(nZ.x, nZ.y, 0.0) * tw.z;
        vec3 N = normalize(N0 + worldPerturb * uBumpGain);

        // Color-preserving mineral & lime-plaster patina modulation (NO grayscale crush!)
        float lumaFine = dot(tx, vec3(0.299, 0.587, 0.114));
        float lumaMacro = dot(txFar, vec3(0.299, 0.587, 0.114));
        vec3 txChroma = clamp(tx / max(lumaFine, 0.14), vec3(0.78), vec3(1.24));
        vec3 texTint = mix(vec3(1.0), txChroma, 0.55) * (0.68 + 0.52 * lumaFine) * (0.88 + 0.24 * lumaMacro);

        // Chiseled stone slab joints & Ming imperial plaster course lines
        float joint = 1.0;
        if (an.y > 0.72) {
          float jz = smoothstep(0.010, 0.036, abs(fract(vW.z * 0.55) - 0.5));
          float jx = smoothstep(0.010, 0.036, abs(fract(vW.x * 0.55) - 0.5));
          joint = mix(0.74, 1.0, jz * jx);
        } else if (uIsWall > 0.5) {
          float along = an.x > an.z ? vW.z : vW.x;
          float seamV = smoothstep(0.007, 0.022, abs(fract(along / 3.25) - 0.5));
          float courseH = smoothstep(0.006, 0.024, abs(fract(vW.y * 0.78) - 0.5));
          joint = mix(0.84, 1.0, seamV) * mix(0.92, 1.0, courseH);
        }

        // Continuous slope-interpolated floorY across ALL 3 stairways (eliminates floating mid-stair dark waterline!)
        float nz = -vW.z;
        float floorY = 0.0;
        floorY = mix(floorY, 3.6,  clamp((nz - 50.2) / 16.0, 0.0, 1.0));
        floorY = mix(floorY, 9.2,  clamp((nz - 101.2) / 20.0, 0.0, 1.0));
        floorY = mix(floorY, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
        float onStair = clamp(
          step(50.0, nz) * step(nz, 66.5) +
          step(101.0, nz) * step(nz, 121.5) +
          step(161.8, nz) * step(nz, 184.5),
          0.0, 1.0
        );
        float relY = max(vW.y - floorY, 0.0);
        float poolWetMask = 1.0 - onStair * 0.85;
        float aoBase = mix(mix(0.62, 0.86, onStair), 1.0, smoothstep(0.0, 0.82, relY));
        float wetBand = (1.0 - smoothstep(0.0, 0.52, relY)) * poolWetMask;
        float eaveH = nz > 173.0 ? 6.20 : (nz > 112.0 ? 5.60 : (nz > 62.0 ? 5.45 : 4.65));
        float aoTop = uIsWall > 0.5 ? mix(0.56, 1.0, smoothstep(0.0, 0.78, max(eaveH - relY, 0.0))) : 1.0;

        // Energy-conserving GGX PBR specular + dynamic 5-act sun direction synced with dirLight!
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vW);
        vec3 H = normalize(L + V);
        float ndl = max(dot(N, L), 0.0);
        float ndv = max(dot(N, V), 0.001);
        float ndh = max(dot(N, H), 0.0);
        float vdh = max(dot(V, H), 0.0);

        float effRough = clamp(rough * (1.0 - wetBand * 0.42), 0.14, 0.96);
        float a2 = effRough * effRough * effRough * effRough;
        float denom = (ndh * ndh) * (a2 - 1.0) + 1.0;
        float D = a2 / max(3.14159265 * denom * denom, 0.0005);
        float k = ((effRough + 1.0) * (effRough + 1.0)) * 0.125;
        float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
        float F0 = mix(0.04, 0.08, wetBand);
        float F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
        vec3 specBRDF = uSunColor * ((D * G * F) / max(4.0 * ndv * ndl + 0.001, 0.001)) * ndl * 0.85;

        float skyWash = mix(0.46, 0.58, uMorningMix) * (0.48 + 0.52 * max(N.y, 0.0));
        float sunDiff = ndl * mix(0.76, 0.94, max(uMorningMix, uDawnMix));
        float bounceFill = (1.0 - smoothstep(0.0, 2.8, relY)) * (1.0 - an.y) * 0.24 * poolWetMask;

        vec3 albedo = uBaseColor * texTint * joint * aoBase * aoTop;
        albedo = mix(albedo, albedo * vec3(0.78, 0.84, 0.86), wetBand * 0.48);

        vec3 skyCol = mix(vec3(0.74, 0.84, 0.94), vec3(0.95, 0.86, 0.72), uDawnMix * 0.68);
        vec3 lightAcc = skyCol * skyWash
                      + uSunColor * sunDiff
                      + vec3(0.74, 0.86, 0.95) * bounceFill;

        // Warm museum picture-lamp highlight + rotY-aligned & lift-softened 2D Box SDF contact shadows!
        float fShadow = 1.0;
        for (int i = 0; i < 14; i++) {
          vec3 sp = uSpotPos[i].xyz;
          float rotY = uSpotPos[i].w;
          vec2 hs = uSpotSize[i].xy;
          vec3 dv = vW - sp;
          if (dot(dv, dv) > 132.0) continue;

          float cR = cos(rotY);
          float sR = sin(rotY);
          // Transform world delta into painting's exact local frame (localX along width, localZ along normal)
          float lx = dv.x * cR - dv.z * sR;
          float lz = dv.x * sR + dv.z * cR;
          float ly = dv.y;

          float cone = exp(-((lx * lx) * 0.16 + (lz * lz) * 0.22 + ((ly - 0.34) * (ly - 0.34)) * 0.22));
          lightAcc += vec3(1.0, 0.88, 0.66) * cone * 0.46 * uSpotGain;

          if (uIsWall > 0.5 && abs(lz) < 0.48) {
            float lift = uSpotLift[i];
            vec2 q = abs(vec2(lx, ly + 0.06 + lift * 0.05)) - (hs - vec2(0.04, 0.03));
            float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
            float blur = 0.16 + lift * 0.32;
            float dark = mix(0.48, 0.82, lift);
            fShadow *= mix(dark, 1.0, smoothstep(-0.08, blur, sdf));
          }
        }

        vec3 col = albedo * lightAcc * fShadow + specBRDF;
        if (an.y > 0.65) {
          float rf = max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001);
          col += mix(vec3(0.76, 0.86, 0.94), vec3(0.98, 0.86, 0.68), uDawnMix * 0.6) * (rf * rf * rf) * (0.24 + wetBand * 0.24);
        }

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

const redWallMat = makeArchitecturalMat({ baseColorHex: 0x943225, texMap: plasterDiff, norMap: plasterNor, roughMap: plasterRough, uvScale: 0.28, bumpGain: 0.44, isWall: 1.0, spotGain: 1.0 });
const slateWallMat = makeArchitecturalMat({ baseColorHex: 0x7b8894, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.32, bumpGain: 0.48, isWall: 1.0, spotGain: 0.95 });
const basaltWallMat = makeArchitecturalMat({ baseColorHex: 0x45525f, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.34, bumpGain: 0.54, isWall: 1.0, spotGain: 0.35 });
const stoneMat = makeArchitecturalMat({ baseColorHex: 0x6b7884, texMap: stoneDiff, norMap: stoneNor, roughMap: stoneRough, uvScale: 0.42, bumpGain: 0.55, isWall: 0.0, spotGain: 0.85 });
const archMats = [redWallMat, slateWallMat, basaltWallMat, stoneMat];

const copingMat = new THREE.MeshStandardMaterial({ map: stoneDiff, normalMap: stoneNor, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: stoneRough, color: 0x677582, roughness: 0.66, metalness: 0.06, envMapIntensity: 0.9 });
const glazedTileMat = new THREE.MeshPhysicalMaterial({
  map: tileMaps.diff,
  normalMap: tileMaps.nor,
  normalScale: new THREE.Vector2(1.45, 1.45),
  roughnessMap: tileMaps.rough,
  color: 0xffffff,
  roughness: 0.28,
  metalness: 0.06,
  clearcoat: 0.78,
  clearcoatRoughness: 0.16,
  envMapIntensity: 1.05
});
// Authentic dark cedar-lacquer Ming eaves soffit & rafter board (望板椽木 — matte warm wood underside!)
const eaveSoffitMat = new THREE.MeshStandardMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.75, 0.75),
  roughnessMap: woodRough,
  color: 0x4b2f1f,
  roughness: 0.74,
  metalness: 0.02,
  envMapIntensity: 0.45
});
const glazedEaveMats = [glazedTileMat, eaveSoffitMat];
const bronzeMat = new THREE.MeshStandardMaterial({
  color: 0xd4ae62,
  roughness: 0.27,
  metalness: 0.88,
  envMapIntensity: 1.42
});
const timberMat = new THREE.MeshStandardMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.8, 0.8),
  roughnessMap: woodRough,
  color: 0x9b683e,
  roughness: 0.56,
  metalness: 0.04,
  envMapIntensity: 0.85
});
const redPillarMat = new THREE.MeshPhysicalMaterial({
  map: woodDiff,
  normalMap: woodNor,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughnessMap: woodRough,
  color: 0x8e271c,
  roughness: 0.34,
  metalness: 0.04,
  clearcoat: 0.68,
  clearcoatRoughness: 0.20,
  envMapIntensity: 1.05
});
const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

// Fresh Song-painting morning hemisphere + dynamic soft-shadow directional sunlight!
const hemiLight = new THREE.HemisphereLight(0xedf5fc, 0x8a98a6, 1.25);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
dirLight.position.set(-18, 24, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 96;
dirLight.shadow.camera.left = -26;
dirLight.shadow.camera.right = 26;
dirLight.shadow.camera.top = 26;
dirLight.shadow.camera.bottom = -26;
dirLight.shadow.bias = -0.0005;
dirLight.shadow.normalBias = 0.032;
scene.add(dirLight);
scene.add(dirLight.target);
const artifactSpot = new THREE.PointLight(0xffe9c2, 16, 16, 1.4);
artifactSpot.position.set(-1.5, 3.6, -42.2);
artifactSpot.castShadow = true;
artifactSpot.shadow.mapSize.set(512, 512);
artifactSpot.shadow.bias = -0.0012;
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

      // Eliminate equirectangular zenith-pole pinch & dark concentric bullseye ring in mirror-water reflections!
      float poleFade = smoothstep(0.76, 0.97, abs(vDir.y));
      vec3 zenithCol = mix(vec3(0.28, 0.44, 0.62), vec3(0.56, 0.52, 0.56), uDawnMix);
      col = mix(col, zenithCol, poleFade);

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

/* ============================================================================
   5A. CURVED MING GLAZED EAVE & SEAMLESS ARCHITECTURAL GEOMETRY BUILDERS
       Authentic concave Ming roof sweep (反宇举折) + upturned flying-eave lip
       + UV-aligned cylindrical barrel-tile flutes running perpendicular to ridge!
   ============================================================================ */
// Builds a single-slope concave curved Ming glazed eave oriented along Z (length = lenZ)
// Slopes downward from x = 0 (ridge, y = rise) to x = dirX * span (eave tip, y = upkick)
function makeMingCurvedEaveGeo(lenZ, span, rise = 0.52, upkick = 0.055, thick = 0.09, dirX = 1) {
  const segS = 8;
  const halfL = lenZ * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];

  const evalProfile = (s) => {
    // Concave Ming catenary-like sweep + delicate upward flying-eave lip kick at outer 25%
    const x = dirX * s * span;
    const baseCurve = Math.pow(1.0 - s, 1.85) * rise;
    const lipT = Math.max(0, (s - 0.72) / 0.28);
    const y = baseCurve + lipT * lipT * upkick;
    return [x, y];
  };

  // Top glazed-tile surface (UV.x = along Z for barrel-tile flutes; UV.y = along slope for drip courses)
  const addQuad = (p0, p1, p2, p3, u0, v0, u1, v1, flip = false) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };

  const uRep = lenZ * 0.72;
  const vRep = Math.max(0.45, span * 0.52);

  // Material group 0: Top Peacock-Blue Glazed Barrel Tiles + Outer Drip-Tile Lip (瓦当滴水)
  const tileStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS, s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0, -halfL], [x0, y0, halfL], [x1, y1, halfL], [x1, y1, -halfL],
      0, s0 * vRep, uRep, s1 * vRep, flipTop
    );
  }
  const [xe, ye] = evalProfile(1.0);
  addQuad(
    [xe, ye, -halfL], [xe, ye, halfL], [xe, ye - thick, halfL], [xe, ye - thick, -halfL],
    0, 0, uRep, 0.16, dirX < 0
  );
  const tileCount = indices.length - tileStartIdx;

  // Material group 1: Warm Dark Ming Cedar Timber Underside Soffit & Gable Ends (望板檐底木!)
  const soffitStartIdx = indices.length;
  for (let i = 0; i < segS; i++) {
    const s0 = i / segS, s1 = (i + 1) / segS;
    const [x0, y0] = evalProfile(s0);
    const [x1, y1] = evalProfile(s1);
    const flipTop = dirX < 0;
    addQuad(
      [x0, y0 - thick, -halfL], [x0, y0 - thick, halfL], [x1, y1 - thick, halfL], [x1, y1 - thick, -halfL],
      0, s0 * 1.4, lenZ * 0.45, s1 * 1.4, !flipTop
    );
    addQuad([x0, y0, halfL], [x0, y0 - thick, halfL], [x1, y1 - thick, halfL], [x1, y1, halfL], s0, 1, s1, 0, dirX < 0);
    addQuad([x0, y0, -halfL], [x0, y0 - thick, -halfL], [x1, y1 - thick, -halfL], [x1, y1, -halfL], s0, 1, s1, 0, dirX > 0);
  }
  const soffitCount = indices.length - soffitStartIdx;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(tileStartIdx, tileCount, 0);
  geo.addGroup(soffitStartIdx, soffitCount, 1);
  geo.computeVertexNormals();
  return geo;
}

// Builds a grand symmetrical double-slope curved Ming gateway / palace roof (spanning along X, slopes ±Z)
function addCurvedArchRoof(parent, {
  width = 14.0,
  halfSpanZ = 1.05,
  rise = 0.72,
  yBase = 6.2,
  zCenter = 0.0,
  castShadow = true
} = {}) {
  const grp = new THREE.Group();
  grp.position.set(0, yBase, zCenter);

  // Carved timber bracket eave cornice beam + rhythmic exposed rafter tails (斗拱托木与椽头)
  const timberBeam = new THREE.Mesh(new THREE.BoxGeometry(width - 0.55, 0.20, halfSpanZ * 1.15), timberMat);
  timberBeam.position.y = -0.06;
  timberBeam.castShadow = castShadow;
  timberBeam.receiveShadow = true;
  grp.add(timberBeam);

  const rafterCount = Math.max(8, Math.floor(width * 1.6));
  const rGeo = new THREE.BoxGeometry(0.065, 0.065, halfSpanZ * 1.88);
  for (let i = 0; i <= rafterCount; i++) {
    const rx = -width * 0.46 + (i / rafterCount) * (width * 0.92);
    const raf = new THREE.Mesh(rGeo, timberMat);
    raf.position.set(rx, 0.01, 0);
    grp.add(raf);
  }

  // Front (+Z) & Back (-Z) sweeping concave peacock-blue glazed tile slopes (warm dark cedar soffit underneath!)
  const slopeFGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, 1);
  const slopeF = new THREE.Mesh(slopeFGeo, glazedEaveMats);
  slopeF.rotation.y = -Math.PI / 2; // local +X -> world +Z, local Z -> world X
  slopeF.castShadow = castShadow;
  slopeF.receiveShadow = true;
  grp.add(slopeF);

  const slopeBGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, -1);
  const slopeB = new THREE.Mesh(slopeBGeo, glazedEaveMats);
  slopeB.rotation.y = -Math.PI / 2; // local -X -> world -Z
  slopeB.castShadow = castShadow;
  slopeB.receiveShadow = true;
  grp.add(slopeB);

  // Upturned gilded bronze main ridge (正脊) + twin sculpted Chiwen ridge finials (鸱吻翘尾)!
  const ridgeMain = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.15, 0.18), glazedTileMat);
  ridgeMain.position.y = rise + 0.05;
  const ridgeGold = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.07, 0.12), bronzeMat);
  ridgeGold.position.y = rise + 0.15;
  grp.add(ridgeMain, ridgeGold);

  for (const sd of [-1, 1]) {
    const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.16), bronzeMat);
    chiwen.position.set(sd * (width * 0.5 + 0.02), rise + 0.24, 0);
    chiwen.rotation.z = sd * -0.26;
    grp.add(chiwen);
  }

  parent.add(grp);
  return grp;
}

// --- A. TERRACE 1: SEAMLESS MITERED NINE-BEND RED WALL + 3 REAL PUNCHED MOON WINDOWS + CURVED GLAZED EAVE! ---
const WALL_H = 4.65;
const WALL_HALF_T = 0.31;
const MOON_WIN_ZS = [-10.2, -23.5, -35.0];
const MOON_HALF_W = 1.05;
const MOON_RADIUS = 0.68;
const MOON_CENTER_Y = 2.38;

function redWallMiterNormal(z) {
  const dx = redWallCenterX(z - 0.08) - redWallCenterX(z + 0.08);
  const dz = -0.16;
  const inv = 1.0 / Math.hypot(dx, dz);
  // Outward (+X) normal perpendicular to tangent (dx, dz)
  return [-dz * inv, dx * inv];
}

// Builds a watertight, vertex-shared curved wall ribbon between zStart (> zEnd) and zEnd with ZERO Z-fighting!
function buildMiteredRedWallRibbon(zStart, zEnd, steps = 10) {
  const yBot = -0.12, yTop = WALL_H - 0.10;
  const inPts = [], outPts = [];
  for (let i = 0; i <= steps; i++) {
    const z = zStart + (zEnd - zStart) * (i / steps);
    const cx = redWallCenterX(z);
    const [nx, nz] = redWallMiterNormal(z);
    inPts.push([cx - nx * WALL_HALF_T, z - nz * WALL_HALF_T]);
    outPts.push([cx + nx * WALL_HALF_T, z + nz * WALL_HALF_T]);
  }
  const pos = [];
  const idx = [];
  const pushQuad = (a, b, c, d) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < steps; i++) {
    const [ix0, iz0] = inPts[i], [ix1, iz1] = inPts[i + 1];
    const [ox0, oz0] = outPts[i], [ox1, oz1] = outPts[i + 1];
    // Inner face (-X toward courtyard)
    pushQuad([ix0, yBot, iz0], [ix0, yTop, iz0], [ix1, yTop, iz1], [ix1, yBot, iz1]);
    // Outer face (+X toward hillside)
    pushQuad([ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTop, oz1], [ox0, yTop, oz0]);
    // Top wall crown (+Y)
    pushQuad([ix0, yTop, iz0], [ox0, yTop, oz0], [ox1, yTop, oz1], [ix1, yTop, iz1]);
  }
  // End caps at zStart (+Z) & zEnd (-Z)
  pushQuad([inPts[0][0], yBot, inPts[0][1]], [outPts[0][0], yBot, outPts[0][1]], [outPts[0][0], yTop, outPts[0][1]], [inPts[0][0], yTop, inPts[0][1]]);
  const last = steps;
  pushQuad([inPts[last][0], yBot, inPts[last][1]], [inPts[last][0], yTop, inPts[last][1]], [outPts[last][0], yTop, outPts[last][1]], [outPts[last][0], yBot, outPts[last][1]]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, redWallMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Partition Nine-Bend Red Wall (+4.0 .. -51.0) into seamless non-overlapping curved spans + 3 real punched moon-window bays!
const solidWallSpans = [
  [4.0, MOON_WIN_ZS[0] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[0] - MOON_HALF_W, MOON_WIN_ZS[1] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[1] - MOON_HALF_W, MOON_WIN_ZS[2] + MOON_HALF_W, 10],
  [MOON_WIN_ZS[2] - MOON_HALF_W, -51.0, 12]
];
for (const [zs, ze, st] of solidWallSpans) {
  buildMiteredRedWallRibbon(zs, ze, st);
}

// 3 REAL Punched-Through Circular Ming Moon-Lattice Windows (红墙真穿洞月洞漏窗 — real sky & 72 peaks visible through hole!)
for (const az of MOON_WIN_ZS) {
  const zA = az + MOON_HALF_W;
  const zB = az - MOON_HALF_W;
  const xA = redWallCenterX(zA);
  const xB = redWallCenterX(zB);
  const vx = xA - xB;
  const vz = zA - zB;
  const panelW = Math.hypot(vx, vz) + 0.02;
  const rotY = Math.atan2(-vz, vx); // local +X along chord B->A, local +Z straight into courtyard (-X)!

  const winGrp = new THREE.Group();
  winGrp.position.set((xA + xB) * 0.5, 0, (zA + zB) * 0.5);
  winGrp.rotation.y = rotY;

  const panelShape = new THREE.Shape();
  panelShape.moveTo(-panelW * 0.5, -0.12);
  panelShape.lineTo(panelW * 0.5, -0.12);
  panelShape.lineTo(panelW * 0.5, WALL_H - 0.10);
  panelShape.lineTo(-panelW * 0.5, WALL_H - 0.10);
  panelShape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, MOON_CENTER_Y, MOON_RADIUS, 0, Math.PI * 2, true);
  panelShape.holes.push(hole);

  const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
    depth: WALL_HALF_T * 2,
    bevelEnabled: false,
    curveSegments: 32
  });
  panelGeo.translate(0, 0, -WALL_HALF_T);
  const panelMesh = new THREE.Mesh(panelGeo, redWallMat);
  panelMesh.castShadow = true;
  panelMesh.receiveShadow = true;
  winGrp.add(panelMesh);

  // Carved bronze circular reveal liner + twin molding rings + delicate Ming moon-window lattice (ZERO blue-sky sticker!)
  const revealLiner = new THREE.Mesh(
    new THREE.CylinderGeometry(MOON_RADIUS - 0.008, MOON_RADIUS - 0.008, WALL_HALF_T * 2 + 0.012, 32, 1, true),
    bronzeMat
  );
  revealLiner.rotation.x = Math.PI / 2;
  revealLiner.position.set(0, MOON_CENTER_Y, 0);
  revealLiner.material = bronzeMat.clone();
  revealLiner.material.side = THREE.BackSide;

  const ringFront = new THREE.Mesh(new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.048, 10, 32), bronzeMat);
  ringFront.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.01);
  const ringBack = new THREE.Mesh(new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.042, 10, 32), bronzeMat);
  ringBack.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.01);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.024, 8, 24), bronzeMat);
  innerRing.position.set(0, MOON_CENTER_Y, 0.0);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.96, 0.028, 0.036), bronzeMat);
  barH.position.set(0, MOON_CENTER_Y, 0.0);
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.028, MOON_RADIUS * 1.96, 0.036), bronzeMat);
  barV.position.set(0, MOON_CENTER_Y, 0.0);
  const diag1 = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026), bronzeMat);
  diag1.position.set(0, MOON_CENTER_Y, 0.0);
  diag1.rotation.z = Math.PI / 4;
  const diag2 = new THREE.Mesh(new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026), bronzeMat);
  diag2.position.set(0, MOON_CENTER_Y, 0.0);
  diag2.rotation.z = -Math.PI / 4;

  winGrp.add(revealLiner, ringFront, ringBack, innerRing, barH, barV, diag1, diag2);
  scene.add(winGrp);
}

// Single Continuous Seamless Curved Peacock-Blue Glazed Tile Roof Ribbon capping the entire 55m Nine-Bend Red Wall!
(function buildCurvedNineBendRoof() {
  const segsZ = 48;
  const profPts = [
    // [crossOffset (negative = courtyard -X overhang, positive = hillside +X), yOffset above WALL_H - 0.10, vFrac]
    [-0.68, 0.055, 1.00],
    [-0.50, 0.065, 0.74],
    [-0.32, 0.165, 0.48],
    [-0.14, 0.325, 0.22],
    [ 0.00, 0.455, 0.00],
    [ 0.14, 0.325, 0.22],
    [ 0.32, 0.165, 0.48],
    [ 0.50, 0.065, 0.74],
    [ 0.68, 0.055, 1.00]
  ];
  const P = profPts.length;
  const pos = [], uvs = [], idx = [];
  const ridgePos = [], ridgeIdx = [];
  const timberPos = [], timberIdx = [];
  let accArc = 0, prevX = redWallCenterX(4.2), prevZ = 4.2;

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ;
    const z = 4.2 - t * 55.4;
    const cx = redWallCenterX(z);
    if (i > 0) accArc += Math.hypot(cx - prevX, z - prevZ);
    prevX = cx; prevZ = z;
    const [nx, nz] = redWallMiterNormal(z);
    const uCoord = accArc * 0.72;

    for (let j = 0; j < P; j++) {
      const [off, dy, vf] = profPts[j];
      pos.push(cx + nx * off, (WALL_H - 0.10) + dy, z + nz * off);
      uvs.push(uCoord, vf * 0.58);
    }
    // Continuous bronze main ridge crown & timber fascia beam points
    const ry = WALL_H + 0.385;
    ridgePos.push(
      cx - nx * 0.065, ry, z - nz * 0.065,
      cx + nx * 0.065, ry, z + nz * 0.065,
      cx + nx * 0.055, ry + 0.085, z + nz * 0.055,
      cx - nx * 0.055, ry + 0.085, z - nz * 0.055
    );
    const ty = WALL_H - 0.12;
    timberPos.push(
      cx - nx * 0.44, ty - 0.12, z - nz * 0.44,
      cx + nx * 0.44, ty - 0.12, z + nz * 0.44,
      cx + nx * 0.48, ty + 0.06, z + nz * 0.48,
      cx - nx * 0.48, ty + 0.06, z - nz * 0.48
    );
  }
  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = (i + 1) * P + j;
      const c = (i + 1) * P + (j + 1);
      const d = i * P + (j + 1);
      // Winding verified for +Y outward normal on both slopes
      idx.push(a, d, c, a, c, b);
    }
    const r0 = i * 4, r1 = (i + 1) * 4;
    // Left, top, right faces of continuous bronze ridge & timber beam
    ridgeIdx.push(
      r0 + 0, r0 + 3, r1 + 3, r0 + 0, r1 + 3, r1 + 0,
      r0 + 3, r0 + 2, r1 + 2, r0 + 3, r1 + 2, r1 + 3,
      r0 + 2, r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2
    );
    timberIdx.push(
      r0 + 0, r0 + 3, r1 + 3, r0 + 0, r1 + 3, r1 + 0,
      r0 + 0, r1 + 0, r1 + 1, r0 + 0, r1 + 1, r0 + 1,
      r0 + 2, r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2
    );
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.setIndex(idx);
  roofGeo.computeVertexNormals();
  // Top glazed barrel-tile surface (FrontSide +Y normal)
  const roofMesh = new THREE.Mesh(roofGeo, glazedTileMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  scene.add(roofMesh);

  // Matching dark cedar timber eaves soffit underside (offset -0.075m, reversed winding for -Y normal!)
  const sofPos = new Float32Array(pos.length);
  for (let k = 0; k < pos.length; k += 3) {
    sofPos[k] = pos[k];
    sofPos[k + 1] = pos[k + 1] - 0.075;
    sofPos[k + 2] = pos[k + 2];
  }
  const sofIdx = [];
  for (let k = 0; k < idx.length; k += 3) {
    sofIdx.push(idx[k], idx[k + 2], idx[k + 1]);
  }
  const sofGeo = new THREE.BufferGeometry();
  sofGeo.setAttribute('position', new THREE.Float32BufferAttribute(sofPos, 3));
  sofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  sofGeo.setIndex(sofIdx);
  sofGeo.computeVertexNormals();
  const sofMesh = new THREE.Mesh(sofGeo, eaveSoffitMat);
  sofMesh.receiveShadow = true;
  scene.add(sofMesh);

  const ridgeGeo = new THREE.BufferGeometry();
  ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgePos, 3));
  ridgeGeo.setIndex(ridgeIdx);
  ridgeGeo.computeVertexNormals();
  const ridgeMesh = new THREE.Mesh(ridgeGeo, bronzeMat);
  ridgeMesh.castShadow = true;
  scene.add(ridgeMesh);

  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(timberPos, 3));
  tGeo.setIndex(timberIdx);
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, timberMat);
  tMesh.castShadow = true;
  tMesh.receiveShadow = true;
  scene.add(tMesh);
})();

// Left wet granite walkway + OPEN-AIR MING IMPERIAL COLONNADE (明代通透朱红游廊 + 曲面孔雀蓝琉璃挑檐 + 雕石望柱!)
const walkL1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 57.0), stoneMat);
walkL1.position.set(-5.15, -0.02, -21.8);
walkL1.receiveShadow = true;
scene.add(walkL1);
const curbL1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 57.0), stoneMat);
curbL1.position.set(-4.12, 0.09, -21.8);
curbL1.receiveShadow = true;
scene.add(curbL1);
const parapetL1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 55.0), stoneMat);
parapetL1.position.set(-6.05, 0.45, -21.8);
parapetL1.castShadow = true;
parapetL1.receiveShadow = true;
scene.add(parapetL1);
const railCapL1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 55.0), copingMat);
railCapL1.position.set(-6.05, 0.78, -21.8);
railCapL1.castShadow = true;
railCapL1.receiveShadow = true;
scene.add(railCapL1);

// Slender Ming Cinnabar Lacquer Colonnade Columns + Carved Timber Queti Brackets every 6.8m -> InstancedMesh batched (46 draw calls -> 6!)
const colZList = [];
const midPostZList = [];
for (let z = 1.0; z >= -47.0; z -= 6.8) {
  colZList.push(z);
  if (z - 3.4 >= -48.0) midPostZList.push(z - 3.4);
}
const instPlinth = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.20, 0.24, 0.28, 14), copingMat, colZList.length);
const instPillar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.125, 0.138, 3.35, 16), redPillarMat, colZList.length);
const instCollar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.155, 0.155, 0.09, 14), bronzeMat, colZList.length);
const instBracketCap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.76, 0.15, 0.28), timberMat, colZList.length);
instPlinth.castShadow = true; instPlinth.receiveShadow = true;
instPillar.castShadow = true; instPillar.receiveShadow = true;
instBracketCap.castShadow = true;
const _colDummy = new THREE.Object3D();
colZList.forEach((z, idx) => {
  _colDummy.rotation.set(0, 0, 0);
  _colDummy.scale.set(1, 1, 1);
  _colDummy.position.set(-6.02, 0.92, z); _colDummy.updateMatrix(); instPlinth.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-6.02, 2.72, z); _colDummy.updateMatrix(); instPillar.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-6.02, 4.22, z); _colDummy.updateMatrix(); instCollar.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.position.set(-5.86, 4.34, z); _colDummy.updateMatrix(); instBracketCap.setMatrixAt(idx, _colDummy.matrix);
});
instPlinth.instanceMatrix.needsUpdate = true;
instPillar.instanceMatrix.needsUpdate = true;
instCollar.instanceMatrix.needsUpdate = true;
instBracketCap.instanceMatrix.needsUpdate = true;
scene.add(instPlinth, instPillar, instCollar, instBracketCap);

const instMidPost = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.94, 0.26), stoneMat, midPostZList.length);
const instLotusBud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 10), bronzeMat, midPostZList.length);
instMidPost.castShadow = true;
midPostZList.forEach((mz, idx) => {
  _colDummy.rotation.set(0, 0, 0);
  _colDummy.scale.set(1, 1, 1);
  _colDummy.position.set(-6.05, 0.60, mz); _colDummy.updateMatrix(); instMidPost.setMatrixAt(idx, _colDummy.matrix);
  _colDummy.scale.set(1, 1.35, 1);
  _colDummy.position.set(-6.05, 1.15, mz); _colDummy.updateMatrix(); instLotusBud.setMatrixAt(idx, _colDummy.matrix);
});
instMidPost.instanceMatrix.needsUpdate = true;
instLotusBud.instanceMatrix.needsUpdate = true;
scene.add(instMidPost, instLotusBud);
const colBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 51.0), timberMat);
colBeam.position.set(-6.02, 4.38, -23.0);
colBeam.castShadow = true;
scene.add(colBeam);
const colGoldRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 51.0), bronzeMat);
colGoldRail.position.set(-5.88, 4.02, -23.0);
scene.add(colGoldRail);
// True Concave Curved Peacock-Blue Ming Glazed Colonnade Eaves (glazed tiles on top, warm cedar soffit underneath!)
const colEaveIn = new THREE.Mesh(makeMingCurvedEaveGeo(51.8, 1.55, 0.58, 0.065, 0.085, 1), glazedEaveMats);
colEaveIn.position.set(-6.22, 4.44, -23.0);
colEaveIn.castShadow = true;
colEaveIn.receiveShadow = true;
scene.add(colEaveIn);
const colEaveOut = new THREE.Mesh(makeMingCurvedEaveGeo(51.8, 0.92, 0.58, 0.055, 0.085, -1), glazedEaveMats);
colEaveOut.position.set(-6.22, 4.44, -23.0);
colEaveOut.castShadow = true;
scene.add(colEaveOut);
const colRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 51.9), bronzeMat);
colRidgeGold.position.set(-6.22, 5.06, -23.0);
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
      uPoolBounds: { value: new THREE.Vector4(-4.1, 5.3, -50.0, 5.4) },
      uPoolCircle: { value: new THREE.Vector3(0.0, -206.0, 0.0) }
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
      uniform vec3 uPoolCircle;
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
        // Strictly clip water-click ripple inside active terrace mirror pool (NEVER slices into walls/steps/plinths!)
        float poolMask = 1.0;
        if (uPoolCircle.z > 0.5) {
          float drC = length(vW.xz - uPoolCircle.xy);
          poolMask = 1.0 - smoothstep(uPoolCircle.z - 0.55, uPoolCircle.z - 0.05, drC);
        } else {
          float mx0 = smoothstep(uPoolBounds.x, uPoolBounds.x + 0.35, vW.x);
          float mx1 = 1.0 - smoothstep(uPoolBounds.y - 0.35, uPoolBounds.y, vW.x);
          float mz0 = smoothstep(uPoolBounds.z, uPoolBounds.z + 0.35, vW.z);
          float mz1 = 1.0 - smoothstep(uPoolBounds.w - 0.35, uPoolBounds.w, vW.z);
          poolMask = mx0 * mx1 * mz0 * mz1;
        }
        if (poolMask < 0.01) discard;
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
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

function spawnWaterClickFX(wx, wy, wz, targetMirror, nowSec) {
  // 1. Clean natural mirror-water refraction ripple + subtle delayed harmonic
  triggerRipple(targetMirror, wx, wz, 1.35, nowSec);
  setTimeout(() => {
    if (!glPaused) triggerRipple(targetMirror, wx, wz, 0.75, simTime);
  }, 210);

  // 2. Restrained 4.6m Ink-Ivory Concentric Ripple (clipped cleanly to active terrace mirror pool!)
  const ring = waterClickRings[waterRingCursor];
  waterRingCursor = (waterRingCursor + 1) % WATER_RING_POOL;
  ring.mesh.position.set(wx, wy + 0.024, wz);
  ring.spire.position.set(wx, wy + 0.36, wz);
  ring.startTime = nowSec;
  if (wy < 1.5) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-4.05, 5.25, -49.8, 5.4);
  } else if (wy < 6.0) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-4.20, 4.20, -100.6, -66.6);
  } else if (wy < 12.0) {
    ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
    ring.mat.uniforms.uPoolBounds.value.set(-4.12, 4.28, -161.5, -121.6);
  } else {
    ring.mat.uniforms.uPoolCircle.value.set(0.0, -206.0, 24.4);
  }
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

  // 5. Spatial Pentatonic Daoist Water-Drop & Guqin Silk-String Harmonic (水镜抚琴)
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
    ctx.font = `500 ${mainSize}px "WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif`;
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

        // Ultra-delicate wide radial Xuan-morning atmospheric cloud-pillow behind the inscription (keeps strokes crystal clear over bright dawn sky!)
        vec2 vc = (vUv - vec2(0.5, 0.52)) * vec2(2.0, 2.2);
        float mistVeil = exp(-dot(vc, vc) * 1.45) * 0.24 * (1.0 - uDissolve) * uReveal;
        vec3 auraCol = vec3(0.94, 0.94, 0.92);

        float strokeA = aGlyph * keepR * keepD;
        float totalA = clamp((strokeA + mistVeil) * uOpacity, 0.0, 1.0);
        if (totalA < 0.004) discard;

        vec3 finalCol = mix(auraCol, inkCol, clamp(strokeA / max(strokeA + mistVeil * 0.72, 0.001), 0.0, 1.0));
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
    sub: '第一境 · 太子坡九曲红墙 · ALT 600M'
  },
  {
    x: 0.0, yBase: 0.52, z: -47.0,
    inFar: 15.0, inNear: 8.8, outFar: 6.8, outNear: 3.1,
    line1: '一柱凌空十二梁', line2: '全木榫卯无钉成',
    sub: '五云楼顶层穿斗榫卯示意 · 600M → 780M'
  },
  {
    x: 0.0, yBase: 2.75, z: -62.5,
    inFar: 14.5, inNear: 8.4, outFar: 6.8, outNear: 3.1,
    line1: '太极和合越清岚', line2: '一步抬升一重天',
    sub: '太极云桥 · 踏云登高 · 600M → 780M'
  },
  {
    x: 0.0, yBase: TERRACE2_Y + 0.44, z: -84.6,
    inFar: 17.5, inNear: 10.0, outFar: 7.2, outNear: 3.1,
    line1: '紫霄崇台映晴空', line2: '重檐歇山出云间',
    sub: '第二境 · 紫霄福地 · ALT 780M'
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

// Grand Sweeping Curved Ming Peacock-Blue Glazed Palace Roof crowning the Zixiao Archway!
zixiaoArch.castShadow = true;
zixiaoArch.receiveShadow = true;
// Solid carved Sumeru bluestone bastion piers grounding the Zixiao Archway shoulders cleanly into Terrace 1 mirror water!
for (const sd of [-1, 1]) {
  const bastion = new THREE.Mesh(new THREE.BoxGeometry(3.2, TERRACE2_Y + 0.12, 1.38), slateWallMat);
  bastion.position.set(sd * 5.05, TERRACE2_Y * 0.5 - 0.04, STAIR_Z1 - 0.36);
  bastion.castShadow = true;
  bastion.receiveShadow = true;
  const bCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 1.54), copingMat);
  bCap.position.set(sd * 5.05, TERRACE2_Y + 0.02, STAIR_Z1 - 0.36);
  const bGold = new THREE.Mesh(new THREE.BoxGeometry(3.40, 0.04, 1.56), bronzeMat);
  bGold.position.set(sd * 5.05, TERRACE2_Y - 0.10, STAIR_Z1 - 0.36);
  scene.add(bastion, bCap, bGold);
}
addCurvedArchRoof(scene, {
  width: 14.3,
  halfSpanZ: 1.12,
  rise: 0.78,
  yBase: TERRACE2_Y + 6.26,
  zCenter: STAIR_Z1 - 0.36,
  castShadow: true
});

// TERRACE 2: OPEN-AIR MING IMPERIAL CLOISTER COURTYARD (紫霄崇台露天井庭 — cinnabar walls, Sumeru stone dado,
// lacquered columns, twin inward-projecting curved peacock-blue glazed cloister eaves framing open sky!)
for (const sd of [-1, 1]) {
  // Lower carved Sumeru bluestone plinth dado (须弥座石基)
  const dado = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 42.0), slateWallMat);
  dado.position.set(sd * 6.14, TERRACE2_Y + 0.48, -87.2);
  dado.receiveShadow = true;
  scene.add(dado);
  const dadoCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.10, 42.1), copingMat);
  dadoCap.position.set(sd * 6.12, TERRACE2_Y + 0.99, -87.2);
  scene.add(dadoCap);

  // Rich Ming Cinnabar Imperial Courtyard Wall above Sumeru dado (replaces cold indoor grey pool corridor!)
  const uw = new THREE.Mesh(new THREE.BoxGeometry(0.66, 4.52, 42.0), redWallMat);
  uw.position.set(sd * 6.16, TERRACE2_Y + 3.26, -87.2);
  uw.castShadow = true;
  uw.receiveShadow = true;
  scene.add(uw);

  // Carved timber eave tie-beam (额枋) + subtle gold frieze band under the projecting cloister eave
  const friezeTimber = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 41.8), timberMat);
  friezeTimber.position.set(sd * 5.74, TERRACE2_Y + 5.18, -87.2);
  friezeTimber.castShadow = true;
  scene.add(friezeTimber);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 41.6), bronzeMat);
  goldTrim.position.set(sd * 5.72, TERRACE2_Y + 4.92, -87.2);
  scene.add(goldTrim);

  // Sculpted lacquered cinnabar columns + carved stone drum plinths + octagonal palace lanterns at each bay!
  for (const pz of [-71.2, -80.0, -88.8, -96.8]) {
    const cPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.25, 0.24, 14), copingMat);
    cPlinth.position.set(sd * 5.66, TERRACE2_Y + 0.26, pz);
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.148, 4.86, 16), redPillarMat);
    colMesh.position.set(sd * 5.66, TERRACE2_Y + 2.78, pz);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    const cCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), bronzeMat);
    cCollar.position.set(sd * 5.66, TERRACE2_Y + 5.04, pz);
    // Projecting timber dougong bracket supporting the inward-cantilevered cloister eave
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.26), timberMat);
    bracket.position.set(sd * 5.38, TERRACE2_Y + 5.26, pz);
    bracket.castShadow = true;
    scene.add(cPlinth, colMesh, cCollar, bracket);

    // Warm octagonal Ming palace lantern suspended gracefully beneath the projecting cloister eave!
    if (pz === -71.2 || pz === -88.8) {
      const lx = sd * 5.05;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6), bronzeMat);
      rod.position.set(lx, TERRACE2_Y + 4.88, pz);
      const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 8), glazedTileMat);
      lRoof.position.set(lx, TERRACE2_Y + 4.58, pz);
      const lCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.30, 8), lampGlowMat);
      lCore.position.set(lx, TERRACE2_Y + 4.38, pz);
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.05, 8), bronzeMat);
      lBase.position.set(lx, TERRACE2_Y + 4.21, pz);
      scene.add(rod, lRoof, lCore, lBase);
    }
  }

  // Twin Inward-Cantilevered Curved Peacock-Blue Glazed Cloister Eaves (framing 7.8m wide open sky overhead!)
  const clEaveIn = new THREE.Mesh(
    makeMingCurvedEaveGeo(42.2, 1.88, 0.68, 0.075, 0.09, -sd),
    glazedEaveMats
  );
  clEaveIn.position.set(sd * 6.08, TERRACE2_Y + 5.28, -87.2);
  clEaveIn.castShadow = true;
  clEaveIn.receiveShadow = true;
  scene.add(clEaveIn);
  const clEaveOut = new THREE.Mesh(
    makeMingCurvedEaveGeo(42.2, 0.85, 0.68, 0.05, 0.09, sd),
    glazedEaveMats
  );
  clEaveOut.position.set(sd * 6.08, TERRACE2_Y + 5.28, -87.2);
  scene.add(clEaveOut);
  const clRidge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 42.4), bronzeMat);
  clRidge.position.set(sd * 6.08, TERRACE2_Y + 6.00, -87.2);
  scene.add(clRidge);

  const walkway2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 42.0), stoneMat);
  walkway2.position.set(sd * 5.05, TERRACE2_Y + 0.02, -87.2);
  walkway2.receiveShadow = true;
  scene.add(walkway2);
}
// Open north end of Terrace 2 (z = -101.2) hands off cleanly to buildActs3And4's sculpted 「紫霄出云门」 archway!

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
function makeMountainRing({ radius, height, yPos, seed, baseH, amp, peakColA, peakColB, rimGain, cloudBelt, fogBlend = 0.26, parallaxZ = 0.72 }) {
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
        // Layered jagged Wudang 72-peaks craggy silhouette (pure natural peaks, ZERO blocky pixel pavilion!)
        float h = ${baseH.toFixed(3)}
          + ${(amp * 0.46).toFixed(3)} * sin(a * 3.0 + 0.5)
          + ${(amp * 0.28).toFixed(3)} * abs(cos(a * 5.0 - 1.2))
          + ${(amp * 0.16).toFixed(3)} * sin(a * 11.0 + 2.1)
          + ${(amp * 0.08).toFixed(3)} * cos(a * 23.0 - 0.7)
          + ${(amp * 0.04).toFixed(3)} * sin(a * 41.0 + 1.4);

        float mtn = 1.0 - smoothstep(h - 0.010, h + 0.010, vUv.y);
        if (mtn < 0.01) discard;

        // Song-painting blue-green aerial perspective (《千里江山图》淡青绿叠嶂 + 宣纸白山腰云海!)
        float valleyMist = smoothstep(0.10, 0.54, vUv.y);
        float ridgeBand = smoothstep(h - 0.07, h, vUv.y);
        vec3 baseCol = mix(vec3(${peakColA}), vec3(${peakColB}), uMorningMix);
        baseCol = mix(baseCol, baseCol * vec3(1.05, 0.94, 0.82), uDawnMix * 0.55);
        vec3 mistBase = mix(uFogColor * 0.92, vec3(0.86, 0.90, 0.92), 0.35 + 0.25 * uMorningMix);
        mistBase = mix(mistBase, vec3(0.94, 0.86, 0.72), uDawnMix * 0.72);
        vec3 col = mix(mistBase, baseCol, valleyMist);
        // Subtle morning sunlight cream-gold kissing the mountain crests (brightening to dawn gold in Act 4!)
        vec3 rimCol = mix(vec3(0.88, 0.86, 0.78), vec3(0.95, 0.91, 0.80), uMorningMix);
        rimCol = mix(rimCol, vec3(1.00, 0.85, 0.56), uDawnMix);
        col = mix(col, rimCol, ridgeBand * (${rimGain.toFixed(2)} + uDawnMix * 0.34));

        // Sweeping luminous Xuan-white mountain-waist cloud sea ribbon!
        float cWave = 0.5 + 0.5 * sin(a * 4.0 + uTime * 0.08 + vUv.y * 12.0);
        float beltD = (vUv.y - 0.34) / 0.13;
        float belt = exp(-(beltD * beltD)) * (0.55 + 0.45 * cWave) * ${cloudBelt.toFixed(2)};
        vec3 cloudCol = mix(uFogColor * 1.02, vec3(0.94, 0.95, 0.94), 0.45 + 0.20 * uMorningMix);
        cloudCol = mix(cloudCol, vec3(0.97, 0.89, 0.74), uDawnMix * 0.78);
        col = mix(col, cloudCol, clamp(belt, 0.0, 0.82));
        // Aerial atmospheric integration with real 5-act uFogColor
        col = mix(col, uFogColor, ${(fogBlend).toFixed(2)} * (1.0 - ridgeBand * 0.45));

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
  return { mat, mesh, baseY: yPos, baseZ: -48, parallaxZ };
}

const mountainRingEntries = [
  // Far Tianzhu 72-peaks range (higher parallaxZ = slower apparent motion = truly distant horizon!)
  makeMountainRing({
    radius: 138, height: 122, yPos: 36, seed: 0.7, baseH: 0.49, amp: 0.25,
    peakColA: '0.38, 0.52, 0.63', peakColB: '0.46, 0.59, 0.70',
    rimGain: 0.26, cloudBelt: 0.64, fogBlend: 0.34, parallaxZ: 0.84
  }),
  // Mid Wudang layered peaks (closer parallaxZ = moves noticeably faster than far peaks!)
  makeMountainRing({
    radius: 96, height: 82, yPos: 20, seed: 2.6, baseH: 0.43, amp: 0.24,
    peakColA: '0.24, 0.39, 0.50', peakColB: '0.31, 0.46, 0.56',
    rimGain: 0.18, cloudBelt: 0.72, fogBlend: 0.18, parallaxZ: 0.58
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

// REAL Photographic Drifting Sunlit Mountain Cloud Sprites (fresh ShaderMaterial per sprite -> ZERO Texture.clone warning!)
function makeCloudSheetMat(tex, opacity = 0.52) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uMorningMix: { value: 0.0 },
      uOpacity: { value: opacity }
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
      uniform float uMorningMix;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vec4 s = texture2D(uMap, vUv);
        if (s.a < 0.015) discard;
        // Soft near-camera fade so clouds part gracefully instead of smearing across the lens!
        float camDist = length(cameraPosition - vW);
        float nearFade = smoothstep(4.5, 13.0, camDist);
        // Sunlit silver-cream crown + cool azure-slate cloud underside (linear RGB)
        float topLight = smoothstep(0.14, 0.90, vUv.y);
        vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.54, 0.64, 0.74), uMorningMix);
        vec3 crown = mix(vec3(1.04, 1.02, 0.98), vec3(1.06, 1.00, 0.90), uMorningMix);
        vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, crown, topLight);
        gl_FragColor = vec4(col, s.a * uOpacity * nearFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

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
  const mat = makeCloudSheetMat(cloudPuffTexs[texIdx % cloudPuffTexs.length], op);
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

WINDOWS.forEach((win, winIdx) => {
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
  for (const r of [topRail, botRail, leftRail, rightRail]) {
    r.castShadow = true;
    r.receiveShadow = true;
  }
  grp.add(topRail, botRail, leftRail, rightRail);

  // Wall-anchored static mount group for cantilevered museum picture-lamp, arms & spotlight cone
  // (stays firmly bolted to the wall when the painting glides forward +0.36m during close inspection!)
  const mountGrp = new THREE.Group();
  mountGrp.position.set(win.pos[0], win.pos[1], win.pos[2]);
  mountGrp.rotation.y = win.rotY;

  const lampW = win.w * 0.54;
  const lampY = win.h * 0.5 + 0.34;
  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.045, 0.075), bronzeMat);
  lampBar.position.set(0, lampY, 0.36);
  lampBar.castShadow = true;
  const lampFilament = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.88, 0.016, 0.036), lampGlowMat);
  lampFilament.position.set(0, lampY - 0.025, 0.36);
  for (const ax of [-lampW * 0.34, lampW * 0.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.36), bronzeMat);
    arm.position.set(ax, lampY + 0.01, 0.18);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.024, 10), bronzeMat);
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(ax, lampY + 0.01, 0.01);
    mountGrp.add(arm, rosette);
  }
  // Soft overhead warm-gold gallery spotlight wash cone (signals clickable artwork from afar!)
  const spotConeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.25 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float y = 1.0 - vUv.y; // 0 at lamp -> 1 at bottom of frame
        float halfW = mix(0.20, 0.50, y);
        float x = abs(vUv.x - 0.5);
        float cone = (1.0 - smoothstep(halfW * 0.35, halfW, x)) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.28, 1.0, y));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6);
        float a = cone * uIntensity * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.48), a);
      }
    `
  });
  const spotCone = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.38, win.h * 1.32), spotConeMat);
  spotCone.position.set(0, 0.14, 0.14);
  spotCone.renderOrder = 4;
  mountGrp.add(lampBar, lampFilament, spotCone);
  scene.add(mountGrp);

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
    winIdx,
    group: grp,
    mountGrp,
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
   8. INTERACTIVE 3D 「一柱十二梁」 PURE-TIMBER TRUE-CHAMFERED GLB ARTIFACT
      True 45° chamfered multi-node glTF 2.0 (/twelve_beams_baked.glb?v=4,
      8,192 tris + split static/movable AO + real HDRI IBL + soft shadows!)
   ============================================================================ */
const artifactGroup = new THREE.Group();
artifactGroup.position.set(-2.35, 1.55, -43.2);
scene.add(artifactGroup);

// Dark stone museum plinth rising out of the mirror pool
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 1.25, 24), stoneMat);
plinth.position.y = -1.0;
plinth.castShadow = true;
plinth.receiveShadow = true;
artifactGroup.add(plinth);
const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.026, 12, 36), bronzeMat);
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
    const tenonCap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.115, 0.08), timberMat);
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

// Conceptual True-Chamfered glTF 2.0 「一柱十二梁」 Mortise-and-Tenon Model (纯木梁枋 + 硬木楔榫 + 展示托座，无金属箍钉)
const glbMovables = [];
let beamsGlbLoaded = false;
const beamsGltfLoader = new GLTFLoader(loadMgr);
beamsGltfLoader.load('/twelve_beams_baked.glb?v=4', (gltf) => {
  const glbRoot = gltf.scene;
  glbRoot.scale.setScalar(0.68);
  glbRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mName = obj.material?.name || '';
    if (mName.includes('Stone')) {
      obj.material = new THREE.MeshStandardMaterial({
        map: stoneDiff,
        normalMap: stoneNor,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: stoneRough,
        color: 0x76828e,
        roughness: 0.72,
        metalness: 0.06,
        envMapIntensity: 0.95,
        vertexColors: true
      });
    } else if (mName.includes('Hardwood') || mName.includes('Wedge') || mName.includes('Bronze')) {
      obj.material = new THREE.MeshPhysicalMaterial({
        map: woodDiff,
        normalMap: woodNor,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: woodRough,
        color: 0x5c341d,
        roughness: 0.46,
        metalness: 0.02,
        clearcoat: 0.35,
        clearcoatRoughness: 0.32,
        envMapIntensity: 1.05,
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
      obj.material = new THREE.MeshPhysicalMaterial({
        map: woodDiff,
        normalMap: woodNor,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: woodRough,
        color: 0x992e22,
        roughness: 0.32,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.12,
        vertexColors: true
      });
    } else {
      obj.material = new THREE.MeshPhysicalMaterial({
        map: woodDiff,
        normalMap: woodNor,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: woodRough,
        color: 0xb17144,
        roughness: 0.46,
        metalness: 0.04,
        clearcoat: 0.28,
        clearcoatRoughness: 0.36,
        envMapIntensity: 1.08,
        vertexColors: true
      });
    }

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
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedTileMat,
    glazedEaveMats,
    bluestoneMaps,
    fogColor: FOG_ACT1
  },
  helpers: {
    makeMingCurvedEaveGeo,
    addCurvedArchRoof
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
   9. SUBTLE CINEMATIC POST-PROCESSING (4x MSAA HalfFloat RT + OutputPass BEFORE cinePass!)
      Ensures razor-sharp desktop MSAA edges & sRGB-space perceptual mist/vignette/grain!
   ============================================================================ */
let composer = null;
let composerTarget = null;
let cinePass = null;
if (!isMobile) {
  composerTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * curDpr)),
    Math.max(1, Math.floor(window.innerHeight * curDpr)),
    {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0
    }
  );
  composer = new EffectComposer(renderer, composerTarget);
  composer.setPixelRatio(curDpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  // OutputPass runs FIRST (ACES Filmic tone mapping + linear -> sRGB encoding)
  composer.addPass(new OutputPass());
  // cinePass runs AFTER OutputPass in perceptual sRGB space (zero gamma-amplified dark noise or washed-out linear mist!)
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

        // Soft perceptual sRGB cloud-parting mist luminescence when passing gates or ascending stairs
        if (uPortalMist > 0.005) {
          float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.06, 0.45, r2));
          col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.28));
        }

        // Ultra-airy Song-painting daylight edge vignette (in perceptual sRGB!)
        float vigAmt = 0.055 + 0.14 * uInspectVig;
        float vig = 1.0 - smoothstep(0.32, 0.86, r2) * vigAmt;
        col *= vig;

        // Ultra-fine perceptual sRGB Xuan-paper micro-grain (18 fps locked, zero shadow banding!)
        float gt = floor(uTime * 18.0);
        float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.0055;
        col += vec3(gr);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  });
  composer.addPass(cinePass);
}

/* ============================================================================
   10. UNIFIED SPATIAL WEB AUDIO 5-ACT ENGINE (v7-audio-engine.js)
       Single AudioContext · 3.2s Altitude-Adaptive Mountain/Hall Convolver IR
       Master Soft Limiter · Equal-Power Crossfades · Diatonic C/Am/Dm Mastering
       Act 1 (600m Red Wall)    : Ripples (-16 LUFS, C/Am) + Stereo Brook
       Act 2-3 (780m->1050m)    : Meditation Impromptu 02 (-16 LUFS, C/Am) + Pine Wind
       Act 4 (1612m Summit)     : Water Lily (-16 LUFS, Dm) + Ming Bronze Bell (C3)
       Act 5 (Epilogue Gallery) : Museum Underscore + Stone Seal & Xuan-Paper Foley
   ============================================================================ */
let audioOn = false;
let scene3DAudioStarted = false;
let lastChimeTerrace = 0;
let midDeferTimer = 0;
let summitDeferTimer = 0;
let lastEpilogueAudioFrac = 0;

function updateEpilogueAudio(frac) {
  lastEpilogueAudioFrac = frac;
  if (!audioOn) return;
  wudangAudio.updateEpilogueMix(frac);
}

async function initAudio({ fadeSec = 1.6, playEntryBell = true } = {}) {
  audioOn = true;
  scene3DAudioStarted = true;
  syncAudioUI();
  await wudangAudio.startScene3D({
    fadeSec,
    playEntryBell,
    currentP,
    inEpilogue
  });
  if (inEpilogue) {
    updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
  }

  // Staged deferred preloading for Acts 2-4 (zero network contention on Act 1 reveal)
  if (currentP >= 0.24) {
    wudangAudio.ensureMidTracks({ inEpilogue, epilogueFrac: lastEpilogueAudioFrac });
  } else if (!midDeferTimer) {
    midDeferTimer = setTimeout(() => {
      midDeferTimer = 0;
      wudangAudio.ensureMidTracks({ inEpilogue, epilogueFrac: lastEpilogueAudioFrac });
    }, 1500);
  }
  if (currentP >= 0.56) {
    wudangAudio.ensureSummitTrack();
  } else if (!summitDeferTimer) {
    summitDeferTimer = setTimeout(() => {
      summitDeferTimer = 0;
      wudangAudio.ensureSummitTrack();
    }, 3200);
  }
}

function playWaterDropChime(wx, wz) {
  if (!audioOn) return;
  wudangAudio.playWaterDropChime(wx, wz, camera);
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
  if (!wudangAudio.hasContext() || !scene3DAudioStarted) {
    preferredSound = true;
    initAudio({ fadeSec: 0.9, playEntryBell: false });
    return;
  }
  audioOn = !audioOn;
  preferredSound = audioOn;
  wudangAudio.setSoundEnabled(audioOn, 0.35);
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
let lastKnownAlt = 180;

const SHICHEN_STOPS = [
  ...WINDOWS.map((w) => ({
    id: w.id,
    title: w.title,
    altitudeM: w.altitudeM,
    actId: w.actId,
    motifId: w.motifId
  })),
  { id: 'twelve_beams', title: TWELVE_BEAMS_INFO.title, altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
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
let virtualSyncUntil = 0;
let lastSyncedScrollY = -9999;
let activeScrollTween = null;

function cancelScrollTween() {
  if (activeScrollTween) {
    activeScrollTween.kill();
    activeScrollTween = null;
  }
}

function syncWindowScroll(y, guardMs = 360) {
  isVirtualScrollSync = true;
  lastSyncedScrollY = Math.round(y);
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + guardMs);
  window.scrollTo(0, y);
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
    const sy = window.scrollY || window.pageYOffset || 0;
    if (!entered || isVirtualScrollSync || performance.now() < virtualSyncUntil) return;
    if (Math.abs(sy - lastSyncedScrollY) <= 10) return;
    cancelEntryGlide();
    cancelScrollTween();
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
  if (entryRippleTimer) {
    clearTimeout(entryRippleTimer);
    entryRippleTimer = 0;
  }
}

// Single-source-of-truth wheel & native-touch scroll engine (syncs window.scrollY to targetP only, yields cleanly to 2D Epilogue & Modals!)
let wheelExitGuard = 0;
window.addEventListener('wheel', (e) => {
  if (!entered || interludeActive || portalZooming) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  const maxS = getTrackMaxScroll();
  const sy = window.scrollY || window.pageYOffset || 0;
  if (sy > maxS + 4) return;
  cancelEntryGlide();
  cancelScrollTween();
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
  syncWindowScroll(targetP * maxS, 140);
  wakeAltRuler();
}, { passive: false });

// Let native touch scrolling drive ScrollTrigger -> targetP smoothly without fighting!
window.addEventListener('touchstart', (e) => {
  if (!entered || interludeActive || portalZooming || inspecting || e.touches.length !== 1) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if ((window.scrollY || window.pageYOffset || 0) > getTrackMaxScroll() + 4) return;
  cancelEntryGlide();
  cancelScrollTween();
}, { passive: true });

function restore3DFromEpilogue(p = 0.88) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  cancelScrollTween();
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
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + 720);
  window.scrollTo({ top: clamped * maxS, behavior: prefersReduced ? 'auto' : 'smooth' });
  setTimeout(() => { isVirtualScrollSync = false; }, 680);
  targetP = clamped;
  currentP = clamped;
  const s = sampleRoute(clamped);
  camCurPos.copy(s.pos);
  camCurLook.copy(s.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);
  setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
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
  cancelScrollTween();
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
      syncWindowScroll(destY, 220);
      syncEpilogueScrollState();
    } else {
      // Pre-position right at the bottom border of the 1120vh track if far above so smooth glide lands briskly!
      if ((window.scrollY || 0) < maxS - 180) {
        syncWindowScroll(maxS, 220);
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
  onPlayBell: () => wudangAudio.playTempleBell({ gain: 0.54, rate: 0.96, pan: 0, duckDb: -3.0 }),
  getBehaviorStats,
  captureLive3DSnapshot
});

function scrollToProgress(p, dur = 1.45) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  cancelScrollTween();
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
    syncWindowScroll(THREE.MathUtils.clamp(p, 0, 1) * getTrackMaxScroll(), 260);
  }
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  wakeAltRuler();
  if (prefersReduced) {
    targetP = clamped;
    currentP = clamped;
    syncWindowScroll(clamped * getTrackMaxScroll(), 260);
    return;
  }
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + dur * 1000 + 280);
  const obj = { v: targetP };
  activeScrollTween = gsap.to(obj, {
    v: clamped,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => {
      targetP = obj.v;
      syncWindowScroll(targetP * getTrackMaxScroll(), 180);
    },
    onComplete: () => {
      activeScrollTween = null;
      targetP = clamped;
      syncWindowScroll(clamped * getTrackMaxScroll(), 240);
    }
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
  cancelScrollTween();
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

  syncWindowScroll(pStart * maxScroll, 240);

  targetP = pStart;
  currentP = pStart;
  prevP = pStart;

  const s0 = sampleRoute(pStart);
  camCurPos.copy(s0.pos);
  camCurLook.copy(s0.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);

  // Ensure Terrace 1 Nine-Bend Red Wall mirror pool is active underneath the dissolve!
  setActiveTerrace(1, camera.position.z);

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
        syncWindowScroll(targetP * getTrackMaxScroll(), 180);
      },
      onComplete: () => {
        entryGlideTween = null;
        targetP = pEnd;
        syncWindowScroll(pEnd * getTrackMaxScroll(), 220);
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
  frameUrl: (idx) => `/real_v7/prologue_mix/f${String(idx).padStart(3, '0')}.webp?v=4`,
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
      wudangAudio.setSoundEnabled(false, 0.30);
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
  // Synchronously unlock the single shared AudioContext while browser user-gesture token is active!
  wudangAudio.unlockFromGesture();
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
  // WudangInterlude shares the unified AudioContext and smoothly crossfades 3D stems out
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
    artifact: '榫卯力学原理示意',
    dragon: '元代绝壁石雕圣迹',
    golden_hall: '大岳太和宫金殿',
    window: '武当实景鉴赏'
  };
  const idxNumMap = {
    artifact: '3D · 全木榫卯',
    dragon: '实景 · 龙头香',
    golden_hall: '环幕 · 天柱金殿',
    window: `${String(winIdx + 1).padStart(2, '0')} / ${String(WINDOWS.length).padStart(2, '0')}`
  };
  const hintMap = {
    artifact: '点击下方可动态拆解十二道全木交错梁枋<br />轻滚滚轮或按 ESC 返回云道',
    dragon: '已为你引燃绝壁青烟，近赏元代悬崖雕龙石梁<br />轻滚滚轮或按 ESC 返回云道',
    golden_hall: '近观永乐铜铸鎏金重檐庑殿金殿与金顶云海<br />轻滚滚轮或按 ESC 返回云道',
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
    cancelEntryGlide();
    cancelScrollTween();
    targetP = win.stopP;
    currentP = win.stopP;
    syncWindowScroll(targetP * getTrackMaxScroll(), 200);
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
  wudangAudio.playDaoistQing({
    gain: 0.28,
    rate: 1.02,
    pan: wudangAudio.computePanFrom3D(entry.basePos.x, entry.basePos.z, camera)
  });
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
  wudangAudio.playWoodMortise({
    exploded: false,
    gain: 0.50,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera)
  });
}

function inspectDragon() {
  const grp = acts34 && acts34.dragonArtifactGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(-3.35, TERRACE3_Y + 2.22, -144.5);
  const fwd = grp
    ? new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion).normalize()
    : new THREE.Vector3(0.53, 0, 0.85);
  wheelExitGuard = performance.now();
  cancelEntryGlide();
  cancelScrollTween();
  targetP = 0.685;
  currentP = 0.685;
  syncWindowScroll(targetP * getTrackMaxScroll(), 200);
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
  wudangAudio.playTempleBell({
    gain: 0.44,
    rate: 0.94,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
    duckDb: -2.6
  });
}

function inspectGoldenHall() {
  const grp = acts34 && acts34.goldenHallGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(0, TERRACE4_Y, -229.2);
  wheelExitGuard = performance.now();
  cancelEntryGlide();
  cancelScrollTween();
  targetP = 0.90;
  currentP = 0.90;
  syncWindowScroll(targetP * getTrackMaxScroll(), 200);
  inspecting = {
    kind: 'golden_hall',
    camPos: new THREE.Vector3(c.x, c.y + 4.55, c.z + 19.5),
    lookPos: new THREE.Vector3(c.x, c.y + 4.65, c.z)
  };
  populateInspectStage(GOLDEN_HALL_INFO, { kind: 'golden_hall' });
  hoverPill.classList.remove('show');
  wudangAudio.playTempleBell({
    gain: 0.62,
    rate: 0.88,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
    duckDb: -3.4
  });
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
  wudangAudio.playDaoistQing({ gain: 0.24, rate: 1.12, pan: 0 });
});
insExplodeBtn.addEventListener('click', () => {
  beamsExploded = !beamsExploded;
  wudangAudio.playWoodMortise({ exploded: beamsExploded, gain: 0.52, pan: 0 });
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
    cancelEntryGlide();
    cancelScrollTween();
    targetP = THREE.MathUtils.clamp(targetP + (e.key === 'PageDown' ? 0.08 : 0.035), 0, 1);
    syncWindowScroll(targetP * getTrackMaxScroll(), 160);
    wakeAltRuler();
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    cancelEntryGlide();
    cancelScrollTween();
    targetP = THREE.MathUtils.clamp(targetP - (e.key === 'PageUp' ? 0.08 : 0.035), 0, 1);
    syncWindowScroll(targetP * getTrackMaxScroll(), 160);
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
      hoverTitle.textContent = '一柱十二梁 · 榫卯原理示意';
      hoverSub.textContent = '点击近观并拆解十二道全木榫卯梁枋';
    } else if (k === 'dragon') {
      hoverTitle.textContent = '南岩绝壁 · 天下第一龙头香';
      hoverSub.textContent = '点击引香细赏元代实景画境';
    } else if (k === 'golden_hall') {
      hoverTitle.textContent = '天柱金顶 · 永乐铜铸金殿';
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
      if (tIdx === 1) inWater = (pt.x > -4.2 && pt.x < 5.4 && pt.z < 5.5 && pt.z > -50.0);
      else if (tIdx === 2) inWater = (pt.x > -4.2 && pt.x < 4.2 && pt.z < -66.5 && pt.z > -100.8);
      else if (tIdx === 3) inWater = (pt.x > -4.6 && pt.x < 4.8 && pt.z < -121.2 && pt.z > -162.0);
      else inWater = (pt.x > -12.4 && pt.x < 12.4 && pt.z < -184.5 && pt.z > -237.0);
      if (inWater) {
        spawnWaterClickFX(pt.x, activeMirror.yPos, pt.z, activeMirror, simTime);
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
  dragonEl.innerHTML = `<em>南岩龙头香</em><small><i class="fl-dot"></i>点击细赏元代绝壁实景 · 1050M</small>`;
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
  const rawDt = Math.min(0.5, timer.getDelta());
  const dt = Math.min(0.05, rawDt);
  simTime += dt;
  const t = simTime;

  // Always drive smooth 00 -> 100 preloader odometer until ready (wall-clock dt so low-FPS GPUs never stall!)
  if (!heroReady) updatePreloader(rawDt);

  // Update custom Daoist Taiji-Bagua cursor even while interlude plays!
  if (bgVisible && bgCoreEl && bgRingEl) {
    bgCoreEl.style.transform = `translate3d(${bgX}px, ${bgY}px, 0)`;
    bgRingX += (bgX - bgRingX) * Math.min(1, dt * 11.5);
    bgRingY += (bgY - bgRingY) * Math.min(1, dt * 11.5);
    bgRingEl.style.transform = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;
  }

  // Sync 3D -> 2D Epilogue fade & pause state before skipping WebGL work
  syncEpilogueScrollState();

  // Pause 3D WebGL loop while fullscreen WudangInterlude plays, Shichen postcard modal is open, OR reading 2D Epilogue (100% GPU savings!)
  if (glPaused || epiloguePaused || (epilogue && epilogue.getState().modalOpen)) return;

  // Keep full native DPR on desktop for crisp MSAA visual perfection (only gently throttle on severe mobile lag)
  emaMs = emaMs * 0.94 + (dt * 1000) * 0.06;
  if (isMobile && emaMs > 34.0) {
    lowCount++;
    if (lowCount > 60 && curDpr > 1.15) {
      curDpr = Math.max(1.15, curDpr - 0.12);
      renderer.setPixelRatio(curDpr);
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

  // 4. Seamless Overlapping Multi-Reflector Handoff across ALL 4 Elevated Mirror Terraces (ZERO snap-switch!)
  const activeTIdx = getActiveTerraceIdx(camera.position.z);
  setActiveTerrace(activeTIdx, camera.position.z);
  const activeMirrorNow = getActiveMirrorByIdx(activeTIdx);

  // Gently track skyDome & outer 72-peaks mountain rings with true depth-ordered parallax (far slower than mid!)
  skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.88);
  for (const mr of mountainRingEntries) {
    mr.mesh.position.z = mr.baseZ + camera.position.z * mr.parallaxZ;
    mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
  }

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
  const finalDensity = THREE.MathUtils.lerp(baseDensity, 0.0068, mistGateMix);

  scene.background.copy(curFog);
  scene.fog.color.copy(curFog);
  scene.fog.density = finalDensity;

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
  }
  // Sync 5-Act Sun Direction, Color, Dynamic Camera-Following Soft Shadow Frustum & Dual Poly Haven HDRI IBL!
  const sunX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.56, -0.40, morningMix), -0.32, summitMix);
  const sunY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.58, 0.78, morningMix), 0.44, summitMix);
  const sunZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.34, 0.28, morningMix), -0.82, summitMix);
  curSunDir.set(sunX, sunY, sunZ).normalize();
  curSunColor.setRGB(
    THREE.MathUtils.lerp(1.04, 1.24, summitMix),
    THREE.MathUtils.lerp(0.95, 0.96, summitMix),
    THREE.MathUtils.lerp(0.80, 0.66, summitMix)
  );
  dirLight.color.setRGB(
    THREE.MathUtils.lerp(1.0, 1.0, summitMix),
    THREE.MathUtils.lerp(0.95, 0.86, summitMix),
    THREE.MathUtils.lerp(0.85, 0.64, summitMix)
  );
  dirLight.intensity = THREE.MathUtils.lerp(1.95, 2.35, Math.max(morningMix * 0.5, summitMix));
  hemiLight.intensity = THREE.MathUtils.lerp(1.22, 1.45, Math.max(morningMix * 0.6, summitMix));

  // Texel-snapped dynamic shadow frustum tracking the camera cleanly across all 240m of Wudang!
  const sSnap = 0.25;
  const stx = Math.round(camera.position.x / sSnap) * sSnap;
  const sty = Math.round(camera.position.y / sSnap) * sSnap;
  const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
  dirLight.target.position.set(stx, sty, stz);
  dirLight.position.set(stx + curSunDir.x * 36.0, sty + curSunDir.y * 36.0, stz + curSunDir.z * 36.0);

  // Swap Poly Haven 1K HDRI cleanly inside Three-Heaven-Gates clouds (Dawn Acts 1-3 <-> Sunrise Act 4)
  if (summitMix >= 0.48 && envSunriseTex && activeEnvKey !== 'sunrise') {
    scene.environment = envSunriseTex;
    activeEnvKey = 'sunrise';
  } else if (summitMix < 0.42 && envDawnTex && activeEnvKey !== 'dawn') {
    scene.environment = envDawnTex;
    activeEnvKey = 'dawn';
  }
  scene.environmentIntensity = THREE.MathUtils.lerp(0.84, 1.18, summitMix);

  for (const am of archMats) {
    am.uniforms.uFogColor.value.copy(curFog);
    am.uniforms.uFogDensity.value = finalDensity;
    am.uniforms.uMorningMix.value = morningMix;
    am.uniforms.uDawnMix.value = summitMix;
    am.uniforms.uSunDir.value.copy(curSunDir);
    am.uniforms.uSunColor.value.copy(curSunColor);
  }
  cascadeMat.uniforms.uTime.value = t;
  underCloudMat.uniforms.uTime.value = t;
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
  for (const we of windowEntries) {
    const isFocused = Boolean(inspecting && inspecting.kind === 'window' && inspecting.win === we.win);
    const targetH = (hoveredObj === we.plane || isFocused) ? 1.0 : 0.0;
    we.hoverVal += (targetH - we.hoverVal) * Math.min(1, dt * 5.0);
    we.inspectMix = THREE.MathUtils.damp(we.inspectMix, isFocused ? 1.0 : 0.0, 5.2, dt);

    // Advance live Song-painting Xuan-paper ink-line -> mineral brushwork -> real photo reveal over 2.8s!
    if (isFocused) {
      we.animVal = Math.min(1.0, we.animVal + dt / 2.85);
    } else if (we.inspectMix < 0.02) {
      we.animVal = 1.0;
    }

    // Physical 3D detachment (+0.36m off wall) + sculptural Bagua-cursor 3D tilt during inspection!
    // Wall-mounted picture lamp stays anchored in mountGrp, and wall SDF contact shadow softens via spotLiftArr!
    const lift = we.inspectMix * 0.36;
    if (typeof we.winIdx === 'number' && we.winIdx < MAX_SPOTS) {
      spotLiftArr[we.winIdx] = we.inspectMix;
    }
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

  // Unified Spatial Equal-Power 5-Act Crossfade (throttled ~20Hz AudioParam updates, zero 60fps spam)
  if (audioOn && !inEpilogue) {
    wudangAudio.updateScene3DMix({
      currentP,
      altitudeM: sample.alt,
      morningMix,
      nanyanEnter,
      nanyanMix,
      mistGateMix,
      summitMix,
      elapsedSec: t
    });

    // Crisp Daoist qing accent upon arriving at Act 2 Zixiao Palace
    if (morningMix > 0.65 && lastChimeTerrace < 1) {
      lastChimeTerrace = 1;
      wudangAudio.playDaoistQing({ gain: 0.26, rate: 0.98, pan: 0.12 });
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
    if (pmremGen) pmremGen.dispose();
    if (envFallbackTex) envFallbackTex.dispose();
    if (envDawnTex) envDawnTex.dispose();
    if (envSunriseTex) envSunriseTex.dispose();
    if (tileMaps) {
      if (tileMaps.diff) tileMaps.diff.dispose();
      if (tileMaps.nor) tileMaps.nor.dispose();
      if (tileMaps.rough) tileMaps.rough.dispose();
    }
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
