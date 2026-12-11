# 《青云问道 · 武当》工程架构、文史核校与全链路版权溯源说明

> **适用赛事**：2026“数字武当杯”AI 应用创新大赛 · 赛道四（数字文创）  
> **当前版本**：《青云问道 · 武当》五幕穿云登高旗舰生产版（入口 `/index.html` → `web/v7-opening.html`，Cloudflare Workers Static Assets 项目名 `wudang-qingyun`）  
> **创作模式与红线**：人机协同（AI 仅用于前端三维模块化架构协同、GLSL 着色器与算法编写、文旅内容核校及自动化巡检；**运行态全链路严守「0 AI 生成图片 · 0 AI 生成视频 · 0 异地风景/海外空镜 · 0 移动端 `<video>` · 0 表单输入框」五条红线**）。全站 100% 视觉摄影采自 Wikimedia Commons 武当山合规署名实拍（CC BY / CC BY-SA）、2026「数字武当杯」武当山官方宣传图库精选 5 幅赛事授权实拍（保留摄影师署名）与明清公版武当舆图；PBR 材质与 1K HDRI 环境光采自 Poly Haven（CC0）；三维示意与武当文化 IP 模型为 100% 纯程序化 Python/NumPy SDF 原创烘焙；配乐采自 Kevin MacLeod（CC BY 4.0）与 Wikimedia（CC0）自然声景；中文字库采自本地自托管 SIL OFL 1.1 WOFF2。

---

## 一、 实际工程目录结构（与仓库 `public/`、`web/`、`scripts/` 完全同步）

