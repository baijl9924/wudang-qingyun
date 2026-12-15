import * as THREE from 'three';
import { TERRACE4_Y as DEFAULT_TERRACE4_Y, type SummitDawnState } from '../../../topography';
import { notifySanctuaryWarmup } from '../craft/asset-cache';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';

/**
 * summit-golden-hall.ts — Pure Standalone 3D Tianzhu Golden Hall (第四境 · 永乐铜殿 1612M)
 *
 * Mounts ONLY the sculpted Ming Yongle 14th-Year (1416) Double-Eave Wudian Bronze-Gilded
 * Golden Hall + Weathered White-Marble Sumeru Terrace & Danbi Steps (ZERO flanking brick walls),
 * physically shrouded behind real photographic parting summit cloud banks until you step off
 * Three Heaven Gates onto the 1612m Sky-Mirror, then fusing seamlessly into the twin dawn scrolls
 * via matched 1612m warm aerial haze, pedestal mist wisps, and gradual HDRI radiance bloom.
 */

export const GOLDEN_HALL_WORLD_Z = -232.8;
export const GOLDEN_HALL_SCALE = 0.8;

/** Bounded retries after a transient GLB failure before cooling down for this cycle. */
const MAX_HALL_LOAD_ATTEMPTS = 3;
const HALL_RETRY_BASE_DELAY_MS = 5000;
const HALL_EXHAUSTED_COOLDOWN_MS = 30_000;

export interface GoldenHallPanelPort {
  readonly mesh?: THREE.Object3D | null;
  readonly mat?: THREE.ShaderMaterial | null;
  readonly loaded?: boolean;
}

export interface AttachTianzhuGoldenHallOptions {
  readonly root: THREE.Object3D;
  readonly centerHeroPanel?: GoldenHallPanelPort | null;
  readonly centerHeroHit?: THREE.Object3D | null;
  readonly interactables?: THREE.Object3D[];
  readonly puffTexs?: readonly THREE.Texture[];
  readonly registerPuffUniform?:
    ((idx: number, uniformObj?: THREE.IUniform<THREE.Texture> | null) => void) | null;
  readonly TERRACE4_Y?: number;
  readonly fogColor?: THREE.Color | null;
  readonly onFallbackNeeded?: (() => void) | null;
}

export interface SummitGoldenHallUpdateOptions {
  readonly t: number;
  readonly dt: number;
  readonly camZ: number;
  readonly summitMix?: number;
  readonly currentP?: number;
  readonly inspectKind?: string | null;
  readonly dawn?: Pick<
    SummitDawnState,
    'cloudRimMix' | 'curtainUpperOpen' | 'curtainLowerOpen' | 'ridgeGlintMix' | 'hallBodyMix'
  > | null;
  readonly lowTier?: boolean;
  readonly reducedMotion?: boolean;
}

export interface SummitGoldenHallController {
  readonly hall3DRoot: THREE.Group;
  readonly hallAnchor: THREE.Vector3;
  readonly hitMesh3D: THREE.Mesh;
  readonly summitBounceLight: THREE.DirectionalLight;
  has3D(): boolean;
  ensureLoaded(): void;
  setFarHidden(): void;
  setFog(color?: THREE.Color | null): void;
  update(options: SummitGoldenHallUpdateOptions): void;
  dispose(): void;
}

interface HallPbrMatEntry {
  readonly mat: THREE.MeshStandardMaterial;
  readonly baseEnv: number;
  readonly role: 'ridge' | 'soffit' | 'body';
}

interface HallCloudCurtain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly op: number;
  readonly tier: 'lower' | 'upper';
}

interface PedestalMistWisp {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly bx: number;
  readonly phase: number;
}

