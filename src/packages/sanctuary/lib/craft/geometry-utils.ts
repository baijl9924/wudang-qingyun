import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface AddMergedByMaterialOptions {
  readonly noShadowMats?: ReadonlySet<THREE.Material> | null;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}

/**
 * Merge static architectural sub-meshes grouped by material, applying each
 * source mesh's local matrix before merging (~95% fewer draw calls).
 */
export function addMergedByMaterial(
  parent: THREE.Object3D,
  meshes: readonly THREE.Mesh[],
  {
    noShadowMats = null,
    castShadow = false,
    receiveShadow = false,
  }: AddMergedByMaterialOptions = {},
): THREE.Mesh[] {
  const created: THREE.Mesh[] = [];
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const seenSrcGeos = new Set<THREE.BufferGeometry>();
  const preservedSrcGeos = new Set<THREE.BufferGeometry>();

  for (const m of meshes) {
    m.updateMatrix();
    if (Array.isArray(m.material) && m.material.length > 1) {
      preservedSrcGeos.add(m.geometry);
      m.castShadow = castShadow && !m.material.some((mat) => noShadowMats?.has(mat) ?? false);
      m.receiveShadow = receiveShadow;
      parent.add(m);
      created.push(m);
      continue;
    }

    seenSrcGeos.add(m.geometry);
    const baked = m.geometry.clone();
    baked.applyMatrix4(m.matrix);
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat) {
      baked.dispose();
      continue;
    }
    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(baked);
  }

  for (const [mat, geos] of buckets.entries()) {
    const allowCastShadow = castShadow && !(noShadowMats?.has(mat) ?? false);
    if (geos.length === 1) {
      const only = geos[0];
      if (only) {
        const out = new THREE.Mesh(only, mat);
        out.castShadow = allowCastShadow;
        out.receiveShadow = receiveShadow;
        parent.add(out);
        created.push(out);
      }
      continue;
    }

    // Normalize mixed indexed (e.g. BoxGeometry/CylinderGeometry) + non-indexed (e.g. ExtrudeGeometry)
    // geometries and intersect attributes so BufferGeometryUtils.mergeGeometries never silently returns null.
    const hasIndexed = geos.some((g) => g.index !== null);
    const hasNonIndexed = geos.some((g) => g.index === null);
    const normalized: THREE.BufferGeometry[] = [];
    for (const g of geos) {
      let cur = g;
      if (!cur.attributes.normal) cur.computeVertexNormals();
      if (hasIndexed && hasNonIndexed && cur.index !== null) {
        cur = cur.toNonIndexed();
        g.dispose();
      }
      normalized.push(cur);
    }

    const commonAttrs = new Set<string>(Object.keys(normalized[0]?.attributes ?? {}));
    for (let i = 1; i < normalized.length; i++) {
      const attrs = normalized[i]?.attributes ?? {};
      for (const name of [...commonAttrs]) {
        if (!(name in attrs)) commonAttrs.delete(name);
      }
    }
    for (const g of normalized) {
      for (const name of Object.keys(g.attributes)) {
        if (!commonAttrs.has(name)) g.deleteAttribute(name);
      }
    }

    const merged = mergeGeometries(normalized, false);
    if (merged) {
      const out = new THREE.Mesh(merged, mat);
      out.castShadow = allowCastShadow;
      out.receiveShadow = receiveShadow;
      parent.add(out);
      created.push(out);
      for (const g of normalized) g.dispose();
    } else {
      for (const g of normalized) {
        const out = new THREE.Mesh(g, mat);
        out.castShadow = allowCastShadow;
        out.receiveShadow = receiveShadow;
        parent.add(out);
        created.push(out);
      }
    }
  }

  for (const g of seenSrcGeos) {
    if (!preservedSrcGeos.has(g)) g.dispose();
  }
  return created;
}