```text
wudang-qingyun/
├── wrangler.jsonc                               # Cloudflare Workers Static Assets 部署配置（name: wudang-qingyun, assets: ./dist）
├── public/                                      # 静态资产根目录（构建脚本物化至无软链 ./dist）
│   ├── _headers                                 # Cloudflare Pages / Workers HTTP 缓存策略与安全头配置
│   ├── index.html -> ../web/v7-opening.html     # 站点主入口软链（本地 POSIX 兼容）
│   ├── v7-opening.html -> ../web/v7-opening.html
│   ├── js -> ../web/js                          # 原生 ES Modules
│   ├── data -> ../web/data                      # 路线、贴士、全域生态、IP 图谱、官方平台与版权分层 JSON
│   ├── css/                                     # 3 个按职责拆分的样式模块（零内联巨型 <style>）
│   │   ├── base-hud.css                         # 东方四色变量、自托管字体声明、Hero 门户与全局 HUD
│   │   ├── inspect-stage.css                    # 展品检视舞台、3D 悬浮标签与太极八卦光标
│   │   └── epilogue-shichen.css                 # 终章墨黛画廊、五卷行旅索引与时辰笺交互模态框
│   ├── fonts/                                   # 本地自托管零外链 WOFF2 字库（SIL OFL 1.1）
│   │   ├── wudang-serif-regular.woff2
│   │   ├── wudang-serif-bold.woff2
│   │   ├── wudang-kai.woff2
│   │   └── OFL.txt
│   ├── twelve_beams_baked.glb                   # 烘焙 AO 倒角「一柱十二梁」纯木榫卯概念示意模型
│   ├── models/                                  # 3 尊纯程序化 Python/NumPy SDF Surface Nets 武当文化 IP GLB
│   │   ├── wudang_taiji_master.glb              # 第一境：云深见势 · 武当太极宗师虚影与青崖墨松
│   │   ├── wudang_feishu.glb                    # 第三境：南岩红白鼯鼠「武当小飞鼠」萌宠 IP
│   │   └── wudang_xuanwu.glb                    # 第四境：天柱金顶护山图腾 · 玄武龟蛇合体雕塑
│   ├── real_v7/
│   │   ├── official/                            # 武当山官方宣传图库精选 5 幅赛事授权实拍（保留摄影师署名）
│   │   │   ├── wudang_xianshan_panorama.jpg     # 刘国胜《武当仙山全景图》
│   │   │   ├── yunwai_qingdu_cloudsea.jpg       # 陆国庆《云外清都》
│   │   │   ├── dayue_taihe_cloudsea.jpg         # 卢家亮《大岳太和》
│   │   │   ├── wudang_kungfu_fuchen.jpg         # 杨晓宁《武当功夫》
│   │   │   └── zixiao_taichi_dawn.jpg           # 邓丽芬《晨练》（亦用于紫霄款时辰笺正面）
│   │   ├── prologue_mix/                        # 开篇三章 60fps 实时 Ken Burns 运镜配置 manifest.json
│   │   ├── wudang_atlas.json                    # 34 景武当实拍图鉴元数据（海拔 180M → 1612M 严格递增）
│   │   ├── photos/                              # Wikimedia Commons 武当古建高清实拍（含南岩、紫霄、太子坡、五龙、琼台等）
│   │   ├── photos_extra/                        # 武当群峰云海、天柱金殿、紫金城崖下石殿实拍
│   │   ├── skies/                               # 晨云、金顶天空球与云海贴图（sky_morning_clouds / sky_summit_dawn / cloud_sea_real 等）
│   │   └── xuanyue_arch_cutout.webp             # 明代「治世玄岳」石牌坊四层视差前景抠图
│   ├── opening_candidates/
│   │   ├── ancient_maps/                        # 明宋旭《武当山图》、清乾隆《大岳太和山纪略》公版武当舆图
│   │   └── audio_lite/                          # 无缝立体声自然环境音（stream_lite / wind_lite）与原创物理建模武当器物拟音（bell_lite / chime_lite / wood_mortise / seal_stamp / paper_flip）
│   ├── gallery_real/                            # Wikimedia Commons 武当金殿、紫霄宫、三清殿、太和宫高清实拍
│   ├── real_v3/                                 # 武当山云岚实拍 (wudang_mists_real.jpg)、《千里江山图》环幕与 FFT 水波法线
│   ├── pbr/                                     # Poly Haven 100% CC0 建筑 PBR 贴图（painted_plaster_wall / coast_sand_rocks_02 / wood_table_worn）与 1K HDRI（kiara_1_dawn_1k.hdr / spruit_sunrise_1k.hdr）
│   ├── soundtrack/                              # 四幕统一调性（C/Am/Dm）与 -16 LUFS 母带重制开源主题配乐（Kevin MacLeod CC BY 4.0）
│   └── vendor/                                  # 本地化零外链 Three.js + GSAP / ScrollTrigger ESM
├── web/
│   ├── v7-opening.html                          # 生产主入口 HTML（语义骨架 + 外部模块化 CSS/ESM）
│   ├── data/
│   │   └── wudang-routes.json                   # 双经典游线、全域生态、IP 图谱、票务/交通/四季、三站官方职能与五层版权声明
│   └── js/
│       ├── v7-opening.js                        # 主 3D 引擎编排器：渲染管线、HDRI 环境光照、模块组合与帧循环
│       ├── v7-audio-engine.js                   # 统一单 AudioContext 空间声景引擎（3.2s 山谷混响 IR、母线限幅、等功率交叉淡化与 3D 声像）
│       ├── v7-interlude.js                      # 开篇三章纯武当穿云序幕播放器
│       ├── v7-acts34.js                         # 第三境南岩绝壁 & 第四境天柱金顶 136° 曲面圣坛
│       ├── v7-epilogue.js                       # 终幕墨黛暗幕 34 景 3D 透视画廊、五卷 1px 细线行旅索引与时辰笺编排
│       ├── v7-shichen-card.js                   # 「武当云海时辰笺」111°E 本地平太阳时百刻制 13,500 息 × 朱砂白文印双面明信片引擎
│       └── opening/                             # 10 个高内聚、严格无环依赖的 3D 开篇子模块
│           ├── scene-data.js                    # 纯场景常量、九曲红墙曲线方程、10 展窗元数据与五幕相机路径
│           ├── materials.js                     # 东方四色 PBR 建筑材质、太极阵列纹理与云雾素材工厂
│           ├── mirror-water.js                  # 四重叠水天镜单 Reflector 切换与水纹交互涟漪系统
│           ├── terrace-architecture.js          # 第一/二境玄岳门、九曲黄河墙、明代敞廊与太极云桥构筑
│           ├── environment.js                   # 远山群峰层次、官方云海巨幕、3D 柔光云帘与漂浮落叶粒子
│           ├── windows-and-beams.js             # 实拍画窗展架与「一柱十二梁」GLB 加载拆解交互
│           ├── cloud-ip-apparitions.js          # 三尊武当文化 IP（宗师、小飞鼠、玄武）云海奇遇与明信片印记解锁
│           ├── ip-shaders.js                    # 3 尊武当 IP 定制 GLSL 着色器（绒毛、水墨云气、太极气带、玄武鎏金与晨岚）
│           ├── hud-and-inspect.js               # 阶段 HUD、海拔标尺、3D 投影悬浮标签与博物馆检视舞台
│           └── scroll-and-portal.js             # 1680vh 原生慢阻尼滚动、入山门户推进与终幕过渡控制器
├── scripts/
│   ├── dev_server.mjs                           # 跨平台零依赖本地开发服务器（直接映射 web/ 与 public/，无需 POSIX 软链）
│   ├── build_cf_pages.mjs                       # 无软链 ./dist 静态产物打包脚本（含 Cloudflare 25 MiB 单文件校验与软链环路保护）
│   ├── test_modular_structure.mjs               # TDD 模块化与部署校验套件（--phase=css|data-mat|water-env|arch-win|full|cf）
│   ├── wudang_sculpt_lib.py                     # 可复用纯程序化 Python/NumPy 3D SDF Surface Nets 雕塑与 glTF 2.0 烘焙库
│   ├── bake_twelve_beams_glb.py                 # 「一柱十二梁」纯木榫卯顶点 AO 烘焙 GLB 构建脚本
│   ├── bake_taiji_master_glb.py                 # 第一境「云深见势」武当太极宗师 SDF GLB 烘焙脚本
│   ├── bake_feishu_glb.py                       # 第三境「南岩小飞鼠」红白鼯鼠 SDF GLB 烘焙脚本
│   ├── bake_xuanwu_glb.py                       # 第四境「玄武龟蛇」护山图腾 SDF GLB 烘焙脚本
│   ├── remaster_audio.py                        # 四幕配乐统一调性 / -16 LUFS 母带重制、无缝循环环境音与物理建模拟音构建脚本
│   └── render_opening_mix.py                    # 开篇三章纯武当实拍与古图离线调色渲染脚本
├── README.md                                    # 项目概览、本地运行与 Cloudflare 部署指南
└── docs/
    └── AI创作溯源与工程说明.md                     # 本文件
```

