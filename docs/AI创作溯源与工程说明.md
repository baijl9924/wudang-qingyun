# 《青云问道 · 武当》工程架构、文史核校与全链路版权溯源说明

> **适用赛事**：2026“数字武当杯”AI 应用创新大赛 · 赛道四（数字文创）  
> **当前版本**：《青云问道 · 武当》五幕穿云登高旗舰生产版（入口 `/index.html` → `web/v7-opening.html`）  
> **创作模式与红线**：人机协同（AI 辅助前端工程与算法编写；**运行态全链路严守「0 AI 生成图片 · 0 AI 生成视频 · 0 异地风景/海外空镜 · 0 移动端 `<video>` · 0 表单输入框」五条红线**）。全站 100% 视觉摄影均采自 Wikimedia Commons 武当山真实实拍与公有领域明清武当舆图，PBR 材质采自 Poly Haven CC0，配乐采自 Kevin MacLeod（CC BY 4.0）与 Wikimedia（CC0）自然声景。

---

## 一、 实际工程目录结构（与仓库 `public/`、`web/`、`scripts/` 完全同步）

```text
wudang-shinuang/
├── public/                                      # 静态站点生产发布根目录（Nginx 直接托管）
│   ├── index.html -> ../web/v7-opening.html     # 站点主入口软链
│   ├── v7-opening.html -> ../web/v7-opening.html
│   ├── js -> ../web/js                          # 原生 ES Modules
│   ├── data -> ../web/data                      # 路线、贴士、官方平台与版权分层 JSON
│   ├── twelve_beams_baked.glb                   # 烘焙 AO 倒角「一柱十二梁」纯木榫卯概念示意模型
│   ├── real_v7/
│   │   ├── prologue_mix/f000..f359.webp         # 360 帧纯武当实拍与明清古图穿云混剪序列 + manifest.json
│   │   ├── wudang_atlas.json                    # 34 景武当实拍图鉴元数据（海拔 180M → 1612M 严格递增）
│   │   ├── photos/                              # Wikimedia Commons 武当古建高清实拍（含南岩、紫霄、太子坡、五龙、琼台等）
│   │   ├── photos_extra/                        # 武当群峰云海、天柱金殿、紫金城崖下石殿实拍
│   │   ├── skies/                               # 晨云、金顶天空球与云海贴图（sky_morning_clouds / sky_summit_dawn / cloud_sea_real 等）
│   │   └── xuanyue_arch_cutout.webp             # 明代「治世玄岳」石牌坊四层视差前景抠图
│   ├── opening_candidates/
│   │   ├── ancient_maps/                        # 明宋旭《武当山图》、清乾隆《大岳太和山纪略》五幅公版武当舆图
│   │   └── audio_lite/                          # 无缝立体声自然环境音（stream_lite / wind_lite）与原创物理建模武当器物拟音（bell_lite / chime_lite / wood_mortise / seal_stamp / paper_flip）
│   ├── gallery_real/                            # Wikimedia Commons 武当金殿、紫霄宫、三清殿、太和宫高清实拍
│   ├── real_v3/                                 # 武当山云岚实拍 (wudang_mists_real.jpg)、《千里江山图》环幕与 FFT 水波法线
│   ├── pbr/                                     # Poly Haven 100% CC0 建筑 PBR 贴图（painted_plaster_wall / coast_sand_rocks_02 / wood_table_worn）
│   ├── soundtrack/                              # 四幕统一调性（C/Am/Dm）与 -16 LUFS 母带重制开源主题配乐（Kevin MacLeod CC BY 4.0）
│   └── vendor/                                  # 本地化零外链 Three.js + GSAP / ScrollTrigger ESM
├── web/
│   ├── v7-opening.html                          # 生产主入口 HTML 与极简东方四色样式体系
│   ├── data/
│   │   └── wudang-routes.json                   # 双经典游线、全域生态、票务/交通/四季、三站官方职能与五层版权声明
│   └── js/
│       ├── v7-opening.js                        # 主 3D 引擎：四重叠水天镜、单 Reflector 切换、GLB 拆解与检视舞台
│       ├── v7-audio-engine.js                   # 统一单 AudioContext 空间声景引擎（3.2s 山谷混响 IR、母线限幅、等功率交叉淡化与 3D 声像）
│       ├── v7-interlude.js                      # 360 帧开篇穿云混剪播放器（严格 <=16 ImageBitmap LRU）
│       ├── v7-acts34.js                         # 第三境南岩绝壁 & 第四境天柱金顶 136° 曲面圣坛
│       ├── v7-epilogue.js                       # 终幕墨黛暗幕 34 景 3D 透视画廊、1px 细线行旅索引与时辰帖编排
│       └── v7-shichen-card.js                   # 「武当云海时辰笺」百刻制 13,500 息 × 朱砂白文印双面明信片引擎
├── scripts/
│   ├── bake_twelve_beams_glb.py                 # 「一柱十二梁」纯木榫卯顶点 AO 烘焙 GLB 构建脚本
│   ├── remaster_audio.py                        # 四幕配乐统一调性/-16 LUFS 母带重制、无缝循环环境音与物理建模拟音构建脚本
│   └── render_opening_mix.py                    # 360 帧纯武当实拍与古图开篇序列离线调色渲染脚本
├── README.md                                    # 项目概览与本地运行指南
└── docs/
    └── AI创作溯源与工程说明.md                     # 本文件
```

