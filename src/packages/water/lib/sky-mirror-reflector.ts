import * as THREE from 'three';

export const REFLECTION_EXCLUDE_LAYER = 1;

/**
 * Mark a cosmetic/particle/overlay object (and its descendants) as excluded from
 * Sky-Mirror planar reflections while remaining visible to the main camera.
 */
export function excludeFromReflection(obj: THREE.Object3D): void {
  obj.traverse((node) => {
    node.layers.set(REFLECTION_EXCLUDE_LAYER);
  });
}

export interface SkyMirrorReflectorShader {
  readonly name?: string;
  readonly uniforms: Record<string, THREE.IUniform<unknown>>;
  readonly vertexShader: string;
  readonly fragmentShader: string;
}

export interface SkyMirrorReflectorOptions {
  readonly color?: THREE.ColorRepresentation;
  readonly clipBias?: number;
  readonly shader: SkyMirrorReflectorShader;
  readonly sharedRenderTarget: THREE.WebGLRenderTarget;
  readonly disableLiveRender?: boolean;
  readonly idleRefreshMs?: number;
}

const DEFAULT_IDLE_REFRESH_MS = 65;
const CAM_EPS = 1e-4;

function matricesDiffer(a: readonly number[], b: Float32Array): boolean {
  for (let i = 0; i < 16; i++) {
    if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > CAM_EPS) return true;
  }
  return false;
}

function copyMatrixElements(src: readonly number[], dst: Float32Array): void {
  for (let i = 0; i < 16; i++) {
    dst[i] = src[i] ?? 0;
  }
}

/**
 * Shared-RenderTarget Planar Mirror Reflector for Wudang's four Sky-Mirror Terraces.
 *
 * Improvements over stock `three/addons/objects/Reflector`:
 * 1. Shares ONE `WebGLRenderTarget` (no MSAA depth resolve) across all 4 terraces ->
 *    zero RT dispose/reallocate GPU stalls on terrace switches and 75% less Reflector VRAM.
 * 2. Reflection camera renders layer `0` only -> skips `REFLECTION_EXCLUDE_LAYER` particles,
 *    click ripples, and dewdrop sparks automatically.
 * 3. Reuses the cached reflection when the camera is stationary within `idleRefreshMs` (65ms)
 *    while rendering every frame whenever the camera moves, orbits, or a terrace switches.
 */
export class SkyMirrorReflector extends THREE.Mesh {
  readonly isReflector = true;
  override readonly type = 'Reflector';
  forceUpdate = false;
  private readonly _reflectionCameras = new WeakMap<THREE.Camera, THREE.Camera>();
  private readonly _sharedRenderTarget: THREE.WebGLRenderTarget;
  private _dirty = true;
  private _lastRenderMs = -Infinity;
  private readonly _lastCamWorld = new Float32Array(16);
  private readonly _lastCamProj = new Float32Array(16);
  private readonly _idleRefreshMs: number;
  private readonly _textureMatrix = new THREE.Matrix4();

  constructor(geometry: THREE.BufferGeometry, options: SkyMirrorReflectorOptions) {
    const color = new THREE.Color(options.color ?? 0x7f7f7f);
    const clipBias = options.clipBias ?? 0;
    const renderTarget = options.sharedRenderTarget;
    const textureMatrix = new THREE.Matrix4();

    const material = new THREE.ShaderMaterial({
      name: options.shader.name ?? 'SkyMirrorReflector',
      uniforms: THREE.UniformsUtils.clone(options.shader.uniforms),
      fragmentShader: options.shader.fragmentShader,
      vertexShader: options.shader.vertexShader,
    });
    if (material.uniforms.tDiffuse) material.uniforms.tDiffuse.value = renderTarget.texture;
    if (material.uniforms.color) material.uniforms.color.value = color;
    if (material.uniforms.textureMatrix) material.uniforms.textureMatrix.value = textureMatrix;

    super(geometry, material);
    this._sharedRenderTarget = renderTarget;
    this._idleRefreshMs = options.idleRefreshMs ?? DEFAULT_IDLE_REFRESH_MS;
    this._textureMatrix = textureMatrix;

    if (options.disableLiveRender) {
      this.onBeforeRender = () => {};
      return;
    }

    const reflectorPlane = new THREE.Plane();
    const normal = new THREE.Vector3();
    const reflectorWorldPosition = new THREE.Vector3();
    const cameraWorldPosition = new THREE.Vector3();
    const rotationMatrix = new THREE.Matrix4();
    const lookAtPosition = new THREE.Vector3(0, 0, -1);
    const clipPlane = new THREE.Vector4();
    const view = new THREE.Vector3();
    const target = new THREE.Vector3();
    const q = new THREE.Vector4();

    this.onBeforeRender = (
      renderer: THREE.WebGLRenderer,
      scene: THREE.Scene,
      camera: THREE.Camera,
    ) => {
      const reflectionCamera = this.getReflectionCamera(camera);

      reflectorWorldPosition.setFromMatrixPosition(this.matrixWorld);
      cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);

      rotationMatrix.extractRotation(this.matrixWorld);
      normal.set(0, 0, 1).applyMatrix4(rotationMatrix);

      view.subVectors(reflectorWorldPosition, cameraWorldPosition);
      if (view.dot(normal) > 0 && !this.forceUpdate) return;

      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const camMoved =
        this._dirty ||
        this.forceUpdate ||
        matricesDiffer(camera.matrixWorld.elements, this._lastCamWorld) ||
        matricesDiffer(camera.projectionMatrix.elements, this._lastCamProj);

      if (!camMoved && nowMs - this._lastRenderMs < this._idleRefreshMs) {
        return;
      }

      view.reflect(normal).negate().add(reflectorWorldPosition);

      rotationMatrix.extractRotation(camera.matrixWorld);
      lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);

