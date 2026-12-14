# Third-Party Notices & Asset Attribution Checklist

> **License Scope Notice:** The MIT License in [LICENSE](./LICENSE) applies **only** to the original source code and original shaders authored in this repository. All third-party libraries (including GSAP), fonts (SIL OFL 1.1 / Arphic Public License), Creative Commons photography, official Wudang publicity photography, CC BY 4.0 music tracks, CC0 PBR/HDRI assets, and historical scans remain governed by their respective licenses documented below.

## 1. Software Dependencies

| Package | Version | License | Notes |
|---|---|---|---|
| `three` | `0.187.0` | MIT | 3D WebGL2 engine & JSM addons (`GLTFLoader`, `HDRLoader`, `RoomEnvironment`, `Reflector`, `BufferGeometryUtils`, `Pass` / `FullScreenQuad`) |
| `meshoptimizer` (`meshopt_decoder`) | `1.3` (bundled with `three`) | MIT | WebAssembly meshopt decompression for `.glb` assets |
| `gsap` (+ `ScrollTrigger`) | `3.15.1` | GreenSock Standard No-Charge License | **Not OSI MIT** — verify GreenSock licensing terms for commercial/paid redistribution (`https://gsap.com/licensing/`) |

## 2. Fonts (`public/fonts/`)

| File | Font Family | License | Notice File |
|---|---|---|---|
| `wudang-serif-regular.woff2`, `wudang-serif-bold.woff2` | Noto Serif CJK SC (subset) | SIL Open Font License 1.1 | `public/fonts/OFL.txt` |
| `wudang-kai.woff2` | AR PL UKai CN (subset) | Arphic Public License (1999) | `public/fonts/ARPHICPL.txt`, `public/fonts/NOTICE.txt` |

## 3. Audio (`public/soundtrack/`, `public/opening_candidates/audio_lite/`)

| Asset | Source / Author | License | Attribution / Audit Status |
|---|---|---|---|
| `oss_prologue_meditation01_62s.mp3` | Kevin MacLeod — *Meditation Impromptu 01* (`incompetech.com`) | CC BY 4.0 | Credited in UI & README; **checklist note**: re-embed ID3 `TPE1`/`TIT2` tag on next audio remaster |
| `oss_act1_ripples.mp3` | Kevin MacLeod — *Ripples* (`incompetech.com`) | CC BY 4.0 | Credited in UI & README; **checklist note**: re-embed ID3 tag on next remaster |
| `oss_act23_meditation02.mp3` | Kevin MacLeod — *Meditation Impromptu 02* (`incompetech.com`) | CC BY 4.0 | Credited in UI & README; **checklist note**: re-embed ID3 tag on next remaster |
| `oss_act3_eastern_thought.mp3` | Kevin MacLeod — *Eastern Thought* (`incompetech.com`) | CC BY 4.0 | Credited in UI, README, and embedded ID3v2.4 tag |
| `oss_act4_waterlily.mp3` | Kevin MacLeod — *Water Lily* (`incompetech.com`) | CC BY 4.0 | Credited in UI & README; **checklist note**: re-embed ID3 tag on next remaster |
| `stream_lite.mp3`, `wind_lite.mp3` | Wikimedia Commons ambient field recordings (remastered) | CC0 1.0 | Seamless loop remasters via `scripts/remaster_audio.py` |
| `bell_lite.mp3`, `chime_lite.mp3`, `wood_mortise.mp3`, `seal_stamp.mp3`, `paper_flip.mp3` | Original physical-modeling DSP synthesis | MIT (this repo) | Synthesized via `scripts/remaster_audio.py` |

## 4. Photography, Ancient Paintings & Branding

| Category | Paths | License / Provenance | Attribution / Audit Status |
|---|---|---|---|
| 34-View Wudang Atlas (`wudang_atlas.json`) — Wikimedia Commons (31 photos) | `public/real_v7/photos/*`, `public/real_v7/photos_extra/*`, `public/gallery_real/*` | CC BY 2.0 / 2.5 / 3.0 & CC BY-SA 2.0 / 3.0 / 4.0 (Gisling, liuzr99, Yumeto, 折金扇, kl.fitness, Tauno Tõhk) | Exact per-photo author & license stored in `public/real_v7/wudang_atlas.json` and rendered in Epilogue Gallery |
| Official Wudang Publicity Library (5 active photos + derived Summit/Prologue plates) | `public/real_v7/official/*` (`wudang_xianshan_panorama.webp`, `yunwai_qingdu_cloudsea.webp`, `dayue_taihe_cloudsea.webp`, `wudang_kungfu_fuchen.webp`, `zixiao_taichi_dawn.webp`) & derived plates in `public/real_v7/prologue_mix/` (`tianzhu.webp`, `zixiao.webp`, `breath.webp`, `wisp.webp`) | 武当山官方宣传图库（摄影：刘国胜、陆国庆、卢家亮、杨晓宁、邓丽芬） | Editorial/cultural credit in `wudang_atlas.json`, `public/data/wudang-routes.json`, and `README.md`; **checklist note**: confirm commercial rights before commercial deployment |
| OpenGraph preview image | `public/gallery_real/jinding_classic.jpg` | Same source as `jinding_classic.webp` in `wudang_atlas.json` | Used solely by `<meta property="og:image">` |
| Historical Maps & Scrolls | `public/real_v3/rotunda_ancient_scroll_360.webp` (Northern Song Wang Ximeng 《千里江山图》, active in Act 4); `scripts/archive/map_01_songxu_ming_wudang.webp` (Ming Song Xu 《武当山图》, archived offline source plate) | Public Domain (PD-Old) | Verified historical works |
| Brand Identity & Original Prologue Art | `public/real_v7/prologue_mix/wudang.svg` (武当文旅 VI 横式反白标识), `prologue-poxiao.{mp4,webm}`, `hero-bell-loop.{mp4,webm}`, `poxiao-poster.webp`, `ginkgo-dawn-bg.webp`, `anime-*.webp`, `geese.svg` | VI trademark belongs to Wudang Culture & Tourism; original moonlit key art, Poxiao prologue film & score authored for this project | **Checklist note**: verify trademark authorization for `wudang.svg` outside cultural showcase use |

## 5. PBR Textures, HDRIs & 3D Models

| Asset | Source | License | Audit Status |
|---|---|---|---|
| `public/pbr/kiara_1_dawn_1k.hdr`, `spruit_sunrise_1k.hdr`, `painted_plaster_wall_*`, `wood_table_worn_*`, `public/real_v7/skies/*` | Poly Haven | CC0 1.0 | Verified CC0 |
| `public/pbr/baked/*.webp`, `public/pbr/wudang_quartzite_{diff,nor}.jpg`, `public/models/*.glb` | Generated via `scripts/bake_pbr_textures.mjs`, `scripts/blender_build_*.py`, `scripts/bake_*_glb.py`, `scripts/blender/*.py` | MIT (this repo) | Original procedural / Blender models |
| `public/real_v3/water_normal_wudang.png` | Water normal map | **Needs provenance check** | **Checklist note**: confirm origin or replace with procedurally baked normal map if CC0 proof is required |
