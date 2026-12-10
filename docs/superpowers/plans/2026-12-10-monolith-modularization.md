# 《青云问道 · 武当》双巨石模块化重构与 Cloudflare 静态产物实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 `web/v7-opening.html`（2,971 行 → ~435 行 + 3 份 CSS）与 `web/js/v7-opening.js`（5,590 行 → ~750–850 行 + 8 份严格无环原生 ESM）完成零构建拆解，同时补齐 Cloudflare Pages/Workers 无软链接静态构建产物（`scripts/build_cf_pages.mjs`、`public/_headers`、`wrangler.jsonc`），确保线上 `https://wudang.bbroot.com/` 与 `:8088` 零回退。

**Architecture:** 严格保持零 npm/打包器形态；CSS 按原源码层叠顺序拆入 `web/css/` 并通过 `public/css -> ../web/css` 软链接与 `scripts/dev_server.mjs` 提供服务；`v7-opening.js` 按 8 个单向职责子域拆至 `web/js/opening/`，所有跨模块共享状态（如 `spotPosArr`/`spotSizeArr`/`spotLiftArr` 与运行时滚动/赏画状态）通过显式工厂注入传递，零循环依赖。

**Tech Stack:** Native Browser ES Modules, Three.js (local `/vendor/three/`), GSAP + ScrollTrigger (local `/vendor/gsap/`), CSS3, Node.js 22 (zero external dependencies), Nginx HTTP/2 + gzip, Cloudflare Workers/Pages Static Assets.

**Spec:** `docs/superpowers/specs/2026-12-10-monolith-modularization-design.md`

## Global Constraints

- 零构建工具、零 `node_modules` 依赖；全站必须可由 Nginx 与 `node scripts/dev_server.mjs` 直接运行。
- 不修改 `web/js/v7-acts34.js`、`web/js/v7-shichen-card.js`、`web/js/v7-epilogue.js`、`web/js/v7-interlude.js`、`web/js/v7-audio-engine.js` 的逻辑。
- 不降级 `PCFShadowMap`、Poly Haven 双 HDRI、4× MSAA 或阶梯双 `Reflector` 渲染画质。
- 不改动文保核校文案、纯木无金属 GLB、音频轨道或 CC BY 4.0 / CC0 / OFL 版权信息。
- `web/v7-opening.html <= 500` 行；`web/js/v7-opening.js <= 950` 行；每个 `web/js/opening/*.js <= 950` 行且模块依赖构成严格 DAG（零循环、零反向引用 `v7-opening.js`）。
- 所有新增 CSS 与 JS 资源带 `?v=` 缓存版本号；Nginx `https://wudang.bbroot.com/` 上返回 HTTP/2 200 + `Content-Encoding: gzip`。

## Review Focus

1. **CSS 层叠顺序偏移**：`epilogue-shichen.css` 末尾的 `@media (max-width: 820px / 640px)` 规则覆盖了 `base-hud.css` 的 `.top-bar`/`.alt-ruler`/`.stage-caption`/`.scroll-cue`，拆分后若 `<link>` 顺序变化会导致移动端重叠回归。
2. **TypedArray 共享引用断裂**：`materials.js` 创建的 `spotPosArr` / `spotSizeArr` / `spotLiftArr` 必须原引用传给 `windows-and-beams.js` 与主循环，不能拷贝新数组，否则红墙画框 SDF 投影失效。
3. **动态可变状态闭包同步**：`scroll-and-portal.js` 与 `hud-and-inspect.js` 读写 `inspecting`、`beamsExploded`、`targetP`、`currentP`、`audioOn`、`glPaused` 等可变状态时，必须走统一的共享 `state` 对象（或 getter/setter），禁止解构值拷贝导致状态脱节。
4. **`pagehide` 显存释放漏项**：`tileMaps`、`bluestoneMaps`、`composerTarget`、`composer`、`pmremGen`、HDRI 贴图搬入子模块后，主入口 `pagehide` 必须仍能访问并安全 `dispose()`。
5. **Cloudflare 软链接失效**：`public/index.html`、`public/js`、`public/css`、`public/data` 为 POSIX 软链接，直接上传 `public/` 到 Cloudflare Pages/Workers 会导致 404；`scripts/build_cf_pages.mjs` 必须将其解引用为实体文件输出到 `dist/`（不提交 `dist/` 到 git）。

---

### Task 1: 拆解 `web/v7-opening.html` 内联 CSS 至 `web/css/` 并打通软链接与 `dev_server.mjs`