      target.subVectors(reflectorWorldPosition, lookAtPosition);
      target.reflect(normal).negate().add(reflectorWorldPosition);

      reflectionCamera.position.copy(view);
      reflectionCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
      reflectionCamera.lookAt(target);
      reflectionCamera.layers.set(0);

      if (
        reflectionCamera instanceof THREE.PerspectiveCamera &&
        camera instanceof THREE.PerspectiveCamera
      ) {
        reflectionCamera.far = camera.far;
      }

      reflectionCamera.updateMatrixWorld();
      reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);
      reflectionCamera.projectionMatrix.elements[8] =
        (reflectionCamera.projectionMatrix.elements[8] ?? 0) * -1;
      reflectionCamera.projectionMatrix.elements[12] =
        (reflectionCamera.projectionMatrix.elements[12] ?? 0) * -1;

      this._textureMatrix.set(
        0.5,
        0.0,
        0.0,
        0.5,
        0.0,
        0.5,
        0.0,
        0.5,
        0.0,
        0.0,
        0.5,
        0.5,
        0.0,
        0.0,
        0.0,
        1.0,
      );
      this._textureMatrix.multiply(reflectionCamera.projectionMatrix);
      this._textureMatrix.multiply(reflectionCamera.matrixWorldInverse);
      this._textureMatrix.multiply(this.matrixWorld);

      // Oblique near-plane projection matrix (Lengyel)
      reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
      reflectorPlane.applyMatrix4(reflectionCamera.matrixWorldInverse);

      clipPlane.set(
        reflectorPlane.normal.x,
        reflectorPlane.normal.y,
        reflectorPlane.normal.z,
        reflectorPlane.constant,
      );

      const projectionMatrix = reflectionCamera.projectionMatrix;
      const e = projectionMatrix.elements;

      if (reflectionCamera instanceof THREE.OrthographicCamera) {
        q.x = (Math.sign(clipPlane.x) + (e[8] ?? 0)) / (e[0] ?? 1);
        q.y = (Math.sign(clipPlane.y) + (e[9] ?? 0)) / (e[5] ?? 1);
        q.z = -((camera as THREE.OrthographicCamera).far ?? 420);
        q.w = 1.0;
      } else {
        q.x = (Math.sign(clipPlane.x) + (e[8] ?? 0)) / (e[0] ?? 1);
        q.y = (Math.sign(clipPlane.y) + (e[9] ?? 0)) / (e[5] ?? 1);
        q.z = -1.0;
        q.w = (1.0 + (e[10] ?? 0)) / (e[14] ?? 1);
      }

      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      e[2] = clipPlane.x;
      e[6] = clipPlane.y;

      if (reflectionCamera instanceof THREE.OrthographicCamera) {
        e[10] = clipPlane.z - clipBias;
        e[14] = clipPlane.w - 1.0;
      } else {
        e[10] = clipPlane.z + 1.0 - clipBias;
        e[14] = clipPlane.w;
      }

      this.visible = false;
      const currentRenderTarget = renderer.getRenderTarget();
      const currentXrEnabled = renderer.xr.enabled;
      const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;

      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this._sharedRenderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, reflectionCamera);

      renderer.xr.enabled = currentXrEnabled;
      renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.setRenderTarget(currentRenderTarget);

      const camWithViewport = camera as THREE.Camera & { viewport?: THREE.Vector4 };
      if (camWithViewport.viewport !== undefined) {
        renderer.state.viewport(camWithViewport.viewport);
      }

      this.visible = true;
      this.forceUpdate = false;
      this._dirty = false;
      this._lastRenderMs = nowMs;
      copyMatrixElements(camera.matrixWorld.elements, this._lastCamWorld);
      copyMatrixElements(camera.projectionMatrix.elements, this._lastCamProj);
    };
  }

  getRenderTarget(): THREE.WebGLRenderTarget {
    return this._sharedRenderTarget;
  }

  invalidate(): void {
    this._dirty = true;
  }

  getReflectionCamera(camera: THREE.Camera): THREE.Camera {
    let reflectionCamera = this._reflectionCameras.get(camera);
    if (reflectionCamera === undefined) {
      reflectionCamera = camera.clone();
      reflectionCamera.layers.set(0);
      this._reflectionCameras.set(camera, reflectionCamera);
    }
    return reflectionCamera;
  }

  override dispose(): void {
    if (Array.isArray(this.material)) {
      for (const m of this.material) m.dispose();
    } else {
      this.material.dispose();
    }
  }
}
