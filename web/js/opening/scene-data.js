/**
 * Pure Scene Constants, Red-Wall Curve Equations, Artworks & 5-Act Camera Route.
 * Zero DOM or WebGL side effects.
 */
/* ============================================================================
   1. FIVE-ACT WUDANG SCENE DATA (180M -> 1612M)
   ============================================================================ */
export const TERRACE1_Y = 0.0;
export const TERRACE2_Y = 3.6;
export const TERRACE3_Y = 9.2;
export const TERRACE4_Y = 16.0;
export const STAIR_Z0 = -50.2;
export const STAIR_Z1 = -66.2;

// Exact S-curve equation for Terrace 1 Nine-Bend Red Wall so wall segments & mounted photos align to the millimeter!
export function redWallCenterX(z) {
  const t = Math.max(0, Math.min(1, (4.0 - z) / 55.0));
  return 5.85 + Math.sin(t * Math.PI * 1.8) * 0.34;
}
export function redWallInnerX(z) {
  return redWallCenterX(z) - 0.33;
}
export function redWallRotY(z) {
  const x0 = redWallCenterX(z + 0.5);
  const x1 = redWallCenterX(z - 0.5);
  return -Math.PI / 2 + Math.atan2(x1 - x0, 1.0);
}

export const WINDOWS = [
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
    metaLabel: '建筑与影像志',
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
    metaLabel: '建筑与影像志',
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
    metaLabel: '建筑与影像志',
    meta: '门洞层层框景构成经典东方空间纵深。摄影：Gisling · Wikimedia Commons《武当山复真观》· CC BY-SA 3.0。'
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
    metaLabel: '建筑与影像志',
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
    metaLabel: '建筑与影像志',
    meta: '南岩宫（1996 年第四批国保）为武当三十六岩中最秀美奇险之境。摄影：Gisling · Wikimedia Commons《武当山南岩宫》· CC BY-SA 3.0。'
  },
  {
    id: 'nanyan_ancient_path',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1180,
    tag: '第三境 · 远望古神道｜1180M',
    shortLabel: '南岩古神道 · 远望 1180M',
    title: '南岩古神道 · 悬崖暮岚',
    sub: '乌鸦岭至朝天宫古神道段（ALT 1180M）',
    img: '/real_v7/photos/sunset_wudang_a.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -148.5],
    rotY: -Math.PI / 2,
    w: 3.5, h: 2.35,
    stopP: 0.692,
    quote: '自南岩乌鸦岭踏明代青石古神道南行，回望峭壁古观隐于松林云岚之间，循榔梅祠、七星树一路拔高，前赴人神分界朝天宫。',
    metaLabel: '山景与古道影像志',
    meta: '南岩悬崖古建与古神道高海拔段云霞实拍。摄影：liuzr99 · Wikimedia Commons《武当山日落》· CC BY-SA 2.0。'
  },
  {
    id: 'wudang_mists_cliff',
    actId: 'act3',
    motifId: 'nanyan_cliff',
    altitudeM: 1310,
    tag: '第三境 · 远眺朝天宫｜1310M',
    shortLabel: '大岳太和 · 远望 1310M',
    title: '大岳太和 · 云海天柱',
    sub: '朝天宫段远眺天柱峰与太和宫云岚（ALT 1310M）',
    img: '/real_v7/official/dayue_taihe_cloudsea.jpg',
    pos: [5.72, TERRACE3_Y + 2.30, -156.5],
    rotY: -Math.PI / 2,
    w: 3.4, h: 2.28,
    stopP: 0.715,
    quote: '抵朝天宫人神分界处极目远眺，七十二峰在墨黛云海间层叠朝拱，太和宫丹墙与天柱峰金顶破云而出，自此即入一二三天门直攀绝顶。',
    metaLabel: '山景影像志',
    meta: '大岳太和云海全景实拍。摄影：卢家亮 · 武当山宣传图库。'
  }
];

