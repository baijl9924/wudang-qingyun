import * as THREE from 'three';
import { createWudangGltfLoader } from '../craft/gltf-loader';

/**
 * Summit 3D Celadon-Mist Spirit Flying Squirrel (`wudang_feishu.glb`, 冰青水雾 · 灵鼯幻影)
 *
 * Renders the visitor's unlocked Nanyan Flying Squirrel NOT as a jarring opaque orange/blue
 * physical model (nor as a generic white laser beam), but as a dreamy two-pass translucent
 * celadon-jade & moonlit-frost water-mist spirit condensed from the 44m Sky-Mirror:
 * - Preserves the unmistakable 3D gliding silhouette (spread wings, cute ears, fluffy tail)
 *   and smooth living wing-flap / tail S-wave articulation.
 * - Soft misty celadon-indigo interior (`alpha ~0.26`) framed by luminous moonlit-cyan Fresnel
 *   contours (`alpha ~0.78`), with the fluffy tail tip dissolving organically into silver mist
 *   and delicate trailing stardust pearls, plus a whisper of antique gold on the Daoist charm.
 */

export interface CreateSummitFeishuSpiritOptions {
  readonly scene: THREE.Scene;
}

export interface SummitFeishuSpiritUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly aspect: number;
  readonly show: boolean;
  readonly hasFeishu: boolean;
  readonly saver: boolean;
  readonly reduced: boolean;
}

export interface SummitFeishuSpiritController {
  readonly root: THREE.Group;
  update(options: SummitFeishuSpiritUpdateOptions): void;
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

export function createSummitFeishuSpirit({
  scene,
}: CreateSummitFeishuSpiritOptions): SummitFeishuSpiritController {
  const root = new THREE.Group();
  root.name = 'SummitFeishu3DSpirit';
  root.visible = false;
  scene.add(root);

  const gliderGrp = new THREE.Group();
  const modelSlot = new THREE.Group();
  gliderGrp.add(modelSlot);
  root.add(gliderGrp);

  const smooth = THREE.MathUtils.smoothstep;
  const lerp = THREE.MathUtils.lerp;
  const getSafePixelRatio = (): number =>
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.8) : 1;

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

  const sharedU = {
    uTime: { value: 0 },
    uBank: { value: 0 },
    uFlap: { value: 0 },
    uOpacity: { value: 0 },
    uMotion: { value: 1.0 },
    uFogColor: { value: new THREE.Color(0x162238) },
    uFogDensity: { value: 0.0046 },
  };

