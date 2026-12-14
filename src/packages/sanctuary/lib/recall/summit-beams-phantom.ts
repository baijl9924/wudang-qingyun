import * as THREE from 'three';
import { createWudangGltfLoader } from '../craft/gltf-loader';

/**
 * Summit 3D Celestial Celadon-Mist 「一柱十二梁」 Spectral Phantom (V2 Xianxia Upgrade)
 * (#32 Anime Rework — Style A 清冷仙侠空灵 · 冰青玉雕 · 鎏金榫脉 · 气韵缠柱)
 *
 * Upgraded to match the translucent water-mist cinema language of the Martial Arts Master:
 * - Two-pass transparent-queue depth pre-pass (`renderOrder=9`) + hollow translucent celadon-jade
 *   Fresnel glass shader (`renderOrder=10`, `LessEqualDepth` + `polygonOffset`), so twilight
 *   mountains breathe softly through the 12 beams while every chamfer & tenon glows moonlit frost.
 * - Organic water-mist dissolution at the lower stone plinth (zero clunky solid saucer),
 *   gilded mortise meridian pulses (`鎏金榫脉`) instead of opaque yellow paint blocks.
 * - Surrounded by 3 counter-rotating gossamer architectural tier rings, twin ascending 3D
 *   needle-tapered celadon-gold silk Qi ribbons coiling around the interlocking beams, and
 *   32 ascending mortise stardust pearls — all reflected live in the 44m Sky-Mirror.
 */

export interface CreateSummitBeamsPhantomOptions {
  readonly scene: THREE.Scene;
}

export interface SummitBeamsPhantomUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly aspect: number;
  readonly show: boolean;
  readonly wingSign?: number;
  readonly saver: boolean;
  readonly reduced: boolean;
}

export interface SummitBeamsPhantomUpdateResult {
  readonly ready: boolean;
}

export interface SummitBeamsPhantomController {
  readonly root: THREE.Group;
  update(options: SummitBeamsPhantomUpdateOptions): SummitBeamsPhantomUpdateResult;
  dispose(): void;
  isReady(): boolean;
}

interface BeamUserData {
  readonly kind?: string;
  readonly dir?: readonly [number, number];
  readonly tier?: number;
  readonly y?: number;
}

interface TierRingConfig {
  readonly y: number;
  readonly sc: number;
  readonly tiltX: number;
  readonly tiltZ: number;
}

interface TierRingEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly cfg: TierRingConfig;
}

type MovablePart =
  | {
      readonly obj: THREE.Object3D;
      readonly kind: 'beam';
      readonly tier: number;
      readonly dirX: number;
      readonly dirZ: number;
      readonly basePos: THREE.Vector3;
    }
  | {
      readonly obj: THREE.Object3D;
      readonly kind: 'crown';
      readonly basePos: THREE.Vector3;
    };

function disposeGltfScene(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      if (obj.geometry) geos.add(obj.geometry);
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of ms) {
        if (m) mats.add(m);
      }
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) {
    try {
      m.dispose();
    } catch {
      // ignore already-disposed material
    }
  }
}

function getSafePixelRatio(): number {
  return typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1;
}