---

## 二、 五幕架构与核心工程实现

### 1. 东方四色视觉与五幕真实登高空间（`web/js/v7-opening.js`、`web/js/v7-acts34.js`）
- **东方四色规范**：墨黛 `#141920`、云宣 `#F6F1E7`、朱墙 `#8C2D23`、鎏金 `#D4AF6A`。
- **五幕真实海拔与顺时流向（`1120vh` 原生滚动 + GSAP ScrollTrigger 慢阻尼）**：
  - **序 · 启门（玄岳门 · `180M` · 寅时）**：4 层深度视差明代「治世玄岳」石牌坊入口，进入后播放 360 帧纯武当实拍与明清舆图穿云序幕，以青黛云雾无缝过渡入实时 WebGL。
  - **第一境 · 红墙（太子坡 · 复真观 · `600M` · 卯时）**：九曲黄河墙、复真观实拍窗景与可交互 3D「一柱十二梁」纯木榫卯概念示意模型。
  - **第二境 · 紫霄（紫霄宫崇台 · `780M` · 辰时）**：沿太极云桥抬升，呈现重檐歇山式紫霄大殿、孔雀蓝琉璃瓦与御道实景，经「紫霄出云门」循西南向古神道前往南岩。
  - **第三境 · 绝壁（南岩宫 · `1050M` · 巳时）**：呈现南岩悬崖红墙、元代雕凿「龙头香」、五龙宫真武殿与七十二峰云岚实拍，穿行一二三天门云幕并经大岳太和宫赴顶。
  - **第四境 · 问鼎（天柱峰 · 紫金城 · 太和宫金殿 · `1612M` · 申时）**：`136°` 曲面金殿实拍圣坛 + `360°` 武当实拍云海 + 穹顶太极光环，长按太极 `1.0s` 触发「武当云海时辰笺」落印仪式。
  - **终 · 落地（墨黛暗幕极简画册与行旅志）**：`34` 景海拔严格递增（`180M → 1612M`）3D 透视无框画廊、1px 细线行旅索引与三栏官方平台指引。

### 2. 360 帧无视频穿云序幕与显存红线（`scripts/render_opening_mix.py`、`web/js/v7-interlude.js`）
- 全站 **`0` `<video>` 标签、`0` `.mp4` 请求**，避免移动端视频劫持与黑屏；
- 9 段纯武当长镜头（明代宋旭《武当山图》、清乾隆《大岳太和山纪略》天柱峰图、武当云雾、紫霄石阶、太子坡红墙、武当破晓日出与天柱峰金殿实拍）经离线统一电影调色、边缘柔焦与微颗粒烘焙为 `360` 帧 `1280×720` WebP 序列；
- 运行时强制 **`<= 16` 张 `ImageBitmap` LRU 显存池**，淘汰即执行 `bitmap.close()` 回收纹理内存。

### 3. 「一柱十二梁」纯木榫卯概念示意模型（`scripts/bake_twelve_beams_glb.py`）
- 依据明永乐十年始建、清康熙重修的太子坡五云楼（依狮子峰 `60°` 陡坡而建，地上五层高 `15.8` 米）顶层单柱穿插交叠十二根不同方向梁枋的力学原理，通过程序化倒角几何与解析式顶点 AO 烘焙生成单一紧凑 GLB；
- 明确界定为 **「榫卯力学原理概念示意模型」**（非建筑 1:1 激光点云测绘），全构件采用陈年老杉木与硬木木楔材质（**无任何金属箍钉**），避免与“全木榫卯、无钉无铆”自相矛盾；检视舞台支持平滑多层级拆解与复位。