  const SPIRIT_VERT = /* glsl */ `
    uniform float uTime;
    uniform float uBank;
    uniform float uFlap;
    uniform float uPartKind;
    uniform float uMotion;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec3 p = position;
      vec3 n = normal;
      float t = uTime * uMotion;

      if (uPartKind > 1.5 && uPartKind < 2.5) {
        // Fluffy Tail_Plume: graceful buoyant S-wave rudder trailing behind glider + approximate deformed normal
        float u = clamp(uv.x, 0.0, 1.0);
        float u2 = u * u;
        float phX = t * 3.2 - u * 4.2;
        float phY = t * 2.5 - u * 3.4;
        p.x += sin(phX) * 0.16 * u2 - uBank * 0.34 * u2;
        p.y += cos(phY) * 0.09 * u2 + 0.06 * u2;
        float dpx = cos(phX) * (-4.2) * 0.16 * u2 + sin(phX) * 0.32 * u - uBank * 0.68 * u;
        float dpy = -sin(phY) * (-3.4) * 0.09 * u2 + cos(phY) * 0.18 * u + 0.12 * u;
        n = normalize(n + vec3(-dpx * 0.22, -dpy * 0.22, 0.0));
      } else {
        // Spread gliding wings & torso gentle rhythmic air-flex + approximate wing slope normal
        float sideSign = p.x >= 0.0 ? 1.0 : -1.0;
        float armSpan = smoothstep(0.16, 0.56, abs(p.x)) * (1.0 - smoothstep(0.42, 0.54, p.z));
        float thermal = sin(t * 2.8) * 0.032 + uFlap * 0.145;
        p.y += (0.042 + thermal) * armSpan + uBank * 0.09 * armSpan * sideSign;
        float wingSlope = (thermal + uBank * 0.09 * sideSign) * armSpan * 2.4;
        n = normalize(n + vec3(-sideSign * wingSlope * 0.38, 0.0, 0.0));
      }

      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * n);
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
        uBank: sharedU.uBank,
        uFlap: sharedU.uFlap,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
        uPartKind: { value: partKind },
      },
      vertexShader: SPIRIT_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uMotion;
        uniform float uPartKind;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        ${GLSL_NOISE3}
        void main() {
          if (uOpacity < 0.25) discard;
          if (uPartKind > 1.5 && uPartKind < 2.5) {
            float t = uTime * uMotion;
            float u = clamp(vUv.x, 0.0, 1.0);
            float wisp = noise3(vWorldPos * 2.6 + vec3(-t * 1.15, -t * 0.35, 0.0));
            if (u + (wisp - 0.5) * 0.24 > 0.72) discard;
          }
          gl_FragColor = vec4(0.0);
        }
      `,
    });
  }

  function makeSpiritMat({
    partKind,
    baseHex,
    rimHex,
    goldBias = 0.0,
    coreAlpha = 0.24,
    rimAlpha = 0.78,
  }: {
    readonly partKind: number;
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
        uTime: sharedU.uTime,
        uBank: sharedU.uBank,
        uFlap: sharedU.uFlap,
        uOpacity: sharedU.uOpacity,
        uMotion: sharedU.uMotion,
        uFogColor: sharedU.uFogColor,
        uFogDensity: sharedU.uFogDensity,
        uPartKind: { value: partKind },
        uBaseCol: { value: new THREE.Color(baseHex) },
        uRimCol: { value: new THREE.Color(rimHex) },
        uGoldBias: { value: goldBias },
        uCoreAlpha: { value: coreAlpha },
        uRimAlpha: { value: rimAlpha },
      },
      vertexShader: SPIRIT_VERT,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uMotion;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uPartKind;
        uniform vec3 uBaseCol;
        uniform vec3 uRimCol;
        uniform float uGoldBias;
        uniform float uCoreAlpha;
        uniform float uRimAlpha;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vUv;
        ${GLSL_NOISE3}

        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0), 1.75);

          // Flowing water-mist vapor wisps streaming gently past the gliding spirit
          float wisp = noise3(vWorldPos * 2.6 + vec3(-t * 1.15, -t * 0.35, 0.0));
          float fine = noise3(vWorldPos * 6.4 + vec3(-t * 2.1, 0.0, t * 0.6));

          // Soft directional moonlit top-rim sculpt so ears, wings & tail read cleanly in 3D
          float topLight = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 celadonCore = mix(uBaseCol * 0.78, uBaseCol * 1.24, topLight * 0.65 + wisp * 0.35);
          vec3 mistCol = mix(celadonCore, uRimCol, clamp(fres * 0.88 + topLight * 0.16, 0.0, 1.0));

          // Subtle antique-gold touch on Daoist charm & outer wingtip shimmer
          vec3 goldTint = vec3(0.96, 0.86, 0.58);
          mistCol = mix(mistCol, goldTint, uGoldBias * (0.45 + 0.45 * fres));

          float tailMist = 1.0;
          if (uPartKind > 1.5 && uPartKind < 2.5) {
            // Fluffy tail tip softly turns silver-moonlit and dissolves into vapor & stardust!
            float u = clamp(vUv.x, 0.0, 1.0);
            float tipFactor = smoothstep(0.32, 0.96, u);
            mistCol = mix(mistCol, vec3(0.86, 0.96, 1.00), tipFactor * 0.52);
            float spark = pow(fine, 4.5) * tipFactor * 1.25;
            mistCol += mix(vec3(0.82, 0.95, 1.0), goldTint, 0.35) * spark;
            tailMist = (1.0 - smoothstep(0.54, 1.0, u + (wisp - 0.5) * 0.24) * 0.68);
          }

          // Blend softly with scene FogExp2 so spirit integrates into summit mist depth
          float dist = length(cameraPosition - vWorldPos);
          float fd = uFogDensity * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.85);
          mistCol = mix(mistCol, uFogColor, fogF * 0.72);

          float alpha = mix(uCoreAlpha, uRimAlpha, fres) * (0.82 + 0.18 * wisp) * tailMist * uOpacity;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(mistCol, clamp(alpha, 0.0, 0.86));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const mats = {
    bodyDepth: makeDepthMat(0.0),
    wingDepth: makeDepthMat(1.0),
    tailDepth: makeDepthMat(2.0),
    body: makeSpiritMat({
      partKind: 0.0,
      baseHex: 0x265268,
      rimHex: 0xd4f4ff,
      coreAlpha: 0.26,
      rimAlpha: 0.8,
    }),
    wing: makeSpiritMat({
      partKind: 1.0,
      baseHex: 0x2e6176,
      rimHex: 0xdcf7ff,
      goldBias: 0.08,
      coreAlpha: 0.2,
      rimAlpha: 0.78,
    }),
    tail: makeSpiritMat({
      partKind: 2.0,
      baseHex: 0x2e5e73,
      rimHex: 0xdcf7ff,
      coreAlpha: 0.22,
      rimAlpha: 0.76,
    }),
    robe: makeSpiritMat({
      partKind: 3.0,
      baseHex: 0x1b3d52,
      rimHex: 0xbceaf9,
      coreAlpha: 0.3,
      rimAlpha: 0.76,
    }),
    gold: makeSpiritMat({
      partKind: 3.0,
      baseHex: 0x7c6838,
      rimHex: 0xf9e29c,
      goldBias: 0.88,
      coreAlpha: 0.45,
      rimAlpha: 0.9,
    }),
    eye: makeSpiritMat({
      partKind: 0.0,
      baseHex: 0x102533,
      rimHex: 0xaadff2,
      coreAlpha: 0.58,
      rimAlpha: 0.74,
    }),
  };

  // Delicate 22-pearl silver-cyan & pale-gold mist sparkles trailing behind the gliding spirit
  const SPARK_COUNT = 22;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkAlpha = new Float32Array(SPARK_COUNT);
  const sparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
  const sparkAlphaAttr = new THREE.BufferAttribute(sparkAlpha, 1);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('aAlpha', sparkAlphaAttr);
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
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(
          (16.0 * (0.4 + 0.6 * aAlpha) * uPixelRatio) / max(-mv.z, 1.0),
          2.0 * uPixelRatio,
          12.0 * uPixelRatio
        );
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float g = exp(-r * r * 26.0);
        vec3 col = mix(vec3(0.95, 0.86, 0.60), vec3(0.80, 0.95, 1.0), vAlpha);
        float a = g * vAlpha * uOpacity;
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
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 14;
  root.add(sparkPoints);

  let loadStarted = false;
  let loaded = false;
  let loadFailed = false;
  let disposed = false;
  let glbScene: THREE.Group | null = null;
  const depthMeshes: THREE.Mesh[] = [];

  function ensureLoaded(): void {
    if (loadStarted || disposed) return;
    loadStarted = true;
    const loader = createWudangGltfLoader();
    try {
      loader.load(
        '/models/wudang_feishu.glb',
        (gltf) => {
          if (disposed || !gltf?.scene) {
            if (gltf?.scene) disposeGltfScene(gltf.scene);
            return;
          }
          glbScene = gltf.scene;
          const origMats = new Set<THREE.Material>();
          const depthPairs: Array<readonly [THREE.Mesh, THREE.ShaderMaterial]> = [];

          glbScene.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
            const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of ms) {
              if (m) origMats.add(m);
            }
            obj.castShadow = false;
            obj.receiveShadow = false;

            if (obj.name === 'Body_Plush') {
              obj.material = mats.body;
              obj.renderOrder = 13;
              depthPairs.push([obj, mats.bodyDepth]);
            } else if (obj.name === 'Wing_Patagium_L' || obj.name === 'Wing_Patagium_R') {
              obj.material = mats.wing;
              obj.renderOrder = 13;
              depthPairs.push([obj, mats.wingDepth]);
            } else if (obj.name === 'Tail_Plume') {
              obj.material = mats.tail;
              obj.renderOrder = 13;
              depthPairs.push([obj, mats.tailDepth]);
            } else if (obj.name === 'Daoist_Robe' || obj.name === 'Wudang_Charm_Cord') {
              obj.material = mats.robe;
              obj.renderOrder = 13;
              depthPairs.push([obj, mats.bodyDepth]);
            } else if (obj.name === 'Wudang_Charm_Gold') {
              obj.material = mats.gold;
              obj.renderOrder = 14;
            } else if (obj.name === 'Eyes_Obsidian') {
              obj.material = mats.eye;
              obj.renderOrder = 14;
            } else {
              // Hide literal nose/catchlights so the spirit reads as serene ethereal celadon mist!
              obj.visible = false;
            }
          });

          // Add clean transparent-queue depth pre-pass meshes (renderOrder=12) AFTER opaque Golden Hall & parapet,
          // disabled automatically during fade/dissolve (uOpacity < 0.25) so background stars never punch dark holes!
          for (const [src, dMat] of depthPairs) {
            const dm = new THREE.Mesh(src.geometry, dMat);
            dm.position.copy(src.position);
            dm.quaternion.copy(src.quaternion);
            dm.scale.copy(src.scale);
            dm.renderOrder = 12;
            src.parent?.add(dm);
            depthMeshes.push(dm);
          }

          for (const m of origMats) {
            try {
              m.dispose();
            } catch {
              // ignore already-disposed material
            }
          }
          modelSlot.add(glbScene);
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

  const posCur = new THREE.Vector3();
  const posNext = new THREE.Vector3();
  const posTmp = new THREE.Vector3();
  let lastT = -1;
  let driftU = 0;

  function evalFlight(
    u: number,
    t: number,
    portrait: boolean,
    out: THREE.Vector3,
    includeBob = true,
  ): THREE.Vector3 {
    const spanX = portrait ? 4.8 : 9.8;
    const x = lerp(-spanX, spanX, u);
    const arcY = Math.sin(u * Math.PI) * (portrait ? 0.9 : 1.05);
    const bob = includeBob ? Math.sin(t * 2.0 + u * 5.0) * 0.055 : 0.0;
    const zBase = portrait ? -213.2 : -211.2;
    const zCurve = Math.sin(u * Math.PI) * (portrait ? -1.2 : -1.8);
    // Keep the gliding spirit clearly ABOVE the stone parapet rim (y = 16.56) in open luminous air!
    out.set(x, (portrait ? 18.65 : 18.18) + arcY + bob, zBase + zCurve);
    return out;
  }

  function update({
    t,
    p,
    aspect,
    show,
    hasFeishu,
    saver,
    reduced,
  }: SummitFeishuSpiritUpdateOptions): void {
    if (!show || !hasFeishu || saver || loadFailed || p < 0.878 || p > 0.928) {
      root.visible = false;
      lastT = -1;
      driftU = 0;
      return;
    }
    ensureLoaded();
    if (!loaded) {
      root.visible = false;
      return;
    }

    const gap = lastT >= 0 ? t - lastT : 0.0;
    const dt = lastT >= 0 && gap >= 0 && gap <= 0.5 ? Math.min(0.1, gap) : 0.0;
    if (lastT >= 0 && (gap > 0.5 || gap < 0)) {
      driftU = 0.0;
    }
    lastT = t;
    if (!reduced) {
      // Monotonic forward-only glide drift so dot(vel, facing) > 0 ALWAYS (never flies tail-first!)
      driftU = (driftU + dt * 0.048) % 1.0;
    } else {
      driftU = 0.0;
    }

    const portrait = aspect < 0.95;
    const baseU = smooth(p, 0.884, 0.924);
    const liveU = reduced ? baseU : (baseU + driftU) % 1.0;
    const edgeFade = reduced ? 1.0 : smooth(liveU, 0.0, 0.06) * (1.0 - smooth(liveU, 0.94, 1.0));
    const op = smooth(p, 0.884, 0.892) * (1 - smooth(p, 0.916, 0.925)) * edgeFade;
    root.visible = op > 0.008;
    if (!root.visible) {
      for (const dm of depthMeshes) dm.visible = false;
      return;
    }

    evalFlight(liveU, t, portrait, posCur, !reduced);
    evalFlight(liveU + 0.024, t, portrait, posNext, false);
    // Preserve smooth vertical offset from bob on look target so pitch matches flight arc cleanly
    if (!reduced) {
      posNext.y += Math.sin(t * 2.0 + liveU * 5.0) * 0.055;
    }

    gliderGrp.position.copy(posCur);
    gliderGrp.lookAt(posNext);
    // Inward right-turn bank peaking at curve apex (u = 0.5), positive across entire right turn
    const bank = reduced ? 0.0 : Math.sin(liveU * Math.PI) * 0.22;
    gliderGrp.rotateZ(bank);
    modelSlot.scale.setScalar(portrait ? 0.86 : 1.04);

    const effOp = op * 0.94;
    const enableDepthPrePass = effOp >= 0.25;
    for (const dm of depthMeshes) dm.visible = enableDepthPrePass;

    if (scene.fog instanceof THREE.FogExp2) {
      sharedU.uFogColor.value.copy(scene.fog.color);
      sharedU.uFogDensity.value = scene.fog.density;
    }

    const flap = reduced ? 0.0 : Math.sin(t * 5.8) * 0.34 + 0.14;
    sharedU.uTime.value = t;
    sharedU.uBank.value = bank;
    sharedU.uFlap.value = flap;
    sharedU.uOpacity.value = effOp;
    sharedU.uMotion.value = reduced ? 0.0 : 1.0;

    for (let i = 0; i < SPARK_COUNT; i++) {
      const seed = (i * 0.6180339) % 1;
      const age = reduced ? i / SPARK_COUNT : (t * 0.62 + seed) % 1;
      const rawUBack = liveU - age * 0.17;
      const uBack = Math.max(0.0, rawUBack);
      evalFlight(uBack, t - age * 0.4, portrait, posTmp, !reduced);
      sparkPosAttr.setXYZ(
        i,
        posTmp.x + Math.sin(i * 5.1 + t * 2.4) * 0.26 * age,
        posTmp.y - 0.06 + Math.cos(i * 3.7 + t * 2.1) * 0.14 * age,
        posTmp.z + Math.cos(i * 4.3 + t * 1.9) * 0.2 * age,
      );
      const wrapFade = rawUBack < 0.0 ? 0.0 : 1.0;
      sparkAlphaAttr.setX(i, (1.0 - age) * (1.0 - age) * smooth(age, 0.0, 0.14) * wrapFade);
    }
    sparkPosAttr.needsUpdate = true;
    sparkAlphaAttr.needsUpdate = true;
    sparkUniforms.uOpacity.value = op * 0.64;
    sparkUniforms.uPixelRatio.value = getSafePixelRatio();
  }

  function dispose(): void {
    disposed = true;
    scene.remove(root);
    if (glbScene) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      glbScene.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry && !disposedGeos.has(o.geometry)) {
          disposedGeos.add(o.geometry);
          o.geometry.dispose();
        }
      });
    }
    sparkGeo.dispose();
    sparkMat.dispose();
    for (const m of Object.values(mats)) m.dispose();
  }

  return { root, update, dispose };
}