**Files:**
- Create: `web/css/base-hud.css`, `web/css/inspect-stage.css`, `web/css/epilogue-shichen.css`
- Create symlink: `public/css -> ../web/css`
- Modify: `web/v7-opening.html`
- Modify: `scripts/dev_server.mjs`
- Test: `scripts/test_modular_structure.mjs`

**Interfaces:**
- Produces: HTTP `/css/base-hud.css`, `/css/inspect-stage.css`, `/css/epilogue-shichen.css` (in exact source cascade order); `scripts/test_modular_structure.mjs` reusable structural verifier.

- [ ] **Step 1: 编写失败的结构校验脚本 `scripts/test_modular_structure.mjs`（覆盖 Task 1 断言）**
  断言：`web/v7-opening.html` 行数 `<= 500`、无内联 `<style>`、按顺序包含 3 个 `/css/*.css` `<link>`、`public/css` 为指向 `../web/css` 的软链接、启动 `scripts/dev_server.mjs` 请求 3 份 CSS 返回 HTTP 200。
- [ ] **Step 2: 运行校验脚本确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=css`
  Expected: FAIL（当前 `v7-opening.html` 为 2,971 行且尚无 `web/css/`）。
- [ ] **Step 3: 逐字节无损拆分 `web/v7-opening.html` `<style>` 到 `web/css/{base-hud,inspect-stage,epilogue-shichen}.css`，创建 `public/css` 软链接并更新 `scripts/dev_server.mjs` 与 `web/v7-opening.html`**
  精确切分原 `<style>`：L24–797 → `base-hud.css`、L798–1216 → `inspect-stage.css`、L1217–2558 → `epilogue-shichen.css`；`web/v7-opening.html` 替换为 3 条带 `?v=1` 的 `<link rel="stylesheet">`。
- [ ] **Step 4: 运行校验脚本确认通过（GREEN）并核验 HTTPS 实时返回**
  Run: `node scripts/test_modular_structure.mjs --phase=css`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 1**
  Commit message: `refactor(css): extract inline styles from v7-opening.html into web/css modules`

---

### Task 2: 拆出 `web/js/opening/scene-data.js` 与 `web/js/opening/materials.js`

**Files:**
- Create: `web/js/opening/scene-data.js`, `web/js/opening/materials.js`
- Modify: `web/js/v7-opening.js`
- Modify: `scripts/test_modular_structure.mjs`

**Interfaces:**
- `opening/scene-data.js` produces: `TERRACE1_Y..4_Y`, `STAIR_Z0`, `STAIR_Z1`, `redWallCenterX`, `redWallInnerX`, `redWallRotY`, `WINDOWS`, `DRAGON_INFO`, `GOLDEN_HALL_INFO`, `TWELVE_BEAMS_INFO`, `CAMERA_ROUTE`, `STAGES`, `sampleRoute(p, THREE)`.
- `opening/materials.js` produces: `createOpeningMaterials({ scene, loadTex, fogAct1, maxAniso })` returning all PBR maps, `MAX_SPOTS`, `spotPosArr`, `spotSizeArr`, `spotLiftArr`, `curSunDir`, `curSunColor`, `archMats`, all architectural/metal/wood/glazed materials, lights, sky dome, `makeMingCurvedEaveGeo`, `addCurvedArchRoof`.

- [ ] **Step 1: 在 `scripts/test_modular_structure.mjs` 中新增 `--phase=data-mat` 失败测试**
  测试动态导入 `web/js/opening/scene-data.js`：校验 `WINDOWS.length === 13`、`STAGES[0].maxP === 0.085`、`sampleRoute(0, mockThree).alt === 180`、`sampleRoute(0.88, mockThree).alt === 1612`、`redWallInnerX(0) === redWallCenterX(0) - 0.33`；校验 `materials.js` 存在、通过 `node --check` 且导出 `createOpeningMaterials`；校验 DAG 无循环且 `v7-opening.js` 已切换导入。
- [ ] **Step 2: 运行测试确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=data-mat`
  Expected: FAIL。
- [ ] **Step 3: 提取 `opening/scene-data.js` 与 `opening/materials.js` 并在 `v7-opening.js` 中接入**
  保持 `spotPosArr`/`spotSizeArr`/`spotLiftArr` 为同一 `Float32Array` 引用并在 `v7-opening.js` 解构使用。
- [ ] **Step 4: 运行测试与全量 `node --check` 确认通过（GREEN）**
  Run: `node scripts/test_modular_structure.mjs --phase=data-mat`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 2**
  Commit message: `refactor(opening): extract scene-data and materials modules`

---

### Task 3: 拆出 `web/js/opening/mirror-water.js` 与 `web/js/opening/environment.js`

