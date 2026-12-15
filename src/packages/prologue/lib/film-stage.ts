/**
 * Shared WebGL2 Prologue Cinema × Dual-Slot Live 3D Stage.
 * - `rift-film-3d` (active default): 24.0s Poxiao cinema film (`THREE.VideoTexture`, portrait-safe framing) ->
 *   radial water-ripple refraction portal dissolve directly into `live_xuanyue_3d` (1:1 onto Act 0 `p=0.00`).
 * - `ginkgo-cinema-3d` (compatibility): real-time 3D Ginkgo-Taiji sequence (`createGinkgoPrologue3DRenderer`) ->
 *   radial water-ripple portal dissolve into `live_xuanyue_3d`.
 * - `anime-cinema-3d` (legacy compatibility): 2 layered anime key-art plates + 3 live 3D cuts.
 */

import * as THREE from 'three';
import { computeVideoFrameBand, lens, ramp } from './edit-timeline';
import { fragmentShader, riftFragmentShader, vertexShader } from './film-shader';
import type { GinkgoPrologue3DRenderer } from './ginkgo-prologue-3d';
import type { PlateStore } from './plate-store';
import type {
  Cinema3DCutRenderer,
  CutState,
  PlateCell,
  PrologueEdit,
  PrologueLive3DMode,
} from './types';
import type { VideoFilmController } from './video-film';

export interface FilmStageOptions {
  readonly renderer: THREE.WebGLRenderer | null;
  readonly media: PlateStore;
  readonly cinema3D?: Cinema3DCutRenderer | null;
  readonly videoFilm?: VideoFilmController | null;
  readonly reduced: boolean;
  readonly software: boolean;
  readonly matchPostFx?: boolean;
  readonly isReplay?: boolean;
  readonly gateLayer: HTMLElement;
  readonly onLoss?: () => void;
}

export interface FilmStage {
  readonly pointer: THREE.Vector2;
  render(cut: CutState, pos: number, time: number, dt: number, crossing?: number): void;
  resize(): void;
  homeDpr(): void;
  dispose(): void;
  canProject(): boolean;
  pulse(x: number, y: number): void;
}

interface FilmStageUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uPhotoA: THREE.IUniform<THREE.Texture>;
  readonly uPhotoB: THREE.IUniform<THREE.Texture>;
  readonly uFieldA: THREE.IUniform<THREE.Texture>;
  readonly uFieldB: THREE.IUniform<THREE.Texture>;
  readonly uLiveA: THREE.IUniform<THREE.Texture>;
  readonly uLiveB: THREE.IUniform<THREE.Texture>;
  readonly uFlow: THREE.IUniform<THREE.Texture>;
  readonly uFgPine: THREE.IUniform<THREE.Texture>;
  readonly uFgPetals: THREE.IUniform<THREE.Texture>;
  readonly uCropA: THREE.IUniform<THREE.Vector4>;
  readonly uCropB: THREE.IUniform<THREE.Vector4>;
  readonly uVideoBand: THREE.IUniform<THREE.Vector4>;
  readonly uTime: THREE.IUniform<number>;
  readonly uAspect: THREE.IUniform<number>;
  readonly uMix: THREE.IUniform<number>;
  readonly uFrom: THREE.IUniform<number>;
  readonly uTo: THREE.IUniform<number>;
  readonly uUA: THREE.IUniform<number>;
  readonly uUB: THREE.IUniform<number>;
  readonly uExit: THREE.IUniform<number>;
  readonly uHasLiveA: THREE.IUniform<number>;
  readonly uHasLiveB: THREE.IUniform<number>;
  readonly uLiveModeA: THREE.IUniform<number>;
  readonly uLiveModeB: THREE.IUniform<number>;
  readonly uHasVideoA: THREE.IUniform<number>;
  readonly uHasVideoB: THREE.IUniform<number>;
  readonly uVideoAspect: THREE.IUniform<number>;
  readonly uExposure: THREE.IUniform<number>;
  readonly uPostFxMatch: THREE.IUniform<number>;
  readonly uRippleCenter: THREE.IUniform<THREE.Vector2>;
  readonly uCamera: THREE.IUniform<THREE.Vector2>;
  readonly uSunA: THREE.IUniform<THREE.Vector2>;
  readonly uSunB: THREE.IUniform<THREE.Vector2>;
  readonly uGesture: THREE.IUniform<THREE.Vector4>;
}

