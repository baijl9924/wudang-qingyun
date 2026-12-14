# 0002: Progressive GLB Hydration with Procedural Fallbacks

Heavy architectural GLBs (`zixiao_main_hall.glb`, `zixiao_censer.glb`, `zixiao_cliff_island.glb`, `nanyan_cliff_pine.glb`, `tianzhu_golden_hall.glb`, `twelve_beams_baked.glb`), the shared Ming architectural reuse kit (`ming_arch_kit.glb`, upgrading procedural dougong, chiwen, lotus finials, palace lanterns, and cloud-bridge steps in place via `onMingArchKitReady`), and dual HDRIs (`kiara_1_dawn_1k.hdr`, `spruit_sunrise_1k.hdr`) hydrate progressively as `routeP` / `atmoP` approaches or during idle slices after initial unlock, paired with lightweight procedural/2.5D fallback geometry (`zixiao-vestibule`, fallback bronze censer, fallback beams, procedural architectural placeholders). This keeps cold-start transfer and first-unlock latency low while guaranteeing zero empty voids on slow connections.

## Considered Options

- **Eagerly loading all GLBs and HDRIs before unlock**: rejected because it inflates cold-start payload by >10 MiB and stalls shader compilation on software/mobile GPUs.
- **Dropping procedural fallbacks entirely**: rejected because fast scrollbar jumps or weak networks would reveal hollow placeholders before Meshopt GLBs finish decoding.
