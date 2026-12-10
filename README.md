# 《青云问道 · 武当》—— 五幕穿云登高 WebGL 数字文创互动体验（V7 终版）

> **参赛赛道**：2026「数字武当杯」AI 应用创新大赛 · 赛道四（数字文创）  
> **核心母题**：「一轴青云道，步步见武当」——以「叠水天镜 · 步步登高」串联四重海拔水镜古建圣坛，融汇极简克制雕塑感建筑空间、实时空间音频、明代「一柱十二梁」烘焙 AO 榫卯三维构件与零表单仪式化数字文创信物。  
> **零 AI 视觉红线**：全站 **0 张 AI 生成图像、0 段 AI 生成视频、0 移动端 `<video>` 依赖、0 表单输入框**；全部摄影、古籍舆图、PBR 贴图与音频均采自 Wikimedia Commons（CC BY / CC BY-SA）、明清公版馆藏、Pexels 实拍空镜与 Poly Haven（CC0）。

---

## 一、 五幕体验动线（1120vh · 原生 ESM + Three.js + GSAP）

| 幕次 | 真实地理 / 海拔 | 核心体验与技术亮点 |
|---|---|---|
| **序 · 启门** | 玄岳门（1552 年明代「治世玄岳」石牌坊） | 4 层深度视差加载器 + `1.45s` 入门推进（期间暂停 WebGL 零卡顿）+ **360 帧电影级实拍 9 镜头混剪穿云序幕**（`<= 16` 张 `ImageBitmap` LRU 内存红线，支持 `34.5s` 静雅自动播放与滚轮/手势双向推进），以青黛云雾无缝过渡入实时 3D 镜池。 |
| **第一境 · 红墙** | 太子坡 · 复真观（`720M`，台面 `y = 0.0m`） | S 形九曲黄河墙朱红实拍窗景 + 明代敞廊水镜；内置 **烘焙 AO 高精倒角 GLB「一柱十二梁」**（`672 KB · 8,256` 三角面 · `30` 独立榫卯构件 + Poly Haven PBR + 多层级榫卯拆解），并可一键跳转独立「X 光力学实验台」。 |
| **第二境 · 道乐** | 紫霄宫崇台（`800M`，台面 `y = +3.6m`） | 沿悬空青石云桥步步抬升，切入柔和破晓晨光；空间声景渐入武当古琴与道乐余韵，穿过「紫霄出云门」步入高海拔云海。 |
| **第三境 · 绝壁** | 南岩宫（`1050M`，台面 `y = +9.2m`） | 极简高雅雕塑感绝壁展厅，展示南岩龙头香实景与「崖间晨茶」人文暖影，穿行一二三天门开合云幕。 |
| **第四境 · 问鼎** | 天柱峰 · 金顶（`1612M`，台面 `y = +16.0m`） | 视距门控避免穿帮，豁然步入 `136°` 曲面全景金顶实拍圣坛 + `360°` 实拍云海 + 穹顶动态太极星象光环，伴随武当晨钟余韵；原地长按太极 `1` 秒落印生成 **「武当云海时辰帖」**（干支/节气/时辰/息数/卦名 + 24 字朱砂换印 + `1080×1920` 锁屏壁纸与 `1200×1600` 明信片无水印导出）。 |
| **终 · 落地** | 东方杂志导览与百景图鉴 | 自然切入云宣纸（`#F6F1E7`）2D 实用导览：五幕海拔剖面图、36 景实拍武当图鉴、山上山下全域联动（《武当一梦》、太极之夜、太极武当康养、神武峡）、琼台索道/南岩徒步双路线、官方预约入口与五重版权溯源。 |

---

## 二、 工程目录结构

