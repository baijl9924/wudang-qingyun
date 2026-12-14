# 《青云问道 · 武当》

> **一轴青云道，步步见武当。**  
> 基于 **Vite + TypeScript + Three.js WebGL2 + GSAP + Cloudflare Workers Static Assets** 构建的五幕穿云登高武当数字文旅空间站。

在线预览：[wudang.baiforge.me](https://wudang.baiforge.me/)（Cloudflare Workers 边缘节点） · [wudang.bbroot.com](https://wudang.bbroot.com/)

---

## 一、全站五幕与文化体验

1. **序幕 · 一叶入山 · 松间破晓（`src/packages/prologue`）**：当前默认主模式为 24.0s 2.35:1 电影级序幕视频（`rift-film-3d`，`prologue-poxiao.mp4/.webm`，四章：`听风 · 月夜青铜太极铃 → 松间 · 孤崖云手接叶 → 回风 · 借月画圆破夜见晓 → 入山 · 一叶点水涟漪镜开玄岳`），搭配月夜青崖开屏主视觉，以 `THREE.VideoTexture` 共享主 WebGL2 上下文与屏幕空间径向水波折射门洞（锚定金杏落水坐标）+ 音量校准交叉淡化 1:1 落入 180M 玄岳叠水天镜；实时 3D `ginkgo-cinema-3d` 与 `anime-cinema-3d` 管线保留作兼容模式（详见 [GLOSSARY.md](./GLOSSARY.md) 与 [ADR-0001](./docs/adr/0001-shared-webgl-context-and-aperture-crossing.md)）。
2. **第一幕 · 玄岳镜池 & 太子坡九曲红墙（`src/packages/water`, `src/packages/sanctuary`）**：四阶地单活 `Reflector` 平面镜水（含软件 WebGL 青岚天光倒影回退 `uReflectorActive`）、第一镜池古画与武当实景光波水影（#33）、太子坡九曲黄河墙对开明窗、55m 弧形木檐弧长 UV 精修与可 3 层错落拆解的「一柱十二梁」（`/models/twelve_beams_baked.glb`）。
3. **第二幕 · 紫霄皇家崇台（`src/packages/sanctuary`）**：十四级太极云阶、可交互「太极拨云」山门、紫霄宫重檐歇山 3D 殿宇与三处细察热区、云龙丹陛与明代铜香炉；并通过共享明代古建复用套件（`/models/ming_arch_kit.glb`，128 KB Meshopt）以 `InstancedMesh` 零额外 Draw Call 升级全站斗拱、鸱吻、莲花望柱、宫灯与浮石云阶，且提前预载并在殿门洞中透显第三幕南岩景深。
4. **第三幕 · 南岩绝壁、红白鼯鼠与明代三天门（`src/packages/sanctuary`）**：
   - 悬崖龙头香与双层青烟、四只红白鼯鼠九态（含隐憩）生态群落（着地四足 `/models/wudang_feishu_ground.glb` 与展翼滑翔 `/models/wudang_feishu.glb` 双模型无缝切换）。
   - 二十四级穿云石阶串联**三座差异化明代关隘**：**一天门**（1334M · 青石券洞古关、径向券石与雉堞女墙）→ **二天门**（1400M · 朱墙三间城阁、暗金格窗、`一斗三升` 斗拱、短臂宫灯与贴壁铜钉门扉）→ **三天门**（1440M · 三层须弥座重檐牌楼城阙、敌台望柱与三道暗金券肋），统一高肩椭圆拱与六面俯倾匾额，经混态几何合批压降 ~65% Draw Call 并与分云幕/穿门晨光防切穿对齐。
5. **第四幕 · 天柱金顶破晓与登顶星落回眸（`src/packages/sanctuary`, `src/packages/topography`）**：72%–96.8%（99% 收束）滚动驱动五段破晓编排（#34）、太和宫铜铸鎏金金殿、连续放样双面翅金顶瑞鹤、北方七宿与玄武云象凝形；85.5%–99.0% 帧率无关（10–120fps）登顶星落回眸（#32），含 44m 视差星渊、双曲面水丝记忆幔、3D 十二梁/孤崖宗师/太极八卦虚影与冰青水雾灵鼯，与终句同步显露太极落印并由原生滚动驱动云幕渐切步入终章。
6. **终章雅集与 3D 文创展馆（`src/packages/epilogue`, `src/packages/shichen` · 懒加载独立分包）**：
   - 1.2s 蓄气朱砂落印仪式与 **111°E 武当真太阳时 × 明《大统历》百刻制**「武当云海时辰笺」（360° 盘玩、双面明信片与 9:16 锁屏壁纸导出）。
   - 三十四景实拍 3D 透视长卷与海拔梳尺（含懒加载展卷占位与点击队列防丢点）、五卷行旅手札、五件 3D 武当文创概念展馆（独立懒挂载 WebGL2 暗棚转台）。
7. **单一 `AudioContext` 五幕空间声景与全端适配（`src/packages/audio`, `src/styles/`）**：3.2s 山谷/殿宇脉冲混响、十二平均律五声音阶量化、全站 0ms 静音切幕隔离（#22），按幕区间自动淘汰远距离长配乐 PCM 缓冲控峰内存；触屏端自动适配 ≥44px 热区与手势文案、隐藏键盘快捷键提示，并支持 `prefers-reduced-motion` 与无 WebGL 2D 降级。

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
│       ├── prologue/                 # [Layer 2 序幕] 24s 电影级松间破晓序幕（rift-film-3d 主模式，水波门洞接轨 180M + ginkgo-cinema-3d / anime-cinema-3d 兼容）与 LiveCutPort
│       ├── sanctuary/                # [Layer 2 五幕圣境] 预烘 PBR、ming-arch-kit、混态合批、红墙十二梁、紫霄、南岩、差异化三天门、金顶、recall.ts、postfx.ts
│       └── epilogue/                 # [Layer 3 懒加载] 蓄气落印、34 景透视画廊、5 卷手札、5 件 3D 文创展馆
├── public/
│   ├── _headers                      # /assets/* 1 年 immutable 缓存 + 零 unsafe-inline 严格 CSP
│   ├── 404.html / 404.css            # 严格 CSP 合规的品牌定制 404 引导页
│   ├── data/                         # wudang-figurines.json, wudang-routes.json
│   ├── fonts/                        # Noto Serif CJK SC (OFL 1.1) & AR PL UKai CN (Arphic)
│   ├── models/                       # 全量无损 Meshopt GLB（遵循 ADR-0003 保护 float32 顶点/骨骼，含 ming_arch_kit.glb、双态飞鼠与文创展馆）
│   ├── pbr/baked/                    # 7 张离线预烘青石/孔雀蓝/翠绿琉璃瓦 384×384 WebP（134 KB）
│   └── real_v7/ real_v3/ gallery_real/ soundtrack/ opening_candidates/
├── scripts/                          # bake_pbr_textures.mjs、sync_r2_assets.mjs（可选 R2 资产镜像同步）及离线 Python/Blender 烘焙脚本
├── tests/                            # 静态契约守卫、产物/Meshopt 完整性与 Playwright 严格 CSP 端到端验收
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
