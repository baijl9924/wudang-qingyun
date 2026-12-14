import type * as THREE from 'three';

/**
 * Unblocked Ceremonial Preloader & Two-Tier Incremental GPU Warmup Controller.
 *
 * - Eliminates the legacy 3.4s forced settle lock (`minDurationSec = 0` by default).
 * - Smoothly tracks real staged readiness during slow network loads, then glides
 *   rapidly (`<= 0.35s`) to 100% as soon as `markReadyForReveal()` fires.
 * - Tier 1 (`warmUpCoreEntry`): uploads ONLY visible Act 1 textures and (on hardware
 *   WebGL) compiles ONLY visible Act 1 materials before rendering 1 initial frame.
 * - Tier 2 (`scheduleBackgroundWarmup`): compiles hidden Acts 2-4 materials 1-2 per
 *   idle slice after entry unlocks, pausing during scroll/hidden tabs and aborting
 *   cleanly on disposal or cancellation.
 */

export type PreloaderPhase = 'build' | 'assets' | 'interlude' | 'warmup';

export interface PreloaderPhaseMap {
  build: number;
  assets: number;
  interlude: number;
  warmup: number;
}

export interface PreloaderElementLike {
  textContent: string | null;
  style?: {
    transform: string;
  };
  classList?: {
    add(token: string): void;
  };
}

export interface PreloaderButtonLike {
  disabled: boolean;
}

export interface UnblockedPreloaderOptions {
  readonly odoNumEl?: PreloaderElementLike | null;
  readonly odoFillEl?: PreloaderElementLike | null;
  readonly odoTagEl?: PreloaderElementLike | null;
  readonly loadNoteEl?: PreloaderElementLike | null;
  readonly enterBtn?: PreloaderButtonLike | null;
  readonly enterMutedBtn?: PreloaderButtonLike | null;
  readonly heroVeilEl?: PreloaderElementLike | null;
  readonly entryMistVeilEl?: PreloaderElementLike | null;
  readonly prefersReduced?: boolean;
  readonly minDurationSec?: number | null;
  readonly onComplete?: (() => void) | null;
}

export interface PreloaderDiagnostics {
  readonly pct: number;
  readonly readyForReveal: boolean;
  readonly completed: boolean;
  readonly ticks: number;
  readonly phases: PreloaderPhaseMap;
}

export interface UnblockedPreloader {
  setPhase(name: PreloaderPhase, frac: number, note?: string): void;
  setNote(text: string): void;
  markReadyForReveal(): void;
  completeNow(): void;
  tick(rawDt: number): boolean;
  isCompleted(): boolean;
  isReadyForReveal(): boolean;
  getProgress(): number;
  getDiagnostics(): PreloaderDiagnostics;
}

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

const PHASE_WEIGHTS: Readonly<PreloaderPhaseMap> = {
  build: 0.25,
  assets: 0.35,
  interlude: 0.2,
  warmup: 0.2,
};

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

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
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
  const proto = Object.getPrototypeOf(m) as { onBeforeCompile?: unknown } | null;
  const obc =
    typeof m.onBeforeCompile === 'function' && m.onBeforeCompile !== proto?.onBeforeCompile
      ? String(m.onBeforeCompile).length
      : 0;
  const hasTangent = Boolean(obj?.geometry?.attributes?.tangent);
  return `${m.type}|${customKey}|${obc}|${inst}${recvShadow}${Number((m.alphaTest ?? 0) > 0)}${Number(hasTangent)}|${Number(Boolean(m.map))}${Number(Boolean(m.normalMap))}${Number(Boolean(m.roughnessMap))}${Number(Boolean(m.metalnessMap))}${Number(Boolean(m.emissiveMap))}${Number(Boolean(m.alphaMap))}${Number(Boolean(m.aoMap))}${Number(Boolean(m.bumpMap))}${Number(Boolean(m.vertexColors))}${Number(Boolean(m.fog))}${Number(Boolean(m.transparent))}${Number(Boolean(m.flatShading))}${Number((m.clearcoat ?? 0) > 0)}|${m.side}`;
}

function collectWarmupTargets(root: THREE.Object3D, includeHidden: boolean): WarmupTargetsResult {
  const texSet = new Set<THREE.Texture>();
  const seenPrograms = new Set<string>();
  const compileTargets: THREE.Object3D[] = [];

  function walk(obj: THREE.Object3D | undefined): void {
    if (!obj || (!includeHidden && obj.visible === false)) return;
    const renderable = obj as RenderableObject3D;
    if (
      renderable.material &&
      (renderable.isMesh || renderable.isPoints || renderable.isLine || renderable.isSprite)
    ) {
      const mats = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      let hasNewProg = false;
      for (const m of mats) {
        if (!m || m.visible === false) continue;
        collectTexturesFromMaterial(m, texSet);
        const key = getMaterialProgramKey(m, renderable);
        if (!seenPrograms.has(key)) {
          seenPrograms.add(key);
          hasNewProg = true;
        }
      }
      if (hasNewProg) compileTargets.push(obj);
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i += 1) {
      walk(children[i]);
    }
  }

  walk(root);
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
  return collectWarmupTargets(root, false);
}