**Files:**
- Create: `web/js/opening/mirror-water.js`, `web/js/opening/environment.js`
- Modify: `web/js/v7-opening.js`
- Modify: `scripts/test_modular_structure.mjs`

**Interfaces:**
- Consumes: `scene-data.js` (`TERRACE1_Y..4_Y`, `STAIR_Z0`, `STAIR_Z1`), `materials.js` (`cloudPuffTexs`).
- `opening/mirror-water.js` produces: `createMirrorWaterSystem({ scene, loadTex, isMobile, fogAct1, playWaterDropChime })` returning `mirrorTerrace1..4`, `mirrorTerraces`, `hitPlanes`, `waterClickRings`, `waterSplashMat`, `getActiveTerraceIdx`, `getActiveMirrorByIdx`, `setActiveTerrace`, `triggerRipple`, `spawnWaterClickFX`, `updateWaterFX(simTime)`.
- `opening/environment.js` produces: `buildMountainEnvironment({ scene, fogAct1, cloudPuffTexs })` returning `mountainRingEntries`, `mountainMats`, `nearCliffMat`, `floatingLeaves`, `moteMat`, `mistMotes`, `cloudSheets`, `curtainEntries`, `curtainWordGate`, `update3DLightCurtains(camZ, simTime, isInspecting, isPortalZooming)`.

- [ ] **Step 1: 新增 `--phase=water-env` 失败测试（语法、导出签名、行数 `<= 950`、DAG 无循环）**
- [ ] **Step 2: 运行测试确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=water-env`
  Expected: FAIL。
- [ ] **Step 3: 提取 `opening/mirror-water.js`（水镜 + 点水涟漪/飞珠粒子）与 `opening/environment.js`（三层远山/近崖/落叶/浮尘/云片 + 3D 书画光帘），并在 `v7-opening.js` 中接入**
- [ ] **Step 4: 运行测试确认通过（GREEN）**
  Run: `node scripts/test_modular_structure.mjs --phase=water-env`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 3**
  Commit message: `refactor(opening): extract mirror-water and environment modules`

---

### Task 4: 拆出 `web/js/opening/terrace-architecture.js` 与 `web/js/opening/windows-and-beams.js`

**Files:**
- Create: `web/js/opening/terrace-architecture.js`, `web/js/opening/windows-and-beams.js`
- Modify: `web/js/v7-opening.js`
- Modify: `scripts/test_modular_structure.mjs`

**Interfaces:**
- Consumes: `scene-data.js`, `materials.js` (including shared `spotPosArr` / `spotSizeArr`).
- `opening/terrace-architecture.js` produces: `buildTerrace12Architecture({ scene, loadTex, materials })` returning `floatingSteps`, `underCloudMat`, `underClouds`, `taijiArrayMat`, `taijiBridgeArray`, `archHaloMesh`, `cascadeMat`, `archPortalMat`, `archPortalMesh`, `skylightCloudMat`, `zixiaoCloudCanopy`, `sunbeamMat`, `beamConfigs`.
- `opening/windows-and-beams.js` produces: `buildWindowsAndBeams({ scene, loadTex, loadMgr, materials })` returning `interactables`, `windowEntries`, `artifactGroup`, `plinthRing`, `beamsCore`, `fallbackBeamsGroup`, `twelveBeams`, `glbMovables`, `isBeamsGlbLoaded`, `artifactHit`.

- [ ] **Step 1: 新增 `--phase=arch-win` 失败测试（语法、导出签名、行数 `<= 950`、DAG 无循环）**
- [ ] **Step 2: 运行测试确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=arch-win`
  Expected: FAIL。
- [ ] **Step 3: 提取 `opening/terrace-architecture.js` 与 `opening/windows-and-beams.js` 并在 `v7-opening.js` 中接入**
  特别核验 `windows-and-beams.js` 直接写入传入的 `materials.spotPosArr` / `materials.spotSizeArr` 引用。
- [ ] **Step 4: 运行测试确认通过（GREEN）**
  Run: `node scripts/test_modular_structure.mjs --phase=arch-win`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 4**
  Commit message: `refactor(opening): extract terrace-architecture and windows-and-beams modules`

---

### Task 5: 拆出 `web/js/opening/hud-and-inspect.js` 与 `web/js/opening/scroll-and-portal.js`，完成 `v7-opening.js` 收束

**Files:**
- Create: `web/js/opening/hud-and-inspect.js`, `web/js/opening/scroll-and-portal.js`
- Modify: `web/js/v7-opening.js`
- Modify: `web/v7-opening.html` (bump `v7-opening.js?v=53`)
- Modify: `scripts/test_modular_structure.mjs`

