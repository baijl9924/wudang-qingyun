# Wudang Qingyun Code Slimming, Monolith Decomposition & Runtime Fluency Plan

> **For agentic workers:** Uses `web-perf`, `using-git-worktrees`, `dispatching-parallel-agents`, and `verification-before-completion` skills in isolated worktree `/home/ai-hacks/wudang-slim` (branch `refactor/slim-decouple-monoliths` from `origin/main` `a16b999`).

**Goal:** Eliminate all 6 giant JavaScript monoliths (`1,826–2,873` lines each) by decomposing them into clean, single-responsibility ES modules (`<= 950` lines each), and slash cold-start network payload (`27.16 MiB` → `<= 8 MiB`) and frame jank via stage-driven lazy loading & dynamic `import()` with **zero visual degradation**.

**Baseline Measurements (`a16b999` via headless Chrome CDP):**
- Cold-start ready: `29,744 ms` | `131` HTTP requests | `27.16 MiB` transferred (`13.84 MiB` images, `8.25 MiB` GLBs, `2.39 MiB` JS, `1.41 MiB` HDR).
- Monoliths exceeding 950 lines: `v7-acts34.js` (2,873), `v7-audio-engine.js` (2,568), `v7-epilogue.js` (2,243), `v7-figurine-shop.js` (1,938), `v7-shichen-card.js` (1,839), `v7-interlude.js` (1,826).

## Global Constraints
- Zero visual, interactive, audio, or historical-copy regressions across Acts 0–5.
- Every `.js` file under `web/js/**` MUST be `<= 950` lines, pass `node --check`, have zero circular imports, zero inverted GLSL `smoothstep(high, low, x)`, and consistent `?v=` query strings across importers.
- `node scripts/build_cf_pages.mjs` and `node scripts/test_modular_structure.mjs --phase=cf` MUST pass 100%.
- Keep all existing public entrypoints (`v7-acts34.js`, `v7-audio-engine.js`, `v7-epilogue.js`, `v7-figurine-shop.js`, `v7-shichen-card.js`, `v7-interlude.js`) exporting identical public APIs.

## Parallel Workstreams (Strictly Disjoint File Ownership)
1. **Workstream A (`web/js/acts34/*` + `web/js/v7-acts34.js`)**: Split into `shared-craft.js`, `act3-nanyan.js`, `three-heaven-gates.js`, `act4-jinding.js`, and thin orchestrator `v7-acts34.js`; defer Act 3 (`nanyan_cliff_pine.glb` + quartzite PBR + dragon photo) and Act 4 (`rotunda_ancient_scroll_360.jpg`, `jindian_2025_b.jpg`, sunrise/sunset photos) loads until approaching.
2. **Workstream B (`web/js/audio/*` + `web/js/v7-audio-engine.js`)**: Split into `audio-constants.js`, `audio-sfx.js`, `audio-ecology.js`, and core mixer `v7-audio-engine.js` (`<= 900` lines), preserving 100% of `wudangAudio` API & diagnostics.
3. **Workstream C (`web/js/shichen/*`, `web/js/v7-shichen-card.js`, `web/js/epilogue/*`, `web/js/v7-epilogue.js`)**: Split `v7-shichen-card.js` into `shichen-data.js`, `daoist-calendar.js`, `canvas-primitives.js`, and facade; split `v7-epilogue.js` into `epilogue-data.js`, `seal-ritual.js`, `atlas-and-routes.js`, and facade; remove cold-start `preloadShichenArtworks()` and dynamically `import('./v7-figurine-shop.js')` when Epilogue becomes visible.
4. **Workstream D (`web/js/shop/*`, `web/js/v7-figurine-shop.js`, `web/js/interlude/*`, `web/js/v7-interlude.js`)**: Split `v7-figurine-shop.js` into `vitrine-materials.js`, `vitrine-postcard-3d.js`, `vitrine-studio.js`, and facade; split `v7-interlude.js` into `interlude-config.js`, `interlude-styles.js`, and core canvas player; stream Prologue shots 4–12 in background after Chapter 1's first 3 shots make `headReady = true`.
5. **Workstream E (Coordinator — `web/js/v7-opening.js`, `web/js/opening/*`, `scripts/test_modular_structure.mjs`)**:
   - Dynamic `import()` for `v7-epilogue.js` (loads when `p >= 0.62` or user clicks "路线与预约" / altitude stop `>= 0.88`) and lazy `v7-acts34.js` hydration.
   - Defer `kiara_1_dawn_1k.hdr` until after hero veil entry / idle; defer `spruit_sunrise_1k.hdr` until `p >= 0.56`.
   - Defer Act 1–2 heavy GLBs (`wudang_taiji_master.glb`, `twelve_beams_baked.glb` on enter; `zixiao_*.glb` at `p >= 0.14`) and Act 2 inspect detail textures + Act 3 corridor window textures until approaching.
   - Pre-allocate scratch vectors in `sampleRoute` / hot render loop and skip off-act `update()` passes.
   - Enforce recursive `<= 950`-line anti-monolith check across ALL `web/js/**/*.js` in `test_modular_structure.mjs`.
