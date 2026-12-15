import type * as THREE from 'three';

/**
 * Two-Tier Incremental GPU Texture/Shader Warmup & Scene GPU Disposal.
 *
 * - Tier 1 (`warmUpCoreEntry`): uploads ONLY visible Act 1 textures and (on hardware
 *   WebGL) compiles ONLY visible Act 1 materials before rendering 1 initial frame.
 * - Tier 2 (`scheduleBackgroundWarmup`): compiles hidden Acts 2-4 materials 1-2 per
 *   idle slice after entry unlocks, pausing during scroll/hidden tabs and aborting
 *   cleanly on disposal or cancellation.
 */

export interface PreloaderRendererPort {
  getContext?(): unknown;
  getRenderTarget?(): THREE.WebGLRenderTarget | null;
  setRenderTarget?(target: THREE.WebGLRenderTarget | null): void;
  initTexture?(texture: THREE.Texture): void;
  compile?(scene: THREE.Object3D, camera: THREE.Camera, targetScene?: THREE.Scene | null): unknown;
  compileAsync?(
    scene: THREE.Object3D,
    camera: THREE.Camera,
    targetScene?: THREE.Scene | null,
  ): Promise<unknown>;
  dispose?(): void;
}

export interface WarmupTargetsResult {
  readonly textures: THREE.Texture[];
  readonly compileTargets: THREE.Object3D[];
}

export interface WarmUpCoreEntryOptions {
  readonly renderer: PreloaderRendererPort | null;
  readonly scene: THREE.Scene | null;
  readonly camera: THREE.Camera | null;
  readonly targetRenderTarget?: THREE.WebGLRenderTarget | null;
  readonly beforeCompile?: (() => void | Promise<void>) | null;
  readonly renderOneFrame?: (() => void) | null;
  readonly getPageDisposed?: () => boolean;
  readonly isMobile?: boolean;
  readonly onProgress?: (fraction: number) => void;
  readonly onNote?: (note: string) => void;
}

export interface BackgroundWarmupOptions {
  readonly renderer: PreloaderRendererPort | null;
  readonly scene: THREE.Scene | null;
  readonly camera: THREE.Camera | null;
  readonly targetRenderTarget?: THREE.WebGLRenderTarget | null;
  readonly getPageDisposed?: () => boolean;
  readonly shouldPause?: () => boolean;
  readonly onComplete?: () => void;
  readonly materialsPerSlice?: number;
  readonly texturesPerSlice?: number;
  readonly sliceCooldownMs?: number;
}

export interface BackgroundWarmupHandle {
  cancel(): void;
  isCancelled(): boolean;
  isDone(): boolean;
  getRemainingCount(): number;
  enqueueObject?(obj: THREE.Object3D): void;
  enqueueTexture?(tex: THREE.Texture): void;
}

export interface DisposableLike {
  dispose?(): void;
}

export interface DisposeSceneGpuResourcesOptions {
  readonly scene?: THREE.Scene | null;
  readonly renderer?: PreloaderRendererPort | null;
  readonly disposables?: readonly (DisposableLike | null | undefined)[];
  readonly extraTextures?: readonly (THREE.Texture | null | undefined)[];
}

const SOFTWARE_WEBGL_RE = /swiftshader|llvmpipe|software|mesa offscreen|subzero/i;

const TEX_MATERIAL_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'bumpMap',
] as const;

type MaterialInspectionView = THREE.Material & {
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
  emissiveMap?: THREE.Texture | null;
  alphaMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  bumpMap?: THREE.Texture | null;
  uniforms?: Record<string, { value?: unknown } | undefined>;
  vertexShader?: string;
  fragmentShader?: string;
  isShaderMaterial?: boolean;
  isRawShaderMaterial?: boolean;
  clearcoat?: number;
  alphaTest?: number;
  flatShading?: boolean;
  fog?: boolean;
};

type RenderableObject3D = THREE.Object3D & {
  material?: THREE.Material | THREE.Material[];
  geometry?: THREE.BufferGeometry;
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  isPoints?: boolean;
  isLine?: boolean;
  isSprite?: boolean;
};

interface WebGLContextLike {
  readonly RENDERER?: number;
  getParameter?(pname: number): unknown;
  getExtension?(name: string): { readonly UNMASKED_RENDERER_WEBGL?: number } | null;
}

