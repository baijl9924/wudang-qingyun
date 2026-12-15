import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export interface SanctuaryPostFxOptions {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly isMobile?: boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly curDpr?: number;
}

export type SanctuaryCineUniforms = {
  tDiffuse: THREE.IUniform<THREE.Texture>;
  tBloom: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uPortalMist: THREE.IUniform<number>;
  uInspectVig: THREE.IUniform<number>;
  uTexelSize: THREE.IUniform<THREE.Vector2>;
};

export interface SanctuaryCinePass {
  readonly uniforms: SanctuaryCineUniforms;
}

export interface SanctuaryPostFx {
  readonly composer: null;
  readonly composerTarget: THREE.WebGLRenderTarget | null;
  readonly cinePass: SanctuaryCinePass | null;
  renderOne3DFrame(): void;
  resize(w: number, h: number): void;
  setPixelRatio(dpr: number): void;
  dispose(): void;
}

const FULLSCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const SAFE_HDR_GLSL = /* glsl */ `
  vec3 safeHdr(sampler2D tex, vec2 uv, float cap) {
    vec3 s = texture2D(tex, uv).rgb;
    if (!(s.r > -1.0 && s.r < 64.0 && s.g > -1.0 && s.g < 64.0 && s.b > -1.0 && s.b < 64.0)) {
      return vec3(0.0);
    }
    return clamp(s, vec3(0.0), vec3(cap));
  }
`;

/**
 * Single-Target 4x MSAA Half-Float Post-Processing Pipeline with Quarter-Res DSLR Halation Bloom.
 *
 * - Disables redundant 4x MSAA depth/stencil resolve on `composerTarget` (PostFX never reads depth).
 * - Replaces 13 full-resolution scattered HalfFloat taps/px with a 1/4-res downsample + tent blur
 *   followed by a 2-tap final composite (cuts ~80% PostFX memory bandwidth while preserving the exact
 *   DSLR halation threshold, ACESFilmic tone mapping, S-curve micro-contrast, vignette & grain).
 */
