# 《青云问道 · 武当》双巨石文件模块化重构设计（方案 A）

**日期**：2026-12-10  
**适用基线**：`feat/visual-perfection-pbr-architecture` (`a9d083d`)  
**约束基调**：零构建工具、零 `node_modules`、原生浏览器 ESM + CSS、严格行为与视觉 100% 等价

---

## 1. 背景与目标

当前仓库总计 15,833 行代码，其中两个核心入口文件体量失衡，成为后续维护、代码审查与多人/多 Agent 协作的主要摩擦点：

- `web/v7-opening.html`：**2,971 行**（98 KB），其中 2,536 行为内联 `<style>`，HTML 正文仅 ~410 行。
- `web/js/v7-opening.js`：**5,590 行**（237 KB），把场景常量、相机路线、水镜着色器、PBR 建筑材质、一二重云台建筑、远山松云、13 幅画窗与「一柱十二梁」GLB、后期处理、声景接线、滚动/序幕状态机、赏画交互、HUD 与主渲染循环耦合在同一作用域。

### 核心目标
1. 将 `web/v7-opening.html` 瘦身至 **~435 行**，把内联 CSS 按职责无损拆入 `web/css/`（严格保持原样式层叠顺序）。
2. 将 `web/js/v7-opening.js` 瘦身至 **~750–850 行**（纯编排与主循环入口），把 8 个高内聚子域拆到 `web/js/opening/`，所有新增 JS 模块严格控制在 **300–900 行**，依赖关系构成严格无环图（DAG）。
3. 保持 **100% 行为与渲染等价**：0 控制台报错、0 未捕获异常、0 HTTP ≥ 400、0 WebGL 纹理/阴影告警、桌面 `1440×900` 与移动 `390×844` 视觉布局与交互体验零回退。

### 非目标（Non-Goals）
- **不引入** Vite / Rollup / Webpack / TypeScript 等任何构建链。
- **不改动**已结构清晰的外围模块：`web/js/v7-acts34.js`、`web/js/v7-shichen-card.js`、`web/js/v7-epilogue.js`、`web/js/v7-interlude.js`、`web/js/v7-audio-engine.js`。
- **不降级**实时阴影（`PCFShadowMap`）、Poly Haven 双 HDRI、4× MSAA 或阶梯双 `Reflector` 过渡画质。
- **不修改**任何文案、文保史实数据、音频轨道或版权署名。

---

## 2. 方案对比与选定结论

| 方案 | 做法 | 取舍与结论 |
|---|---|---|
| **方案 A（选定）** | 仅拆 `v7-opening.html`（→ 3 份 CSS）与 `v7-opening.js`（→ 编排入口 + `web/js/opening/` 8 份原生 ESM） | 精准消除 85% 以上的单文件维护痛点；全部 JS 单文件严格控制在 `300–900` 行内，同时兼顾 `:8088` HTTP/1.1 首屏请求数与零构建特色。 |
| 方案 B（未选） | 在方案 A 基础上连拆 `v7-acts34.js` 与 `v7-shichen-card.js` | 改动面翻倍且 ESM 模块瀑布增至 ~20 个，对纯 HTTP/1.1 站点首屏不利。 |
| 方案 C（未选） | 引入 Vite 等打包工具 | 破坏「零依赖、零构建、`dev_server.mjs` 开箱即跑」的工程形态。 |

---

## 3. 目标目录结构与模块职责

### 3.1 HTML 与 CSS 拆解（`web/css/`）

新增软链接 `public/css -> ../web/css`，并在 `scripts/dev_server.mjs` 中补齐 `/css/* -> web/css/*` 路由（与现有 `/js/*`、`/data/*` 完全对称）。`web/v7-opening.html` 按**完全一致的原源码顺序**通过 `<link rel="stylesheet">` 引入 3 份样式表，确保 CSS 层叠优先级 100% 等价：