// Monotonic identity map for custom onBeforeCompile hooks (collision-free, zero Function.prototype.toString overhead).
const onBeforeCompileIds = new WeakMap<(...args: never[]) => unknown, number>();
let nextOnBeforeCompileId = 1;

function getOnBeforeCompileId(mat: MaterialInspectionView): number {
  const proto = Object.getPrototypeOf(mat) as { onBeforeCompile?: unknown } | null;
  const fn = mat.onBeforeCompile;
  if (typeof fn !== 'function' || fn === proto?.onBeforeCompile) return 0;
  const fnRef = fn as unknown as (...args: never[]) => unknown;
  let id = onBeforeCompileIds.get(fnRef);
  if (id === undefined) {
    id = nextOnBeforeCompileId++;
    onBeforeCompileIds.set(fnRef, id);
  }
  return id;
}

function isTextureReady(val: unknown): val is THREE.Texture {
  if (typeof val !== 'object' || val === null) return false;
  const candidate = val as { isTexture?: unknown; image?: unknown };
  return candidate.isTexture === true && Boolean(candidate.image);
}

function isTextureLike(val: unknown): val is THREE.Texture {
  if (typeof val !== 'object' || val === null) return false;
  return (val as { isTexture?: unknown }).isTexture === true;
}

function collectTexturesFromMaterial(
  mat: THREE.Material | null | undefined,
  outSet: Set<THREE.Texture>,
): void {
  if (!mat) return;
  const m = mat as MaterialInspectionView;
  for (const k of TEX_MATERIAL_KEYS) {
    const tx = m[k];
    if (isTextureReady(tx)) outSet.add(tx);
  }
  if (m.uniforms) {
    for (const u of Object.values(m.uniforms)) {
      const v = u?.value;
      if (isTextureReady(v)) outSet.add(v);
    }
  }
}

function getMaterialProgramKey(mat: THREE.Material, obj?: RenderableObject3D): string {
  const m = mat as MaterialInspectionView;
  const customKey = typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : '';
  const inst = obj?.isInstancedMesh ? 1 : 0;
  const recvShadow = obj?.receiveShadow ? 1 : 0;
  if (m.isShaderMaterial || m.isRawShaderMaterial) {
    const vs = m.vertexShader ?? '';
    const fs = m.fragmentShader ?? '';
    return `${m.type}|${customKey}|${inst}|${vs.length}:${vs.slice(0, 64)}|${fs.length}:${fs.slice(-64)}|${Boolean(m.fog)}|${Boolean(m.transparent)}|${m.side}|${Boolean(m.toneMapped)}`;
  }
  const obcId = getOnBeforeCompileId(m);
  const hasTangent = Boolean(obj?.geometry?.attributes?.tangent);
  return `${m.type}|${customKey}|${obcId}|${inst}${recvShadow}${Number((m.alphaTest ?? 0) > 0)}${Number(hasTangent)}|${Number(Boolean(m.map))}${Number(Boolean(m.normalMap))}${Number(Boolean(m.roughnessMap))}${Number(Boolean(m.metalnessMap))}${Number(Boolean(m.emissiveMap))}${Number(Boolean(m.alphaMap))}${Number(Boolean(m.aoMap))}${Number(Boolean(m.bumpMap))}${Number(Boolean(m.vertexColors))}${Number(Boolean(m.fog))}${Number(Boolean(m.transparent))}${Number(Boolean(m.flatShading))}${Number((m.clearcoat ?? 0) > 0)}|${m.side}`;
}

type VisitVisibilityFilter = 'visible-only' | 'hidden-only' | 'all';

function visitRenderables(
  root: THREE.Object3D,
  filter: VisitVisibilityFilter,
  onRenderable: (obj: RenderableObject3D, mats: readonly THREE.Material[]) => void,
): void {
  function walk(obj: THREE.Object3D | undefined, ancestorHidden: boolean): void {
    if (!obj) return;
    const isHidden = ancestorHidden || obj.visible === false;
    if (filter === 'visible-only' && isHidden) return;
    const renderable = obj as RenderableObject3D;
    if (
      (filter !== 'hidden-only' || isHidden) &&
      renderable.material &&
      (renderable.isMesh || renderable.isPoints || renderable.isLine || renderable.isSprite)
    ) {
      const mats = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      onRenderable(renderable, mats);
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i += 1) {
      walk(children[i], isHidden);
    }
  }
  walk(root, false);
}

