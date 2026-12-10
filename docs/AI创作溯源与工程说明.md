# 《青云问道 · 武当》（附《云上武当 · 山间拾暖》演进线）AI 创作溯源与数字工程说明

> **适用赛事**：2026“数字武当杯”AI应用创新大赛 · 赛道四（数字文创）  
> **创作时间**：2026 年 12 月 9 日 – 12 月 10 日（**V7 终版《青云问道 · 武当》「一轴青云道，步步见武当」五幕穿云登高旗舰版**，同时完整保留 V4 闭合筒拱水廊版 `/v4.html` 与 2D 经典归档版 `/classic.html`）  
> **创作模式**：人机协同（人工东方空间策展、建筑几何建模与交互工程主导；**V7 3D 网页全链路与终幕导出信物严守「0 AI 生成图片 · 0 移动端 `<video>` · 0 表单」三条红线**，100% 采用 Wikimedia Commons 真实开放授权摄影 + 北宋王希孟公版馆藏名画 + Poly Haven CC0 PBR + 自定义 GLSL 着色器 + 纯代码 Canvas 2D 算法绘制；AI 辅助原画仅用于配套 1080P 概念宣传片与 2D 经典归档版并全程留存 Prompt 溯源）  

---

## 一、 工程目录与源文件结构（全链路可复现）

```text
/home/ai-hacks/wudang-shinuang/
├── assets/                                  # 配套 1080P 概念宣传片与 2D 经典版 AI 辅助原画（3D 网页端 V4 零加载）
├── assets_real/                             # V2 宣传片武当山实拍素材
├── audio/
│   ├── wudang_shinuang_ost.wav              # 80.0s 48kHz 纯温情版 V1 原创声景母带
│   └── wudang_epic_v2_ost.wav               # 88.0s 48kHz 震撼版 V2 史诗→温情对比声景母带
├── public/
│   ├── real_v7/                             # V7 零 AI 实拍穿云序列与百景雪碧图资产
│   │   ├── prologue/f000..f099.webp         # 100 帧武当真实登高穿云序列（移动端安全，替代 <video>）
│   │   ├── wudang_atlas.webp / .json        # 36 帧 Wikimedia Commons 武当实拍百景雪碧图与元数据
│   │   └── wudang_photos_manifest.json      # V7 实拍素材核验与 CC 许可清单
│   ├── vendor/gsap/                         # 本地化零 CDN 依赖 GSAP + ScrollTrigger ES 模块
│   ├── gallery_real/                        # Wikimedia Commons 武当古建高清实拍（供 V7 沿途窗景与金顶圣坛）
│   ├── real_v3/                             # 零 AI 实拍人文暖影、公版《千里江山图》360° 环幕与 FFT 水波法线
│   ├── pbr/                                 # Poly Haven 100% CC0 建筑 PBR 材质与破晓 HDRI
│   ├── spatial_audio/                       # 3 组开放授权单声道空间音频（古琴×2 + 晨钟×1）
│   ├── v4.html                              # 保留归档：V4 闭合筒拱水廊版 3D 展厅（/v4.html）
│   └── classic.html -> ../web/index.html    # 保留归档：2D 图文经典版（/classic.html）
├── scripts/
│   ├── generate_audio.py / generate_audio_v2.py  # 物理建模古筝、堂鼓、武当晨钟、洞箫合成源码
│   ├── render_video.py / render_video_v2.py      # 1080P 30fps 影视合成与 3D 太极粒子引擎源码
│   ├── build_pdf_doc.py                     # 300DPI 落地说明与溯源手册 PDF 生成脚本
│   ├── verify_v7.mjs                        # V7 无头 Chromium SwiftShader 全链路红线审计、慢阻尼校验与 7 幕验收脚本
│   └── verify_gallery3d.mjs                 # V4 无头 Chromium 自动化 QA 与无障碍审计脚本
├── web/
│   ├── gallery3d.html                       # V7 主入口：4 层玄岳门视差、1200vh #journey、海拔标尺、抽屉与 Act V 2D 杂志导览
│   ├── index.html                           # 「武当拾暖志」2D 图文经典归档版（/classic.html）
│   ├── data/                                # V7 数据与渲染解耦层（3 份独立 JSON）
│   │   ├── wudang-scenes.json               # 6 幕海拔配置、16 节真实登高样条、60 帧 C1 运镜、9 处展位 + 金顶圣坛
│   │   ├── wudang-lighting.json             # 6 段武当时辰（寅→破晓）天空/雾效/日照大气参数
│   │   └── wudang-routes.json               # 琼台索道 & 南岩徒步双路线、门票交通四季贴士、官方预约与版权说明
│   └── js/
│       ├── v7-app.js                        # V7 主编排器、EffectComposer 管线、EMA 动态 DPR、WebGL 降级与 QA 钩子
│       ├── v7-prologue.js                   # 玄岳门实时云海粒子画布 + 100 帧 LRU<=16 穿云序幕与逐字去模糊书法引擎
│       ├── v7-motion.js                     # 原生 1200vh GSAP ScrollTrigger + damp 4.5/1.9 慢阻尼 + 2.4s 聚焦与桌面偏置
│       ├── v7-world.js                      # V7 五幕真实登高 3D 世界、九曲红墙、3D「一柱十二梁」榫卯与 1612m 开阔金顶云海
│       ├── v7-audio.js                      # 四轨海拔自适应 Web Audio 空间声景（山溪晨鸟→HRTF古琴→松涛→金顶晨钟）
│       ├── v7-shichen-card.js               # 「武当云海时辰帖」纯代码算法绘制与 9:16 (1080×1920) / 3:4 (1200×1600) 导出
│       └── gallery3d.js / exhibition-data.js / motion-engine.js / spatial-audio.js / wudang-shaders.js / talisman-forge.js  # V4 归档模块
├── docs/
│   ├── 武当拾暖志_落地说明文档.md              # 景区落地、纯数字引流路径与商业延展附录
│   ├── 武当拾暖志_数字文创落地说明与AI溯源手册.pdf  # 300DPI 参赛落地手册 PDF
│   └── AI创作溯源与工程说明.md                 # 本文件：V4 建筑级 WebGL 架构、零 AI 生图规范与全链路版权溯源记录
└── output/
    ├── 太极武当_山间拾暖_震撼版V2_1080P.mp4          # 1080P 震撼版母带（161MB）
    ├── 太极武当_山间拾暖_震撼版V2_1080P_轻量上传版.mp4  # 1080P 轻量快启版（49MB）
    ├── 云上武当_山间拾暖_数字文创宣传片_1080P.mp4      # 1080P 纯温情版 V1（50MB）
    └── 武当拾暖志_数字文创工程与溯源包.zip             # 全量源码、实拍、公版画卷、法线/PBR、音频与文档归档包
```