export function createSummitBeamsPhantom({
  scene,
}: CreateSummitBeamsPhantomOptions): SummitBeamsPhantomController {
  const root = new THREE.Group();
  root.name = 'SummitBeams3DPhantom';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const tiltGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  tiltGroup.add(spinGroup);
  root.add(tiltGroup);

  const GLSL_NOISE3 = /* glsl */ `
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

  const sharedUniforms = {
    uTime: { value: 0 },
    uRise: { value: 0 },
    uDissolve: { value: 0 },
    uOpacity: { value: 0 },
    uLockGlow: { value: 0 },
    uMotion: { value: 1.0 },
    uMinY: { value: 0.0 },
    uHeight: { value: 3.8 },
  };

  const PHANTOM_VERT = /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vLocalY;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      vLocalY = position.y;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const depthMat = new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uRise: sharedUniforms.uRise,
      uDissolve: sharedUniforms.uDissolve,
      uOpacity: sharedUniforms.uOpacity,
      uMotion: sharedUniforms.uMotion,
      uMinY: sharedUniforms.uMinY,
      uHeight: sharedUniforms.uHeight,
    },
    vertexShader: PHANTOM_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uMotion;
      uniform float uMinY;
      uniform float uHeight;
      varying vec3 vWorldPos;
      varying float vLocalY;
      ${GLSL_NOISE3}
      void main() {
        if (uOpacity < 0.006) discard;
        float t = uTime * uMotion;
        float hNorm = clamp((vLocalY - uMinY) / max(uHeight, 0.1), 0.0, 1.0);
        float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));
        float riseFront = uRise * 1.32 - 0.12;
        if (hNorm + (n - 0.5) * 0.18 > riseFront + 0.06) discard;
        float disCut = uDissolve * 1.30 - 0.10;
        if (hNorm * 0.62 + n * 0.38 < disCut - 0.04) discard;
        // Skip invisible mist-dissolved plinth hem so it never punches depth holes into the base halo
        float wisp = noise3(vWorldPos * 2.8 + vec3(-t * 0.55, -t * 0.45, 0.0));
        if (hNorm + (wisp - 0.5) * 0.10 < 0.01) discard;
        gl_FragColor = vec4(0.0);
      }
    `,
  });

  function makePhantomMaterial({
    baseHex,
    rimHex,
    goldBias = 0.0,
    coreAlpha = 0.24,
    rimAlpha = 0.86,
  }: {
    readonly baseHex: number;
    readonly rimHex: number;
    readonly goldBias?: number;
    readonly coreAlpha?: number;
    readonly rimAlpha?: number;
  }): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.FrontSide,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uRise: sharedUniforms.uRise,
        uDissolve: sharedUniforms.uDissolve,
        uOpacity: sharedUniforms.uOpacity,
        uLockGlow: sharedUniforms.uLockGlow,
        uMotion: sharedUniforms.uMotion,
        uMinY: sharedUniforms.uMinY,
        uHeight: sharedUniforms.uHeight,
        uBaseCol: { value: new THREE.Color(baseHex) },
        uRimCol: { value: new THREE.Color(rimHex) },
        uGoldBias: { value: goldBias },
        uCoreAlpha: { value: coreAlpha },
        uRimAlpha: { value: rimAlpha },
      },
      vertexShader: PHANTOM_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uLockGlow;
        uniform float uMotion;
        uniform float uMinY;
        uniform float uHeight;
        uniform vec3 uBaseCol;
        uniform vec3 uRimCol;
        uniform float uGoldBias;
        uniform float uCoreAlpha;
        uniform float uRimAlpha;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vLocalY;
        ${GLSL_NOISE3}

        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float hNorm = clamp((vLocalY - uMinY) / max(uHeight, 0.1), 0.0, 1.0);
          float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));
          float wisp = noise3(vWorldPos * 2.8 + vec3(-t * 0.55, -t * 0.45, 0.0));

          // Upward frost-cyan condensation reveal from plinth to dougong crown
          float riseFront = uRise * 1.32 - 0.12;
          float riseField = hNorm + (n - 0.5) * 0.18;
          if (riseField > riseFront + 0.06) discard;
          float riseRim = smoothstep(riseFront - 0.16, riseFront - 0.01, riseField)
            * (1.0 - smoothstep(riseFront - 0.01, riseFront + 0.06, riseField));

          // Upward gold-cyan stardust erosion during convergence into Golden Hall
          float disCut = uDissolve * 1.30 - 0.10;
          float disField = hNorm * 0.62 + n * 0.38;
          if (disField < disCut - 0.04) discard;
          float disRim = smoothstep(disCut - 0.04, disCut + 0.05, disField)
            * (1.0 - smoothstep(disCut + 0.05, disCut + 0.18, disField));
          float sparkN = max(noise3(vWorldPos * 7.4 + vec3(0.0, -t * 2.4, 0.0)), 0.0);
          float spark = pow(sparkN, 4.0) * disRim * 2.5;

          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0), 1.90);

          vec3 keyDir = normalize(vec3(0.40, 0.76, 0.52));
          float keyDiff = max(dot(N, keyDir), 0.0);
          float topLight = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          float spec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 26.0);

          vec3 frostCol = vec3(0.76, 0.95, 1.00);
          vec3 goldCol  = vec3(0.95, 0.80, 0.45);

          // Hollow translucent celadon-jade sculpture + delicate ascending blueprint meridian bands
          vec3 celadonCore = mix(
            uBaseCol * 0.68,
            uBaseCol * 1.48,
            clamp(keyDiff * 0.58 + topLight * 0.28 + wisp * 0.22, 0.0, 1.0)
          );
          float merWave = max(0.5 + 0.5 * sin(hNorm * 32.0 - t * 2.1), 0.0);
          float merSq = merWave * merWave;
          float meridian = merSq * merSq;
          vec3 col = mix(celadonCore, uRimCol, clamp(fres * 0.90 + spec * 0.45, 0.0, 1.0));
          col += mix(frostCol, goldCol, 0.35 + 0.55 * uGoldBias) * meridian * (0.14 + 0.22 * fres);

          // Whisper-gold luminescence along mortise joints & dougong eaves (never flat opaque yellow!)
          col = mix(col, mix(celadonCore, goldCol, 0.65), uGoldBias * (0.28 + 0.52 * fres));

          // Vertical resonance pulse sweeping up column right as 12 beams snap locked!
          float dLock = (hNorm - (0.12 + uLockGlow * 0.88)) * 4.2;
          float lockWave = exp(-dLock * dLock) * sin(uLockGlow * 3.14159);
          col += mix(frostCol, goldCol, 0.55 + 0.30 * uGoldBias) * lockWave * 1.05;

          // Condensation & convergence dissolve blooms
          col += frostCol * riseRim * 0.90 * (1.0 - smoothstep(0.84, 1.0, uRise));
          col += mix(frostCol, goldCol, 0.62) * (disRim * 0.92 + spark) * smoothstep(0.01, 0.14, uDissolve);

          // Soft organic water-mist dissolution at lower plinth hem (zero harsh solid saucer cutoff!)
          float baseMist = smoothstep(0.0, 0.14, hNorm + (wisp - 0.5) * 0.10);
          float alpha = mix(uCoreAlpha, uRimAlpha, fres) * (0.82 + 0.18 * wisp) * baseMist * uOpacity;
          alpha += (lockWave * 0.22 + meridian * 0.08 * fres) * baseMist * uOpacity;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const mats = {
    timber: makePhantomMaterial({
      baseHex: 0x18475c,
      rimHex: 0xdaf7ff,
      goldBias: 0.12,
      coreAlpha: 0.24,
      rimAlpha: 0.86,
    }),
    stone: makePhantomMaterial({
      baseHex: 0x1a4256,
      rimHex: 0xc2eefc,
      goldBias: 0.08,
      coreAlpha: 0.18,
      rimAlpha: 0.72,
    }),
    mortise: makePhantomMaterial({
      baseHex: 0x265466,
      rimHex: 0xf7de92,
      goldBias: 0.78,
      coreAlpha: 0.3,
      rimAlpha: 0.9,
    }),
    crown: makePhantomMaterial({
      baseHex: 0x215064,
      rimHex: 0xf6db8c,
      goldBias: 0.56,
      coreAlpha: 0.26,
      rimAlpha: 0.88,
    }),
  };

  const guideMat = new THREE.LineDashedMaterial({
    color: 0xeed07e,
    dashSize: 0.09,
    gapSize: 0.06,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  // Refined non-clipping celadon-gold water-mist compass halo beneath the levitating column
  const haloUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uLockGlow: { value: 0 },
    uMotion: { value: 1.0 },
  };
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: haloUniforms,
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
        float a = atan(c.y, c.x) + t * 0.22;
        float d1 = (r - 0.78) * 26.0;
        float d2 = (r - 0.54) * 30.0;
        float ring1 = exp(-d1 * d1);
        float ring2 = exp(-d2 * d2) * (0.42 + 0.58 * step(0.0, sin(a * 12.0)));
        float spokes = exp(-pow(abs(sin(a * 6.0)), 1.35) * 18.0) * smoothstep(0.22, 0.44, r) * (1.0 - smoothstep(0.75, 0.84, r)) * 0.24;
        float soft = exp(-r * r * 4.0) * 0.18;
        vec3 col = mix(vec3(0.18, 0.48, 0.60), vec3(0.92, 0.78, 0.46), 0.34 + 0.45 * ring2 + 0.25 * uLockGlow);
        col = mix(col, vec3(0.84, 0.96, 1.0), ring1 * 0.52);
        float alpha = (ring1 * 0.58 + ring2 * 0.46 + spokes + soft) * (1.0 - smoothstep(0.86, 1.0, r)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const haloGeo = new THREE.PlaneGeometry(4.8, 4.8);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.08;
  haloMesh.renderOrder = 11;
  root.add(haloMesh);

  // 3 Gossamer Architectural Celestial Astrolabe Rings surrounding the 3 cross-beam tiers
  const tierRingGeo = new THREE.RingGeometry(1.52, 1.88, 64);
  function makeTierRingMat(tierIdx: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uRise: sharedUniforms.uRise,
        uDissolve: sharedUniforms.uDissolve,
        uOpacity: sharedUniforms.uOpacity,
        uLockGlow: sharedUniforms.uLockGlow,
        uMotion: sharedUniforms.uMotion,
        uTier: { value: tierIdx },
      },
      vertexShader: /* glsl */ `
        varying vec2 vLocalXY;
        void main() { vLocalXY = position.xy / 1.88; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uLockGlow;
        uniform float uMotion;
        uniform float uTier;
        varying vec2 vLocalXY;
        void main() {
          float r = length(vLocalXY);
          if (r < 0.80 || r > 1.0 || uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float a = atan(vLocalXY.y, vLocalXY.x) + (abs(uTier - 1.0) < 0.5 ? -1.0 : 1.0) * t * 0.28;
          float dMain = (r - 0.90) * 44.0;
          float dInner = (r - 0.83) * 52.0;
          float mainArc = exp(-dMain * dMain);
          float innerArc = exp(-dInner * dInner) * 0.55;
          float ticks = pow(max(0.0, cos(a * 12.0)), 14.0) * smoothstep(0.83, 0.86, r) * (1.0 - smoothstep(0.94, 0.98, r));
          float pulse = 0.55 + 0.45 * sin(a * 2.0 - t * 1.4 + uTier * 2.1);
          vec3 col = mix(vec3(0.16, 0.48, 0.62), vec3(0.94, 0.79, 0.44), clamp(0.32 + ticks * 0.65 + uLockGlow * 0.35, 0.0, 1.0));
          col = mix(col, vec3(0.82, 0.96, 1.0), mainArc * 0.42);
          float env = smoothstep(0.15 + uTier * 0.14, 0.85, uRise) * (1.0 - smoothstep(0.08, 0.86, uDissolve));
          float alpha = (mainArc * 0.56 + innerArc * 0.40 + ticks * 0.65) * pulse * env * uOpacity;
          if (alpha < 0.006) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }
  const tierRingConfigs: readonly TierRingConfig[] = [
    { y: 1.28, sc: 1.08, tiltX: 0.06, tiltZ: -0.05 },
    { y: 2.24, sc: 1.18, tiltX: -0.07, tiltZ: 0.06 },
    { y: 3.16, sc: 0.96, tiltX: 0.05, tiltZ: 0.04 },
  ];
  const tierRings: readonly TierRingEntry[] = tierRingConfigs.map((cfg, idx) => {
    const mat = makeTierRingMat(idx);
    const mesh = new THREE.Mesh(tierRingGeo, mat);
    mesh.rotation.set(Math.PI / 2 + cfg.tiltX, 0, cfg.tiltZ);
    mesh.position.y = cfg.y;
    mesh.scale.setScalar(cfg.sc);
    mesh.renderOrder = 11;
    tiltGroup.add(mesh);
    return { mesh, mat, cfg };
  });

  // Twin Ascending 3D Needle-Tapered Celadon-Gold Silk Qi Ribbons coiling gracefully around the 12 beams
  function buildSpiralSilkRibbon(
    phaseOffset: number,
    turns: number,
    radiusBot: number,
    radiusTop: number,
    yBot: number,
    yTop: number,
  ): THREE.BufferGeometry {
    const segs = 68;
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const idx: number[] = [];
    const pCur = new THREE.Vector3();
    const pNxt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const rad = new THREE.Vector3();
    const side = new THREE.Vector3();

    const evalPt = (u: number, out: THREE.Vector3): void => {
      const a = phaseOffset + u * Math.PI * 2.0 * turns;
      const r = THREE.MathUtils.lerp(radiusBot, radiusTop, u) + Math.sin(u * Math.PI * 2.0) * 0.22;
      const y = THREE.MathUtils.lerp(yBot, yTop, u);
      out.set(Math.cos(a) * r, y, Math.sin(a) * r);
    };

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      evalPt(u, pCur);
      if (u < 1) {
        evalPt(Math.min(1, u + 0.01), pNxt);
        tan.subVectors(pNxt, pCur).normalize();
      } else {
        evalPt(Math.max(0, u - 0.01), pNxt);
        tan.subVectors(pCur, pNxt).normalize();
      }
      rad.set(pCur.x, 0, pCur.z).normalize();
      side.crossVectors(tan, rad).normalize();
      const halfW = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.78) * 0.2;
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

  function makeSilkMat(colAHex: number, colBHex: number): THREE.ShaderMaterial {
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
          float core = pow(max(0.0, sin(clamp(vUv.y, 0.0, 1.0) * 3.14159)), 0.85);
          float tip = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
          float flow = 0.5 + 0.5 * sin(vUv.x * 11.5 - t * 2.1);
          vec3 col = mix(uColA, uColB, clamp(flow * 0.62 + uDissolve * 0.4, 0.0, 1.0));
          col = mix(col, vec3(0.84, 0.96, 1.0), core * 0.32);
          float env = smoothstep(0.14, 0.90, uRise) * (1.0 - smoothstep(0.08, 0.88, uDissolve));
          float a = core * tip * (0.24 + 0.36 * flow) * env * uOpacity;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.56));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const spiralGroup = new THREE.Group();
  const silkGeoA = buildSpiralSilkRibbon(0.0, 1.35, 1.65, 1.15, 0.35, 4.15);
  const silkGeoB = buildSpiralSilkRibbon(Math.PI, 1.2, 1.48, 1.4, 0.6, 3.85);
  const silkMatA = makeSilkMat(0x20607a, 0xf2d17c);
  const silkMatB = makeSilkMat(0x1b5068, 0xcaf3ff);
  const silkMeshA = new THREE.Mesh(silkGeoA, silkMatA);
  const silkMeshB = new THREE.Mesh(silkGeoB, silkMatB);
  silkMeshA.renderOrder = 11;
  silkMeshB.renderOrder = 11;
  spiralGroup.add(silkMeshA, silkMeshB);
  tiltGroup.add(spiralGroup);

  // 32 Ascending Mortise Stardust Pearls rising gently around the interlocking beams
  const SPARK_N = 32;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkSeed = new Float32Array(SPARK_N);
  for (let i = 0; i < SPARK_N; i++) sparkSeed[i] = (i * 0.6180339) % 1;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 1));
  const sparkUniforms = {
    uOpacity: { value: 0 },
    uPixelRatio: { value: getSafePixelRatio() },
  };
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: sparkUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uPixelRatio;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(
          (15.0 * (0.55 + 0.45 * aSeed) * uPixelRatio) / max(-mv.z, 1.0),
          2.0 * uPixelRatio,
          11.0 * uPixelRatio
        );
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float g = exp(-r * r * 26.0);
        vec3 col = mix(vec3(0.74, 0.94, 1.0), vec3(0.98, 0.86, 0.54), vSeed);
        float a = g * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.onBeforeRender = (renderer) => {
    sparkUniforms.uPixelRatio.value = renderer.getPixelRatio();
  };
  sparkPoints.renderOrder = 11;
  sparkPoints.frustumCulled = false;
  tiltGroup.add(sparkPoints);

  let loadStarted = false;
  let loaded = false;
  let loadFailed = false;
  let disposed = false;
  let glbRoot: THREE.Group | null = null;
  let guideLines: THREE.LineSegments | null = null;
  const movables: MovablePart[] = [];
  let spinAngle = 0.42;
  let lastT = -1;

  function ensureLoaded(): void {
    if (loadStarted || disposed) return;
    loadStarted = true;
    const loader = createWudangGltfLoader();
    try {
      loader.load(
        '/models/twelve_beams_baked.glb',
        (gltf) => {
          if (disposed || !gltf?.scene) {
            if (gltf?.scene) disposeGltfScene(gltf.scene);
            return;
          }
          glbRoot = gltf.scene;
          const replacedMats = new Set<THREE.Material>();
          const depthPairs: THREE.Mesh[] = [];
          const guideVerts: number[] = [];
          const seenKeys = new Set<string>();

          glbRoot.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
            obj.castShadow = false;
            obj.receiveShadow = false;
            obj.renderOrder = 10;
            const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
            let mName = '';
            for (const origMat of origMats) {
              if (origMat) {
                if (!mName && origMat.name) mName = origMat.name;
                replacedMats.add(origMat);
              }
            }

            const ex = (obj.userData ?? {}) as BeamUserData;
            if (
              mName.includes('Mortise') ||
              mName.includes('Wedge') ||
              mName.includes('Hardwood') ||
              mName.includes('Bronze')
            ) {
              obj.material = mats.mortise;
            } else if (ex.kind === 'crown') {
              obj.material = mats.crown;
            } else if (mName.includes('Stone')) {
              obj.material = mats.stone;
            } else {
              obj.material = mats.timber;
            }
            depthPairs.push(obj);

            if (
              ex.kind === 'beam' &&
              Array.isArray(ex.dir) &&
              typeof ex.dir[0] === 'number' &&
              typeof ex.dir[1] === 'number'
            ) {
              const tier = typeof ex.tier === 'number' ? ex.tier : 0;
              const dx = ex.dir[0];
              const dz = ex.dir[1];
              movables.push({
                obj,
                kind: 'beam',
                tier,
                dirX: dx,
                dirZ: dz,
                basePos: obj.position.clone(),
              });
              const yRef = typeof ex.y === 'number' ? ex.y : 0.84 + tier * 0.54;
              const gKey = `${tier}:${dx.toFixed(2)}:${dz.toFixed(2)}`;
              if (!seenKeys.has(gKey)) {
                seenKeys.add(gKey);
                guideVerts.push(
                  dx * 0.16,
                  yRef,
                  dz * 0.16,
                  dx * 0.78,
                  yRef + (tier - 1) * 0.14,
                  dz * 0.78,
                );
              }
            } else if (ex.kind === 'crown') {
              movables.push({ obj, kind: 'crown', basePos: obj.position.clone() });
            }
          });

          // Attach transparent-queue depth pre-pass clones as direct children so beams move in 100% lockstep
          for (const src of depthPairs) {
            const dm = new THREE.Mesh(src.geometry, depthMat);
            dm.renderOrder = 9;
            src.add(dm);
          }
          for (const m of replacedMats) {
            try {
              m.dispose();
            } catch {
              // ignore already-disposed material
            }
          }

          glbRoot.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(glbRoot);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const targetHeight = 4.35;
          const sc = size.y > 0.1 ? targetHeight / size.y : 1.62;
          glbRoot.scale.setScalar(sc);
          glbRoot.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);

          sharedUniforms.uMinY.value = box.min.y;
          sharedUniforms.uHeight.value = Math.max(0.5, size.y);

          if (guideVerts.length > 0) {
            const gGeo = new THREE.BufferGeometry();
            gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
            guideLines = new THREE.LineSegments(gGeo, guideMat);
            guideLines.computeLineDistances();
            guideLines.renderOrder = 11;
            guideLines.visible = false;
            glbRoot.add(guideLines);
          }

          spinGroup.add(glbRoot);
          loaded = true;
        },
        undefined,
        () => {
          loadFailed = true;
        },
      );
    } catch {
      loadFailed = true;
    }
  }

  function update({
    t,
    p,
    aspect,
    show,
    wingSign = 0,
    saver,
    reduced,
  }: SummitBeamsPhantomUpdateOptions): SummitBeamsPhantomUpdateResult {
    if (!show || wingSign === 0 || saver || loadFailed || p < 0.876 || p > 0.948) {
      root.visible = false;
      lastT = -1;
      return { ready: loaded && !loadFailed && !saver };
    }
    ensureLoaded();
    if (!loaded) {
      root.visible = false;
      return { ready: false };
    }

    const rise = reduced ? 1.0 : smooth(p, 0.882, 0.894);
    const dis = reduced ? smooth(p, 0.922, 0.936) : smooth(p, 0.92, 0.942);
    const op = smooth(p, 0.881, 0.887) * (1 - smooth(p, 0.936, 0.945));
    root.visible = op > 0.006;
    if (!root.visible) return { ready: true };

    const dt = lastT >= 0 ? Math.min(0.08, Math.max(0, t - lastT)) : 0.016;
    lastT = t;
    if (!reduced) {
      spinAngle += dt * 0.26;
      spiralGroup.rotation.y -= dt * 0.42;
    }

    const portrait = aspect < 0.95;
    const bob = reduced ? 0.0 : Math.sin(t * 1.15) * 0.14;
    const pullIn = dis * (portrait ? 0.65 : 1.55);
    if (portrait) {
      root.position.set(wingSign * (2.6 - pullIn), 22.35 + bob + dis * 0.55, -218.8);
      root.scale.setScalar(0.62);
    } else {
      root.position.set(wingSign * (7.15 - pullIn), 18.28 + bob + dis * 0.65, -217.5);
      root.scale.setScalar(1.0);
    }
    // Gentle 3/4 architectural tilt so the radial cruciform mortises & dougong tiers read sculpturally
    tiltGroup.rotation.x = 0.12 + (reduced ? 0.0 : Math.sin(t * 0.55) * 0.04);
    tiltGroup.rotation.z = -wingSign * 0.05;
    spinGroup.rotation.y = spinAngle;

    const ev = reduced ? 0.0 : (1.0 - smooth(p, 0.888, 0.919)) * 0.86;
    for (const m of movables) {
      if (m.kind === 'beam') {
        const tierLag = Math.min(1.0, Math.max(0.0, ev * (1.0 + m.tier * 0.14)));
        const radial = tierLag * 0.62;
        const lift = tierLag * (m.tier - 1) * 0.16;
        m.obj.position.set(
          m.basePos.x + m.dirX * radial,
          m.basePos.y + lift,
          m.basePos.z + m.dirZ * radial,
        );
      } else {
        m.obj.position.set(m.basePos.x, m.basePos.y + ev * 0.46, m.basePos.z);
      }
    }

    const lockGlow = reduced ? 0.0 : smooth(p, 0.913, 0.922) * (1.0 - smooth(p, 0.922, 0.935));
    const motion = reduced ? 0.0 : 1.0;

    sharedUniforms.uTime.value = t;
    sharedUniforms.uRise.value = rise;
    sharedUniforms.uDissolve.value = dis;
    sharedUniforms.uOpacity.value = op;
    sharedUniforms.uLockGlow.value = lockGlow;
    sharedUniforms.uMotion.value = motion;

    if (guideLines) {
      const gOp = ev * 0.52 * op * (1.0 - dis);
      guideLines.visible = gOp > 0.02;
      guideMat.opacity = gOp;
    }

    for (let i = 0; i < tierRings.length; i++) {
      const tr = tierRings[i]!;
      tr.mesh.rotation.z = tr.cfg.tiltZ + (reduced ? 0.0 : t * (i % 2 === 0 ? 0.28 : -0.34));
    }

    for (let i = 0; i < SPARK_N; i++) {
      const s = sparkSeed[i] ?? 0;
      const cyc = reduced ? s : (((t * 0.24 + s) % 1.0) + 1.0) % 1.0;
      const ang = s * Math.PI * 14.0 + (reduced ? 0.0 : t * (0.45 + s * 0.35));
      const rad = 0.72 + (1.0 - cyc) * 0.95 + Math.sin(cyc * Math.PI) * 0.32;
      sparkPosAttr.setXYZ(i, Math.cos(ang) * rad, 0.35 + cyc * 3.85, Math.sin(ang) * rad);
    }
    sparkPosAttr.needsUpdate = true;
    sparkUniforms.uOpacity.value = op * (1.0 - dis * 0.75) * 0.62;
    sparkUniforms.uPixelRatio.value = getSafePixelRatio();

    haloUniforms.uTime.value = t;
    haloUniforms.uOpacity.value = op * (1.0 - dis * 0.88) * 0.78;
    haloUniforms.uLockGlow.value = lockGlow;
    haloUniforms.uMotion.value = motion;

    return { ready: true };
  }

  function dispose(): void {
    disposed = true;
    scene.remove(root);
    if (glbRoot) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      glbRoot.traverse((obj) => {
        if (
          (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) &&
          obj.geometry &&
          !disposedGeos.has(obj.geometry)
        ) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
      });
    }
    guideMat.dispose();
    depthMat.dispose();
    for (const m of Object.values(mats)) m.dispose();
    haloGeo.dispose();
    haloMat.dispose();
    tierRingGeo.dispose();
    for (const tr of tierRings) tr.mat.dispose();
    silkGeoA.dispose();
    silkGeoB.dispose();
    silkMatA.dispose();
    silkMatB.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
  }

  return { root, update, dispose, isReady: () => loaded && !loadFailed };
}
