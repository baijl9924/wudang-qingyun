# 《青云问道 · 武当》

> **在线体验**：[https://wudang.bbroot.com/](https://wudang.bbroot.com/)

**「一轴青云道，步步见武当」**——一座基于原生 ES Modules、Three.js WebGL2 与 GSAP 构建的五幕穿云登高武当数字文旅空间站。

全站依武当山真实海拔与两日问道时序展开，以「叠水天镜 · 步步登高」串联四重海拔古建水镜空间、交互式「一柱十二梁」纯木榫卯三维模型、三尊程序化 SDF 雕塑武当文化意象、单 `AudioContext` 空间声景与可导出双面明信片/锁屏壁纸的「武当云海时辰笺」。

---

## 五幕体验动线

| 幕次 | 地理与海拔 | 核心内容与交互 |
|---|---|---|
| **序 · 启门** | 玄岳门 · `180M`（寅时） | 四层深度视差「治世玄岳」石牌坊门户，穿过石坊进入三章 60fps 实时 Ken Burns 穿云序幕，经青黛云雾过渡步入三维镜池。 |
| **第一境 · 红墙** | 太子坡 · 复真观 · `600M`（卯时） | 九曲黄河墙、明代敞廊水镜与实景画窗；内置可多层级动态拆解与复位的「一柱十二梁」纯木榫卯三维示意模型；左侧云海游廊呈现「云深见势 · 宗师一招半式」。 |
| **第二境 · 紫霄** | 紫霄宫崇台 · `780M`（辰时） | 沿悬空青石太极云桥抬升，轻划拱门云幕触发「太极拨云手」，呈现重檐歇山木构大殿、孔雀蓝琉璃瓦与古道石阶画窗，穿「紫霄出云门」赴南岩。 |
| **第三境 · 绝壁** | 南岩宫 → 朝天宫段 · `1050M — 1310M`（巳时） | 绝壁丹宫画窗、元代悬崖「龙头香」与古神道远眺；云壑间可邂逅展膜滑翔的南岩红白鼯鼠（「南岩小飞鼠」）；穿一二三天门云幕登顶。 |
| **第四境 · 问鼎** | 天柱峰 · 紫金城 · 太和宫金殿 · `1612M`（次日卯时） | `136°` 曲面全景天柱峰金殿实景圣坛、云海环幕与穹顶「玄武龟蛇 · 水火既济云象」；长按太极 `1.2` 秒落印生成「武当云海时辰笺」，支持 360° 翻转盘玩、切换朱砂白文方印，并导出 `1200×1600` 双面明信片与 `1080×1920` 锁屏壁纸。 |
| **终 · 画册、造物与行旅志** | 全山实拍长卷 · `180M — 1612M` | 34 景海拔递增三维透视无框画廊与海拔刻度轴、5 件交互式「武当造物 · 3D 文创概念展馆」（玄武铜塑、太极宗师、可拆解一柱十二梁、南岩小飞鼠、实时双面时辰笺）、五卷可展开行旅索引（经典游线、山上山下联动、文博谱系、交通票务四季贴士与官方平台指引）。 |

---

## 目录结构

```text
wudang-qingyun/
├── wrangler.jsonc                   # Cloudflare Workers Static Assets 部署配置（assets: ./dist）
├── public/                          # 静态资源目录（构建时物化至无软链 ./dist）
│   ├── _headers                     # HTTP 缓存与安全响应头
│   ├── index.html -> ../web/v7-opening.html
│   ├── v7-opening.html -> ../web/v7-opening.html
│   ├── js -> ../web/js
│   ├── data -> ../web/data
│   ├── css/                         # 样式模块（base-hud / inspect-stage / epilogue-shichen / figurine-shop）
│   ├── fonts/                       # 本地自托管 WOFF2 字库（SIL OFL 1.1）
│   ├── twelve_beams_baked.glb       # 「一柱十二梁」纯木榫卯三维模型
│   ├── models/                      # 11 尊武当建筑、山崖与程序化 SDF 烘焙三维雕塑/展馆模型
│   ├── pbr/                         # 建筑 PBR 贴图与 1K HDRI 环境光
│   ├── real_v7/                     # 实景摄影、天空云海贴图、玄岳门前景图与 34 景图鉴数据
│   ├── real_v3/                     # 群峰云岚、环幕古画与水波法线贴图
│   ├── gallery_real/                # 武当古建高清实拍图库
│   ├── opening_candidates/          # 明清古舆图与轻量化自然/器物拟音
│   ├── soundtrack/                  # 五幕空间配乐
│   └── vendor/                      # 本地化 Three.js + GSAP 最小运行时集合
├── web/
│   ├── v7-opening.html              # 站点主入口
│   ├── data/
│   │   ├── wudang-routes.json       # 游线、全域生态、文化谱系、实用贴士与署名数据
│   │   └── wudang-figurines.json    # 五件 3D 文创概念展品目录、涂装与展台相机配置
│   └── js/                          # 49 个无环原生 ESM 模块
│       ├── v7-opening.js            # 主 3D 渲染管线与模块编排
│       ├── v7-audio-engine.js       # 统一单 AudioContext 空间声景与混响引擎（配 audio/）
│       ├── v7-interlude.js          # 开篇三章 60fps 实时 Ken Burns 序幕（配 interlude/）
│       ├── v7-acts34.js             # 第三境南岩绝壁与第四境天柱金顶圣坛（配 acts34/）
│       ├── v7-epilogue.js           # 终章 34 景画廊、行旅索引与时辰笺控制（配 epilogue/）
│       ├── v7-figurine-shop.js      # 「武当造物」5 件 3D 文创概念展馆（配 shop/）
│       ├── v7-shichen-card.js       # 「武当云海时辰笺」111°E 太阳时百刻制明信片与壁纸引擎（配 shichen/）
│       └── opening/                 # 24 个无环 ESM 场景子模块
└── scripts/
    ├── dev_server.mjs               # 零依赖跨平台本地开发服务器（默认端口 4173）
    ├── build_cf_pages.mjs           # 无软链 ./dist 静态构建脚本
    ├── test_modular_structure.mjs   # 模块结构、运行时冒烟与产物校验套件
    ├── wudang_sculpt_lib.py         # Python/NumPy SDF Surface Nets 雕塑与 glTF 2.0 烘焙库
    ├── bake_twelve_beams_glb.py     # 「一柱十二梁」GLB 构建脚本
    ├── bake_taiji_master_glb.py     # 云海太极宗师 GLB 烘焙脚本
    ├── bake_feishu_glb.py           # 南岩红白鼯鼠 GLB 烘焙脚本
    ├── bake_xuanwu_glb.py           # 玄武龟蛇图腾 GLB 烘焙脚本
    └── remaster_audio.py            # 配乐响度/调性重制与器物拟音合成脚本
```

---

## 本地运行、构建与部署

### 1. 本地预览（无需安装依赖）

```bash
node scripts/dev_server.mjs
```

启动后访问 `http://127.0.0.1:4173/`（可通过 `PORT=8088 node scripts/dev_server.mjs` 自定义端口）。

### 2. 构建发布产物与全量校验

```bash
node scripts/build_cf_pages.mjs
node scripts/test_modular_structure.mjs --phase=cf
```

### 3. Cloudflare Workers / Pages 部署

```bash
node scripts/build_cf_pages.mjs && npx wrangler deploy
```

使用 Cloudflare Pages Git CI 时，设置构建命令为 `node scripts/build_cf_pages.mjs`，输出目录为 `dist`。

### 4. 三维模型与音频离线重烘（可选）

```bash
python3 scripts/bake_twelve_beams_glb.py
python3 scripts/bake_taiji_master_glb.py
python3 scripts/bake_feishu_glb.py
python3 scripts/bake_xuanwu_glb.py
python3 scripts/remaster_audio.py
```

---

## 素材署名

- **武当实景摄影**：Wikimedia Commons（Yumeto、Gisling、liuzr99、kl.fitness、Tauno Tõhk、折金扇，CC BY / CC BY-SA，详见 `public/real_v7/wudang_atlas.json`）及武当山宣传图库摄影作品（刘国胜、陆国庆、卢家亮、杨晓宁、邓丽芬）。
- **古舆图与古画**：明·宋旭《武当山图》、清乾隆《大岳太和山纪略》、北宋·王希孟《千里江山图》（Public Domain）。
- **材质与环境光**：Poly Haven（CC0 1.0）。
- **配乐与自然声景**：Kevin MacLeod（incompetech.com，CC BY 4.0：*Meditation Impromptu 01* / *Ripples* / *Meditation Impromptu 02* / *Eastern Thought* / *Water Lily*）与 Wikimedia Commons（CC0 1.0），叠加 Web Audio 物理建模古琴泛音、洞箫、道观钟磬与海拔生态声景。
- **字体**：自托管开源字库子集（Noto Serif CJK SC — SIL Open Font License 1.1，见 `public/fonts/OFL.txt`；AR PL UKai CN — Arphic Public License，见 `public/fonts/ARPHICPL.txt` 与 `public/fonts/NOTICE.txt`）。
