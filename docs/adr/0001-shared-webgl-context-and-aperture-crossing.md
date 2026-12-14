# 0001: Single Shared WebGL2 Renderer and Framebuffer Aperture Crossing

The Prologue Cinema (`src/packages/prologue`) and the five-act Sky-Mirror Terraces (`src/packages/sanctuary`, `src/packages/water`) share one `THREE.WebGLRenderer` instance rather than spawning separate WebGL contexts. Sharing the context avoids mobile WebGL context limits, keeps VRAM bounded, and enables the single-pass WebGL2 compositor (`film-stage.ts` + `film-shader.ts`) to blend the active 24.0s Poxiao cinema video prologue (`rift-film-3d`, `THREE.VideoTexture`, served under `media-src 'self'`, loudness-calibrated to Terrace 1 Web Audio) through a screen-space radial water-ripple refraction portal (`uRippleCenter`) anchored on the ginkgo leaf touchdown UV straight into the live-3D `live_xuanyue_3d` landing (`Aperture Crossing` onto `p=0.00`, preserving the Golden Summit reveal for Act 4) via `WebGLRenderTarget` compositing and an injected `LiveCutPort`. Compatibility `ginkgo-cinema-3d` (real-time 3D) and `anime-cinema-3d` pipelines remain supported in `src/packages/prologue`.

## Consequences

- Only one `Sky-Mirror Terrace` activates its planar `Reflector` at a time; post-processing uses a single 4x MSAA half-float `FullScreenQuad` pass (`sanctuary/postfx.ts`) instead of multi-pass `EffectComposer`.
- Both `createGinkgoPrologue3DRenderer` (offscreen linear Half-Float target) and every live-3D prologue cut MUST restore renderer target/viewport/scissor state and snapshot/restore camera pose, fog, and active terrace state through `LiveCutPort` (with software-WebGL MSAA guard) so zero prologue state leaks into Act 1.
- The lazy-loaded `Cultural Vitrine` (`src/packages/epilogue`) owns a second isolated `WebGLRenderer` mounted only when scrolled into view via `IntersectionObserver`.