function collectWarmupTargets(
  root: THREE.Object3D,
  filter: VisitVisibilityFilter,
  seenPrograms: Set<string>,
  skipTextures?: ReadonlySet<THREE.Texture>,
): WarmupTargetsResult {
  const texSet = new Set<THREE.Texture>();
  const matTexScratch = new Set<THREE.Texture>();
  const compileTargets: THREE.Object3D[] = [];

  visitRenderables(root, filter, (renderable, mats) => {
    let hasNewProg = false;
    for (const m of mats) {
      if (!m || m.visible === false) continue;
      if (skipTextures) {
        matTexScratch.clear();
        collectTexturesFromMaterial(m, matTexScratch);
        for (const tx of matTexScratch) {
          if (!skipTextures.has(tx)) texSet.add(tx);
        }
      } else {
        collectTexturesFromMaterial(m, texSet);
      }
      const key = getMaterialProgramKey(m, renderable);
      if (!seenPrograms.has(key)) {
        seenPrograms.add(key);
        hasNewProg = true;
      }
    }
    if (hasNewProg) compileTargets.push(renderable);
  });

  return {
    textures: Array.from(texSet),
    compileTargets,
  };
}

/**
 * Walks ONLY visible subtrees of `root` and returns unique ready textures and representative
 * compile targets per unique material program.
 */
export function collectVisibleWarmupTargets(root: THREE.Object3D): WarmupTargetsResult {
  return collectWarmupTargets(root, 'visible-only', new Set<string>());
}

/**
 * Yields the specified number of animation frames (`requestAnimationFrame`), resolving immediately
 * in headless Node environments without `requestAnimationFrame`.
 */