export const ZIXIAO_HOTSPOTS = [
  {
    id: 'zixiao_plaque',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    uv: [0.50, 0.415],
    hitW: 4.8,
    hitH: 2.4,
    shortLabel: '云外清都 · 古匾格门',
    tag: '第二境 · 紫霄大殿局部｜780M',
    title: '紫霄大殿 · 云外清都古匾',
    sub: '紫霄宫中轴崇台 · 明成化十四年古匾与木构格门（ALT 780M）',
    detailImg: '/real_v7/photos/zixiao_lattice.jpg',
    directZoom: true,
    stopP: 0.455,
    quote: '登临明永乐十一年（1413）敕建的紫霄三层青石须弥座崇台，仰望成化十四年（1478）「云外清都」黑漆鎏金古匾与朱漆菱花格门，松风与宫观道乐意境自敞开广场穿雾而来。',
    metaLabel: '非遗文化与建筑志',
    meta: '紫霄宫始建于北宋宣和年间，现存主体为明永乐十一年（1413）敕建（1982 年第二批国保），系武当山保存最完整的明代皇家道观与国家级非遗「武当山宫观道乐」核心传承宫观。摄影：Gisling · Wikimedia Commons《武当山紫霄殿格子门》· CC BY-SA 3.0。'
  },
  {
    id: 'zixiao_dougong',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    uv: [0.74, 0.56],
    hitW: 4.6,
    hitH: 2.3,
    shortLabel: '紫霄殿 · 蓝匾彩绘斗拱',
    tag: '第二境 · 紫霄大殿局部｜780M',
    title: '紫霄殿 · 蓝匾彩绘斗拱',
    sub: '明代原构重檐歇山木构斗拱（ALT 780M）',
    detailImg: '/real_v7/photos/zixiao_dougong.jpg',
    stopP: 0.47,
    quote: '重檐之间高悬蓝底白字「紫霄殿」竖匾，左右一字排开的青绿彩绘斗拱如云翼托檐，见证武当现存唯一明代原构重檐歇山木构大殿的皇家气度。',
    metaLabel: '木构建筑与影像志',
    meta: '紫霄大殿上檐「紫霄殿」竖匾、彩绘斗拱与镂空琉璃饰板近景实拍。摄影：Gisling · Wikimedia Commons《紫霄殿的斗栱》· CC BY 3.0。'
  },
  {
    id: 'zixiao_tiles',
    actId: 'act2',
    motifId: 'zixiao_music',
    altitudeM: 780,
    uv: [0.255, 0.56],
    hitW: 4.8,
    hitH: 2.3,
    shortLabel: '孔雀蓝釉 · 琉璃飞脊',
    tag: '第二境 · 紫霄大殿局部｜780M',
    title: '紫霄青瓦 · 孔雀天釉',
    sub: '紫霄大殿重檐歇山琉璃瓦与脊兽（ALT 780M）',
    detailImg: '/gallery_real/zixiao_tiles.jpg',
    stopP: 0.45,
    quote: '紫霄大殿重檐歇山顶覆以武当独有的孔雀蓝釉琉璃瓦，日光掠过筒瓦与仙人脊兽，将山间晨岚与苍穹色泽烧进六百年不褪的釉面。',
    metaLabel: '琉璃工艺与影像志',
    meta: '紫霄宫孔雀蓝釉筒瓦与屋脊立像特写实拍。摄影：Gisling · Wikimedia Commons《武当山紫霄宫青琉璃瓦》· CC BY-SA 3.0。'
  }
];

export const ZIXIAO_CENSER_INFO = {
  id: 'zixiao_censer',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 780,
  tag: '第二境 · 紫霄丹墀广场｜780M',
  title: '紫霄宝鼎 · 崇台檀香',
  sub: '紫霄宫中轴青铜香炉（ALT 780M）',
  quote: '紫霄崇台丹墀正中立青铜亭阁宝鼎，一缕清烟沿御阶袅袅升向重檐大殿与展旗峰云雾，步入敞阔广场便觉天地豁然。',
  metaLabel: '皇家道观礼制',
  meta: '明代皇家道观讲求前水、中炉、高台、靠山的空间礼序：背倚展旗峰、前临宝鼎与镜池，尽显天人合一气韵。'
};

export const DRAGON_INFO = {
  id: 'dragon_incense',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 元代绝壁实景｜1050M',
  title: '南岩绝壁 · 天下第一龙头香',
  sub: '南岩宫两仪殿悬崖石梁（ALT 1050M）· 元代延祐年间雕凿',
  quote: '元代延祐年间（约 1314 年前后）雕凿的青石龙梁凌空探出万丈云壑，龙头顶托石刻/铜铸香炉；清康熙十二年（1673）川湖总督蔡毓荣立碑禁烧以护香客，化惊险为敬畏，正合武当向善护生之道。',
  metaLabel: '全国重点文物保护单位与影像志',
  meta: '南岩宫为第四批全国重点文物保护单位；龙头香系元代雕凿 2.9 米凌空龙首石梁，因正对天柱峰金殿被誉为「天下第一香」。实拍影像：Gisling · Wikimedia Commons · CC BY-SA 3.0。'
};