---

## 二、 关键节点 AI 生成 Prompt 溯源记录（共 8 组核心分镜）

为避免“廉价感 AI 变形视频”并确保东方纪录片写实质感，本项目**未采用端到端一键文生视频**，而是先由人工建立统一色彩圣经（35mm 人文纪录片写实摄影、朱砂红 `#A8261E` + 暖金色 `#E6C687` + 青黛松林影调、严禁水印与内置文字），逐镜定向生成 8 组 16:9 静态摄影级原画并通过逐张人工视觉审查，再交由自主编写的程序化数字合成管线赋予运动镜头、气候粒子与数字文创交互舞台。

### 关键节点 1：序幕 · 武当金顶云海（`01_jinding_cloudsea.jpg`）
- **生成时间**：2026-12-09 01:43:08 (UTC+8)
- **核心 Prompt**：
  > Majestic golden-hour dawn wide shot of Wudang Mountain's Golden Summit (武当山金顶, Hubei, China): the ancient bronze-gilt Taoist pavilion perched dramatically atop steep misty cliffs above a luminous, rolling sea of clouds at sunrise. Warm amber morning sunbeams break across the clouds and catch the carved golden roof ridges and cliffside pine trees. Shot on 35mm cinema camera, authentic Chinese cultural documentary photography style, rich natural colors, subtle atmospheric haze, crisp detail, photorealistic, NO text, NO watermarks, NO logos, NO modern tourist crowds or cables.
- **人工后处理与合成参数**：亚像素 Ken Burns 慢推进（zoom `1.00 → 1.11`）+ 暖金浮尘粒子 + 电影遮幅与朱文印章落版。

### 关键节点 2：拾暖 · 壹 · 紫霄红墙宫猫晒太阳（`03_palace_cat_sun.jpg`）
- **生成时间**：2026-12-09 01:43:10 (UTC+8)
- **核心 Prompt**：
  > Heartwarming golden-hour close-up photograph at a traditional Wudang Mountain Taoist temple courtyard: a plump, fluffy ginger-and-white Chinese palace cat curled peacefully asleep with contentedly closed eyes on a sun-warmed weathered grey carved stone ledge right beside a vermilion red temple wall and mossy dark glazed roof tiles. Warm late-afternoon sunlight filters through golden autumn ginkgo leaves overhead, casting soft dappled sunlight across the cat's glowing fur and illuminating tiny floating dust motes in the warm air. Shallow depth of field, intimate tender Chinese documentary cinema photography, Kodak Portra 400 warm color grading, deeply comforting atmosphere, photorealistic, NO text, NO watermarks, NO logos.
- **人工后处理与合成参数**：围绕橘猫主体慢推近景（zoom `1.00 → 1.12`）+ 程序化秋日金黄银杏飘叶粒子系统 + 暖金光尘叠加。

### 关键节点 3：拾暖 · 贰 · 青石长阶旅人互助（`04_stone_steps_help.jpg`）
- **生成时间**：2026-12-09 01:43:19 (UTC+8)
- **核心 Prompt**：
  > Heartwarming candid documentary photograph on Wudang Mountain's ancient winding stone pilgrimage steps flanked by weathered stone railings, vermilion temple gate accents in the misty background, and lush green mountain pines. A kind young Chinese hiker in a casual earth-toned jacket smiles warmly while leaning slightly down to gently hold the hand and steady a cheerful silver-haired Chinese grandmother climbing the steep mossy stone steps, while another friendly hiker nearby passes a water bottle with a warm smile. Soft golden morning sunlight breaks through light mountain mist behind the pines, illuminating their genuine expressions of mutual kindness and warmth. Authentic 35mm Chinese documentary cinema photography, natural candid poses, warm natural film color grading, photorealistic, NO text, NO watermarks, NO logos.