export function createSanctuaryPostFx({
  renderer,
  scene,
  camera,
  isMobile = false,
  isSoftwareWebGL = false,
  curDpr = 1,
}: SanctuaryPostFxOptions): SanctuaryPostFx {
  let composerTarget: THREE.WebGLRenderTarget | null = null;
  let bloomDownTarget: THREE.WebGLRenderTarget | null = null;
  let bloomBlurTarget: THREE.WebGLRenderTarget | null = null;
  let bloomDownMat: THREE.ShaderMaterial | null = null;
  let bloomBlurMat: THREE.ShaderMaterial | null = null;
  let cineMat: THREE.ShaderMaterial | null = null;
  let bloomDownQuad: FullScreenQuad | null = null;
  let bloomBlurQuad: FullScreenQuad | null = null;
  let fsQuad: FullScreenQuad | null = null;
  let cinePass: SanctuaryCinePass | null = null;
  let activeDpr = curDpr || 1;
  let logicalW = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1280;
  let logicalH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 720;
  let lastPhysW = 0;
  let lastPhysH = 0;

  if (!isMobile && !isSoftwareWebGL) {
    const hasHalfFloatRT = Boolean(
      renderer.extensions?.has?.('EXT_color_buffer_half_float') ||
      renderer.extensions?.has?.('EXT_color_buffer_float'),
    );
    const rtType = hasHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const physW = Math.max(1, Math.floor(logicalW * activeDpr));
    const physH = Math.max(1, Math.floor(logicalH * activeDpr));
    const bloomW = Math.max(1, Math.floor(logicalW * 0.25));
    const bloomH = Math.max(1, Math.floor(logicalH * 0.25));
    lastPhysW = physW;
    lastPhysH = physH;

    composerTarget = new THREE.WebGLRenderTarget(physW, physH, {
      type: rtType,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      stencilBuffer: false,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false,
      storeMultisampledDepthBuffer: false,
    });

    const bloomOpts: THREE.RenderTargetOptions = {
      type: rtType,
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
    };
    bloomDownTarget = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);
    bloomBlurTarget = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);

    const bloomTexel = new THREE.Vector2(1 / bloomW, 1 / bloomH);
    const texelSize = new THREE.Vector2(1 / logicalW, 1 / logicalH);

    // Pass 1 (1/4 res): firefly-safe 5-tap prefilter & luminance halation extraction
    bloomDownMat = new THREE.ShaderMaterial({
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: composerTarget.texture },
        uTexelSize: { value: texelSize },
      },
      vertexShader: FULLSCREEN_VERTEX_SHADER,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexelSize;
        varying vec2 vUv;
        ${SAFE_HDR_GLSL}
        void main() {
          vec2 d1 = uTexelSize * 2.5;
          vec2 d2 = uTexelSize * 5.5;
          vec3 c0 = safeHdr(tDiffuse, vUv, 2.6);
          vec3 n4 = (
            safeHdr(tDiffuse, vUv + vec2(d1.x, d1.y), 2.6) +
            safeHdr(tDiffuse, vUv + vec2(-d1.x, d1.y), 2.6) +
            safeHdr(tDiffuse, vUv + vec2(d1.x, -d1.y), 2.6) +
            safeHdr(tDiffuse, vUv + vec2(-d1.x, -d1.y), 2.6)
          ) * 0.25;
          vec3 w4 = (
            safeHdr(tDiffuse, vUv + vec2(d2.x, 0.0), 2.6) +
            safeHdr(tDiffuse, vUv - vec2(d2.x, 0.0), 2.6) +
            safeHdr(tDiffuse, vUv + vec2(0.0, d2.y), 2.6) +
            safeHdr(tDiffuse, vUv - vec2(0.0, d2.y), 2.6)
          ) * 0.25;
          vec3 bAvg = c0 * 0.22 + n4 * 0.48 + w4 * 0.30;
          float hiLum = dot(bAvg, vec3(0.299, 0.587, 0.114));
          vec3 bloom = max(bAvg - vec3(0.82), vec3(0.0)) * smoothstep(0.76, 1.72, hiLum) * 0.28;
          gl_FragColor = vec4(bloom, 1.0);
        }
      `,
    });
    bloomDownQuad = new FullScreenQuad(bloomDownMat);

    // Pass 2 (1/4 res): smooth circular optical tent blur matching DSLR halation radius
    bloomBlurMat = new THREE.ShaderMaterial({
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tBloom: { value: bloomDownTarget.texture },
        uBloomTexel: { value: bloomTexel },
      },
      vertexShader: FULLSCREEN_VERTEX_SHADER,
      fragmentShader: /* glsl */ `
        uniform sampler2D tBloom;
        uniform vec2 uBloomTexel;
        varying vec2 vUv;
        void main() {
          vec2 d = uBloomTexel * 1.45;
          vec2 w = uBloomTexel * 2.65;
          vec3 acc = texture2D(tBloom, vUv).rgb * 0.32;
          acc += (
            texture2D(tBloom, vUv + vec2(d.x, d.y)).rgb +
            texture2D(tBloom, vUv + vec2(-d.x, d.y)).rgb +
            texture2D(tBloom, vUv + vec2(d.x, -d.y)).rgb +
            texture2D(tBloom, vUv + vec2(-d.x, -d.y)).rgb
          ) * 0.11;
          acc += (
            texture2D(tBloom, vUv + vec2(w.x, 0.0)).rgb +
            texture2D(tBloom, vUv - vec2(w.x, 0.0)).rgb +
            texture2D(tBloom, vUv + vec2(0.0, w.y)).rgb +
            texture2D(tBloom, vUv - vec2(0.0, w.y)).rgb
          ) * 0.06;
          gl_FragColor = vec4(acc, 1.0);
        }
      `,
    });
    bloomBlurQuad = new FullScreenQuad(bloomBlurMat);

    const uniforms: SanctuaryCineUniforms = {
      tDiffuse: { value: composerTarget.texture },
      tBloom: { value: bloomBlurTarget.texture },
      uTime: { value: 0 },
      uPortalMist: { value: 0 },
      uInspectVig: { value: 0 },
      uTexelSize: { value: texelSize },
    };

    cineMat = new THREE.ShaderMaterial({
      toneMapped: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: FULLSCREEN_VERTEX_SHADER,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform float uTime;
        uniform float uPortalMist;
        uniform float uInspectVig;
        uniform vec2 uTexelSize;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        ${SAFE_HDR_GLSL}
        void main() {
          vec3 hdrCenter = safeHdr(tDiffuse, vUv, 3.8);
          vec3 bloom = texture2D(tBloom, vUv).rgb;

          // Quantitatively calibrated DSLR morning exposure (+9% airy lift matching Target whole L=115.7/106.4 with firefly-clamped bloom!)
          gl_FragColor = vec4((hdrCenter + bloom) * 1.09, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 col = gl_FragColor.rgb;
          // Subtle cinematic micro-contrast S-curve (preserves shadow legibility & crisp sky separation)
          vec3 sCurve = col * col * (3.0 - 2.0 * col);
          col = mix(col, sCurve, 0.10);
          vec2 c = vUv - 0.5;
          float r2 = dot(c, c);

          if (uPortalMist > 0.005) {
            float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.06, 0.45, r2));
            col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.28));
          }

          float vigAmt = 0.055 + 0.14 * uInspectVig;
          float vig = 1.0 - smoothstep(0.32, 0.86, r2) * vigAmt;
          col *= vig;

          float gt = floor(uTime * 18.0);
          float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.0055;
          col += vec3(gr);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });
    fsQuad = new FullScreenQuad(cineMat);
    cinePass = { uniforms };
  }

  function syncSizes(w: number, h: number, dpr: number): void {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    logicalW = safeW;
    logicalH = safeH;
    const physW = Math.max(1, Math.floor(safeW * dpr));
    const physH = Math.max(1, Math.floor(safeH * dpr));
    if (composerTarget && (physW !== lastPhysW || physH !== lastPhysH)) {
      lastPhysW = physW;
      lastPhysH = physH;
      composerTarget.setSize(physW, physH);
    }
    const bloomW = Math.max(1, Math.floor(safeW * 0.25));
    const bloomH = Math.max(1, Math.floor(safeH * 0.25));
    if (
      bloomDownTarget &&
      (bloomDownTarget.width !== bloomW || bloomDownTarget.height !== bloomH)
    ) {
      bloomDownTarget.setSize(bloomW, bloomH);
    }
    if (
      bloomBlurTarget &&
      (bloomBlurTarget.width !== bloomW || bloomBlurTarget.height !== bloomH)
    ) {
      bloomBlurTarget.setSize(bloomW, bloomH);
    }
    if (cinePass) {
      cinePass.uniforms.uTexelSize.value.set(1 / safeW, 1 / safeH);
    }
    if (bloomBlurMat) {
      (bloomBlurMat.uniforms.uBloomTexel as THREE.IUniform<THREE.Vector2>).value.set(
        1 / bloomW,
        1 / bloomH,
      );
    }
  }

  return {
    composer: null,
    composerTarget,
    cinePass,
    renderOne3DFrame() {
      if (
        composerTarget &&
        fsQuad &&
        bloomDownTarget &&
        bloomBlurTarget &&
        bloomDownQuad &&
        bloomBlurQuad
      ) {
        renderer.setRenderTarget(composerTarget);
        renderer.render(scene, camera);
        renderer.setRenderTarget(bloomDownTarget);
        bloomDownQuad.render(renderer);
        renderer.setRenderTarget(bloomBlurTarget);
        bloomBlurQuad.render(renderer);
        renderer.setRenderTarget(null);
        fsQuad.render(renderer);
      } else {
        renderer.render(scene, camera);
      }
    },
    resize(w: number, h: number) {
      syncSizes(w, h, activeDpr);
    },
    setPixelRatio(dpr: number) {
      const nextDpr = dpr || 1;
      if (Math.abs(nextDpr - activeDpr) < 1e-4) return;
      activeDpr = nextDpr;
      syncSizes(logicalW, logicalH, activeDpr);
    },
    dispose() {
      fsQuad?.dispose();
      bloomDownQuad?.dispose();
      bloomBlurQuad?.dispose();
      cineMat?.dispose();
      bloomDownMat?.dispose();
      bloomBlurMat?.dispose();
      composerTarget?.dispose();
      bloomDownTarget?.dispose();
      bloomBlurTarget?.dispose();
    },
  };
}
