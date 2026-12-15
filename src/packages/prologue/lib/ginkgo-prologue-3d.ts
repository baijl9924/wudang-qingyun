/**
 * Real-Time WebGL2 3D «听风 · 松间 · 画圆 · 入山» Cinema Prologue Stage.
 *
 * Renders all 4 chapters in a single unbroken C2-smooth 3D camera & wind-leaf choreography:
 *   Ch 1 (壹 · 听风): Sculpted 3D antique bronze Taiji wind bell + swaying silk tassel + golden ginkgo leaf
 *   Ch 2 (贰 · 松间): Leaf glides across backlit Wudang sunrise cloud-sea past gnarled pine to Taiji Master
 *   Ch 3 (叁 · 画圆): Articulated 3D Master performs waist-driven Yunshou painting a dry-brush ink Taiji circle
 *                     framing the rising sun (Yang eye) and golden ginkgo leaf (Yin eye)
 *   Ch 4 (肆 · 入山): Leaf spirals down onto sunlit mirror water, sparking concentric ripples whose exact
 *                     screen-space touchdown point drives the radial ripple-refraction dissolve into Act 0!
 */

import * as THREE from 'three';
import { createGinkgoTaijiMasterRig, type GinkgoTaijiMasterRig } from './ginkgo-taiji-master';

export interface GinkgoPrologue3DRenderer {
  warm(backdropImage?: HTMLImageElement | null): void;
  render(args: {
    readonly u: number;
    readonly t: number;
    readonly dt: number;
    readonly pointerX?: number;
    readonly pointerY?: number;
    readonly backdropImage?: HTMLImageElement | null;
  }): THREE.Texture | null;
  /** Returns normalized screen UV `(0..1, 0..1)` (top-left origin matching `vScreen`) of the leaf touchdown ripple center. */
  getRippleOriginUv(out: THREE.Vector2): THREE.Vector2;
  dispose(): void;
}

export interface GinkgoPrologue3DOptions {
  readonly renderer: THREE.WebGLRenderer | null;
  readonly backdropUrl?: string;
  readonly isSoftwareWebGL?: boolean;
}

