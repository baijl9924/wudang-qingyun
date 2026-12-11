# 《青云问道 · 武当》—— 五幕穿云登高 WebGL 数字文创空间站

> **参赛赛道**：2026「数字武当杯」AI 应用创新大赛 · 赛道四（数字文创）  
> **核心母题**：「一轴青云道，步步见武当」——以「叠水天镜 · 步步登高」串联四重海拔水镜古建圣坛，融汇极简克制雕塑感建筑空间、统一单 `AudioContext` 空间声景、「一柱十二梁」纯木榫卯原理三维示意模型、三尊纯程序化 Python/NumPy SDF 雕塑武当文化 IP（云海太极宗师、南岩小飞鼠、玄武龟蛇）与零表单仪式化数字文创信物。  
> **零 AI · 零异地视觉红线**：全站 **0 张 AI 生成图像、0 段 AI 生成视频、0 异地风景/海外图库空镜、0 移动端 `<video>` 依赖、0 表单输入框**；全部实景摄影源自 Wikimedia Commons 合规署名武当实拍（CC BY / CC BY-SA）、2026「数字武当杯」武当山官方宣传图库精选 5 幅赛事授权实拍（完整保留摄影师署名）与明清公版武当舆图，PBR 贴图与 1K HDRI 环境光采自 Poly Haven（CC0），配乐采自 Kevin MacLeod（incompetech.com，CC BY 4.0）开源作品与 Wikimedia（CC0）自然声景，字库采自本地自托管 SIL OFL 1.1 WOFF2。

---

## 一、 五幕体验动线（2600vh · 模块化原生 ESM + Three.js + GSAP）

全站遵循真实的**两日武当问道时序**（首日寅时启山 → 卯时太子坡 → 辰时紫霄宫 → 巳时南岩绝壁 → **次日卯时破晓登临天柱金顶**）：