---

## 二、 五幕架构与核心工程实现

### 1. 东方四色视觉与五幕真实登高空间（`web/js/v7-opening.js`、`web/js/opening/*`、`web/js/v7-acts34.js`）
- **东方四色规范**：墨黛 `#141920`、云宣 `#F6F1E7`、朱墙 `#8C2D23`、鎏金 `#D4AF6A`；物理光照采用 Poly Haven CC0 1K HDRI（`kiara_1_dawn_1k.hdr` 与 `spruit_sunrise_1k.hdr`）经 PMREM 预滤波驱动真实金属/琉璃环境反射。
- **五幕真实海拔与两日顺时问道叙事（`1680vh` 原生滚动 + GSAP ScrollTrigger 慢阻尼）**：
  - **序 · 启门（玄岳门 · `180M` · 寅时）**：4 层深度视差明代「治世玄岳」石牌坊入口，进入后播放三章纯武当实拍与明清舆图穿云序幕，以青黛云雾无缝过渡入实时 WebGL。
  - **第一境 · 红墙（太子坡 · 复真观 · `600M` · 卯时）**：九曲黄河墙、复真观实拍窗景、可交互 3D「一柱十二梁」纯木榫卯概念示意模型，及左侧云海游廊「云深见势 · 武当太极宗师」写意虚影。
  - **第二境 · 紫霄（紫霄宫崇台 · `780M` · 辰时）**：沿太极云桥抬升，轻划拱门云幕体验「张三丰 · 太极拨云手」，呈现重檐歇山式紫霄大殿、孔雀蓝琉璃瓦与御道实景，经「紫霄出云门」循西南向古神道前往南岩。
  - **第三境 · 绝壁（南岩宫 → 朝天宫段 · `1050M — 1310M` · 巳时）**：呈现南岩悬崖红墙、元代雕凿「龙头香」、南岩古神道暮岚与朝天宫远眺大岳太和云海实拍，并邂逅「南岩小飞鼠 · 三蝠惊鸿掠云」生态彩蛋；穿行一二三天门云幕经大岳太和宫赴顶。
  - **第四境 · 问鼎（天柱峰 · 紫金城 · 太和宫金殿 · `1612M` · 次日卯时（破晓晨霞））**：遵循真实两日登山宿山观日出动线，次日卯时破晓步入 `136°` 曲面金殿实拍圣坛 + `360°` 武当实拍云海 + 穹顶「玄武龟蛇 · 水火既济云象」，长按太极 `1.0s` 触发「武当云海时辰笺」落印仪式。
  - **终 · 落地（墨黛暗幕极简画册与行旅志）**：`34` 景海拔严格递增（`180M → 1612M`）3D 透视无框画廊、五卷 1px 细线行旅索引（经典游线、山上山下联动、武当超级 IP 图谱、实用贴士、版权溯源）与三栏官方平台指引。

