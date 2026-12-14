import * as THREE from 'three';

/**
 * Summit 3D Volumetric Taiji Bagua Celestial Phantom (V2 Xianxia Upgrade · 太极八卦虚影)
 * (#32 Anime Rework — Style A 清冷仙侠空灵 · 冰青水雾球 · 墨韵阴阳 · 灵气缠绕)
 *
 * Upgraded from a flat emblem into a genuinely volumetric 3D Xianxia celestial construct
 * matching the misty sculptural aura of the Martial Arts Master:
 *   (a) Outer 3D Fresnel translucent celadon-mist glass sphere (`SphereGeometry`) enveloping the core
 *   (b) Organic flowing Song-ink & moonlit-vapor Yin-Yang vortex (FBM-feathered ink swirls +
 *       liquid antique-gold S-curve meridian — zero rigid flat badge edges)
 *   (c) Real 3D orbiting Yin & Yang fish-eye pearls (`SphereGeometry`) with depth parallax
 *   (d) Dual-plane 3D tilted Xiantian Bagua trigram celestial halo (front crisp celadon-gold +
 *       rear mist echo for holographic 3D depth)
 *   (e) Sweeping gossamer celadon-gold cloud-silk orbital ribbons + 28 orbiting Yin-Yang stardust pearls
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

function getSafePixelRatio(): number {
  return typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1;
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
  center.position.set(0, 2.34, 0);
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

  // Floating horizontal water-mist Bagua base halo reflecting in the 44m Sky-Mirror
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
        col = mix(col, vec3(0.84, 0.96, 1.0), ring1 * 0.52);
        float alpha = (ring1 * 0.58 + ring2 * 0.46 + spokes + core) * (1.0 - smoothstep(0.86, 1.0, r)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const haloGeo = new THREE.PlaneGeometry(4.6, 4.6);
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

  // A. Outer 3D Volumetric Celadon-Mist Fresnel Glass Sphere
  const auraSphereGeo = new THREE.SphereGeometry(1.36, 44, 32);
  const auraSphereMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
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
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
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
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE3}
      void main() {
        if (uOpacity < 0.006) discard;
        float t = uTime * uMotion;
        float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
        float n = noise3(vWorldPos * 1.9 + vec3(-t * 0.45, -t * 0.32, t * 0.25));
        float env = (1.0 - smoothstep(uRise * 1.32 - 0.16, uRise * 1.32 + 0.04, hNorm + (n - 0.5) * 0.16))
          * smoothstep(uDissolve * 1.28 - 0.12, uDissolve * 1.28 + 0.08, hNorm * 0.65 + n * 0.35);
        if (env < 0.01) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0), 2.05);
        float spec = pow(max(dot(N, normalize(vec3(0.35, 0.78, 0.52) + V)), 0.0), 28.0);
        vec3 col = mix(vec3(0.16, 0.48, 0.62), vec3(0.84, 0.97, 1.00), clamp(fres * 0.85 + spec * 0.6, 0.0, 1.0));
        col += vec3(0.96, 0.82, 0.48) * pow(max(n, 0.0), 2.4) * fres * 0.45;
        float alpha = (0.04 + 0.52 * fres + 0.24 * spec) * (0.76 + 0.24 * n) * env * uOpacity;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const auraSphereMesh = new THREE.Mesh(auraSphereGeo, auraSphereMat);
  auraSphereMesh.renderOrder = 11;
  center.add(auraSphereMesh);

  // B. Organic Flowing Song-Ink & Moonlit-Vapor Taiji Yin-Yang Vortex Core
  const coreGeo = new THREE.CircleGeometry(1.32, 64);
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
        vLocalXY = position.xy / 1.32;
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

        // Rotate smoothly + gentle organic swirling ink mist distortion
        float ang = -t * 0.42;
        float ca = cos(ang), sa = sin(ang);
        vec2 pRaw = vec2(ca * vLocalXY.x - sa * vLocalXY.y, sa * vLocalXY.x + ca * vLocalXY.y);
        float swirl1 = noise3(vec3(pRaw * 2.8, t * 0.36));
        float swirl2 = noise3(vec3(pRaw * 5.6 + 2.4, -t * 0.48));
        vec2 p = pRaw + vec2(swirl1 - 0.5, swirl2 - 0.5) * 0.075 * smoothstep(0.18, 0.92, r);

        float dTop = length(p - vec2(0.0, 0.48));
        float dBot = length(p - vec2(0.0, -0.48));
        float dYang = (p.y >= 0.0)
          ? (p.x >= 0.0 ? max(p.x, 0.48 - dTop) : (0.48 - dTop))
          : (p.x <= 0.0 ? min(p.x, dBot - 0.48) : (dBot - 0.48));
        float yang = smoothstep(-0.042, 0.042, dYang);

        // Flowing Song celadon-indigo ink (Yin) vs ethereal moonlit-vapor silver-jade (Yang)
        float dome = sqrt(max(0.0, 1.0 - r * r));
        vec3 yinCol  = mix(vec3(0.05, 0.18, 0.29), vec3(0.16, 0.43, 0.56), swirl1 * 0.62 + swirl2 * 0.24 + (1.0 - dome) * 0.26);
        vec3 yangCol = mix(vec3(0.56, 0.84, 0.94), vec3(0.95, 0.99, 1.00), swirl1 * 0.42 + dome * 0.58);
        vec3 col = mix(yinCol, yangCol, yang);

        // Luminous liquid-gold & frost-cyan S-curve Qi meridian + soft misty feathered rim
        vec3 frostCol = vec3(0.78, 0.96, 1.00);
        vec3 goldCol  = vec3(0.95, 0.80, 0.45);
        float dSeam = dYang * 18.0;
        float dRim = (r - 0.90 + (swirl1 - 0.5) * 0.06) * 14.0;
        float sSeam = exp(-dSeam * dSeam) * (1.0 - smoothstep(0.84, 1.0, r));
        float mistRim = exp(-dRim * dRim);
        col += goldCol * sSeam * 0.52;
        col += frostCol * (sSeam * 0.30 + mistRim * 0.58);
        col += frostCol * riseRim * 0.85 * (1.0 - smoothstep(0.84, 1.0, uRise));
        col += mix(frostCol, goldCol, 0.64) * (disRim * 0.90 + spark) * smoothstep(0.01, 0.14, uDissolve);

        // Organic mist-feathered border (zero razor-sharp sticker rim)
        float mistEdge = 1.0 - smoothstep(0.82, 1.0, r + (swirl1 - 0.5) * 0.12);
        float baseAlpha = mix(0.46, 0.56, yang) * (0.72 + 0.28 * swirl2) + sSeam * 0.24 + mistRim * 0.20;
        float alpha = clamp(baseAlpha, 0.0, 0.84) * mistEdge * uOpacity;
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

  // C. Real 3D Orbiting Yin & Yang Fish-Eye Pearls (`阴阳双目珠`) with true 3D Z-parallax
  const eyeGeo = new THREE.SphereGeometry(0.17, 22, 16);
  function makePearlMat(coreHex: number, rimHex: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uOpacity: sharedU.uOpacity,
        uRise: sharedU.uRise,
        uDissolve: sharedU.uDissolve,
        uCore: { value: new THREE.Color(coreHex) },
        uRim: { value: new THREE.Color(rimHex) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform float uRise;
        uniform float uDissolve;
        uniform vec3 uCore;
        uniform vec3 uRim;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          if (uOpacity < 0.006) discard;
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0), 1.6);
          vec3 col = mix(uCore, uRim, clamp(fres * 0.85, 0.0, 1.0));
          float env = smoothstep(0.20, 0.88, uRise) * (1.0 - smoothstep(0.12, 0.86, uDissolve));
          float a = (0.72 + 0.24 * fres) * env * uOpacity;
          if (a < 0.008) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.94));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }
  const yangPearlMat = makePearlMat(0xd6a444, 0xf6e2a4);
  const yinPearlMat = makePearlMat(0x0b293e, 0xb6eefc);
  const yangPearl = new THREE.Mesh(eyeGeo, yangPearlMat);
  const yinPearl = new THREE.Mesh(eyeGeo, yinPearlMat);
  yangPearl.renderOrder = 11;
  yinPearl.renderOrder = 11;
  center.add(yangPearl, yinPearl);

  // D. Dual-Plane 3D Tilted Xiantian Bagua Trigram Celestial Ring (front crisp + rear mist echo)
  const baguaGeo = new THREE.RingGeometry(1.44, 2.02, 72);
  function makeBaguaMat(alphaMult: number): THREE.ShaderMaterial {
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
        uAlphaMult: { value: alphaMult },
      },
      vertexShader: /* glsl */ `
        varying vec2 vLocalXY;
        varying vec3 vWorldPos;
        void main() {
          vLocalXY = position.xy / 2.02;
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
        uniform float uAlphaMult;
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
          if (r < 0.71 || r > 1.0 || uOpacity < 0.006) discard;
          float t = uTime * uMotion;

          float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
          float env = (1.0 - smoothstep(uRise * 1.32 - 0.16, uRise * 1.32 + 0.04, hNorm))
            * smoothstep(uDissolve * 1.28 - 0.12, uDissolve * 1.28 + 0.08, hNorm);
          if (env < 0.01) discard;

          float theta = mod(atan(vLocalXY.y, vLocalXY.x) - 1.5707963 - t * 0.20 + 6.2831853, 6.2831853);
          float sectorPos = theta / 0.78539816;
          float octIdx = floor(mod(sectorPos + 0.5, 8.0));
          float localF = fract(sectorPos + 0.5) - 0.5;

          float code = trigramCode(octIdx);
          float b0 = floor(mod(code, 2.0));
          float b1 = floor(mod(floor(code * 0.5), 2.0));
          float b2 = floor(mod(floor(code * 0.25), 2.0));

          float span = 1.0 - smoothstep(0.28, 0.34, abs(localF));
          float gap = smoothstep(0.045, 0.085, abs(localF));
          float bar0 = smoothstep(0.758, 0.770, r) * (1.0 - smoothstep(0.798, 0.810, r)) * span * mix(gap, 1.0, b0);
          float bar1 = smoothstep(0.830, 0.842, r) * (1.0 - smoothstep(0.870, 0.882, r)) * span * mix(gap, 1.0, b1);
          float bar2 = smoothstep(0.902, 0.914, r) * (1.0 - smoothstep(0.942, 0.954, r)) * span * mix(gap, 1.0, b2);
          float trigrams = max(bar0, max(bar1, bar2));

          float dIn = (r - 0.728) * 52.0;
          float dOut = (r - 0.976) * 44.0;
          float innerLine = exp(-dIn * dIn);
          float outerLine = exp(-dOut * dOut);
          float mistBand = smoothstep(0.71, 0.76, r) * (1.0 - smoothstep(0.94, 1.0, r)) * 0.11;

          vec3 deepJade = vec3(0.07, 0.25, 0.36);
          vec3 frostCol = vec3(0.76, 0.95, 1.00);
          vec3 goldCol  = vec3(0.93, 0.78, 0.42);
          float shimmer = 0.86 + 0.14 * sin(octIdx * 0.785 + t * 1.1);
          vec3 barCol = mix(deepJade, goldCol, 0.14 + 0.12 * (0.5 + 0.5 * sin(octIdx * 1.2 + t * 0.7)));
          vec3 col = mix(deepJade * 0.85, barCol, clamp(trigrams * 1.2, 0.0, 1.0));
          col = mix(col, mix(frostCol, goldCol, 0.52), clamp(innerLine + outerLine, 0.0, 1.0) * 0.65);

          float alpha = (mistBand + trigrams * 0.88 + innerLine * 0.50 + outerLine * 0.54) * shimmer * uAlphaMult * env * uOpacity;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }
  const baguaPlane = new THREE.Group();
  const baguaFrontMat = makeBaguaMat(1.0);
  const baguaBackMat = makeBaguaMat(0.32);
  const baguaFront = new THREE.Mesh(baguaGeo, baguaFrontMat);
  const baguaBack = new THREE.Mesh(baguaGeo, baguaBackMat);
  baguaFront.position.z = 0.1;
  baguaBack.position.z = -0.18;
  baguaBack.scale.setScalar(1.05);
  baguaFront.renderOrder = 10;
  baguaBack.renderOrder = 9;
  baguaPlane.add(baguaBack, baguaFront);
  center.add(baguaPlane);

  // E. Gossamer-Thin Inclined 3D Gyroscopic Meridian Ring
  const gyroGeo = new THREE.TorusGeometry(2.14, 0.015, 8, 84);
  const gyroMat = new THREE.ShaderMaterial({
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
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uMotion;
      uniform float uBaseY;
      uniform float uSpanY;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        if (uOpacity < 0.006) discard;
        float t = uTime * uMotion;
        float hNorm = clamp((vWorldPos.y - uBaseY) / max(uSpanY, 0.5), 0.0, 1.0);
        float env = (1.0 - smoothstep(uRise * 1.32 - 0.16, uRise * 1.32 + 0.04, hNorm))
          * smoothstep(uDissolve * 1.28 - 0.12, uDissolve * 1.28 + 0.08, hNorm);
        if (env < 0.01) discard;
        float wave = 0.5 + 0.5 * sin(vUv.x * 12.56637 - t * 1.7);
        float pulse = 0.35 + 0.65 * wave * wave;
        vec3 col = mix(vec3(0.18, 0.50, 0.64), vec3(0.95, 0.80, 0.46), pulse * 0.65);
        float alpha = (0.24 + 0.42 * pulse) * env * uOpacity;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.66));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const gyroMesh = new THREE.Mesh(gyroGeo, gyroMat);
  gyroMesh.rotation.set(1.04, 0.38, 0.0);
  gyroMesh.renderOrder = 11;
  center.add(gyroMesh);

  // F. Sweeping Gossamer 3D Yin-Yang Cloud-Silk Ribbons
  function buildCloudSilkRibbon(
    phaseOffset: number,
    tiltX: number,
    tiltZ: number,
    radius: number,
  ): THREE.BufferGeometry {
    const segs = 64;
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
      const a = phaseOffset + u * Math.PI * 1.62;
      const r = radius * (0.86 + 0.24 * Math.sin(u * Math.PI));
      const y = Math.sin(u * Math.PI * 2.0) * 0.84;
      out.set(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(qTilt);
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
      rad.copy(pCur).normalize();
      side.crossVectors(tan, rad).normalize();
      const halfW = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.78) * 0.24;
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

  function makeSilkRibbonMaterial(colAHex: number, colBHex: number): THREE.ShaderMaterial {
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
          float core = pow(max(0.0, sin(clamp(vUv.y, 0.0, 1.0) * 3.14159)), 0.80);
          float tip = smoothstep(0.0, 0.24, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
          float flow = 0.5 + 0.5 * sin(vUv.x * 11.0 - t * 2.4);
          vec3 col = mix(uColA, uColB, clamp(flow * 0.65 + uDissolve * 0.4, 0.0, 1.0));
          col = mix(col, vec3(0.84, 0.96, 1.0), core * 0.34);
          float env = smoothstep(0.14, 0.90, uRise) * (1.0 - smoothstep(0.08, 0.88, uDissolve));
          float a = core * tip * (0.24 + 0.38 * flow) * env * uOpacity;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.58));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const ribbonsGroup = new THREE.Group();
  const ribbonGeoYang = buildCloudSilkRibbon(0.0, 0.52, 0.3, 1.98);
  const ribbonGeoYin = buildCloudSilkRibbon(Math.PI, -0.56, -0.32, 2.12);
  const ribbonMatYang = makeSilkRibbonMaterial(0x1f627c, 0xf3d27d);
  const ribbonMatYin = makeSilkRibbonMaterial(0x164a62, 0xc2f2ff);
  const ribbonYangMesh = new THREE.Mesh(ribbonGeoYang, ribbonMatYang);
  const ribbonYinMesh = new THREE.Mesh(ribbonGeoYin, ribbonMatYin);
  ribbonYangMesh.renderOrder = 11;
  ribbonYinMesh.renderOrder = 11;
  ribbonsGroup.add(ribbonYangMesh, ribbonYinMesh);
  center.add(ribbonsGroup);

  // G. 28 Orbiting Yin-Yang Stardust Pearls trailing the Taiji celestial vortex
  const SPARK_N = 28;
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
          (15.0 * (0.52 + 0.48 * aSeed) * uPixelRatio) / max(-mv.z, 1.0),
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
        vec3 col = mix(vec3(0.76, 0.95, 1.0), vec3(0.98, 0.86, 0.54), vSeed);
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
  center.add(sparkPoints);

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
    center.rotation.y = -wingSign * 0.3 + (reduced ? 0.0 : Math.sin(t * 0.52) * 0.12);
    center.rotation.x = 0.08 + (reduced ? 0.0 : Math.sin(t * 0.42) * 0.08);
    baguaPlane.rotation.x = reduced ? 0.0 : Math.sin(t * 0.38) * 0.14;
    baguaPlane.rotation.y = reduced ? 0.0 : Math.cos(t * 0.34) * 0.12;

    // Orbit the 3D Yin & Yang fish-eye pearls in exact lockstep with core rotation + Z-depth
    const pearlAng = reduced ? 0.0 : t * 0.42;
    const eyeR = 0.63;
    const sinA = Math.sin(pearlAng);
    const cosA = Math.cos(pearlAng);
    yinPearl.position.set(-sinA * eyeR, cosA * eyeR, 0.16 + 0.08 * cosA);
    yangPearl.position.set(sinA * eyeR, -cosA * eyeR, 0.16 - 0.08 * cosA);

    if (!reduced) {
      gyroMesh.rotation.z += dt * 0.48;
      gyroMesh.rotation.y = 0.38 + Math.sin(t * 0.45) * 0.24;
      ribbonsGroup.rotation.y += dt * 0.54;
      ribbonsGroup.rotation.z = Math.sin(t * 0.62) * 0.22;
    }

    for (let i = 0; i < SPARK_N; i++) {
      const s = sparkSeed[i] ?? 0;
      const ang = s * Math.PI * 16.0 + (reduced ? 0.0 : t * (0.42 + s * 0.36));
      const tilt = (s - 0.5) * 1.4;
      const rad = 1.45 + Math.sin(s * 9.0 + t * 0.6) * 0.65;
      sparkPosAttr.setXYZ(
        i,
        Math.cos(ang) * rad,
        Math.sin(ang * 1.2 + tilt) * rad * 0.72,
        Math.sin(ang) * rad * 0.68,
      );
    }
    sparkPosAttr.needsUpdate = true;
    sparkUniforms.uOpacity.value = op * (1.0 - dis * 0.75) * 0.58;
    sparkUniforms.uPixelRatio.value = getSafePixelRatio();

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
    auraSphereGeo.dispose();
    auraSphereMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    eyeGeo.dispose();
    yangPearlMat.dispose();
    yinPearlMat.dispose();
    baguaGeo.dispose();
    baguaFrontMat.dispose();
    baguaBackMat.dispose();
    gyroGeo.dispose();
    gyroMat.dispose();
    ribbonGeoYang.dispose();
    ribbonGeoYin.dispose();
    ribbonMatYang.dispose();
    ribbonMatYin.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
  }

  return { root, update, dispose };
}