function collectHiddenWarmupTargets(
  root: THREE.Object3D,
  alreadyVisiblePrograms: ReadonlySet<string>,
  alreadyVisibleTextures: ReadonlySet<THREE.Texture>,
): WarmupTargetsResult {
  const texSet = new Set<THREE.Texture>();
  const seenPrograms = new Set<string>(alreadyVisiblePrograms);
  const compileTargets: THREE.Object3D[] = [];

  function walk(obj: THREE.Object3D | undefined, ancestorHidden: boolean): void {
    if (!obj) return;
    const isHidden = ancestorHidden || obj.visible === false;
    const renderable = obj as RenderableObject3D;
    if (
      isHidden &&
      renderable.material &&
      (renderable.isMesh || renderable.isPoints || renderable.isLine || renderable.isSprite)
    ) {
      const mats = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      let hasNewProg = false;
      for (const m of mats) {
        if (!m || m.visible === false) continue;
        const matTexs = new Set<THREE.Texture>();
        collectTexturesFromMaterial(m, matTexs);
        for (const tx of matTexs) {
          if (!alreadyVisibleTextures.has(tx)) texSet.add(tx);
        }
        const key = getMaterialProgramKey(m, renderable);
        if (!seenPrograms.has(key)) {
          seenPrograms.add(key);
          hasNewProg = true;
        }
      }
      if (hasNewProg) compileTargets.push(obj);
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i += 1) {
      walk(children[i], isHidden);
    }
  }

  walk(root, false);
  return {
    textures: Array.from(texSet),
    compileTargets,
  };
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
 * Creates the unblocked staged preloader controller with zero forced minimum settle lock by default.
 */
export function createUnblockedPreloader({
  odoNumEl = null,
  odoFillEl = null,
  odoTagEl = null,
  loadNoteEl = null,
  enterBtn = null,
  enterMutedBtn = null,
  heroVeilEl = null,
  entryMistVeilEl = null,
  prefersReduced = false,
  minDurationSec = 0,
  onComplete = null,
}: UnblockedPreloaderOptions = {}): UnblockedPreloader {
  const phases: PreloaderPhaseMap = {
    build: 0,
    assets: 0,
    interlude: 0,
    warmup: 0,
  };

  const settleSec = prefersReduced ? 0 : Math.max(0, Number(minDurationSec ?? 0) || 0);
  let pct = 0;
  let elapsedSec = 0;
  let readyForReveal = false;
  let completed = false;
  let lastShownInt = -1;
  let lastScaleStr = '';
  let lastNoteStr = '';
  let ticks = 0;

  function setNote(text: string): void {
    if (!loadNoteEl || !text || text === lastNoteStr || completed) return;
    lastNoteStr = text;
    loadNoteEl.textContent = text;
  }

  function syncDom(val: number): void {
    const clamped = Math.max(0, Math.min(100, val));
    const shown = Math.min(100, Math.floor(clamped));
    if (odoNumEl && shown !== lastShownInt) {
      lastShownInt = shown;
      odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
    }
    if (odoFillEl?.style) {
      const scaleStr = `scaleX(${(clamped / 100).toFixed(4)})`;
      if (scaleStr !== lastScaleStr) {
        lastScaleStr = scaleStr;
        odoFillEl.style.transform = scaleStr;
      }
    }
  }

  function computeTargetPct(): number {
    if (readyForReveal) {
      if (settleSec > 0 && elapsedSec < settleSec) {
        return Math.min(96.0, 6.0 + (elapsedSec / settleSec) * 90.0);
      }
      return 100.0;
    }
    const weighted =
      phases.build * PHASE_WEIGHTS.build +
      phases.assets * PHASE_WEIGHTS.assets +
      phases.interlude * PHASE_WEIGHTS.interlude +
      phases.warmup * PHASE_WEIGHTS.warmup;
    return Math.min(97.5, 2.0 + weighted * 95.5);
  }

  function setPhase(name: PreloaderPhase, frac: number, note?: string): void {
    if (completed) return;
    const next = clamp01(frac);
    if (next > phases[name]) phases[name] = next;
    if (note) setNote(note);
  }

  function completeNow(): void {
    if (completed) return;
    completed = true;
    readyForReveal = true;
    phases.build = phases.assets = phases.interlude = phases.warmup = 1;
    pct = 100.0;
    syncDom(100.0);
    if (odoTagEl) odoTagEl.textContent = '云台已备';
    if (loadNoteEl) {
      lastNoteStr = '云开雾散，山门已启';
      loadNoteEl.textContent = lastNoteStr;
    }
    if (enterBtn) enterBtn.disabled = false;
    if (enterMutedBtn) enterMutedBtn.disabled = false;
    heroVeilEl?.classList?.add('ready');
    entryMistVeilEl?.classList?.add('cleared');
    onComplete?.();
  }

  function markReadyForReveal(): void {
    if (completed) return;
    phases.build = 1;
    phases.assets = 1;
    phases.interlude = 1;
    phases.warmup = 1;
    readyForReveal = true;
    if (prefersReduced) {
      completeNow();
    }
  }

  function tick(rawDt: number): boolean {
    if (completed) return true;
    ticks += 1;
    const dt = Math.max(0.001, Math.min(0.034, Number.isFinite(rawDt) ? rawDt : 0.016));
    elapsedSec += dt;
    const target = computeTargetPct();
    const gap = Math.max(0, target - pct);
    const settling = readyForReveal && elapsedSec >= settleSec;
    if (gap > 0.001) {
      const minRate = settling ? 180.0 : 14.0;
      const maxRate = settling ? 320.0 : 48.0;
      const gain = settling ? 6.0 : 2.4;
      const rate = Math.max(minRate, Math.min(maxRate, gap * gain));
      pct = Math.min(target, pct + rate * dt);
    }
    if (readyForReveal && !completed) {
      setNote(pct < 82 ? '正在预热五幕云岚光影与着色管线……' : '云台初成，正在静候第一缕晓雾……');
    }
    syncDom(pct);
    if (settling && pct >= 99.6) {
      completeNow();
      return true;
    }
    return false;
  }

  syncDom(0);

  return {
    setPhase,
    setNote,
    markReadyForReveal,
    completeNow,
    tick,
    isCompleted: () => completed,
    isReadyForReveal: () => readyForReveal,
    getProgress: () => pct,
    getDiagnostics: () => ({
      pct,
      readyForReveal,
      completed,
      ticks,
      phases: { ...phases },
    }),
  };
}

interface WebGLContextLike {
  readonly RENDERER?: number;
  getParameter?(pname: number): unknown;
  getExtension?(name: string): { readonly UNMASKED_RENDERER_WEBGL?: number } | null;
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
  const { textures, compileTargets } = collectWarmupTargets(scene, false);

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
    onNote('正在预热玄岳山门光影与着色管线……');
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
  const visible = collectWarmupTargets(scene, false);
  for (const tx of visible.textures) {
    uploadedTexVersions.set(tx, tx.version);
  }
  for (const obj of visible.compileTargets) {
    const renderable = obj as RenderableObject3D;
    const mats = renderable.material;
    if (!mats) continue;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      if (m && m.visible !== false) seenPrograms.add(getMaterialProgramKey(m, renderable));
    }
  }
  const hidden = collectHiddenWarmupTargets(scene, seenPrograms, new Set(visible.textures));
  for (const obj of hidden.compileTargets) {
    const renderable = obj as RenderableObject3D;
    const mats = renderable.material;
    if (!mats) continue;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      if (m && m.visible !== false) seenPrograms.add(getMaterialProgramKey(m, renderable));
    }
  }
  const texQueue: THREE.Texture[] = [...hidden.textures];
  const queuedTexSet = new Set<THREE.Texture>(hidden.textures);
  const targetQueue: THREE.Object3D[] = [...hidden.compileTargets];
  let texCursor = 0;
  let targetCursor = 0;

  const sliceLimit = Math.max(1, Math.min(6, materialsPerSlice | 0));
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
    let added = false;
    const walk = (obj: THREE.Object3D | undefined): void => {
      if (!obj) return;
      const renderable = obj as RenderableObject3D;
      if (
        renderable.material &&
        (renderable.isMesh || renderable.isPoints || renderable.isLine || renderable.isSprite)
      ) {
        const mats = Array.isArray(renderable.material)
          ? renderable.material
          : [renderable.material];
        let hasNewProg = false;
        const matTexs = new Set<THREE.Texture>();
        for (const m of mats) {
          if (!m || m.visible === false) continue;
          collectTexturesFromMaterial(m, matTexs);
          const key = getMaterialProgramKey(m, renderable);
          if (!seenPrograms.has(key)) {
            seenPrograms.add(key);
            hasNewProg = true;
          }
        }
        for (const tx of matTexs) {
          if (uploadedTexVersions.get(tx) !== tx.version && !queuedTexSet.has(tx)) {
            queuedTexSet.add(tx);
            texQueue.push(tx);
            added = true;
          }
        }
        if (hasNewProg) {
          targetQueue.push(obj);
          added = true;
        }
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i += 1) {
        walk(children[i]);
      }
    };
    walk(rootObj);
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

    // Upload up to 6 textures per slice without starving parallel shader compilation
    if (texCursor < texQueue.length && typeof renderer?.initTexture === 'function') {
      const texEnd = Math.min(texQueue.length, texCursor + 6);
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

    scheduleNext(32);
  }

  if (texQueue.length === 0 && targetQueue.length === 0) {
    done = true;
    completeNotified = true;
    onComplete?.();
  } else {
    scheduleNext(32);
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