### 2. 60fps 实时 Ken Burns 无视频开篇穿云序幕（`web/js/v7-interlude.js`、`public/real_v7/prologue_mix/manifest.json`）
- 全站 **`0` `<video>` 标签、`0` `.mp4` 请求**，彻底规避移动端视频劫持、自动播放受限与黑屏问题；
- 由 9 幅高清纯武当源图（明代宋旭《武当山图》、刘国胜《武当仙山全景图》、邓丽芬紫霄晨练、杨晓宁武当拂尘功夫、太子坡红墙、清乾隆《大岳太和山纪略》天柱峰图、武当破晓日出、天柱峰金殿实拍与陆国庆《云外清都》云海）构成「壹 · 敕建 / 贰 · 太极 / 叁 · 启程」三章叙事，通过 Canvas 2D 实时浮点 Ken Burns 运镜、宋画淡雅调色与青黛云雾溶镜无缝过渡至实时 WebGL 舞台（首章仅需预载 2 图，去除 360 张离线预烘帧并立减 `13+ MiB` 发布体积）。

### 3. 纯程序化 Python/NumPy 3D 雕塑与「一柱十二梁」榫卯示意模型（`scripts/wudang_sculpt_lib.py`、`scripts/bake_*_glb.py`）
- **「一柱十二梁」概念示意模型（`scripts/bake_twelve_beams_glb.py` → `public/twelve_beams_baked.glb`）**：依据明永乐十年始建、清康熙重修的太子坡五云楼（依狮子峰 `60°` 陡坡而建，地上五层高 `15.8` 米）顶层单柱穿插交叠十二根不同方向梁枋的力学原理，通过程序化倒角几何与解析式顶点 AO 烘焙生成单一紧凑 GLB；明确界定为 **「榫卯力学原理概念示意模型」**（非建筑 1:1 激光点云测绘），全构件采用陈年老杉木与硬木木楔材质（**无任何金属箍钉**），避免与“全木榫卯、无钉无铆”自相矛盾；检视舞台支持平滑多层级拆解与复位。
- **3 尊纯程序化 Python/NumPy SDF 雕塑武当文化 IP（`scripts/wudang_sculpt_lib.py` + `bake_taiji_master_glb.py` / `bake_feishu_glb.py` / `bake_xuanwu_glb.py` → `public/models/`）**：采用向量化 3D SDF 布尔平滑融合、Naive Surface Nets 等值面提取、Newton-Raphson 表面投影、Taubin 非收缩拉普拉斯平滑及 6 采样解析式 SDF AO 烘焙，100% 离线程序化生成标准 glTF 2.0 `.glb`（零外部第三方 3D 模型、零 AI 3D 生成），分别呈现第一境云海太极宗师（`wudang_taiji_master.glb`）、第三境南岩红白鼯鼠（`wudang_feishu.glb`）与第四境玄武龟蛇护山图腾（`wudang_xuanwu.glb`），并由 `web/js/opening/ip-shaders.js` 提供定制 GLSL 材质表现。