1. `web/css/base-hud.css`（~780 行，对应原 L24–L797）
   - `@font-face`（`WudangSerif` / `WudangKai`）、`:root` 东方四色变量、基础重置、`#gl-stage` / `#openingTrack`、四层玄岳门视差、Hero 标题与预加载器、顶栏 `.top-bar`、右侧海拔标尺 `.alt-ruler`、左下角幕次字幕 `.stage-caption`、底部滚动提示 `.scroll-cue`。
2. `web/css/inspect-stage.css`（~420 行，对应原 L798–L1216）
   - 赏画暗幕舞台 `.inspect-stage` / `.inspect-left` / `.inspect-right` / `.inspect-controls`、3D 空间浮标 `.fl-tag`、桌面端太极八卦自定义光标 `.bagua-cursor`。
3. `web/css/epilogue-shichen.css`（~1,340 行，对应原 L1217–L2558）
   - 第四幕长按太极落印触发器 `.shichen-trigger`、双面明信片 3D 弹窗 `.shichen-modal`、第五幕墨黛暗幕实拍透视长卷与 1px 细线行旅志 `#epilogueSection`、及文末全部 `@media (max-width: 820px / 640px)` 响应式覆盖规则。

### 3.2 `v7-opening.js` 拆解（`web/js/opening/`）

严格无环依赖图（全部子模块仅向 `three`、`gsap`、`v7-audio-engine.js` 或 `opening/scene-data.js` 单向依赖，绝不反向 import `v7-opening.js`）：

```
v7-opening.js (编排入口 ~750–850 行)
  ├── opening/scene-data.js           (~310 行 · 纯数据常量 + 曲线方程 + sampleRoute)
  ├── opening/materials.js            (~580 行 · 程序化青石/琉璃瓦贴图 + PBR/建筑着色器 + 飞檐几何 + 天穹灯光)
  ├── opening/mirror-water.js         (~470 行 · 四重 FFT/Vogel Reflector 水镜 + 点水微澜/飞珠粒子)
  ├── opening/terrace-architecture.js (~890 行 · 第一重九曲红墙/漏窗/InstancedMesh左廊 + 太极云桥 + 第二重紫霄门/紫霄宫/天窗)
  ├── opening/environment.js          (~590 行 · 三层叠嶂远山 + 近崖 + 落叶 + 浮尘 + 云片 + 3D 空间书画光帘)
  ├── opening/windows-and-beams.js    (~470 行 · 13 幅画窗 GLSL 宣纸显墨 + 一柱十二梁纯木 GLB 与拆解)
  ├── opening/hud-and-inspect.js      (~600 行 · 赏画舞台 DOM 与入画控制器 + 3D 浮标投影 + 海拔标尺/字幕唤醒 + 八卦光标)
  └── opening/scroll-and-portal.js    (~680 行 · 单源滚动/滚轮/触摸/键盘引擎 + 序幕缩放转场 + 终章联动 + 行为统计)
```

> **设计裁定说明（由工程侧拍板，供审阅确认）**：为保证所有 JS 模块严格落在 `300–900` 行内而不牺牲 HTTP/1.1 精简度，将原 `terrace-architecture` 中的「3D 空间光帘」归入大气视觉层 `environment.js`（~590 行），并将「单源滚动 + 序幕转场 + 终章切换」独立为 `scroll-and-portal.js`（~680 行），使 `v7-opening.js` 稳定收束至 ~750–850 行、`terrace-architecture.js` 收束至 ~890 行。

各模块精确边界与接口契约：

