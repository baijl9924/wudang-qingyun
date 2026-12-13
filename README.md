# 《青云问道 · 武当》

> **一轴青云道，步步见武当。**  
> 基于 **Vite + TypeScript + Three.js WebGL2 + GSAP + Cloudflare Workers Static Assets** 构建的五幕穿云登高武当数字文旅空间站。

在线预览：[wudang.bbroot.com](https://wudang.bbroot.com/)

---

## 一、全站五幕与文化体验

1. **序幕 · 一息入山（`src/packages/prologue`）**：五镜头动漫影院（2 镜头国风动漫原画 + Cut-3 紫霄崇台 / Cut-4 玄武金顶 / Cut-5 玄岳门 3 镜头实景 3D 航拍），共享主 WebGL2 上下文与单一 `AudioContext`，经「玄岳门洞水墨穿景（Aperture Crossing）」1:1 无缝落入第一幕。
2. **第一幕 · 玄岳镜池 & 太子坡九曲红墙（`src/packages/water`, `src/packages/sanctuary`）**：四阶地单活 `Reflector` 平面镜水、第一镜池古画与武当实景光波水影（#33）、太子坡九曲黄河墙对开明窗与可 3 层错落拆解的「一柱十二梁」（`/models/twelve_beams_baked.glb`）。
3. **第二幕 · 紫霄皇家崇台（`src/packages/sanctuary`）**：十四级太极云阶、可交互「太极拨云」山门、紫霄宫重檐歇山 3D 殿宇与三处细察热区、云龙丹陛与明代铜香炉。
4. **第三幕 · 南岩绝壁与红白鼯鼠（`src/packages/sanctuary`）**：悬崖龙头香与双层青烟、四只红白鼯鼠八态（含隐憩）生态群落、一/二/三天门二十四级穿云石阶。
5. **第四幕 · 天柱金顶破晓与登顶星落回眸（`src/packages/sanctuary`, `src/packages/topography`）**：72%–96.8%（99% 收束）滚动驱动五段破晓编排（#34）、太和宫铜铸鎏金金殿、北方七宿与玄武云象凝形；85.5%–99.0% 帧率无关（10–120fps）登顶星落回眸（#32），含 44m 视差星渊、双曲面水丝记忆幔、3D 十二梁/孤崖宗师/太极八卦虚影与冰青水雾灵鼯，并以双向重阻尼推幕无缝衔接终章。
6. **终章雅集与 3D 文创展馆（`src/packages/epilogue`, `src/packages/shichen` · 懒加载独立分包）**：
   - 1.2s 蓄气朱砂落印仪式与 **111°E 武当真太阳时 × 明《大统历》百刻制**「武当云海时辰笺」（360° 盘玩、双面明信片与 9:16 锁屏壁纸导出）。
   - 三十四景实拍 3D 透视长卷与海拔梳尺、五卷行旅手札、五件 3D 武当文创概念展馆（独立懒挂载 WebGL2 暗棚转台）。
7. **单一 `AudioContext` 五幕空间声景（`src/packages/audio`）**：3.2s 山谷/殿宇脉冲混响、十二平均律五声音阶量化、全站 0ms 静音切幕隔离（#22）。

---

## 二、深模块目录架构（`dependency-cruiser` 强制门禁）

每个 `src/packages/<domain>/` 均为**深模块**：对外仅暴露包根入口文件（`index.ts` 及少量聚焦次入口），内部实现藏于私有 `lib/`，测试位于 `tests/` 且只能跨公开入口调用，并强制单向分层与零循环依赖。详见 [src/packages/README.md](./src/packages/README.md)、[GLOSSARY.md](./GLOSSARY.md) 与 [docs/adr/](./docs/adr/)。

```text
├── index.html                        # Vite 应用入口（零 importmap、零 ?v=、零内联 style=）
├── src/
│   ├── styles/                       # 6 层级联样式表（Vite 打包 + 内容哈希）
│   ├── app/                          # 应用编排壳：AppStore、Typed EventBus、去阻滞预加载、HUD/光标、IBL/恢复
│   └── packages/
│       ├── topography/               # [Layer 0 纯数学] 30 关键帧路由、阶地边界、#34 破晓曲线、#32 登顶步态
│       ├── audio/                    # [Layer 1 声景] 单 AudioContext 空间混音、五声 Foley 与山林生态
│       ├── shichen/                  # [Layer 1/2 时辰笺] 111°E 真太阳时百刻制、命定典藏、双面画布与 mesh3d.ts
│       ├── water/                    # [Layer 2 镜水] 4 阶地单活 Reflector、FFT 涟漪、#33 实景水影
│       ├── prologue/                 # [Layer 2 序幕] 一息入山 5 镜头影院、Cut-3 LiveCutPort、门洞穿景
│       ├── sanctuary/                # [Layer 2 五幕圣境] 预烘 PBR、红墙十二梁、紫霄、南岩、金顶、recall.ts、postfx.ts
│       └── epilogue/                 # [Layer 3 懒加载] 蓄气落印、34 景透视画廊、5 卷手札、5 件 3D 文创展馆
├── public/
│   ├── _headers                      # /assets/* 1 年 immutable 缓存 + 零 unsafe-inline 严格 CSP
│   ├── data/                         # wudang-figurines.json, wudang-routes.json
│   ├── fonts/                        # Noto Serif CJK SC (OFL 1.1) & AR PL UKai CN (Arphic)
│   ├── models/                       # 13 枚场景/展馆 Meshopt GLB（含 twelve_beams_baked.glb、wudang_feishu_ground.glb）
│   ├── pbr/baked/                    # 7 张离线预烘青石/孔雀蓝/翠绿琉璃瓦 384×384 WebP（134 KB）
│   └── real_v7/ real_v3/ gallery_real/ soundtrack/ opening_candidates/
├── scripts/                          # bake_pbr_textures.mjs + 21 个离线 Python/Blender 资产烘焙与媒体处理脚本
├── tests/                            # 静态契约守卫、产物完整性与 Playwright 真浏览器端到端验收
└── wrangler.jsonc                    # Cloudflare Workers Static Assets (./dist)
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

# 真浏览器端到端冒烟（含真实 public/_headers 严格 CSP 校验）
npm run test:e2e

# 一键部署至 Cloudflare Workers Static Assets
npm run build && npx wrangler deploy
```

---

## 四、开源协议与第三方素材署名

- 本仓库原创源码与原创着色器采用 **MIT License**（见 [LICENSE](./LICENSE)）。
- 全部第三方库（Three.js、GSAP）、字体（SIL OFL 1.1 / Arphic Public License）、Wikimedia Commons 署名摄影、武当山官方宣传图库、Poly Haven（CC0）、Kevin MacLeod 配乐（CC BY 4.0）与宋明公版古图的详细版权及署名核对清单见 **[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)**。
