/**
 * Sculpted 3D Wudang Taiji Grandmaster, Gnarled Cliff Pine & Calligraphic Ink Taiji Circle
 * for the real-time WebGL2 «听风 · 松间 · 画圆 · 入山» cinema prologue.
 *
 * Uses the high-poly Blender-sculpted `/models/wudang_taiji_master.glb` (`Master_Figure`,
 * `Master_Sashes`, `Cliff_And_Pine`, `Taiji_Qi_Ribbons`) with custom sunlit Song-ink shaders
 * and continuous 4-phase Wudang Yunshou (云手) vertex kinematics:
 *   - Grounded feet locked solidly on the sculpted cliff crag
 *   - Waist-driven axial rotation (腰为车轴) & bow-stance weight transfer
 *   - Counter-balanced wide-sleeve silk wave synced to the orbiting golden ginkgo leaf
 *   - Dry-brush calligraphic sumi-ink Taiji circle framing the rising sun (Yang eye) and ginkgo leaf (Yin eye)
 */

import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface TaijiMasterUpdateArgs {
  readonly t: number;
  readonly actPhase: number;
  readonly leafWorldPos: THREE.Vector3;
  readonly circleCenter: THREE.Vector3;
  readonly circleRadius: number;
  readonly visibility: number;
}

export interface GinkgoTaijiMasterRig {
  readonly group: THREE.Group;
  readonly taijiCircleMesh: THREE.Mesh;
  /** Begin loading the sculpted `/models/wudang_taiji_master.glb` asset early during Ch 1. */
  warm(): void;
  /** Returns the world-space position of the Master's leading right palm (for leaf handoff & brush sync). */
  getRightPalmWorld(out: THREE.Vector3): THREE.Vector3;
  /** Update character Yunshou kinematics, sashes, pine breeze, Qi ribbons, and calligraphic Taiji circle. */
  update(opts: TaijiMasterUpdateArgs): void;
  dispose(): void;
}

interface PrologueMasterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: THREE.IUniform<number>;
  readonly uSashPhase: THREE.IUniform<number>;
  readonly uYaw: THREE.IUniform<number>;
  readonly uShiftX: THREE.IUniform<number>;
  readonly uBreathY: THREE.IUniform<number>;
  readonly uArmLift: THREE.IUniform<number>;
  readonly uSleeveWave: THREE.IUniform<number>;
  readonly uOpacity: THREE.IUniform<number>;
  readonly uIsSash: THREE.IUniform<number>;
  readonly uIsCliff: THREE.IUniform<number>;
  readonly uSunDir: THREE.IUniform<THREE.Vector3>;
}

interface PrologueQiUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: THREE.IUniform<number>;
  readonly uOpacity: THREE.IUniform<number>;
  readonly uPulse: THREE.IUniform<number>;
}

interface CalligraphicTaijiUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: THREE.IUniform<number>;
  readonly uStrokeProg: THREE.IUniform<number>;
  readonly uYinFill: THREE.IUniform<number>;
  readonly uDissolve: THREE.IUniform<number>;
  readonly uOpacity: THREE.IUniform<number>;
}

