# Wudang Qingyun Domain Glossary

Canonical domain terminology for 《青云问道 · 武当》, a five-act WebGL2 interactive digital heritage ascent of Wudang Mountains.

## Navigation & Atmosphere

**Route Progress (`routeP`)**:
Normalized monotonic scroll coordinate in `[0.0, 1.0]` along the 30-keyframe mountain spline (`CAMERA_ROUTE`), governing camera pose, elevation altitude, terrace transitions, and route-scoped audio.
_Avoid_: `scrollY`, `progress`, unqualified `p`, `atmoP`

**Atmosphere Progress (`atmoP`)**:
Damped lighting and fog coordinate tracking either **Route Progress** or an inspected exhibit's `viewP`, driving directional sun, mist density, and progressive asset hydration without mutating scroll position.
_Avoid_: overloading `routeP` or `currentP`

**Sky-Mirror Terrace**:
One of four elevation plateaus (`TERRACE1_Y = 0.0`, `TERRACE2_Y = 3.6`, `TERRACE3_Y = 9.2`, `TERRACE4_Y = 16.0`) centered on a reflective water basin where only the active terrace renders a live planar `Reflector`.
_Avoid_: level, floor, pool

**Ancient Water Mirror**:
Terrace 1's optical reflection reveal (`#33`) that blends real Wudang photography inside active water ripple wakes while keeping surrounding water as a live 3D planar reflection.
_Avoid_: `waterPortal`, `mirrorMode`

## Prologue & Narrative Staging

**Prologue Cinema**:
The active 24.0s 2.35:1 cinema video prologue (`rift-film-3d`, `prologue-poxiao.mp4/.webm`, four chapters: `听风 · 月夜青铜太极铃 → 松间 · 孤崖云手接叶 → 回风 · 借月画圆破夜见晓 → 入山 · 一叶点水涟漪镜开玄岳`) composited via `THREE.VideoTexture` with borderless ink-mist edge feathering (`computeVideoFrameBand`), ultra-quiet minimal HUD, and dedicated `riftFragmentShader` in the shared WebGL2 renderer, dissolved through a screen-space radial water-ripple refraction portal anchored at the ginkgo leaf touchdown UV into `live_xuanyue_3d` at Terrace 1 with calibrated loudness parity into the single **Spatial Audio** `AudioContext`. Legacy `ginkgo-cinema-3d` (real-time 3D) and `anime-cinema-3d` (five-cut anime/live-3D fly-through) pipelines remain supported in `src/packages/prologue` as compatibility modes.
_Avoid_: intro slideshow, video player, splash screen

**Aperture Crossing**:
The final landing handoff (`pos 3.0..3.45`) in **Prologue Cinema** that carries the radial water-ripple refraction portal transition from `film_rift` / `live_ginkgo_3d` into the live 3D Xuanyue camera landing 1:1 onto Act 0 (`p = 0.00`) while dissolving the borderless ink-mist framing and prologue HUD chrome early during the ripple overlap and matching the interactive viewport pixel-for-pixel via a pre-warmed reusable MSAA target.
_Avoid_: `portalZoom`, `fadeOut`

**Bifold Palace Portal**:
Act 1's outward-folding four-leaf Ming palace shutters set into punched bays of the Nine-Bend Red Wall, framing depth-parallaxed Wudang vistas.
_Avoid_: window, gallery frame

**Living Light-Curtain**:
Translucent floating calligraphic mist planes along the ascent that condense from fog and dissolve radially as the visitor approaches.
_Avoid_: overlay, caption, banner

## Summit Climax & Epilogue

**Dawn Choreography**:
Scroll-driven five-stage lighting progression (`72%–96.8%` **Route Progress**, settling through `99%`, `#34`) sequencing cold Heaven-Gate mist, pre-dawn twilight cloud rim and Golden Hall / Xuanwu prototypes, memory-stardust cloud break, molten bronze Golden Hall and sculptural Xuanwu solidification, and quiet summit framing.
_Avoid_: sunrise animation, weather

**Summit Recall**:
Velocity-capped `85.5%–99.0%` ascent finale (`#32`) combining Northern Seven-Star descent, 44m parallax Star-Abyss ripples, dual curved water-silk memory veils, real 3D Fresnel Twelve-Beams / Martial Arts Master / Taiji Bagua phantoms, 3D celadon-mist Feishu spirit, personalized couplets, and a gradual native-scroll mist transition into the Epilogue after reaching the **Gather-Qi Seal Ritual**.
_Avoid_: ending, climax

**Cloud-Wonder**:
Spatial cultural apparition (`taiji_cloud`, `feishu_nanyan`, `xuanwu_summit`) unlocked by visitor exploration, triggering foley cues, toast notifications, and **Cultural Vitrine** unlocks.
_Avoid_: achievement, easter egg

**Gather-Qi Seal Ritual**:
The 1.2-second continuous press-and-hold interaction at the summit charging a Taiji ring, firing a cinnabar stamp bloom, and sealing the visitor's journey into a **Shichen Edition**.
_Avoid_: submit, checkout, stamp button

**Shichen Edition**:
Deterministic pairing of visitor dwell weights, **Cloud-Wonder** unlocks, and 111°E Wudang true-solar-time 100-ke (`百刻制`) timestamp onto one of four double-sided imperial lacquer postcards (`武当云海时辰笺`).
_Avoid_: theme, template, postcard skin

**Cultural Vitrine**:
The isolated lazy-loaded dark-studio WebGL2 exhibition turntable in the epilogue displaying five interactive 3D cultural artifacts alongside a live double-sided **Shichen Edition** postcard mesh.
_Avoid_: shop, store, product viewer
