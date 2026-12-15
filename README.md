<div align="center">

# 《青云问道 · 武当》

**一轴青云道，步步见武当。**

基于 **Vite · TypeScript · Three.js WebGL2 · GSAP · Cloudflare Workers** 构建的五幕穿云登高武当数字文旅空间站

[**在线体验 · wudang.baiforge.me**](https://wudang.baiforge.me/) &nbsp;·&nbsp; [备用节点 · wudang.bbroot.com](https://wudang.bbroot.com/) &nbsp;·&nbsp; [渲染与架构详述](./docs/architecture-and-scenes.md)

`WebGL2 实时镜水` · `19 份无损 Meshopt 精模` · `单 AudioContext 五声声景` · `零 unsafe-inline 严格 CSP` · `MIT 源码协议`

</div>

![玄岳镜池 · 第一山门（180M 实时 WebGL2 镜水倒影）](./docs/showcase/banner-xuanyue.webp)

---

## 视觉巡礼

| 第二幕 · 紫霄崇台（780M） | 第四幕 · 天柱金顶破晓（1612M） |
| :---: | :---: |
| ![紫霄崇台 · 皇家道观](./docs/showcase/act2-zixiao.webp) | ![天柱金顶 · 破晓玄武云象](./docs/showcase/act4-jinding.webp) |
| 重檐歇山孔雀蓝琉璃瓦、明代铜香炉青烟、云龙丹陛与可局部细赏的古匾斗拱 | 24K 铜铸鎏金金殿、360° 绝顶大水镜、瑞鹤朝暮与 3D 雕塑玄武云象 |
| **终章 · 武当云海时辰笺** | **3D 文创概念展馆 · 一柱十二梁** |
| ![武当云海时辰笺](./docs/showcase/epilogue-shichen.webp) | ![3D 文创展馆 · 一柱十二梁](./docs/showcase/vitrine-twelve-beams.webp) |
| 111°E 武当真太阳时 × 明《大统历》百刻制，随驻足轨迹定制双面花笺与 9:16 壁纸 | 独立 WebGL2 暗棚转台、360° 实时涂装切换与可一键拆解的五云楼全木榫卯 |

---

## 一、从山门到金顶：五幕穿云体验

沿着一条 `180M → 1612M` 连续海拔轴线，以原生滚动驱动镜头与晨昏光色逐阶登临武当，最终自然汇入终章雅集与线下行前手札：

| 章节与海拔 | 文化意象与核心交互 |
| :--- | :--- |
| **序幕 · 一叶入山**<br>`月夜 → 破晓` | 月夜青铜太极铃开屏，支持「启山问道」与「静默观览」；24 秒无黑边电影序幕经金杏点水折射门洞 60fps 无缝落入玄岳天镜。 |
| **第一幕 · 玄岳镜池 & 太子坡**<br>`180M → 600M` | 叠水天镜实时平面倒影与水波实景显影、孤崖太极宗师云象、九曲红墙对开明窗与可三层拆解的「一柱十二梁」。 |
| **第二幕 · 紫霄皇家崇台**<br>`600M → 780M` | 十四级太极云阶与「太极拨云」交互山门；紫霄宫重檐歇山大殿、明代铜香炉及三处可局部放大的古建细察热区。 |
| **第三幕 · 南岩绝壁与三天门**<br>`1050M → 1440M` | 绝壁悬崖龙头香、崖松青烟与红白鼯鼠着地/滑翔双态生态群落；二十四级穿云石阶依次穿过一天门、二天门、三天门三座明代关隘。 |
| **第四幕 · 天柱金顶破晓**<br>`1440M → 1612M` | 滚动驱动高山大雾渐清与金殿破晓凝形，呈现铜铸鎏金金殿、北方七宿星弧、3D 玄武云象与个性化「星落回眸」记忆幔。 |
| **终章 · 雅集与造物展馆**<br>`180M — 1612M` | 1.2 秒蓄气朱砂落印求取专属「武当云海时辰笺」、34 景实拍透视长卷与海拔梳尺、五件 3D 文创概念展品及五卷线下行前手札。 |

> 完整的逐幕着色器、GLB 模型清单、音频混响与性能优化细节已整理至 **[五幕场景渲染与工程架构详述](./docs/architecture-and-scenes.md)**。

---

## 二、技术亮点与深模块架构

- **单一共享 WebGL2 渲染管线**：电影序幕与五幕 3D 圣境复用同一个 `THREE.WebGLRenderer`，通过预热复用 MSAA Half-Float 帧缓冲实现零闪屏水波落镜，四阶地保持单活平面镜水反射与自适应画质降级（见 [ADR-0001](./docs/adr/0001-shared-webgl-context-and-aperture-crossing.md)）。
- **机械门禁的深模块分层**：`src/packages/*` 由 [`dependency-cruiser`](./.dependency-cruiser.cjs) 强制 11 条单向分层与封装红线——对外仅暴露根入口、零运行时循环依赖、纯数学路由层与渲染解耦、终章与 3D 展馆独立懒加载（见 [src/packages/README.md](./src/packages/README.md)）。
- **全量可复现的资产与烘焙管线**：19 份场景/展馆 `.glb` 模型全部由 [`scripts/`](./scripts/README.md) 中的 Blender 4.2 / Python 脚本生成并经无损 `EXT_meshopt_compression` 压缩，配合离线预烘 WebP PBR 贴图与渐进式程序化兜底（见 [ADR-0002](./docs/adr/0002-progressive-glb-hydration-and-procedural-fallbacks.md) / [ADR-0003](./docs/adr/0003-gpu-vertex-articulation-glb-contract.md) / [ADR-0004](./docs/adr/0004-vite-ts-deep-modules-and-prebaked-pbr.md)）。
- **单一 `AudioContext` 空间声景**：结合山谷/殿宇脉冲混响、十二平均律五声音阶量化 Foley 与按幕自动回收 PCM 缓冲，切幕 0ms 静音隔离。
- **生产级安全与防回归验收**：严格 TypeScript 零 `@ts-ignore`、静态 GLSL NaN/边缘不变量守卫、零 `unsafe-inline` 严格 CSP、Cloudflare Workers Static Assets 自动部署，支持 `prefers-reduced-motion` 与无 WebGL 2D 降级。

```text
├── src/
│   ├── app/                  # 应用编排壳（Store、EventBus、去阻滞预加载、HUD/光标、IBL 与上下文恢复）
│   ├── styles/               # 6 层级联样式表（Vite 内容哈希打包与触控/无障碍自适应）
│   └── packages/             # 深模块领域包（dependency-cruiser 强制单向分层）
│       ├── topography/       # [Layer 0] 纯数学海拔曲线、30 关键帧路由、破晓与星落步态
│       ├── audio/            # [Layer 1] 单 AudioContext 空间声景、五声 Foley 与山林生态
│       ├── shichen/          # [Layer 1/2] 111°E 真太阳时百刻制时辰笺与双面 3D 卡牌
│       ├── water/            # [Layer 2] 四阶地单活镜水、涟漪与实景水影
│       ├── prologue/         # [Layer 2] 24s 电影序幕合成器与水波折射落镜
│       ├── sanctuary/        # [Layer 2] 五幕古建、预烘 PBR、共享明式建筑套件、云象与后处理
│       └── epilogue/         # [Layer 3 · 懒加载] 落印仪式、34 景长卷、行前手札与 3D 文创展馆
├── public/                   # 严格 CSP _headers、品牌 404、字体、19 份 Meshopt GLB 与实拍/音画资产
├── docs/                     # 场景与架构详述、ADR 决策记录、星落回眸验收手册与 README 实景图
├── scripts/                  # PBR 贴图烘焙、R2 镜像同步与离线 Blender / 音频母带脚本
└── tests/                    # 静态契约守卫、产物/Meshopt 完整性、Vitest 单测与 Playwright 严格 CSP E2E
```

### 深入文档索引

| 文档 | 内容说明 |
| :--- | :--- |
| [docs/architecture-and-scenes.md](./docs/architecture-and-scenes.md) | 五幕场景实现细节、着色器/音频策略、完整目录清单与 R2 同步说明 |
| [src/packages/README.md](./src/packages/README.md) | 深模块结构约定与 `dependency-cruiser` 边界规则 |
| [GLOSSARY.md](./GLOSSARY.md) | 全站统一领域词汇表（`routeP`、`atmoP`、Sky-Mirror Terrace 等） |
| [docs/adr/](./docs/adr/) | 4 份核心架构决策记录（ADR-0001 ~ ADR-0004） |
| [docs/summit-memory.md](./docs/summit-memory.md) | 第四幕「星落天镜」站位编排与真机回归检查清单 |
| [scripts/README.md](./scripts/README.md) | 离线 Blender 建模、PBR 烘焙与 EBU-R128 音频母带工具说明 |

---

## 三、本地开发与部署

环境要求：**Node.js >= 22**。

```bash
# 安装依赖
npm install

# 本地开发服务器（Vite HMR，默认 http://127.0.0.1:4173）
npm run dev

# 全套工程门禁（tsc + ESLint + Prettier + dependency-cruiser + Vitest + Vite build）
npm run check

# 真浏览器端到端冒烟（含真实 public/_headers 严格 CSP 与品牌 404 校验）
npm run test:e2e

# 构建并部署至 Cloudflare Workers Static Assets
npm run build && npx wrangler deploy
```

> 离线重烘青石/琉璃瓦 PBR 贴图（`npm run bake:pbr`）及可选 Cloudflare R2 重型资产镜像同步（`npm run r2:sync`）用法见 [docs/architecture-and-scenes.md](./docs/architecture-and-scenes.md)。

---

## 四、开源协议与第三方素材署名

- **适用范围说明**：[LICENSE](./LICENSE) 中的 **MIT License** 仅适用于本仓库原创源码与原创着色器。
- 全部第三方库（Three.js、GSAP）、字体（SIL OFL 1.1 / Arphic Public License）、Wikimedia Commons 署名摄影、武当山官方宣传图库、Poly Haven（CC0）、Kevin MacLeod 配乐（CC BY 4.0）与宋明公版古图均受其各自原协议约束，详见 **[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)**。
