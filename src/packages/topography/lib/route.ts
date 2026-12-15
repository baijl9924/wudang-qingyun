/**
 * Pure Scene Constants, Red-Wall Curve Equations, Artworks, Water Bounds,
 * Stop Catalog & 5-Act Camera Route (180M -> 1612M).
 * Layer 0 pure domain module: zero DOM, Three.js, GSAP, or WebGL dependencies.
 */
import { clamp, clamp01, lerp } from './math';

export type Vec3Tuple = readonly [number, number, number];
export type MutableVec3Tuple = [number, number, number];

export interface RouteSample {
  readonly pos: Vec3Tuple;
  readonly look: Vec3Tuple;
  readonly alt: number;
}

export interface RouteSampleMutable {
  pos: MutableVec3Tuple;
  look: MutableVec3Tuple;
  alt: number;
}

export type ActId = 'act1' | 'act2' | 'act3' | 'act4';
export type MotifId = 'taizipo_redwall' | 'zixiao_music' | 'nanyan_cliff' | 'jinding_dawn';
export type TerraceIndex = 0 | 1 | 2 | 3;

export interface CorridorWindow {
  readonly id: string;
  readonly actId: ActId;
  readonly motifId: MotifId;
  readonly altitudeM: number;
  readonly tag: string;
  readonly shortLabel?: string;
  readonly title: string;
  readonly sub: string;
  readonly img: string;
  readonly pos: Vec3Tuple;
  readonly rotY: number;
  readonly w: number;
  readonly h: number;
  readonly stopP: number;
  readonly quote: string;
  readonly metaLabel: string;
  readonly meta: string;
  readonly credit?: string;
}

export interface ZixiaoHotspot {
  readonly id: string;
  readonly actId: ActId;
  readonly motifId: MotifId;
  readonly altitudeM: number;
  readonly uv: readonly [number, number];
  readonly hitW: number;
  readonly hitH: number;
  readonly shortLabel: string;
  readonly tag: string;
  readonly title: string;
  readonly sub: string;
  readonly detailImg: string;
  readonly directZoom?: boolean;
  readonly stopP: number;
  readonly quote: string;
  readonly metaLabel: string;
  readonly meta: string;
  readonly credit?: string;
}

export interface BeamsInfo {
  readonly tag: string;
  readonly title: string;
  readonly sub: string;
  readonly quote: string;
  readonly metaLabel: string;
  readonly meta: string;
  readonly credit?: string;
}

export interface LandmarkInfo extends BeamsInfo {
  readonly id: string;
  readonly actId: ActId;
  readonly motifId: MotifId;
  readonly altitudeM: number;
}

export interface RouteStop {
  readonly p: number;
  readonly pos: Vec3Tuple;
  readonly look: Vec3Tuple;
  readonly alt: number;
}

export interface StageInfo {
  readonly maxP: number;
  readonly idx: number;
  readonly stopIdx: number;
  readonly place: string;
  readonly kicker: string;
  readonly title: string;
  readonly desc: string;
}

export interface WaterBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface StopCatalogEntry {
  readonly id: string;
  readonly title: string;
  readonly altitudeM: number;
  readonly actId: ActId;
  readonly motifId: MotifId;
}

export type RealmChapterId = 'gate' | 'redwall' | 'zixiao' | 'nanyan' | 'jinding';

export interface RealmChapter {
  readonly id: RealmChapterId;
  readonly label: string;
  readonly altFallback: number;
  readonly rulerLabel: string;
  readonly shortLabel: string;
}

export const TERRACE1_Y = 0.0;
export const TERRACE2_Y = 3.6;
export const TERRACE3_Y = 9.2;
export const TERRACE4_Y = 16.0;
export const STAIR_Z0 = -50.2;
export const STAIR_Z1 = -66.2;
export const STAIR_HEIGHT = TERRACE2_Y - TERRACE1_Y;
export const STAIR_STEPS = 14;
export const RED_WALL_HALF_T = 0.31;

/**
 * Exact half-width of a punched Act 1 red-wall portal bay so cut wall edges
 * stay buried cleanly behind the timber reveal with zero Z-fighting.
 */
export function resolveRedWallBayHalfWidth(winWidth: number): number {
  return winWidth * 0.5 + 0.28;
}

/** Exact S-curve equation for Terrace 1 Nine-Bend Red Wall centerline X. */
export function redWallCenterX(z: number): number {
  const t = clamp01((4.0 - z) / 55.0);
  return 5.85 + Math.sin(t * Math.PI * 1.8) * 0.34;
}

/** Exact inner courtyard surface X of Terrace 1 Nine-Bend Red Wall. */
export function redWallInnerX(z: number): number {
  return redWallCenterX(z) - 0.33;
}

/** Exact Y-axis rotation tangent to Terrace 1 Nine-Bend Red Wall at Z. */
export function redWallRotY(z: number): number {
  const x0 = redWallCenterX(z + 0.5);
  const x1 = redWallCenterX(z - 0.5);
  return -Math.PI / 2 + Math.atan2(x1 - x0, 1.0);
}

