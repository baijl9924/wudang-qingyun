# Offline Asset & Baking Scripts (`scripts/`)

These scripts are **offline authoring tools** decoupled from the Vite + TypeScript web build (`npm run build`).

## Active Web-Asset Baker & Deployment Utilities (Node)
- `bake_pbr_textures.mjs` (`npm run bake:pbr`): Reproduces the exact procedural heightfield math for chiseled Wudang bluestone and Ming glazed barrel tiles (peacock blue & emerald green), outputting 7 pre-baked `384x384` WebP maps to `public/pbr/baked/` (alongside 6 additional Ming plaster, balustrade & Hexi Caihua WebP maps in the same folder, 13 total).
- `sync_r2_assets.mjs` (`npm run r2:sync`): Zero-dependency AWS SigV4 uploader that mirrors heavy media assets (`models/*.glb`, `soundtrack/*.mp3`, `pbr/*.hdr`, `real_v7/prologue_mix/*.{mp4,webm}`) from `public/` to Cloudflare R2 with accurate MIME types (`model/gltf-binary`, `audio/mpeg`, `video/mp4`, `video/webm`) and ETag deduplication. Reads `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and optional `R2_BUCKET` from environment variables. Supports `--dry-run`, `--force`, `--all`, and `--help`/`-h`; fails fast on unknown flags or empty file selections, isolates per-file errors with a final summary, and exits non-zero if any upload fails. **Operational note**: runtime URLs in `src/` remain same-origin (`./dist` via `wrangler.jsonc` Workers Static Assets under `'self'` CSP); uploading to R2 acts as an optional mirror/staging bucket and requires external Cloudflare edge routing or a Worker R2 binding (plus matching CSP if cross-origin) to serve live requests from R2.

## Offline 3D Model Bakers (Python / Blender — Retained As-Is)
- `wudang_sculpt_lib.py`: Pure Python/NumPy SDF + Surface Nets GLB baking library.
- `bake_twelve_beams_glb.py`: Builds scene `twelve_beams_baked.glb` (now stored at `public/models/twelve_beams_baked.glb`).
- `bake_taiji_master_glb.py`: Builds scene `public/models/wudang_taiji_master.glb`.
- `bake_xuanwu_glb.py`: Builds scene `public/models/wudang_xuanwu.glb`.
- `blender/wudang_blender_lib.py`: Blender 4.2 LTS Cycles/BVH-AO GLB helper library.
- `blender/build_feishu_v2.py`: Builds shared gliding `public/models/wudang_feishu.glb`.
- `blender/build_feishu_ground.py`: Builds dedicated grounded quadruped `public/models/wudang_feishu_ground.glb`.
- `blender/build_vitrine_feishu_stand.py`: Builds bespoke Nanyan cliff-pine & cast-bronze auspicious cloud flight stand `public/models/vitrine_feishu_stand.glb`.
- `blender/build_vitrine_xuanwu.py`: Builds `public/models/vitrine_xuanwu.glb`.
- `blender/build_vitrine_taiji_master.py`: Builds `public/models/vitrine_taiji_master.glb`.
- `blender/build_vitrine_twelve_beams.py`: Builds `public/models/vitrine_twelve_beams.glb`.
- `blender_build_nanyan_dragon_incense.py`: Builds `public/models/nanyan_dragon_incense.glb` (sculpted stone dragon-head incense beam & brazier).
- `blender_build_nanyan_pine.py`: Builds `public/models/nanyan_cliff_pine.glb`.
- `blender_build_tianzhu_golden_hall.py`: Builds `public/models/tianzhu_golden_hall.glb`.
- `blender_build_zixiao_censer.py`: Builds `public/models/zixiao_censer.glb`.
- `blender_build_zixiao_cliff_island.py`: Builds `public/models/zixiao_cliff_island.glb` & quartzite PBR maps.
- `blender_build_zixiao_hall.py`: Builds `public/models/zixiao_main_hall.glb`.
- `blender_build_ming_arch_kit.py`: Builds `public/models/ming_arch_kit.glb` (shared instancing-ready Ming dougong, coiled-tail chiwen, lotus finial, hexagonal palace lantern & chamfered cloud-bridge stone step).
- `blender_build_ming_xieshan_roof.py`: Builds `public/models/ming_xieshan_roof.glb` (concave sweeping Ming Xieshan glazed roof kit for the Three Heaven Gates).

## Offline Media, Font & Audio Remastering (Python)
- `subset_fonts.py` (`npm run fonts:check`): Reproducible self-hosted SIL OFL 1.1 web font builder (`--build --sources <dir>`) and 100% glyph-coverage verifier (`--check`) for all 7 WOFF2 assets in `public/fonts/` (`wudang-serif.woff2`, `wudang-sans.woff2`, `wudang-kai-{regular,medium}.woff2`, `wudang-plaque.woff2`, `wudang-seal.woff2`, `wudang-display.woff2`).
- `remaster_audio.py`: EBU-R128 mastering & pitch-unification for `public/soundtrack/*.mp3` + physical-modeling DSP SFX generation for `public/opening_candidates/audio_lite/*.mp3`.
- `prepare_zixiao_diorama_assets.py`: Generates Act 2 `public/real_v7/zixiao_diorama/*.webp`.
- `prepare_prologue.py`: Generates active derived prologue/recall assets (`wudang.svg`, `tianzhu.webp`, `zixiao.webp`, `breath.webp`, `wisp.webp`). *(Archived reference map `scripts/archive/map_01_songxu_ming_wudang.webp` is retained offline outside `public/`.)*