| 幕次 | 真实地理 / 海拔 / 时辰 | 核心体验与技术亮点 |
|---|---|---|
| **序 · 启门** | 玄岳门（山门外围约 6 公里 · 1552 年明代「治世玄岳」石牌坊，`180M` · 寅时） | 4 层深度视差加载器 + `1.45s` 入门推进（期间暂停 WebGL 零卡顿）+ **9 幅纯武当高清原图与明清舆图 60fps 实时 Ken Burns 穿云序幕**（零预烘序列帧体积负担，三章叙事以青黛云雾无缝过渡入实时 3D 镜池）。 |
| **第一境 · 红墙** | 太子坡 · 复真观（`600M` · 卯时，台面 `y = 0.0m`） | S 形九曲黄河墙朱红实拍窗景 + 明代敞廊水镜；内置 **烘焙 AO 倒角 GLB「一柱十二梁」榫卯力学原理概念示意模型**（依狮子峰 `60°` 陡坡、地上五层高 `15.8` 米五云楼顶层节点原理示意，纯木榫卯木楔、无金属箍钉，支持多层级动态拆解与复位），左侧云海游廊可赏纯程序化 SDF 雕塑 **「云深见势 · 宗师一招半式」**。 |
| **第二境 · 紫霄** | 紫霄宫崇台（`780M` · 辰时，台面 `y = +3.6m`） | 沿悬空青石太极云桥轻划拱门云幕体验 **「张三丰 · 太极拨云手」** 步步抬升，呈现武当现存唯一重檐歇山式木构大殿与孔雀蓝琉璃瓦实拍窗景，配以开源冥想弦乐与风铃意境声景（致敬国家级非遗武当山宫观道乐），经「紫霄出云门」循西南向古神道迈向南岩绝壁。 |
| **第三境 · 绝壁** | 南岩宫 → 朝天宫段（`1050M — 1310M` · 巳时，台面 `y = +9.2m`） | 雕塑感绝壁展厅，展示南岩宫悬崖红墙、元代延祐年间（约 `1314` 年前后）雕凿「龙头香」（含清康熙十二年蔡毓荣立碑禁烧史实）、南岩古神道暮岚与朝天宫远眺大岳太和云海实景，并邂逅纯程序化 SDF 雕塑生态萌宠 **「南岩小飞鼠 · 三蝠惊鸿掠云」**（国家二级保护动物红白鼯鼠）；穿行一二三天门开合云幕经大岳太和宫赴顶。 |
| **第四境 · 问鼎** | 天柱峰 · 紫金城 · 太和宫金殿（`1612M` · **次日卯时（破晓晨霞）**，台面 `y = +16.0m`） | 视距门控避免穿帮，次日卯时破晓豁然步入 `136°` 曲面全景天柱峰金殿实拍圣坛（明永乐十四年北京铸造、通高 `5.54` 米重檐庑殿铜铸鎏金殿，主体及铜构件重逾百吨）+ `360°` 实拍云海 + 穹顶纯程序化 SDF 雕塑 **「玄武龟蛇 · 水火既济云象」**；原地长按太极 `1` 秒落印自动生成 **「武当云海时辰笺 · 宫墙鎏金双面明信片」**（按最长驻足景点匹配 4 套武当实景正面，融合 Wikimedia Commons 合规署名实拍与武当山官方宣传图库赛事授权实拍（紫霄款：邓丽芬） + 青绿描金竖排花笺背面 + 真实国保经纬度、武当邮编 `442714`、**武当山 `111°E` 本地平太阳时 ×《黄帝内经》昼夜百刻制 `1 刻 = 135 息 / 日计 13,500 息`** 圆形邮戳、已解锁的云海奇遇印记与可换字**朱砂白文方印**，支持 `1200×1600` 双面合图与 `1080×1920` 锁屏壁纸导出）。 |
| **终 · 落地** | 墨黛暗幕极简画册与行旅志（`180M — 1612M`） | 彻底清场单层接管 3D 舞台：居中诗题 → **34 景海拔严格递增 3D 透视无框武当实拍画廊与海拔刻度尺** → **1px 细线五卷可展开行旅索引**（明晰玄岳门与游客中心之别、太子坡观光车东西线换乘枢纽、琼台索道下站约 `850m`、上站约 `1495m`、全长 `1512m`、高差 `645m` 及出上站仍需步行石阶约 `20–30` 分钟抵 `1612m` 金顶提示、301 路公交约 40 分钟、四季贴士与武当超级 IP 图谱）→ 三栏官方平台职能标注（政务网 / 数字武当网 / 文旅集团官网 + 微信小程序预约指引）与五层版权透明披露。 |

---

## 二、 生产目录结构