const WIN_TAIZIPO_WALL: CorridorWindow = Object.freeze({
  id: 'taizipo_wall',
  actId: 'act1',
  motifId: 'taizipo_redwall',
  altitudeM: 600,
  tag: '第一境 · 红墙｜600M',
  title: '九曲黄河墙 · 丹壁随山行',
  sub: '太子坡 · 复真观夹道 · 明永乐十年敕建（ALT 600M）',
  img: '/real_v7/photos/taizipo_a.webp',
  pos: Object.freeze([redWallInnerX(-17.5) - 0.09, 2.25, -17.5] as const),
  rotY: redWallRotY(-17.5),
  w: 3.4,
  h: 2.15,
  stopP: 0.16,
  quote:
    '一道朱墙不肯拉直，偏顺狮子峰山脊盘出九道弯折，绿琉璃瓦随坡起伏，如游龙贴山而行。古匠以墙顺山、以曲收心——穿行夹道之间，山外尘声便被层层挡在墙后。',
  metaLabel: '建筑与影像志',
  meta: '明永乐十年（1412）敕建太子坡复真观，以「一里四道门、九曲黄河墙、十里桂花香、一柱十二梁」四绝著称；相传净乐太子入山修道曾遇紫气元君（姥姆）铁杵磨针点化回心，遂得「复真」之名。',
  credit: '摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0',
});

const WIN_TAIZIPO_STEPS: CorridorWindow = Object.freeze({
  id: 'taizipo_steps',
  actId: 'act1',
  motifId: 'taizipo_redwall',
  altitudeM: 600,
  tag: '第一境 · 红墙｜600M',
  title: '一里四门 · 青阶云道',
  sub: '太子坡复真观陡坡门道 · 四重券门（ALT 600M）',
  img: '/real_v7/photos/taizipo_b.webp',
  pos: Object.freeze([redWallInnerX(-29.5) - 0.09, 2.25, -29.5] as const),
  rotY: redWallRotY(-29.5),
  w: 3.1,
  h: 2.25,
  stopP: 0.21,
  quote:
    '狮子峰坡度陡近 60°，古匠不在山体硬开直道，而在不足一里间叠设四道券门。每跨一重门洞，视线一收一放，山势之险便在这步步转折间化作入山的礼序。',
  metaLabel: '建筑与影像志',
  meta: '复真观「一里四道门」顺陡坡高差错落营建，沿九曲夹道串联四重砖石券门，既可逐级收束山风、消解仰攀视觉压迫，又令半里山径步移景换，尽显明代山地宫观因形就势的营建智慧。',
  credit: '摄影：Gisling · Wikimedia Commons《武当山太子坡》· CC BY 3.0',
});

const WIN_FUZHEN_GATE: CorridorWindow = Object.freeze({
  id: 'fuzhen_gate',
  actId: 'act1',
  motifId: 'taizipo_redwall',
  altitudeM: 600,
  tag: '第一境 · 红墙｜600M',
  title: '复真仪门 · 云岩初步',
  sub: '太子坡复真观仪门 · 「云岩初步」门额（ALT 600M）',
  img: '/real_v7/photos/fuzhen_guan.webp',
  pos: Object.freeze([redWallInnerX(-40.5) - 0.09, 2.25, -40.5] as const),
  rotY: redWallRotY(-40.5),
  w: 3.1,
  h: 2.25,
  stopP: 0.26,
  quote:
    '跨过复真观仪门，院内旧植古桂，旁留善胜王后寻子惜别、望子归宫而成的「滴泪池」——一边是人间牵挂，一边是磨针回心。抬首见「云岩初步」四字：仙山七十二峰，自此方算真正落脚第一步。',
  metaLabel: '建筑与影像志',
  meta: '仪门为复真观由外道转入内院的关键节点，门额题「云岩初步」，门洞以框景手法收束中轴与远山松影；门内依次展开太子读书殿、滴泪池、古桂院与五云楼，构成层层递进的山地院落格局。',
  credit: '摄影：Gisling · Wikimedia Commons《武当山复真观》· CC BY-SA 3.0',
});

const WIN_NANYAN_DRAGON: CorridorWindow = Object.freeze({
  id: 'nanyan_dragon',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 悬崖｜1050M',
  title: '龙头香远眺 · 俯看万峰低',
  sub: '南岩宫两仪殿外绝壁 · 俯瞰七十二峰（ALT 1050M）',
  img: '/real_v7/photos/nanyan_dragon_hd.webp',
  pos: Object.freeze([5.72, TERRACE3_Y + 2.3, -129.0] as const),
  rotY: -Math.PI / 2,
  w: 3.5,
  h: 2.35,
  stopP: 0.635,
  quote:
    '立于两仪殿外凭栏下望，元代石龙首尾俱悬于半空，身后是贴壁而筑的朱漆丹墙，身前是无底云壑与层叠起伏的七十二峰。山风自谷底直扑面门，目光越过龙首香炉，正与远处云雾间的天柱金顶遥遥相接，方知古人为何将敬畏刻进绝壁。',
  metaLabel: '建筑与影像志',
  meta: '两仪殿依独阳岩悬崖砌石台而建，殿外挑出的元代雕龙石梁长约 2.9 米、宽仅尺许，直指天柱峰顶。立于栏畔远眺，可见南岩古建筑群如何借峭壁自然落差「挂壁成观」，展现元明山地营建的险绝尺度。',
  credit: '摄影：liuzr99 · Wikimedia Commons · CC BY-SA 2.0',
});

