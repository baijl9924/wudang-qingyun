import * as THREE from 'three';
import { createWudangGltfLoader } from './gltf-loader';

export const MING_ARCH_KIT_URL = '/models/ming_arch_kit.glb';

export interface MingArchKitGeometries {
  readonly dougong: THREE.BufferGeometry;
  readonly chiwen: THREE.BufferGeometry;
  readonly lotusFinial: THREE.BufferGeometry;
  readonly palaceLanternFrame: THREE.BufferGeometry;
  readonly palaceLanternCore: THREE.BufferGeometry;
  readonly cloudBridgeStep: THREE.BufferGeometry;
}

type KitReadyCallback = (kit: MingArchKitGeometries) => void;

/** Bounded retries after a transient GLB failure before giving up for this subscription cycle. */
const MAX_KIT_LOAD_ATTEMPTS = 3;
const KIT_RETRY_BASE_DELAY_MS = 5000;

let cachedKit: MingArchKitGeometries | null = null;
let loadStarted = false;
let loadAttempts = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let kitGen = 0;
const pendingListeners: KitReadyCallback[] = [];

function canLoadBrowserGlb(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const proto = window.location?.protocol ?? '';
  return proto === 'http:' || proto === 'https:';
}

function disposeObjectGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BufferGeometry) {
      if (!seen.has(obj.geometry)) {
        seen.add(obj.geometry);
        obj.geometry.dispose();
      }
    }
  });
}

function extractGeometryByName(root: THREE.Object3D, name: string): THREE.BufferGeometry | null {
  let found: THREE.BufferGeometry | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (
      obj instanceof THREE.Mesh &&
      obj.name === name &&
      obj.geometry instanceof THREE.BufferGeometry
    ) {
      found = obj.geometry;
    }
  });
  return found;
}

/**
 * A transient failure (network blip, CDN hiccup, malformed payload) must not latch
 * the kit off for the whole session: keep queued listeners subscribed and retry with
 * a bounded cooldown. Once attempts are exhausted, release the latch so a later
 * subscription can start a fresh cycle instead of being silently dropped.
 */
function scheduleKitRetry(gen: number): void {
  if (gen !== kitGen) return;
  if (loadAttempts >= MAX_KIT_LOAD_ATTEMPTS) {
    loadStarted = false;
    loadAttempts = 0;
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (gen !== kitGen || cachedKit) return;
    startKitLoad(gen);
  }, KIT_RETRY_BASE_DELAY_MS * loadAttempts);
}

function startKitLoad(gen: number): void {
  loadAttempts += 1;
  const loader = createWudangGltfLoader();
  loader.load(
    MING_ARCH_KIT_URL,
    (gltf) => {
      const root = gltf?.scene;
      if (!root) {
        scheduleKitRetry(gen);
        return;
      }
      if (gen !== kitGen) {
        disposeObjectGeometries(root);
        return;
      }
      const dougong = extractGeometryByName(root, 'dougong');
      const chiwen = extractGeometryByName(root, 'chiwen');
      const lotusFinial = extractGeometryByName(root, 'lotus_finial');
      const palaceLanternFrame = extractGeometryByName(root, 'palace_lantern_frame');
      const palaceLanternCore = extractGeometryByName(root, 'palace_lantern_core');
      const cloudBridgeStep = extractGeometryByName(root, 'cloud_bridge_step');
      if (
        !dougong ||
        !chiwen ||
        !lotusFinial ||
        !palaceLanternFrame ||
        !palaceLanternCore ||
        !cloudBridgeStep
      ) {
        disposeObjectGeometries(root);
        scheduleKitRetry(gen);
        return;
      }

      cachedKit = {
        dougong,
        chiwen,
        lotusFinial,
        palaceLanternFrame,
        palaceLanternCore,
        cloudBridgeStep,
      };
      loadAttempts = 0;
      const queued = pendingListeners.splice(0, pendingListeners.length);
      for (const cb of queued) {
        cb(cachedKit);
      }
    },
    undefined,
    () => {
      // Keep procedural fallback geometry active while the bounded retry runs
      scheduleKitRetry(gen);
    },
  );
}

/**
 * Subscribe to the shared Ming Architectural Reuse Kit (`/models/ming_arch_kit.glb`).
 * Fetches the single 128 KB Meshopt GLB once per session and invokes every registered
 * callback with the 6 sculpted reusable BufferGeometries so InstancedMeshes and
 * procedural placeholders across Acts 1-4 upgrade seamlessly with zero extra draw calls.
 * Returns an unsubscribe callback for callers that tear down before hydration completes.
 */
export function onMingArchKitReady(callback: KitReadyCallback): () => void {
  if (cachedKit) {
    callback(cachedKit);
    return () => {};
  }
  pendingListeners.push(callback);
  const unsubscribe = (): void => {
    const idx = pendingListeners.indexOf(callback);
    if (idx !== -1) pendingListeners.splice(idx, 1);
  };
  if (loadStarted || !canLoadBrowserGlb()) return unsubscribe;
  loadStarted = true;
  startKitLoad(kitGen);
  return unsubscribe;
}

/**
 * Dispose all cached shared kit BufferGeometries, drop queued callbacks, and
 * invalidate any in-flight GLB load so teardown/rebuild cycles or unit tests
 * never reuse disposed GPU buffers or retain stale closures.
 */
export function disposeMingArchKit(): void {
  kitGen += 1;
  pendingListeners.length = 0;
  loadStarted = false;
  loadAttempts = 0;
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (!cachedKit) return;
  const uniqueGeos = new Set<THREE.BufferGeometry>([
    cachedKit.dougong,
    cachedKit.chiwen,
    cachedKit.lotusFinial,
    cachedKit.palaceLanternFrame,
    cachedKit.palaceLanternCore,
    cachedKit.cloudBridgeStep,
  ]);
  cachedKit = null;
  for (const geo of uniqueGeos) {
    geo.dispose();
  }
}

/**
 * Safely swap a Mesh or InstancedMesh's placeholder geometry to a shared sculpted GLB
 * BufferGeometry, disposing the replaced placeholder without touching shared kit buffers.
 */
export function swapGeometrySafe(
  target: THREE.Mesh | THREE.InstancedMesh,
  nextGeo: THREE.BufferGeometry,
): void {
  const prev = target.geometry;
  if (prev === nextGeo) return;
  target.geometry = nextGeo;
  if (prev instanceof THREE.BufferGeometry) {
    prev.dispose();
  }
}