### 4. 「武当云海时辰笺」历法算法、实拍来源与篆刻规制（`web/js/v7-shichen-card.js`）
- **武当山 `111°E` 本地平太阳时 ×《黄帝内经·灵枢·五十营》昼夜百刻制**：依据武当山约 `111°00'E` 经度（较北京时间中央经线 `120°E` 偏西 `9°`，本地平太阳时晚 `36` 分钟）实时换算武当本地太阳时，并采用先秦至明代《大统历》通行之昼夜百刻制（`1 昼夜 = 86,400 秒 = 100 刻`，`1 刻 = 864 秒 = 14 分 24 秒`），恰整除 **`135` 息/刻**（`1 息 = 6.4 秒`），百刻累计精确等于 **`13,500` 息**（彻底消除清代 96 刻制与百刻制混用导致的截断误差）；
- **四套武当实景版式与完整署名**：按游客最长驻足 3D 景点自动匹配 4 套漆金雕窗正面（太子坡九曲红墙 `liuzr99` CC BY-SA 2.0、紫霄宫太极晨练 `邓丽芬 · 武当山官方宣传图库` 赛事授权实拍、南岩绝壁龙头香 `liuzr99` CC BY-SA 2.0、天柱金顶 `liuzr99` CC BY-SA 2.0），背面与壁纸均完整保留摄影师及协议署名，并集成青绿描金竖排花笺、实测国保经纬度、武当山邮编 `442714` 与三枚可解锁云海奇遇小印（太极拨云 / 蝠临南岩 / 玄武既济）；
- **篆刻规制与导出规格**：方印呈朱红印底配浅色/留白文字，严格按《现代汉语词典》与篆刻学通制标为 **「朱砂白文方印（白文印 / 阴文）」**；支持无水印导出 `1200×1600` 双面典藏合图与 `1080×1920` 手机锁屏壁纸。

---

## 三、 文史与地理事实核校要点（依据权威公开发布资料）