```text
wudang-qingyun/
├── wrangler.jsonc                          # Cloudflare Workers Static Assets 部署配置（资产目录 ./dist）
├── public/                                 # 静态资产根目录（构建脚本物化至无软链 ./dist 发布）
│   ├── _headers                            # Cloudflare Pages / Workers HTTP 缓存与安全响应头规则
│   ├── index.html -> ../web/v7-opening.html
│   ├── v7-opening.html -> ../web/v7-opening.html
│   ├── js -> ../web/js
│   ├── data -> ../web/data
│   ├── css/                                # 3 个解耦样式模块（零内联巨型 <style>）
│   │   ├── base-hud.css                    # 东方四色变量、本地字体声明、Hero 门户与全局 HUD
│   │   ├── inspect-stage.css               # 展品检视舞台、3D 悬浮标注与交互光标
│   │   └── epilogue-shichen.css            # 终章墨黛画廊、五卷行旅索引与时辰笺模态框
│   ├── fonts/                              # 本地自托管零外链 WOFF2 字库（SIL OFL 1.1）
│   │   ├── wudang-serif-regular.woff2
│   │   ├── wudang-serif-bold.woff2
│   │   ├── wudang-kai.woff2
│   │   └── OFL.txt
│   ├── twelve_beams_baked.glb              # 烘焙 AO 倒角「一柱十二梁」纯木榫卯概念示意模型
│   ├── models/                             # 3 尊纯程序化 Python/NumPy SDF Surface Nets 武当文化 IP GLB
│   │   ├── wudang_taiji_master.glb         # 第一境：云深见势 · 武当太极宗师虚影与青崖墨松
│   │   ├── wudang_feishu.glb               # 第三境：南岩红白鼯鼠「武当小飞鼠」萌宠 IP
│   │   └── wudang_xuanwu.glb               # 第四境：天柱金顶护山图腾 · 玄武龟蛇合体雕塑
│   ├── real_v7/
│   │   ├── official/                       # 武当山官方宣传图库精选 5 幅赛事授权实拍（保留摄影师署名）
│   │   │   ├── wudang_xianshan_panorama.jpg  # 刘国胜《武当仙山全景图》
│   │   │   ├── yunwai_qingdu_cloudsea.jpg    # 陆国庆《云外清都》
│   │   │   ├── dayue_taihe_cloudsea.jpg      # 卢家亮《大岳太和》
│   │   │   ├── wudang_kungfu_fuchen.jpg      # 杨晓宁《武当功夫》
│   │   │   └── zixiao_taichi_dawn.jpg        # 邓丽芬《晨练》（亦用于紫霄款时辰笺正面）
│   │   ├── prologue_mix/                   # 开篇三章 60fps 实时 Ken Burns 运镜清单 (manifest.json)
│   │   ├── photos/                         # Wikimedia Commons 武当古建实拍
│   │   ├── photos_extra/                   # 武当群峰云海、天柱金殿、紫金城崖下石殿实拍
│   │   ├── skies/                          # 晨云、金顶天空球与云海贴图
│   │   ├── wudang_atlas.json               # 34 景海拔严格递增实拍图鉴清单（含逐幅作者与协议）
│   │   └── xuanyue_arch_cutout.webp        # 明代「治世玄岳」石牌坊四层视差前景抠图
│   ├── opening_candidates/                 # 公版明清武当舆图 (ancient_maps) 与轻量化自然/物理拟音 (audio_lite)
│   ├── gallery_real/                       # Wikimedia Commons 高清武当古建实拍图库
│   ├── real_v3/                            # 武当群峰实拍云岚、公版《千里江山图》环幕与 FFT 水波法线
│   ├── pbr/                                # Poly Haven 100% CC0 建筑 PBR 贴图 + 1K HDRI（kiara_1_dawn_1k.hdr / spruit_sunrise_1k.hdr）
│   ├── soundtrack/                         # 四幕统一调性与 -16 LUFS 母带重制开源配乐（Kevin MacLeod CC BY 4.0）
│   └── vendor/                             # 本地化零外链 Three.js + GSAP / ScrollTrigger ESM 运行时
├── web/
│   ├── v7-opening.html                     # 生产主入口 HTML（语义骨架 + 外部模块化 CSS/ESM）
│   ├── data/
│   │   └── wudang-routes.json              # 导览路线、观光车换乘/票务交通贴士、全域生态、IP 图谱、官方入口与五层版权声明
│   └── js/
│       ├── v7-opening.js                   # 主 3D 引擎调度器：渲染管线、HDRI IBL、帧循环与模块编排
│       ├── v7-audio-engine.js              # 统一单 AudioContext 空间声景引擎（3.2s 山谷混响 IR、母线限幅、等功率淡化与 3D 声像）
│       ├── v7-interlude.js                 # 开篇三章纯武当穿云序幕播放器
│       ├── v7-acts34.js                    # 第三境南岩绝壁 & 第四境天柱金顶 136° 曲面圣坛模块
│       ├── v7-epilogue.js                  # 终幕暗幕 34 景 3D 透视实拍画廊、五卷行旅索引与时辰笺编排
│       ├── v7-shichen-card.js              # 「武当云海时辰笺」111°E 太阳时百刻制 13,500 息 × 朱砂白文印双面明信片与壁纸引擎
│       └── opening/                        # 10 个高内聚无环 ESM 子模块
│           ├── scene-data.js               # 纯场景常量、九曲红墙曲线方程、展窗与五幕相机路径
│           ├── materials.js                # 东方建筑 PBR 材质、太极阵列纹理与云雾素材工厂
│           ├── mirror-water.js             # 四重叠水天镜单 Reflector 切换与水纹交互涟漪系统
│           ├── terrace-architecture.js     # 第一/二境玄岳门、九曲红墙、明代敞廊与太极云桥构筑
│           ├── environment.js              # 远山层次、云海光幕与漂浮落叶生态粒子
│           ├── windows-and-beams.js        # 实拍画窗展架与「一柱十二梁」GLB 拆解交互
│           ├── cloud-ip-apparitions.js     # 三尊武当文化 IP（宗师、小飞鼠、玄武）云海奇遇与解锁联动
│           ├── ip-shaders.js               # 3 尊武当 IP 定制 GLSL 着色器（绒毛、水墨云气、鎏金玄武与晨岚）
│           ├── hud-and-inspect.js          # HUD 状态、海拔标尺、3D 悬浮标签与检视舞台控制器
│           └── scroll-and-portal.js        # 2600vh 慢阻尼滚动、入山推进门户与终幕切换控制器
├── scripts/
│   ├── dev_server.mjs                      # 跨平台零依赖本地开发服务器（不依赖 POSIX 软链，默认端口 4173）
│   ├── build_cf_pages.mjs                  # 无软链 ./dist 静态产物打包脚本（校验 Cloudflare 25 MiB 单文件上限）
│   ├── test_modular_structure.mjs          # 模块化结构、无环导入、运行时冒烟与 Cloudflare 产物校验套件
│   ├── wudang_sculpt_lib.py                # 可复用纯程序化 Python/NumPy SDF Surface Nets 雕塑与 glTF 2.0 烘焙库
│   ├── bake_twelve_beams_glb.py            # 「一柱十二梁」纯木榫卯顶点 AO 烘焙 GLB 构建脚本
│   ├── bake_taiji_master_glb.py            # 第一境「云深见势」武当太极宗师 SDF GLB 烘焙脚本
│   ├── bake_feishu_glb.py                  # 第三境「南岩小飞鼠」红白鼯鼠 SDF GLB 烘焙脚本
│   ├── bake_xuanwu_glb.py                  # 第四境「玄武龟蛇」护山图腾 SDF GLB 烘焙脚本
│   ├── remaster_audio.py                   # 四幕开源配乐统一调性 / -16 LUFS 母带重制、无缝自然音与物理拟音脚本
│   └── render_opening_mix.py               # 开篇三章纯武当实拍与古图序列离线调色构建脚本
└── docs/
    └── AI创作溯源与工程说明.md                # 技术架构、文史考据核校清单与全链路素材版权溯源说明
```