- **人工后处理与合成参数**：向上缓升推镜（凸显登阶互助的托举感）+ 晨光光尘粒子 + 弦乐铺底情感推升。

### 关键节点 4：拾暖 · 叁 · 南岩晨雾递热道茶（`05_morning_tea_mist.jpg`）
- **生成时间**：2026-12-09 01:43:25 (UTC+8)
- **核心 Prompt**：
  > Intimate heartwarming medium close-up photograph outside a carved wooden Taoist courtyard doorway on Wudang Mountain at chilly blue-hour dawn with curling white morning mist in the background: a kind, gentle elderly Taoist priest in a clean dark indigo traditional cotton robe smiles softly while handing a steaming rustic stoneware cup of glowing amber Wudang Dao tea into the cupped hands of a grateful young Chinese traveler wearing a cozy knit scarf. Delicate ribbons of warm steam rise against the cool morning mountain mist, warm amber indoor lantern light illuminating their hands and smiling faces in contrast with the serene misty pine courtyard. Shot on 35mm cinema lens, shallow depth of field, authentic Chinese documentary photography, deeply moving warmth, photorealistic, NO text, NO watermarks, NO logos.
- **人工后处理与合成参数**：聚焦陶杯中心缓推 + 高斯柔和动态升腾热气粒子（精准对齐陶杯坐标 `(1052, 650)`）。

### 关键节点 5：拾暖 · 肆 · 朝阳石台两代太极（`06_taichi_generations.jpg`）
- **生成时间**：2026-12-09 01:43:30 (UTC+8)
- **核心 Prompt**：
  > Heartwarming golden sunrise photograph on an ancient carved stone terrace of Wudang Mountain overlooking vast layers of misty blue-green mountain ridges: a kind, smiling silver-haired Chinese Tai Chi master in a simple off-white linen tunic gently guides and cradles the small hands of an adorable, joyful 6-year-old Chinese child in a casual light jacket as they practice the graceful Tai Chi opening stance together. Warm golden morning sunlight creates luminous rim light along their shoulders and illuminates wisps of valley mist drifting past ancient pine branches. Genuine intergenerational joy and calm warmth, shot on 35mm cinema lens, authentic Chinese cultural documentary photography, Kodak Portra warm film tone, photorealistic, NO text, NO watermarks, NO logos.

### 关键节点 6：拾暖 · 伍 · 廊檐骤雨共撑一伞（`07_rain_umbrella_eaves.jpg`）
- **生成时间**：2026-12-09 01:43:28 (UTC+8)
- **核心 Prompt**：
  > Heartwarming atmospheric documentary photograph during a sudden soft summer mountain shower in a Wudang Mountain temple courtyard: glistening wet blue-grey flagstones reflecting warm amber lanterns hanging beneath ornate vermilion wooden temple eaves. A warm-hearted young Chinese local smiles kindly while generously tilting a traditional translucent warm-amber oiled-paper umbrella over a grateful mother carrying her smiling toddler, keeping them dry as they walk beside the weathered vermilion palace wall. Gentle fine rain streaks catch the warm lantern light, shallow depth of field, deeply comforting human kindness, 35mm Chinese cultural documentary cinema photography, photorealistic, NO text, NO watermarks, NO logos.
- **人工后处理与合成参数**：叠加 190 条斜向暖灯微光细雨粒子，并与声景中第 `45.8s – 55.0s` 的立体声檐雨环境音精准音画同步。

### 关键节点 7–8：紫霄红墙与暮色灯火（`02_zixiao_redwall.jpg`、`08_twilight_lanterns.jpg`）
- **生成时间**：2026-12-09 01:43:12 / 01:43:19 (UTC+8)
- 分别承担序幕建筑风貌铺陈与尾声“万家灯火归途”情感升华，尾声叠加缓升暖色萤火光点与远景慢拉镜。

---

## 三、 震撼版 V2 升级：武当实拍景色溯源、3D 太极八卦粒子引擎与史诗配乐

### 1. 真实实拍景色素材与合规许可溯源（Wikimedia Commons 开放授权实拍）
为增强前半段“巍峨仙山”的真实厚重感，V2 震撼版引入了 3 组高分辨率武当山真实摄影作品，并进行了电影级高动态色彩分级与天空深度抠像分层（使 3D 动态太极八卦阵升腾于真实古建屋脊之后的云天之中）：
- **武当山金殿实拍**（`assets_real/real_jinding.jpg`）：Wikimedia Commons `File:武当山金顶 (14923573151).jpg`（CC BY-SA 2.0）
- **武当绝壁红墙宫观实拍**（`assets_real/real_wudang_1.jpg`）：Wikimedia Commons `File:Wudang Mountain (54131425234).jpg`（CC BY 2.0）
- **武当真武殿·金阙玉京实拍**（`assets_real/real_wudang_5.jpg`）：Wikimedia Commons `File:Zhenwu Hall, Wulong Palace (Five Dragon Palace), Wudang Mountains, Hubei, China.jpg`（CC BY 2.5）