const MASTER_GLB_URL = '/models/wudang_taiji_master.glb';
const MASTER_SCALE = 0.56;
/** Bounded retries after a transient GLB failure before cooling down for this cycle. */
const MAX_MASTER_LOAD_ATTEMPTS = 3;
const MASTER_RETRY_BASE_DELAY_MS = 5000;
const MASTER_EXHAUSTED_COOLDOWN_MS = 30_000;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function createPrologueMasterMaterial(opts: {
  readonly isSash: boolean;
  readonly isCliff: boolean;
}): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: PrologueMasterUniforms;
} {
  const uniforms: PrologueMasterUniforms = {
    uTime: { value: 0.0 },
    uSashPhase: { value: 0.0 },
    uYaw: { value: 0.0 },
    uShiftX: { value: 0.0 },
    uBreathY: { value: 0.0 },
    uArmLift: { value: 0.0 },
    uSleeveWave: { value: 0.0 },
    uOpacity: { value: 1.0 },
    uIsSash: { value: opts.isSash ? 1.0 : 0.0 },
    uIsCliff: { value: opts.isCliff ? 1.0 : 0.0 },
    uSunDir: { value: new THREE.Vector3(0.66, 0.36, -0.66).normalize() },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !opts.isSash,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 uv1;
      uniform float uTime;
      uniform float uSashPhase;
      uniform float uYaw;
      uniform float uShiftX;
      uniform float uBreathY;
      uniform float uArmLift;
      uniform float uSleeveWave;
      uniform float uIsSash;
      uniform float uIsCliff;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        vec3 nrm = normal;

        if (uIsSash > 0.5) {
          // Flowing silk waist sashes trailing dynamically behind the waist turn
          float flex = clamp(uv1.y, 0.0, 1.0);
          float w = uSashPhase - uv.x * 4.8;
          p.x += uShiftX * (1.0 - flex * 0.45);
          p.y += uBreathY * 0.7 + sin(w) * (0.14 + abs(uYaw) * 0.16) * flex;
          p.z += cos(w * 0.82 + 0.6) * 0.11 * flex - uYaw * 0.42 * flex;
        } else if (uIsCliff > 0.5) {
          // Subtle living mountain breeze swaying only the upper overhanging pine canopy
          float canopy = smoothstep(2.4, 4.9, p.y);
          p.x += sin(uTime * 1.05 + p.x * 0.6) * 0.055 * canopy;
          p.y += cos(uTime * 0.85 + p.x * 0.9) * 0.032 * canopy;
        } else {
          // Authentic Wudang Taiji Yunshou (以腰带臂 · 虚实转换 · 宽袖拂风) on sculpted figure:
          // Feet remain firmly rooted while waist turns, weight shifts, and wide sleeves sweep in fluid arcs.
          float h = clamp(p.y / 3.68, 0.0, 1.0);
          float footLock = smoothstep(0.14, 0.42, h);
          float torsoWeight = smoothstep(0.28, 0.78, h);
          float armReach = smoothstep(0.32, 1.25, length(p.xz)) * smoothstep(0.44, 0.86, h);
          float rightSide = smoothstep(-0.15, 0.55, p.x);
          float leftSide = 1.0 - smoothstep(-0.55, 0.15, p.x);

          // 1. Axial waist rotation (腰为车轴) driving shoulders & arms together
          float yaw = uYaw * torsoWeight;
          float cY = cos(yaw);
          float sY = sin(yaw);
          p.xz = vec2(cY * p.x - sY * p.z, sY * p.x + cY * p.z);
          nrm.xz = vec2(cY * nrm.x - sY * nrm.z, sY * nrm.x + cY * nrm.z);

          // 2. Grounded bow-stance weight shift & martial breathing rise/sink
          p.x += uShiftX * footLock;
          p.y += uBreathY * footLock;

          // 3. Asymmetric counter-balanced Taiji arm lift & flowing silk sleeve wave
          p.y += (uArmLift * rightSide - uArmLift * 0.42 * leftSide) * armReach;
          p.z += (uArmLift * 0.55 * rightSide - uArmLift * 0.35 * leftSide) * armReach;
          p.y += sin(uSleeveWave + (rightSide - leftSide) * 1.15) * 0.16 * armReach;
          p.z += cos(uSleeveWave * 0.92 + p.x * 1.1) * 0.12 * armReach;
        }

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * nrm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uIsSash;
      uniform float uIsCliff;
      uniform vec3 uSunDir;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        if (uOpacity < 0.008) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ao = clamp(vUv1.x, 0.16, 1.0);
        float hMask = clamp(vUv1.y, 0.0, 1.0);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(0.0, 1.0 - ndv), 2.15);
        float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float backSun = pow(max(0.0, dot(V, -L)), 2.4);

        // Rich Song pine-soot ink shading with warm backlit sunrise gold rim
        float lum = dot(vColor, vec3(0.299, 0.587, 0.114));
        vec3 deepInk = uIsCliff > 0.5 ? vec3(0.014, 0.024, 0.032) : vec3(0.012, 0.022, 0.036);
        vec3 midCeladon = uIsCliff > 0.5 ? vec3(0.055, 0.088, 0.082) : vec3(0.068, 0.108, 0.138);
        vec3 rimAmber = vec3(1.22, 0.86, 0.38);

        vec3 col = mix(deepInk, midCeladon, smoothstep(0.04, 0.62, lum * 0.82 + ndl * 0.45) * ao);
        col = mix(col, vColor * 0.42, 0.34);
        col += rimAmber * fresnel * (0.34 + 0.66 * ndl + 0.35 * backSun) * (uIsCliff > 0.5 ? 0.68 : 1.08);

        // Soft cloud-sea veil dissolving lower cliff base cleanly into the sunrise valley
        float baseMist = uIsCliff > 0.5
          ? (1.0 - smoothstep(0.04, 0.36, hMask))
          : (uIsSash > 0.5 ? smoothstep(0.72, 1.0, vUv.x) * 0.45 : 0.0);
        vec3 mistCol = vec3(0.56, 0.64, 0.66);
        col = mix(col, mistCol, baseMist * 0.72);
        float alpha = uOpacity * (1.0 - baseMist * 0.58);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  return { material, uniforms };
}

function createPrologueQiMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: PrologueQiUniforms;
} {
  const uniforms: PrologueQiUniforms = {
    uTime: { value: 0.0 },
    uOpacity: { value: 0.0 },
    uPulse: { value: 0.0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 uv1;
      uniform float uTime;
      varying vec2 vUv;
      varying vec2 vUv1;
      void main() {
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        p.y += sin(uTime * 1.4 - uv.x * 5.2) * 0.06;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      varying vec2 vUv;
      varying vec2 vUv1;
      void main() {
        if (uOpacity < 0.008) discard;
        float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float ribbon = pow(max(0.0, core), 1.75);
        float endFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float flow = 0.55 + 0.45 * sin(vUv.x * 16.0 - uTime * 3.4);
        vec3 qiCol = mix(vec3(0.45, 0.72, 0.78), vec3(1.18, 0.84, 0.36), vUv.x * 0.75 + uPulse * 0.25);
        float alpha = ribbon * endFade * flow * uOpacity * (0.34 + 0.42 * uPulse);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(qiCol * alpha, alpha);
      }
    `,
  });
  return { material, uniforms };
}

function createCalligraphicTaijiMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: CalligraphicTaijiUniforms;
} {
  const uniforms: CalligraphicTaijiUniforms = {
    uTime: { value: 0.0 },
    uStrokeProg: { value: 0.0 },
    uYinFill: { value: 0.0 },
    uDissolve: { value: 0.0 },
    uOpacity: { value: 0.0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrokeProg;
      uniform float uYinFill;
      uniform float uDissolve;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash21(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
        q += dot(q, q.yzx + 19.19);
        return fract((q.x + q.y) * q.z);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.07 + vec2(1.7, 3.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        if (uOpacity < 0.005 || uStrokeProg < 0.005) discard;
        vec2 p = (vUv - 0.5) * 2.0; // -1..1 circle space
        float r = length(p);
        if (r > 1.04) discard;

        // Sweep clockwise starting at 9 o'clock (PI) over the top rising sun (PI/2 -> 0 -> -PI/2 -> -PI)
        float rawAng = atan(p.y, p.x);
        float cwAngle = mod(3.14159265 - rawAng, 6.2831853);
        float angNorm = cwAngle / 6.2831853;

        float n1 = fbm(p * 4.5 + vec2(uTime * 0.08, -uTime * 0.05));
        float bristle = vnoise(vec2(angNorm * 46.0, r * 38.0 + n1 * 3.0));
        float dryBrush = smoothstep(0.22, 0.80, bristle * 0.72 + n1 * 0.45);

        // 1. Bold expressive calligraphic dry-brush sumi-ink outer ring (飞白墨圈)
        float ringR = 0.72 + (n1 - 0.5) * 0.042;
        float ringW = 0.072 + 0.030 * sin(angNorm * 6.2831853) + (bristle - 0.5) * 0.024;
        float ringMask = 1.0 - smoothstep(ringW * 0.40, ringW * 1.18, abs(r - ringR));
        ringMask *= (0.72 + 0.28 * dryBrush);

        float progEdge = smoothstep(angNorm - 0.055, angNorm + 0.015, uStrokeProg);
        float tipDist = abs(angNorm - uStrokeProg);
        float tipGlow =
          (1.0 - smoothstep(0.0, 0.065, tipDist)) *
          (1.0 - smoothstep(0.0, 0.16, abs(r - ringR))) *
          (1.0 - smoothstep(0.92, 1.0, uStrokeProg));

        float outerInk = ringMask * progEdge;

        // 2. Classic Yin-Yang S-curve ink wash framing upper-right rising sun (Yang eye) & lower-left ginkgo leaf (Yin eye)
        float insideCircle = 1.0 - smoothstep(ringR - 0.04, ringR + 0.03, r);
        float sunClear = smoothstep(0.18, 0.34, length(p - vec2(0.28, 0.28)));
        // Divide diagonally so upper-right sun sits cleanly inside luminous Yang half, lower-left carries smoky Yin wash
        float sCurve = (p.x * 0.65 + p.y * 0.76) + 0.22 * sin((p.x - p.y) * 3.2) + (n1 - 0.5) * 0.12;
        float yinRegion = (1.0 - smoothstep(-0.08, 0.14, sCurve)) * insideCircle * sunClear;
        float yinDot = (1.0 - smoothstep(0.07, 0.15, length(p - vec2(-0.24, -0.24)))) * insideCircle;

        float yinSmoke = clamp(yinRegion * 0.54 + yinDot * 0.68, 0.0, 0.78) * (0.68 + 0.32 * n1) * uYinFill;

        // 3. Organic upward mist dissolve as the ginkgo leaf departs toward the mirror water
        float dissolveNoise = fbm(p * 3.8 + vec2(0.0, -uTime * 0.42));
        float dissolveMask = smoothstep(
          uDissolve * 1.35 - 0.28,
          uDissolve * 1.35 + 0.08,
          dissolveNoise * 0.72 + (1.0 - vUv.y) * 0.28
        );

        float alpha = clamp(outerInk * 0.94 + yinSmoke, 0.0, 0.94) * dissolveMask * uOpacity;
        if (alpha < 0.005 && tipGlow < 0.01) discard;

        vec3 inkCol = mix(vec3(0.010, 0.018, 0.026), vec3(0.036, 0.052, 0.064), n1);
        vec3 goldSpark = vec3(1.38, 0.88, 0.28);
        vec3 finalCol = mix(inkCol, goldSpark, clamp(tipGlow * 0.85, 0.0, 1.0));
        float finalAlpha = clamp(alpha + tipGlow * 0.85 * dissolveMask * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(finalCol, finalAlpha);
      }
    `,
  });
  return { material, uniforms };
}

export function createGinkgoTaijiMasterRig(): GinkgoTaijiMasterRig {
  const group = new THREE.Group();
  group.name = 'PrologueTaijiMasterRig';

  const modelPivot = new THREE.Group();
  modelPivot.name = 'PrologueSculptedMasterPivot';
  modelPivot.scale.setScalar(MASTER_SCALE);
  // Subtle hero 3/4 turn toward camera & sunrise cloud-sea
  modelPivot.rotation.y = 0.24;
  group.add(modelPivot);

  const figureMatPack = createPrologueMasterMaterial({ isSash: false, isCliff: false });
  const sashMatPack = createPrologueMasterMaterial({ isSash: true, isCliff: false });
  const cliffMatPack = createPrologueMasterMaterial({ isSash: false, isCliff: true });
  const matPacks = [figureMatPack, sashMatPack, cliffMatPack] as const;
  const qiMatPack = createPrologueQiMaterial();
  const { material: taijiMat, uniforms: taijiUniforms } = createCalligraphicTaijiMaterial();

  const disposeMaterialLike = (mat: THREE.Material | THREE.Material[] | undefined): void => {
    if (!mat) return;
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else {
      mat.dispose();
    }
  };

  const geometries: THREE.BufferGeometry[] = [];
  const disposableTrees: THREE.Object3D[] = [];
  let isDisposed = false;
  let loadStarted = false;
  let loaded = false;
  let loadAttempts = 0;
  let exhaustedUntil = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let sashPhaseAcc = 0;
  let lastT = 0;

  // Virtual right-palm anchor matching Master_Figure's extended right hand in modelPivot local space
  const rightPalmAnchor = new THREE.Object3D();
  rightPalmAnchor.position.set(1.48, 2.38, 0.42);
  modelPivot.add(rightPalmAnchor);

  // Calligraphic Dry-Brush Ink Taiji Circle Mesh (朝阳水墨太极)
  const taijiGeo = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
  geometries.push(taijiGeo);
  const taijiCircleMesh = new THREE.Mesh(taijiGeo, taijiMat);
  taijiCircleMesh.name = 'PrologueCalligraphicTaiji';
  taijiCircleMesh.renderOrder = 6;
  group.add(taijiCircleMesh);

  const scratchPos = new THREE.Vector3();

  function scheduleLoadRetry(): void {
    if (isDisposed || loaded) return;
    if (loadAttempts >= MAX_MASTER_LOAD_ATTEMPTS) {
      // Exhausted this cycle: unlatch so a later warm()/update() starts a
      // fresh cycle after the cooldown instead of one transient failure
      // hiding the Master for the whole prologue.
      loadStarted = false;
      loadAttempts = 0;
      exhaustedUntil = Date.now() + MASTER_EXHAUSTED_COOLDOWN_MS;
      return;
    }
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (isDisposed || loaded) return;
      startLoad();
    }, MASTER_RETRY_BASE_DELAY_MS * loadAttempts);
  }

  function startLoad(): void {
    loadAttempts += 1;
    const loader = new GLTFLoader();
    if (typeof loader.setMeshoptDecoder === 'function' && MeshoptDecoder) {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    loader.load(
      MASTER_GLB_URL,
      (gltf) => {
        if (!gltf?.scene) {
          scheduleLoadRetry();
          return;
        }
        if (isDisposed) {
          gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry?.dispose();
              disposeMaterialLike(obj.material);
            }
          });
          return;
        }
        const root = gltf.scene;
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
          const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
          const prevMat = obj.material;
          if (obj.name === 'Master_Figure' && hasBaked) {
            obj.material = figureMatPack.material;
            obj.renderOrder = 4;
          } else if (obj.name === 'Master_Sashes' && hasBaked) {
            obj.material = sashMatPack.material;
            obj.renderOrder = 5;
          } else if (obj.name === 'Cliff_And_Pine' && hasBaked) {
            obj.material = cliffMatPack.material;
            obj.renderOrder = 2;
          } else if (obj.name === 'Taiji_Qi_Ribbons' && obj.geometry.attributes.uv1) {
            obj.material = qiMatPack.material;
            obj.renderOrder = 5;
          }
          if (obj.material !== prevMat) {
            disposeMaterialLike(prevMat);
          }
        });
        disposableTrees.push(root);
        modelPivot.add(root);
        loaded = true;
        loadAttempts = 0;
        exhaustedUntil = 0;
      },
      undefined,
      () => {
        scheduleLoadRetry();
      },
    );
  }

  function warm(): void {
    if (loadStarted || loaded || isDisposed || typeof window === 'undefined') return;
    if (Date.now() < exhaustedUntil) return;
    loadStarted = true;
    startLoad();
  }

  function update({
    t,
    actPhase,
    circleCenter,
    circleRadius,
    visibility,
  }: TaijiMasterUpdateArgs): void {
    warm();

    const vis = clamp01(visibility);
    group.visible = vis > 0.005;
    if (!group.visible) return;

    const dt = lastT > 0 ? Math.min(0.05, Math.max(0.001, t - lastT)) : 0.016;
    lastT = t;

    const p = clamp01(actPhase);
    const wCatch = THREE.MathUtils.smoothstep(p, 0.22, 0.38);
    const wCircle =
      THREE.MathUtils.smoothstep(p, 0.4, 0.48) * (1.0 - THREE.MathUtils.smoothstep(p, 0.84, 0.94));
    const circleU = clamp01((p - 0.42) / 0.44);
    const circleAngle = circleU * Math.PI * 2.0;

    // 4-phase Wudang Yunshou kinematics (起势迎叶 -> 柔掌接叶 -> 云手画圆 -> 收势化云)
    const yaw =
      THREE.MathUtils.lerp(-0.14, 0.08, wCatch) +
      Math.sin(circleAngle) * 0.34 * wCircle +
      Math.sin(t * 0.85) * 0.04;
    const shiftX =
      THREE.MathUtils.lerp(-0.1, 0.05, wCatch) + Math.sin(circleAngle - 0.35) * 0.16 * wCircle;
    const breathY =
      Math.sin(t * 1.45) * 0.03 - wCatch * 0.06 + Math.sin(circleAngle) * 0.08 * wCircle;
    const armLift =
      THREE.MathUtils.lerp(0.08, 0.24, wCatch) + Math.sin(circleAngle - 0.4) * 0.32 * wCircle;
    const sleeveWave = t * 1.65 + circleAngle * 1.25;
    sashPhaseAcc += dt * (2.25 + wCircle * 1.45);

    for (const pack of matPacks) {
      pack.uniforms.uTime.value = t;
      pack.uniforms.uSashPhase.value = sashPhaseAcc;
      pack.uniforms.uYaw.value = yaw;
      pack.uniforms.uShiftX.value = shiftX;
      pack.uniforms.uBreathY.value = breathY;
      pack.uniforms.uArmLift.value = armLift;
      pack.uniforms.uSleeveWave.value = sleeveWave;
      pack.uniforms.uOpacity.value = vis;
    }

    // Track right-palm anchor smoothly with the vertex shader kinematics so the ginkgo leaf couples cleanly
    const cY = Math.cos(yaw);
    const sY = Math.sin(yaw);
    const bx = 1.48;
    const bz = 0.42;
    rightPalmAnchor.position.set(
      cY * bx - sY * bz + shiftX,
      2.38 + breathY + armLift + Math.sin(sleeveWave + 1.15) * 0.16,
      sY * bx + cY * bz + armLift * 0.55,
    );

    // Sculpted 3D Qi ribbons glow warmly during palm catch & Taiji circle
    qiMatPack.uniforms.uTime.value = t;
    qiMatPack.uniforms.uPulse.value = clamp01(wCatch * 0.45 + wCircle * 0.95);
    qiMatPack.uniforms.uOpacity.value =
      vis *
      THREE.MathUtils.smoothstep(p, 0.18, 0.36) *
      (1.0 - THREE.MathUtils.smoothstep(p, 0.86, 0.98));

    // Calligraphic Dry-Brush Ink Taiji Circle framing the rising sun (Yang eye) & ginkgo leaf (Yin eye)
    const strokeProg = THREE.MathUtils.smoothstep(p, 0.42, 0.82);
    const yinFill = THREE.MathUtils.smoothstep(p, 0.58, 0.84);
    const dissolve = THREE.MathUtils.smoothstep(p, 0.86, 0.99);
    const circleVis =
      THREE.MathUtils.smoothstep(p, 0.4, 0.45) *
      (1.0 - THREE.MathUtils.smoothstep(p, 0.95, 1.0)) *
      vis;

    taijiCircleMesh.visible = circleVis > 0.005;
    if (taijiCircleMesh.visible) {
      scratchPos.copy(circleCenter);
      group.worldToLocal(scratchPos);
      taijiCircleMesh.position.copy(scratchPos);
      const scale = circleRadius * 1.44;
      taijiCircleMesh.scale.set(scale, scale, 1);
      taijiUniforms.uTime.value = t;
      taijiUniforms.uStrokeProg.value = strokeProg;
      taijiUniforms.uYinFill.value = yinFill;
      taijiUniforms.uDissolve.value = dissolve;
      taijiUniforms.uOpacity.value = circleVis;
    }
  }

  function getRightPalmWorld(out: THREE.Vector3): THREE.Vector3 {
    group.updateMatrixWorld(true);
    return rightPalmAnchor.getWorldPosition(out);
  }

  function dispose(): void {
    isDisposed = true;
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    for (const tree of disposableTrees) {
      tree.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry?.dispose();
      });
    }
    disposableTrees.length = 0;
    for (const g of geometries) g.dispose();
    geometries.length = 0;
    figureMatPack.material.dispose();
    sashMatPack.material.dispose();
    cliffMatPack.material.dispose();
    qiMatPack.material.dispose();
    taijiMat.dispose();
  }

  return {
    group,
    taijiCircleMesh,
    warm,
    getRightPalmWorld,
    update,
    dispose,
  };
}
