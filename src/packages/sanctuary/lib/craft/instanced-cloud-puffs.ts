import * as THREE from 'three';

export interface GateCloudPuffSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
  readonly op: number;
  readonly spd: number;
  readonly ti: number;
}

export interface InstancedGateCloudPuffs {
  readonly meshes: readonly THREE.InstancedMesh[];
  update(t: number, bridgeVis: number, fogColor?: THREE.Color | null): void;
  dispose(): void;
}

/**
 * Batches N drifting soft-cloud billboards grouped by texture into at most
 * `cloudPuffTexs.length` GPU `InstancedMesh`es (e.g. 25 Zixiao gate puffs -> 4 draws),
 * animating horizontal sway directly in the vertex shader (zero per-frame JS transform loop).
 */
export function createInstancedGateCloudPuffs(
  parent: THREE.Object3D,
  specs: readonly GateCloudPuffSpec[],
  cloudPuffTexs: readonly THREE.Texture[],
  fogColor: THREE.Color,
  renderOrder = 2,
): InstancedGateCloudPuffs {
  if (cloudPuffTexs.length === 0 || specs.length === 0) {
    return {
      meshes: [],
      update() {},
      dispose() {},
    };
  }

  const buckets = new Map<number, GateCloudPuffSpec[]>();
  for (const ps of specs) {
    const idx = ps.ti % cloudPuffTexs.length;
    let list = buckets.get(idx);
    if (!list) {
      list = [];
      buckets.set(idx, list);
    }
    list.push(ps);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const mats: THREE.ShaderMaterial[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();

  for (const [texIdx, list] of buckets.entries()) {
    const tex = cloudPuffTexs[texIdx];
    if (!tex || list.length === 0) continue;

    const geo = new THREE.PlaneGeometry(1, 1);
    const params = new Float32Array(list.length * 4);
    for (let i = 0; i < list.length; i++) {
      const ps = list[i]!;
      // (baseOp, swaySign, phase, unused)
      params[i * 4 + 0] = ps.op;
      params[i * 4 + 1] = Math.sign(ps.spd) * 1.45;
      params[i * 4 + 2] = ps.x * 0.17;
      params[i * 4 + 3] = 0;
    }
    geo.setAttribute('aPuffParam', new THREE.InstancedBufferAttribute(params, 4));
    geos.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uVisScale: { value: 1.0 },
        uFogColor: { value: fogColor.clone() },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPuffParam;
        uniform float uTime;
        varying vec2 vUv;
        varying float vBaseOp;
        void main() {
          vUv = uv;
          vBaseOp = aPuffParam.x;
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          worldPos.x += sin(uTime * 0.095 + aPuffParam.z) * aPuffParam.y;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uVisScale;
        uniform vec3 uFogColor;
        varying vec2 vUv;
        varying float vBaseOp;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          float edge = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x))
                     * smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
          vec3 belly = mix(uFogColor * 0.84, vec3(0.68, 0.77, 0.84), 0.42);
          vec3 crown = vec3(0.99, 0.99, 1.00);
          float vol = smoothstep(0.14, 0.80, vUv.y) * (0.65 + 0.35 * s.r);
          vec3 col = mix(belly, crown, clamp(vol, 0.0, 1.0));
          float a = s.a * edge * vBaseOp * uVisScale;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    mats.push(mat);

    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const ps = list[i]!;
      dummy.position.set(ps.x, ps.y, ps.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(ps.w, ps.h, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    if (inst.boundingSphere) inst.boundingSphere.radius += 2.0;
    inst.renderOrder = renderOrder;
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    parent.add(inst);
    meshes.push(inst);
  }

  return {
    meshes,
    update(t: number, bridgeVis: number, fog?: THREE.Color | null) {
      const vis = bridgeVis > 0.01;
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i]!;
        mesh.visible = vis;
        if (!vis) continue;
        const mat = mats[i]!;
        mat.uniforms.uTime!.value = t;
        mat.uniforms.uVisScale!.value = bridgeVis;
        if (fog) (mat.uniforms.uFogColor!.value as THREE.Color).copy(fog);
      }
    },
    dispose() {
      for (const m of meshes) m.parent?.remove(m);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface SummitCloudRingSpec {
  readonly baseAng: number;
  readonly rad: number;
  readonly w: number;
  readonly h: number;
  readonly yPos: number;
  readonly pitchX: number;
  readonly op: number;
  readonly seed: number;
  readonly puffIdx: number;
  readonly renderOrder: number;
}

export interface InstancedSummitCloudRing {
  readonly meshes: readonly THREE.InstancedMesh[];
  update(t: number, warm: number, strength: number, visible: boolean): void;
  dispose(): void;
}

/**
 * Batches Act 4's 3-tier 34-puff Sea of Clouds ring into 2–4 GPU `InstancedMesh`es
 * (grouped by texture & renderOrder) with GPU orbital rotation around `summitCenterZ`,
 * replacing 34 individual `ShaderMaterial` + `Mesh` draws and per-frame JS trig loops.
 */
export function createInstancedSummitCloudRing(
  parent: THREE.Object3D,
  specs: readonly SummitCloudRingSpec[],
  puffTexs: readonly THREE.Texture[],
  photoFallbackTex: THREE.Texture,
  summitCenterZ: number,
  registerPuffUniform: (idx: number, uniform: THREE.IUniform<THREE.Texture> | undefined) => void,
): InstancedSummitCloudRing {
  const buckets = new Map<
    string,
    { puffIdx: number; renderOrder: number; list: SummitCloudRingSpec[] }
  >();
  for (const s of specs) {
    const key = `${s.puffIdx}|${s.renderOrder}`;
    let b = buckets.get(key);
    if (!b) {
      b = { puffIdx: s.puffIdx, renderOrder: s.renderOrder, list: [] };
      buckets.set(key, b);
    }
    b.list.push(s);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const mats: THREE.ShaderMaterial[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();

  for (const { puffIdx, renderOrder, list } of buckets.values()) {
    const tex = puffTexs[puffIdx] ?? photoFallbackTex;
    const geo = new THREE.PlaneGeometry(1, 1);
    const attrA = new Float32Array(list.length * 4);
    const attrB = new Float32Array(list.length * 4);
    for (let i = 0; i < list.length; i++) {
      const s = list[i]!;
      // attrA: (baseAng, rad, yPos, pitchX)
      attrA[i * 4 + 0] = s.baseAng;
      attrA[i * 4 + 1] = s.rad;
      attrA[i * 4 + 2] = s.yPos;
      attrA[i * 4 + 3] = s.pitchX;
      // attrB: (w, h, op, seed)
      attrB[i * 4 + 0] = s.w;
      attrB[i * 4 + 1] = s.h;
      attrB[i * 4 + 2] = s.op;
      attrB[i * 4 + 3] = s.seed;
    }
    geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(attrA, 4));
    geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(attrB, 4));
    geos.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uWarm: { value: 0.9 },
        uStrength: { value: 0.0 },
        uCenterZ: { value: summitCenterZ },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aOrbit;
        attribute vec4 aStyle;
        uniform float uTime;
        uniform float uCenterZ;
        varying vec2 vUv;
        varying float vRingOp;
        varying float vSeed;
        void main() {
          vUv = uv;
          vRingOp = aStyle.z;
          vSeed = aStyle.w;
          float ang = aOrbit.x + uTime * 0.008;
          float rad = aOrbit.y;
          float yPos = aOrbit.z;
          float pitch = aOrbit.w;
          vec3 lp = vec3(position.x * aStyle.x, position.y * aStyle.y, 0.0);
          // Apply YXZ Euler (pitch around X, then ang + PI around Y)
          float cp = cos(pitch);
          float sp = sin(pitch);
          vec3 rx = vec3(lp.x, lp.y * cp - lp.z * sp, lp.y * sp + lp.z * cp);
          float yaw = ang + 3.14159265;
          float cy = cos(yaw);
          float sy = sin(yaw);
          vec3 rot = vec3(rx.x * cy + rx.z * sy, rx.y, -rx.x * sy + rx.z * cy);
          vec3 wp = rot + vec3(sin(ang) * rad, yPos, uCenterZ + cos(ang) * rad);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uWarm;
        uniform float uStrength;
        varying vec2 vUv;
        varying float vRingOp;
        varying float vSeed;
        void main() {
          if (uStrength < 0.008) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float env = (1.0 - smoothstep(0.10, 0.96, abs(c.x))) * smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
          if (env < 0.006) discard;
          vec2 u1 = clamp(vUv * vec2(0.96, 0.96) + vec2(0.02 + sin(uTime * 0.05 + vSeed) * 0.02, 0.02), 0.01, 0.99);
          vec2 u2 = clamp(vec2(1.0 - vUv.x, vUv.y) * vec2(0.92, 0.92) + vec2(0.04, 0.04), 0.01, 0.99);
          vec4 tx1 = texture2D(uMap, u1);
          vec4 tx2 = texture2D(uMap, u2);
          float billow = smoothstep(0.08, 0.82, tx1.a * 0.68 + tx2.a * 0.32);
          vec3 trough   = mix(vec3(0.16, 0.23, 0.37), vec3(0.32, 0.24, 0.34), uWarm);
          vec3 midPuff  = mix(vec3(0.38, 0.48, 0.65), vec3(0.84, 0.56, 0.38), uWarm);
          vec3 sunCrest = mix(vec3(0.68, 0.77, 0.89), vec3(1.24, 0.88, 0.54), uWarm);
          float hLit = clamp(vUv.y * 0.58 + billow * 0.52, 0.0, 1.0);
          vec3 col = mix(trough, midPuff, smoothstep(0.08, 0.54, hLit));
          col = mix(col, sunCrest, smoothstep(0.48, 0.92, hLit));
          float a = billow * env * uStrength * vRingOp;
          if (a < 0.008) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.88));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    registerPuffUniform(puffIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    mats.push(mat);

    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    // Bounding sphere centered on summit ring (covers full orbit at all times)
    inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 16, summitCenterZ), 92);
    inst.renderOrder = renderOrder;
    inst.visible = false;
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    parent.add(inst);
    meshes.push(inst);
  }

  return {
    meshes,
    update(t: number, warm: number, strength: number, visible: boolean) {
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i]!;
        mesh.visible = visible;
        if (!visible) continue;
        const mat = mats[i]!;
        mat.uniforms.uTime!.value = t;
        mat.uniforms.uWarm!.value = warm;
        mat.uniforms.uStrength!.value = strength;
      }
    },
    dispose() {
      for (const m of meshes) m.parent?.remove(m);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