### 2. 程序化 3D 动态太极八卦与满屏粒子光影引擎（`scripts/render_video_v2.py`）
- **3D 透视动态太极八卦阵**：纯数学解析 SDF 生成鎏金阳鱼 + 玄青阴鱼与阴阳鱼眼，外环叠加三重反向旋转的先天八卦卦象（☰☱☲☳☴☵☶☷）、思源宋体卦名与 64 卦星盘刻度、十二地支星轨弧光，经真实 `Rx·Ry` 透视单应投影与多尺度 HDR 泛光渲染。
- **满屏粒子与光影特效**：向量化 3,600 颗 3D 阴阳双色星尘粒子风暴、体积耶稣光（丁达尔放射光束）、金青双色太极游龙流光带、以及精准对齐战鼓节拍的扩散冲击波光环与微震镜效果。

### 3. 原创极震撼→极温柔对比声景（`scripts/generate_audio_v2.py`）
- 纯 NumPy 物理建模与频域卷积原创合成，**0 第三方版权音乐风险**：
  - 前半段（0–34.5s）：堂鼓战鼓、青铜大锣渐强冲击、史诗低音管弦铺底、疾风古筝扫弦轮指；
  - 34.5s 洪钟一落转入极静山风；
  - 后半段（38.5–88.0s）：D 大调五声音阶古筝、气声洞箫、暖弦乐与廊檐细雨环境音，最终收束于五卡交互展台与武当晨钟余韵。

### 4. 影视编码规格
- 字体全部采用开源可商用的 **思源宋体（Noto Serif CJK SC）** 与 **思源黑体（Noto Sans CJK SC）**；
- 视频编码标准：`1920×1080`（Full HD 1080P）、`30 fps`、时长 `88.0 秒`、`H.264 High Profile (CRF 17, yuv420p, +faststart)`；音频编码：`AAC 192 kbps / 48 kHz 立体声`。

---

## 四、 3D 沉浸式数字展厅《太极武当 · 踏水云廊》V4（闭合筒拱博物馆架构 · 暗金一镜到底 · 零 AI 生图）

本项目 V4 版本深度吸收 Awwwards 年度博物馆级 WebGL 空间营造方法论（参考 *Monet 100* 的建筑比例、光影烘培层次、低水镜运镜与可用性优化实践，全部代码与武当东方美学均 100% 自主原创编写），基于 **Three.js r187（本地化零 CDN 依赖）** 与 **6 模块 ES Module 工程**（`web/gallery3d.html` + `web/js/gallery3d.js`、`exhibition-data.js`、`motion-engine.js`、`spatial-audio.js`、`wudang-shaders.js`、`talisman-forge.js`），打造 **闭合实体建筑空间 + 全程统一暗金电影色调 + 零表单、零售卖、零 AI 生图** 的东方太极数字艺术圣殿：

### 1. 五大建筑级与电影级工程突破
- **真实闭合筒拱博物馆与椭圆圣殿（`web/js/wudang-shaders.js`）**：
  - 彻底告别“黑空中悬浮立柱”，构建 `12m` 净宽 × `78m` 纵深的闭合水廊长厅：中央 `8m` 玄黑镜面水池，两侧 `2m` 石板漫步长廊（`y=+0.12m`，含 `0.16m` 池沿压顶与 `2m` 解析石板接缝），双侧弧形筒拱肩墙（`y=5.3→7.8m`）与青铜拱肋承托中央 `6m` 磨砂格栅天窗；
  - 两侧灰泥墙面内嵌 **11 处 `0.65m` 实心深拱壁龛** 与 **9 幅平贴墙面的超薄古铜框武当实拍摄影** 交错排布，廊尾矗立 **`8m × 6.8m × 0.65m` 宏伟连通拱门**（含暖金云雾光幕），直通 **`13.5m × 11.5m` 椭圆太和圣殿**（`1.4m` 环形步道、无遮挡 360° 北宋王希孟《千里江山图》环幕、与穹顶 `6.4m × 5.4m` 巨型发光太极八卦椭圆天窗）。
- **解析式烘培光照、9 路画作射灯锥与 2D Box SDF 框体接触阴影（`wudang-shaders.js`）**：
  - 自主编写建筑墙体与步道 GLSL 着色器，融合三平面 Poly Haven CC0 灰泥/石材 PBR 细节、墙角/池沿/深拱壁龛环境光遮蔽（AO）、弧形筒拱天光渐变、**9 路独立暖金展厅射灯锥**（精准打亮每幅画作墙面并在 `2m` 石板步道上投下自然光斑，继而倒映于水面），以及为每幅画框实时计算的 **2D Box SDF 接触阴影与压缩向下投射影**。
- **无缝双滚周期 FFT 法线贴图 + 8 采样黄金角 Vogel 柔化水镜（`createWudangWater`）**：
  - 加载程序生成的 `512×512` 无缝周期 FFT 水波法线贴图（`/real_v3/water_normal_wudang.png`），以双路正交微速滚动并叠加距离法线 LOD（`smoothstep(5.0, 26.0, fogDist)`）消除远景锯齿；通过 **8 采样黄金角（`2.39996 rad`）Vogel 圆盘** 采样 `Reflector` 倒影营造柔和油画级水镜光泽，并保留 12 路鼠标/踏水涟漪波纹与光标邻域极克制的暖金微焦散（`exp(-cd²·1.1)`）。