**Interfaces:**
- Shared mutable state object `state` created in `v7-opening.js` and passed by reference to `hud-and-inspect.js` & `scroll-and-portal.js` so zero closure desync occurs.
- `opening/hud-and-inspect.js` produces: `createOpeningHudAndInspect({ THREE, camera, renderer, acts34, artifactGroup, windowEntries, wudangAudio, state, scrollCtrlRef })`.
- `opening/scroll-and-portal.js` produces: `createScrollAndPortalController({ THREE, gsap, ScrollTrigger, camera, stageEl, prefersReduced, heroVeilEl, entryMistVeilEl, portalFlashVeilEl, replayIntroBtn, hud, mirrorWater, acts34, wudangAudio, audioHooks, renderOne3DFrame, completeHeroPreloader, createWudangInterlude, initV7Epilogue, captureLive3DSnapshot, state, getSimTime, setPreloaderInterlude })`.

- [ ] **Step 1: 新增 `--phase=full` 失败测试（全量文件行数门槛：`v7-opening.html <= 500`、`v7-opening.js <= 950`、全部 `opening/*.js <= 950`、严格 DAG 无环、全量 `node --check`）**
- [ ] **Step 2: 运行测试确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=full`
  Expected: FAIL。
- [ ] **Step 3: 提取 `opening/hud-and-inspect.js` 与 `opening/scroll-and-portal.js`，收束 `v7-opening.js` 至 `<= 950` 行，核验 `pagehide` 释放全部贴图/渲染目标，更新 `v7-opening.html` 脚本版本至 `?v=53`**
- [ ] **Step 4: 运行全量结构测试确认通过（GREEN）**
  Run: `node scripts/test_modular_structure.mjs --phase=full`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 5**
  Commit message: `refactor(opening): extract hud-and-inspect and scroll-and-portal modules`

---

### Task 6: 构建 Cloudflare Pages/Workers 无软链接静态发布流水线

**Files:**
- Create: `scripts/build_cf_pages.mjs`, `public/_headers`, `wrangler.jsonc`
- Modify: `.gitignore` (ignore `dist/`)
- Modify: `scripts/test_modular_structure.mjs`

**Interfaces:**
- `node scripts/build_cf_pages.mjs` generates `dist/` with dereferenced real files (`index.html`, `v7-opening.html`, `css/*`, `js/*`, `data/*`, `_headers`, plus all `public/` media/fonts/vendor assets, zero symlinks).

- [ ] **Step 1: 新增 `--phase=cf` 失败测试（校验 `dist/` 中核心 HTML/CSS/ESM/数据/字体/音频/`_headers` 全部为实体文件且零符号链接）**
- [ ] **Step 2: 运行测试确认失败（RED）**
  Run: `node scripts/test_modular_structure.mjs --phase=cf`
  Expected: FAIL。
- [ ] **Step 3: 编写 `scripts/build_cf_pages.mjs`、`public/_headers`、`wrangler.jsonc`，将 `dist/` 加入 `.gitignore`，并执行 `node scripts/build_cf_pages.mjs`**
- [ ] **Step 4: 运行测试确认通过（GREEN）**
  Run: `node scripts/test_modular_structure.mjs --phase=cf`
  Expected: PASS（exit 0）。
- [ ] **Step 5: 提交 Task 6**
  Commit message: `build(cf): add symlink-free Cloudflare Pages/Workers static build and headers`

---

### Task 7: 线上 HTTPS (`https://wudang.bbroot.com/`) 全链路无头浏览器验证与整分支独立代码审查

- [ ] **Step 1: 运行全链路无头 Chromium 验证脚本（桌面 `1440×900` + 移动 `390×844`，直接测 `https://wudang.bbroot.com/`）**
  核验：0 console errors / 0 exceptions / 0 HTTP ≥ 400 / 0 texture & shadow warnings / 3 份 CSS + 9 份 JS 全部 HTTP/2 200 + `gzip` / `AudioContext === 1` + 11 份 MP3 200 / 滚轮与滚动条不回弹 / 1050M & 1612M 跳转 / 赏画顶栏与标题 / 时辰笺正反面 / 移动端 390px 零重叠与可点海拔点 / `pagehide` 零报错。
- [ ] **Step 2: 逐张目视检查桌面与移动端验证截图**
- [ ] **Step 3: 派发独立 Fresh Reviewer 子代理按 `requesting-code-review/code-reviewer.md` 审查整分支差异并收口所有 Critical/Important 问题**