### 4. 「武当云海时辰笺」历法算法与篆刻规制（`web/js/v7-shichen-card.js`）
- **《黄帝内经·灵枢·五十营》昼夜百刻制**：采用先秦至明代通行之昼夜百刻制（`1 昼夜 = 86,400 秒 = 100 刻`，`1 刻 = 864 秒 = 14 分 24 秒`），恰整除 **`135` 息/刻**（`1 息 = 6.4 秒`），百刻累计精确等于 **`13,500` 息**（彻底消除清代 96 刻制与百刻制混用导致的截断误差）；
- **篆刻规制**：方印呈朱红印底配浅色/留白文字，严格按《现代汉语词典》与篆刻学通制标为 **「朱砂白文方印（白文印 / 阴文）」**；
- **导出规格**：按游客最长驻足 3D 景点自动匹配 4 套武当实景漆金雕窗正面 + 青绿描金竖排花笺背面（含实测国保经纬度与武当山邮编 `442714`），支持无水印导出 `1200×1600` 双面典藏合图与 `1080×1920` 手机锁屏壁纸。

---

## 三、 文史与地理事实核校要点（依据权威公开发布资料）

| 核校维度 | 核校结论与站点统一口径 | 权威依据 |
|---|---|---|
| **法定名称** | 天柱峰铜铸鎏金殿统称「金殿 / 大岳太和宫金殿」；峰顶石城统称「紫金城」 | 国务院第一批国保名录（1961，1-94「武当山金殿」）、UNESCO #705（*The Golden Hall*, *Taihe Palace*）、清乾隆九年《大岳太和山纪略》刻本、金殿铜匾实物铭文 |
| **紫霄大殿规制** | 武当山现存唯一的 **重檐歇山顶** 木构大殿；正中名匾为 **「云外清都」**（繁体「雲外清都」） | 第二批国保紫霄宫档案、湖北省文物局、武当山道教协会及仓库原图 `zixiao_lattice.jpg` 匾额实物 |
| **南岩龙头香** | **元代延祐年间（约 1314 年前后）** 雕凿，龙头顶托石刻/铜铸香炉；清康熙十二年（1673）蔡毓荣立碑禁烧 | 第四批国保南岩宫档案及现存清康熙十二年《禁烧龙头香》石碑 |
| **五云楼与金殿数据** | 五云楼依狮子峰 **60° 陡坡** 而建，地上五层高 **15.8 米**；金殿永乐十四年（1416）铸造，通高 **5.54 米**、面阔进深三间，主体及铜构件 **重逾百吨**（删去无统一冶金考证之“20吨铜/300公斤金”旧说） | 湖北省人民政府网、湖北日报专题报道、明《敕建大岳太和山志》、湖北省外办 UNESCO 资料 |
| **空间动线与实测坐标** | 玄岳门距游客中心约 6 公里；太子坡为景区环保观光车东西线换乘枢纽；琼台索道下站约 `967m`（全长 `1512m`、高差 `645m`），上站至金顶仍需步行石阶约 20–30 分钟；301 路公交单程约 40 分钟（票价 2 元，打车约 20–25 分钟）；紫霄赴南岩/金顶为 **西南向**，登顶经三天门 → 朝圣门 → **大岳太和宫** → 紫金城金殿 | 武当山景区官方导览与观光车指引、丹江口公交 301 路公告、国保测绘公开坐标（太子坡 `32°26'45"N 111°03'30"E`、紫霄 `32°25'36"N 111°01'21"E`、南岩 `32°25'24"N 111°00'42"E`、金顶 `32°24'03"N 111°00'14"E`） |
| **图景与位置逐一对应** | 清除河南老君山、故宫宫猫、海外挪威湖雾/东南亚香炉视频与施工挡布照片；`sanqing_hall/lattice` 归位 **琼台中观·三清殿**；`yunyan_chubu` 归位 **第一境·太子坡复真观**；`liuzr_wd_12` 归位 **天柱峰紫金城崖下仿木石殿（1580m）** | 画面香炉铸字「瓊臺中觀」、复真观门洞同景「雲巖初步」匾额及建筑形制逐张视觉复核 |
| **道教用语与声景边界** | 杜绝「古刹」「佛光」及藏传佛教颂钵音效，统一使用「道宫 / 宫观」「宝光 / 日晕」与传统铜钟采样；明确区分开源背景配乐（Kevin MacLeod CC BY 4.0）与国家级非遗「武当山宫观道乐」（标注为“致敬非遗意境配乐”） | 《现代汉语词典》（第 7 版）、中国非物质文化遗产网（项目编号 Ⅱ-69「武当山宫观道乐」） |
| **官方平台职能** | 精准区分 `wudangshan.gov.cn`（政务网）、`wdszwd.com`（数字武当网·数字文化展示）、`wudangwenlv.com`（文旅集团官网），购票预约明确引导至微信「武当山智慧旅游」/「一码游武当」官方小程序 | 三站点官方备案与公开业务职能 |

