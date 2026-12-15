import * as THREE from 'three';

/**
 * Shared shader snippets, procedural ribbon builders, and halo factories
 * for the Summit 3D Celestial Recall phantoms (beams, taiji, master, feishu, starfall).
 */

export const RECALL_GLSL_NOISE3 = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }
`;

export function getRecallPixelRatio(): number {
  return typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1;
}

export interface RecallHaloOptions {
  readonly size: number;
  readonly spinSpeed?: number;
  readonly ring2Freq?: number;
  readonly spokeFreq?: number;
  readonly spokeMinR?: number;
  readonly coreDecay?: number;
  readonly ring1RimMix?: number;
  readonly ring2GoldWeight?: number;
  readonly includeLockGlow?: boolean;
}

export interface RecallHaloBundle {
  readonly mesh: THREE.Mesh;
  readonly geo: THREE.PlaneGeometry;
  readonly mat: THREE.ShaderMaterial;
  readonly uniforms: {
    readonly uTime: THREE.IUniform<number>;
    readonly uOpacity: THREE.IUniform<number>;
    readonly uLockGlow: THREE.IUniform<number>;
    readonly uMotion: THREE.IUniform<number>;
  };
}

export function createRecallWaterMistHalo({
  size,
  spinSpeed = 0.24,
  ring2Freq = 8.0,
  spokeFreq = 4.0,
  spokeMinR = 0.24,
  coreDecay = 4.2,
  ring1RimMix = 0.52,
  ring2GoldWeight = 0.48,
  includeLockGlow = false,
}: RecallHaloOptions): RecallHaloBundle {
  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uLockGlow: { value: 0 },
    uMotion: { value: 1.0 },
  };
  const lockTerm = includeLockGlow ? ' + 0.25 * uLockGlow' : '';
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLockGlow;
      uniform float uMotion;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0 || uOpacity < 0.005) discard;
        float t = uTime * uMotion;
        float a = atan(c.y, c.x) + t * ${spinSpeed.toFixed(3)};
        float d1 = (r - 0.78) * 26.0;
        float d2 = (r - 0.54) * 30.0;
        float ring1 = exp(-d1 * d1);
        float ring2 = exp(-d2 * d2) * (0.42 + 0.58 * step(0.0, sin(a * ${ring2Freq.toFixed(1)})));
        float spokes = exp(-pow(max(1e-4, abs(sin(a * ${spokeFreq.toFixed(1)}))), 1.35) * 18.0)
          * smoothstep(${spokeMinR.toFixed(2)}, 0.44, r)
          * (1.0 - smoothstep(0.75, 0.84, r)) * 0.24;
        float core = exp(-r * r * ${coreDecay.toFixed(2)}) * 0.18;
        vec3 col = mix(vec3(0.18, 0.48, 0.60), vec3(0.92, 0.78, 0.46), 0.34 + ${ring2GoldWeight.toFixed(2)} * ring2${lockTerm});
        col = mix(col, vec3(0.84, 0.96, 1.0), ring1 * ${ring1RimMix.toFixed(2)});
        float alpha = (ring1 * 0.58 + ring2 * 0.46 + spokes + core) * (1.0 - smoothstep(0.86, 1.0, r)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.08;
  mesh.renderOrder = 11;
  return { mesh, geo, mat, uniforms };
}

export function buildTaperedSilkRibbonGeometry({
  segs,
  halfWidthMax,
  evalPoint,
  cylindricalRadial = false,
}: {
  readonly segs: number;
  readonly halfWidthMax: number;
  readonly evalPoint: (u: number, out: THREE.Vector3) => void;
  readonly cylindricalRadial?: boolean;
}): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];
  const pCur = new THREE.Vector3();
  const pNxt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const rad = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    evalPoint(u, pCur);
    if (u < 1) {
      evalPoint(Math.min(1, u + 0.01), pNxt);
      tan.subVectors(pNxt, pCur).normalize();
    } else {
      evalPoint(Math.max(0, u - 0.01), pNxt);
      tan.subVectors(pCur, pNxt).normalize();
    }
    if (cylindricalRadial) {
      rad.set(pCur.x, 0, pCur.z).normalize();
    } else {
      rad.copy(pCur).normalize();
    }
    side.crossVectors(tan, rad).normalize();
    const halfW = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.78) * halfWidthMax;
    const b = i * 6;
    pos[b] = pCur.x - side.x * halfW;
    pos[b + 1] = pCur.y - side.y * halfW;
    pos[b + 2] = pCur.z - side.z * halfW;
    pos[b + 3] = pCur.x + side.x * halfW;
    pos[b + 4] = pCur.y + side.y * halfW;
    pos[b + 5] = pCur.z + side.z * halfW;
    const ub = i * 4;
    uvs[ub] = u;
    uvs[ub + 1] = 0;
    uvs[ub + 2] = u;
    uvs[ub + 3] = 1;
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

export interface RecallSilkSharedUniforms {
  readonly uTime: THREE.IUniform<number>;
  readonly uRise: THREE.IUniform<number>;
  readonly uDissolve: THREE.IUniform<number>;
  readonly uOpacity: THREE.IUniform<number>;
  readonly uMotion: THREE.IUniform<number>;
}

export function createRecallSilkRibbonMaterial({
  sharedUniforms,
  colAHex,
  colBHex,
  corePow = 0.85,
  tipInEnd = 0.22,
  flowFreq = 11.5,
  flowSpeed = 2.1,
  flowMix = 0.62,
  frostMix = 0.32,
  flowAlpha = 0.36,
  maxAlpha = 0.56,
}: {
  readonly sharedUniforms: RecallSilkSharedUniforms;
  readonly colAHex: number;
  readonly colBHex: number;
  readonly corePow?: number;
  readonly tipInEnd?: number;
  readonly flowFreq?: number;
  readonly flowSpeed?: number;
  readonly flowMix?: number;
  readonly frostMix?: number;
  readonly flowAlpha?: number;
  readonly maxAlpha?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uRise: sharedUniforms.uRise,
      uDissolve: sharedUniforms.uDissolve,
      uOpacity: sharedUniforms.uOpacity,
      uMotion: sharedUniforms.uMotion,
      uColA: { value: new THREE.Color(colAHex) },
      uColB: { value: new THREE.Color(colBHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uMotion;
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec2 vUv;
      void main() {
        if (uOpacity < 0.006) discard;
        float t = uTime * uMotion;
        float core = pow(max(1e-4, sin(clamp(vUv.y, 0.0, 1.0) * 3.14159)), ${corePow.toFixed(2)});
        float tip = smoothstep(0.0, ${tipInEnd.toFixed(2)}, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
        float flow = 0.5 + 0.5 * sin(vUv.x * ${flowFreq.toFixed(2)} - t * ${flowSpeed.toFixed(2)});
        vec3 col = mix(uColA, uColB, clamp(flow * ${flowMix.toFixed(2)} + uDissolve * 0.4, 0.0, 1.0));
        col = mix(col, vec3(0.84, 0.96, 1.0), core * ${frostMix.toFixed(2)});
        float env = smoothstep(0.14, 0.90, uRise) * (1.0 - smoothstep(0.08, 0.88, uDissolve));
        float a = core * tip * (0.24 + ${flowAlpha.toFixed(2)} * flow) * env * uOpacity;
        if (a < 0.006) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, ${maxAlpha.toFixed(2)}));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