- **`y = 0.95m` 低水视角运镜、三点穿插聚焦、过门降阻与六时辰连续光影（`exhibition-data.js` & `motion-engine.js`）**：
  - 采用电影 `30mm` 等效视野（`BASE_FOV = 44.5°`）与 **`y = 0.95m` 贴水眼高**，使法线水镜占据画面下部 42% 的宏大反射纵深；入廊沿 `(0, 0.68, 4.2) → (0, 0.92, 0.6)` 低水滑行，经过 9 幅第一幕实拍时由 **60 关键帧非均匀 C1 Hermite 曲线与三点簇（`p±0.014`）** 自动柔速、轻微横向摆动并将视线 60% 聚焦画作；
  - 穿越 `z=-78m` 连通拱门时触发 **过门礼仪降阻（Portal Ritual Damping）**（`portalMix > 0.12` 时平滑拉长阻尼 `0.36 → 0.98s`）以庄重节奏步入椭圆圣殿，随滚动平稳完成 **360° 环游**（饱览《千里江山图》与 3 帧弧形悬垂真实拾暖人文摄影），终幕 `91%–100%` 镜头缓升仰望 `y = 7.62m` 巨型旋转太极八卦天窗，同时 `uCardBlur` 柔焦就地浮现无表单数字信物仪式；
  - 全程按滚动进度连续插值 **六段武当时辰暗金电影光照**（`寅·玄冥破晓 → 卯·苍岚微曦 → 辰·金顶晴岚 → 申·紫霄暮金 → 酉·云门流霞 → 戌·太和暖夜`），并配备异步着色器预编译（`compileAsync`）、EMA 动态像素比守护（`floor 1.0`）与后台标签页暂停节能。
- **终幕原地一息落印仪式、纯代码磁青泥金导出与全无障碍增强（`talisman-forge.js` & `gallery3d.html`）**：
  - 无需填写任何表单，依据静默漫游驻足与涟漪种子，长按中央太极 `1.0s` 凝气落印，生成含真实四层道家历法编码（干支年·二十四节气·十二时辰九十六刻·《黄帝内经》13,500 息·卦象，如 `丙午 · 大雪 · 未初二刻 · 伍拾玖息 · 谦`）与可换字朱文印的专属数字信物，支持一键导出 **100% 纯算法绘制的 `9:16` 锁屏壁纸（`1080×1920`，顶部 28% 干净时钟呼吸区）** 与 **`3:4` 典藏明信片（`1200×1600`）**；
  - 针对 WebGL 展厅常见的易用性与无障碍痛点，新增 **首 10 秒柔淡滚动引导（`#scrollCue`）**、包含全部 12 件展品标题/引言/署名与键盘跳转按钮的 **语义化 `.sr-only` 无障碍 HTML 目录（`#a11yCatalogue`）** 及完整 `prefers-reduced-motion` 适配。

### 2. 纯正数字文创定位、版权边界与自动化验收
- **线上定位（零表单、零商业打扰）**：聚焦「**线上云游引流 + 线下数字展馆大屏交互 + 免费社交裂变数字信物**」，顶栏仅保留极简三控（`声景` · `1080P 概念片` · `赛事与溯源`）；后续景区轻资产衍生“可旋转抗金属太极 NFC 冰箱贴”仅列于落地规划文档与合规弹窗附录，绝不侵入线上艺术体验；
- **自动化全链路验收（`scripts/verify_gallery3d.mjs --mode=v4`）**：1440×900 无头 Chromium SwiftShader 实测通过：`0` 控制台报错、`0` 未捕获异常、`0` HTTP ≥ 400 请求、`0` `/assets/` AI 图片加载、`0` 表单输入、`12/12` `.sr-only` 无障碍目录项、`6/6` `/real_v3/` 真实与法线资产 200 OK，并完成 6 幕实机渲染图、Compliance 弹窗及 `1080×1920` / `1200×1600` 双导出 PNG 的逐帧人工视觉复核。

### 3. V4 3D 展厅 100% 真实开放授权与原创程序素材完整署名清单

#### (1) 第一幕筒拱水廊：Wikimedia Commons 武当山真实摄影（9 幅平贴壁挂，存于 `public/gallery_real/` 与 `public/real_v3/`）
| 本地文件名 | 原始档案名（Wikimedia Commons） | 摄影作者 | 许可协议 | 展厅展位 |
| :--- | :--- | :--- | :--- | :--- |
| `gallery_real/jindian_2025_a.jpg` | `20250526 Wudangshan Jindian (155359).jpg` | Yumeto | CC BY-SA 4.0 | 第一幕 #01 · 天柱金殿·鎏金飞檐（`z=-10.0`） |
| `gallery_real/jinding_classic.jpg` | `武当山金顶 (14923573151).jpg` | liuzr99 | CC BY-SA 2.0 | 第一幕 #02 · 金顶铜殿·苍穹龙脊（`z=-17.5`，兼作视频封面） |
| `gallery_real/jindian_gisling.jpg` | `武当山金殿.JPG` | Gisling | CC BY 3.0 | 第一幕 #03 · 金殿御匾·盘龙斗拱（`z=-25.0`） |
| `gallery_real/zixiao_2025_a.jpg` | `20250526 Zixiao Gong (140440).jpg` | Yumeto | CC BY-SA 4.0 | 第一幕 #04 · 紫霄大殿·丹墙古柏（`z=-32.5`） |
| `gallery_real/zixiao_tiles.jpg` | `武当山紫霄宫青琉璃瓦.JPG` | Gisling | CC BY-SA 3.0 | 第一幕 #05 · 紫霄青瓦·琉璃天光（`z=-40.0`） |
| `gallery_real/zixiao_2025_c.jpg` | `20250526 Zixiao Gong (132720).jpg` | Yumeto | CC BY-SA 4.0 | 第一幕 #06 · 紫霄山门·青石御桥（`z=-47.5`） |
| `gallery_real/nanyan_dragon.jpg` | `武当山南岩宫龙头香.JPG` | Gisling | CC BY-SA 3.0 | 第一幕 #07 · 南岩绝壁·天下第一香（`z=-55.0`） |
| `gallery_real/sanqing_lattice.jpg` | `武当山三清殿格子门.JPG` | Gisling | CC BY-SA 3.0 | 第一幕 #08 · 三清殿·雕花格子门（`z=-62.5`） |
| `real_v3/wudang_mists_real.jpg` | `Wudang mountain mists` | kl.fitness | CC BY 2.0 | 第一幕 #09 · 武当云岚·群峰入画（`z=-70.0`） |