const WIN_NANYAN_OVERVIEW: CorridorWindow = Object.freeze({
  id: 'nanyan_overview',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 悬崖｜1050M',
  title: '南岩云崖 · 绝壁飞檐',
  sub: '南岩宫两仪殿陡阶全景 · 第四批国保（ALT 1050M）',
  img: '/real_v7/photos/nanyan_palace.webp',
  pos: Object.freeze([5.72, TERRACE3_Y + 2.3, -139.0] as const),
  rotY: -Math.PI / 2,
  w: 3.5,
  h: 2.35,
  stopP: 0.665,
  quote:
    '南岩古称独阳岩，居武当三十六岩之首。元至元至延祐间（1285–1314），道众凿山腹建「天乙真庆宫」仿木石殿，引峭壁为屋顶、借石隙蓄甘露井——在这里，建筑不是压在山上，而是从岩石里长出来的。',
  metaLabel: '建筑与影像志',
  meta: '南岩宫始建于元代、明永乐十年（1412）敕建扩修，1996 年列为第四批全国重点文物保护单位。现存绝壁凿窟石殿「天乙真庆宫」、两仪殿、甘露井与元代龙头香，是武当山崖居石构建筑的巅峰遗存。',
  credit: '摄影：Gisling · Wikimedia Commons《武当山南岩宫》· CC BY-SA 3.0',
});

const WIN_NANYAN_ANCIENT_PATH: CorridorWindow = Object.freeze({
  id: 'nanyan_ancient_path',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1180,
  tag: '第三境 · 远望古神道｜1180M',
  shortLabel: '南岩古道 · 暮岚远眺',
  title: '南岩古道 · 悬崖暮岚',
  sub: '乌鸦岭至朝天宫古神道 · 明代青石云阶（ALT 1180M）',
  img: '/real_v7/photos/sunset_wudang_a.webp',
  pos: Object.freeze([5.72, TERRACE3_Y + 2.3, -148.5] as const),
  rotY: -Math.PI / 2,
  w: 3.5,
  h: 2.35,
  stopP: 0.692,
  quote:
    '自乌鸦岭踏上明代青石古神道，过榔梅祠、七星树一路拔升。脚下石阶早被六百年香客草履磨出温润微凹，身侧苍松随崖俯仰；日落前停步回望，方才行过的峭壁丹观与千重松涛，已缓缓沉入满山晚霞与浮岚深处。',
  metaLabel: '山景与古道影像志',
  meta: '乌鸦岭至朝天宫段系武当古神道向主峰攀升的咽喉要道，全线以人工凿砌青条石阶串联榔梅祠、七星树等古迹。傍晚山谷气流抬升，常在绝壁古观间生出层云暮霞，为徒步登顶途中最具纵深感的回望段。',
  credit: '摄影：liuzr99 · Wikimedia Commons《武当山日落》· CC BY-SA 2.0',
});

const WIN_WUDANG_MISTS_CLIFF: CorridorWindow = Object.freeze({
  id: 'wudang_mists_cliff',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1310,
  tag: '第三境 · 远眺朝天宫｜1310M',
  shortLabel: '大岳太和 · 远眺天柱',
  title: '大岳太和 · 云海天柱',
  sub: '朝天宫段远眺天柱峰与太和宫云海（ALT 1310M）',
  img: '/real_v7/official/dayue_taihe_cloudsea.webp',
  pos: Object.freeze([5.72, TERRACE3_Y + 2.3, -156.5] as const),
  rotY: -Math.PI / 2,
  w: 3.4,
  h: 2.28,
  stopP: 0.715,
  quote:
    '行至海拔 1310 米的朝天宫，古称「人神分界」，由此向上便真正步入天柱峰神域。凭阶仰望，墨色云涛在脚下绝壑翻卷不息，远方大岳太和宫朱墙与 1612 米天柱孤峰破雾而出——前路只剩一二三天门陡阶，一步步直指苍穹。',
  metaLabel: '山景影像志',
  meta: '朝天宫坐落于南岩与金顶之间，明清香道自此分为清代老神道与明代古神道两线登顶。此处海拔已近云层上缘，雨后初霁常见「七十二峰朝大顶」与云海托宫奇观，是仰望紫金城与金殿轮廓的最佳远眺点。',
  credit: '摄影：卢家亮 · 武当山宣传图库',
});

export const WINDOWS: readonly CorridorWindow[] = Object.freeze([
  WIN_TAIZIPO_WALL,
  WIN_TAIZIPO_STEPS,
  WIN_FUZHEN_GATE,
  WIN_NANYAN_DRAGON,
  WIN_NANYAN_OVERVIEW,
  WIN_NANYAN_ANCIENT_PATH,
  WIN_WUDANG_MISTS_CLIFF,
]);

const HOTSPOT_PLAQUE: ZixiaoHotspot = Object.freeze({
  id: 'zixiao_plaque',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 780,
  uv: Object.freeze([0.5, 0.415] as const),
  hitW: 4.8,
  hitH: 2.4,
  shortLabel: '云外清都 · 古匾格门',
  tag: '第二境 · 紫霄大殿局部｜780M',
  title: '紫霄大殿 · 云外清都',
  sub: '紫霄宫中轴崇台 · 明成化十四年古匾与木构格门（ALT 780M）',
  detailImg: '/real_v7/photos/zixiao_lattice.webp',
  directZoom: true,
  stopP: 0.455,
  quote:
    '背倚展旗峰、前临禹迹池，三层青石须弥座托起武当现存唯一的明代原构重檐歇山木构大殿。明成化十四年（1478）「云外清都」古匾悬于格门之上——皇家敕建的巍峨礼制，行至此处竟收束为一院松声。',
  metaLabel: '非遗文化与建筑志',
  meta: '紫霄宫始建于北宋宣和年间，明永乐十一年（1413）敕建重修，1982 年列为第二批全国重点文物保护单位，系国家级非遗「武当山宫观道乐」（全真十方韵）核心传承宫观；此处声景以 CC BY 4.0 东方意境配乐致敬道乐余韵。',
  credit: '摄影：Gisling · Wikimedia Commons《武当山紫霄殿格子门》· CC BY-SA 3.0',
});