| 核校维度 | 核校结论与站点统一口径 | 权威依据 |
|---|---|---|
| **法定名称** | 天柱峰铜铸鎏金殿统称「金殿 / 大岳太和宫金殿」；峰顶石城统称「紫金城」 | 国务院第一批国保名录（1961，1-94「武当山金殿」）、UNESCO #705（*The Golden Hall*, *Taihe Palace*）、清乾隆九年《大岳太和山纪略》刻本、金殿铜匾实物铭文 |
| **紫霄大殿规制** | 武当山现存唯一的 **重檐歇山顶** 木构大殿；正中名匾为 **「云外清都」**（繁体「雲外清都」） | 第二批国保紫霄宫档案、湖北省文物局、武当山道教协会及仓库原图 `zixiao_lattice.jpg` 匾额实物 |
| **南岩龙头香** | **元代延祐年间（约 1314 年前后）** 雕凿，龙头顶托石刻/铜铸香炉；清康熙十二年（1673）蔡毓荣立碑禁烧 | 第四批国保南岩宫档案及现存清康熙十二年《禁烧龙头香》石碑 |
| **五云楼与金殿数据** | 五云楼依狮子峰 **60° 陡坡** 而建，地上五层高 **15.8 米**；金殿永乐十四年（1416）铸造，通高 **5.54 米**、面阔进深三间，主体及铜构件 **重逾百吨**（删去无统一冶金考证之“20吨铜/300公斤金”旧说） | 湖北省人民政府网、湖北日报专题报道、明《敕建大岳太和山志》、湖北省外办 UNESCO 资料 |
| **空间动线与实测坐标** | 玄岳门距游客中心约 6 公里；太子坡为景区环保观光车东西线换乘枢纽；**琼台索道下站约 `850m`，上站约 `1495m`，全长 `1512m`、高差 `645m`，出上站仍需步行石阶约 `20–30` 分钟抵 `1612m` 金顶**；301 路公交单程约 40 分钟（票价 2 元，打车约 20–25 分钟）；紫霄赴南岩/金顶为 **西南向**，登顶经三天门 → 朝圣门 → **大岳太和宫** → 紫金城金殿 | 武当山景区官方导览与观光车指引、丹江口公交 301 路公告、国保测绘公开坐标（太子坡 `32°26'45"N 111°03'30"E`、紫霄 `32°25'36"N 111°01'21"E`、南岩 `32°25'24"N 111°00'42"E`、金顶 `32°24'03"N 111°00'14"E`） |
| **两日问道时辰逻辑** | 首日：序·玄岳门（寅时）→ 第一境·太子坡（卯时）→ 第二境·紫霄宫（辰时）→ 第三境·南岩绝壁（巳时）；**第四境·天柱金顶明确标为「次日卯时（破晓晨霞）」**，与两日宿山观日出登山动线及晨霞画面严格一致 | `web/js/opening/scene-data.js`、`web/data/wudang-routes.json` 与实景光影口径全站统一 |
| **图景与位置逐一对应** | 清除河南老君山、故宫宫猫、海外挪威湖雾/东南亚香炉视频与施工挡布照片；`sanqing_hall/lattice` 归位 **琼台中观·三清殿**；`yunyan_chubu` 归位 **第一境·太子坡复真观**；`liuzr_wd_12` 归位 **天柱峰紫金城崖下仿木石殿（1580m）** | 画面香炉铸字「瓊臺中觀」、复真观门洞同景「雲巖初步」匾额及建筑形制逐张视觉复核 |
| **道教用语与声景边界** | 杜绝「古刹」「佛光」及藏传佛教颂钵音效，统一使用「道宫 / 宫观」「宝光 / 日晕」与传统铜钟/铜磬物理拟音；明确区分开源背景配乐（Kevin MacLeod CC BY 4.0）与国家级非遗「武当山宫观道乐」（标注为“致敬非遗意境配乐”） | 《现代汉语词典》（第 7 版）、中国非物质文化遗产网（项目编号 Ⅱ-69「武当山宫观道乐」） |
| **官方平台职能** | 精准区分 `wudangshan.gov.cn`（政务网）、`wdszwd.com`（数字武当网·数字文化展示）、`wudangwenlv.com`（文旅集团官网），购票预约明确引导至微信「武当山智慧旅游」/「一码游武当」官方小程序 | 三站点官方备案与公开业务职能 |

---

## 四、 全链路五层合规素材版权溯源清单