export function yieldToPaint(frames = 1): Promise<void> {
  const count = Math.max(1, frames | 0);
  if (typeof requestAnimationFrame !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let left = count;
    const step = (): void => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/**
 * Detects software WebGL rasterizers (`swiftshader`, `llvmpipe`, `software`, `mesa offscreen`, `subzero`)
 * so heavy shader precompilation is bypassed instead of freezing headless/software Chromium.
 */
export function detectSoftwareWebGL(renderer: PreloaderRendererPort | null | undefined): boolean {
  if (!renderer || typeof renderer.getContext !== 'function') return false;
  try {
    const rawGl = renderer.getContext();
    if (!rawGl || typeof rawGl !== 'object') return false;
    const gl = rawGl as WebGLContextLike;
    const parts: string[] = [];

    if (typeof gl.getExtension === 'function' && typeof gl.getParameter === 'function') {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext && typeof ext.UNMASKED_RENDERER_WEBGL === 'number') {
        const unmasked = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string') parts.push(unmasked);
      }
    }

    if (typeof gl.getParameter === 'function' && typeof gl.RENDERER === 'number') {
      const rendererName = gl.getParameter(gl.RENDERER);
      if (typeof rendererName === 'string') parts.push(rendererName);
    }

    return parts.some((text) => SOFTWARE_WEBGL_RE.test(text));
  } catch {
    return false;
  }
}

/**
 * Tier 1 Warmup: creates fallback RoomEnvironment IBL, uploads ONLY currently visible Act 1
 * textures, compiles ONLY visible Act 1 materials on hardware WebGL (skipped on software WebGL),
 * and renders 1 initial frame before Hero entry unlocks.
 */
export async function warmUpCoreEntry({
  renderer,
  scene,
  camera,
  targetRenderTarget = null,
  beforeCompile = null,
  renderOneFrame = null,
  getPageDisposed = () => false,
  isMobile = false,
  onProgress = () => {},
  onNote = () => {},
}: WarmUpCoreEntryOptions): Promise<void> {
  if (!renderer || !scene || !camera || getPageDisposed()) return;

  const isSoftware = detectSoftwareWebGL(renderer);
  const compileShaders = !isSoftware;

  if (compileShaders && typeof beforeCompile === 'function') {
    onNote('正在凝练武当晨岚天光与环境反射……');
    try {
      await beforeCompile();
    } catch {
      // keep boot resilient if fallback setup throws
    }
    await yieldToPaint(1);
    if (getPageDisposed()) return;
  }

  scene.updateMatrixWorld?.(true);
  const { textures, compileTargets } = collectVisibleWarmupTargets(scene);

  const texWeight = compileShaders ? 0.28 : 0.9;
  const texturesPerFrame = isMobile ? 3 : 5;
  onNote('正在温润青石纹理与水镜倒影……');
  if (compileShaders && typeof renderer.initTexture === 'function' && textures.length > 0) {
    for (let i = 0; i < textures.length; i += texturesPerFrame) {
      if (getPageDisposed()) return;
      const end = Math.min(textures.length, i + texturesPerFrame);
      for (let j = i; j < end; j += 1) {
        const tx = textures[j];
        if (!tx) continue;
        try {
          renderer.initTexture(tx);
        } catch {
          // ignore individual texture init errors
        }
      }
      onProgress(texWeight * (end / textures.length));
      await yieldToPaint(1);
    }
  } else {
    onProgress(texWeight);
  }

  if (compileShaders) {
    onNote('正在点亮玄岳山门晨光与石阶……');
    if (compileTargets.length > 0) {
      const materialsPerBatch = 4;
      const hasAsync = typeof renderer.compileAsync === 'function';
      const hasSync = typeof renderer.compile === 'function';
      for (let i = 0; i < compileTargets.length; i += materialsPerBatch) {
        if (getPageDisposed()) return;
        const end = Math.min(compileTargets.length, i + materialsPerBatch);
        const batch = compileTargets.slice(i, end);
        const prevRt =
          targetRenderTarget && typeof renderer.getRenderTarget === 'function'
            ? renderer.getRenderTarget()
            : null;
        if (targetRenderTarget && typeof renderer.setRenderTarget === 'function') {
          renderer.setRenderTarget(targetRenderTarget);
        }
        try {
          if (hasAsync && renderer.compileAsync) {
            const jobs: Promise<unknown>[] = [];
            for (const obj of batch) {
              try {
                jobs.push(renderer.compileAsync(obj, camera, scene).catch(() => undefined));
              } catch {
                // ignore compile rejection
              }
            }
            if (jobs.length > 0) await Promise.all(jobs);
          } else if (hasSync && renderer.compile) {
            for (const obj of batch) {
              try {
                renderer.compile(obj, camera, scene);
              } catch {
                // ignore sync compile error
              }
            }
          }
        } finally {
          if (targetRenderTarget && typeof renderer.setRenderTarget === 'function') {
            renderer.setRenderTarget(prevRt);
          }
        }
        onProgress(texWeight + 0.56 * (end / compileTargets.length));
        await yieldToPaint(1);
      }
    } else {
      onProgress(0.84);
    }
  }

  if (getPageDisposed()) return;

  if (compileShaders && typeof renderOneFrame === 'function') {
    onNote('云台初成，正在静候第一缕晓雾……');
    await yieldToPaint(1);
    if (getPageDisposed()) return;
    try {
      renderOneFrame();
    } catch {
      // ignore warmup frame errors
    }
    onProgress(0.94);
    await yieldToPaint(2);
  } else {
    await yieldToPaint(1);
  }
  if (getPageDisposed()) return;
  onProgress(1.0);
}

/**
 * Tier 2 Warmup: after `#enterBtn` unlocks, compiles hidden Acts 2-4 materials 1-2 per idle
 * slice via `requestIdleCallback` (with `setTimeout(..., 48)` fallback), pausing whenever
 * `shouldPause()` is true and aborting cleanly on disposal or `handle.cancel()`.
 */
export function scheduleBackgroundWarmup({
  renderer,
  scene,
  camera,
  targetRenderTarget = null,
  getPageDisposed = () => false,
  shouldPause = () => false,
  onComplete,
  materialsPerSlice = 2,
  texturesPerSlice = 6,
  sliceCooldownMs = 32,
}: BackgroundWarmupOptions): BackgroundWarmupHandle {
  let cancelled = false;
  let done = false;
  let completeNotified = false;
  let idleId: number | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  function clearScheduled(): void {
    if (idleId !== null && typeof globalThis.cancelIdleCallback === 'function') {
      globalThis.cancelIdleCallback(idleId);
      idleId = null;
    }
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  }

  if (!renderer || !scene || !camera || getPageDisposed()) {
    done = true;
    return {
      cancel: () => {
        cancelled = true;
      },
      isCancelled: () => cancelled,
      isDone: () => done,
      getRemainingCount: () => 0,
      enqueueObject: () => {},
      enqueueTexture: () => {},
    };
  }

  if (detectSoftwareWebGL(renderer)) {
    done = true;
    onComplete?.();
    return {
      cancel: () => {
        cancelled = true;
      },
      isCancelled: () => cancelled,
      isDone: () => done,
      getRemainingCount: () => 0,
      enqueueObject: () => {},
      enqueueTexture: () => {},
    };
  }

  const seenPrograms = new Set<string>();
  const uploadedTexVersions = new WeakMap<THREE.Texture, number>();
  const visible = collectWarmupTargets(scene, 'visible-only', seenPrograms);
  const visibleTexSet = new Set(visible.textures);
  for (const tx of visible.textures) {
    uploadedTexVersions.set(tx, tx.version);
  }
  const hidden = collectWarmupTargets(scene, 'hidden-only', seenPrograms, visibleTexSet);
  const texQueue: THREE.Texture[] = [...hidden.textures];
  const queuedTexSet = new Set<THREE.Texture>(hidden.textures);
  const targetQueue: THREE.Object3D[] = [...hidden.compileTargets];
  let texCursor = 0;
  let targetCursor = 0;

  const sliceLimit = Math.max(1, Math.min(6, materialsPerSlice | 0));
  const texSliceLimit = Math.max(1, Math.min(12, texturesPerSlice | 0));
  const cooldownMs = Math.max(16, Math.min(250, sliceCooldownMs | 0));
  const hasIdleCallback = typeof globalThis.requestIdleCallback === 'function';

  function scheduleNext(delayMs = 32): void {
    if (cancelled || done || getPageDisposed()) return;
    clearScheduled();
    if (hasIdleCallback && delayMs <= 48) {
      idleId = globalThis.requestIdleCallback(() => {
        idleId = null;
        void runSlice();
      });
    } else {
      timeoutId = setTimeout(() => {
        timeoutId = null;
        void runSlice();
      }, delayMs);
    }
  }

  function enqueueTexture(tex: THREE.Texture): void {
    if (cancelled || getPageDisposed() || !isTextureReady(tex)) return;
    if (uploadedTexVersions.get(tex) === tex.version || queuedTexSet.has(tex)) return;
    queuedTexSet.add(tex);
    texQueue.push(tex);
    if (done) {
      done = false;
      scheduleNext(32);
    }
  }

  function enqueueObject(rootObj: THREE.Object3D): void {
    if (cancelled || getPageDisposed() || !rootObj) return;
    const { textures, compileTargets } = collectWarmupTargets(rootObj, 'all', seenPrograms);
    let added = false;
    for (const tx of textures) {
      if (uploadedTexVersions.get(tx) !== tx.version && !queuedTexSet.has(tx)) {
        queuedTexSet.add(tx);
        texQueue.push(tx);
        added = true;
      }
    }
    for (const obj of compileTargets) {
      targetQueue.push(obj);
      added = true;
    }
    if (added && done) {
      done = false;
      scheduleNext(32);
    }
  }

  async function runSlice(): Promise<void> {
    if (cancelled || done || getPageDisposed()) {
      clearScheduled();
      return;
    }
    if (shouldPause()) {
      scheduleNext(96);
      return;
    }

    // Upload up to `texSliceLimit` textures per slice without starving parallel shader compilation
    if (texCursor < texQueue.length && typeof renderer?.initTexture === 'function') {
      const texEnd = Math.min(texQueue.length, texCursor + texSliceLimit);
      for (; texCursor < texEnd; texCursor += 1) {
        const tx = texQueue[texCursor];
        if (!tx) continue;
        queuedTexSet.delete(tx);
        if (!isTextureReady(tx) || uploadedTexVersions.get(tx) === tx.version) continue;
        uploadedTexVersions.set(tx, tx.version);
        try {
          renderer.initTexture(tx);
        } catch {
          // ignore texture upload errors during background slice
        }
      }
    } else {
      texCursor = texQueue.length;
    }

    if (targetCursor < targetQueue.length && renderer && scene && camera) {
      const end = Math.min(targetQueue.length, targetCursor + sliceLimit);
      const batch = targetQueue.slice(targetCursor, end);
      targetCursor = end;

      const hasAsync = typeof renderer.compileAsync === 'function';
      const hasSync = typeof renderer.compile === 'function';
      const jobs: Promise<unknown>[] = [];

      const prevRt =
        targetRenderTarget && typeof renderer.getRenderTarget === 'function'
          ? renderer.getRenderTarget()
          : null;
      if (targetRenderTarget && typeof renderer.setRenderTarget === 'function') {
        renderer.setRenderTarget(targetRenderTarget);
      }
      try {
        for (const obj of batch) {
          const restored: THREE.Object3D[] = [];
          for (let cur: THREE.Object3D | null = obj; cur && cur !== scene; cur = cur.parent) {
            if (cur.visible === false) {
              restored.push(cur);
              cur.visible = true;
            }
          }
          try {
            if (hasAsync && renderer.compileAsync) {
              jobs.push(renderer.compileAsync(obj, camera, scene).catch(() => undefined));
            } else if (hasSync && renderer.compile) {
              renderer.compile(obj, camera, scene);
            }
          } catch {
            // ignore background shader compile failure
          } finally {
            // Restore hidden subtree visibility synchronously before any RAF render can observe it.
            for (let r = restored.length - 1; r >= 0; r -= 1) {
              const node = restored[r];
              if (node) node.visible = false;
            }
          }
        }
      } finally {
        if (targetRenderTarget && typeof renderer.setRenderTarget === 'function') {
          renderer.setRenderTarget(prevRt);
        }
      }

      if (jobs.length > 0) {
        await Promise.all(jobs);
      }
      if (cancelled || getPageDisposed()) return;
    }

    if (texCursor >= texQueue.length && targetCursor >= targetQueue.length) {
      done = true;
      clearScheduled();
      if (!completeNotified) {
        completeNotified = true;
        onComplete?.();
      }
      return;
    }

    scheduleNext(cooldownMs);
  }

  if (texQueue.length === 0 && targetQueue.length === 0) {
    done = true;
    completeNotified = true;
    onComplete?.();
  } else {
    scheduleNext(cooldownMs);
  }

  return {
    cancel(): void {
      cancelled = true;
      clearScheduled();
    },
    isCancelled: () => cancelled,
    isDone: () => done,
    getRemainingCount: () =>
      Math.max(0, texQueue.length - texCursor) + Math.max(0, targetQueue.length - targetCursor),
    enqueueObject,
    enqueueTexture,
  };
}

/**
 * Cleanly disposes scene geometries, materials, textures, and auxiliary GPU resources on page unload.
 */
export function disposeSceneGpuResources(
  sceneOrOptions?: THREE.Scene | DisposeSceneGpuResourcesOptions | null,
  rendererArg?: PreloaderRendererPort | null,
  extraOptions?: {
    readonly disposables?: readonly (DisposableLike | null | undefined)[];
    readonly extraTextures?: readonly (THREE.Texture | null | undefined)[];
  },
): void {
  const isOptionsBag =
    typeof sceneOrOptions === 'object' &&
    sceneOrOptions !== null &&
    !('traverse' in sceneOrOptions);

  const scene = isOptionsBag ? (sceneOrOptions.scene ?? null) : (sceneOrOptions ?? null);
  const renderer = isOptionsBag ? (sceneOrOptions.renderer ?? null) : (rendererArg ?? null);
  const disposables = isOptionsBag
    ? (sceneOrOptions.disposables ?? [])
    : (extraOptions?.disposables ?? []);
  const extraTextures = isOptionsBag
    ? (sceneOrOptions.extraTextures ?? [])
    : (extraOptions?.extraTextures ?? []);

  for (const d of disposables) d?.dispose?.();
  const disposedTex = new Set<THREE.Texture>();
  const disposeTex = (tx: unknown): void => {
    if (isTextureLike(tx) && !disposedTex.has(tx)) {
      disposedTex.add(tx);
      tx.dispose();
    }
  };
  for (const tx of extraTextures) disposeTex(tx);
  scene?.traverse((obj) => {
    const r = obj as RenderableObject3D;
    r.geometry?.dispose?.();
    if (!r.material) return;
    for (const m of Array.isArray(r.material) ? r.material : [r.material]) {
      if (!m) continue;
      const mat = m as MaterialInspectionView;
      for (const k of TEX_MATERIAL_KEYS) disposeTex(mat[k]);
      if (mat.uniforms) {
        for (const u of Object.values(mat.uniforms)) {
          if (u?.value) disposeTex(u.value);
        }
      }
      mat.dispose?.();
    }
  });
  renderer?.dispose?.();
}