const DEFAULT_BACKDROP_URL = '/real_v7/prologue_mix/ginkgo-dawn-bg.webp';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function createBronzeBellTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Antique patina bronze base with verdigris bands and burnished golden lower lip
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#4f5d4e');
  grad.addColorStop(0.24, '#6d623b');
  grad.addColorStop(0.36, '#3f5a52');
  grad.addColorStop(0.68, '#7a6938');
  grad.addColorStop(0.86, '#5c5231');
  grad.addColorStop(1.0, '#9a8244');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Fine hammered bronze patina speckles
  for (let i = 0; i < 480; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 138, 122, 0.22)' : 'rgba(220, 186, 108, 0.14)';
    ctx.fillRect(px, py, 3, 2);
  }

  // Horizontal raised bronze bands & archaic key-fret (云雷纹) rim border
  ctx.strokeStyle = '#c8a85c';
  ctx.lineWidth = 4;
  for (const y of [46, 86, 168, 212]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Four Taiji medallions around the bell waist
  for (let i = 0; i < 4; i++) {
    const cx = 64 + i * 128;
    const cy = 127;
    const r = 30;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.fillStyle = '#b9964e';
    ctx.fill();

    // Yang half (burnished gold-ivory)
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fillStyle = '#d6ba78';
    ctx.fill();

    // Yin half (deep oxidized bronze-black)
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fillStyle = '#1b221e';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -r * 0.5, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d6ba78';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, r * 0.5, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1b221e';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -r * 0.5, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#1b221e';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, r * 0.5, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#d6ba78';
    ctx.fill();
    ctx.restore();

    // Raised bronze bosses between medallions
    ctx.beginPath();
    ctx.arc(cx + 64, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#c8a65a';
    ctx.fill();
  }

  // Geometric cloud-fret pattern near rim
  ctx.strokeStyle = 'rgba(30, 38, 32, 0.65)';
  ctx.lineWidth = 3;
  for (let x = 8; x < 512; x += 24) {
    ctx.strokeRect(x, 220, 14, 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSculptedGinkgoLeafGeometry(): THREE.BufferGeometry {
  // Authentic curved bilobed golden ginkgo leaf with radiating fan pleats & slender petiole stem
  const segsU = 18; // across fan angle
  const segsV = 8; // radial from stem base to scalloped outer margin
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = base, 1 = outer fan edge
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0..1 across fan width
      const side = (u - 0.5) * 2.0; // -1..1
      const fanAngle = side * 1.18; // ~135° fan spread
      // Characteristic bilobed notch at center (side ≈ 0) + delicate undulating outer margin
      const centerCleft = 1.0 - 0.24 * Math.exp(-Math.pow(side / 0.16, 2));
      const marginWave = 1.0 + 0.032 * Math.sin(side * 15.0) * v;
      const radius = (0.04 + 0.42 * v) * centerCleft * marginWave;

      const x = Math.sin(fanAngle) * radius;
      const y = Math.cos(fanAngle) * radius * 0.92;
      // Natural 3D cup curvature + radial pleated veins
      const pleat = Math.sin(side * 22.0) * 0.008 * v;
      const cup = -0.065 * v * v + 0.042 * side * side * v;
      const z = cup + pleat;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const rowStride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * rowStride + iu;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  // Slender curved petiole stem extending below base
  const stemStart = positions.length / 3;
  const stemSegs = 5;
  for (let i = 0; i <= stemSegs; i++) {
    const sv = i / stemSegs;
    const sx = Math.sin(sv * 1.3) * 0.032;
    const sy = 0.04 - sv * 0.24;
    const sz = -sv * 0.02;
    const hw = 0.009 * (1.0 - 0.35 * sv);
    positions.push(sx - hw, sy, sz, sx + hw, sy, sz);
    uvs.push(0.45, 0.02, 0.55, 0.02);
  }
  for (let i = 0; i < stemSegs; i++) {
    const a = stemStart + i * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface GinkgoLeafUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uSunDir: THREE.IUniform<THREE.Vector3>;
  readonly uOpacity: THREE.IUniform<number>;
}

interface MirrorWaterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: THREE.IUniform<number>;
  readonly uRippleAge: THREE.IUniform<number>;
  readonly uRippleOrigin: THREE.IUniform<THREE.Vector2>;
  readonly uOpacity: THREE.IUniform<number>;
}

interface CloudVeilUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: THREE.IUniform<number>;
  readonly uOpacity: THREE.IUniform<number>;
}

function createGoldenGinkgoMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: GinkgoLeafUniforms;
} {
  const uniforms: GinkgoLeafUniforms = {
    uSunDir: { value: new THREE.Vector3(0.62, 0.34, -0.71).normalize() },
    uOpacity: { value: 1.0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        if (uOpacity < 0.01) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ndl = abs(dot(N, L));
        float backTrans = pow(max(0.0, dot(V, -L)), 2.2);
        float rim = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.1);

        // Crisp radiating autumn-ginkgo fan veins & warm dark-amber stem base
        float vein = 0.5 + 0.5 * sin((vUv.x - 0.5) * 62.0);
        float radial = clamp(vUv.y, 0.0, 1.0);
        float edgeDark = smoothstep(0.75, 1.0, radial);

        // Linear-space rich autumn amber-gold (tuned for ACESFilmic so it stays warm gold, never neon lemon!)
        vec3 stemAmber = vec3(0.28, 0.09, 0.008);
        vec3 midGold = vec3(0.68, 0.30, 0.022);
        vec3 edgeGold = vec3(0.86, 0.44, 0.036);
        vec3 col = mix(stemAmber, midGold, smoothstep(0.05, 0.55, radial));
        col = mix(col, edgeGold, edgeDark * 0.65);
        col *= 0.82 + 0.24 * vein;
        col *= 0.74 + 0.42 * ndl;
        col += vec3(0.95, 0.52, 0.08) * (backTrans * 0.42 + rim * 0.36);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
  return { material, uniforms };
}

function createAntiqueBronzeMaterial(mapTex: THREE.Texture | null): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: mapTex },
      uHasMap: { value: mapTex ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.76, 0.34, -0.55).normalize() },
      uKeyDir: { value: new THREE.Vector3(-0.48, 0.52, 0.71).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uSunDir;
      uniform vec3 uKeyDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 Ls = normalize(uSunDir);
        vec3 Lk = normalize(uKeyDir);

        // bellTex uses SRGBColorSpace (WebGL2 auto-linearizes on sample); avoid double-gamma darkening!
        vec3 albedo = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : vec3(0.15, 0.11, 0.035);

        float hemi = 0.5 + 0.5 * N.y;
        vec3 amb = mix(vec3(0.11, 0.14, 0.14), vec3(0.32, 0.30, 0.24), hemi);
        float diffKey = max(0.0, dot(N, Lk));
        float diffSun = max(0.0, dot(N, Ls));

        vec3 Hk = normalize(Lk + V);
        vec3 Hs = normalize(Ls + V);
        float specKey = pow(max(0.0, dot(N, Hk)), 26.0);
        float specSun = pow(max(0.0, dot(N, Hs)), 38.0);
        float rim = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.3);

        vec3 col = albedo * (amb + vec3(0.95, 0.84, 0.64) * diffKey * 0.92 + vec3(1.15, 0.86, 0.44) * diffSun * 0.75);
        col += vec3(0.92, 0.76, 0.42) * specKey * 0.46;
        col += vec3(1.25, 0.92, 0.46) * (specSun * 0.68 + rim * (0.38 + 0.48 * max(0.0, dot(N, Ls))));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createCeladonJadeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.76, 0.34, -0.55).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float ndl = 0.5 + 0.5 * dot(N, L);
        float fres = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.2);
        float sss = pow(max(0.0, dot(V, -L)), 2.0);
        vec3 jadeDeep = vec3(0.08, 0.22, 0.19);
        vec3 jadeBright = vec3(0.32, 0.58, 0.48);
        vec3 col = mix(jadeDeep, jadeBright, ndl * 0.72 + sss * 0.28);
        col += vec3(0.85, 0.88, 0.62) * fres * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createMirrorWaterMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: MirrorWaterUniforms;
} {
  const uniforms: MirrorWaterUniforms = {
    uTime: { value: 0.0 },
    uRippleAge: { value: -1.0 },
    uRippleOrigin: { value: new THREE.Vector2(0.0, 0.0) },
    uOpacity: { value: 0.0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms,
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
      uniform float uRippleAge;
      uniform vec2 uRippleOrigin;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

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

      void main() {
        if (uOpacity < 0.005) discard;
        vec2 wp = vWorldPos.xz;
        float dist = length(wp - uRippleOrigin);

        // Gentle horizontal wind ripples + golden dawn sun shimmer path on the right
        float n1 = vnoise(vec2(wp.x * 1.15, wp.y * 4.2 + uTime * 0.55));
        float n2 = vnoise(vec2(wp.x * 2.4 - uTime * 0.22, wp.y * 7.8 - uTime * 0.4));
        float micro = (n1 * 0.6 + n2 * 0.4) - 0.5;

        // Delicate sunlit concentric ginkgo-leaf touchdown ripples
        float rippleWave = 0.0;
        if (uRippleAge >= 0.0) {
          float front = uRippleAge * 3.45;
          float behind = front - dist;
          float env = smoothstep(-0.14, 0.08, behind) * exp(-max(0.0, behind) * 1.45) * (1.0 - smoothstep(0.0, 3.8, uRippleAge));
          rippleWave = sin(behind * 27.0) * env;
        }

        // Linear-space serene celadon-slate mirror water reflecting sunrise sky & foothills
        float horizon = smoothstep(-14.0, -2.5, vWorldPos.z);
        vec3 deepWater = vec3(0.062, 0.108, 0.132);
        vec3 skyRefl = vec3(0.36, 0.44, 0.46);
        vec3 col = mix(skyRefl, deepWater, horizon * 0.72);

        // Shimmering dawn sun reflection path across the water
        float sunTrackX = exp(-pow(max(0.0, abs(vWorldPos.x - (uRippleOrigin.x + 2.25 + micro * 1.35))), 1.75) * 0.24);
        float sunGlitter = sunTrackX * (0.40 + 0.60 * smoothstep(-0.15, 0.35, micro + rippleWave * 0.45));
        col += vec3(1.12, 0.82, 0.40) * sunGlitter * 0.78;

        // Silky golden-celadon ripple crests with soft liquid troughs
        float crest = max(0.0, rippleWave);
        float trough = max(0.0, -rippleWave);
        col += vec3(0.96, 0.84, 0.56) * crest * 0.38;
        col *= 1.0 - trough * 0.14;

        // Soft seamless horizon mist fade (zero hard horizontal seam against mountain backdrop!)
        float farAlpha = smoothstep(-14.2, -5.8, vWorldPos.z);
        float farMist = 1.0 - smoothstep(-15.0, -5.2, vWorldPos.z);
        col = mix(col, vec3(0.50, 0.58, 0.58), farMist * 0.78);

        gl_FragColor = vec4(col, uOpacity * farAlpha);
      }
    `,
  });
  return { material, uniforms };
}

function createCloudVeilMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: CloudVeilUniforms;
} {
  const uniforms: CloudVeilUniforms = {
    uTime: { value: 0.0 },
    uOpacity: { value: 0.45 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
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
      void main() {
        vec2 uv = vUv;
        float n1 = vnoise(vec2(uv.x * 5.0 + uTime * 0.05, uv.y * 2.8));
        float n2 = vnoise(vec2(uv.x * 10.5 - uTime * 0.08, uv.y * 5.2 + n1 * 1.4));
        float cloud = smoothstep(0.28, 0.82, n1 * 0.62 + n2 * 0.38);
        float vBand = (1.0 - smoothstep(0.0, 0.72, uv.y)) * smoothstep(0.0, 0.16, uv.y);
        float alpha = cloud * vBand * uOpacity;
        if (alpha < 0.005) discard;
        vec3 warmMist = mix(vec3(0.36, 0.46, 0.50), vec3(0.95, 0.84, 0.62), smoothstep(0.35, 0.85, uv.x));
        gl_FragColor = vec4(warmMist, alpha);
      }
    `,
  });
  return { material, uniforms };
}

