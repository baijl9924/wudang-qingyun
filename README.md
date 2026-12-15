# 《青云问道 · 武当》

> **一轴青云道，步步见武当。**  
> 基于 **Vite + TypeScript + Three.js WebGL2 + GSAP + Cloudflare Workers Static Assets** 构建的五幕穿云登高武当数字文旅空间站。

在线预览：[wudang.baiforge.me](https://wudang.baiforge.me/)（Cloudflare Workers 边缘节点） · [wudang.bbroot.com](https://wudang.bbroot.com/)

---

## 一、全站五幕与文化体验

1. **开屏与序幕 · 一叶入山 · 松间破晓（`src/packages/prologue`）**：
   - 开屏主视觉采用月夜青铜太极铃循环影像（`hero-bell-loop.mp4/.webm`）与明式黑漆朱印「启山问道」入口铭牌（另提供「静默观览」静音入山）。
   - 默认主模式为 24.0s 2.35:1 电影级序幕（`rift-film-3d`，`prologue-poxiao.mp4/.webm`，四章：`听风 · 月夜青铜太极铃 → 松间 · 孤崖云手接叶 → 回风 · 借月画圆破夜见晓 → 入山 · 一叶点水涟漪镜开玄岳`），采用**无黑边水墨羽化画幅 + 极简静谧 HUD**，以 `THREE.VideoTexture` 共享主 WebGL2 上下文、专用精简 `riftFragmentShader`、单槽 4× MSAA Half-Float Target 复用、按幕分层预载与线性 HDR 异步着色器/纹理预热，通过屏幕空间径向水波折射门洞（锚定金杏落水坐标）+ 音量校准交叉淡化 60fps 顺滑落入 180M 玄岳叠水天镜；实时 3D `ginkgo-cinema-3d` 与 `anime-cinema-3d` 保留作兼容模式（详见 [GLOSSARY.md](./GLOSSARY.md) 与 [ADR-0001](./docs/adr/0001-shared-webgl-context-and-aperture-crossing.md)）。
2. **第一幕 · 玄岳镜池 & 太子坡九曲红墙（`src/packages/water`, `src/packages/sanctuary`）**：四阶地单活 `Reflector` 平面镜水（含软件 WebGL `256px` 反射上限与青岚天光倒影回退 `uReflectorActive`）、第一镜池古画与武当实景光波水影（#33）、孤崖太极宗师云象与峡谷远崖构图、太子坡九曲黄河墙对开明窗、Blender 精模上阁（`/models/taizipo_upper_hall.glb`）、55m 弧形木檐弧长 UV 精修与可 3 层错落拆解的「一柱十二梁」（`/models/twelve_beams_baked.glb`）。
3. **第二幕 · 紫霄皇家崇台（`src/packages/sanctuary`）**：十四级太极云阶、可交互「太极拨云」山门与 Blender 重檐门冠（`/models/zixiao_gatehouse_crown.glb`）、紫霄宫重檐歇山 3D 大殿（`/models/zixiao_main_hall.glb`）、明代铜香炉（`/models/zixiao_censer.glb`）、三处细察热区（含完整 GPU 析构与交互清理）与展旗崖屿（`/models/zixiao_cliff_island.glb`，`camZ < -16` 按需显隐避免序幕落地编着色器）；共享明代古建复用套件（`/models/ming_arch_kit.glb`，127 KB Meshopt）以 `InstancedMesh` 零额外 Draw Call 升级全站斗拱、鸱吻、莲花望柱、宫灯与浮石云阶，且提前预载并在殿门洞中透显第三幕南岩景深。
4. **第三幕 · 南岩绝壁、红白鼯鼠与明代三天门（`src/packages/sanctuary`）**：
   - Blender 精模悬崖龙头香（`/models/nanyan_dragon_incense.glb`）、绝壁崖松（`/models/nanyan_cliff_pine.glb`）与双层青烟；四只红白鼯鼠九态（含隐憩）生态群落（着地四足 `/models/wudang_feishu_ground.glb` 与展翼滑翔 `/models/wudang_feishu.glb` 双模型无缝切换）。
   - 二十四级穿云石阶串联**三座差异化明代关隘**，全面换装 Blender 凹曲明式歇山屋顶（`/models/ming_xieshan_roof.glb`）：**一天门**（1334M · 青石券洞古关、径向券石与雉堞女墙）→ **二天门**（1400M · 朱墙三间城阁、暗金格窗、`一斗三升` 斗拱、短臂宫灯与贴壁铜钉门扉）→ **三天门**（1440M · 重檐歇山御阙、`5.36m × 3.75m` 完整直立青石门框 + 31 块顺滑径向券石 + 平石踏步过渡），统一六面俯倾匾额并经混态几何合批压降 ~65% Draw Call。
5. **第四幕 · 天柱金顶破晓与登顶星落回眸（`src/packages/sanctuary`, `src/packages/topography`）**：
   - 72%–96.8%（99% 收束）滚动驱动五段破晓编排（#34）：过二天门后无缝起势的**全局单调青蓝高山大雾**（三天门外望门内即笼罩深岚，步入后围栏、宫灯、水面与金殿一体由浓渐清，无贴水硬截断线与白纸漂白），破晓时反转为 24K 铜铸鎏金金殿（`/models/tianzhu_golden_hall.glb`，含白玉云龙丹陛与殿内烛照真武造像）、无缝 360° 大水镜、双侧武当朝暮实拍画卷、连续放样双面翅金顶瑞鹤、北方七宿星弧与 3D 雕塑玄武云象（`/models/wudang_xuanwu.glb`）。
   - 85.5%–99.0% 帧率无关（10–120fps）登顶星落回眸（#32），含 44m 视差星渊、双曲面水丝记忆幔、3D 十二梁/孤崖宗师/太极八卦虚影与冰青水雾灵鼯，与终句同步显露太极落印并由原生滚动驱动云幕渐切步入终章。
6. **终章雅集与 3D 文创展馆（`src/packages/epilogue`, `src/packages/shichen` · 懒加载独立分包）**：
   - 1.2s 蓄气朱砂落印仪式与 **111°E 武当真太阳时 × 明《大统历》百刻制**「武当云海时辰笺」（360° 盘玩、双面明信片与 9:16 锁屏壁纸导出，配图重试自动保留预览监听回调）。
   - 三十四景实拍 3D 透视长卷与海拔梳尺（按 `pointerId` 锁定单指拖拽防多触点劫持、含懒加载展卷占位与点击队列防丢点）、五卷行旅手札、重塑后的 3D 文创概念展馆（独立懒挂载 WebGL2 暗棚转台与五件精模展品，含 `/models/vitrine_feishu_stand.glb` 等）。
7. **极简天色自适应 HUD、单一 `AudioContext` 空间声景与全端稳健性（`src/packages/audio`, `src/app/`, `src/styles/`）**：
   - 极简顶栏（SVG 声波/静音图标 + 状态点、巡游静置 2.8s 自动柔隐、第四幕深蓝天幕 `body.sky-dark` 自适应、「重温序幕」收纳至终章页脚）与透明无底斑海拔标尺，全面移除实时画布上层 `backdrop-filter` 回读开销。
   - 3.2s 山谷/殿宇脉冲混响、十二平均律五声音阶量化、全站 0ms 静音切幕隔离（#22），建图异常自动关闭孤儿 `AudioContext` 防耗尽上限，按幕自动淘汰远距离配乐 PCM 缓冲。
   - 自适应画质降级 DPR 严格钳制在 `maxDpr` 内、滚轮跨模式归一化、全端 `≥44px` 触控热区与手势文案、`prefers-reduced-motion` 及无 WebGL 2D 降级。

---

## 二、深模块目录架构（`dependency-cruiser` 强制门禁）

每个 `src/packages/<domain>/` 均为**深模块**：对外仅暴露包根入口文件（`index.ts` 及少量聚焦次入口），内部实现藏于私有 `lib/`，测试位于 `tests/` 且只能跨公开入口调用，并强制单向分层与零循环依赖。详见 [src/packages/README.md](./src/packages/README.md)、[GLOSSARY.md](./GLOSSARY.md) 与 [docs/adr/](./docs/adr/)。

```text
├── .github/workflows/ci.yml          # Ubuntu + Windows 双端 CI（typecheck / lint / depcruise / vitest / build）
├── index.html                        # Vite 应用入口（零 importmap、零 ?v=、零内联 style=、主字体预载）
├── src/
│   ├── styles/                       # 6 层级联样式表（Vite 打包 + 内容哈希 + 触控/无障碍自适应）
│   ├── app/                          # 应用编排壳：AppStore、Typed EventBus、去阻滞预加载、HUD/光标、IBL/恢复
│   └── packages/
│       ├── topography/               # [Layer 0 纯数学] 30 关键帧路由、阶地边界、#34 破晓曲线、#32 登顶步态
│       ├── audio/                    # [Layer 1 声景] 单 AudioContext 空间混音、五声 Foley 与山林生态
│       ├── shichen/                  # [Layer 1/2 时辰笺] 111°E 真太阳时百刻制、命定典藏、双面画布与 mesh3d.ts
│       ├── water/                    # [Layer 2 镜水] 4 阶地单活 Reflector、FFT 涟漪、#33 实景水影与软渲染回退
│       ├── prologue/                 # [Layer 2 序幕] 24s 无黑边水墨羽化电影序幕（rift-film-3d 主模式 + 精简着色器/单槽 MSAA 复用 + 兼容管线）与 LiveCutPort
│       ├── sanctuary/                # [Layer 2 五幕圣境] 预烘 PBR、ming-arch-kit、混态合批、红墙十二梁、紫霄、南岩龙头香、明式重檐三天门、金顶、recall.ts、postfx.ts
│       └── epilogue/                 # [Layer 3 懒加载] 蓄气落印、34 景透视画廊、5 卷手札、5 件 3D 文创展馆
├── public/
│   ├── _headers                      # /assets/* 1 年 immutable、/models/* 1 小时 revalidate + 零 unsafe-inline 严格 CSP
│   ├── 404.html / 404.css            # 严格 CSP 合规的品牌定制 404 引导页
│   ├── data/                         # wudang-figurines.json, wudang-routes.json
│   ├── fonts/                        # Noto Serif CJK SC (OFL 1.1) & AR PL UKai CN (Arphic)
│   ├── models/                       # 19 份全量无损 Meshopt GLB（遵循 ADR-0003，含全幕古建、ming_arch_kit、双态飞鼠与 5 件文创展品）
│   ├── pbr/baked/                    # 13 张预烘 PBR WebP 贴图（青石/琉璃瓦 7 张由 bake_pbr_textures.mjs 生成 + 灰泥/栏板/和玺彩画 6 张）
│   └── real_v7/ real_v3/ gallery_real/ soundtrack/ opening_candidates/
├── scripts/                          # bake_pbr_textures.mjs、sync_r2_assets.mjs（含参数/空集/单文件容错守卫）及离线 Python/Blender 烘焙脚本
├── tests/                            # 静态契约守卫、产物/Meshopt 完整性、15 组 143 项 Vitest 单测与 Playwright 严格 CSP 端到端验收
└── wrangler.jsonc                    # Cloudflare Workers Static Assets (./dist, not_found_handling: 404-page, logs & traces；亦支持 Nginx 静态托管)
```

---

## 三、开发、验收与部署

```bash
# 安装依赖（Node >= 22）
npm install

# 本地开发服务器（Vite HMR）
npm run dev

# 离线重烘青石/琉璃瓦 7 张 WebP PBR 贴图
npm run bake:pbr

# 全套工程门禁：tsc --noEmit + ESLint + Prettier + dependency-cruiser + Vitest + Vite build
npm run check

# 真浏览器端到端冒烟（含真实 public/_headers 严格 CSP 与品牌 404 校验）
npm run test:e2e

# 一键部署至 Cloudflare Workers Static Assets
npm run build && npx wrangler deploy

# （可选）将重型媒体资产（GLB / MP3 / MP4 / WebM / HDR）镜像同步至 Cloudflare R2
# 说明：线上默认全部走同源 Cloudflare Workers Static Assets（./dist + 'self' CSP）；
# 仅上传 R2 不会自动改写前端资源路径，如需由 R2 承接流量需另行配置边缘路由/Worker 绑定（跨域时同步放开 CSP）
# 需预先导出 R2_ENDPOINT、R2_ACCESS_KEY_ID、R2_SECRET_ACCESS_KEY（可选 R2_BUCKET）
npm run r2:sync -- --dry-run
npm run r2:sync
```

---

## 四、开源协议与第三方素材署名

- **适用范围说明**：[LICENSE](./LICENSE) 中的 **MIT License** 仅适用于本仓库原创源码与原创着色器。
- 全部第三方库（Three.js、GSAP）、字体（SIL OFL 1.1 / Arphic Public License）、Wikimedia Commons 署名摄影、武当山官方宣传图库、Poly Haven（CC0）、Kevin MacLeod 配乐（CC BY 4.0）与宋明公版古图均受其各自原协议约束，详见 **[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)**。
