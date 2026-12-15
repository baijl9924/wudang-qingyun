# 0002: Progressive GLB Hydration with Procedural Fallbacks

Heavy architectural GLBs (`taizipo_upper_hall.glb`, `twelve_beams_baked.glb`, `zixiao_main_hall.glb`, `zixiao_gatehouse_crown.glb`, `zixiao_censer.glb`, `zixiao_cliff_island.glb`, `nanyan_cliff_pine.glb`, `nanyan_dragon_incense.glb`, `ming_xieshan_roof.glb`, `tianzhu_golden_hall.glb`), the shared Ming architectural reuse kit (`ming_arch_kit.glb`, upgrading procedural dougong, chiwen, lotus finials, palace lanterns, and cloud-bridge steps in place via `onMingArchKitReady`), and dual HDRIs (`kiara_1_dawn_1k.hdr`, `spruit_sunrise_1k.hdr`) hydrate progressively in act-staged waves: Hero and Prologue warm only Act 0/1 essentials while Acts 2–4 defer until 2.8s post-prologue or `routeP >= 0.06` (with `zixiao_cliff_island.glb` culled outside `-126 < camZ < -16`), paired with lightweight procedural/2.5D fallback geometry (`zixiao-vestibule`, fallback bronze censer, fallback beams, procedural roof/architectural placeholders). This keeps cold-start transfer, first-unlock latency, and prologue-to-Act-1 landing frames smooth while guaranteeing zero empty voids on slow connections.

## Considered Options

- **Eagerly loading all GLBs and HDRIs before unlock**: rejected because it inflates cold-start payload by >10 MiB and stalls shader compilation on software/mobile GPUs.
- **Dropping procedural fallbacks entirely**: rejected because fast scrollbar jumps or weak networks would reveal hollow placeholders before Meshopt GLBs finish decoding.
