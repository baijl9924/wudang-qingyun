import * as THREE from 'three';

/**
 * Summit 3D Volumetric Taiji Bagua Celestial Phantom (太极八卦虚影 · 紫霄拨云势)
 * (#32 Anime Rework — Style A 清冷仙侠空灵 · 冰青水雾 · 微金气韵)
 *
 * Pure procedural 5-layer volumetric 3D celestial construct (zero network latency!) that floats
 * above the 44m Tianzhu Sky-Mirror whenever the visitor unlocked 「太极拨云」 (`cloud`):
 *   (a) Exact C1-continuous translucent water-ink Yin-Yang core lens with glowing S-curve Qi
 *   (b) Counter-rotating 3D Xiantian Bagua trigram celestial ring (乾兑离震巽坎艮坤)
 *   (c) Dual inclined 3D gyroscopic astrolabe rings with traveling frost-cyan / gold pulses
 *   (d) Twin 3D needle-tapered helical Yin/Yang Qi ribbons orbiting smoothly around the core
 *   (e) Floating horizontal Bagua reflection halo beneath (reflects live upside-down in water!)
 */

export interface CreateSummitTaijiPhantomOptions {
  readonly scene: THREE.Scene;
}

export interface SummitTaijiPhantomUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly aspect: number;
  readonly show: boolean;
  readonly wingSign?: number;
  readonly saver: boolean;
  readonly reduced: boolean;
}

export interface SummitTaijiPhantomUpdateResult {
  readonly ready: boolean;
}

export interface SummitTaijiPhantomController {
  readonly root: THREE.Group;
  update(options: SummitTaijiPhantomUpdateOptions): SummitTaijiPhantomUpdateResult;
  dispose(): void;
}

