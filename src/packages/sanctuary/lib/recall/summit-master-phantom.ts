import * as THREE from 'three';
import { createWudangGltfLoader } from '../craft/gltf-loader';

/**
 * Summit 3D Martial Arts Master Spectral Phantom (武道宗师虚影 · 孤崖太极势)
 * (#32 Anime Rework — Style A 清冷仙侠空灵 · 冰青水雾菲涅尔 · 微金气韵)
 *
 * Demand-loads `/models/wudang_taiji_master.glb` ONLY when the visitor witnessed Act 1's
 * Taiji Grandmaster (`flags.masterSeen`, `sleeve`):
 * - Hides the heavy `Cliff_And_Pine` crag so the Daoist Master levitates ethereally over a
 *   rotating celestial Bagua-Taiji halo and reflects live upside-down in the 44m Sky-Mirror.
 * - Uses two-pass transparent depth pre-pass + translucent celadon-jade & moonlit-frost Fresnel
 *   mist shading with polygonOffset so internal robes never self-overlap or Z-fight.
 * - Living Daoist breathing, billowing wide cloud-hand sleeves, mist-dissolving waist sashes,
 *   and flowing frost-cyan -> antique-gold `Taiji_Qi_Ribbons`.
 */

export interface CreateSummitMasterPhantomOptions {
  readonly scene: THREE.Scene;
}

export interface SummitMasterPhantomUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly aspect: number;
  readonly show: boolean;
  readonly wingSign?: number;
  readonly saver: boolean;
  readonly reduced: boolean;
}

export interface SummitMasterPhantomUpdateResult {
  readonly ready: boolean;
}

export interface SummitMasterPhantomController {
  readonly root: THREE.Group;
  update(options: SummitMasterPhantomUpdateOptions): SummitMasterPhantomUpdateResult;
  dispose(): void;
}