const HOTSPOT_DOUGONG: ZixiaoHotspot = Object.freeze({
  id: 'zixiao_dougong',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 780,
  uv: Object.freeze([0.74, 0.56] as const),
  hitW: 4.6,
  hitH: 2.3,
  shortLabel: '紫霄古殿 · 彩绘斗拱',
  tag: '第二境 · 紫霄大殿局部｜780M',
  title: '紫霄古殿 · 彩绘斗拱',
  sub: '明永乐原构重檐歇山木构斗拱与竖匾（ALT 780M）',
  detailImg: '/real_v7/photos/zixiao_dougong.webp',
  stopP: 0.47,
  quote:
    '重檐之间高悬蓝底白字「紫霄殿」竖匾，左右排开的青绿彩绘斗拱如云翼托檐，层层出挑将深远屋盖的重量温柔卸向朱漆大柱。六百年山岚拂过，彩画犹存雅润旧色，在抬首仰望间撑起武当明代皇家大殿最沉稳的筋骨。',
  metaLabel: '木构建筑与影像志',
  meta: '紫霄大殿面阔五间、进深五间，为武当山古建筑群现存保存最完整的明代木构重檐歇山大殿。上檐额枋配和玺旋子彩画、叠层斗拱与镂空琉璃饰板，既严守明代官式营造法度，又兼顾高山多雨抗风的结构韧性。',
  credit: '摄影：Gisling · Wikimedia Commons《紫霄殿的斗栱》· CC BY 3.0',
});

const HOTSPOT_TILES: ZixiaoHotspot = Object.freeze({
  id: 'zixiao_tiles',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 780,
  uv: Object.freeze([0.255, 0.56] as const),
  hitW: 4.8,
  hitH: 2.3,
  shortLabel: '孔雀蓝釉 · 琉璃飞脊',
  tag: '第二境 · 紫霄大殿局部｜780M',
  title: '紫霄青瓦 · 孔雀蓝釉',
  sub: '紫霄大殿孔雀蓝釉琉璃瓦与屋脊脊兽（ALT 780M）',
  detailImg: '/gallery_real/zixiao_tiles.webp',
  stopP: 0.45,
  quote:
    '同一位永乐皇帝，北建北京故宫覆以明黄，南修武当紫霄却独披孔雀蓝釉——借天水青翠之色，合传统天文「北方玄武属水」与云外清都之象。六百年山雨反复冲刷，重檐琉璃仍莹润如玉，仿佛在展旗峰下截留了一角雨后晴空。',
  metaLabel: '琉璃工艺与影像志',
  meta: '明永乐年间朝廷特设官窑专烧武当绿、蓝系琉璃构件，紫霄大殿顶覆孔雀蓝釉筒瓦与板瓦，正脊与垂脊饰以龙吻、仙人走兽等琉璃立像。低温铅釉在高山湿润林光下呈现冷翠幽蓝，成为武当皇家宫观最具辨识度的视觉标识。',
  credit: '摄影：Gisling · Wikimedia Commons《武当山紫霄宫青琉璃瓦》· CC BY-SA 3.0',
});

export const ZIXIAO_HOTSPOTS: readonly ZixiaoHotspot[] = Object.freeze([
  HOTSPOT_PLAQUE,
  HOTSPOT_DOUGONG,
  HOTSPOT_TILES,
]);

export const ZIXIAO_CENSER_INFO: LandmarkInfo = Object.freeze({
  id: 'zixiao_censer',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 780,
  tag: '第二境 · 紫霄丹墀广场｜780M',
  title: '紫霄宝鼎 · 崇台清烟',
  sub: '紫霄宫中轴丹墀广场 · 青铜亭阁宝鼎（ALT 780M）',
  quote:
    '穿过龙虎殿与碑亭步入敞阔丹墀，正中矗立青铜亭阁宝鼎，一缕清烟沿三层白石御阶徐徐升向重檐大殿与展旗峰岚气。前水映天、中炉凝气、高台托殿，人在方正石坪停步的一瞬，山势与皇家礼制便在眼前同时舒展开来。',
  metaLabel: '皇家宫观礼制',
  meta: '紫霄宫中轴严循明代皇家宫观「前水、中炉、高台、靠山」的空间礼序：背倚展旗峰为屏，前临禹迹池聚水，丹墀广场正中设铜鼎香炉与御路云龙丹陛，收放有度，将自然山谷规整为肃穆庄严的山地建筑礼序。',
});

