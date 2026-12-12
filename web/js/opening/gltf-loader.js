import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Shared GLTFLoader factory pre-configured with self-hosted MeshoptDecoder
 * (supports EXT_meshopt_compression, KHR_mesh_quantization & EXT_texture_webp).
 */
export function createWudangGltfLoader(manager = undefined) {
  const loader = manager ? new GLTFLoader(manager) : new GLTFLoader();
  if (typeof loader.setMeshoptDecoder === 'function' && MeshoptDecoder) {
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}