| 模块 | 输入（构造参数） | 输出（返回值 / 导出） |
|---|---|---|
| `opening/scene-data.js` | 无（纯静态导出；`sampleRoute(p, THREE)` 为纯函数） | `TERRACE1_Y..4_Y`, `STAIR_Z0/Z1`, `redWallCenterX/InnerX/RotY`, `WINDOWS`, `DRAGON_INFO`, `GOLDEN_HALL_INFO`, `TWELVE_BEAMS_INFO`, `CAMERA_ROUTE`, `STAGES`, `sampleRoute` |
| `opening/materials.js` | `{ scene, loadTex, fogAct1, maxAniso }` | `tileMaps`, `bluestoneMaps`, `MAX_SPOTS`, `spotPosArr/SizeArr/LiftArr`, `curSunDir/Color`, `archMats`, `redWallMat/slateWallMat/basaltWallMat/stoneMat/copingMat/glazedTileMat/eaveSoffitMat/glazedEaveMats/bronzeMat/timberMat/redPillarMat/lampGlowMat`, `hemiLight/dirLight/artifactSpot`, `cloudPuffTexs`, `cloudSeaRealTex`, `skyDomeMat`, `skyDome`, `makeMingCurvedEaveGeo`, `addCurvedArchRoof` |
| `opening/mirror-water.js` | `{ scene, loadTex, isMobile, fogAct1, terraceY, playWaterDropChime }` | `mirrorTerrace1..4`, `mirrorTerraces`, `hitPlanes`, `waterClickRings`, `waterSplashMat`, `getActiveTerraceIdx`, `getActiveMirrorByIdx`, `setActiveTerrace`, `triggerRipple`, `spawnWaterClickFX`, `updateWaterFX(simTime)` |
| `opening/terrace-architecture.js` | `{ scene, loadTex, materials, data }` | `floatingSteps`, `underCloudMat`, `underClouds`, `taijiArrayMat`, `taijiBridgeArray`, `archHaloMesh`, `cascadeMat`, `archPortalMat`, `archPortalMesh`, `skylightCloudMat`, `zixiaoCloudCanopy`, `sunbeamMat`, `beamConfigs` |
| `opening/environment.js` | `{ scene, fogAct1, cloudPuffTexs }` | `mountainRingEntries`, `mountainMats`, `nearCliffMat`, `floatingLeaves`, `moteMat`, `mistMotes`, `cloudSheets`, `curtainEntries`, `curtainWordGate`, `update3DLightCurtains` |
| `opening/windows-and-beams.js` | `{ scene, loadTex, loadMgr, materials, data, spotPosArr, spotSizeArr }` | `interactables`, `windowEntries`, `artifactGroup`, `plinthRing`, `beamsCore`, `fallbackBeamsGroup`, `twelveBeams`, `glbMovables`, `isBeamsGlbLoaded`, `artifactHit` |
| `opening/hud-and-inspect.js` | `{ camera, renderer, windows, acts34, artifactGroup, windowEntries, wudangAudio, stateBridge }` | `hoverPill`, `hoverTitle`, `hoverSub`, `inspectStage`, `insPrevBtn`, `insNextBtn`, `insRepaintBtn`, `insExplodeBtn`, `floatLabelsEl`, `gateLayer`, `gateArchWrap`, `gatePeaks`, `gateCloudBand`, `altRulerEl`, `stageCaption`, `scrollCue`, `wakeAltRuler`, `wakeStageCaption`, `populateInspectStage`, `inspectWindow`, `inspectArtifact`, `inspectDragon`, `inspectGoldenHall`, `closeDrawer`, `clear3DHoverChrome`, `updateFloatingArtworkLabels`, `updateBaguaCursor`, `setBaguaVisible`, `getActiveStageIdx`, `updateStageUI` |
| `opening/scroll-and-portal.js` | `{ gsap, ScrollTrigger, THREE, camera, stageEl, prefersReduced, heroVeilEl, entryMistVeilEl, portalFlashVeilEl, replayIntroBtn, hud, mirrorWater, acts34, audioHooks, renderOne3DFrame, completeHeroPreloader, createWudangInterlude, initV7Epilogue }` | 共享运行时状态访问器 `state`（`entered`, `targetP`, `currentP`, `prevP`, `inspecting`, `portalZooming`, `interludeActive`, `glPaused`, `epiloguePaused`, `inEpilogue`, `preferredSound`, `dwellByWindow`, `dwellByStage`, `mouseNdc`, `mouseSmooth`, `cursorWorld`, `camCurPos`, `camCurLook`）、`epilogue`、`interlude`、`syncWindowScroll`、`syncEpilogueScrollState`、`scrollToProgress`、`scrollToEpilogue`、`restore3DFromEpilogue`、`reveal3DTerrace1`、`startPortalToInterlude`、`replayInterlude`、`enterExperience`、`cancelEntryGlide`、`cancelScrollTween`、`getTrackMaxScroll`、`getBehaviorStats` |
| `v7-opening.js`（编排入口） | DOM + Three.js + GSAP + 上述 8 模块 + `v7-acts34` / `v7-audio-engine` / `v7-interlude` / `v7-epilogue` | 渲染器/HDRI IBL/预加载器/4× MSAA 后期、声景按钮接线、指针射线点水与入画绑定、主 `setAnimationLoop`、`pagehide` 全量显存释放 |