export const DRAGON_INFO: LandmarkInfo = Object.freeze({
  id: 'dragon_incense',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 元代绝壁实景｜1050M',
  title: '元代龙头香 · 绝壁悬石梁',
  sub: '南岩宫两仪殿悬崖石梁（ALT 1050M）· 元代延祐年间雕凿',
  quote:
    '元代延祐年间（约 1314 年前后），工匠在独阳岩绝壁凌空凿出 2.9 米青石龙梁，宽仅尺许、下临万丈深壑，龙头遥对天柱金顶。昔年冒死敬香坠崖者众，清康熙十二年（1673）川湖总督蔡毓荣立碑禁烧——以一纸禁碑止住愚险，比凌空燃香更近护生大道。',
  metaLabel: '全国重点文物保护单位与影像志',
  meta: '南岩宫于 1996 年列为第四批全国重点文物保护单位；两仪殿外元代圆雕青石龙梁长 2.9 米，首端托举小巧石香炉，悬探万丈深壑而千年不坠，素称「天下第一香」。',
  credit: '实拍影像：Gisling · Wikimedia Commons · CC BY-SA 3.0',
});

export const GOLDEN_HALL_INFO: LandmarkInfo = Object.freeze({
  id: 'golden_hall_3d',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 明永乐铜铸金殿｜1612M',
  title: '天柱金顶 · 永乐铜殿',
  sub: '大岳太和宫金殿 · 天柱峰紫金城（ALT 1612M）· 第一批国保 · 1994 世界遗产',
  quote:
    '明永乐十四年（1416），此殿于北京精铜铸造、沿运河与汉水万里转运至 1612 米天柱绝顶榫卯合拢。通高 5.54 米、面阔进深均三间，主体及铜构件重逾百吨；永乐十七年（1419）复依峭壁砌起周长约 345 米的巨型青条石紫金城垣。六百年来逢暴雷之际，电光偶沿铜檐游走如「雷火炼殿」，雷过而金殿安然。',
  metaLabel: '世界遗产与影像志',
  meta: '1961 年列为第一批全国重点文物保护单位「武当山金殿」（2006 年并入「武当山古建筑群」），1994 年列入 UNESCO《世界遗产名录》（编号 705），为我国现存最大、等级最高的铜铸鎏金仿木重檐庑殿，内奉真武大帝及金童玉女、水火二将。',
  credit: '正面实拍：Yumeto（2025）· CC BY-SA 4.0；双翼云海实拍：liuzr99 · CC BY-SA 2.0',
});

export const BEAMS_INFO: BeamsInfo = Object.freeze({
  tag: '第一境 · 3D 榫卯力学示意',
  title: '一柱十二梁 · 全木榫卯构',
  sub: '太子坡五云楼顶层节点（60° 陡坡 · 地上五层高 15.8 米）· 概念示意模型',
  quote:
    '五云楼悬立于狮子峰 60° 陡坡，地上五层高 15.8 米。顶层仅凭一根主体木柱，错层穿插交叠十二道不同方向的梁枋，全木榫卯咬合、不用一枚铁钉——越是险坡，越靠彼此牵制立出最稳的筋骨。',
  metaLabel: '概念示意与交互说明',
  meta: '明永乐十年始建、清康熙重修。本三维模型为「一柱十二梁」抬梁与穿斗结合之榫卯力学原理概念示意（呈分层展开结构，非建筑 1:1 激光测绘），全木梁枋配硬木木楔、无金属箍钉；点击下方按钮可动态拆解与复位。',
});

export const TWELVE_BEAMS_INFO: BeamsInfo = BEAMS_INFO;

export const TAIJI_MASTER_INFO: LandmarkInfo = Object.freeze({
  id: 'taiji_master',
  actId: 'act1',
  motifId: 'taizipo_redwall',
  altitudeM: 600,
  tag: '第一境 · 游廊借景云海｜600M',
  title: '云深见势 · 孤崖云手',
  sub: '武当内家太极意象 · 翻涌云崖墨松间见云手气韵（ALT 600M）',
  quote:
    '漫步朱漆长廊，忽向左侧云海瞥去：孤崖墨松之间，一道青袍背影抬手起势，宽袖带起半山岚气。不露其相而见其神——武当太极讲「用意不用力」，原本就在呼吸吞吐之间。',
  metaLabel: '武当太极文脉与交互说明',
  meta: '「武当武术」为首批国家级非物质文化遗产。观澜左侧云海宗师起势，或前行轻划紫霄拱门云幕，皆可解锁终章时辰笺「太极拨云」印记。',
});

export const TAIJI_CLOUD_INFO: LandmarkInfo = Object.freeze({
  id: 'taiji_cloud',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 720,
  tag: '太极云桥 · 非遗武当太极｜600M → 780M',
  title: '太极拨云 · 以柔克刚',
  sub: '张三丰武当内家心法 · 紫霄拱门云幕交互（ALT 720M）',
  quote:
    '元末明初，张三丰结庵武当，观山岚聚散而悟内家太极，主张「用意不用力、以柔克刚」。轻划眼前拱门云幕，浓雾不抗不拒、随指势旋开——不与山风角力，便能借风而行。',
  metaLabel: '非遗武术与馆藏文脉',
  meta: '「武当武术」为首批国家级非物质文化遗产；武当博物馆藏国家一级文物「明代铜鎏金张三丰坐像」为其核心历史物证。轻划云幕可解锁终章时辰笺「太极拨云」印记。',
});