interface FilmStageGpu {
  readonly scene: THREE.Scene;
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: FilmStageUniforms;
  readonly neutral: THREE.DataTexture;
  readonly emptyAlpha: THREE.DataTexture;
  readonly camera: THREE.OrthographicCamera;
}

function resolveLiveCutMode(
  flag: PrologueLive3DMode | boolean | undefined,
): PrologueLive3DMode | null {
  if (flag === 'ginkgo' || flag === 'zixiao' || flag === 'summit' || flag === 'xuanyue') {
    return flag;
  }
  if (flag === true) return 'zixiao';
  return null;
}

function liveCutModeCode(mode: PrologueLive3DMode | null): number {
  if (mode === 'zixiao') return 1;
  if (mode === 'summit') return 2;
  if (mode === 'xuanyue') return 3;
  if (mode === 'ginkgo') return 4;
  return 0;
}

export function createFilmStage({
  renderer,
  media,
  cinema3D = null,
  videoFilm = null,
  reduced,
  software,
  matchPostFx = !software,
  isReplay = false,
  gateLayer,
  onLoss,
}: FilmStageOptions): FilmStage {
  const peaks = gateLayer.querySelector<HTMLElement>('.gate-peaks');
  const base = gateLayer.querySelector<HTMLElement>('.gate-print');
  const poster = base?.querySelector<HTMLElement>('img') ?? null;
  const arch = gateLayer.querySelector<HTMLElement>('.gate-arch-wrap');
  const birds = gateLayer.querySelector<HTMLElement>('.gate-geese');
  const mist = gateLayer.querySelector<HTMLElement>('.portal-flash-veil');
  const canvas = renderer?.domElement ?? null;
  const savedDpr = renderer?.getPixelRatio() ?? 1;

  const textures = new Map<HTMLImageElement, THREE.Texture>();
  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(0.5, 0.5, 9, 0);

  let videoTexture: THREE.VideoTexture | null = null;
  let lastVideoTime = -1;
  let stageElapsed = 0;
  let ginkgo3D: GinkgoPrologue3DRenderer | null = null;
  let ginkgoLoadStarted = false;
  let disposed = false;
  let useGL = Boolean(renderer && !reduced);
  let lost = false;
  let fallback = false;
  let ratio = 16 / 9;
  let maxPixels = software ? 420000 : 1280000;
  let slowFrames = 0;
  let cx = 0;
  let cy = 0;
  let lastBird = '';
  let currentPrint: HTMLImageElement | null = null;
  let mountedVideoEl: HTMLVideoElement | null = null;
  let gpu: FilmStageGpu | null = null;

  function resize(): void {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost) return;
    // Keep hardware DPR pinned to savedDpr during rift-film-3d so entering live_xuanyue_3d
    // never triggers a mid-transition drawingBuffer resize or MSAA target reallocation.
    const isRiftFilm = media.getEdit()?.mode === 'rift-film-3d';
    if (isRiftFilm && !software && maxPixels >= 1280000) {
      homeDpr();
      return;
    }
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Math.min(Math.sqrt(maxPixels / Math.max(1, w * h)), deviceDpr, 1.75);
    if (Math.abs(renderer.getPixelRatio() - dpr) > 0.01) {
      renderer.setPixelRatio(dpr);
    }
  }

  function homeDpr(): void {
    if (renderer && savedDpr !== renderer.getPixelRatio()) {
      renderer.setPixelRatio(savedDpr);
    }
  }

  function setup(): FilmStageGpu {
    const neutral = new THREE.DataTexture(new Uint8Array([95, 104, 0, 0]), 1, 1);
    neutral.needsUpdate = true;
    const emptyAlpha = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    emptyAlpha.needsUpdate = true;

    const uniforms: FilmStageUniforms = {
      uPhotoA: { value: neutral },
      uPhotoB: { value: neutral },
      uFieldA: { value: neutral },
      uFieldB: { value: neutral },
      uLiveA: { value: neutral },
      uLiveB: { value: neutral },
      uFlow: { value: neutral },
      uFgPine: { value: emptyAlpha },
      uFgPetals: { value: emptyAlpha },
      uCropA: { value: new THREE.Vector4() },
      uCropB: { value: new THREE.Vector4() },
      uVideoBand: { value: new THREE.Vector4(1, 0, 1, 0) },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uMix: { value: 0 },
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uUA: { value: 0 },
      uUB: { value: 0 },
      uExit: { value: 0 },
      uHasLiveA: { value: 0 },
      uHasLiveB: { value: 0 },
      uLiveModeA: { value: 0 },
      uLiveModeB: { value: 0 },
      uHasVideoA: { value: 0 },
      uHasVideoB: { value: 0 },
      uVideoAspect: { value: videoFilm?.getAspect() ?? 2.352941 },
      uExposure: { value: renderer?.toneMappingExposure ?? 0.96 },
      uPostFxMatch: { value: matchPostFx ? 1.0 : 0.0 },
      uRippleCenter: { value: new THREE.Vector2(0.54, 0.56) },
      uCamera: { value: new THREE.Vector2() },
      uSunA: { value: new THREE.Vector2(0.82, 0.22) },
      uSunB: { value: new THREE.Vector2(0.67, 0.37) },
      uGesture: { value: pulse },
    };

    const useLeanRiftShader = media.getEdit()?.mode === 'rift-film-3d';
    const material = new THREE.ShaderMaterial({
      name: useLeanRiftShader ? 'WudangRiftFilmPrint' : 'WudangRiftCinema3DPrint',
      uniforms,
      vertexShader,
      fragmentShader: useLeanRiftShader ? riftFragmentShader : fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);

    const created: FilmStageGpu = {
      scene,
      mesh,
      material,
      uniforms,
      neutral,
      emptyAlpha,
      camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    };
    gpu = created;
    return created;
  }

  function texture(
    activeGpu: FilmStageGpu,
    img: HTMLImageElement | null,
    repeat = false,
  ): THREE.Texture {
    if (!img) return activeGpu.neutral;
    const cached = textures.get(img);
    if (cached) return cached;
    const tx = new THREE.Texture(img);
    tx.flipY = false;
    tx.minFilter = THREE.LinearFilter;
    tx.magFilter = THREE.LinearFilter;
    tx.generateMipmaps = false;
    if (repeat) {
      tx.wrapS = THREE.RepeatWrapping;
      tx.wrapT = THREE.RepeatWrapping;
    }
    tx.needsUpdate = true;
    textures.set(img, tx);
    return tx;
  }

  function ensureVideoTexture(): THREE.VideoTexture | null {
    if (!videoFilm || videoFilm.hasFailed()) return null;
    const el = videoFilm.getVideoElement();
    if (!videoTexture) {
      if (!videoFilm.isReady() || !el || el.readyState < 2 || el.videoWidth <= 0) return null;
      const tx = new THREE.VideoTexture(el);
      tx.flipY = false;
      tx.minFilter = THREE.LinearFilter;
      tx.magFilter = THREE.LinearFilter;
      tx.generateMipmaps = false;
      tx.colorSpace = THREE.NoColorSpace;
      tx.needsUpdate = true;
      videoTexture = tx;
      lastVideoTime = el.currentTime;
      return videoTexture;
    }
    if (!el || el.videoWidth <= 0 || el.readyState < 2 || el.seeking) {
      // Hold the last decoded GPU video frame across seeks/rebuffer so chapter clicks,
      // wheel scrubs, or drags never flash back to frame-0 poxiao-poster.webp (bronze bell).
      return videoTexture;
    }
    const curTime = el.currentTime;
    if (curTime !== lastVideoTime) {
      videoTexture.needsUpdate = true;
      lastVideoTime = curTime;
    }
    return videoTexture;
  }

  function bindShot(
    activeGpu: FilmStageGpu,
    suffix: 'A' | 'B',
    slot: 0 | 1,
    idx: number,
    shotU: number,
    edit: PrologueEdit,
    frame: number,
    time: number,
    dt: number,
    crossing: number,
  ): number {
    const u = activeGpu.uniforms;
    const shot = idx >= 0 ? edit.shots[idx] : undefined;
    const sun = shot?.sun ?? [0.75, 0.25];
    const sunUniform = suffix === 'A' ? u.uSunA : u.uSunB;
    const liveUniform = suffix === 'A' ? u.uLiveA : u.uLiveB;
    const hasLiveUniform = suffix === 'A' ? u.uHasLiveA : u.uHasLiveB;
    const liveModeUniform = suffix === 'A' ? u.uLiveModeA : u.uLiveModeB;
    const hasVideoUniform = suffix === 'A' ? u.uHasVideoA : u.uHasVideoB;
    const photoUniform = suffix === 'A' ? u.uPhotoA : u.uPhotoB;
    const fieldUniform = suffix === 'A' ? u.uFieldA : u.uFieldB;
    const cropUniform = suffix === 'A' ? u.uCropA : u.uCropB;

    sunUniform.value.set(sun[0], sun[1]);

    const liveMode = resolveLiveCutMode(shot?.live3d);
    if (liveMode === 'ginkgo' && renderer) {
      if (!ginkgo3D && !ginkgoLoadStarted && !disposed) {
        ginkgoLoadStarted = true;
        const backdropSrc = shot?.src;
        const backdropIdx = idx;
        void import('./ginkgo-prologue-3d')
          .then(({ createGinkgoPrologue3DRenderer }) => {
            if (disposed || !renderer) return;
            const instance = createGinkgoPrologue3DRenderer({
              renderer,
              backdropUrl: backdropSrc,
              isSoftwareWebGL: software,
            });
            instance.warm(media.get(backdropIdx)?.img ?? null);
            ginkgo3D = instance;
          })
          .catch(() => {
            ginkgoLoadStarted = false;
          });
      }
      const ginkgoTex = ginkgo3D
        ? ginkgo3D.render({
            u: shotU,
            t: time,
            dt,
            pointerX: cx,
            pointerY: cy,
            backdropImage: media.get(idx)?.img ?? null,
          })
        : null;
      if (ginkgoTex && ginkgo3D) {
        ginkgo3D.getRippleOriginUv(u.uRippleCenter.value);
        liveUniform.value = ginkgoTex;
        hasLiveUniform.value = 1.0;
        liveModeUniform.value = liveCutModeCode('ginkgo');
        hasVideoUniform.value = 0.0;
        photoUniform.value = activeGpu.neutral;
        fieldUniform.value = activeGpu.neutral;
        cropUniform.value.set(0, 0, 1, 1);
        return idx;
      }
    } else if (liveMode && liveMode !== 'ginkgo' && cinema3D) {
      if (liveMode === 'xuanyue') {
        // Restore native Act 0 DPR as soon as Xuanyue cloud-break starts so landing has zero sharpness pop
        homeDpr();
      }
      // For Xuanyue Landing, glide continuously across both tail frames (0..0.45) and crossing (0.45..1.0)
      // with C1-matched speed right into exact Act 0 p=0.00!
      const liveU = liveMode === 'xuanyue' ? Math.min(1, shotU * 0.45 + crossing * 0.55) : shotU;
      const liveTex = cinema3D.renderCut({ slot, mode: liveMode, u: liveU, t: time, dt });
      if (liveTex) {
        liveUniform.value = liveTex;
        hasLiveUniform.value = 1.0;
        liveModeUniform.value = liveCutModeCode(liveMode);
        hasVideoUniform.value = 0.0;
        photoUniform.value = activeGpu.neutral;
        fieldUniform.value = activeGpu.neutral;
        cropUniform.value.set(0, 0, 1, 1);
        return idx;
      }
    }

    liveUniform.value = activeGpu.neutral;
    hasLiveUniform.value = 0.0;
    liveModeUniform.value = 0.0;

    if (shot?.video) {
      // Project the ginkgo leaf water-touchdown UV (0.585, 0.525) into screen-space uRippleCenter
      // using the shared borderless ink-mist band geometry so video and ripple portal stay pixel-locked.
      const vAspect = Math.max(1.0, videoFilm?.getAspect() ?? edit.video?.aspect ?? 2.352941);
      const vidTex = ensureVideoTexture();
      const posterCell = vidTex ? null : media.get(idx);
      const effectiveAspect = vidTex
        ? vAspect
        : posterCell?.img
          ? posterCell.img.naturalWidth / Math.max(1, posterCell.img.naturalHeight)
          : vAspect;
      const band = computeVideoFrameBand(ratio, effectiveAspect);
      u.uVideoBand.value.set(band.bandZoom, band.y0, band.bandH, band.feather);

      const leafU = 0.585;
      const leafV = 0.525;
      if (band.banded) {
        const apX = (leafU - 0.5) * band.bandZoom + 0.5;
        const apY = band.y0 + leafV * band.bandH;
        u.uRippleCenter.value.set(
          Math.min(0.92, Math.max(0.08, apX)),
          Math.min(0.92, Math.max(0.08, apY)),
        );
      } else {
        const scaleY = effectiveAspect / Math.max(0.01, ratio);
        const apY = (leafV - 0.5) / scaleY + 0.5;
        u.uRippleCenter.value.set(
          Math.min(0.92, Math.max(0.08, leafU)),
          Math.min(0.92, Math.max(0.08, apY)),
        );
      }

      if (vidTex) {
        hasVideoUniform.value = 1.0;
        u.uVideoAspect.value = effectiveAspect;
        photoUniform.value = vidTex;
        fieldUniform.value = activeGpu.neutral;
        cropUniform.value.set(0, 0, 1, 1);
        return idx;
      }
      // Graceful poster-frame fallback while video buffers or if media decode is unavailable
      if (posterCell?.img) {
        hasVideoUniform.value = 1.0;
        u.uVideoAspect.value = effectiveAspect;
        photoUniform.value = texture(activeGpu, posterCell.img);
        fieldUniform.value = activeGpu.neutral;
        cropUniform.value.set(0, 0, 1, 1);
        return idx;
      }
    }

    hasVideoUniform.value = 0.0;
    const fallbackIdx = shot?.live3d ? 0 : idx;
    const cell = media.get(fallbackIdx);
    const fallbackShot = fallbackIdx >= 0 ? edit.shots[fallbackIdx] : undefined;
    if (!cell || !cell.img || !fallbackShot) {
      photoUniform.value = activeGpu.neutral;
      fieldUniform.value = activeGpu.neutral;
      cropUniform.value.set(0, 0, 1, 1);
      return fallbackIdx;
    }

    const { img, map, tall } = cell;
    const plateAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const crop = lens(fallbackShot, frame, ratio, plateAspect, tall);
    photoUniform.value = texture(activeGpu, img);
    fieldUniform.value = texture(activeGpu, map);
    cropUniform.value.set(crop[0], crop[1], crop[2], crop[3]);
    return fallbackIdx;
  }

  function paint(cut: CutState, _pos: number, time: number, dt: number, crossing: number): void {
    const edit = media.getEdit();
    if (!edit || !renderer) return;
    const activeGpu = gpu ?? setup();
    const u = activeGpu.uniforms;

    const fromId = bindShot(activeGpu, 'A', 0, cut.a, cut.uA, edit, cut.frame, time, dt, crossing);
    let toId = -1;
    if (cut.b >= 0) {
      // Reuse slot 0 when cut A is video/plate (not cinema3D) so live_xuanyue_3d uses ONE MSAA target
      // across both the ripple overlap (frames 556..594) and pure landing (frames 595..611)!
      const cutAUsesCinema3D = Boolean(
        u.uHasLiveA.value > 0.5 && u.uLiveModeA.value > 0.5 && u.uLiveModeA.value < 3.5,
      );
      const slotB: 0 | 1 = cutAUsesCinema3D ? 1 : 0;
      toId = bindShot(activeGpu, 'B', slotB, cut.b, cut.uB, edit, cut.frame, time, dt, crossing);
    } else {
      u.uLiveB.value = activeGpu.neutral;
      u.uHasLiveB.value = 0.0;
      u.uLiveModeB.value = 0.0;
      u.uHasVideoB.value = 0.0;
    }

    u.uFrom.value = fromId;
    u.uTo.value = toId;
    u.uMix.value = cut.b >= 0 ? cut.blend : 0;
    u.uUA.value = cut.uA;
    u.uUB.value = cut.uB;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(
      0.011 * Math.sin(time * 0.48) - 0.032 * cx,
      0.005 * Math.cos(0.64 * time) - 0.02 * cy,
    );
    u.uFlow.value = texture(activeGpu, media.layer('breath'), true);
    const fgPineImg = media.layer('fgPine');
    const fgPetalsImg = media.layer('fgPetals');
    u.uFgPine.value = fgPineImg ? texture(activeGpu, fgPineImg) : activeGpu.emptyAlpha;
    u.uFgPetals.value = fgPetalsImg ? texture(activeGpu, fgPetalsImg) : activeGpu.emptyAlpha;
    u.uExit.value = crossing;
    u.uExposure.value = renderer.toneMappingExposure ?? 0.96;

    const debug = renderer.debug;
    const previous = debug.onShaderError;
    let failed = false;
    try {
      debug.onShaderError = (gl, program, vertex, fragment) => {
        failed = true;
        previous?.(gl, program, vertex, fragment);
      };
      renderer.setRenderTarget(null);
      renderer.render(activeGpu.scene, activeGpu.camera);
    } finally {
      debug.onShaderError = previous;
    }
    if (failed) throw new Error('Prologue cinema 3D shader unavailable');
  }

  function print(cut: CutState, crossing: number): void {
    const edit = media.getEdit();
    if (!edit) return;
    const shotA = cut.a >= 0 ? edit.shots[cut.a] : undefined;

    // 2D fallback with native <video> when WebGL is unavailable and video is ready (non-reduced)
    const videoEl =
      !reduced && shotA?.video && videoFilm?.isReady() ? videoFilm.getVideoElement() : null;
    if (base && videoEl) {
      if (mountedVideoEl !== videoEl) {
        for (const el of base.querySelectorAll('.gate-still')) el.remove();
        videoEl.className = 'gate-video';
        base.append(videoEl);
        mountedVideoEl = videoEl;
        currentPrint = null;
      }
      const videoFadeOut = cut.b >= 0 ? 1 - cut.blend : 1;
      videoEl.style.opacity = String(videoFadeOut);
      if (arch) arch.style.opacity = '0';
      if (mist) {
        mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.72);
      }
      gateLayer.style.opacity = String(1 - ramp(0.06, 0.96, crossing));
      return;
    }

    if (mountedVideoEl) {
      mountedVideoEl.remove();
      mountedVideoEl = null;
    }

    const idxA = shotA?.live3d ? 0 : cut.a;
    const shotB = cut.b >= 0 ? edit.shots[cut.b] : undefined;
    const idxB = shotB?.live3d ? 0 : cut.b;
    const a = media.get(idxA);
    const b = idxB >= 0 && idxB !== idxA ? media.get(idxB) : null;

    const positionPlate = (pic: PlateCell | null, index: number, alpha: number): void => {
      const shot = index >= 0 ? edit.shots[index] : undefined;
      if (!pic || !pic.img || !shot) return;
      const { img, tall } = pic;
      const plateAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const [x, y, w, h] = lens(shot, cut.frame, ratio, plateAspect, tall, reduced);
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate3d(${(-100 * x) / w}%,${(-100 * y) / h}%,0) scale(${1 / w},${1 / h})`;
      img.style.opacity = String(alpha);
    };

    if (base) {
      const existingIncoming = base.querySelector('.gate-incoming');
      if ((a?.img ?? null) !== currentPrint || (b?.img ?? null) !== existingIncoming) {
        for (const el of base.querySelectorAll('.gate-still')) {
          el.remove();
        }
        if (a?.img) {
          a.img.className = 'gate-still';
          base.append(a.img);
        }
        if (b?.img) {
          b.img.className = 'gate-still gate-incoming';
          base.append(b.img);
        }
        currentPrint = a?.img ?? null;
      }
    }

    positionPlate(a, idxA, 1);
    positionPlate(b, idxB, cut.blend);

    if (!a && !reduced && poster) {
      poster.style.transform = `scale(1.038) translate3d(${cx * -0.76}%,${cy * -0.58}%,0)`;
    }

    if (arch) arch.style.opacity = '0';
    if (mist) {
      mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.72);
    }
    gateLayer.style.opacity = String(1 - ramp(0.06, 0.96, crossing));
  }

  function contactPrint(): void {
    gateLayer.hidden = false;
    gateLayer.classList.remove('has-film', 'has-video');
    fallback = true;
    useGL = false;
  }

  function render(cut: CutState, pos: number, time: number, dt: number, crossing = 0): void {
    const edit = media.getEdit();
    const isRiftFilm = edit?.mode === 'rift-film-3d';
    const isFullBleedCinema = isRiftFilm || edit?.mode === 'ginkgo-cinema-3d';
    stageElapsed += Math.max(0, dt);

    if (birds) {
      const bird = isFullBleedCinema ? '0' : (1 - ramp(0.28, 0.56, pos)).toFixed(3);
      if (bird !== lastBird) {
        birds.style.opacity = bird;
        lastBird = bird;
      }
      if (reduced) birds.style.opacity = '0';
    }

    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 5);
    cx += (pointer.x - cx) * damp;
    cy += (pointer.y - cy) * damp;
    pulse.z += dt;

    if (useGL && cut.a >= 0 && !lost) {
      // Never reallocate the WebGL drawing buffer mid-video on hardware rift-film-3d
      const allowDynamicDprDrop = !(isRiftFilm && !software);
      if (
        allowDynamicDprDrop &&
        crossing === 0 &&
        maxPixels > 320000 &&
        dt > 0.061 &&
        ++slowFrames >= 9
      ) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * 0.57);
        resize();
      } else if (dt < 0.044) {
        slowFrames = Math.max(0, slowFrames - 1);
      }
      try {
        paint(cut, pos, time, dt, crossing);
        // On first entry from Hero in rift-film-3d, keep the live Hero bell cover (.gate-peaks)
        // intact until the prologue video decodes frame 0 (capped at 480ms) so the canvas never
        // flashes a static poster before snapping to moving video.
        const awaitingFirstVideoFrame = Boolean(
          isRiftFilm &&
          !isReplay &&
          videoFilm &&
          !videoFilm.hasFailed() &&
          !videoTexture &&
          stageElapsed < 0.48,
        );
        if (!awaitingFirstVideoFrame) {
          gateLayer.classList.toggle('has-video', isFullBleedCinema);
          if (fallback || !gateLayer.classList.contains('has-film')) {
            fallback = false;
            gateLayer.style.opacity = '';
            gateLayer.classList.add('has-film');
          }
        }
        return;
      } catch (error: unknown) {
        console.warn('[序] 使用平面画幅', error);
        contactPrint();
      }
    }

    gateLayer.classList.remove('has-video');
    print(cut, crossing);
  }

  function contextLost(): void {
    lost = true;
    contactPrint();
    onLoss?.();
  }

  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', contextLost);
  }
  if (isReplay && useGL) {
    // Replaying prologue via WebGL: keep the Hero bell DOM cover (#gateLayer) hidden
    // so #dawnPrint never pops onto screen over the replay.
    gateLayer.hidden = true;
    gateLayer.classList.add('projecting', 'has-film', 'has-video');
  } else {
    gateLayer.hidden = false;
    gateLayer.style.opacity = '';
    gateLayer.classList.add('projecting');
  }
  resize();

  function dispose(): void {
    disposed = true;
    if (canvas && typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('webglcontextlost', contextLost);
    }
    gateLayer.hidden = true;
    gateLayer.classList.remove('projecting', 'has-film', 'has-video');
    gateLayer.style.opacity = '';
    if (peaks) peaks.style.transform = '';
    if (birds) birds.style.opacity = '';
    if (mist) mist.style.opacity = '0';
    if (arch) {
      arch.replaceChildren();
      arch.style.opacity = '';
    }
    if (mountedVideoEl) {
      mountedVideoEl.remove();
      mountedVideoEl = null;
    }
    if (base) {
      for (const el of base.querySelectorAll('.gate-still, .gate-video')) {
        el.remove();
      }
    }
    videoTexture?.dispose();
    videoTexture = null;
    lastVideoTime = -1;
    ginkgo3D?.dispose();
    ginkgo3D = null;
    ginkgoLoadStarted = false;
    for (const tx of textures.values()) tx.dispose();
    textures.clear();
    gpu?.neutral.dispose();
    gpu?.emptyAlpha.dispose();
    gpu?.material.dispose();
    gpu?.mesh.geometry.dispose();
    gpu = null;
    cinema3D?.dispose();
    homeDpr();
  }

  return {
    pointer,
    render,
    resize,
    homeDpr,
    dispose,
    canProject: () => useGL && !lost,
    pulse(x: number, y: number): void {
      pulse.set(x, y, 0.001, 0.96);
    },
  };
}