export function createSummitTaijiPhantom({
  scene,
}: CreateSummitTaijiPhantomOptions): SummitTaijiPhantomController {
  const root = new THREE.Group();
  root.name = 'SummitTaijiBagua3DPhantom';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;

  const center = new THREE.Group();
  center.position.set(0, 2.32, 0);
  root.add(center);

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

  const haloUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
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
      uniform float uMotion;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0 || uOpacity < 0.005) discard;
        float t = uTime * uMotion;
        float a = atan(c.y, c.x) + t * 0.24;
        float d1 = (r - 0.78) * 26.0;
        float d2 = (r - 0.54) * 30.0;
        float ring1 = exp(-d1 * d1);
        float ring2 = exp(-d2 * d2) * (0.42 + 0.58 * step(0.0, sin(a * 8.0)));
        float spokes = exp(-pow(abs(sin(a * 4.0)), 1.35) * 18.0) * smoothstep(0.24, 0.44, r) * (1.0 - smoothstep(0.75, 0.84, r)) * 0.24;
        float core = exp(-r * r * 4.2) * 0.18;
        vec3 col = mix(vec3(0.18, 0.48, 0.60), vec3(0.92, 0.78, 0.46), 0.34 + 0.48 * ring2);
        col = mix(col, vec3(0.84, 0.96, 1.0), ring1 * 0.55);
        float alpha = (ring1 * 0.58 + ring2 * 0.46 + spokes + core) * (1.0 - smoothstep(0.86, 1.0, r)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const haloGeo = new THREE.PlaneGeometry(4.5, 4.5);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.08;
  haloMesh.renderOrder = 11;
  root.add(haloMesh);

  const sharedU = {
    uTime: { value: 0 },
    uRise: { value: 0 },
    uDissolve: { value: 0 },
    uOpacity: { value: 0 },
    uMotion: { value: 1.0 },
    uBaseY: { value: 18.28 },
    uSpanY: { value: 4.3 },
  };

  // A. Exact C1-Continuous Water-Ink Taiji Yin-Yang Core Lens
  const coreGeo = new THREE.CircleGeometry(1.28, 64);
  const coreMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedU.uTime,
      uRise: sharedU.uRise,
      uDissolve: sharedU.uDissolve,
      uOpacity: sharedU.uOpacity,
      uMotion: sharedU.uMotion,
      uBaseY: sharedU.uBaseY,
      uSpanY: sharedU.uSpanY,
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXY;
      varying vec3 vWorldPos;
      void main() {
        vLocalXY = position.xy / 1.28;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uMotion;
      uniform float uBaseY;
      uniform float uSpanY;
      varying vec2 vLocalXY;
      varying vec3 vWorldPos;
      ${GLSL_NOISE3}

      void main() {
        float r = length(vLocalXY);
        if (r > 1.0 || uOpacity < 0.006) discard;
        float t = uTime * uMotion;

        float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
        float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));
        float riseFront = uRise * 1.32 - 0.12;
        float riseField = hNorm + (n - 0.5) * 0.16;
        if (riseField > riseFront + 0.06) discard;
        float riseRim = smoothstep(riseFront - 0.16, riseFront - 0.01, riseField)
          * (1.0 - smoothstep(riseFront - 0.01, riseFront + 0.06, riseField));

        float disCut = uDissolve * 1.30 - 0.10;
        float disField = hNorm * 0.62 + n * 0.38;
        if (disField < disCut - 0.04) discard;
        float disRim = smoothstep(disCut - 0.04, disCut + 0.05, disField)
          * (1.0 - smoothstep(disCut + 0.05, disCut + 0.18, disField));
        float sparkN = max(noise3(vWorldPos * 7.2 + vec3(0.0, -t * 2.2, 0.0)), 0.0);
        float spark = pow(sparkN, 4.0) * disRim * 2.4;

        // Rotate local coordinates smoothly for serene Yin-Yang revolution
        float ang = -t * 0.42;
        float ca = cos(ang), sa = sin(ang);
        vec2 p = vec2(ca * vLocalXY.x - sa * vLocalXY.y, sa * vLocalXY.x + ca * vLocalXY.y);

        float dTop = length(p - vec2(0.0, 0.5));
        float dBot = length(p - vec2(0.0, -0.5));
        float dYang = (p.y >= 0.0)
          ? (p.x >= 0.0 ? max(p.x, 0.5 - dTop) : (0.5 - dTop))
          : (p.x <= 0.0 ? min(p.x, dBot - 0.5) : (dBot - 0.5));
        float yang = smoothstep(-0.024, 0.024, dYang);

        float topEye = 1.0 - smoothstep(0.115, 0.145, dTop);
        float botEye = 1.0 - smoothstep(0.115, 0.145, dBot);
        yang = mix(yang, 0.0, topEye);
        yang = mix(yang, 1.0, botEye);

        float swirl = noise3(vec3(p * 3.1, t * 0.32));
        float dome = sqrt(max(0.0, 1.0 - r * r));
        vec3 yinCol  = mix(vec3(0.04, 0.15, 0.25), vec3(0.14, 0.37, 0.50), swirl * 0.62 + (1.0 - dome) * 0.38);
        vec3 yangCol = mix(vec3(0.54, 0.82, 0.93), vec3(0.93, 0.98, 1.00), swirl * 0.42 + dome * 0.58);
        vec3 col = mix(yinCol, yangCol, yang);

        vec3 frostCol = vec3(0.78, 0.96, 1.00);
        vec3 goldCol  = vec3(0.96, 0.80, 0.44);
        float dSeam = dYang * 24.0;
        float dOuter = (r - 0.95) * 20.0;
        float dBotEye = dBot * 6.5;
        float dTopRing = (dTop - 0.135) * 32.0;
        float sSeam = exp(-dSeam * dSeam) * (1.0 - smoothstep(0.92, 1.0, r));
        float outerRim = exp(-dOuter * dOuter);
        float eyeHaloBot = exp(-dBotEye * dBotEye);
        float eyeRingTop = exp(-dTopRing * dTopRing);

        col = mix(col, mix(goldCol, frostCol, 0.18), botEye * 0.88);
        col = mix(col, vec3(0.05, 0.17, 0.28), topEye * 0.85);
        col += goldCol * (sSeam * 0.55 + eyeHaloBot * 0.42);
        col = mix(col, vec3(0.14, 0.42, 0.56), outerRim * 0.38);
        col += frostCol * (sSeam * 0.26 + outerRim * 0.52 + eyeRingTop * 0.58);
        col += frostCol * riseRim * 0.85 * (1.0 - smoothstep(0.84, 1.0, uRise));
        col += mix(frostCol, goldCol, 0.65) * (disRim * 0.90 + spark) * smoothstep(0.01, 0.14, uDissolve);

        float edgeFade = 1.0 - smoothstep(0.94, 1.0, r);
        float baseAlpha = mix(0.62, 0.72, yang) * (0.78 + 0.22 * (1.0 - dome)) + outerRim * 0.26 + sSeam * 0.18;
        float alpha = clamp(baseAlpha, 0.0, 0.92) * edgeFade * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 10;
  center.add(coreMesh);

  // B. Counter-Rotating 3D Xiantian Bagua Trigram Celestial Ring (乾兑离震巽坎艮坤)
  const baguaGeo = new THREE.RingGeometry(1.38, 1.96, 72);
  const baguaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedU.uTime,
      uRise: sharedU.uRise,
      uDissolve: sharedU.uDissolve,
      uOpacity: sharedU.uOpacity,
      uMotion: sharedU.uMotion,
      uBaseY: sharedU.uBaseY,
      uSpanY: sharedU.uSpanY,
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXY;
      varying vec3 vWorldPos;
      void main() {
        vLocalXY = position.xy / 1.96;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uMotion;
      uniform float uBaseY;
      uniform float uSpanY;
      varying vec2 vLocalXY;
      varying vec3 vWorldPos;

      float trigramCode(float idx) {
        if (idx < 0.5) return 7.0;
        if (idx < 1.5) return 6.0;
        if (idx < 2.5) return 5.0;
        if (idx < 3.5) return 4.0;
        if (idx < 4.5) return 0.0;
        if (idx < 5.5) return 1.0;
        if (idx < 6.5) return 2.0;
        return 3.0;
      }

      void main() {
        float r = length(vLocalXY);
        if (r < 0.70 || r > 1.0 || uOpacity < 0.006) discard;
        float t = uTime * uMotion;

        float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
        float riseCut = uRise * 1.32;
        float disCut = uDissolve * 1.28;
        float env = (1.0 - smoothstep(riseCut - 0.16, riseCut + 0.04, hNorm))
          * smoothstep(disCut - 0.12, disCut + 0.08, hNorm);
        if (env < 0.01) discard;

        float theta = mod(atan(vLocalXY.y, vLocalXY.x) - 1.5707963 - t * 0.22 + 6.2831853, 6.2831853);
        float sectorPos = theta / 0.78539816;
        float octIdx = floor(mod(sectorPos + 0.5, 8.0));
        float localF = fract(sectorPos + 0.5) - 0.5;

        float code = trigramCode(octIdx);
        float b0 = floor(mod(code, 2.0));
        float b1 = floor(mod(floor(code * 0.5), 2.0));
        float b2 = floor(mod(floor(code * 0.25), 2.0));

        float span = 1.0 - smoothstep(0.28, 0.34, abs(localF));
        float gap = smoothstep(0.045, 0.085, abs(localF));
        float bar0 = smoothstep(0.755, 0.768, r) * (1.0 - smoothstep(0.798, 0.811, r)) * span * mix(gap, 1.0, b0);
        float bar1 = smoothstep(0.828, 0.841, r) * (1.0 - smoothstep(0.871, 0.884, r)) * span * mix(gap, 1.0, b1);
        float bar2 = smoothstep(0.900, 0.913, r) * (1.0 - smoothstep(0.943, 0.956, r)) * span * mix(gap, 1.0, b2);
        float trigrams = max(bar0, max(bar1, bar2));

        float dIn = (r - 0.722) * 48.0;
        float dOut = (r - 0.978) * 44.0;
        float dDiv = (0.5 - abs(localF)) * 34.0;
        float innerLine = exp(-dIn * dIn);
        float outerLine = exp(-dOut * dOut);
        float divLine = exp(-dDiv * dDiv) * smoothstep(0.72, 0.76, r) * (1.0 - smoothstep(0.95, 0.98, r)) * 0.45;
        float ringTint = smoothstep(0.71, 0.75, r) * (1.0 - smoothstep(0.95, 0.99, r)) * 0.14;

        // Rich celadon-indigo trigrams with balanced antique-gold sheen so ALL 8 trigrams stay crisp 360° over twilight mist!
        float shimmer = 0.88 + 0.12 * sin(theta * 2.0 + t * 1.4);
        vec3 deepJade = vec3(0.07, 0.25, 0.36);
        vec3 frostCol = vec3(0.74, 0.94, 1.00);
        vec3 goldCol  = vec3(0.92, 0.76, 0.40);
        float goldWave = 0.5 + 0.5 * sin(octIdx * 0.785 + t * 0.85);
        vec3 barCol = mix(deepJade, goldCol, 0.12 + goldWave * 0.18);
        vec3 col = mix(deepJade * 0.9, barCol, clamp(trigrams * 1.15, 0.0, 1.0));
        col = mix(col, mix(frostCol, goldCol, 0.55), clamp(innerLine + outerLine + divLine, 0.0, 1.0) * 0.68);

        float alpha = (ringTint + trigrams * 0.82 + innerLine * 0.58 + outerLine * 0.64 + divLine * 0.65) * shimmer * env * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const baguaMesh = new THREE.Mesh(baguaGeo, baguaMat);
  baguaMesh.position.z = 0.06;
  baguaMesh.renderOrder = 10;
  center.add(baguaMesh);

  // C. Dual Inclined 3D Gyroscopic Astrolabe Rings
  function makeGyroMaterial(goldBias: number, speed: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: sharedU.uTime,
        uRise: sharedU.uRise,
        uDissolve: sharedU.uDissolve,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
        uBaseY: sharedU.uBaseY,
        uSpanY: sharedU.uSpanY,
        uGoldBias: { value: goldBias },
        uSpeed: { value: speed },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uMotion;
        uniform float uBaseY;
        uniform float uSpanY;
        uniform float uGoldBias;
        uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
          float riseCut = uRise * 1.32;
          float disCut = uDissolve * 1.28;
          float env = (1.0 - smoothstep(riseCut - 0.16, riseCut + 0.04, hNorm))
            * smoothstep(disCut - 0.12, disCut + 0.08, hNorm);
          if (env < 0.01) discard;
          float wave = 0.5 + 0.5 * sin(vUv.x * 12.56637 - t * uSpeed);
          float pulse = 0.36 + 0.64 * wave * wave;
          vec3 col = mix(vec3(0.14, 0.44, 0.58), vec3(0.94, 0.79, 0.44), clamp(uGoldBias * 0.72 + pulse * 0.45, 0.0, 1.0));
          col = mix(col, vec3(0.84, 0.96, 1.0), pulse * 0.28);
          float alpha = (0.34 + 0.42 * pulse) * env * uOpacity;
          if (alpha < 0.006) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.76));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const gyroGeoA = new THREE.TorusGeometry(2.08, 0.022, 8, 84);
  const gyroGeoB = new THREE.TorusGeometry(1.74, 0.017, 8, 72);
  const gyroMatA = makeGyroMaterial(0.28, 1.65);
  const gyroMatB = makeGyroMaterial(0.62, -2.05);
  const gyroMeshA = new THREE.Mesh(gyroGeoA, gyroMatA);
  const gyroMeshB = new THREE.Mesh(gyroGeoB, gyroMatB);
  gyroMeshA.rotation.set(0.96, 0.34, 0.0);
  gyroMeshB.rotation.set(-1.08, -0.44, 0.5);
  gyroMeshA.renderOrder = 11;
  gyroMeshB.renderOrder = 11;
  center.add(gyroMeshA, gyroMeshB);

  // D. Twin 3D Needle-Tapered Helical Yin/Yang Qi Ribbons orbiting the core
  function buildTaperedOrbitRibbon(
    phaseOffset: number,
    tiltX: number,
    tiltZ: number,
    radius: number,
  ): THREE.BufferGeometry {
    const segs = 56;
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const idx: number[] = [];
    const pCur = new THREE.Vector3();
    const pNxt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const rad = new THREE.Vector3();
    const side = new THREE.Vector3();
    const qTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ));

    const evalPt = (u: number, out: THREE.Vector3): void => {
      const a = phaseOffset + u * Math.PI * 1.42;
      const r = radius * (0.92 + 0.14 * Math.sin(u * Math.PI));
      const y = Math.sin(u * Math.PI * 2.0) * 0.56;
      out.set(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(qTilt);
    };

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      evalPt(u, pCur);
      evalPt(Math.min(1, u + 0.01), pNxt);
      tan.subVectors(pNxt, pCur).normalize();
      rad.copy(pCur).normalize();
      side.crossVectors(tan, rad).normalize();
      const halfW = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.85) * 0.145;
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

  function makeOrbitRibbonMaterial(colAHex: number, colBHex: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: sharedU.uTime,
        uRise: sharedU.uRise,
        uDissolve: sharedU.uDissolve,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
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
          float dCore = (vUv.y - 0.5) * 3.6;
          float core = exp(-dCore * dCore);
          float tip = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
          float flow = 0.5 + 0.5 * sin(vUv.x * 11.0 - t * 2.8);
          vec3 col = mix(uColA, uColB, clamp(flow * 0.68 + uDissolve * 0.4, 0.0, 1.0));
          float env = smoothstep(0.14, 0.90, uRise) * (1.0 - smoothstep(0.08, 0.88, uDissolve));
          float a = core * tip * (0.34 + 0.42 * flow) * env * uOpacity;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.68));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const ribbonsGroup = new THREE.Group();
  const ribbonGeoYang = buildTaperedOrbitRibbon(0.0, 0.48, 0.28, 1.72);
  const ribbonGeoYin = buildTaperedOrbitRibbon(Math.PI, -0.52, -0.3, 1.84);
  const ribbonMatYang = makeOrbitRibbonMaterial(0x287894, 0xf2d07c);
  const ribbonMatYin = makeOrbitRibbonMaterial(0x164a62, 0x9ce2f4);
  const ribbonYangMesh = new THREE.Mesh(ribbonGeoYang, ribbonMatYang);
  const ribbonYinMesh = new THREE.Mesh(ribbonGeoYin, ribbonMatYin);
  ribbonYangMesh.renderOrder = 11;
  ribbonYinMesh.renderOrder = 11;
  ribbonsGroup.add(ribbonYangMesh, ribbonYinMesh);
  center.add(ribbonsGroup);

  let lastT = -1;

  function update({
    t,
    p,
    aspect,
    show,
    wingSign = 0,
    saver,
    reduced,
  }: SummitTaijiPhantomUpdateOptions): SummitTaijiPhantomUpdateResult {
    if (!show || wingSign === 0 || saver || p < 0.876 || p > 0.948) {
      root.visible = false;
      lastT = -1;
      return { ready: !saver };
    }

    const rise = reduced ? 1.0 : smooth(p, 0.882, 0.895);
    const dis = reduced ? smooth(p, 0.922, 0.936) : smooth(p, 0.92, 0.942);
    const op = smooth(p, 0.881, 0.887) * (1 - smooth(p, 0.936, 0.945));
    root.visible = op > 0.006;
    if (!root.visible) return { ready: true };

    const dt = lastT >= 0 ? Math.min(0.08, Math.max(0, t - lastT)) : 0.016;
    lastT = t;

    const portrait = aspect < 0.95;
    const bob = reduced ? 0.0 : Math.sin(t * 1.18 + 2.1) * 0.14;
    const pullIn = dis * (portrait ? 0.65 : 1.55);
    if (portrait) {
      root.position.set(wingSign * (2.3 - pullIn), 22.45 + bob + dis * 0.55, -218.8);
      root.scale.setScalar(0.55);
    } else {
      root.position.set(wingSign * (7.1 - pullIn), 18.28 + bob + dis * 0.65, -217.5);
      root.scale.setScalar(1.0);
    }

    const motion = reduced ? 0.0 : 1.0;
    center.rotation.y = -wingSign * 0.28 + (reduced ? 0.0 : Math.sin(t * 0.52) * 0.11);
    center.rotation.x = reduced ? 0.0 : Math.sin(t * 0.42) * 0.08;

    if (!reduced) {
      gyroMeshA.rotation.z += dt * 0.48;
      gyroMeshA.rotation.y = 0.34 + Math.sin(t * 0.45) * 0.22;
      gyroMeshB.rotation.z -= dt * 0.56;
      gyroMeshB.rotation.y = -0.44 + Math.cos(t * 0.4) * 0.22;
      ribbonsGroup.rotation.y += dt * 0.62;
      ribbonsGroup.rotation.z = Math.sin(t * 0.65) * 0.2;
    }

    sharedU.uTime.value = t;
    sharedU.uRise.value = rise;
    sharedU.uDissolve.value = dis;
    sharedU.uOpacity.value = op;
    sharedU.uMotion.value = motion;
    sharedU.uBaseY.value = root.position.y;
    sharedU.uSpanY.value = portrait ? 2.6 : 4.3;

    haloUniforms.uTime.value = t;
    haloUniforms.uOpacity.value = op * (1.0 - dis * 0.88) * 0.78;
    haloUniforms.uMotion.value = motion;

    return { ready: true };
  }

  function dispose(): void {
    scene.remove(root);
    haloGeo.dispose();
    haloMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    baguaGeo.dispose();
    baguaMat.dispose();
    gyroGeoA.dispose();
    gyroGeoB.dispose();
    gyroMatA.dispose();
    gyroMatB.dispose();
    ribbonGeoYang.dispose();
    ribbonGeoYin.dispose();
    ribbonMatYang.dispose();
    ribbonMatYin.dispose();
  }

  return { root, update, dispose };
}