```text
wudang-qingyun/
├── public/                                 # 静态站点发布根目录（直接挂载 Nginx 或 python http.server）
│   ├── index.html -> ../web/v7-opening.html
│   ├── v7-opening.html -> ../web/v7-opening.html
│   ├── postcard-preview.html -> ../web/postcard-preview.html
│   ├── js -> ../web/js
│   ├── data -> ../web/data
│   ├── twelve-beams-lab.html               # 独立「一柱十二梁」X 光力学与榫卯拆解交互实验台
│   ├── twelve_beams_baked.glb              # 烘焙 AO 倒角明代榫卯模型（672 KB / 8,256 tris / 30 nodes）
│   ├── opening-picker.html                 # 40 组零 AI 开篇混剪候选素材对比与挑片台
│   ├── assets-picker.html                  # 62 张武当实拍静帧挑选台
│   ├── real_v7/                            # 360 帧混剪序列 (prologue_mix)、实拍窗景、天空球与视差层
│   ├── opening_candidates/                 # 实拍空镜、明清古图与轻量多轨音频 (audio_lite)
│   ├── gallery_real/                       # Wikimedia Commons 高清实拍古建图库
│   ├── real_v3/                            # 明清公版古画与实拍人文细节
│   ├── pbr/                                # Poly Haven 100% CC0 建筑材质与晨昏 HDRI
│   ├── spatial_audio/ & soundtrack/        # 开放授权古琴、晨钟与四幕声景音轨
│   └── vendor/                             # 本地化零外链 Three.js + GSAP ESM 运行时
├── web/
│   ├── v7-opening.html                     # V7 终版五幕主入口 HTML + 东方排版样式
│   ├── postcard-preview.html               # 「宫墙鎏金 · 雕窗见武当」典藏明信片预览工坊
│   ├── data/
│   │   ├── wudang-scenes.json              # 五幕海拔节点、坐标与镜头参数
│   │   ├── wudang-lighting.json            # 六时天色与大气雾效参数
│   │   └── wudang-routes.json              # 导览路线、门票交通贴士与全域联动数据
│   └── js/
│       ├── v7-opening.js                   # 主 3D 引擎：四重叠水天镜、单 Reflector 切换、GLB 加载与检视舞台
│       ├── v7-interlude.js                 # 360 帧实拍穿云混剪播放器（首段预载 + <=16 ImageBitmap LRU）
│       ├── v7-acts34.js                    # 第三境南岩绝壁 & 第四境金顶全景圣坛模块
│       ├── v7-epilogue.js                  # 终幕 2D 东方杂志导览、百景图鉴与时辰帖触发编排
│       ├── v7-shichen-card.js              # 「武当云海时辰帖」双纸底渲染与双尺寸 PNG 导出引擎
│       └── v8-postcard-engine.js           # 「宫墙鎏金 · 雕窗见武当」程序化漆金雕窗明信片引擎
├── scripts/
│   ├── bake_twelve_beams_glb.py            # 参数化建模 + 顶点 AO 烘焙 → twelve_beams_baked.glb 导出脚本
│   ├── render_opening_mix.py               # 9 镜头 360 帧电影级调色开篇混剪 WebP 序列渲染管线
│   └── verify_v7.mjs                       # 无头 Chromium WebGL 全链路验收与性能/零 AI 红线审计脚本
└── docs/
    └── AI创作溯源与工程说明.md                # 技术架构演进与全链路素材版权溯源说明
```

---

## 三、 本地快速运行

无需安装打包工具或连接外部 CDN，使用任意静态 HTTP 服务托管 `public/` 即可完整运行：

```bash
git clone https://github.com/baijl9924/wudang-qingyun.git
cd wudang-qingyun
python3 -m http.server 8088 --directory public
```

启动后在浏览器访问：
- **五幕主体验**：`http://localhost:8088/`
- **一柱十二梁 X 光力学实验台**：`http://localhost:8088/twelve-beams-lab.html`
- **典藏明信片预览工坊**：`http://localhost:8088/postcard-preview.html`
- **开篇混剪挑片台**：`http://localhost:8088/opening-picker.html`
- **武当实拍静帧图库**：`http://localhost:8088/assets-picker.html`

> **提示**：`public/` 下通过相对软链映射 `../web/`；若在未启用符号链接的 Windows 环境克隆，建议开启 `git config --global core.symlinks true`，或直接将 `web/v7-opening.html`、`web/js/`、`web/data/` 复制至 `public/` 后启动静态服务。

---

## 四、 可复现资产构建脚本

- **重新烘焙「一柱十二梁」GLB**：
  ```bash
  python3 scripts/bake_twelve_beams_glb.py
  ```
- **重新渲染 360 帧开篇穿云混剪序列**（需系统安装 `ffmpeg` + `Pillow`）：
  ```bash
  python3 scripts/render_opening_mix.py
  ```
- **运行自动化 WebGL 全链路验收**（需本机 Playwright / Chromium）：
  ```bash
  node scripts/verify_v7.mjs
  ```

---

## 五、 版权与开放许可说明

1. **武当山实景摄影**：采自 Wikimedia Commons（CC BY 3.0 / CC BY-SA 2.0 / 3.0 / 4.0，拍摄者含 Yumeto、Gisling、liuzr99 等）及 Pexels 免费商用实拍空镜，具体署名与许可协议已内嵌于站点终幕版权区及 `public/real_v7/` 清单文件。
2. **古籍舆图与书画纹样**：明代《大岳太和山志》、清代武当舆图与宋代馆藏公版画作均属公有领域（Public Domain）。
3. **3D 材质与天光**：建筑红墙、青石、老木 PBR 贴图与晨昏 HDRI 采自 Poly Haven（100% CC0）。
4. **音频素材**：古琴实录（Wikimedia Commons CC BY-SA 3.0）、晨钟（CC0）及原创程序化声景。
5. **程序与着色器源码**：本项目自研 Three.js 场景脚本、GLSL 着色器与 Canvas 2D 时辰帖绘制引擎代码均属原创工程实现。