export function createGinkgoPrologue3DRenderer({
  renderer,
  backdropUrl = DEFAULT_BACKDROP_URL,
  isSoftwareWebGL = false,
}: GinkgoPrologue3DOptions): GinkgoPrologue3DRenderer {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x5d7279);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Lighting tuned for antique bronze bell specular highlights + warm sunlit mist
  const hemiLight = new THREE.HemisphereLight(0xeef2e2, 0x263b47, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe1a4, 2.8);
  sunLight.position.set(12, 7.5, -14);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x9ec0cc, 0.85);
  fillLight.position.set(-8, 4, 8);
  scene.add(fillLight);

  // 1. Painterly Sunrise Cloud-Sea Panorama Backdrop
  const backdropMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 0.65, 0.7),
      depthWrite: false,
    }),
  );
  const backdropMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(38, 21.4)), backdropMat);
  backdropMesh.position.set(4.5, 0.35, -16.5);
  backdropMesh.renderOrder = -2;
  scene.add(backdropMesh);

  let backdropRequested = false;
  let backdropBound = false;
  let disposed = false;
  function applyBackdropTexture(tex: THREE.Texture): void {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    textures.push(tex);
    backdropMat.map = tex;
    backdropMat.color.setRGB(1.06, 1.05, 1.02);
    backdropMat.needsUpdate = true;
    backdropBound = true;
  }

  function ensureBackdropLoaded(preloadedImg?: HTMLImageElement | null): void {
    if (disposed || backdropBound) return;
    if (preloadedImg && preloadedImg.naturalWidth > 0) {
      backdropRequested = true;
      const tex = new THREE.Texture(preloadedImg);
      tex.needsUpdate = true;
      applyBackdropTexture(tex);
      return;
    }
    if (backdropRequested || typeof Image === 'undefined') return;
    backdropRequested = true;
    const loader = new THREE.TextureLoader();
    loader.load(
      backdropUrl,
      (tex) => {
        if (!disposed && !backdropBound) applyBackdropTexture(tex);
        else tex.dispose();
      },
      undefined,
      () => {},
    );
  }

  // Drifting volumetric cloud-sea veil across the lower third
  const { material: cloudVeilMat, uniforms: cloudVeilUniforms } = createCloudVeilMaterial();
  trackMat(cloudVeilMat);
  const cloudVeilMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(30, 8.5)), cloudVeilMat);
  cloudVeilMesh.position.set(4.2, -1.9, -7.2);
  cloudVeilMesh.renderOrder = 1;
  scene.add(cloudVeilMesh);

  // 2. Sculpted 3D Antique Bronze Taiji Wind Bell hanging from upturned Wudang Temple Eave (壹 · 听风)
  const eaveGroup = new THREE.Group();
  eaveGroup.position.set(-1.05, 1.48, -1.22);
  scene.add(eaveGroup);

  const eaveCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 0.42, -0.05),
    new THREE.Vector3(-1.1, 0.14, 0.0),
    new THREE.Vector3(-0.22, 0.06, 0.0),
    new THREE.Vector3(0.34, 0.24, 0.02),
  ]);
  const eaveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1a16,
      roughness: 0.72,
      metalness: 0.15,
    }),
  );
  const eaveMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(eaveCurve, 22, 0.11, 8, false)),
    eaveMat,
  );
  eaveGroup.add(eaveMesh);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0.05, 0.04, 0.0);
  eaveGroup.add(bellPivot);

  const bellProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.14, -0.04),
    new THREE.Vector2(0.24, -0.14),
    new THREE.Vector2(0.3, -0.3),
    new THREE.Vector2(0.35, -0.56),
    new THREE.Vector2(0.41, -0.82),
    new THREE.Vector2(0.5, -0.96),
    new THREE.Vector2(0.55, -1.02),
    new THREE.Vector2(0.49, -1.04),
    new THREE.Vector2(0.41, -0.94),
  ];
  const bellGeo = trackGeo(new THREE.LatheGeometry(bellProfile, 40));
  // Subtle scalloped wave along lower bronze bell lip
  const bellPos = bellGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bellPos.count; i++) {
    const x = bellPos.getX(i);
    const y = bellPos.getY(i);
    const z = bellPos.getZ(i);
    if (y < -0.85) {
      const ang = Math.atan2(z, x);
      const wave = Math.sin(ang * 6.0) * 0.028 * clamp01((-y - 0.85) / 0.2);
      bellPos.setY(i, y + wave);
    }
  }
  bellGeo.computeVertexNormals();

  const bellTex = createBronzeBellTexture();
  if (bellTex) textures.push(bellTex);
  const bellMat = trackMat(createAntiqueBronzeMaterial(bellTex));
  const bellBody = new THREE.Mesh(bellGeo, bellMat);
  // Orient an embossed Taiji medallion dead-center toward the camera
  bellBody.rotation.y = Math.PI * 0.25;
  bellPivot.add(bellBody);

  // Top hanging bronze loop
  const ringMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.024, 10, 22)), bellMat);
  ringMesh.position.set(0, 0.06, 0);
  bellPivot.add(ringMesh);

  // Swaying clapper, sculpted celadon-jade medallion wind-catcher & fine crimson silk tassels
  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(0, -0.92, 0);
  bellPivot.add(tasselPivot);

  const silkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa6261d,
      emissive: 0x3b0c09,
      emissiveIntensity: 0.45,
      roughness: 0.58,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const jadeMat = trackMat(createCeladonJadeMaterial());

  const cordMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 8)),
    silkMat,
  );
  cordMesh.position.set(0, -0.15, 0);
  tasselPivot.add(cordMesh);

  const beadMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.044, 14, 10)), bellMat);
  beadMesh.position.set(0, -0.05, 0);
  tasselPivot.add(beadMesh);

  // Sculpted beveled celadon-jade medallion wind-catcher with burnished gold rim
  const catcherGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.022, 28));
  catcherGeo.rotateX(Math.PI * 0.5);
  catcherGeo.scale(0.88, 1.18, 1.0);
  const catcherMesh = new THREE.Mesh(catcherGeo, jadeMat);
  catcherMesh.position.set(0, -0.26, 0);
  tasselPivot.add(catcherMesh);

  const catcherRimGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.014, 10, 28));
  catcherRimGeo.scale(0.88, 1.18, 1.0);
  const catcherRim = new THREE.Mesh(catcherRimGeo, bellMat);
  catcherRim.position.set(0, -0.26, 0);
  tasselPivot.add(catcherRim);

  // Five fine crimson silk tassel strands trailing in the morning breeze
  const silkStrands: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const sg = trackGeo(new THREE.PlaneGeometry(0.018, 0.62, 1, 10));
    sg.translate(0, -0.31, 0);
    const sm = new THREE.Mesh(sg, silkMat);
    sm.position.set((i - 2) * 0.016, -0.42, (i - 2) * 0.008);
    tasselPivot.add(sm);
    silkStrands.push(sm);
  }

  // 3. Sculpted 3D Taiji Master & Gnarled Cliff Pine (贰 · 松间 & 叁 · 画圆)
  const masterRig: GinkgoTaijiMasterRig = createGinkgoTaijiMasterRig();
  masterRig.group.position.set(6.48, -1.04, -1.35);
  scene.add(masterRig.group);

  // 4. Sculpted 3D Golden Ginkgo Leaf (Continuous Hero Guide across all 4 chapters)
  const leafGeo = trackGeo(buildSculptedGinkgoLeafGeometry());
  const { material: leafMat, uniforms: leafUniforms } = createGoldenGinkgoMaterial();
  trackMat(leafMat);
  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.name = 'PrologueGoldenGinkgoLeaf';
  leafMesh.renderOrder = 8;
  scene.add(leafMesh);

  // 5. Chapter 4 Sunlit Mirror-Water Plane (肆 · 入山)
  const { material: waterMat, uniforms: waterUniforms } = createMirrorWaterMaterial();
  trackMat(waterMat);
  const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(26, 20)), waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(7.6, -3.92, -3.5);
  waterMesh.renderOrder = 3;
  scene.add(waterMesh);

  // Linear HalfFloat RenderTarget matching postfx.ts & cinema-3d-cut.ts exactly
  let target: THREE.WebGLRenderTarget | null = null;
  let rtW = 0;
  let rtH = 0;

  const sizeScratch = new THREE.Vector2();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const leafPos = new THREE.Vector3();
  const palmPos = new THREE.Vector3();
  const circleCenter = new THREE.Vector3(8.56, 0.86, -1.55);
  const touchdownWorld = new THREE.Vector3(7.65, -3.88, -1.35);
  const rippleProjScratch = new THREE.Vector3();
  const rippleOriginUv = new THREE.Vector2(0.54, 0.56);

  function ensureTarget(): THREE.WebGLRenderTarget | null {
    if (!renderer) return null;
    const size = renderer.getDrawingBufferSize(sizeScratch);
    const maxDim = Math.max(1, size.x, size.y);
    const scale = maxDim > 1600 ? 1600 / maxDim : 1.0;
    const w = Math.max(320, Math.round(size.x * scale));
    const h = Math.max(180, Math.round(size.y * scale));
    if (target && rtW === w && rtH === h) return target;
    target?.dispose();
    rtW = w;
    rtH = h;
    const hasHalfFloat =
      !isSoftwareWebGL &&
      Boolean(
        renderer.extensions?.has?.('EXT_color_buffer_half_float') ||
        renderer.extensions?.has?.('EXT_color_buffer_float'),
      );
    target = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      colorSpace: THREE.LinearSRGBColorSpace,
      samples: renderer.capabilities?.isWebGL2 && !isSoftwareWebGL ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: false,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false,
      storeMultisampledDepthBuffer: false,
    });
    return target;
  }

  function animateTasselStrands(t: number, bellSwing: number): void {
    for (let s = 0; s < silkStrands.length; s++) {
      const strand = silkStrands[s]!;
      const pos = strand.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i); // 0..-0.62
        const v = clamp01(-y / 0.62);
        const breeze =
          0.16 * v * v +
          Math.sin(t * 2.6 - v * 4.2 + s * 0.9) * 0.075 * v * v -
          bellSwing * 0.35 * v;
        const uv = strand.geometry.attributes.uv as THREE.BufferAttribute;
        const hw = (uv.getX(i) - 0.5) * 0.018;
        pos.setX(i, hw + breeze);
        pos.setZ(i, Math.cos(t * 2.1 - v * 3.4 + s) * 0.04 * v * v);
      }
      pos.needsUpdate = true;
    }
  }

  function render({
    u,
    t,
    pointerX = 0,
    pointerY = 0,
    backdropImage = null,
  }: {
    readonly u: number;
    readonly t: number;
    readonly dt: number;
    readonly pointerX?: number;
    readonly pointerY?: number;
    readonly backdropImage?: HTMLImageElement | null;
  }): THREE.Texture | null {
    if (!renderer) return null;
    ensureBackdropLoaded(backdropImage);
    const rt = ensureTarget();
    if (!rt) return null;

    const prog = clamp01(u);

    // Chapter timing across u = 0..1 (14.4s real-time cinema before Xuanyue ripple wipe):
    //   Ch 1 (0.00..0.24): Bronze Bell & departing Ginkgo Leaf (壹 · 听风)
    //   Ch 2 (0.24..0.48): Leaf glides past gnarled pine into Master's open palm (贰 · 松间)
    //   Ch 3 (0.48..0.78): Master paints calligraphic ink Taiji around rising sun (叁 · 画圆)
    //   Ch 4 (0.78..1.00): Leaf spirals down onto mirror water, touching down at u=0.90 (肆 · 入山)
    const ch1To2 = THREE.MathUtils.smoothstep(prog, 0.14, 0.42);
    const ch3To4 = THREE.MathUtils.smoothstep(prog, 0.77, 0.96);

    // 1. Camera C2-continuous choreography
    const camX =
      THREE.MathUtils.lerp(-0.18, 7.28, ch1To2) + THREE.MathUtils.lerp(0.0, 0.35, ch3To4);
    const camY =
      THREE.MathUtils.lerp(0.42, 0.38, ch1To2) + THREE.MathUtils.lerp(0.0, -3.15, ch3To4);
    const camZ =
      THREE.MathUtils.lerp(3.15, 4.18, ch1To2) + THREE.MathUtils.lerp(0.0, -2.55, ch3To4);
    camPos.set(camX + pointerX * 0.12, camY - pointerY * 0.08, camZ);

    const lookX =
      THREE.MathUtils.lerp(-0.08, 7.38, ch1To2) + THREE.MathUtils.lerp(0.0, 0.25, ch3To4);
    const lookY =
      THREE.MathUtils.lerp(0.28, 0.48, ch1To2) + THREE.MathUtils.lerp(0.0, -4.22, ch3To4);
    const lookZ =
      THREE.MathUtils.lerp(-3.5, -1.65, ch1To2) + THREE.MathUtils.lerp(0.0, -0.35, ch3To4);
    camLook.set(lookX, lookY, lookZ);

    camera.aspect = rtW / Math.max(1, rtH);
    camera.fov = THREE.MathUtils.lerp(40, 44, ch1To2) + ch3To4 * 2.5;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Gently track backdrop horizontally with camera so the rising sun aligns behind the Taiji circle in Ch 3!
    backdropMesh.position.set(camX * 0.86 + 0.68, THREE.MathUtils.lerp(0.42, -2.65, ch3To4), -16.5);
    cloudVeilMesh.position.set(camX * 0.72 + 1.2, THREE.MathUtils.lerp(-1.95, -2.85, ch3To4), -6.8);
    cloudVeilUniforms.uTime.value = t;
    cloudVeilUniforms.uOpacity.value = 0.44 * (1.0 - ch3To4 * 0.75);

    // 2. Antique Bronze Bell pendulum sway (visible in Ch 1, glides cleanly out left as Ch 2 pans right)
    eaveGroup.visible = prog < 0.38;
    if (eaveGroup.visible) {
      const bellSwing = Math.sin(t * 1.45 + 0.3) * 0.085 + Math.sin(t * 0.65) * 0.028;
      bellPivot.rotation.z = bellSwing;
      bellPivot.rotation.y = Math.sin(t * 0.7) * 0.14;
      tasselPivot.rotation.z = -bellSwing * 1.35 + Math.sin(t * 1.45 - 0.65) * 0.12;
      animateTasselStrands(t, bellSwing);
    }

    // 3. Sculpted Taiji Master & Calligraphic Taiji Circle (Ch 2 + Ch 3: prog 0.22..0.82 -> actPhase 0..1)
    const masterActPhase = clamp01((prog - 0.22) / 0.6);
    const masterVis =
      THREE.MathUtils.smoothstep(prog, 0.16, 0.25) *
      (1.0 - THREE.MathUtils.smoothstep(prog, 0.76, 0.84));

    // Pre-compute rough leaf target before palm refinement
    const circleRadius = 1.24;
    if (prog < 0.44) {
      // Ch 1 -> Ch 2: sweeping wind glide from bronze bell across cloud sea toward Master's palm
      const f = clamp01(prog / 0.44);
      const lx = THREE.MathUtils.lerp(-0.15, 6.72, THREE.MathUtils.smoothstep(f, 0.0, 1.0));
      const ly =
        0.48 +
        Math.sin(f * Math.PI * 2.2) * 0.36 +
        Math.sin(t * 3.1) * 0.06 -
        THREE.MathUtils.smoothstep(f, 0.65, 1.0) * 0.12;
      const lz = THREE.MathUtils.lerp(-2.4, -0.78, f) + Math.sin(f * Math.PI) * 0.55;
      leafPos.set(lx, ly, lz);
    } else if (prog < 0.79) {
      // Ch 3: Leaf orbits clockwise around the rising sun painting the Taiji ring, then settles into Yin eye!
      const orbitU = clamp01((prog - 0.48) / 0.23); // 0..1 full 360° circle
      const settleU = THREE.MathUtils.smoothstep(prog, 0.71, 0.78);
      // Start at 9 o'clock (PI), sweep clockwise over top sun (PI/2 -> 0 -> -PI/2 -> -PI)
      const ang = Math.PI - orbitU * Math.PI * 2.0;
      const ox = circleCenter.x + Math.cos(ang) * circleRadius * 1.02;
      const oy = circleCenter.y + Math.sin(ang) * circleRadius * 1.02;
      const oz = circleCenter.z + 0.18 + Math.sin(ang) * 0.15;
      // Yin eye resting spot inside lower-left crescent of the Taiji circle
      const yinX = circleCenter.x - 0.26;
      const yinY = circleCenter.y - 0.34;
      const yinZ = circleCenter.z + 0.24;
      leafPos.set(
        THREE.MathUtils.lerp(ox, yinX, settleU),
        THREE.MathUtils.lerp(oy, yinY, settleU),
        THREE.MathUtils.lerp(oz, yinZ, settleU),
      );
    } else {
      // Ch 4: Spiraling gentle dive onto sunlit mirror water, kissing surface at prog = 0.905!
      const diveU = clamp01((prog - 0.79) / 0.115);
      const easeDive = diveU * diveU * (3 - 2 * diveU);
      const spiralAmp = (1.0 - easeDive) * 0.65;
      const sx =
        THREE.MathUtils.lerp(circleCenter.x - 0.26, touchdownWorld.x, easeDive) +
        Math.sin(diveU * Math.PI * 2.4) * spiralAmp;
      const sy = THREE.MathUtils.lerp(circleCenter.y - 0.34, touchdownWorld.y, easeDive);
      const sz =
        THREE.MathUtils.lerp(circleCenter.z + 0.24, touchdownWorld.z, easeDive) +
        (Math.cos(diveU * Math.PI * 2.0) - 1.0) * spiralAmp * 0.45;
      // After touchdown (prog >= 0.905), leaf floats gently on expanding ripple
      const floatBob = prog >= 0.905 ? Math.sin((prog - 0.905) * 42.0) * 0.015 : 0;
      leafPos.set(sx, sy + floatBob, sz);
    }

    masterRig.update({
      t,
      actPhase: masterActPhase,
      leafWorldPos: leafPos,
      circleCenter,
      circleRadius,
      visibility: masterVis,
    });

    // Blend leaf smoothly right into the Master's open right palm during the catch beat (prog 0.38..0.49)
    const palmBlend =
      THREE.MathUtils.smoothstep(prog, 0.36, 0.43) *
      (1.0 - THREE.MathUtils.smoothstep(prog, 0.46, 0.51));
    if (palmBlend > 0.005 && masterVis > 0.01) {
      masterRig.getRightPalmWorld(palmPos);
      palmPos.y += 0.16;
      leafPos.lerp(palmPos, palmBlend);
    }

    // Position & flutter-orient the golden ginkgo leaf
    leafMesh.position.copy(leafPos);
    const landed = THREE.MathUtils.smoothstep(prog, 0.895, 0.92);
    const airRotX = 0.42 + Math.sin(t * 2.9) * 0.34;
    const airRotY = Math.sin(t * 1.8) * 0.55 + prog * 3.8;
    const airRotZ = -0.35 + Math.cos(t * 2.4) * 0.42;
    leafMesh.rotation.set(
      THREE.MathUtils.lerp(airRotX, -Math.PI * 0.46, landed),
      THREE.MathUtils.lerp(airRotY, 0.42 + Math.sin(t * 0.9) * 0.08, landed),
      THREE.MathUtils.lerp(airRotZ, 0.18, landed),
    );
    const leafScale =
      THREE.MathUtils.lerp(0.68, 0.82, THREE.MathUtils.smoothstep(prog, 0.35, 0.55)) *
      THREE.MathUtils.lerp(1.0, 0.94, landed);
    leafMesh.scale.setScalar(leafScale);
    leafUniforms.uOpacity.value = THREE.MathUtils.smoothstep(prog, 0.015, 0.06);

    // 4. Mirror-water surface & physical concentric ginkgo touchdown ripples (Ch 4)
    const waterVis = THREE.MathUtils.smoothstep(prog, 0.76, 0.85);
    waterMesh.visible = waterVis > 0.005;
    if (waterMesh.visible) {
      waterUniforms.uTime.value = t;
      waterUniforms.uOpacity.value = waterVis;
      waterUniforms.uRippleOrigin.value.set(touchdownWorld.x, touchdownWorld.z);
      // Ripple launches crisply at prog = 0.905 (~13.0s)
      waterUniforms.uRippleAge.value = prog >= 0.9 ? (prog - 0.9) * 14.5 : -1.0;
    }

    // Project touchdown point to screen UV (0..1 top-left) so film-shader's radial ripple wipe locks sub-pixel exact!
    rippleProjScratch.copy(touchdownWorld).project(camera);
    rippleOriginUv.set(
      clamp01(rippleProjScratch.x * 0.5 + 0.5),
      clamp01(0.5 - rippleProjScratch.y * 0.5),
    );

    // Render isolated prologue scene cleanly into linear HDR HalfFloat RT, restoring all renderer state
    const prevTarget = renderer.getRenderTarget();
    renderer.getViewport(savedViewport);
    renderer.getScissor(savedScissor);
    const savedScissorTest = renderer.getScissorTest();
    try {
      renderer.setRenderTarget(rt);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, rtW, rtH);
      renderer.clear();
      renderer.render(scene, camera);
      return rt.texture;
    } catch {
      return null;
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(savedViewport);
      renderer.setScissor(savedScissor);
      renderer.setScissorTest(savedScissorTest);
    }
  }

  function warm(backdropImage?: HTMLImageElement | null): void {
    ensureBackdropLoaded(backdropImage);
    ensureTarget();
    masterRig.warm();
  }

  function getRippleOriginUv(out: THREE.Vector2): THREE.Vector2 {
    return out.copy(rippleOriginUv);
  }

  function dispose(): void {
    disposed = true;
    target?.dispose();
    target = null;
    rtW = 0;
    rtH = 0;
    masterRig.dispose();
    for (const g of geometries) g.dispose();
    geometries.length = 0;
    for (const m of materials) m.dispose();
    materials.length = 0;
    for (const tx of textures) tx.dispose();
    textures.length = 0;
  }

  return { warm, render, getRippleOriginUv, dispose };
}