export const GOLDEN_HALL_INFO = {
  id: 'golden_hall_3d',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 明永乐铜铸金殿｜1612M',
  title: '天柱金顶 · 大岳太和宫金殿',
  sub: '武当山天柱峰紫金城（ALT 1612M）· 第一批国保 · 1994 年世界文化遗产',
  quote: '明永乐十四年（1416）北京铸造、水陆转运至顶榫卯拼装，通高 5.54 米、面阔进深均三间，主体及铜构件重逾百吨，为中国现存最大、等级最高的铜铸鎏金仿木结构重檐庑殿建筑。',
  metaLabel: '世界遗产与影像志',
  meta: '1961 年列为第一批全国重点文物保护单位「武当山金殿」（2006 年并入「武当山古建筑群」），1994 年列入 UNESCO《世界遗产名录》（编号 705）。正面实拍：Yumeto（2025）· CC BY-SA 4.0；双翼云海实拍：liuzr99 · CC BY-SA 2.0。'
};

export const TWELVE_BEAMS_INFO = {
  tag: '第一境 · 3D 榫卯力学示意',
  title: '一柱十二梁 · 榫卯原理示意',
  sub: '太子坡五云楼顶层节点（60° 陡坡 · 地上五层高 15.8M）· 概念示意模型',
  quote: '明永乐十年始建、清康熙重修的五云楼依狮子峰 60° 陡坡而建，地上五层高 15.8 米；顶层局部以单柱错层穿插交叠十二根不同方向梁枋，全木榫卯无钉无铆，暗合武当太极「四两拨千斤」的力学哲学。',
  metaLabel: '概念示意与交互说明',
  meta: '本三维构件为「一柱十二梁」抬梁与穿斗结合榫卯力学原理概念示意模型（呈分层旋转示意展开，非五云楼建筑 1:1 激光测绘），全木梁枋配木楔榫头（无金属箍钉）；点击下方按钮可动态拆解与复位十二道交错梁枋。'
};

export const TAIJI_MASTER_INFO = {
  id: 'taiji_master',
  actId: 'act1',
  motifId: 'taizipo_redwall',
  altitudeM: 600,
  tag: '第一境 · 游廊借景云海｜600M',
  title: '云深见势 · 宗师一招半式',
  sub: '武当内家太极意象 · 翻涌云崖墨松间见云手气韵（ALT 600M）',
  quote: '行至太子坡朱漆长廊，回望左侧云海翻涌的孤崖墨松，偶见道袍宗师一招半式——起势云手、袖带山岚，不露其相而见其神，正合武当太极「用意不用力、云随气转」的东方写意。',
  metaLabel: '武当太极文脉与交互说明',
  meta: '「武当武术」为首批国家级非物质文化遗产。观澜左侧云海宗师起势，或前行至紫霄拱门轻划太极云幕，皆可解锁终章明信片「太极拨云」印记。'
};

export const TAIJI_CLOUD_INFO = {
  id: 'taiji_cloud',
  actId: 'act2',
  motifId: 'zixiao_music',
  altitudeM: 720,
  tag: '太极云桥 · 非遗武当太极｜600M → 780M',
  title: '张三丰 · 太极拨云手',
  sub: '天下太极出武当 · 紫霄拱门云幕交互（ALT 720M）',
  quote: '明代道家宗师张三丰于武当结庵悟道、创演武当内家拳与太极心法，讲究「用意不用力、以柔克刚、动静相生」——正如轻划云幕间雾气顺势旋开，步步登高皆合太极流转之韵。',
  metaLabel: '非遗武术与馆藏文脉',
  meta: '「武当武术」为首批国家级非物质文化遗产；武当博物馆馆藏国家一级文物「明代铜鎏金张三丰坐像」亦为武当官方数字文化核心图腾。轻划拱门云幕可解锁终章明信片「太极拨云」印记。'
};