> 注：`public/gallery_real/` 中另完整归档 `jindian_2025_b.jpg`、`zixiao_2025_b.jpg`（Yumeto, CC BY-SA 4.0）、`sanqing_hall.jpg`（Gisling, CC BY 3.0）及 `taihe_palace.jpg`（Gisling, CC BY-SA 3.0）供工程包完整溯源查阅。

#### (2) 第二幕椭圆圣殿与水镜法线：公版传世古画环幕 + 3 帧真实人文暖光摄影 + 原创周期 FFT 法线（存于 `public/real_v3/`，0 AI 生图）
| 本地文件名 | 作品 / 原始来源 | 作者 / 馆藏 | 许可协议 | 展厅用途 |
| :--- | :--- | :--- | :--- | :--- |
| `real_v3/rotunda_ancient_scroll_360.jpg` | 《千里江山图》卷（北宋，1113 年）经暗金影调精修与 `4096×900` 无缝接边 | 王希孟（故宫博物院藏 · Wikimedia Commons） | **Public Domain (PD-Old-100)** | 第二幕 360° 椭圆太和圣殿内壁环幕 |
| `real_v3/water_normal_wudang.png` | `512×512` 无缝周期 FFT 程序化水波法线贴图 | 本项目原创算法生成 | **原创开源（0 第三方版权）** | 中央镜面水池双速滚动法线扰动 |
| `real_v3/warm_cat_real.jpg` | *Forbidden City - Guardian Cat*（红墙午后暖阳宫猫实拍） | Dyroc | CC BY 2.0 | 第二幕椭圆圣殿拾暖 #01 · 《墙暖猫眠》 |
| `real_v3/warm_steps_real.jpg` | 高山苍松石阶与登山旅人实拍 | goosmurf | CC BY 2.0 | 第二幕椭圆圣殿拾暖 #02 · 《青阶同行》 |
| `real_v3/warm_tea_real.jpg` | *Tea Kung Fu*（暖光陶壶与瓷盏热茶实拍） | Michael.Camilleri | CC BY 2.0 | 第二幕椭圆圣殿拾暖 #03 · 《暗金热茶》 |

#### (3) Wikimedia Commons 开放授权空间音频（存于 `public/spatial_audio/`，统一转码为 44.1kHz 单声道 128kbps MP3 适配 HRTF `PannerNode`）
| 本地文件名 | 原始档案（Wikimedia Commons） | 许可协议 | 空间声源定位 |
| :--- | :--- | :--- | :--- |
| `guqin_yangguan.mp3` | `Guqin-Yangguan_Sandie.ogg`（古琴《阳关三叠》） | CC BY-SA 3.0 | 第二幕圆厅暖光空间琴声与跨幕平滑淡入 |
| `guqin_zuiyu.mp3` | `Guqin-Zuiyu_Changwan.ogg`（古琴《醉渔唱晚》） | CC BY-SA 3.0 | 第二幕圆厅东侧与终幕静心古琴空间声场 |
| `bell_ring.mp3` | `Bell-ring.flac`（纯钟声采样） | CC0 1.0 | 第一幕晨钟、过门提示与终幕一息凝气“咚——”落印古钟（配合程序化 58Hz 低频堂鼓、山风、踏水细语及檐雨声） |

#### (4) Poly Haven 100% CC0 建筑 PBR 材质与晨昏 HDRI（存于 `public/pbr/`）
- 斑驳红墙灰泥 PBR（Diffuse / Normal / Roughness）：`painted_plaster_wall`（Poly Haven, CC0）
- 青苔古石阶与岩壁 PBR：`coast_sand_rocks_02`（Poly Haven, CC0）
- 古建筑深色老木梁柱 PBR：`wood_table_worn`（Poly Haven, CC0）
- 仙山破晓 / 晨光 HDRI 环境贴图：`kiara_1_dawn_1k.hdr`、`spruit_sunrise_1k.hdr`（Poly Haven, CC0）

