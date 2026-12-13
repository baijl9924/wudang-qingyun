# Offline Asset & Baking Scripts (`scripts/`)

These scripts are **offline authoring tools** decoupled from the Vite + TypeScript web build (`npm run build`).

## Active Web-Asset Baker (Node + Pillow)
- `bake_pbr_textures.mjs` (`npm run bake:pbr`): Reproduces the exact procedural heightfield math for chiseled Wudang bluestone and Ming glazed barrel tiles (peacock blue & emerald green), outputting 7 pre-baked `384x384` WebP maps to `public/pbr/baked/`.

## Offline 3D Model Bakers (Python / Blender — Retained As-Is)
- `wudang_sculpt_lib.py`: Pure Python/NumPy SDF + Surface Nets GLB baking library.
- `bake_twelve_beams_glb.py`: Builds scene `twelve_beams_baked.glb` (now stored at `public/models/twelve_beams_baked.glb`).
- `bake_taiji_master_glb.py`: Builds scene `public/models/wudang_taiji_master.glb`.
- `bake_xuanwu_glb.py`: Builds scene `public/models/wudang_xuanwu.glb`.
- `bake_feishu_glb.py`: Legacy NumPy SDF Feishu script *(superseded by `scripts/blender/build_feishu_v2.py`)*.
- `blender/wudang_blender_lib.py`: Blender 4.2 LTS Cycles/BVH-AO GLB helper library.
- `blender/build_feishu_v2.py`: Builds shared gliding `public/models/wudang_feishu.glb`.
- `blender/build_feishu_ground.py`: Builds dedicated grounded quadruped `public/models/wudang_feishu_ground.glb`.
- `blender/build_vitrine_xuanwu.py`: Builds `public/models/vitrine_xuanwu.glb`.
- `blender/build_vitrine_taiji_master.py`: Builds `public/models/vitrine_taiji_master.glb`.
- `blender/build_vitrine_twelve_beams.py`: Builds `public/models/vitrine_twelve_beams.glb`.
- `blender_build_nanyan_pine.py`: Builds `public/models/nanyan_cliff_pine.glb`.
- `blender_build_tianzhu_golden_hall.py`: Builds `public/models/tianzhu_golden_hall.glb`.
- `blender_build_zixiao_censer.py`: Builds `public/models/zixiao_censer.glb`.
- `blender_build_zixiao_cliff_island.py`: Builds `public/models/zixiao_cliff_island.glb` & quartzite PBR maps.
- `blender_build_zixiao_hall.py`: Builds `public/models/zixiao_main_hall.glb`.

## Offline Media & Audio Remastering (Python — Retained As-Is)
- `remaster_audio.py`: EBU-R128 mastering & pitch-unification for `public/soundtrack/*.mp3` + physical-modeling DSP SFX generation for `public/opening_candidates/audio_lite/*.mp3`.
- `prepare_zixiao_diorama_assets.py`: Generates Act 2 `public/real_v7/zixiao_diorama/*.webp`.
- `prepare_prologue.py`, `prepare_scroll_plate.py`: Legacy prologue plate prep scripts (`wudang.svg`, `map_01_songxu_ming_wudang.webp`).
- `paint_prologue_title.py`: Legacy procedural brush script *(output `qingyun.webp` retired with the `68ee39f` prologue)*.
