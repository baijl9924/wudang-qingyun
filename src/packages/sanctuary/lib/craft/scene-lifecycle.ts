import * as THREE from 'three';

/**
 * Computes world matrices once for a static architectural/environment subtree and
 * disables per-frame `matrixAutoUpdate` so Three.js skips redundant `compose()` /
 * `multiplyMatrices()` traversals on every main & planar-reflection render pass.
 *
 * Any animated descendant (or root of an animated subtree) listed in `exclude`
 * keeps `matrixAutoUpdate = true` along with its own children.
 */
export function freezeStaticSubtree(
  root: THREE.Object3D,
  exclude?: ReadonlySet<THREE.Object3D> | null,
): void {
  root.updateMatrixWorld(true);
  const visit = (node: THREE.Object3D): void => {
    if (exclude?.has(node)) return;
    node.matrixAutoUpdate = false;
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child) visit(child);
    }
  };
  visit(root);
}

/**
 * Toggles whether a scene subtree participates in planar mirror-water reflections
 * (layer 0 = main + reflection, layer 1 = main camera only via REFLECTION_EXCLUDE_LAYER).
 * Call only on state transitions so steady-state frames incur zero traversal overhead.
 */
export function setSubtreeReflectionIncluded(root: THREE.Object3D, included: boolean): void {
  const targetLayer = included ? 0 : 1;
  root.traverse((obj) => {
    if (obj.userData?.alwaysExcludeReflection) {
      obj.layers.set(1);
      return;
    }
    obj.layers.set(targetLayer);
  });
}

export interface DisposeOwnedSubtreeOptions {
  /**
   * When `true`, skips `geometry.dispose()` for cloned GLBs whose BufferGeometries
   * are shared with `loadCachedSanctuaryGltf`'s template cache.
   */
  readonly preserveSharedGeometry?: boolean;
  /** Optional set of shared materials owned elsewhere (e.g. SanctuaryMaterials) that must not be disposed. */
  readonly sharedMaterials?: ReadonlySet<THREE.Material> | null;
}

/**
 * Safely detaches and disposes owned GPU resources in a scene subtree without
 * corrupting geometries shared by `loadCachedSanctuaryGltf` or shared materials.
 */
export function disposeOwnedSubtree(
  root: THREE.Object3D | null | undefined,
  { preserveSharedGeometry = false, sharedMaterials = null }: DisposeOwnedSubtreeOptions = {},
): void {
  if (!root) return;
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (!(
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    )) {
      return;
    }
    if (!preserveSharedGeometry && obj.geometry) {
      seenGeo.add(obj.geometry);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !(sharedMaterials?.has(m) ?? false)) {
        seenMat.add(m);
      }
    }
  });

  for (const g of seenGeo) {
    try {
      g.dispose();
    } catch {
      // Ignore already-disposed geometry
    }
  }
  for (const m of seenMat) {
    try {
      m.dispose();
    } catch {
      // Ignore already-disposed material
    }
  }
  root.parent?.remove(root);
}