export const FEISHU_INFO: LandmarkInfo = Object.freeze({
  id: 'feishu_nanyan',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 生态生灵｜1050M',
  title: '南岩小飞鼠 · 灵鼯掠云壑',
  sub: '红白鼯鼠（国家「三有」保护野生动物）· 南岩绝壁栖松滑翔（ALT 1050M）',
  quote:
    '独阳岩绝壁古松间，常栖着古称「飞生」的红白鼯鼠，身披栗红皮毛、雪白胸腹。暮色初起时，它们或在枝头歪头打量山风，或纵身撑开翼膜，无声滑过百丈深涧——旅人唤作武当「翼装精灵」，给冷峻峭壁添了一抹鲜活生机。',
  metaLabel: '生态保护与文创彩蛋说明',
  meta: '红白鼯鼠（Petaurista alborufus）为国家「三有」保护野生动物（有重要生态、科学、社会价值的陆生野生动物），实景游览南岩绝壁与山林晨昏时偶有邂逅，请远观勿投喂。触发灵鼯掠云已解锁终章时辰笺「福鼠临崖」朱砂小印。',
});

export const XUANWU_INFO: LandmarkInfo = Object.freeze({
  id: 'xuanwu_summit',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 武当精神图腾｜1612M',
  title: '玄武龟蛇 · 水火既济',
  sub: '非真武不足当之 · 天柱金顶墨云暗金双映（ALT 1612M）',
  quote:
    '武当古名太和山，因真武大帝修道飞升而得「非真武不足当之」之称。玄武列北方七宿（斗牛女虚危室壁），灵龟承水、腾蛇司火，相缠成象，喻道家「水火既济、阴阳和合」——此刻墨云半掩穹顶、暗金晨光镶脊，与脚下天镜遥成双映。',
  metaLabel: '神话图腾与东方美学',
  meta: '明清道藏与武当古建均以玄武龟蛇为核心护山图腾，亦是当代武当博物馆东方美学文创的核心母题。登顶见玄武云显已解锁终章时辰笺「玄武既济」鎏金暗纹。',
});

function toStop(item: StopCatalogEntry): StopCatalogEntry {
  return Object.freeze({
    id: item.id,
    title: item.title,
    altitudeM: item.altitudeM,
    actId: item.actId,
    motifId: item.motifId,
  });
}

export const STOP_CATALOG: readonly StopCatalogEntry[] = Object.freeze([
  toStop(WIN_TAIZIPO_WALL),
  toStop(WIN_TAIZIPO_STEPS),
  toStop(WIN_FUZHEN_GATE),
  toStop({
    id: 'twelve_beams',
    title: BEAMS_INFO.title,
    altitudeM: 600,
    actId: 'act1',
    motifId: 'taizipo_redwall',
  }),
  toStop(TAIJI_MASTER_INFO),
  toStop(TAIJI_CLOUD_INFO),
  toStop(HOTSPOT_PLAQUE),
  toStop(HOTSPOT_DOUGONG),
  toStop(HOTSPOT_TILES),
  toStop(ZIXIAO_CENSER_INFO),
  toStop(WIN_NANYAN_DRAGON),
  toStop(WIN_NANYAN_OVERVIEW),
  toStop(FEISHU_INFO),
  toStop(WIN_NANYAN_ANCIENT_PATH),
  toStop(WIN_WUDANG_MISTS_CLIFF),
  toStop(DRAGON_INFO),
  toStop(GOLDEN_HALL_INFO),
  toStop(XUANWU_INFO),
]);

export const REALM_CHAPTERS: readonly RealmChapter[] = Object.freeze([
  Object.freeze({
    id: 'gate',
    label: '启门',
    altFallback: 180,
    rulerLabel: '180M · 启门',
    shortLabel: '180M',
  }),
  Object.freeze({
    id: 'redwall',
    label: '红墙',
    altFallback: 600,
    rulerLabel: '600M · 红墙',
    shortLabel: '600M',
  }),
  Object.freeze({
    id: 'zixiao',
    label: '紫霄',
    altFallback: 780,
    rulerLabel: '780M · 紫霄',
    shortLabel: '780M',
  }),
  Object.freeze({
    id: 'nanyan',
    label: '南岩',
    altFallback: 1050,
    rulerLabel: '1050M · 南岩',
    shortLabel: '1050M',
  }),
  Object.freeze({
    id: 'jinding',
    label: '金顶',
    altFallback: 1612,
    rulerLabel: '1612M · 金顶',
    shortLabel: '1612M',
  }),
]);

export const TERRACE1_WATER_BOUNDS: WaterBounds = Object.freeze({
  minX: -4.2,
  maxX: 5.4,
  minZ: -50.0,
  maxZ: 5.5,
});

/** Strict interior check for Terrace 1 mirror-water basin bounds. */
export function isPointInTerrace1Water(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x > TERRACE1_WATER_BOUNDS.minX &&
    x < TERRACE1_WATER_BOUNDS.maxX &&
    z < TERRACE1_WATER_BOUNDS.maxZ &&
    z > TERRACE1_WATER_BOUNDS.minZ
  );
}

function stop(p: number, pos: Vec3Tuple, look: Vec3Tuple, alt: number): RouteStop {
  return Object.freeze({ p, pos: Object.freeze(pos), look: Object.freeze(look), alt });
}