---

## 四、 全链路五层合规素材版权溯源清单

| 层级 | 素材范围与存储位置 | 原始来源与作者 | 许可协议 |
|---|---|---|---|
| **Layer 1 · 武当古建实拍** | 34 景画廊与 3D 展窗（`public/gallery_real/`、`public/real_v7/photos/`、`public/real_v7/photos_extra/`、`public/real_v3/wudang_mists_real.jpg`） | Wikimedia Commons 武当山实拍：Yumeto、Gisling、liuzr99、xiq、kl.fitness、toehk、折金扇等 | CC BY 2.0 / 2.5 / 3.0 · CC BY-SA 2.0 / 3.0 / 4.0（`wudang_atlas.json` 逐幅保留作者与协议） |
| **Layer 2 · 公版明清舆图与古画** | 开篇混剪古图（`public/opening_candidates/ancient_maps/`）与金顶远山环幕（`public/real_v3/rotunda_ancient_scroll_360.jpg`） | 明宋旭《武当山图》、清乾隆九年《大岳太和山纪略》刻本（早稻田大学藏）、北宋王希孟《千里江山图》（故宫博物院藏） | **Public Domain (PD-Old-100)** |
| **Layer 3 · 建筑 PBR 与天空球** | 灰泥红墙、石阶岩壁、老杉木 PBR（`public/pbr/`）与实拍天空云海（`public/real_v7/skies/`） | Poly Haven（`painted_plaster_wall`、`coast_sand_rocks_02`、`wood_table_worn`）与 CC0 天空/云雾贴图 | **CC0 1.0 Public Domain** |
| **Layer 4 · 四幕空间配乐与自然音效** | 主题配乐（`public/soundtrack/oss_*.mp3`）、无缝自然循环音与物理建模器物拟音（`public/opening_candidates/audio_lite/`） | Kevin MacLeod（incompetech.com：`Meditation Impromptu 01`、`Ripples`、`Meditation Impromptu 02`、`Water Lily`，经 `scripts/remaster_audio.py` 统一自然大/小调与 `-16 LUFS` 响度校准）、Wikimedia Commons CC0 溪水/松风无缝重剪，以及原创物理建模明代铜钟/道家铜磬/榫卯木构/石章/宣纸拟音（零藏传颂钵） | **CC BY 4.0**（署名 Kevin MacLeod）、**CC0 1.0** & 原创物理建模 DSP |
| **Layer 5 · 原创代码与算法绘制** | WebGL 着色器、FFT 水波法线、「一柱十二梁」纯木 GLB 与「武当云海时辰笺」Canvas 2D 导出引擎 | 本项目自主原创源码（`web/js/*.js`、`scripts/*.py`） | 原创开源代码 · 零 AI 生成图像 |

---

## 五、 本地复现与质量校验流程

```bash
# 1. 重新烘焙「一柱十二梁」纯木榫卯概念示意模型（0 金属材质）
python3 scripts/bake_twelve_beams_glb.py

# 2. 重新渲染 360 帧纯武当实拍与明清古图开篇序列（0 异地/海外素材）
python3 scripts/render_opening_mix.py

# 3. JavaScript 语法与 JSON 结构校验
node --check web/js/*.js
python3 -m json.tool public/real_v7/wudang_atlas.json > /dev/null
python3 -m json.tool web/data/wudang-routes.json > /dev/null

# 4. 本地静态托管与访问
python3 -m http.server 8088 --directory public
```
