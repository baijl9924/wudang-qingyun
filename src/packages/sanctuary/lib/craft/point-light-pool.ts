import * as THREE from 'three';

export interface VirtualPointLight {
  readonly id: string;
  readonly position: THREE.Vector3;
  readonly color: THREE.Color;
  intensity: number;
  distance: number;
  decay: number;
  priorityInspectKind?: string;
}

export interface RegisterPointLightOptions {
  readonly id: string;
  readonly color: THREE.ColorRepresentation;
  readonly intensity: number;
  readonly distance: number;
  readonly decay: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly priorityInspectKind?: string;
}

export interface PointLightPool {
  readonly lights: readonly THREE.PointLight[];
  register(opts: RegisterPointLightOptions): VirtualPointLight;
  update(camPos: THREE.Vector3, inspectKind?: string | null): void;
  dispose(): void;
}

const POOL_SIZE = 4;

/**
 * Fixed-slot PointLight pool permanently mounted on the root Scene (`visible = true` forever).
 *
 * Keeps `NUM_POINT_LIGHTS` locked at `POOL_SIZE` (4) across the entire 5-act journey so:
 * 1. Toggling act/landmark subtrees (`artifactGroup`, `gateFacade`, etc.) NEVER alters
 *    `NUM_POINT_LIGHTS` and NEVER triggers full-scene PBR shader recompilation stalls.
 * 2. Every `MeshStandardMaterial` / `MeshPhysicalMaterial` compiles a lean 4-light loop
 *    instead of a 14-light loop (3-4x faster ANGLE/D3D11 FXC compilation & lower fragment ALU).
 */
export function createPointLightPool(scene: THREE.Scene, slotCount = POOL_SIZE): PointLightPool {
  const count = Math.max(1, Math.min(8, slotCount | 0));
  const lights: THREE.PointLight[] = [];
  for (let i = 0; i < count; i++) {
    const pl = new THREE.PointLight(0xffb860, 0.0, 10.0, 1.5);
    pl.visible = true;
    pl.castShadow = false;
    pl.name = `WudangPooledPointLight_${i}`;
    scene.add(pl);
    lights.push(pl);
  }

  const virtuals: VirtualPointLight[] = [];
  const chosen: Array<VirtualPointLight | null> = new Array<VirtualPointLight | null>(count).fill(
    null,
  );
  const chosenScore = new Float64Array(count);

  function register(opts: RegisterPointLightOptions): VirtualPointLight {
    const entry: VirtualPointLight = {
      id: opts.id,
      position: new THREE.Vector3(opts.x, opts.y, opts.z),
      color: new THREE.Color(opts.color),
      intensity: opts.intensity,
      distance: opts.distance,
      decay: opts.decay,
      priorityInspectKind: opts.priorityInspectKind,
    };
    virtuals.push(entry);
    return entry;
  }

  function update(camPos: THREE.Vector3, inspectKind: string | null = null): void {
    for (let s = 0; s < count; s++) {
      chosen[s] = null;
      chosenScore[s] = Infinity;
    }

    const cx = camPos.x;
    const cy = camPos.y;
    const cz = camPos.z;

    for (let i = 0; i < virtuals.length; i++) {
      const v = virtuals[i];
      if (!v || v.intensity <= 0.001) continue;

      const dx = v.position.x - cx;
      const dy = v.position.y - cy;
      const dz = v.position.z - cz; // Negative = ahead of camera (looking along -Z)
      const distSq = dx * dx + dy * dy + dz * dz;
      const maxRange = 46.0 + v.distance;
      if (distSq > maxRange * maxRange && !(inspectKind && v.priorityInspectKind === inspectKind)) {
        continue;
      }

      let score: number;
      if (inspectKind && v.priorityInspectKind === inspectKind) {
        score = -1000.0;
      } else {
        // Strongly prioritize lights ahead of camera (-38m..+4m) vs behind camera (+Z)
        const behindPenalty = dz > 4.0 ? (dz - 4.0) * 4.5 : 0.0;
        score = Math.sqrt(distSq) + behindPenalty;
      }

      // Insertion into fixed top-K slots without heap allocation
      let worstIdx = 0;
      let worstScore = chosenScore[0] ?? Infinity;
      for (let s = 1; s < count; s++) {
        const sc = chosenScore[s] ?? Infinity;
        if (sc > worstScore) {
          worstScore = sc;
          worstIdx = s;
        }
      }
      if (score < worstScore) {
        chosen[worstIdx] = v;
        chosenScore[worstIdx] = score;
      }
    }

    for (let s = 0; s < count; s++) {
      const light = lights[s];
      if (!light) continue;
      const v = chosen[s];
      if (!v) {
        light.intensity = 0.0;
        continue;
      }
      // Smooth distance fade at outer fringe so slot handoffs never visibly pop
      const dz = Math.abs(v.position.z - cz);
      const fadeStart = 34.0 + v.distance * 0.5;
      const fadeEnd = 46.0 + v.distance;
      const edgeFade =
        inspectKind && v.priorityInspectKind === inspectKind
          ? 1.0
          : 1.0 - THREE.MathUtils.smoothstep(dz, fadeStart, fadeEnd);
      light.position.copy(v.position);
      light.color.copy(v.color);
      light.intensity = v.intensity * edgeFade;
      light.distance = v.distance;
      light.decay = v.decay;
    }
  }

  function dispose(): void {
    virtuals.length = 0;
    for (const l of lights) {
      l.intensity = 0;
      l.parent?.remove(l);
    }
    lights.length = 0;
  }

  return {
    lights,
    register,
    update,
    dispose,
  };
}