---

## 4. 关键工程不变量与风险防线

1. **零循环依赖**：`opening/*.js` 之间仅允许导入 `three` 与 `opening/scene-data.js`，严禁任何模块反向导入 `v7-opening.js`。
2. **缓存刷新与传输压缩**：所有新增 CSS 链接与 ESM 导入统一带 `?v=` 参数；生产环境由同机 Nginx（`/etc/nginx/sites-available/wudang-shinuang`，直接映射 `root /home/ai-hacks/wudang-shinuang/public;` 且已配置 `gzip_types ... text/css text/javascript ...` 与软链接跟随）提供 `200 + Content-Encoding: gzip`，本地开发服务器 `scripts/dev_server.mjs` 仅补齐 `/css/* -> web/css/*` 路由返回 HTTP 200（无需额外实现 `zlib` 压缩）。
3. **软链接完整性**：`public/css -> ../web/css` 以 Git 模式 `120000` 提交，与 `public/js`、`public/data` 保持一致；同时 `scripts/dev_server.mjs` 支持 Windows 无软链接直读 `web/css/`。
4. **渲染与交互零回退**：
   - `makeArchitecturalMat` 的 `spotPosArr` / `spotSizeArr` / `spotLiftArr` 共享同一 `Float32Array` 引用，确保 `windows-and-beams.js` 填充后着色器实时生效。
   - `pagehide` 释放逻辑完整覆盖从子模块返回的 `tileMaps`、`bluestoneMaps`、`composerTarget`、`composer`、`pmremGen`、HDRI 贴图及场景遍历释放。
   - 保持现有单源滚动引擎、低帧率预加载保护、赏画顶栏 `z-index: 54`、移动端 `390×844` 零重叠与单 `AudioContext` 不变。

---

## 5. 验证验收标准

每次任务完成后跑 `node --check web/js/*.js web/js/opening/*.js scripts/dev_server.mjs`；全部拆解完成后在公网 `http://45.207.221.151:8088/` 执行无头 Chromium 端到端回归：
- `consoleErrors === 0`、`exceptions === 0`、`httpErrors === 0`、`textureWarnings === 0`、`pcfSoftWarnings === 0`；
- 公网 Nginx（同机直挂 `/home/ai-hacks/wudang-shinuang/public`）上 3 份 CSS + 9 份（入口 + 8 子模块）JS 全部 HTTP 200 且 `Content-Encoding: gzip`；
- 桌面 `1440×900`（首屏、Act 1 柱廊、赏画态、滚轮与原生滚动条同步、1050M/1612M 跳转、时辰笺正反面、终章页脚、`pagehide` 销毁）与移动 `390×844`（顶栏单行、零横向溢出、字幕与滚动提示间距 > 0、海拔 7 点可点跳转）全量截图目视核验通过；
- `AudioContext === 1` 且 11 份音频全部 HTTP 200；
- `scripts/dev_server.mjs` 本地启动验证 `/css/base-hud.css` 与 `/js/opening/scene-data.js` 均返回 HTTP 200。