export const FEISHU_INFO = {
  id: 'feishu_nanyan',
  actId: 'act3',
  motifId: 'nanyan_cliff',
  altitudeM: 1050,
  tag: '第三境 · 生态萌宠｜1050M',
  title: '南岩小飞鼠 · 灵鼯掠云',
  sub: '红白鼯鼠（国家“三有”保护野生动物）· 南岩绝壁栖松滑翔 · 1050M',
  quote: '栖居于南岩峭壁与苍松间的红白鼯鼠（古称「飞生」），身披栗红斗篷、胸腹如云宣洁白；晨昏之际或栖松望崖、侧首轻鸣，或凌空展膜滑翔于万丈云壑，被旅人亲切唤作武当“翼装精灵”，亦成为武当人气生态文创原型。',
  metaLabel: '生态保护与文创彩蛋说明',
  meta: '红白鼯鼠（Petaurista alborufus）为国家“三有”保护野生动物（有重要生态、科学、社会价值的陆生野生动物），实景游览南岩绝壁与山林晨昏时偶有邂逅，请远观勿投喂。触发灵鼯掠云已为你解锁终章明信片隐藏款「福鼠临崖」朱砂小印。'
};

export const XUANWU_INFO = {
  id: 'xuanwu_summit',
  actId: 'act4',
  motifId: 'jinding_dawn',
  altitudeM: 1612,
  tag: '第四境 · 武当精神图腾｜1612M',
  title: '玄武龟蛇 · 水火既济云象',
  sub: '非真武不足当之 · 天柱金顶墨云暗金双映（ALT 1612M）',
  quote: '武当山古称太和山，因真武大帝修道飞升而有「非真武不足当之」之名；玄武居北方七宿（斗牛女虚危室壁），以灵龟、腾蛇合体象征道家「水火既济、阴阳和合」——浓淡玄墨云气半藏金殿穹顶，暗金晨光镶脊，倒映玄冥天镜。',
  metaLabel: '神话图腾与东方玄幻美学',
  meta: '明清道藏与武当古建均以龟蛇玄武为核心护山图腾，亦是当代武当博物馆“道韵武当·东方玄幻美学”文创体系的重要母题。登顶见证玄武云显已为你解锁终章明信片「玄武既济」鎏金暗纹。'
};

/* ============================================================================
   2. CAMERA ROUTE: FULL 5-ACT IMPERIAL CENTRAL AXIS (180M -> 1612M · 1120vh)
   ============================================================================ */
export const CAMERA_ROUTE = [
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
  // Act 2: Terrace 2 — Open Zixiao Royal Courtyard Plaza & Level 3D Walk-Through Sanctuary Hall!
  { p: 0.405, pos: [0.0,   5.28, -68.8],  look: [0.0,   8.20, -95.1],  alt: 780 },
  { p: 0.448, pos: [-1.75, 5.58, -74.6],  look: [0.25,  8.75, -95.1],  alt: 780 },
  { p: 0.486, pos: [1.75,  6.45, -80.2],  look: [-0.15, 9.45, -95.1],  alt: 780 },
  { p: 0.518, pos: [0.05,  7.12, -89.2],  look: [0.05,  7.60, -99.8],  alt: 788 },
  { p: 0.538, pos: [0.04,  7.10, -96.4],  look: [0.0,   7.42, -106.5], alt: 798 },
  // Sunlit Zixiao Rear Mountain Courtyard (z = -103.5 -> -108.8, y = 5.32m) & Monotonic 14-Step Trail (z = -108.8 -> -121.2)
  { p: 0.560, pos: [0.0,   7.18, -105.6], look: [-0.20, 8.35, -122.0], alt: 830 },
  { p: 0.582, pos: [-0.36, 9.15, -113.8], look: [-0.60, 10.25, -138.0], alt: 920 },
  { p: 0.602, pos: [-0.22, 10.82, -119.2], look: [-0.30, 11.20, -144.0], alt: 1005 },
  // Act 3: Terrace 3 — Nanyan Cliff Palace & Dragon-Head Incense (+1.65m eye level, gentle leftward chasm vista sweep)
  { p: 0.62,  pos: [-0.15, 10.85, -123.5], look: [0.10,  11.25, -144.0], alt: 1050 },
  { p: 0.66,  pos: [0.45,  10.85, -135.5], look: [-1.15, 11.30, -150.0], alt: 1050 },
  { p: 0.69,  pos: [0.22,  10.85, -145.5], look: [-0.65, 11.35, -162.0], alt: 1180 },
  { p: 0.72,  pos: [0.0,   10.92, -156.5], look: [0.0,  12.75, -174.0], alt: 1310 },
  // Three-Heaven-Gates Golden-Mist Ascension (z = -162 -> -184, y = +9.2 -> +16.0m; elevated floating ascent framing Golden Hall!)
  { p: 0.745, pos: [0.0,   12.88, -165.0], look: [0.0,  15.80, -188.0], alt: 1334 },
  { p: 0.768, pos: [0.0,   15.38, -173.0], look: [0.0,  18.45, -206.0], alt: 1420 },
  { p: 0.792, pos: [0.0,   17.65, -180.8], look: [0.0,  19.20, -222.0], alt: 1500 },
  { p: 0.818, pos: [0.0,   18.05, -187.5], look: [0.0,  19.35, -226.0], alt: 1565 },
  // Act 4: Terrace 4 — Tianzhu Golden Summit 360° Sky-Mirror Sanctuary (sweeping elevated hero arc, +2.45m -> +3.65m!)
  { p: 0.855, pos: [-1.85, 18.45, -195.5], look: [0.35,  19.65, -229.2], alt: 1612 },
  { p: 0.895, pos: [0.0,   18.85, -203.0], look: [0.0,   19.95, -229.2], alt: 1612 },
  { p: 0.945, pos: [1.75,  19.25, -209.5], look: [-0.30, 20.15, -229.2], alt: 1612 },
  { p: 1.00,  pos: [0.0,   19.65, -214.0], look: [0.0,   20.35, -229.2], alt: 1612 }
];

