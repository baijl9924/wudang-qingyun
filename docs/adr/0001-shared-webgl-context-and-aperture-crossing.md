# 0001: Single Shared WebGL2 Renderer and Framebuffer Aperture Crossing

The Prologue Cinema (`src/packages/prologue`) and the five-act Sky-Mirror Terraces (`src/packages/sanctuary`, `src/packages/water`) share one `THREE.WebGLRenderer` instance rather than spawning separate WebGL contexts. Sharing the context avoids mobile WebGL context limits, keeps VRAM bounded, and enables the seamless framebuffer `Aperture Crossing` dissolve into Terrace 1 as well as the three live-3D fly-through cuts (Cut 3 Zixiao Hall, Cut 4 Xuanwu Golden Summit, and Cut 5 Xuanyue 1:1 landing) via dual-slot `WebGLRenderTarget` compositing and an injected `LiveCutPort`.

## Consequences

- Only one `Sky-Mirror Terrace` activates its planar `Reflector` at a time; post-processing uses a single 4x MSAA half-float `FullScreenQuad` pass (`sanctuary/postfx.ts`) instead of multi-pass `EffectComposer`.
- Every live-3D prologue cut MUST snapshot and restore camera pose, fog, and active terrace state through `LiveCutPort` (with software-WebGL MSAA guard) so zero prologue state leaks into Act 1.
- The lazy-loaded `Cultural Vitrine` (`src/packages/epilogue`) owns a second isolated `WebGLRenderer` mounted only when scrolled into view via `IntersectionObserver`.