#### (5) 终幕数字信物与 9:16 / 3:4 导出图声明（100% 纯代码算法原创）
- 终幕卡片预览、`1080×1920`（9:16 手机锁屏壁纸）及 `1200×1600`（3:4 典藏明信片）全部由 `web/js/talisman-forge.js`（V4）与 `web/js/v7-shichen-card.js`（V7）通过 Canvas 2D 纯几何与程序化噪声实时绘制（0 AI 图片、0 第三方摄影叠加），确保游客自发下载分享 100% 原创且无任何二次传播版权隐患。

---

## 五、 V7 终版旗舰体验《青云问道 · 武当》（「一轴青云道，步步见武当」五幕穿云登高架构）

在 V4 闭合筒拱博物馆基础上，V7 版本以 **「一轴青云道，步步见武当」** 为总策展理念，彻底跳出通用室内水池展厅范式，回归武当山 **真实垂直登高脉络（`240m → 720m → 800m → 1050m → 1612m`）** 与克制典雅的东方四色体系（墨黛 `#141920`、云宣 `#F6F1E7`、朱墙 `#8C2D23`、鎏金 `#D4AF6A`），以 **6 份解耦 ES 模块 + 3 份独立 JSON 配置文件** 完成体验全面跃升：

### 1. 五幕真实海拔登高叙事与 3D 建筑营造（`web/js/v7-world.js` & `web/data/wudang-scenes.json`）
- **序 · 启门（玄岳门 · `240m` · 寅时）**：首屏摒弃平淡暗色遮罩，采用 **四层交互视差舞台**（实拍武当云峰与实时流云粒子画布 → 夹层烫金书法大题《青云问道 · 武当》 → 建筑级 SVG「治世玄岳」石牌坊 → 多层水墨苍松剪影），配以旋转圆形主入口「踏云入山（有声）」与右上常驻「路线与预约」；
- **第一境 · 红墙（太子坡 · 复真观 · `720m` · 卯时）**：沿真实抬升的青石云道（`CatmullRomCurve3`，`y: 0 → 34m`）穿过蜿蜒 **九曲黄河墙**（`painted_plaster_wall` PBR + 解析式墙脚/檐下 AO + 灰瓦挑檐木椽），右侧海拔标尺 HUD 实时跃动 `ALT 720M`，沿途陈列红墙雕花窗景、**可 360° 旋转与一键拆解的 3D「一柱十二梁」明代木构榫卯模型**（八角老杉木主柱 + 三层错位 12 道削角燕尾榫梁枋 + 黄铜销钉 + 展开金线导向）及红墙宫猫人文彩蛋；
- **第二境 · 道乐（紫霄宫 · `800m` · 辰时）**：步入三层须弥座崇台，孔雀蓝重檐琉璃瓦罩棚（弧形起翘檐口、筒瓦棱脊、斗拱木托与金脊鸱吻）与青铜鼎炉青烟相映，古琴道乐随空间 HRTF 声场自然淡入；
- **第三境 · 绝壁（南岩宫 · `1050m` · 巳时）**：石阶转陡，依附层理陡崖与柔和雾化七十二峰有机山形剪影，实拍南岩绝壁龙头香、青阶同行与崖间热茶双帧、太和云宫沿绝壁排布，多层 3D 体积流云拂过视野，直抵 **`三天门` 云雾关隘**（三层 2D-FBM 实时流动云幕破雾而开）；
- **第四境 · 问鼎（天柱峰 · 金顶 · `1612m` · 破晓）**：破雾登临八角紫禁城石台，视野豁然开朗——开放式明代鎏金双层飞檐翘角铜殿圣坛框取实拍太和金殿，脚下 **360° 顶点位移滚涌鎏金云海** 与北宋《千里江山图》破晓远山环幕交融（严格抑制高光溢出，零惨白过曝），触发 **「武当云海时辰帖」** 仪式；
- **终 · 落地（2D 东方杂志实用导览与 36 景图鉴）**：滚动至 `#journey` 末端由金顶云海自然过渡至清爽云宣纸色（`#F6F1E7`）实体 HTML 东方文旅杂志（`#v7Landing`），收录 **36 帧 Wikimedia Commons 武当实拍 CSS 雪碧图图鉴**（`/real_v7/wudang_atlas.webp`，8 组分类筛选 + 高清灯箱与完整 CC 署名）、**「琼台索道省力问道线」与「南岩古道徒步寻仙线」双路线**、门票/交通/四季赏景贴士与官方预约直达，助力线上沉浸体验转化为真实山行。

### 2. 核心工程红线与交互体验突破
1. **100 帧「穿云入山」无视频序幕与 `LRU <= 16` 显存守护（`web/js/v7-prologue.js`）**：
   - 全站主页面 **`0` `<video>` 标签、`0` `.mp4` 请求**，彻底避免移动端与微信内嵌浏览器视频劫持、自动全屏与解码黑屏；
   - 以 100 帧真实登高 WebP 序列（`/real_v7/prologue/f000..f099.webp`）替代视频，采用 4× 步长骨架预加载 + 后台 Blob 补齐 + 严格 **`LRU <= 16` `ImageBitmap` 显存池**（每次淘汰立即调用 `bitmap.close()` 释放 GPU 纹理），配合逐字去模糊水墨诗句与后台 `renderer.compileAsync()` 零卡顿入场。