export function attachTianzhuGoldenHall3D({
  root,
  centerHeroPanel,
  centerHeroHit = null,
  interactables = [],
  puffTexs = [],
  registerPuffUniform = null,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
  fogColor = null,
  onFallbackNeeded = null,
}: AttachTianzhuGoldenHallOptions): SummitGoldenHallController {
  const hallAnchor = new THREE.Vector3(0.0, TERRACE4_Y, GOLDEN_HALL_WORLD_Z);
  const hall3DRoot = new THREE.Group();
  hall3DRoot.name = 'TianzhuGoldenHallBlender3D';
  hall3DRoot.position.copy(hallAnchor);
  hall3DRoot.scale.setScalar(GOLDEN_HALL_SCALE);
  hall3DRoot.visible = false;
  root.add(hall3DRoot);

  const hitMesh3D = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 11.4, 11.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh3D.position.set(0.0, 5.7, 0.2);
  hitMesh3D.userData = { kind: 'golden_hall' };
  hitMesh3D.visible = false;
  hall3DRoot.add(hitMesh3D);
  interactables.push(hitMesh3D);

  // Warm golden sunrise front-bounce & sky-mirror reflection fill (hoisted to top scene, visible=true permanently -> ZERO NUM_DIR_LIGHTS recompile!)
  const lightHost = root.parent ?? root;
  const bounceTarget = new THREE.Object3D();
  bounceTarget.position.set(0.0, TERRACE4_Y + 4.4, GOLDEN_HALL_WORLD_Z);
  lightHost.add(bounceTarget);

  const summitBounceLight = new THREE.DirectionalLight(0xffcb7e, 0.0);
  summitBounceLight.position.set(-1.6, TERRACE4_Y + 9.4, -202.0);
  summitBounceLight.castShadow = false;
  summitBounceLight.target = bounceTarget;
  summitBounceLight.visible = true;
  lightHost.add(summitBounceLight);

  // Crisp high-res CanvasTexture Ming imperial vertical plaque ('金 殿') mounted flush inside the upper clerestory bronze frame (ZERO bright white '日' blocks!)
  const makeImperialPlaqueTexture = (): THREE.Texture => {
    if (typeof document === 'undefined') {
      const fallback = new THREE.DataTexture(new Uint8Array([24, 16, 10, 255]), 1, 1);
      fallback.colorSpace = THREE.SRGBColorSpace;
      fallback.needsUpdate = true;
      return fallback;
    }
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 384;
    const ctx = cv.getContext('2d');
    const paint = (): void => {
      if (!ctx) return;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      // Deep aged dark-bronze lacquer field integrated cleanly with the upper clerestory (antique chased bronze, NOT pasted neon!)
      const bg = ctx.createLinearGradient(0, 0, 0, 384);
      bg.addColorStop(0, '#18100a');
      bg.addColorStop(0.5, '#120b07');
      bg.addColorStop(1, '#160e08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 384);
      // Chased antique-gold double imperial border
      ctx.strokeStyle = '#9a7130';
      ctx.lineWidth = 7;
      ctx.strokeRect(14, 14, 228, 356);
      ctx.strokeStyle = 'rgba(176, 132, 58, 0.42)';
      ctx.lineWidth = 2.0;
      ctx.strokeRect(28, 28, 200, 328);
      // Dignified Ming vertical calligraphy '金 殿' in weathered antique burnished gold
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        '400 116px "WudangPlaque", "WudangKai", "WudangSerif", "KaiTi", "STKaiti", "Songti SC", serif';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.90)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4;
      const gTxt = ctx.createLinearGradient(70, 60, 186, 330);
      gTxt.addColorStop(0, '#cfa252');
      gTxt.addColorStop(0.5, '#b48236');
      gTxt.addColorStop(1, '#8c6024');
      ctx.fillStyle = gTxt;
      ctx.fillText('金', 128, 128);
      ctx.fillText('殿', 128, 262);
    };
    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    if (document.fonts && typeof document.fonts.load === 'function') {
      void Promise.allSettled([
        document.fonts.load('400 116px "WudangPlaque"'),
        document.fonts.ready,
      ]).then(() => {
        paint();
        tex.needsUpdate = true;
      });
    } else if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          paint();
          tex.needsUpdate = true;
        })
        .catch(() => {});
    }
    return tex;
  };
  const plaqueTex = makeImperialPlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.56,
    metalness: 0.36,
    envMapIntensity: 0.35,
    transparent: true,
    opacity: 0.0,
    fog: false,
  });
  const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.06), plaqueMat);
  plaqueMesh.position.set(0.0, 7.44, 2.71);
  hall3DRoot.add(plaqueMesh);

  // Subtle warm candle-core radiance inside the deep shadowed sanctuary alcove framing sculpted golden Zhenwu
  const lampHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.48)) * vec2(2.1, 1.85);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.90 + 0.10 * sin(uTime * 2.9) * cos(uTime * 1.65 + 0.6);
        float core = exp(-r2 * 10.5) * 0.28;
        float aura = exp(-r2 * 4.2) * 0.14;
        float a = (core + aura) * (1.0 - smoothstep(0.30, 1.0, r2)) * flick * uStrength * 0.16;
        if (!(a >= 0.004)) discard;
        vec3 col = mix(vec3(0.84, 0.34, 0.05), vec3(1.02, 0.60, 0.15), clamp(core * 1.8, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.16));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const lampHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.68), lampHaloMat);
  lampHaloMesh.position.set(0.0, 2.75, 1.18);
  lampHaloMesh.renderOrder = 3;
  hall3DRoot.add(lampHaloMesh);

  // Subtle warm golden sanctuary doorway light spill across the top marble landing & Danbi steps
  const doorSpillMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.18)) * vec2(2.2, 1.35);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.92 + 0.08 * sin(uTime * 2.4 + 0.7);
        float spill = exp(-r2 * 3.8) * smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.35, 1.0, r2));
        float a = spill * flick * uStrength * 0.34;
        if (!(a >= 0.004)) discard;
        gl_FragColor = vec4(vec3(1.06, 0.64, 0.20), clamp(a, 0.0, 0.38));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const doorSpillMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), doorSpillMat);
  doorSpillMesh.rotation.x = -Math.PI * 0.5;
  doorSpillMesh.position.set(0.0, 1.76, 4.15);
  doorSpillMesh.renderOrder = 3;
  hall3DRoot.add(doorSpillMesh);
  freezeStaticSubtree(hall3DRoot);

  // Shared uniforms driving continuous Three-Heaven-Gates mist veil + staggered ridge->body dawn light!
  const veilUniforms = {
    uHallTime: { value: 0 },
    uTerraceY: { value: TERRACE4_Y },
    uHallMistCol: {
      value: fogColor instanceof THREE.Color ? fogColor.clone() : new THREE.Color(0xd7c7b7),
    },
    uHallInspect: { value: 0.0 },
    uRidgeLight: { value: 1.0 },
    uBodyLight: { value: 1.0 },
    uEntryShroud: { value: 0.0 },
  };

  // =========================================================================
  // PHYSICAL PHOTOGRAPHIC CLOUD-VEIL CURTAINS IN FRONT OF THE 3D GOLDEN HALL
  // Keeps the 3D Golden Hall truly hidden inside living billowing clouds while
  // climbing 三天门, then parts smoothly left/right & upward upon stepping onto
  // the 1612m Sky-Mirror — plus 2 soft pedestal mist wisps stitching the base!
  // =========================================================================
  function makeHallCloudMat(
    tex: THREE.Texture,
    {
      warmTint = 0.35,
      maxAlpha = 0.94,
      waterFadeH = 2.45,
    }: {
      readonly warmTint?: number;
      readonly maxAlpha?: number;
      readonly waterFadeH?: number;
    } = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpacity: { value: 0.0 },
        uFogColor: { value: veilUniforms.uHallMistCol.value.clone() },
        uWarmTint: { value: warmTint },
        uMaxAlpha: { value: maxAlpha },
        uTerraceY: { value: TERRACE4_Y },
        uWaterFadeH: { value: waterFadeH },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uWarmTint;
        uniform float uMaxAlpha;
        uniform float uTerraceY;
        uniform float uWaterFadeH;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          if (!(uOpacity >= 0.004)) discard;
          // Feather smoothly upward off the Sky-Mirror plane so vertical cloud banks NEVER draw a knife-cut horizontal line across the water!
          float waterSoft = smoothstep(uTerraceY + 0.06, uTerraceY + max(uWaterFadeH, 0.35), vW.y);
          if (waterSoft <= 0.004) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c * vec2(0.96, 1.08), c * vec2(0.96, 1.08));
          float ovalBase = max(1.0 - smoothstep(0.02, 0.98, r2), 0.0);
          if (ovalBase <= 0.001) discard;
          // Deeply feathered edge falloff + soft top/bottom cloud fade (ZERO horizontal seam or oval border in the sky!)
          float vFeather = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.56, 0.98, vUv.y));
          float oval = pow(ovalBase, 2.05) * (0.35 + 0.65 * vFeather);
          if (!(oval >= 0.006)) discard;
          vec2 uv1 = vUv * vec2(1.08, 1.04) + vec2(uTime * 0.008, -uTime * 0.003);
          vec2 uv2 = vUv * vec2(1.42, 1.24) - vec2(uTime * 0.005, uTime * 0.002);
          float p1 = texture2D(uMap, fract(uv1)).r;
          float p2 = texture2D(uMap, fract(uv2)).r;
          float billow = smoothstep(0.14, 0.78, p1 * 0.65 + p2 * 0.35);
          // True linear-space Song twilight slate-indigo mist in entry & Recall (NEVER chalk-white sRGB blowout!) -> warm golden-apricot dawn silk clouds at sunrise!
          vec3 coolBelly = mix(uFogColor * 0.72, vec3(0.065, 0.105, 0.195), 0.48);
          vec3 warmBelly = mix(uFogColor * 0.78, vec3(0.46, 0.32, 0.28), 0.44);
          vec3 bellyCol = mix(coolBelly, warmBelly, clamp(uWarmTint, 0.0, 1.0));
          vec3 coolRim = mix(uFogColor * 0.94, vec3(0.18, 0.25, 0.38), 0.46);
          vec3 warmRim = mix(uFogColor * 1.02, vec3(0.96, 0.66, 0.32), 0.70);
          vec3 rimCol = mix(coolRim, warmRim, clamp(uWarmTint, 0.0, 1.0));
          vec3 col = mix(bellyCol, rimCol, smoothstep(0.20, 0.86, vUv.y));
          float a = clamp(oval * waterSoft * (0.42 + 0.58 * billow) * uOpacity, 0.0, uMaxAlpha);
          if (!(a >= 0.006)) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const hallCloudCurtains: HallCloudCurtain[] = [];
  const pedestalMistWisps: PedestalMistWisp[] = [];
  if (puffTexs.length > 0) {
    // 3 Lush Feathered Silk-Mist Cloud Banks honoring true 3-beat mystery choreography:
    // Beat 1 (Entry p=0.80..0.83): Thick billowing alpine mist shrouds the Golden Hall almost completely ("刚进入看不见的状态").
    // Beat 2 (Recall p=0.855..0.915): Upper bank half-lifts so a refined misty roof silhouette emerges while lower clouds cradle the terrace.
    // Beat 3 (Sunrise p=0.92..0.966): All 3 banks glide smoothly wide open, revealing 100% of the sculpted 24K bronze hall & Danbi!
    const curtainSpecs: ReadonlyArray<{
      readonly bx: number;
      readonly by: number;
      readonly bz: number;
      readonly w: number;
      readonly h: number;
      readonly side: number;
      readonly spread: number;
      readonly lift: number;
      readonly op: number;
      readonly maxAlpha: number;
      readonly texIdx: number;
      readonly tier: 'lower' | 'upper';
      readonly waterFadeH?: number;
    }> = [
      {
        bx: -5.4,
        by: TERRACE4_Y + 3.4,
        bz: -222.2,
        w: 32.0,
        h: 8.8,
        side: -1,
        spread: 21.0,
        lift: -0.4,
        op: 0.76,
        maxAlpha: 0.78,
        texIdx: 0,
        tier: 'lower',
        waterFadeH: 1.15,
      },
      {
        bx: 5.4,
        by: TERRACE4_Y + 3.5,
        bz: -222.8,
        w: 32.0,
        h: 8.8,
        side: 1,
        spread: 21.0,
        lift: -0.4,
        op: 0.76,
        maxAlpha: 0.78,
        texIdx: 1,
        tier: 'lower',
        waterFadeH: 1.15,
      },
      {
        bx: 0.0,
        by: TERRACE4_Y + 7.0,
        bz: -223.8,
        w: 42.0,
        h: 12.6,
        side: 0,
        spread: 0.0,
        lift: 10.5,
        op: 0.82,
        maxAlpha: 0.84,
        texIdx: 2,
        tier: 'upper',
      },
      // Mid-plaza flanking alpine mist ribbons softly embracing the left & right Hanbaiyu balustrades upon entry!
      {
        bx: -15.5,
        by: TERRACE4_Y + 2.3,
        bz: -206.5,
        w: 24.0,
        h: 6.4,
        side: -1,
        spread: 18.0,
        lift: 0.5,
        op: 0.54,
        maxAlpha: 0.52,
        texIdx: 3,
        tier: 'lower',
        waterFadeH: 1.55,
      },
      {
        bx: 15.5,
        by: TERRACE4_Y + 2.4,
        bz: -207.2,
        w: 24.0,
        h: 6.4,
        side: 1,
        spread: 18.0,
        lift: 0.5,
        op: 0.54,
        maxAlpha: 0.52,
        texIdx: 0,
        tier: 'lower',
        waterFadeH: 1.55,
      },
    ];
    for (const cs of curtainSpecs) {
      const tex = puffTexs[cs.texIdx % puffTexs.length];
      if (!tex) continue;
      const mat = makeHallCloudMat(tex, {
        warmTint: 0.16,
        maxAlpha: cs.maxAlpha,
        waterFadeH: cs.waterFadeH ?? 2.45,
      });
      registerPuffUniform?.(
        cs.texIdx,
        mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
      );
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h), mat);
      mesh.position.set(cs.bx, cs.by, cs.bz);
      mesh.renderOrder = 4;
      mesh.visible = false;
      root.add(mesh);
      hallCloudCurtains.push({ mesh, mat, ...cs });
    }

    // 2 Whisper-Soft Low Alpine Cloud Wisps cradling ONLY the outer Golden Hall terrace flanks (never blocking Danbi steps!)
    const wispSpecs = [
      { bx: -9.8, by: TERRACE4_Y + 0.78, bz: -233.6, w: 16.5, h: 4.0, phase: 0.4, texIdx: 3 },
      { bx: 9.8, by: TERRACE4_Y + 0.82, bz: -233.8, w: 16.5, h: 4.0, phase: 2.3, texIdx: 0 },
    ] as const;
    for (const ws of wispSpecs) {
      const tex = puffTexs[ws.texIdx % puffTexs.length];
      if (!tex) continue;
      const mat = makeHallCloudMat(tex, { warmTint: 0.28, maxAlpha: 0.36, waterFadeH: 1.15 });
      registerPuffUniform?.(
        ws.texIdx,
        mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
      );
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), mat);
      mesh.position.set(ws.bx, ws.by, ws.bz);
      mesh.renderOrder = 2;
      mesh.visible = false;
      root.add(mesh);
      pedestalMistWisps.push({ mesh, mat, bx: ws.bx, phase: ws.phase });
    }
  }

  const state: {
    loadStarted: boolean;
    loadAttempts: number;
    exhaustedUntil: number;
    retryTimer: ReturnType<typeof setTimeout> | null;
    isDisposed: boolean;
    has3D: boolean;
    model: THREE.Group | null;
    lampMat: THREE.MeshStandardMaterial | null;
    pbrMats: HallPbrMatEntry[];
  } = {
    loadStarted: false,
    loadAttempts: 0,
    exhaustedUntil: 0,
    retryTimer: null,
    isDisposed: false,
    has3D: false,
    model: null,
    lampMat: null,
    pbrMats: [],
  };

  function disposeObjectTree(obj: THREE.Object3D | null): void {
    if (!obj) return;
    obj.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        const stdMat = m as THREE.MeshStandardMaterial;
        for (const k of [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'emissiveMap',
        ] as const) {
          stdMat[k]?.dispose?.();
        }
        m.dispose?.();
      }
    });
  }

  function applyCloudVeilHook(
    m: THREE.MeshStandardMaterial,
    {
      isRock = false,
      isRoof = false,
      isBeasts = false,
      isBronze = false,
      isMarble = false,
      isSoffit = false,
      isLamp = false,
      keySuffix: _keySuffix = 'std',
    }: {
      readonly isRock?: boolean;
      readonly isRoof?: boolean;
      readonly isBeasts?: boolean;
      readonly isBronze?: boolean;
      readonly isMarble?: boolean;
      readonly isSoffit?: boolean;
      readonly isLamp?: boolean;
      readonly keySuffix?: string;
    } = {},
  ): void {
    void _keySuffix;
    // Role bitmask / enum packed into two lightweight uniforms so all 7 Golden Hall material roles share 1 compiled WebGLProgram!
    const roleId = isRoof
      ? isBeasts
        ? 2.0
        : 1.0
      : isBronze
        ? 3.0
        : isSoffit
          ? 4.0
          : isMarble
            ? 5.0
            : isRock
              ? 6.0
              : isLamp
                ? 7.0
                : 0.0;
    const uHallRole = { value: roleId };
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uHallTime = veilUniforms.uHallTime;
      shader.uniforms.uTerraceY = veilUniforms.uTerraceY;
      shader.uniforms.uHallMistCol = veilUniforms.uHallMistCol;
      shader.uniforms.uHallInspect = veilUniforms.uHallInspect;
      shader.uniforms.uRidgeLight = veilUniforms.uRidgeLight;
      shader.uniforms.uBodyLight = veilUniforms.uBodyLight;
      shader.uniforms.uEntryShroud = veilUniforms.uEntryShroud;
      shader.uniforms.uHallRole = uHallRole;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vHallWorldPos;\nvarying vec3 vHallWorldNormal;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vHallWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vHallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uHallTime;
           uniform float uTerraceY;
           uniform vec3 uHallMistCol;
           uniform float uHallInspect;
           uniform float uRidgeLight;
           uniform float uBodyLight;
           uniform float uEntryShroud;
           uniform float uHallRole;
           varying vec3 vHallWorldPos;
           varying vec3 vHallWorldNormal;`,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `float hRel = vHallWorldPos.y - uTerraceY;
           vec3 hN = normalize(vHallWorldNormal + vec3(0.0, 0.0001, 0.0));
           vec3 hV = normalize(cameraPosition - vHallWorldPos);
           float hNdv = clamp(abs(dot(hN, hV)), 0.0, 1.0);
           float hFres = pow(max(1.0 - hNdv, 0.0001), 2.8);
           bool roleRoof = (uHallRole > 0.5 && uHallRole < 2.5);
           bool roleBeasts = (uHallRole > 1.5 && uHallRole < 2.5);
           bool roleBronze = (uHallRole > 2.5 && uHallRole < 3.5);
           bool roleSoffit = (uHallRole > 3.5 && uHallRole < 4.5);
           bool roleMarble = (uHallRole > 4.5 && uHallRole < 5.5);
           bool roleRock = (uHallRole > 5.5 && uHallRole < 6.5);
           bool roleLamp = (uHallRole > 6.5);
           // Strict Shot A '屋脊初金': ONLY the upper main ridge, Chiwen & top roof crest (hRel > 7.2m) catch first burnished gold; lower eaves stay cool shadowed bronze!
           float ridgeBand = roleRoof ? smoothstep(7.2, 8.6, hRel) : 0.0;
           float eastGraze = 0.64 + 0.36 * (1.0 - smoothstep(-4.8, 4.2, vHallWorldPos.x));
           float dawnReveal = clamp(max(uHallInspect, max(uBodyLight, uRidgeLight * ridgeBand * eastGraze)), 0.0, 1.0);
           // Keep Marble unified in cool moonlit Hanbaiyu during Shot A (NEVER crush marble to dark charcoal!), while bronze & roof shift dramatically cool -> molten gold!
           vec3 coolShadow = roleMarble
             ? (gl_FragColor.rgb * vec3(0.84, 0.90, 1.00))
             : (roleRock ? vec3(0.004, 0.0025, 0.002) : (gl_FragColor.rgb * vec3(0.46, 0.56, 0.74)));
           gl_FragColor.rgb = mix(coolShadow, gl_FragColor.rgb, dawnReveal);
           vec3 doorPos = vec3(0.0, uTerraceY + 2.72, -231.5);
           vec3 dDoorV = vHallWorldPos - doorPos;
           float doorGlow = exp(-dot(dDoorV, dDoorV) * 1.95) * (1.0 - smoothstep(0.55, 1.15, abs(vHallWorldPos.x))) * (0.28 + 0.72 * uBodyLight);
           if (roleRoof) {
             float isZhenwuAlcove = roleBeasts ? (step(hRel, 4.6) * (1.0 - smoothstep(0.85, 1.35, abs(vHallWorldPos.x))) * (1.0 - smoothstep(-232.3, -231.1, vHallWorldPos.z))) : 0.0;
             float roofLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
             float valleyDepth = smoothstep(0.06, 0.48, roofLuma);
             float grazeAtten = smoothstep(0.14, 0.68, hNdv);
             vec3 deepBronzeVal = vec3(0.075, 0.042, 0.014);
             vec3 giltTint = roleBeasts ? vec3(0.98, 0.65, 0.20) : vec3(1.02, 0.68, 0.21);
             vec3 gilt24k = vec3(min(roofLuma, 0.62)) * giltTint;
             vec3 antiqueGold = mix(deepBronzeVal, gilt24k, 0.34 + 0.66 * valleyDepth);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, antiqueGold, (roleBeasts ? 0.84 : 0.80) * dawnReveal);
             vec3 lFront = normalize(vec3(-0.24, 0.52, 0.82));
             vec3 lTop   = normalize(vec3(0.0, 0.88, -0.48));
             vec3 hFront = normalize(lFront + hV);
             vec3 hTop   = normalize(lTop + hV);
             float frontSpec = pow(max(dot(hN, hFront), 0.0001), roleBeasts ? 8.5 : 9.5) * grazeAtten;
             float topSpec   = pow(max(dot(hN, hTop), 0.0001), 7.5) * smoothstep(0.10, 0.78, hN.y) * grazeAtten;
             float backRim   = pow(max(dot(hN, lTop) * 0.5 + 0.5, 0.0001), 2.0) * hFres * grazeAtten;
             float specCap   = min(frontSpec * (roleBeasts ? 0.14 : 0.12) + topSpec * (roleBeasts ? 0.16 : 0.14) + backRim * 0.10, 0.22);
             gl_FragColor.rgb += vec3(0.96, 0.62, 0.18) * specCap * dawnReveal * (1.0 - isZhenwuAlcove);
             float ridgeCrest = roleBeasts ? smoothstep(7.15, 8.65, hRel) : smoothstep(6.95, 8.80, hRel);
             float sunCatch = smoothstep(0.16, 0.90, dot(hN, normalize(vec3(-0.08, 0.88, 0.46))) * 0.5 + 0.5);
             float metalVar = 0.34 + 0.66 * smoothstep(0.06, 0.48, roofLuma);
             float firstGlint = ridgeCrest * sunCatch * metalVar * eastGraze * uRidgeLight * (1.0 - uBodyLight * 0.90) * (1.0 - uHallInspect);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.10, 0.84, 0.44) * (0.42 + 0.58 * sunCatch * metalVar), firstGlint * (roleBeasts ? 0.46 : 0.38));
             if (isZhenwuAlcove > 0.5) {
               float zFront = clamp(hN.z * 0.65 + 0.35, 0.0, 1.0);
               float zUp = clamp(hN.y * 0.5 + 0.5, 0.0, 1.0);
               vec3 zGold = mix(vec3(0.24, 0.11, 0.025), vec3(1.18, 0.68, 0.18), clamp(zFront * 0.68 + zUp * 0.32, 0.0, 1.0));
               zGold += vec3(0.72, 0.38, 0.09) * pow(max(zFront, 0.0001), 2.6) * (0.50 + 0.50 * uBodyLight);
               gl_FragColor.rgb = zGold * (0.58 + 0.62 * uBodyLight);
             }
             float ridgeCenterSun = exp(-(vHallWorldPos.x * vHallWorldPos.x) * 0.46) * smoothstep(7.55, 9.05, hRel) * uBodyLight * (1.0 - isZhenwuAlcove);
             gl_FragColor.rgb += vec3(0.18, 0.11, 0.03) * ridgeCenterSun;
             float roofLumIn = max(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001);
             float capKnee = roleBeasts ? 0.52 : 0.60;
             float roofLumOut = roofLumIn / (1.0 + max(roofLumIn - capKnee, 0.0) * (roleBeasts ? 1.85 : 1.70));
             gl_FragColor.rgb *= roofLumOut / roofLumIn;
           } else if (roleBronze) {
             float brLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
             float brGraze = smoothstep(0.18, 0.72, hNdv);
             vec3 warmBronze = mix(vec3(0.085, 0.056, 0.026), vec3(min(brLuma, 0.46)) * vec3(1.02, 0.70, 0.30), 0.34 + 0.66 * smoothstep(0.04, 0.40, brLuma));
             float sideBayShade = mix(0.95, 0.80, smoothstep(0.85, 1.75, abs(vHallWorldPos.x)));
             gl_FragColor.rgb = mix(gl_FragColor.rgb, warmBronze, 0.80 * dawnReveal + 0.34 * (1.0 - dawnReveal)) * sideBayShade;
             float frontFace = clamp(hN.z * 0.65 + 0.35, 0.0, 1.0);
             gl_FragColor.rgb += vec3(0.14, 0.092, 0.032) * (0.28 + 0.72 * frontFace) * (0.35 + 0.65 * min(brLuma, 0.48)) * brGraze * sideBayShade * dawnReveal;
             gl_FragColor.rgb += vec3(0.64, 0.38, 0.12) * hFres * brGraze * 0.055 * sideBayShade * dawnReveal;
             gl_FragColor.rgb += vec3(1.02, 0.46, 0.10) * doorGlow * 0.18;
             gl_FragColor.rgb = gl_FragColor.rgb / (vec3(1.0) + max(gl_FragColor.rgb - vec3(0.46), vec3(0.0)) * 2.5);
           } else if (roleSoffit) {
             float underCatch = clamp(-hN.y * 0.55 + 0.45, 0.0, 1.0);
             vec3 warmSoffitBase = mix(vec3(0.045, 0.032, 0.024), vec3(0.135, 0.072, 0.024), dawnReveal);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, warmSoffitBase, 0.86);
             gl_FragColor.rgb += vec3(0.24, 0.125, 0.035) * underCatch * dawnReveal;
           } else if (roleMarble) {
             float mLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
             vec3 hanbaiyuCool = mix(gl_FragColor.rgb, vec3(max(mLuma, 0.22)) * vec3(0.86, 0.91, 1.00), 0.52);
             vec3 hanbaiyuWarm = mix(gl_FragColor.rgb, vec3(max(mLuma, 0.24)) * vec3(1.02, 0.97, 0.90), 0.46);
             vec3 hanbaiyu = mix(hanbaiyuCool, hanbaiyuWarm, dawnReveal);
             float wetWaterlineAo = mix(0.72, 1.0, smoothstep(-0.04, 0.26, hRel));
             float rakingSun = clamp(dot(hN, normalize(vec3(-0.46, 0.58, 0.67))) * 0.5 + 0.5, 0.0, 1.0);
             gl_FragColor.rgb = hanbaiyu * wetWaterlineAo * mix(0.92 + 0.16 * rakingSun, 0.84 + 0.26 * rakingSun, dawnReveal);
             gl_FragColor.rgb += vec3(0.065, 0.044, 0.020) * rakingSun * dawnReveal;
             gl_FragColor.rgb += vec3(0.82, 0.42, 0.12) * doorGlow * 0.14;
           } else if (roleRock) {
             vec3 candlePt = vec3(0.0, uTerraceY + 2.45, -231.55);
             vec3 dC = vHallWorldPos - candlePt;
             float altarCandle = exp(-dot(dC, dC) * 1.15) * (0.35 + 0.65 * uBodyLight);
             gl_FragColor.rgb = vec3(0.0055, 0.0032, 0.0020) + vec3(0.095, 0.038, 0.008) * altarCandle;
           }
           if (!roleLamp) {
             float hallDist = length(cameraPosition - vHallWorldPos);
             float mistWisp = 0.5 + 0.5 * sin(vHallWorldPos.x * 0.28 - uHallTime * 0.34 + vHallWorldPos.y * 0.36);
             float lowPedestalBand = 1.0 - smoothstep(uTerraceY + 0.3, uTerraceY + 5.2, vHallWorldPos.y);
             float aerialHaze = roleRock
               ? ((1.0 - uBodyLight) * 0.42 * (1.0 - uHallInspect))
               : ((0.055 + 0.038 * lowPedestalBand) * (1.0 - uHallInspect));
             float bodyVeilBoost = (1.0 - dawnReveal) * (roleMarble ? (0.46 + 0.12 * lowPedestalBand) : (roleRock ? 0.50 : (0.40 + 0.10 * lowPedestalBand))) * (1.0 - uHallInspect);
             float entryMist = uEntryShroud * (0.80 + 0.08 * mistWisp) * (1.0 - uHallInspect);
             float farVeil = smoothstep(40.0, 74.0, hallDist) * (1.0 - uHallInspect * 0.96);
             float mistCap = mix(0.80, 0.90, uEntryShroud * (1.0 - uHallInspect));
             float totalMist = clamp(max(max(aerialHaze, entryMist), max(farVeil * (0.58 + 0.08 * mistWisp), bodyVeilBoost)), 0.0, mistCap);
             vec3 coolMistTone = mix(uHallMistCol * 0.80, vec3(0.095, 0.145, 0.255), 0.38);
             coolMistTone = mix(coolMistTone, uHallMistCol * 0.94, uEntryShroud * 0.72 * (1.0 - uHallInspect));
             vec3 dawnMistTone = mix(coolMistTone, vec3(0.78, 0.56, 0.36), 0.42 * uBodyLight);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, dawnMistTone * (0.95 + 0.06 * mistWisp), totalMist);
           }
           #include <tonemapping_fragment>`,
        );
    };
    m.customProgramCacheKey = () => 'tianzhu_golden_hall_veil_v14_unified';
  }

  function configureGoldenHallModel(model: THREE.Object3D): boolean {
    let validHall = false;
    state.pbrMats.length = 0;
    model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const isNamed = (target: string): boolean =>
        obj.name === target || obj.parent?.name === target;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (
        isNamed('GoldenHall_GildedRoof') ||
        mats.some((m) => Boolean(m?.name?.includes('GildedTiles')))
      ) {
        validHall = true;
      }
      const isHeroStruct =
        isNamed('GoldenHall_GildedRoof') ||
        isNamed('GoldenHall_GildedBeasts') ||
        isNamed('GoldenHall_DarkBronze') ||
        isNamed('GoldenHall_MarblePedestal');
      obj.castShadow = isHeroStruct;
      obj.receiveShadow = !isNamed('GoldenHall_EternalLamp');
      for (const m of mats) {
        if (!m || !(m instanceof THREE.MeshStandardMaterial)) continue;
        const mn = m.name || '';
        if (m.map) m.map.anisotropy = 4;
        let baseEnv = 0.36;
        let role: HallPbrMatEntry['role'] = 'body';
        if (mn.includes('GildedBeasts')) {
          baseEnv = 0.4;
          role = 'ridge';
          m.color.setHex(0xb4792c);
          m.metalness = 0.76;
          m.roughness = 0.46;
          applyCloudVeilHook(m, { isRoof: true, isBeasts: true, keySuffix: 'beasts' });
        } else if (mn.includes('GildedTiles')) {
          baseEnv = 0.48;
          role = 'ridge';
          m.color.setHex(0xc99644);
          m.metalness = 0.72;
          m.roughness = 0.48;
          applyCloudVeilHook(m, { isRoof: true, keySuffix: 'tiles' });
        } else if (mn.includes('EaveSoffit')) {
          // Warm dark antique roasted-bronze eave soffit (contrasts crisply with satin 24K gilded eaves — ZERO olive-green!)
          baseEnv = 0.05;
          role = 'soffit';
          m.color.setHex(0x361e0e);
          m.metalness = 0.22;
          m.roughness = 0.86;
          applyCloudVeilHook(m, { isSoffit: true, keySuffix: 'soffit' });
        } else if (mn.includes('DarkBronze')) {
          baseEnv = 0.28;
          m.color.setHex(0xa67e4a);
          m.metalness = 0.54;
          m.roughness = 0.68;
          applyCloudVeilHook(m, { isBronze: true, keySuffix: 'bronze' });
        } else if (mn.includes('Marble')) {
          baseEnv = 0.38;
          m.color.setHex(0xdcd7ce);
          m.roughness = 0.8;
          m.metalness = 0.02;
          applyCloudVeilHook(m, { isMarble: true, keySuffix: 'marble' });
        } else if (mn.includes('EternalLamp')) {
          baseEnv = 0.04;
          m.color.setHex(0xf29428);
          m.emissive.setHex(0xc85408);
          m.emissiveIntensity = 1.25;
          state.lampMat = m;
          applyCloudVeilHook(m, { isLamp: true, keySuffix: 'lamp' });
        } else if (mn.includes('SummitRock')) {
          baseEnv = 0.0;
          m.color.setHex(0x0a0604);
          m.roughness = 0.98;
          m.metalness = 0.0;
          applyCloudVeilHook(m, { isRock: true, keySuffix: 'rock' });
        } else {
          applyCloudVeilHook(m, { keySuffix: 'other' });
        }
        // Custom linear mist hook owns distance/aerial haze cleanly -> disable Three.js sRGB double-fogging
        m.fog = false;
        m.envMapIntensity = baseEnv;
        state.pbrMats.push({ mat: m, baseEnv, role });
        m.needsUpdate = true;
      }
    });
    return validHall;
  }

  function scheduleHallRetry(): void {
    if (state.isDisposed || state.has3D) return;
    if (state.loadAttempts >= MAX_HALL_LOAD_ATTEMPTS) {
      // Exhausted this cycle: unlatch so a later update() trigger can start
      // a fresh cycle after the cooldown instead of latching 2D fallback
      // for the whole session on one transient network failure.
      state.loadStarted = false;
      state.loadAttempts = 0;
      state.exhaustedUntil = Date.now() + HALL_EXHAUSTED_COOLDOWN_MS;
      return;
    }
    const delayMs = HALL_RETRY_BASE_DELAY_MS * state.loadAttempts;
    state.retryTimer = setTimeout(() => {
      state.retryTimer = null;
      if (state.isDisposed || state.has3D) return;
      startHallLoad();
    }, delayMs);
  }

  function startHallLoad(): void {
    state.loadAttempts += 1;
    const loader = createWudangGltfLoader();
    loader.load(
      '/models/tianzhu_golden_hall.glb?v=2',
      (gltf) => {
        if (!gltf || !gltf.scene) {
          onFallbackNeeded?.();
          scheduleHallRetry();
          return;
        }
        if (state.isDisposed) {
          disposeObjectTree(gltf.scene);
          return;
        }
        if (!configureGoldenHallModel(gltf.scene)) {
          disposeObjectTree(gltf.scene);
          onFallbackNeeded?.();
          scheduleHallRetry();
          return;
        }
        hall3DRoot.add(gltf.scene);
        const parentMask = hall3DRoot.layers.mask;
        gltf.scene.traverse((obj) => {
          if (obj.userData?.alwaysExcludeReflection) return;
          obj.layers.mask = parentMask;
        });
        hall3DRoot.updateMatrixWorld(true);
        freezeStaticSubtree(gltf.scene);
        state.model = gltf.scene;
        state.has3D = true;
        state.loadAttempts = 0;
        state.exhaustedUntil = 0;
        hitMesh3D.visible = true;
        if (centerHeroHit) centerHeroHit.visible = false;
        if (centerHeroPanel?.mesh) centerHeroPanel.mesh.visible = false;
        notifySanctuaryWarmup(gltf.scene);
      },
      undefined,
      () => {
        // Keep 2D fallback armed while bounded retry runs
        onFallbackNeeded?.();
        scheduleHallRetry();
      },
    );
  }

  function ensureLoaded(): void {
    if (state.loadStarted || state.isDisposed || state.has3D) return;
    if (Date.now() < state.exhaustedUntil) return;
    state.loadStarted = true;
    startHallLoad();
  }

  function setFog(color?: THREE.Color | null): void {
    if (!color || !color.isColor) return;
    veilUniforms.uHallMistCol.value.copy(color);
    for (const c of hallCloudCurtains) (c.mat.uniforms.uFogColor!.value as THREE.Color).copy(color);
    for (const w of pedestalMistWisps) (w.mat.uniforms.uFogColor!.value as THREE.Color).copy(color);
  }

  function setFarHidden(): void {
    hall3DRoot.visible = false;
    summitBounceLight.intensity = 0.0;
    for (const c of hallCloudCurtains) c.mesh.visible = false;
    for (const w of pedestalMistWisps) w.mesh.visible = false;
  }

  function update({
    t,
    dt,
    camZ,
    summitMix = 0,
    currentP = 0,
    inspectKind = null,
    dawn = null,
    lowTier = false,
    reducedMotion = false,
  }: SummitGoldenHallUpdateOptions): void {
    const isInspecting = inspectKind === 'golden_hall';
    // Pre-fetch silently starting in Act 2 (p >= 0.36) so the 3D hall is 100% compiled BEFORE Act 4 (zero mid-walk swap!)
    if (!state.loadStarted && (currentP >= 0.36 || camZ < -72.0 || isInspecting)) {
      ensureLoaded();
    }
    // Weak-network safeguard: if climber reaches summit while 3D GLB is still downloading, arm 2D fallback until GLB arrives
    if (!state.has3D && state.loadStarted && (currentP >= 0.8 || camZ < -182.0 || isInspecting)) {
      onFallbackNeeded?.();
    }

    const driftScale = reducedMotion ? 0.0 : 1.0;
    veilUniforms.uHallTime.value = reducedMotion ? 0.0 : t;
    veilUniforms.uHallInspect.value = reducedMotion
      ? isInspecting
        ? 1.0
        : 0.0
      : THREE.MathUtils.damp(veilUniforms.uHallInspect.value, isInspecting ? 1.0 : 0.0, 5.0, dt);
    const insp = veilUniforms.uHallInspect.value;
    // Honor native summit-dawn staggered cloud-curtain choreography:
    // Stage 1 (p=0.818..0.855): upper curtain half-lifts -> 屋脊初金 pierces cool silver mist while lower silk-clouds cradle terrace flanks!
    // Stage 2 (p=0.92..0.966): lower & upper curtains glide wide open -> molten sunrise bathes 100% of the sculpted bronze hall & Danbi!
    const sunriseSurge = THREE.MathUtils.smoothstep(currentP, 0.918, 0.958);
    const rimWarm = Math.max(
      dawn ? dawn.cloudRimMix : THREE.MathUtils.smoothstep(summitMix, 0.1, 0.55),
      sunriseSurge,
    );
    const baseUpper = Math.max(
      dawn ? dawn.curtainUpperOpen : THREE.MathUtils.smoothstep(-camZ, 174.0, 192.0),
      sunriseSurge,
    );
    const baseLower = Math.max(
      dawn ? dawn.curtainLowerOpen : THREE.MathUtils.smoothstep(-camZ, 178.0, 196.0),
      sunriseSurge,
    );
    const baseRidge = Math.max(
      dawn ? dawn.ridgeGlintMix : THREE.MathUtils.smoothstep(summitMix, 0.22, 0.72),
      THREE.MathUtils.smoothstep(currentP, 0.814, 0.852) * 0.54 + sunriseSurge * 0.46,
    );
    const baseBody = Math.max(
      dawn ? dawn.hallBodyMix : THREE.MathUtils.smoothstep(summitMix, 0.35, 0.88),
      sunriseSurge,
    );
    const upperOpen = THREE.MathUtils.lerp(baseUpper, 1.0, insp);
    const lowerOpen = THREE.MathUtils.lerp(baseLower, 1.0, insp);
    const ridgeLight = THREE.MathUtils.lerp(baseRidge, 1.0, insp);
    const bodyLight = THREE.MathUtils.lerp(baseBody, 1.0, insp);
    // Deep entry shroud right upon exiting Santianmen (p < 0.84 -> Golden Hall concealed inside alpine cloud-sea!)
    const entryShroud = (1.0 - THREE.MathUtils.smoothstep(currentP, 0.816, 0.858)) * (1.0 - insp);
    veilUniforms.uRidgeLight.value = ridgeLight;
    veilUniforms.uBodyLight.value = bodyLight;
    veilUniforms.uEntryShroud.value = entryShroud;
    // Dissolve the dark '金殿' calligraphy plaque gently during misty entry & Recall (zero dark sticker!) -> crisp on Sunrise & Inspect
    const plaqueOp = THREE.MathUtils.smoothstep(Math.max(bodyLight, insp), 0.12, 0.72);
    plaqueMat.opacity = plaqueOp;
    plaqueMesh.visible = plaqueOp > 0.01;

    // Staggered parting cloud curtains: translucent cool silk-mist veils terrace flanks in twilight, then glides open at sunrise!
    const approachFade = THREE.MathUtils.smoothstep(-camZ, 152.0, 168.0);
    for (const c of hallCloudCurtains) {
      const openVal = c.tier === 'upper' ? upperOpen : lowerOpen;
      const curtainAlpha = (1.0 - openVal) * approachFade;
      const vis = curtainAlpha > 0.008 && camZ < -148.0;
      c.mesh.visible = vis;
      if (!vis) continue;
      c.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      c.mat.uniforms.uOpacity!.value = c.op * curtainAlpha;
      c.mat.uniforms.uWarmTint!.value = 0.08 + 0.82 * bodyLight + 0.12 * rimWarm;
      c.mesh.position.x =
        c.bx + c.side * openVal * c.spread + Math.sin(t * 0.22 + c.bz) * 0.55 * driftScale;
      c.mesh.position.y = c.by + openVal * c.lift + Math.cos(t * 0.18 + c.bz) * 0.16 * driftScale;
    }

    // Whisper-soft low alpine mist wisps cradling outer terrace flanks across BOTH twilight & golden sunrise (skipped on saver tier)
    const wispApproach = THREE.MathUtils.smoothstep(-camZ, 174.0, 188.0);
    const wispVis = lowTier
      ? 0.0
      : Math.max(wispApproach * 0.72, THREE.MathUtils.smoothstep(bodyLight, 0.12, 0.82)) *
        (1.0 - veilUniforms.uHallInspect.value * 0.72);
    for (const w of pedestalMistWisps) {
      const vis = wispVis > 0.01 && camZ < -160.0;
      w.mesh.visible = vis;
      if (!vis) continue;
      w.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      w.mat.uniforms.uOpacity!.value = 0.34 * wispVis;
      w.mat.uniforms.uWarmTint!.value = 0.12 + 0.78 * bodyLight;
      w.mesh.position.x = w.bx + Math.sin(t * 0.16 + w.phase) * 0.95 * driftScale;
    }

    if (state.has3D) {
      const inRange = camZ < -104.0 || isInspecting;
      hall3DRoot.visible = inRange;
      hitMesh3D.visible = inRange && (camZ < -186.0 || isInspecting);

      // Role-separated radiance bloom: roof tiles & beasts catch first dawn glint,
      // while bronze walls, marble pedestal & bounce fill glow warmly across Shot A & Shot B
      const ridgeEnvRamp = THREE.MathUtils.lerp(
        0.3 + 0.46 * ridgeLight + 0.24 * bodyLight,
        1.0,
        insp,
      );
      const bodyEnvRamp = THREE.MathUtils.lerp(
        0.28 + 0.18 * ridgeLight + 0.54 * bodyLight,
        1.0,
        insp,
      );
      for (const entry of state.pbrMats) {
        const ramp =
          entry.role === 'ridge'
            ? ridgeEnvRamp
            : entry.role === 'soffit'
              ? 0.5 + 0.5 * bodyLight
              : bodyEnvRamp;
        entry.mat.envMapIntensity = entry.baseEnv * ramp;
      }

      const lampFlick = reducedMotion
        ? 1.0
        : 1.0 + 0.14 * Math.sin(t * 2.8) * Math.cos(t * 1.7 + 0.4);
      if (state.lampMat) {
        state.lampMat.emissiveIntensity =
          (1.65 + (isInspecting ? 0.45 : 0.0)) * lampFlick * (0.35 + 0.65 * bodyLight);
      }
      const glowVis = bodyLight > 0.005;
      lampHaloMesh.visible = glowVis;
      doorSpillMesh.visible = glowVis;
      if (glowVis) {
        lampHaloMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
        lampHaloMat.uniforms.uStrength!.value = bodyLight * (isInspecting ? 1.15 : 0.96);
        doorSpillMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
        doorSpillMat.uniforms.uStrength!.value = bodyLight * (isInspecting ? 0.95 : 0.85);
      }

      const bounceActive = camZ < -160.0 || isInspecting;
      const bounceStr = Math.max(bodyLight * 0.88 + ridgeLight * 0.12, isInspecting ? 1.0 : 0.0);
      summitBounceLight.intensity = bounceActive ? bounceStr * (isInspecting ? 1.45 : 1.18) : 0.0;
    } else if (centerHeroPanel?.mat?.uniforms?.uOpacity) {
      const fbVis = centerHeroPanel.loaded
        ? THREE.MathUtils.smoothstep(Math.max(ridgeLight, bodyLight), 0.04, 0.85) * 0.96
        : 0.0;
      centerHeroPanel.mat.uniforms.uOpacity.value = fbVis;
      if (centerHeroHit) {
        centerHeroHit.visible = Boolean(
          centerHeroPanel.mesh?.visible && fbVis > 0.25 && (camZ < -186.0 || isInspecting),
        );
      }
    }
  }

  function dispose(): void {
    if (state.isDisposed) return;
    state.isDisposed = true;
    if (state.retryTimer) {
      clearTimeout(state.retryTimer);
      state.retryTimer = null;
    }
    disposeObjectTree(state.model);
    state.model = null;
    state.pbrMats.length = 0;
    plaqueMesh.geometry.dispose();
    plaqueMat.dispose();
    plaqueTex.dispose();
    lampHaloMesh.geometry.dispose();
    lampHaloMat.dispose();
    doorSpillMesh.geometry.dispose();
    doorSpillMat.dispose();
    hitMesh3D.geometry.dispose();
    (hitMesh3D.material as THREE.Material).dispose();
    hall3DRoot.parent?.remove(hall3DRoot);
    summitBounceLight.parent?.remove(summitBounceLight);
    bounceTarget.parent?.remove(bounceTarget);
    for (const c of hallCloudCurtains) {
      c.mesh.parent?.remove(c.mesh);
      c.mesh.geometry?.dispose?.();
      c.mat.dispose();
    }
    for (const w of pedestalMistWisps) {
      w.mesh.parent?.remove(w.mesh);
      w.mesh.geometry?.dispose?.();
      w.mat.dispose();
    }
  }

  return {
    hall3DRoot,
    hallAnchor,
    hitMesh3D,
    summitBounceLight,
    has3D: () => state.has3D,
    ensureLoaded,
    setFarHidden,
    setFog,
    update,
    dispose,
  };
}