---

## 三、 本地开发、校验与 Cloudflare 部署

### 1. 本地开发预览（跨平台零依赖，无需打包）

```bash
node scripts/dev_server.mjs
```

默认监听 `http://127.0.0.1:4173/`（亦可通过 `PORT=8088 node scripts/dev_server.mjs` 指定端口）。

### 2. 构建无软链发布产物与全量结构校验

```bash
# 生成无软链 ./dist 静态站点产物（供 Cloudflare Pages / Workers Static Assets 使用）
node scripts/build_cf_pages.mjs

# 运行完整模块无环导入、运行时工厂冒烟、JSON/CSS 顺序及 ./dist 字节一致性校验
node scripts/test_modular_structure.mjs --phase=cf

# 校验核心文旅与图鉴 JSON 格式
python3 -m json.tool web/data/wudang-routes.json > /dev/null
python3 -m json.tool public/real_v7/wudang_atlas.json > /dev/null
```

### 3. Cloudflare Workers Static Assets 部署

```bash
node scripts/build_cf_pages.mjs && npx wrangler deploy
```

（若使用 Cloudflare Pages Git CI，设置构建命令为 `node scripts/build_cf_pages.mjs`，输出目录为 `dist`。）

### 4. 三维模型、音频与开篇资产离线复现（可选）

```bash
python3 scripts/bake_twelve_beams_glb.py
python3 scripts/bake_taiji_master_glb.py
python3 scripts/bake_feishu_glb.py
python3 scripts/bake_xuanwu_glb.py
python3 scripts/remaster_audio.py
python3 scripts/render_opening_mix.py
```