2. **原生 `1200vh` GSAP ScrollTrigger + 冥想级慢阻尼（`web/js/v7-motion.js`）**：
   - 本地化引入 `/vendor/gsap/index.js` 与 `ScrollTrigger.js` 驱动 `1200vh`（`10,800px`）原生滚动轴，彻底根治网页 3D 展厅“走路太快、一滚跳过”痛点：常态阻尼锁定 **`damp = 4.5`**，临近展位与三天门云雾关隘柔化至 **`damp = 1.9`**（实测单格 `deltaY = 120` 滚轮仅推进 `1.21%` 行程，平滑单调收敛，全程漫游约 60–90 秒）；
   - 序幕结束后执行 **4.6s 缓出入镜**，点击任意宫观窗景或 3D「一柱十二梁」执行 **2.4s 三次缓动聚焦推镜**（桌面端自动沿镜头右向偏置 `lookAt`，使展品精准居中于左侧 70% 视野，完全不被右侧 `420px` 云宣策展抽屉遮挡），并内置 `<6px` 点击防误触与 `prefers-reduced-motion` 适配。
3. **3 份独立 JSON 彻底解耦与零 AI 网页实拍体系（`web/data/*.json`）**：
   - 所有展位坐标、60 帧 C1 运镜、6 段时辰光照、两条经典攻略路线及版权声明均抽离为 `/data/wudang-scenes.json`、`/data/wudang-lighting.json`、`/data/wudang-routes.json`，无需改动渲染源码即可扩展新景点、季节光影或文旅路线；
   - 网页端严格执行 **`0` `/assets/` AI 图片加载**，所有静态宫观摄影均经自定义 GLSL 水墨渐显与流云光影微动着色器渲染，兼顾 100% 实拍真实性与移动端流畅灵动感。
4. **四轨海拔自适应空间声景（`web/js/v7-audio.js`）与纯算法「武当云海时辰帖」（`web/js/v7-shichen-card.js`）**：
   - 摒弃电子合成器音效，随实时海拔平滑交叉淡变四轨自然与人文声景（`240–760m` 山溪晨鸟 → `700–960m` HRTF 古琴与道家铜磬 → `920–1480m` 松林风涛 → `1400–1612m` 金顶深沉铜钟自动鸣响）；
   - 1612m 金顶按住 `1.0s` 凝印生成 **100% 纯代码算法绘制** 的《武当云海时辰帖》（支持五重武当海拔实景算法绘卷、真实四层道家时辰历法编码、点击红印换字，一键导出 `1080×1920` `9:16` 锁屏壁纸与 `1200×1600` `3:4` 朋友圈时辰帖）。
5. **多版本平滑保留与降级守护**：
   - 主入口 `/` 部署 V7 终版，同时原样保留 `/v4.html`（V4 闭合筒拱水廊版）与 `/classic.html`（2D 图文经典归档版）；内置 EMA 动态 DPR 降压守护（`<48fps` 阶梯下调、`>58.5fps` 恢复）、后台标签页暂停及 WebGL 失效纯 2D 导览降级方案。

### 3. V7 全链路自动化实机验收记录（`scripts/verify_v7.mjs`）
在 `1440×900` 无头 Chromium（ANGLE SwiftShader WebGL2）对生产部署 `http://45.207.221.151:8088/` 执行全量自动化红线审计与 7 幕逐帧人工视觉复核，结果全部通过：
- **零报错与三大红线**：`consoleErrors: 0`、`consoleWarnings: 0`、`pageExceptions: 0`、`httpErrors: 0`、`failedRequests: 0`、`aiRequests (/assets/*): 0`、`videoCount: 0`、`mp4Requests: 0`、`visibleInputs: 0`；
- **关键解耦资源 `200 OK`**：`/data/wudang-scenes.json`、`/data/wudang-lighting.json`、`/data/wudang-routes.json`、`/real_v7/wudang_atlas.webp`、`/real_v7/wudang_atlas.json`、`/vendor/gsap/index.js`、`/vendor/gsap/ScrollTrigger.js` 及历史归档 `/v4.html`、`/classic.html` 全部 `200 OK`；
- **序幕显存 LRU 实测**：快速跨帧拖拽 `0..99` 全程触发 27 次 `bitmap.close()` 回收，峰值显存缓存严格锁定 **`maxLruSeen = 16 <= 16`**；
- **慢阻尼步速实测**：`#journey` 高度实测 `10,800px`（`1200vh >= 1000vh`）；单格滚轮 `deltaY = 120` 仅推进 `targetDelta = 0.01212`（`< 0.025`），经 58 次帧采样验证阻尼单调平滑收敛无跳变；
- **核心交互与双导出实测**：真实垂直攀升 `ALT 720M (y=7.05) → 795M (y=12.03) → 893M (y=16.85) → 1612M`；3D「一柱十二梁」完成 2.4s 聚焦（`inspectMix = 1.0`）并成功展开 12 梁榫卯与右侧策展抽屉；「武当云海时辰帖」成功凝印换字并导出 `1080×1920`（`713KB`）与 `1200×1600`（`830KB`）纯算法高清 PNG；第五幕 2D 杂志导览成功渲染 `36` 帧雪碧图鉴、`8` 类标签、`2` 条经典路线、实用贴士与官方链接。