function disposeGltfScene(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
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

export function createSummitMasterPhantom({
  scene,
}: CreateSummitMasterPhantomOptions): SummitMasterPhantomController {
  const root = new THREE.Group();
  root.name = 'SummitMaster3DPhantom';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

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

  // Floating celestial Bagua compass halo beneath the levitating Master's feet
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
  const haloGeo = new THREE.PlaneGeometry(4.6, 4.6);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.08;
  haloMesh.renderOrder = 11;
  root.add(haloMesh);

  const sharedU = {
    uTime: { value: 0 },
    uSashPhase: { value: 0 },
    uQiPhase: { value: 0 },
    uRise: { value: 0 },
    uDissolve: { value: 0 },
    uOpacity: { value: 0 },
    uMotion: { value: 1.0 },
    uMinY: { value: -0.05 },
    uHeight: { value: 3.75 },
  };

  const MASTER_VERT = /* glsl */ `
    attribute vec3 color;
    attribute vec2 uv1;
    uniform float uTime;
    uniform float uSashPhase;
    uniform float uMotion;
    uniform float uPartKind;
    varying vec3 vColor;
    varying vec2 vUv;
    varying vec2 vUv1;
    varying vec3 vLocalPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    void main() {
      vColor = color;
      vUv = uv;
      vUv1 = uv1;
      vec3 p = position;
      float t = uTime * uMotion;

      if (uPartKind > 0.5) {
        // Silken waist sashes billowing smoothly in twilight mountain breeze
        float flex = uv1.y;
        float w = uSashPhase - uv.x * 4.6;
        p.y += sin(w) * 0.115 * flex * uMotion;
        p.z += cos(w * 0.78 + 0.7) * 0.085 * flex * uMotion;
      } else {
        // Gentle Daoist breathing & wide cloud-hand sleeve sway
        float h = clamp(p.y / 3.7, 0.0, 1.0);
        float sleeveFlex = smoothstep(0.35, 1.15, abs(p.x)) * smoothstep(0.45, 0.85, h);
        p.x += sin(t * 1.25 + p.y * 1.4) * (0.018 * h + 0.055 * sleeveFlex);
        p.z += cos(t * 0.95 + p.x * 1.6) * (0.014 * h + 0.042 * sleeveFlex);
        p.y += sin(t * 0.85) * 0.018 * smoothstep(0.2, 0.9, h);
      }

      vLocalPos = p;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  function makeDepthMat(partKind: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
      uniforms: {
        uTime: sharedU.uTime,
        uSashPhase: sharedU.uSashPhase,
        uRise: sharedU.uRise,
        uDissolve: sharedU.uDissolve,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
        uMinY: sharedU.uMinY,
        uHeight: sharedU.uHeight,
        uPartKind: { value: partKind },
      },
      vertexShader: MASTER_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uMotion;
        uniform float uMinY;
        uniform float uHeight;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        ${GLSL_NOISE3}
        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float hNorm = clamp((vLocalPos.y - uMinY) / max(uHeight, 0.1), 0.0, 1.0);
          float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));
          float riseFront = uRise * 1.32 - 0.12;
          if (hNorm + (n - 0.5) * 0.18 > riseFront + 0.06) discard;
          float disCut = uDissolve * 1.30 - 0.10;
          if (hNorm * 0.62 + n * 0.38 < disCut - 0.04) discard;
          gl_FragColor = vec4(0.0);
        }
      `,
    });
  }

  function makeSpiritMat({
    partKind,
    coreAlpha,
    rimAlpha,
    baseHex,
    rimHex,
  }: {
    readonly partKind: number;
    readonly coreAlpha: number;
    readonly rimAlpha: number;
    readonly baseHex: number;
    readonly rimHex: number;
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
        uTime: sharedU.uTime,
        uSashPhase: sharedU.uSashPhase,
        uRise: sharedU.uRise,
        uDissolve: sharedU.uDissolve,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
        uMinY: sharedU.uMinY,
        uHeight: sharedU.uHeight,
        uPartKind: { value: partKind },
        uCoreAlpha: { value: coreAlpha },
        uRimAlpha: { value: rimAlpha },
        uBaseCol: { value: new THREE.Color(baseHex) },
        uRimCol: { value: new THREE.Color(rimHex) },
      },
      vertexShader: MASTER_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uMotion;
        uniform float uMinY;
        uniform float uHeight;
        uniform float uPartKind;
        uniform float uCoreAlpha;
        uniform float uRimAlpha;
        uniform vec3 uBaseCol;
        uniform vec3 uRimCol;
        varying vec3 vColor;
        varying vec2 vUv;
        varying vec2 vUv1;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        ${GLSL_NOISE3}

        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float hNorm = clamp((vLocalPos.y - uMinY) / max(uHeight, 0.1), 0.0, 1.0);
          float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));
          float wisp = noise3(vWorldPos * 2.5 + vec3(-t * 0.65, -t * 0.42, 0.0));

          float riseFront = uRise * 1.32 - 0.12;
          float riseField = hNorm + (n - 0.5) * 0.18;
          if (riseField > riseFront + 0.06) discard;
          float riseRim = smoothstep(riseFront - 0.16, riseFront - 0.01, riseField)
            * (1.0 - smoothstep(riseFront - 0.01, riseFront + 0.06, riseField));

          float disCut = uDissolve * 1.30 - 0.10;
          float disField = hNorm * 0.62 + n * 0.38;
          if (disField < disCut - 0.04) discard;
          float disRim = smoothstep(disCut - 0.04, disCut + 0.05, disField)
            * (1.0 - smoothstep(disCut + 0.05, disCut + 0.18, disField));
          float sparkN = max(noise3(vWorldPos * 7.2 + vec3(0.0, -t * 2.2, 0.0)), 0.0);
          float spark = pow(sparkN, 4.0) * disRim * 2.5;

          vec3 N = normalize(vWorldNormal + vec3(0.0, 0.0002, 0.0));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0), 1.85);
          float ao = clamp(vUv1.x, 0.22, 1.0);
          float lum = dot(vColor, vec3(0.299, 0.587, 0.114));

          // Sculptural celadon-jade & moonlit-frost water-mist shading preserving robe pleats & cloud-hand pose
          vec3 keyDir = normalize(vec3(0.38, 0.76, 0.52));
          float keyDiff = max(dot(N, keyDir), 0.0);
          float topLight = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

          vec3 deepCeladon = uBaseCol * (0.58 + 0.52 * ao * (0.45 + 0.55 * lum));
          vec3 litCeladon  = mix(deepCeladon, uBaseCol * 1.52, clamp(keyDiff * 0.62 + topLight * 0.26 + wisp * 0.18, 0.0, 1.0));
          vec3 col = mix(litCeladon, uRimCol, clamp(fres * 0.92 + topLight * 0.14, 0.0, 1.0));

          // Whisper of antique-gold aura along outstretched Taiji cloud-hands & fluttering sashes
          vec3 frostCol = vec3(0.76, 0.95, 1.00);
          vec3 goldCol  = vec3(0.98, 0.86, 0.54);
          float palmGold = uPartKind > 0.5
            ? (0.20 + 0.25 * fres)
            : (smoothstep(0.42, 0.78, hNorm) * smoothstep(0.38, 1.08, abs(vLocalPos.x)) * (0.35 + 0.65 * fres));
          col += goldCol * palmGold * 0.42;

          // Condensation & convergence dissolve glows
          col += frostCol * riseRim * 0.95 * (1.0 - smoothstep(0.84, 1.0, uRise));
          col += mix(frostCol, goldCol, 0.62) * (disRim * 0.95 + spark) * smoothstep(0.01, 0.14, uDissolve);

          // Organic mist taper at feet hem & outer sash tips
          float mistFade = uPartKind > 0.5
            ? (1.0 - smoothstep(0.58, 1.0, vUv.x + (wisp - 0.5) * 0.22) * 0.68)
            : smoothstep(0.0, 0.10, hNorm + (wisp - 0.5) * 0.08);
          float alpha = mix(uCoreAlpha, uRimAlpha, fres) * (0.84 + 0.16 * wisp) * mistFade * uOpacity;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const qiMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedU.uTime,
      uQiPhase: sharedU.uQiPhase,
      uRise: sharedU.uRise,
      uDissolve: sharedU.uDissolve,
      uOpacity: sharedU.uOpacity,
      uMotion: sharedU.uMotion,
    },
    vertexShader: /* glsl */ `
      attribute vec2 uv1;
      uniform float uQiPhase;
      uniform float uMotion;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vUv1 = uv1;
        vec3 p = position;
        float tipMask = smoothstep(0.0, 0.18, uv1.x);
        float wave = sin(uQiPhase - uv.x * 5.2 + uv1.y * 5.0);
        p += normal * (wave * 0.05 * tipMask * uMotion);
        p.y += cos(uQiPhase * 0.72 + uv.x * 4.2) * 0.04 * tipMask * uMotion;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uQiPhase;
      uniform float uRise;
      uniform float uDissolve;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec2 vUv1;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        if (uOpacity < 0.006) discard;
        vec3 N = normalize(vWorldNormal + vec3(0.0, 0.0002, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(max(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 0.0), 1.45);

        float s1 = 0.5 + 0.5 * sin(vUv.x * 10.5 - uQiPhase * 1.25 + vUv1.y * 5.0);
        float s2 = 0.5 + 0.5 * sin(vUv.x * 18.0 - uQiPhase * 1.85 - vUv1.y * 3.0);
        float flow = smoothstep(0.14, 0.90, s1 * 0.72 + s2 * 0.28);

        // Soft celadon-jade silk -> moonlit frost -> whisper antique gold (never clips to flat white!)
        vec3 celadonSilk = vec3(0.18, 0.52, 0.66);
        vec3 frostEdge   = vec3(0.80, 0.96, 1.00);
        vec3 paleGold    = vec3(0.95, 0.80, 0.44);
        vec3 col = mix(celadonSilk, paleGold, clamp(flow * 0.58 + uDissolve * 0.42, 0.0, 1.0));
        col = mix(col, frostEdge, rim * 0.52);

        float edgeSoft = pow(max(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159), 0.0), 0.65);
        float tipFade = smoothstep(0.06, 0.34, vUv1.x) * pow(clamp(vUv1.x, 0.0, 1.0), 1.15);
        float env = smoothstep(0.18, 0.92, uRise) * (1.0 - smoothstep(0.10, 0.88, uDissolve));
        float alpha = tipFade * edgeSoft * (0.24 + 0.42 * flow + 0.14 * rim) * env * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mats = {
    figDepth: makeDepthMat(0.0),
    sashDepth: makeDepthMat(1.0),
    figure: makeSpiritMat({
      partKind: 0.0,
      coreAlpha: 0.38,
      rimAlpha: 0.9,
      baseHex: 0x1a465c,
      rimHex: 0xd8f6ff,
    }),
    sash: makeSpiritMat({
      partKind: 1.0,
      coreAlpha: 0.26,
      rimAlpha: 0.84,
      baseHex: 0x265b72,
      rimHex: 0xe2f9ff,
    }),
    qi: qiMat,
  };

  let loadStarted = false;
  let loaded = false;
  let loadFailed = false;
  let disposed = false;
  let glbRoot: THREE.Group | null = null;
  let lastT = -1;
  let sashPhase = 0;
  let qiPhase = 0;

  function ensureLoaded(): void {
    if (loadStarted || disposed) return;
    loadStarted = true;
    const loader = createWudangGltfLoader();
    try {
      loader.load(
        '/models/wudang_taiji_master.glb',
        (gltf) => {
          if (disposed || !gltf?.scene) {
            if (gltf?.scene) disposeGltfScene(gltf.scene);
            return;
          }
          glbRoot = gltf.scene;
          const origMats = new Set<THREE.Material>();
          const depthPairs: Array<readonly [THREE.Mesh, THREE.ShaderMaterial]> = [];
          let figMesh: THREE.Mesh | null = null;

          glbRoot.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
            const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of ms) {
              if (m) origMats.add(m);
            }
            obj.castShadow = false;
            obj.receiveShadow = false;

            if (obj.name === 'Master_Figure') {
              obj.material = mats.figure;
              obj.renderOrder = 10;
              depthPairs.push([obj, mats.figDepth]);
              figMesh = obj;
            } else if (obj.name === 'Master_Sashes') {
              obj.material = mats.sash;
              obj.renderOrder = 10;
              depthPairs.push([obj, mats.sashDepth]);
            } else if (obj.name === 'Taiji_Qi_Ribbons') {
              obj.material = mats.qi;
              obj.renderOrder = 11;
            } else {
              // Hide Cliff_And_Pine so the Daoist Master levitates ethereally above the Bagua halo!
              obj.visible = false;
            }
          });

          for (const [src, dMat] of depthPairs) {
            const dm = new THREE.Mesh(src.geometry, dMat);
            dm.position.copy(src.position);
            dm.quaternion.copy(src.quaternion);
            dm.scale.copy(src.scale);
            dm.renderOrder = 9;
            src.parent?.add(dm);
          }
          for (const m of origMats) {
            try {
              m.dispose();
            } catch {
              // ignore already-disposed material
            }
          }

          glbRoot.updateMatrixWorld(true);
          const figBox = new THREE.Box3().setFromObject(figMesh ?? glbRoot);
          const figSize = new THREE.Vector3();
          const figCenter = new THREE.Vector3();
          figBox.getSize(figSize);
          figBox.getCenter(figCenter);
          const sc = figSize.y > 0.2 ? 4.22 / figSize.y : 1.13;
          glbRoot.scale.setScalar(sc);
          glbRoot.position.set(-figCenter.x * sc, -figBox.min.y * sc, -figCenter.z * sc);

          sharedU.uMinY.value = figBox.min.y;
          sharedU.uHeight.value = Math.max(0.5, figSize.y);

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
  }: SummitMasterPhantomUpdateOptions): SummitMasterPhantomUpdateResult {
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

    const rise = reduced ? 1.0 : smooth(p, 0.882, 0.895);
    const dis = reduced ? smooth(p, 0.922, 0.936) : smooth(p, 0.92, 0.942);
    const op = smooth(p, 0.881, 0.887) * (1 - smooth(p, 0.936, 0.945));
    root.visible = op > 0.006;
    if (!root.visible) return { ready: true };

    const dt = lastT >= 0 ? Math.min(0.08, Math.max(0, t - lastT)) : 0.016;
    lastT = t;
    if (!reduced) {
      sashPhase += dt * 1.15;
      qiPhase += dt * 1.05;
    }

    const portrait = aspect < 0.95;
    const bob = reduced ? 0.0 : Math.sin(t * 1.08 + 0.8) * 0.13;
    const pullIn = dis * (portrait ? 0.65 : 1.55);
    if (portrait) {
      root.position.set(wingSign * (2.6 - pullIn), 22.25 + bob + dis * 0.55, -218.8);
      root.scale.setScalar(0.62);
    } else {
      // Slightly wider left-wing offset so outstretched Taiji Qi ribbons frame the Golden Hall cleanly!
      const wingX = wingSign < 0 ? 7.35 : 6.9;
      root.position.set(wingSign * (wingX - pullIn), 18.28 + bob + dis * 0.65, -217.5);
      root.scale.setScalar(1.0);
    }

    const baseYaw = wingSign < 0 ? 0.3 : -0.36;
    spinGroup.rotation.y = baseYaw + (reduced ? 0.0 : Math.sin(t * 0.55) * 0.08);

    sharedU.uTime.value = t;
    sharedU.uSashPhase.value = sashPhase;
    sharedU.uQiPhase.value = qiPhase;
    sharedU.uRise.value = rise;
    sharedU.uDissolve.value = dis;
    sharedU.uOpacity.value = op;
    sharedU.uMotion.value = reduced ? 0.0 : 1.0;

    haloUniforms.uTime.value = t;
    haloUniforms.uOpacity.value = op * (1.0 - dis * 0.88) * 0.78;
    haloUniforms.uMotion.value = reduced ? 0.0 : 1.0;

    return { ready: true };
  }

  function dispose(): void {
    disposed = true;
    scene.remove(root);
    if (glbRoot) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      glbRoot.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry && !disposedGeos.has(o.geometry)) {
          disposedGeos.add(o.geometry);
          o.geometry.dispose();
        }
      });
    }
    for (const m of Object.values(mats)) m.dispose();
    haloGeo.dispose();
    haloMat.dispose();
  }

  return { root, update, dispose };
}
