import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { createWudangGltfLoader } from './gltf-loader';

export type SanctuaryWarmupSink = (target: THREE.Object3D | THREE.Texture) => void;

interface PendingGltfListener {
  readonly onLoad: (gltf: GLTF) => void;
  readonly onError?: (err: unknown) => void;
}

let activeWarmupSink: SanctuaryWarmupSink | null = null;
let cacheGen = 0;

const glbResolvedCache = new Map<string, GLTF>();
const glbPendingListeners = new Map<string, PendingGltfListener[]>();
const sharedTexCache = new Map<string, THREE.Texture>();

function isGltfLoaderMocked(): boolean {
  const protoLoad = GLTFLoader.prototype.load as unknown as { mock?: unknown } | undefined;
  return Boolean(
    protoLoad &&
    (typeof protoLoad === 'function' || typeof protoLoad === 'object') &&
    'mock' in protoLoad,
  );
}

function canFetchGlbInBrowser(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const proto = window.location?.protocol ?? '';
  return proto === 'http:' || proto === 'https:';
}

function disposeCachedGltf(gltf: GLTF): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  gltf.scene?.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) seenGeo.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m) seenMat.add(m);
    }
  });
  for (const g of seenGeo) {
    try {
      g.dispose();
    } catch {
      // ignore already-disposed geometry
    }
  }
  for (const m of seenMat) {
    try {
      const rec = m as unknown as Record<string, unknown>;
      for (const k of [
        'map',
        'normalMap',
        'roughnessMap',
        'metalnessMap',
        'aoMap',
        'emissiveMap',
      ]) {
        const tex = rec[k];
        if (tex instanceof THREE.Texture) tex.dispose();
      }
      m.dispose();
    } catch {
      // ignore already-disposed material
    }
  }
}

/**
 * Registers an incremental GPU warmup sink (connected from `src/app/main.ts` to
 * `scheduleBackgroundWarmup`) so any lazy-loaded GLB or texture is automatically
 * pre-uploaded (`initTexture`) and pre-compiled (`compileAsync`) in idle slices
 * before becoming visible on screen.
 */
export function setSanctuaryWarmupSink(sink: SanctuaryWarmupSink | null): void {
  activeWarmupSink = sink;
}

/**
 * Enqueues a newly mounted lazy `Object3D` subtree or `Texture` for paced GPU warmup.
 */
export function notifySanctuaryWarmup(target: THREE.Object3D | THREE.Texture | null): void {
  if (!target || !activeWarmupSink) return;
  try {
    activeWarmupSink(target);
  } catch {
    // Non-fatal: rendering still proceeds cleanly on demand.
  }
}

/**
 * Deduplicated GLB loader shared across Acts 1-4, Cloud IP apparitions, and Summit Recall.
 * Prevents duplicate network fetches and redundant Meshopt CPU decodes for shared GLBs
 * (`wudang_feishu.glb`, `wudang_taiji_master.glb`, `nanyan_cliff_pine.glb`, `twelve_beams_baked.glb`).
 *
 * Synchronous when the GLB is already cached or when `GLTFLoader.prototype.load` is spied/mocked in tests.
 * Callers MUST `.clone(true)` `gltf.scene` and avoid disposing original cached materials/geometries.
 */
export function loadCachedSanctuaryGltf(
  url: string,
  onLoad: (gltf: GLTF) => void,
  onError?: (err: unknown) => void,
  manager?: THREE.LoadingManager,
): void {
  // Respect unit-test spies on GLTFLoader.prototype.load without cross-test cache leaks
  if (isGltfLoaderMocked()) {
    const loader = createWudangGltfLoader(manager);
    loader.load(url, onLoad, undefined, onError);
    return;
  }

  const cached = glbResolvedCache.get(url);
  if (cached) {
    onLoad(cached);
    return;
  }

  if (!canFetchGlbInBrowser()) {
    return;
  }

  const pending = glbPendingListeners.get(url);
  if (pending) {
    pending.push({ onLoad, onError });
    return;
  }

  const listeners: PendingGltfListener[] = [{ onLoad, onError }];
  glbPendingListeners.set(url, listeners);
  const gen = cacheGen;
  const loader = createWudangGltfLoader(manager);
  loader.load(
    url,
    (gltf) => {
      glbPendingListeners.delete(url);
      if (gen !== cacheGen) {
        disposeCachedGltf(gltf);
        return;
      }
      glbResolvedCache.set(url, gltf);
      for (const listener of listeners) {
        try {
          listener.onLoad(gltf);
        } catch {
          // Keep notifying remaining listeners
        }
      }
    },
    undefined,
    (err) => {
      glbPendingListeners.delete(url);
      if (gen !== cacheGen) return;
      for (const listener of listeners) {
        try {
          listener.onError?.(err);
        } catch {
          // Ignore error callback failures
        }
      }
    },
  );
}

/**
 * Retrieves or stores a deduplicated texture by normalized cache key (`url|srgb|rx|ry`).
 */
export function getOrCreateCachedTexture(
  key: string,
  createFn: () => THREE.Texture,
): THREE.Texture {
  const existing = sharedTexCache.get(key);
  if (existing) return existing;
  const created = createFn();
  sharedTexCache.set(key, created);
  return created;
}

/**
 * Clears all cached GLB entries, shared textures, and warmup sinks on page teardown.
 */
export function disposeSanctuaryAssetCache(): void {
  cacheGen += 1;
  activeWarmupSink = null;
  for (const gltf of glbResolvedCache.values()) {
    disposeCachedGltf(gltf);
  }
  glbResolvedCache.clear();
  glbPendingListeners.clear();
  sharedTexCache.clear();
}