export const CAMERA_ROUTE: readonly RouteStop[] = Object.freeze([
  // Act 0: Prologue behind Xuan-Yue-Men stone paifang — natural eye-level entry (+1.42m -> +1.52m)
  stop(0.0, [0.0, 1.42, 5.4], [0.0, 1.72, -26.0], 180),
  stop(0.06, [0.0, 1.46, -2.0], [0.0, 1.74, -29.0], 390),
  stop(0.09, [0.0, 1.48, -8.2], [0.0, 1.76, -33.0], 540),
  stop(0.13, [-0.15, 1.52, -13.6], [0.15, 1.78, -38.0], 590),
  // Act 1: Terrace 1 — Taizipo Nine-Bend Red Wall & Ming Colonnade (+1.54m eye level + gentle gallery weave)
  stop(0.16, [-0.38, 1.54, -16.8], [0.42, 1.8, -42.0], 600),
  stop(0.21, [0.22, 1.54, -27.2], [-0.15, 1.82, -52.0], 600),
  stop(0.26, [-0.18, 1.56, -38.5], [0.05, 1.95, -60.0], 600),
  stop(0.29, [0.0, 1.62, -45.2], [0.0, 2.55, -63.0], 615),
  // Taiji Cloud Bridge Climb (z = -50.2 -> -66.2, y = 0.0 -> +3.6m; strictly +2.28m clear above every tread)
  stop(0.33, [0.0, 3.25, -54.5], [0.0, 4.75, -72.0], 685),
  stop(0.37, [0.0, 4.78, -61.4], [0.0, 5.48, -80.0], 745),
  // Act 2: Terrace 2 — Open Zixiao Royal Courtyard Plaza & Level 3D Walk-Through Sanctuary Hall!
  stop(0.405, [0.0, 5.28, -68.8], [0.0, 8.2, -95.1], 780),
  stop(0.448, [-1.75, 5.58, -74.6], [0.25, 8.75, -95.1], 780),
  stop(0.486, [1.75, 6.45, -80.2], [-0.15, 9.45, -95.1], 780),
  stop(0.518, [0.05, 7.12, -89.2], [0.05, 7.6, -99.8], 788),
  stop(0.538, [0.04, 7.1, -96.4], [0.0, 7.42, -106.5], 798),
  // Sunlit Zixiao Rear Mountain Courtyard (z = -103.5 -> -108.8, y = 5.32m) & Monotonic 14-Step Trail (z = -108.8 -> -121.2)
  stop(0.56, [0.0, 7.18, -105.6], [-0.2, 8.35, -122.0], 830),
  stop(0.582, [-0.36, 9.15, -113.8], [-0.6, 10.25, -138.0], 920),
  stop(0.602, [-0.22, 10.82, -119.2], [-0.3, 11.2, -144.0], 1005),
  // Act 3: Terrace 3 — Nanyan Cliff Palace & Dragon-Head Incense (+1.65m eye level, gentle leftward chasm vista sweep)
  stop(0.62, [-0.15, 10.85, -123.5], [0.1, 11.25, -144.0], 1050),
  stop(0.66, [0.45, 10.85, -135.5], [-1.15, 11.3, -150.0], 1050),
  stop(0.69, [0.22, 10.85, -145.5], [-0.65, 11.35, -162.0], 1180),
  stop(0.72, [0.0, 10.92, -156.5], [0.0, 12.75, -174.0], 1310),
  // Three-Heaven-Gates Golden-Mist Ascension (z = -162 -> -184, y = +9.2 -> +16.0m; elevated floating ascent framing Golden Hall!)
  stop(0.745, [0.0, 12.88, -165.0], [0.0, 15.8, -188.0], 1334),
  stop(0.768, [0.0, 15.38, -173.0], [0.0, 18.45, -206.0], 1420),
  stop(0.792, [0.0, 17.65, -180.8], [0.0, 19.2, -222.0], 1500),
  stop(0.818, [0.0, 18.05, -187.5], [0.0, 19.35, -226.0], 1565),
  // Act 4: Terrace 4 — Tianzhu Golden Summit 360° Sky-Mirror Sanctuary (sweeping elevated hero arc, +2.45m -> +3.65m!)
  stop(0.855, [-1.85, 18.45, -195.5], [0.35, 19.65, -229.2], 1612),
  stop(0.895, [0.0, 18.85, -203.0], [0.0, 19.95, -229.2], 1612),
  stop(0.945, [1.75, 19.25, -209.5], [-0.3, 20.15, -229.2], 1612),
  stop(1.0, [0.0, 19.65, -214.0], [0.0, 20.35, -229.2], 1612),
]);

const FINAL_STAGE: StageInfo = Object.freeze({
  maxP: 1.05,
  idx: 7,
  stopIdx: 6,
  place: '终章 · 全域行旅',
  kicker: '终 · 收卷｜真山画册与行前手札',
  title: '云轴收卷 · 山海可赴',
  desc: '继续向下，展开三十四幅武当山海拔长卷、造物展馆与五卷行前手札——线上见山，线下可亲赴大岳太和。',
});