| 层级 | 素材范围与存储位置 | 原始来源与作者 | 许可协议 |
|---|---|---|---|
| **Layer 1 · 武当古建实拍与官方授权图库** | 34 景画廊、3D 展窗与时辰笺正面（`public/gallery_real/`、`public/real_v7/photos/`、`public/real_v7/photos_extra/`、`public/real_v7/official/`、`public/real_v3/wudang_mists_real.jpg`） | Wikimedia Commons 武当山合规实拍（Yumeto、Gisling、liuzr99、xiq、kl.fitness、toehk、折金扇等）+ **武当山官方宣传图库精选 5 幅赛事授权实拍**（刘国胜《武当仙山全景图》、陆国庆《云外清都》、卢家亮《大岳太和》、杨晓宁《武当功夫》、邓丽芬《晨练》） | CC BY 2.0 / 2.5 / 3.0 · CC BY-SA 2.0 / 3.0 / 4.0 + 2026「数字武当杯」赛事授权使用（`wudang_atlas.json` 与时辰笺逐幅保留作者与协议） |
| **Layer 2 · 公版明清舆图与古画** | 开篇混剪古图（`public/opening_candidates/ancient_maps/`）与金顶远山环幕（`public/real_v3/rotunda_ancient_scroll_360.jpg`） | 明宋旭《武当山图》、清乾隆九年《大岳太和山纪略》刻本（早稻田大学藏）、北宋王希孟《千里江山图》（故宫博物院藏） | **Public Domain (PD-Old-100)** |
| **Layer 3 · 建筑 PBR、1K HDRI 与开源字库** | 灰泥红墙、石阶岩壁、老杉木 PBR 与 1K HDRI 环境光（`public/pbr/`：`kiara_1_dawn_1k.hdr`、`spruit_sunrise_1k.hdr`）、实拍天空云海（`public/real_v7/skies/`）与本地自托管字库（`public/fonts/`） | Poly Haven（`painted_plaster_wall`、`coast_sand_rocks_02`、`wood_table_worn`、`kiara_1_dawn_1k.hdr`、`spruit_sunrise_1k.hdr`）、CC0 天空/云雾贴图及开源宋体/楷体子集 WOFF2（`OFL.txt`） | **CC0 1.0 Public Domain** & **SIL Open Font License 1.1** |
| **Layer 4 · 五幕空间配乐与自然音效** | 主题配乐（`public/soundtrack/oss_*.mp3`）、无缝自然循环音与物理建模器物拟音（`public/opening_candidates/audio_lite/`） | Kevin MacLeod（incompetech.com：`Meditation Impromptu 01`、`Ripples`、`Meditation Impromptu 02`、`Water Lily`，经 `scripts/remaster_audio.py` 统一自然大/小调与 `-16 LUFS` 响度校准）、Wikimedia Commons CC0 溪水/松风无缝重剪，以及原创物理建模明代铜钟/道家铜磬/榫卯木构/石章/宣纸拟音（零藏传颂钵） | **CC BY 4.0**（署名 Kevin MacLeod）、**CC0 1.0** & 原创物理建模 DSP |
| **Layer 5 · 原创代码、纯程序化 SDF GLB 与算法绘制** | 模块化 WebGL/GLSL 源码（`web/js/*.js`、`web/js/opening/*.js`、`public/css/*.css`）、FFT 水波法线、「一柱十二梁」纯木 GLB、3 尊武当文化 IP SDF GLB（`public/models/wudang_{taiji_master,feishu,xuanwu}.glb`）与「武当云海时辰笺」Canvas 2D 导出引擎 | 本项目自主原创源码与离线 Python/NumPy 烘焙脚本（`scripts/*.py`、`scripts/*.mjs`） | 原创开源代码 · 零 AI 生成图像与视频 |

---

## 五、 本地运行、复现构建与质量校验流程

```bash
# 1. 本地跨平台开发预览（无需 POSIX 软链，访问 http://127.0.0.1:4173/）
node scripts/dev_server.mjs

# 2. 构建无软链 ./dist 静态站点产物并执行全量模块化 + Cloudflare 校验
node scripts/build_cf_pages.mjs
node scripts/test_modular_structure.mjs --phase=cf

# 3. 核心文旅与图鉴 JSON 格式校验
python3 -m json.tool public/real_v7/wudang_atlas.json > /dev/null
python3 -m json.tool web/data/wudang-routes.json > /dev/null

# 4. Cloudflare Workers Static Assets 一键部署（读取 wrangler.jsonc）
npx wrangler deploy

# 5. （可选）离线复现纯程序化 GLB 模型、母带重制音频与开篇序列
python3 scripts/bake_twelve_beams_glb.py
python3 scripts/bake_taiji_master_glb.py
python3 scripts/bake_feishu_glb.py
python3 scripts/bake_xuanwu_glb.py
python3 scripts/remaster_audio.py
python3 scripts/render_opening_mix.py
```