export const STAGES = [
  { maxP: 0.085, idx: 0, stopIdx: 0, place: '玄岳门 · 寅时',   kicker: '序 · 启门｜治世玄岳 · 180M',       title: '治世玄岳 · 数智启山', desc: '穿过山门外围明代「治世玄岳」石牌坊，步入数字武当叠水天镜，开启世界文化遗产五幕云游之旅。' },
  { maxP: 0.295, idx: 1, stopIdx: 1, place: '太子坡 · 卯时',   kicker: '第一境 · 磨针砺志｜太子坡 · 600M',  title: '九曲朱墙 · 一重天镜', desc: '循真武少年「铁杵磨针」回心处沿青石御道缓行，感悟五云楼「一柱十二梁」纯木榫卯，点击画窗或 3D 模型即可细赏。' },
  { maxP: 0.378, idx: 2, stopIdx: 2, place: '太极云桥 · 登高', kicker: '太极云桥｜张三丰太极拨云 · 600–780M', title: '太极拨云 · 踏阶登高', desc: '悬空浮石凌波抬升，轻划前方紫霄拱门云雾光幕即可体验「太极拨云手」，推雾见宫步入紫霄福地。' },
  { maxP: 0.575, idx: 3, stopIdx: 3, place: '紫霄宫 · 辰时',   kicker: '第二境 · 皇家崇台｜紫霄广场 · 780M', title: '紫霄崇台 · 展旗仰观', desc: '穿拱门而出，两侧豁然敞开为明永乐十一年敕建的紫霄丹墀广场；拾级仰望重檐大殿与展旗峰叠翠，轻点殿顶琉璃瓦、斗拱或「云外清都」古匾即可细赏。' },
  { maxP: 0.722, idx: 4, stopIdx: 4, place: '南岩绝壁 · 巳时', kicker: '第三境 · 绝壁古观｜南岩宫 · 1050M',  title: '绝壁生观 · 祈福问道', desc: '天人合一的崖窟丹宫与元代绝壁「龙头香」悬于云壑，左侧苍松枝头偶见红白鼯鼠栖息滑翔，远眺七十二峰云岚。' },
  { maxP: 0.808, idx: 5, stopIdx: 4, place: '三天门 · 穿云',   kicker: '古神道天门｜朝天宫 → 三天门 · 1310–1560M', title: '三重天门 · 穿云直上', desc: '过朝天宫人神分界，循一天门、二天门、三天门陡阶破雾攀升，越过朝圣门与大岳太和宫即达天柱峰紫金城。' },
  { maxP: 0.965, idx: 6, stopIdx: 5, place: '天柱金顶 · 次日卯时', kicker: '第四境 · 世界遗产｜天柱金顶 · 1612M', title: '祈福胜地 · 太极武当', desc: '次日卯时破晓登临 1612 米天柱峰紫金城，仰观永乐铜铸太和宫金殿；可点击金殿细赏，或长按太极落印求取武当云海时辰笺。' },
  { maxP: 1.05,  idx: 7, stopIdx: 6, place: '终章 · 全域行旅', kicker: '终 · 落地｜山上山下全域联动',       title: '云端漫游 · 山海可赴', desc: '继续向下滚动展开墨黛暗幕实拍画册与行旅索引：查阅武当实拍长卷、山下《武当一梦》与“太极之夜”攻略及官方指引。' }
];

export function sampleRoute(p, THREE) {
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