export const STAGES: readonly StageInfo[] = Object.freeze([
  Object.freeze({
    maxP: 0.085,
    idx: 0,
    stopIdx: 0,
    place: '玄岳门 · 寅时',
    kicker: '序 · 启门｜玄岳石坊 · 180M',
    title: '治世玄岳 · 第一山门',
    desc: '明嘉靖三十一年（1552）敕建石坊立于寅时晓雾中。越此四柱五楼，便离尘嚣，步入第一重叠水天镜。',
  }),
  Object.freeze({
    maxP: 0.295,
    idx: 1,
    stopIdx: 1,
    place: '太子坡 · 卯时',
    kicker: '第一境 · 磨针回心｜太子坡 · 600M',
    title: '九曲丹墙 · 一重天镜',
    desc: '卯时晨光漫过曲折红墙，左侧云海间宗师起势，廊内五云楼榫卯悬立；轻点画窗或木构即可近观。',
  }),
  Object.freeze({
    maxP: 0.378,
    idx: 2,
    stopIdx: 2,
    place: '太极云桥 · 登高',
    kicker: '云桥过渡｜张三丰太极拨云 · 600M → 780M',
    title: '浮石云桥 · 推雾见宫',
    desc: '青石浮阶悬于山岚之上。轻划前方紫霄拱门云幕，云气随指势旋开，渐露福地重檐。',
  }),
  Object.freeze({
    maxP: 0.575,
    idx: 3,
    stopIdx: 3,
    place: '紫霄宫 · 辰时',
    kicker: '第二境 · 皇家宫观｜紫霄广场 · 780M',
    title: '紫霄崇台 · 展旗晴岚',
    desc: '辰时日影过展旗峰，明永乐十一年敕建的丹墀广场豁然敞开；轻点孔雀蓝琉璃瓦、彩绘斗拱或「云外清都」古匾即可细赏。',
  }),
  Object.freeze({
    maxP: 0.722,
    idx: 4,
    stopIdx: 4,
    place: '南岩绝壁 · 巳时',
    kicker: '第三境 · 三十六岩之首｜南岩宫 · 1050M',
    title: '独阳绝壁 · 凌空石龙',
    desc: '巳时云气翻涌独阳岩：元代龙头石梁凌空探出深壑，崖松间偶见红白鼯鼠展膜掠云。',
  }),
  Object.freeze({
    maxP: 0.808,
    idx: 5,
    stopIdx: 4,
    place: '三天门 · 穿云',
    kicker: '古神道天门｜朝天宫 → 三天门 · 1310M → 1560M',
    title: '三门凌空 · 渐近天柱',
    desc: '过朝天宫人神分界，连穿一天门、二天门、三天门陡阶；云开处，大岳太和宫与天柱绝顶已在眼前。',
  }),
  Object.freeze({
    maxP: 0.965,
    idx: 6,
    stopIdx: 5,
    place: '天柱金顶 · 次日卯时',
    kicker: '第四境 · 大岳绝顶｜太和宫金殿 · 1612M',
    title: '天柱破晓 · 铜殿云穹',
    desc: '次日卯时破晓登临 1612 米紫金城，仰观永乐十四年铜铸金殿与玄武云象；继续前行，待星落天镜、旧影凝辉、终句浮现时，即可长按太极落印取笺。',
  }),
  FINAL_STAGE,
]);

/**
 * Sample camera position, look-at target, and integer altitude at route progress `p` (0..1)
 * using smooth Hermite S-curve interpolation. Optionally writes into `out` to avoid allocation.
 */
export function sampleRoute(p: number, out?: RouteSampleMutable): RouteSample {
  const pc = Number.isNaN(p) ? 0 : clamp01(p);
  let i = 0;
  while (i < CAMERA_ROUTE.length - 2) {
    const nextStop = CAMERA_ROUTE[i + 1];
    if (!nextStop || nextStop.p >= pc) break;
    i += 1;
  }
  const a = CAMERA_ROUTE[i];
  const b = CAMERA_ROUTE[i + 1];
  if (!a || !b) {
    throw new RangeError(`CAMERA_ROUTE stop index out of range: ${i}`);
  }
  const span = Math.max(1e-5, b.p - a.p);
  const u = clamp((pc - a.p) / span, 0, 1);
  // Smooth Hermite S-curve between stops (zero overshoot)
  const s = u * u * (3 - 2 * u);
  const px = lerp(a.pos[0], b.pos[0], s);
  const py = lerp(a.pos[1], b.pos[1], s);
  const pz = lerp(a.pos[2], b.pos[2], s);
  const lx = lerp(a.look[0], b.look[0], s);
  const ly = lerp(a.look[1], b.look[1], s);
  const lz = lerp(a.look[2], b.look[2], s);
  const alt = Math.round(lerp(a.alt, b.alt, s));

  if (out) {
    out.pos[0] = px;
    out.pos[1] = py;
    out.pos[2] = pz;
    out.look[0] = lx;
    out.look[1] = ly;
    out.look[2] = lz;
    out.alt = alt;
    return out;
  }
  return {
    pos: [px, py, pz],
    look: [lx, ly, lz],
    alt,
  };
}

/** Resolve the narrative HUD stage matching route progress `p`. */
export function getStageForProgress(p: number, options?: { inEpilogue?: boolean }): StageInfo {
  const rawP = Number.isFinite(p) ? p : 0;
  const stageP = options?.inEpilogue === false ? Math.min(rawP, 0.965) : rawP;
  for (const stage of STAGES) {
    if (stageP <= stage.maxP) return stage;
  }
  return FINAL_STAGE;
}

/**
 * Determine the active Sky-Mirror Terrace index (0..3) from camera Z coordinate
 * for single-Reflector handoff at mid-bridge/doorway cutoffs.
 */
export function getActiveTerraceIdx(camZ: number): TerraceIndex {
  if (Number.isNaN(camZ)) return 0;
  return camZ > -59.5 ? 0 : camZ > -98.0 ? 1 : camZ > -170.0 ? 2 : 3;
}
