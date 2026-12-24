import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TERRACE3_Y } from '../../../topography';
import { loadCachedSanctuaryGltf, notifySanctuaryWarmup } from '../craft/asset-cache';
import {
  createFeishuSharedAnimUniforms,
  createFeishuVelvetMaterial,
  patchFeishuDetailMaterial,
  type FeishuSharedAnimUniforms,
} from './ip-shaders';

/**
 * Act 3 Nanyan Living Flying Squirrel Ecosystem (南岩小飞鼠 · 红白鼯鼠 · 栖松漫步与灵鼯掠云)
 * 4-slot lively 8-state ecological state machine (+ brief HIDDEN_REST between far canyon sorties):
 *   PERCH_IDLE (head-tilt & camera gaze) <-> REST_NAP (curled-tail nap + proximity wake)
 *   <-> GROUND_WALK (stop-sniff-scurry along sculpted pine bough & 20.8m cliff slate parapet)
 *   <-> SHORT_HOP (agile pine <-> parapet-post wing-assisted hop)
 *   <-> LEAP_LAUNCH -> THERMAL_GLIDE -> CLOUD_DIVE -> PERCH_LAND (full flare landing, zero teleport!)
 *   + HERO_INSPECT_GREET (10.6s close-up pine-bough head-tilt greeting, scurry, hover & cozy landing)
 * All body/wing/tail/robe/charm/eye meshes share one unified GPU articulation field.
 */

/** Bounded retries after a transient GLB failure before cooling down for this cycle. */
const MAX_FEISHU_LOAD_ATTEMPTS = 3;
const FEISHU_RETRY_BASE_DELAY_MS = 5000;
const FEISHU_EXHAUSTED_COOLDOWN_MS = 30_000;

interface FeishuLoadState {
  pending: boolean;
  done: boolean;
  attempts: number;
  exhaustedUntil: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
  readonly restart: () => void;
}

export type FeishuSlotState =
  | 'PERCH_IDLE'
  | 'REST_NAP'
  | 'GROUND_WALK'
  | 'SHORT_HOP'
  | 'LEAP_LAUNCH'
  | 'THERMAL_GLIDE'
  | 'CLOUD_DIVE'
  | 'PERCH_LAND'
  | 'HIDDEN_REST';

export type FeishuZone = 'pine' | 'parapet_s' | 'post_s' | 'parapet_n' | 'post_n';

export type FeishuFoleyHandler = (
  type: 'feishu_chirp' | 'feishu_whoosh',
  opts?: { readonly pan?: number; readonly intensity?: number },
) => void;

export interface BuildNanyanFeishuOptions {
  readonly scene?: THREE.Scene | null;
  readonly root: THREE.Object3D;
  readonly interactables: THREE.Object3D[];
  readonly fogAct1: THREE.Color;
  readonly deferredGltfLoader: GLTFLoader;
  readonly isDisposedFn: () => boolean;
  readonly markUnlocked: (id: 'feishu_nanyan') => boolean;
  readonly onPlayFoley?: FeishuFoleyHandler | null;
}

export interface FeishuDetailMaterials {
  readonly eye: THREE.MeshStandardMaterial;
  readonly catchlight: THREE.MeshBasicMaterial;
  readonly nose: THREE.MeshStandardMaterial;
  readonly cord: THREE.MeshStandardMaterial;
  readonly robe: THREE.MeshStandardMaterial;
  readonly gold: THREE.MeshStandardMaterial;
  readonly all: readonly THREE.Material[];
}

export interface FeishuGliderTrail {
  readonly mesh: THREE.Mesh;
  readonly geo: THREE.BufferGeometry;
  readonly mat: THREE.ShaderMaterial;
}

export interface FeishuContactShadow {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
}

interface FeishuRouteTemplate {
  readonly speedBase: number;
  readonly crossPool: boolean;
  readonly returnLoop?: boolean;
  readonly points: readonly (readonly [number, number, number])[];
}

interface FeishuPoseTarget {
  perch?: number;
  rest?: number;
  walk?: number;
  shake?: number;
  crouch?: number;
  flap?: number;
  bank?: number;
  lift?: number;
  speed?: number;
  pitchOff?: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  blink?: number;
  rPerch?: number;
  rRest?: number;
  rWalk?: number;
  rHead?: number;
  rBlink?: number;
}

export interface FeishuFlockEntry {
  readonly idx: number;
  readonly isResident: boolean;
  curve: THREE.CatmullRomCurve3;
  tpl: FeishuRouteTemplate;
  routeIdx: number;
  readonly grp: THREE.Group;
  readonly modelSlot: THREE.Group;
  readonly glideSlot: THREE.Group;
  readonly groundSlot: THREE.Group;
  readonly animUniforms: FeishuSharedAnimUniforms;
  readonly groundAnimUniforms: FeishuSharedAnimUniforms;
  readonly furMats: readonly THREE.ShaderMaterial[];
  readonly groundFurMats: readonly THREE.ShaderMaterial[];
  readonly detailMats: FeishuDetailMaterials;
  readonly groundDetailMats: FeishuDetailMaterials;
  useGroundModel: boolean;
  groundBlend: number;
  readonly hit: THREE.Mesh;
  readonly trail: FeishuGliderTrail;
  readonly contactShadow: FeishuContactShadow;
  readonly history: THREE.Vector3[];
  trailAccum: number;
  trailOpacity: number;
  shadowSurfaceY: number;
  shadowActive: boolean;
  scale: number;
  speed: number;
  u: number;
  state: FeishuSlotState;
  zone: FeishuZone;
  zoneU: number;
  walkTargetU: number;
  walkPauseT: number;
  walkSpeed: number;
  napElapsed: number;
  wakeShakeT: number;
  idleCycles: number;
  readonly hopFrom: THREE.Vector3;
  readonly hopTo: THREE.Vector3;
  hopDestZone: FeishuZone;
  hopDestU: number;
  hopT: number;
  hopDur: number;
  hopArcH: number;
  landCurve: THREE.CatmullRomCurve3 | null;
  landT: number;
  landDur: number;
  landZone: FeishuZone;
  landU: number;
  timer: number;
  launchT: number;
  readonly launchStart: THREE.Vector3;
  tiltDir: number;
  readonly tiltSeed: number;
  curBank: number;
  curLift: number;
  curSpeedBias: number;
  curPitchOffset: number;
  curPerch: number;
  curRest: number;
  curWalkPhase: number;
  curWalkAmp: number;
  curShake: number;
  curFlap: number;
  curCrouch: number;
  curHeadYaw: number;
  curHeadPitch: number;
  curHeadRoll: number;
  curBlink: number;
  readonly curPos: THREE.Vector3;
  readonly nextPos: THREE.Vector3;
  readonly smoothLookDir: THREE.Vector3;
  readonly sepOffset: THREE.Vector3;
  initialized: boolean;
  nearPassSfxPlayed: boolean;
  chirpPlayed: boolean;
  op: number;
  showTrail: boolean;
}

export interface NanyanFeishuEcosystem {
  readonly feishuGroup: THREE.Group;
  readonly feishuFlock: readonly FeishuFlockEntry[];
  readonly feishuHit: THREE.Mesh;
  readonly FEISHU_PERCH_POS: THREE.Vector3;
  triggerFeishuGlide(): void;
  updateFeishu(
    t: number,
    dt: number,
    gateActive: boolean,
    currentP: number,
    camera: THREE.Camera,
    curFog: THREE.Color | null | undefined,
    inspectKind: string | null | undefined,
  ): void;
  dispose(): void;
}

export function buildNanyanFeishuEcosystem({
  scene = null,
  root,
  interactables,
  fogAct1,
  deferredGltfLoader,
  isDisposedFn,
  markUnlocked,
  onPlayFoley = null,
}: BuildNanyanFeishuOptions): NanyanFeishuEcosystem {
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuFlock';
  root.add(feishuRoot);

  const resolveHostScene = (): THREE.Scene | null => {
    if (scene) return scene;
    let cur: THREE.Object3D | null = root;
    while (cur) {
      if (cur instanceof THREE.Scene) return cur;
      cur = cur.parent;
    }
    return null;
  };

  // Sculpted pine bough saddle & cliffside slate parapet surface-top landmarks (matched to decoded Nanyan_Pine_Bark & act3-nanyan.ts coping top!)
  const FEISHU_PERCH_POS = new THREE.Vector3(-7.65, TERRACE3_Y + 2.025, -135.75);
  // Oriented ~15° off pine branch axis (+0.60, 0, -0.09) toward viewer so all 4 paws sit solidly on bark; head gazes toward viewer via curHeadYaw
  const FEISHU_PERCH_LOOK = new THREE.Vector3(-3.68, TERRACE3_Y + 2.025, -135.3);
  const PINE_BOUGH_CURVE = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-7.5, TERRACE3_Y + 1.982, -135.77),
    new THREE.Vector3(-7.65, TERRACE3_Y + 2.025, -135.75),
    new THREE.Vector3(-7.92, TERRACE3_Y + 2.024, -135.71),
  ]);
  const PARAPET_S_POST_TOP = new THREE.Vector3(-5.5, TERRACE3_Y + 1.04, -133.0);
  const PARAPET_N_POST_TOP = new THREE.Vector3(-5.5, TERRACE3_Y + 1.04, -155.0);
  // Leave >= 1.18m tail clearance from stone posts (-133.0 / -142.0 & -147.2 / -155.0) so 0.96m tail never clips masonry!
  const PARAPET_S_Z: readonly [number, number] = [-134.35, -140.55];
  const PARAPET_N_Z: readonly [number, number] = [-148.55, -153.65];
  // Exact top surface of Act 3 dressed stone parapet coping (center TERRACE3_Y + 0.66, height 0.07 -> top = +0.695)
  const PARAPET_TOP_Y = TERRACE3_Y + 0.695;
  const GROUNDED_STATES = new Set<FeishuSlotState>([
    'PERCH_IDLE',
    'REST_NAP',
    'GROUND_WALK',
    'SHORT_HOP',
    'LEAP_LAUNCH',
    'PERCH_LAND',
  ]);

  function createFeishuDetailMats(sharedU: FeishuSharedAnimUniforms): FeishuDetailMaterials {
    // Keep transparent: true permanently with dynamic depthWrite so mid-flight fades NEVER trigger WebGL shader re-init!
    // Use MeshStandardMaterial across eye & robe so all 5 PBR detail materials share 1 WebGLProgram with zero Physical clearcoat/sheen compile stalls!
    const eye = patchFeishuDetailMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        roughness: 0.05,
        metalness: 0.08,
        envMapIntensity: 0.95,
      }),
      sharedU,
      3.5,
    );
    const catchlight = patchFeishuDetailMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xfffcf5,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        fog: true,
      }),
      sharedU,
      3.5,
    );
    // detailKind = 3.25 so Nose_And_Whiskers tracks head yaw/pitch/roll while Daoist_Robe & Charm (3.0) stay locked to torso!
    const nose = patchFeishuDetailMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        roughness: 0.34,
        metalness: 0.0,
      }),
      sharedU,
      3.25,
    );
    const cord = patchFeishuDetailMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        roughness: 0.56,
        metalness: 0.04,
      }),
      sharedU,
      3.0,
    );
    const robe = patchFeishuDetailMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        roughness: 0.54,
        metalness: 0.04,
        envMapIntensity: 0.42,
      }),
      sharedU,
      3.0,
    );
    const gold = patchFeishuDetailMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
        roughness: 0.18,
        metalness: 0.9,
        emissive: new THREE.Color(0x4a320c),
        emissiveIntensity: 0.34,
      }),
      sharedU,
      3.0,
    );
    return {
      eye,
      catchlight,
      nose,
      cord,
      robe,
      gold,
      all: [eye, catchlight, nose, cord, robe, gold],
    };
  }

  const TRAIL_SEGS = 22;
  const TRAIL_SAMPLE_DT = 1.0 / 45.0; // Frame-rate independent ribbon history cadence (45 Hz)
  const SWAP_ELEVATION_M = 0.24; // Minimum clearance above bark/stone before showing spread-wing glider
  const MODEL_CROSSFADE_SEC = 0.06;

  function createGliderTrail(): FeishuGliderTrail {
    const pos = new Float32Array((TRAIL_SEGS + 1) * 6);
    const uvs = new Float32Array((TRAIL_SEGS + 1) * 4);
    const idx: number[] = [];
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      const u = i / TRAIL_SEGS;
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < TRAIL_SEGS) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uOpacity: { value: 0.0 },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.0042 },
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
        uniform float uOpacity;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          float across = sin(vUv.y * 3.14159);
          float along = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.22, 1.0, vUv.x));
          float a = across * across * along * uOpacity * 0.44;
          if (a < 0.004) discard;
          vec3 baseCol = mix(vec3(0.88, 0.92, 0.96), vec3(0.98, 0.90, 0.74), 1.0 - vUv.x);
          float dist = length(cameraPosition - vWorldPos);
          float fd = uFogDensity * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.92);
          vec3 col = mix(baseCol, uFogColor, fogF);
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    feishuRoot.add(mesh);
    return { mesh, geo, mat };
  }

  // Dynamic 0.32m × 0.56m soft radial contact-shadow decal grounding each squirrel on parapet/pine bark
  const contactShadowGeo = new THREE.PlaneGeometry(0.32, 0.56);
  contactShadowGeo.rotateX(-Math.PI * 0.5);

  function createContactShadow(): FeishuContactShadow {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uOpacity: { value: 0.0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.0042 },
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
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          if (uOpacity < 0.005) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c, c);
          if (r2 > 1.0) discard;
          float radial = exp(-r2 * 3.1) * (1.0 - smoothstep(0.55, 1.0, r2));
          float a = radial * uOpacity * 0.68;
          if (a < 0.006) discard;
          float dist = length(cameraPosition - vWorldPos);
          float fd = uFogDensity * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.92);
          vec3 col = mix(vec3(0.025, 0.03, 0.028), uFogColor, fogF);
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(contactShadowGeo, mat);
    mesh.renderOrder = 1;
    mesh.visible = false;
    feishuRoot.add(mesh);
    return { mesh, mat };
  }

  // 6 Collision-Proof Aerodynamic Routes: strictly on the open camera-facing side of all left canyon cliff planes
  // (Cliff_L1 at -15.2/-148.5 rotY=0.56, Peak_L2, Cliff_L3), Dragon Shrine, Pine canopy & right gallery wall!
  const FEISHU_ROUTE_TEMPLATES: readonly FeishuRouteTemplate[] = [
    {
      speedBase: 0.092,
      crossPool: false,
      returnLoop: true,
      points: [
        [-8.6, TERRACE3_Y + 4.15, -133.0],
        [-13.0, TERRACE3_Y + 4.55, -126.8],
        [-17.8, TERRACE3_Y + 4.85, -132.4],
        [-14.8, TERRACE3_Y + 4.35, -140.4],
        [-10.4, TERRACE3_Y + 4.15, -138.2],
      ],
    },
    {
      speedBase: 0.086,
      crossPool: false,
      points: [
        [-21.5, TERRACE3_Y + 6.4, -109.5],
        [-13.8, TERRACE3_Y + 4.6, -122.5],
        [-11.2, TERRACE3_Y + 4.3, -134.5],
        [-13.2, TERRACE3_Y + 5.0, -142.2],
        [-21.0, TERRACE3_Y + 5.8, -136.5],
      ],
    },
    {
      speedBase: 0.096,
      crossPool: false,
      points: [
        [-21.2, TERRACE3_Y + 5.6, -136.2],
        [-13.4, TERRACE3_Y + 4.4, -142.0],
        [-11.0, TERRACE3_Y + 4.2, -133.4],
        [-13.2, TERRACE3_Y + 4.3, -122.0],
        [-22.0, TERRACE3_Y + 3.5, -110.5],
      ],
    },
    {
      speedBase: 0.102,
      crossPool: true,
      points: [
        [-19.5, TERRACE3_Y + 6.2, -135.5],
        [-9.4, TERRACE3_Y + 5.1, -134.8],
        [0.8, TERRACE3_Y + 4.6, -130.8],
        [-8.0, TERRACE3_Y + 4.9, -125.5],
        [-20.5, TERRACE3_Y + 3.8, -116.0],
      ],
    },
    {
      speedBase: 0.082,
      crossPool: false,
      points: [
        [-21.5, TERRACE3_Y + 8.0, -113.0],
        [-14.2, TERRACE3_Y + 6.5, -127.0],
        [-11.6, TERRACE3_Y + 6.0, -139.5],
        [-15.0, TERRACE3_Y + 6.6, -141.2],
        [-22.0, TERRACE3_Y + 7.2, -133.8],
      ],
    },
    {
      speedBase: 0.094,
      crossPool: false,
      returnLoop: true,
      points: [
        [-6.0, TERRACE3_Y + 3.1, -152.2],
        [-8.8, TERRACE3_Y + 5.8, -145.5],
        [-13.2, TERRACE3_Y + 5.4, -137.8],
        [-9.4, TERRACE3_Y + 5.7, -145.2],
        [-6.1, TERRACE3_Y + 3.2, -151.6],
      ],
    },
  ];

  // Strict 3D obstacle clearance: clears left canyon 2D cliff cutouts (Cliff_L1/L2/L3), Pine canopy,
  // Dragon Shrine roof, Parapet posts, Lanterns, Cinnabar Wall & Heaven Gate!
  const CLIFF_L1_NX = Math.sin(0.56);
  const CLIFF_L1_NZ = Math.cos(0.56);

  function enforceNanyanClearance(v: THREE.Vector3, isCrossPool = false): THREE.Vector3 {
    if (v.x > 2.3) v.x = 2.3;
    // Keep gliders strictly on the camera-facing front side of Cliff_L1 (-15.2, -148.5, rotY=0.56, clipRightX=-6.85),
    // which simultaneously clears Peak_L2 & Cliff_L3 behind it while keeping the open x in [-6.4, -5.5] post_n corridor clear!
    if (v.x < -6.45) {
      const lz = (v.x + 15.2) * CLIFF_L1_NX + (v.z + 148.5) * CLIFF_L1_NZ;
      const minLz = 2.4;
      if (lz < minLz) {
        const push = minLz - lz;
        v.x += CLIFF_L1_NX * push * 0.45;
        v.z += CLIFF_L1_NZ * push * 1.05;
      }
    }
    // Dragon Shrine roof & wall clearance (X[-7.5,-3.4], Y <= +5.0, Z[-146.8,-142.4])
    if (v.z > -147.6 && v.z < -141.6 && v.x > -8.6) {
      const zIn =
        THREE.MathUtils.smoothstep(v.z, -147.6, -146.2) *
        (1.0 - THREE.MathUtils.smoothstep(v.z, -143.0, -141.6));
      if (v.y < TERRACE3_Y + 5.55) {
        if (isCrossPool || v.y >= TERRACE3_Y + 4.9) {
          v.y = Math.max(v.y, TERRACE3_Y + 5.55);
        } else {
          v.x = Math.min(v.x, THREE.MathUtils.lerp(v.x, -8.6, zIn));
        }
      }
    }
    // Pine canopy clearance (X[-10.05,-6.05], Y <= +3.55, Z[-138.4,-133.8])
    if (v.z > -138.8 && v.z < -133.2 && v.x > -10.4 && v.x < -5.6 && v.y < TERRACE3_Y + 3.95) {
      v.y = TERRACE3_Y + 3.95;
    }
    if ((v.z > -122.5 || v.z < -158.0) && v.x > -9.2) v.x = -9.2;
    if (v.y < TERRACE3_Y + 4.35 && v.x > -7.5) {
      const inNorthCorridor =
        v.z >= -156.5 && v.z <= -148.0 && v.x <= -5.8 && v.y >= TERRACE3_Y + 2.4;
      if (isCrossPool) v.y = TERRACE3_Y + 4.38;
      else if (!inNorthCorridor) v.x = -7.5;
    }
    v.y = Math.max(v.y, TERRACE3_Y + 1.85);
    return v;
  }

  function buildPerturbedCurve(routeIdx: number): {
    readonly curve: THREE.CatmullRomCurve3;
    readonly tpl: FeishuRouteTemplate;
  } {
    const tpl =
      FEISHU_ROUTE_TEMPLATES[
        ((routeIdx % FEISHU_ROUTE_TEMPLATES.length) + FEISHU_ROUTE_TEMPLATES.length) %
          FEISHU_ROUTE_TEMPLATES.length
      ]!;
    const pts = tpl.points.map(([x, y, z], i) => {
      const s = tpl.returnLoop && (i === 0 || i === tpl.points.length - 1) ? 0.14 : 1.0;
      const jxy = tpl.crossPool ? 0.55 : 0.95;
      return enforceNanyanClearance(
        new THREE.Vector3(
          x + (Math.random() - 0.5) * jxy * s,
          y + (Math.random() - 0.5) * 0.52 * s,
          z + (Math.random() - 0.5) * jxy * s,
        ),
        tpl.crossPool,
      );
    });
    return { curve: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), tpl };
  }

  function assignFeishuFlight(
    entry: FeishuFlockEntry,
    {
      forceRoute = null,
      startU = 0.0,
    }: { readonly forceRoute?: number | null; readonly startU?: number } = {},
  ): void {
    let rIdx = forceRoute;
    if (rIdx === null) {
      const busy = new Set(
        feishuFlock
          .filter((o) => o !== entry && o.state === 'THERMAL_GLIDE')
          .map((o) => o.routeIdx),
      );
      const pool = (Math.random() < 0.36 ? [3] : [1, 2, 4]).filter((r) => !busy.has(r));
      const choices = pool.length ? pool : [1, 2, 3, 4];
      rIdx = choices[Math.floor(Math.random() * choices.length)] ?? 1;
    }
    const { curve, tpl } = buildPerturbedCurve(rIdx);
    entry.curve = curve;
    entry.tpl = tpl;
    entry.routeIdx = rIdx;
    entry.scale = entry.idx === 0 ? 0.76 : entry.idx === 3 ? 0.74 : 0.78 + Math.random() * 0.08;
    entry.speed = tpl.speedBase * (0.92 + Math.random() * 0.16);
    entry.u = startU;
    entry.state = 'THERMAL_GLIDE';
    entry.useGroundModel = false;
    entry.groundBlend = 0.0;
    entry.initialized = false;
    entry.nearPassSfxPlayed = false;
    entry.chirpPlayed = false;
    entry.sepOffset.set(0, 0, 0);
    // Reset smoothLookDir so respawning gliders align immediately to the new route's entry tangent (zero spawn whip!)
    entry.smoothLookDir.set(0, 0, 0);
  }

  function sampleZoneSurface(zone: FeishuZone, u: number, out: THREE.Vector3): THREE.Vector3 {
    const uc = THREE.MathUtils.clamp(u, 0, 1);
    if (zone === 'pine') return PINE_BOUGH_CURVE.getPoint(uc, out);
    if (zone === 'parapet_s') {
      return out.set(-5.5, PARAPET_TOP_Y, THREE.MathUtils.lerp(PARAPET_S_Z[0], PARAPET_S_Z[1], uc));
    }
    if (zone === 'post_s') return out.copy(PARAPET_S_POST_TOP);
    if (zone === 'parapet_n') {
      return out.set(-5.5, PARAPET_TOP_Y, THREE.MathUtils.lerp(PARAPET_N_Z[0], PARAPET_N_Z[1], uc));
    }
    return out.copy(PARAPET_N_POST_TOP);
  }

  let groundModelLoaded = false;

  function sampleZonePoint(
    zone: FeishuZone,
    u: number,
    out: THREE.Vector3,
    f: FeishuFlockEntry | null = null,
  ): THREE.Vector3 {
    sampleZoneSurface(zone, u, out);
    // Dedicated grounded model (`wudang_feishu_ground.glb`) has all 4 paw soles flat on y = 0.000:
    // zero artificial vertical offset -> paws grip flush onto the stone parapet / pine bough!
    if (f && f.useGroundModel && groundModelLoaded) {
      return out;
    }
    if (f) {
      const wSum = f.curPerch + f.curRest + f.curWalkAmp;
      const h =
        wSum > 0.01
          ? (0.028 * f.curPerch + 0.115 * f.curRest + 0.105 * f.curWalkAmp) / Math.max(1.0, wSum)
          : 0.03;
      out.y += h * f.scale;
    } else {
      out.y += 0.0;
    }
    return out;
  }

  function defaultZoneLook(
    zone: FeishuZone,
    curPos: THREE.Vector3,
    out: THREE.Vector3,
    prefZSign = 1,
  ): THREE.Vector3 {
    if (zone === 'pine') return out.copy(FEISHU_PERCH_LOOK);
    if (zone === 'parapet_s' || zone === 'parapet_n') {
      // Preserve current Z heading along the 0.26m slate parapet to prevent 180° reverse snaps when stopping a walk;
      // head gazes toward viewer cleanly via curHeadYaw.
      const dirZ = prefZSign < 0 ? -1 : 1;
      return out.set(curPos.x, curPos.y, curPos.z + dirZ * 3.4);
    }
    return out.set(curPos.x + 2.6, curPos.y, curPos.z + (zone === 'post_n' ? 2.4 : 2.2));
  }

  // Organic multi-rhythm blink with occasional playful double-blink ("眨眨眼")
  function computeOrganicBlink(t: number, seed: number): number {
    const cycLen = 2.85 + Math.sin(seed * 2.7 + Math.floor(t * 0.25)) * 0.95;
    const p = (((t + seed * 1.93) % cycLen) + cycLen) % cycLen;
    if (p < 0.08) return p / 0.08;
    if (p < 0.165) return 1.0 - (p - 0.08) / 0.085;
    if (Math.sin(t * 0.65 + seed * 3.1) > 0.35 && p > 0.24 && p < 0.4) {
      const d = p - 0.24;
      return d < 0.075 ? d / 0.075 : 1.0 - (d - 0.075) / 0.085;
    }
    return 0.0;
  }

  // Unified pose damper eliminating repetitive per-state boilerplate (zero per-frame heap alloc!)
  function dampPose(f: FeishuFlockEntry, dt: number, t: number, p: FeishuPoseTarget): void {
    const d = THREE.MathUtils.damp;
    f.curPerch = d(f.curPerch, p.perch ?? 0, p.rPerch ?? 6.5, dt);
    f.curRest = d(f.curRest, p.rest ?? 0, p.rRest ?? 5.5, dt);
    f.curWalkAmp = d(f.curWalkAmp, p.walk ?? 0, p.rWalk ?? 9.0, dt);
    f.curShake = d(f.curShake, p.shake ?? 0, 12.0, dt);
    f.curCrouch = d(f.curCrouch, p.crouch ?? 0, 8.5, dt);
    f.curFlap = d(f.curFlap, p.flap ?? 0, 9.5, dt);
    f.curBank = d(f.curBank, p.bank ?? 0, 5.8, dt);
    f.curLift = d(f.curLift, p.lift ?? 0, 6.0, dt);
    f.curSpeedBias = d(f.curSpeedBias, p.speed ?? 0, 5.5, dt);
    f.curPitchOffset = d(f.curPitchOffset, p.pitchOff ?? 0, 6.0, dt);
    f.curHeadYaw = d(f.curHeadYaw, p.yaw ?? 0, p.rHead ?? 6.0, dt);
    f.curHeadPitch = d(f.curHeadPitch, p.pitch ?? 0, p.rHead ?? 6.0, dt);
    f.curHeadRoll = d(f.curHeadRoll, p.roll ?? 0, p.rHead ?? 5.5, dt);
    f.curBlink = d(
      f.curBlink,
      p.blink ?? computeOrganicBlink(t, f.idx * 1.3 + 0.3),
      p.rBlink ?? 18.0,
      dt,
    );
  }

  const _toCam = new THREE.Vector3();
  const _fwdXZ = new THREE.Vector3();
  const _gaze = { yaw: 0, pitch: 0, roll: 0 };

  // Camera-aware gaze + curious head-tilt ("歪头杀") when viewer is within 20m
  function computeGazeAndTilt(
    f: FeishuFlockEntry,
    t: number,
    camera: THREE.Camera,
    tiltStrength = 1.0,
  ): { readonly yaw: number; readonly pitch: number; readonly roll: number } {
    _fwdXZ.subVectors(f.nextPos, f.curPos);
    _fwdXZ.y = 0;
    if (_fwdXZ.lengthSq() < 1e-5) _fwdXZ.set(0.6, 0, 0.8);
    _fwdXZ.normalize();

    _toCam.subVectors(camera.position, f.curPos);
    const camWeight = 1.0 - THREE.MathUtils.smoothstep(_toCam.length(), 7.5, 20.0);
    const idleYaw = Math.sin(t * 1.12 + f.idx * 2.1) * 0.28 + Math.sin(t * 0.46 + f.idx) * 0.14;
    const idlePitch = Math.sin(t * 0.78 + f.idx) * 0.1 + 0.04;
    const idleRoll = Math.sin(t * 0.62 + f.idx * 1.7) * 0.14 * tiltStrength;

    if (camWeight < 0.01) {
      _gaze.yaw = idleYaw;
      _gaze.pitch = idlePitch;
      _gaze.roll = idleRoll;
      return _gaze;
    }
    const dotF = _toCam.x * _fwdXZ.x + _toCam.z * _fwdXZ.z;
    const dotL = _toCam.x * _fwdXZ.z - _toCam.z * _fwdXZ.x;
    const horiz = Math.hypot(_toCam.x, _toCam.z);
    const camYaw = THREE.MathUtils.clamp(
      Math.atan2(dotL, Math.max(0.35, dotF)) * 0.78,
      -0.68,
      0.68,
    );
    const camPitch = THREE.MathUtils.clamp(
      Math.atan2(_toCam.y, Math.max(1.2, horiz)) * 0.55,
      -0.2,
      0.26,
    );
    const tiltPulse = THREE.MathUtils.smoothstep(
      Math.sin(t * 0.82 + f.tiltSeed) * 0.5 + 0.5,
      0.22,
      0.82,
    );
    const camRoll = f.tiltDir * (0.14 + 0.16 * tiltPulse) * tiltStrength;
    _gaze.yaw = THREE.MathUtils.lerp(idleYaw, camYaw, camWeight);
    _gaze.pitch = THREE.MathUtils.lerp(idlePitch, camPitch, camWeight);
    _gaze.roll = THREE.MathUtils.lerp(idleRoll, camRoll, camWeight);
    return _gaze;
  }

  const FEISHU_POOL_SIZE = 4;
  const initRoutes = [0, 3, 1, 5] as const;
  const initStartUs = [0.0, 0.42, 0.12, 0.0] as const;

  const feishuFlock: FeishuFlockEntry[] = Array.from({ length: FEISHU_POOL_SIZE }, (_, idx) => {
    const grp = new THREE.Group();
    grp.name = `NanyanFeishuGlider_${idx + 1}`;
    const modelSlot = new THREE.Group();
    const glideSlot = new THREE.Group();
    // Align glider torso/head center (+0.19m) with grounded quadruped model so swaps have zero vertical jump
    glideSlot.position.y = 0.19;
    const groundSlot = new THREE.Group();
    groundSlot.visible = false;
    modelSlot.add(glideSlot, groundSlot);
    grp.add(modelSlot);

    const animUniforms = createFeishuSharedAnimUniforms(idx * 1.95, 0.0);
    const groundAnimUniforms = createFeishuSharedAnimUniforms(idx * 1.95, 1.0);
    const furMats = [0, 1, 2].map((pk) =>
      createFeishuVelvetMaterial({
        partKind: pk,
        phaseOffset: idx * 1.95,
        fogColor: fogAct1,
        sharedUniforms: animUniforms,
      }),
    );
    const groundFurMats = [0, 1, 2].map((pk) =>
      createFeishuVelvetMaterial({
        partKind: pk,
        phaseOffset: idx * 1.95,
        fogColor: fogAct1,
        sharedUniforms: groundAnimUniforms,
      }),
    );
    const detailMats = createFeishuDetailMats(animUniforms);
    const groundDetailMats = createFeishuDetailMats(groundAnimUniforms);
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.userData = { kind: 'feishu' };
    grp.add(hit);
    interactables.push(hit);
    feishuRoot.add(grp);

    const trail = createGliderTrail();
    const contactShadow = createContactShadow();
    const isResident = idx === 0 || idx === 3;
    const initRoute = initRoutes[idx % initRoutes.length] ?? 0;
    const { curve, tpl } = buildPerturbedCurve(initRoute);
    const startU = initStartUs[idx] ?? 0.0;
    const startZone: FeishuZone = idx === 3 ? 'parapet_n' : 'pine';
    const startPt =
      idx === 0
        ? FEISHU_PERCH_POS.clone()
        : idx === 3
          ? sampleZonePoint('parapet_n', 0.35, new THREE.Vector3())
          : curve.getPoint(startU);
    const startLook = isResident
      ? defaultZoneLook(startZone, startPt, new THREE.Vector3())
      : startPt.clone();
    const history = Array.from({ length: TRAIL_SEGS + 1 }, () => startPt.clone());

    const entry: FeishuFlockEntry = {
      idx,
      isResident,
      curve,
      tpl,
      routeIdx: initRoute,
      grp,
      modelSlot,
      glideSlot,
      groundSlot,
      animUniforms,
      groundAnimUniforms,
      furMats,
      groundFurMats,
      detailMats,
      groundDetailMats,
      useGroundModel: isResident,
      groundBlend: isResident ? 1.0 : 0.0,
      hit,
      trail,
      contactShadow,
      history,
      trailAccum: 0.0,
      trailOpacity: 0.0,
      shadowSurfaceY: startPt.y,
      shadowActive: isResident,
      // Resident scale calibrated to 0.76 / 0.74 so paw outer width (0.228m) sits 100% inside 0.26m coping & 0.34m post cap!
      scale: idx === 0 ? 0.76 : idx === 3 ? 0.74 : 0.78 + idx * 0.02,
      speed: tpl.speedBase,
      u: startU,
      // Hero starts curious on pine; companion #3 starts napping cozily on north parapet!
      state: idx === 0 ? 'PERCH_IDLE' : idx === 3 ? 'REST_NAP' : 'THERMAL_GLIDE',
      zone: startZone,
      zoneU: idx === 0 ? 0.5 : 0.35,
      walkTargetU: 0.5,
      walkPauseT: 0,
      walkSpeed: 0.55,
      napElapsed: 0,
      wakeShakeT: 0,
      idleCycles: 0,
      hopFrom: startPt.clone(),
      hopTo: startPt.clone(),
      hopDestZone: startZone,
      hopDestU: 0.5,
      hopT: 0,
      hopDur: 1.05,
      hopArcH: 0.65,
      landCurve: null,
      landT: 0,
      landDur: 1.55,
      landZone: startZone,
      landU: 0.5,
      timer: idx === 0 ? 3.8 : idx === 3 ? 6.5 : 0.0,
      launchT: 0,
      launchStart: startPt.clone(),
      tiltDir: idx === 0 ? 1 : -1,
      tiltSeed: idx * 2.3 + 0.7,
      curBank: 0,
      curLift: 0,
      curSpeedBias: 0,
      curPitchOffset: 0,
      curPerch: idx === 0 ? 1.0 : 0.0,
      curRest: idx === 3 ? 1.0 : 0.0,
      curWalkPhase: 0,
      curWalkAmp: 0,
      curShake: 0,
      curFlap: 0,
      curCrouch: 0,
      curHeadYaw: 0,
      curHeadPitch: 0,
      curHeadRoll: 0,
      curBlink: 0,
      curPos: startPt.clone(),
      nextPos: startLook,
      smoothLookDir: new THREE.Vector3().subVectors(startLook, startPt).normalize(),
      sepOffset: new THREE.Vector3(),
      initialized: false,
      nearPassSfxPlayed: false,
      chirpPlayed: false,
      op: 0.0,
      showTrail: false,
    };
    modelSlot.scale.setScalar(entry.scale);
    return entry;
  });

  // Glide and ground models retry independently with bounded backoff: one
  // transient failure must not latch the whole flock out for the session
  // (or re-clone the model that already mounted) while updateFeishu() keeps
  // calling ensureFeishuLoaded(). Same pattern as the summit golden hall.
  const makeFeishuLoad = (restart: () => void): FeishuLoadState => ({
    pending: false,
    done: false,
    attempts: 0,
    exhaustedUntil: 0,
    retryTimer: null,
    restart,
  });
  const cancelFeishuRetry = (load: FeishuLoadState): void => {
    if (load.retryTimer !== null) {
      clearTimeout(load.retryTimer);
      load.retryTimer = null;
    }
  };
  // retryTimer !== null means a backoff is already armed: updateFeishu()
  // calls ensureFeishuLoaded() every frame (and glide/ground share it), so
  // without this gate the frame after a failure would re-enter immediately,
  // burn the attempt budget, and overwrite (leak) the armed timer.
  const canStartFeishuLoad = (load: FeishuLoadState): boolean =>
    !isDisposedFn() &&
    !load.done &&
    !load.pending &&
    load.retryTimer === null &&
    Date.now() >= load.exhaustedUntil;
  const markFeishuLoadDone = (load: FeishuLoadState): void => {
    load.pending = false;
    load.done = true;
    load.attempts = 0;
    load.exhaustedUntil = 0;
    cancelFeishuRetry(load);
  };
  const markFeishuLoadFailed = (load: FeishuLoadState): void => {
    load.pending = false;
    if (isDisposedFn() || load.done) return;
    load.attempts += 1;
    if (load.attempts >= MAX_FEISHU_LOAD_ATTEMPTS) {
      load.attempts = 0;
      load.exhaustedUntil = Date.now() + FEISHU_EXHAUSTED_COOLDOWN_MS;
      cancelFeishuRetry(load);
      return;
    }
    cancelFeishuRetry(load);
    load.retryTimer = setTimeout(() => {
      load.retryTimer = null;
      load.restart();
    }, FEISHU_RETRY_BASE_DELAY_MS * load.attempts);
  };
  const glideLoad = makeFeishuLoad(ensureFeishuLoaded);
  const groundLoad = makeFeishuLoad(ensureFeishuLoaded);

  function mountFeishuGltf(gltfScene: THREE.Object3D, slotKind: 'glide' | 'ground'): boolean {
    let hasBody = false;
    gltfScene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === 'Body_Plush' && o.geometry?.attributes?.color) {
        hasBody = true;
      }
    });
    if (!hasBody) {
      return false;
    }
    feishuFlock.forEach((entry) => {
      const clone = gltfScene.clone(true);
      const furSet = slotKind === 'ground' ? entry.groundFurMats : entry.furMats;
      const detailSet = slotKind === 'ground' ? entry.groundDetailMats : entry.detailMats;
      const targetSlot = slotKind === 'ground' ? entry.groundSlot : entry.glideSlot;
      const detailMap: Record<string, THREE.Material> = {
        Eyes_Obsidian: detailSet.eye,
        Eye_Catchlights: detailSet.catchlight,
        Nose_And_Whiskers: detailSet.nose,
        Daoist_Robe: detailSet.robe,
        Wudang_Charm_Cord: detailSet.cord,
        Wudang_Charm_Gold: detailSet.gold,
      };
      clone.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
        const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
        if (hasBaked && obj.name === 'Body_Plush') {
          obj.material = furSet[0]!;
          obj.renderOrder = 2;
        } else if (hasBaked && (obj.name === 'Wing_Patagium_L' || obj.name === 'Wing_Patagium_R')) {
          obj.material = furSet[1]!;
          obj.renderOrder = 2;
        } else if (hasBaked && obj.name === 'Tail_Plume') {
          obj.material = furSet[2]!;
          obj.renderOrder = 2;
        } else {
          const detailMat = detailMap[obj.name];
          if (detailMat) {
            obj.material = detailMat;
            obj.renderOrder = 3;
          }
        }
      });
      targetSlot.add(clone);
    });
    if (slotKind === 'ground') groundModelLoaded = true;
    notifySanctuaryWarmup(feishuFlock[0]?.grp ?? null);
    return true;
  }

  function ensureFeishuLoaded(): void {
    if (isDisposedFn()) return;
    void deferredGltfLoader;
    if (canStartFeishuLoad(glideLoad)) {
      glideLoad.pending = true;
      loadCachedSanctuaryGltf(
        '/models/wudang_feishu.glb',
        (gltf) => {
          if (isDisposedFn()) return;
          if (!gltf || !gltf.scene || !mountFeishuGltf(gltf.scene, 'glide')) {
            markFeishuLoadFailed(glideLoad);
          } else {
            markFeishuLoadDone(glideLoad);
          }
        },
        () => markFeishuLoadFailed(glideLoad),
      );
    }
    if (canStartFeishuLoad(groundLoad)) {
      groundLoad.pending = true;
      loadCachedSanctuaryGltf(
        '/models/wudang_feishu_ground.glb',
        (gltf) => {
          if (isDisposedFn()) return;
          if (!gltf || !gltf.scene || !mountFeishuGltf(gltf.scene, 'ground')) {
            markFeishuLoadFailed(groundLoad);
          } else {
            markFeishuLoadDone(groundLoad);
          }
        },
        () => markFeishuLoadFailed(groundLoad),
      );
    }
  }

  let feishuSwoopBoost = 0;
  let feishuInspectMix = 0;
  let feishuAppear = 0;
  let inspectClock = 0;
  let wasInspecting = false;
  let inspectChirpFired = false;
  const activeGliders: FeishuFlockEntry[] = [];
  const _launchEnd = new THREE.Vector3();
  const _launchNext = new THREE.Vector3();
  const _fPos = new THREE.Vector3();
  const _fPrev = new THREE.Vector3();
  const _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3();
  const _fTanPrev = new THREE.Vector3();
  const _fSide = new THREE.Vector3();
  const _fUp = new THREE.Vector3(0, 1, 0);
  const _tmpPt = new THREE.Vector3();
  const _wantDir = new THREE.Vector3();
  const _hoverPrev = new THREE.Vector3();
  const _hoverNext = new THREE.Vector3();
  const _hoverTan = new THREE.Vector3();
  const _hoverTanPrev = new THREE.Vector3();
  const _perchDir = new THREE.Vector3().subVectors(FEISHU_PERCH_LOOK, FEISHU_PERCH_POS).normalize();

  const INSPECT_HOVER_BASE_LIFT = 0.34;

  function evalInspectHoverPos(uVal: number, out: THREE.Vector3): THREE.Vector3 {
    const a = uVal * Math.PI * 2.0;
    const env =
      Math.sin(Math.min(1, uVal * 4.5) * Math.PI * 0.5) *
      Math.sin(Math.min(1, (1 - uVal) * 4.5) * Math.PI * 0.5);
    // Keep figure-8 cleanly clear of pine needles (+X/+Z viewer side, >= 0.49m clearance)
    // AND strictly centered inside the fixed Inspect camera frustum (ndcY in [+0.09, +0.54], zero top-edge crop!)
    out.set(
      FEISHU_PERCH_POS.x + 0.42 * env + Math.sin(a) * 0.32 * env,
      FEISHU_PERCH_POS.y + INSPECT_HOVER_BASE_LIFT + 0.14 * env + Math.sin(a * 2.0) * 0.06 * env,
      FEISHU_PERCH_POS.z + 0.48 * env + Math.sin(a * 2.0) * 0.16 * env,
    );
    return out;
  }

  function startShortHop(
    f: FeishuFlockEntry,
    destZone: FeishuZone,
    destU: number,
    dur = 1.1,
    arcH = 0.72,
  ): void {
    f.state = 'SHORT_HOP';
    f.hopFrom.copy(f.curPos);
    sampleZoneSurface(destZone, destU, f.hopTo);
    if (!groundModelLoaded) f.hopTo.y += 0.035 * f.scale;
    f.hopDestZone = destZone;
    f.hopDestU = destU;
    f.hopT = 0.0;
    f.hopDur = dur;
    f.hopArcH = arcH;
    f.chirpPlayed = false;
    f.initialized = false;
  }

  function startGroundWalk(f: FeishuFlockEntry, targetU: number): void {
    f.state = 'GROUND_WALK';
    f.walkTargetU = THREE.MathUtils.clamp(targetU, 0.04, 0.96);
    f.walkPauseT = 0.0;
    // Match natural nimble squirrel stride cadence (~0.75 m/s on parapet, ~0.22 m/s on short pine saddle)
    f.walkSpeed = f.zone === 'pine' ? 0.34 : 0.13;
    f.tiltDir = Math.random() < 0.5 ? 1 : -1;
  }

  function startLeapLaunch(f: FeishuFlockEntry, routeIdx: number): void {
    f.idleCycles = 0;
    f.state = 'LEAP_LAUNCH';
    f.launchT = 0.0;
    f.launchStart.copy(f.curPos);
    f.chirpPlayed = false;
    const { curve, tpl } = buildPerturbedCurve(routeIdx);
    f.curve = curve;
    f.tpl = tpl;
    f.routeIdx = routeIdx;
  }

  function startPerchLand(f: FeishuFlockEntry): void {
    const destZone: FeishuZone = f.idx === 0 ? (Math.random() < 0.6 ? 'pine' : 'post_s') : 'post_n';
    const landEnd = sampleZoneSurface(destZone, 0.5, new THREE.Vector3());
    if (!groundModelLoaded) landEnd.y += 0.03 * f.scale;
    const p0 = f.curPos.clone();
    const mid1 = new THREE.Vector3();
    const mid2 = new THREE.Vector3();
    if (destZone === 'post_n') {
      // Keep north landing strictly in the open corridor east of Cliff_L1 (x >= -6.25, z < -148)
      mid1.set(
        Math.max(p0.x, -6.1),
        Math.max(p0.y, landEnd.y) + 0.65,
        THREE.MathUtils.lerp(p0.z, landEnd.z, 0.45),
      );
      mid2.set(landEnd.x - 0.25, landEnd.y + 0.68, landEnd.z + 0.65);
    } else if (destZone === 'pine') {
      // Approach pine perch cleanly from open front-right viewer side above pine canopy (zero needle clipping!)
      mid1.set(-8.4, Math.max(p0.y, landEnd.y + 1.95), -135.1);
      mid2.set(landEnd.x + 0.35, landEnd.y + 0.78, landEnd.z + 0.52);
    } else {
      mid1.set(-7.3, Math.max(p0.y, landEnd.y + 1.8), -133.8);
      mid2.set(landEnd.x - 0.45, landEnd.y + 0.72, landEnd.z + 0.35);
    }
    f.landCurve = new THREE.CatmullRomCurve3([p0, mid1, mid2, landEnd]);
    f.landZone = destZone;
    f.landU = 0.5;
    f.landT = 0.0;
    f.landDur = 1.65;
    f.state = 'PERCH_LAND';
    f.initialized = false;
  }

  function chooseNextResidentAction(f: FeishuFlockEntry): void {
    f.idleCycles += 1;
    f.tiltDir = Math.random() < 0.5 ? 1 : -1;
    const r = Math.random();
    if (f.idx === 0) {
      if (f.zone === 'pine') {
        if (f.idleCycles >= 2 && r < 0.42) startLeapLaunch(f, 0);
        else if (r < 0.34) {
          f.state = 'REST_NAP';
          f.timer = 5.5 + Math.random() * 2.6;
          f.napElapsed = 0;
        } else if (r < 0.66) startGroundWalk(f, f.zoneU > 0.5 ? 0.14 : 0.86);
        else startShortHop(f, 'post_s', 0.5, 1.18, 0.88);
      } else if (f.zone === 'post_s') {
        if (f.idleCycles >= 2 && r < 0.36) startLeapLaunch(f, 0);
        else if (r < 0.58) startShortHop(f, 'parapet_s', 0.1, 0.72, 0.42);
        else if (r < 0.78) startShortHop(f, 'pine', 0.5, 1.25, 1.05);
        else {
          f.state = 'REST_NAP';
          f.timer = 4.8 + Math.random() * 2.2;
          f.napElapsed = 0;
        }
      } else {
        if (r < 0.3) {
          f.state = 'REST_NAP';
          f.timer = 5.2 + Math.random() * 2.4;
          f.napElapsed = 0;
        } else if (r < 0.62) {
          startGroundWalk(
            f,
            f.zoneU < 0.45 ? 0.68 + Math.random() * 0.24 : 0.08 + Math.random() * 0.22,
          );
        } else startShortHop(f, 'post_s', 0.5, 0.82, 0.52);
      }
    } else {
      if (f.zone === 'post_n') {
        if (f.idleCycles >= 2 && r < 0.42) startLeapLaunch(f, 5);
        else if (r < 0.68) startShortHop(f, 'parapet_n', 0.88, 0.72, 0.4);
        else {
          f.state = 'REST_NAP';
          f.timer = 5.8 + Math.random() * 2.8;
          f.napElapsed = 0;
        }
      } else {
        if (r < 0.36) {
          f.state = 'REST_NAP';
          f.timer = 5.8 + Math.random() * 2.8;
          f.napElapsed = 0;
        } else if (r < 0.7) startGroundWalk(f, f.zoneU < 0.5 ? 0.84 : 0.14);
        else startShortHop(f, 'post_n', 0.5, 0.78, 0.45);
      }
    }
  }

  function triggerFeishuGlide(): void {
    ensureFeishuLoaded();
    markUnlocked('feishu_nanyan');
    feishuSwoopBoost = 0.55;
    // Only reset inspectClock when already inspecting (re-trigger button); first click starts smoothly at 0.0!
    if (wasInspecting) {
      inspectClock = 0.0;
    }
    inspectChirpFired = false;
    const hero = feishuFlock[0];
    if (hero) {
      hero.wakeShakeT = 0;
      hero.curShake = 0;
      if (hero.state === 'REST_NAP' || hero.state === 'GROUND_WALK') {
        hero.state = 'PERCH_IDLE';
        hero.timer = 2.6;
        hero.tiltDir *= -1;
      }
    }
    const slot1 = feishuFlock[1];
    if (slot1 && slot1.state === 'HIDDEN_REST') {
      assignFeishuFlight(slot1, { forceRoute: Math.random() < 0.6 ? 3 : 2, startU: 0.1 });
    }
    const slot2 = feishuFlock[2];
    if (slot2 && slot2.state === 'HIDDEN_REST') {
      assignFeishuFlight(slot2, { forceRoute: 1, startU: 0.06 });
    }
  }

  // Calm, vibration-free 10.6s Hero Inspect: grounded pine head-tilt greeting -> crouch -> buoyant glide -> smooth flare land & cozy settle!
  function updateHeroInspectGreet(
    f: FeishuFlockEntry,
    t: number,
    dt: number,
    camera: THREE.Camera,
  ): void {
    inspectClock = (inspectClock + dt) % 10.6;
    const c = inspectClock;
    f.op = feishuAppear;
    const pose: FeishuPoseTarget = {
      perch: 0.35,
      shake: 0,
      yaw: Math.sin(t * 1.15) * 0.18,
      pitch: 0.02 + Math.sin(t * 0.75) * 0.05,
    };

    if (c < 2.2) {
      // Grounded curious head-tilt greeting squarely planted along pine bough (ZERO vertical bob / ZERO shiver!)
      f.useGroundModel = true;
      f.showTrail = false;
      f.shadowActive = true;
      f.shadowSurfaceY = FEISHU_PERCH_POS.y;
      f.curPos.copy(FEISHU_PERCH_POS);
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      const env = Math.sin(Math.min(1, c / 2.2) * Math.PI);
      const gaze = computeGazeAndTilt(f, t, camera, 0.7);
      pose.perch = 0.35 + 0.18 * env;
      pose.roll = 0.22 * env;
      pose.yaw = THREE.MathUtils.clamp(gaze.yaw + 0.12 * env, -0.65, 0.65);
      pose.pitch = gaze.pitch;
      inspectChirpFired = false;
    } else if (c < 2.85) {
      // Smooth grounded crouch anticipation -> elevate cleanly to INSPECT_HOVER_BASE_LIFT before figure-8 hover
      const u = (c - 2.2) / 0.65;
      const liftH = THREE.MathUtils.smoothstep(u, 0.42, 1.0) * INSPECT_HOVER_BASE_LIFT;
      f.useGroundModel = liftH < SWAP_ELEVATION_M;
      f.showTrail = false;
      f.shadowActive = true;
      f.shadowSurfaceY = FEISHU_PERCH_POS.y;
      pose.perch = THREE.MathUtils.lerp(0.35, 0.0, u);
      pose.crouch = Math.sin(u * Math.PI);
      pose.pitch = -0.14 * pose.crouch;
      pose.flap = Math.max(0, (u - 0.5) / 0.5) * 0.62;
      f.curPos.copy(FEISHU_PERCH_POS);
      f.curPos.y += liftH;
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      f.nextPos.y = f.curPos.y;
      if (!inspectChirpFired && u > 0.35 && typeof onPlayFoley === 'function') {
        inspectChirpFired = true;
        onPlayFoley('feishu_chirp', { pan: -0.22, intensity: 0.64 });
      }
    } else if (c < 8.15) {
      // Smooth buoyant spread-wing figure-8 hover: body follows true velocity tangent while head glances toward viewer
      const u = (c - 2.85) / 5.3;
      const a = u * Math.PI * 2.0;
      const env =
        Math.sin(Math.min(1, u * 4.5) * Math.PI * 0.5) *
        Math.sin(Math.min(1, (1 - u) * 4.5) * Math.PI * 0.5);
      f.useGroundModel = false;
      f.shadowActive = true;
      f.shadowSurfaceY = FEISHU_PERCH_POS.y;
      evalInspectHoverPos(u, f.curPos);
      evalInspectHoverPos(Math.max(0.0, u - 0.025), _hoverPrev);
      evalInspectHoverPos(Math.min(1.0, u + 0.025), _hoverNext);
      _hoverTan.subVectors(_hoverNext, f.curPos);
      _hoverTanPrev.subVectors(f.curPos, _hoverPrev);
      if (_hoverTan.lengthSq() > 1e-6) {
        _hoverTan.normalize();
      } else {
        _hoverTan.copy(_perchDir);
      }
      if (_hoverTanPrev.lengthSq() > 1e-6) {
        _hoverTanPrev.normalize();
      } else {
        _hoverTanPrev.copy(_hoverTan);
      }
      const tanBlend = THREE.MathUtils.smoothstep(env, 0.08, 0.32);
      _hoverTan.lerp(_perchDir, 1.0 - tanBlend).normalize();
      f.curPos.y += Math.sin(t * 2.6) * 0.018 * env;
      f.nextPos.copy(f.curPos).add(_hoverTan);
      f.showTrail = env > 0.22;
      const turnY = _hoverTanPrev.x * _hoverTan.z - _hoverTanPrev.z * _hoverTan.x;
      const gaze = computeGazeAndTilt(f, t, camera, 0.45);
      pose.perch = 0;
      pose.flap = Math.sin(t * 6.0) * 0.52 + 0.14;
      pose.bank = THREE.MathUtils.clamp(turnY * 3.2, -0.34, 0.34);
      pose.lift = 0.42 + Math.cos(a * 2.0) * 0.32;
      pose.speed = 0.2;
      pose.yaw = THREE.MathUtils.clamp(gaze.yaw * 0.65, -0.42, 0.42);
      pose.pitch = 0.02;
      pose.pitchOff = 0.08 + Math.cos(a * 2.0) * 0.05;
    } else if (c < 9.35) {
      // Smooth glide flare touchdown -> swap to grounded paws while >= 0.24m above bark (zero bark clipping!)
      const u = (c - 8.15) / 1.2;
      const s = u * u * (3 - 2 * u);
      const elev = (1.0 - s) * INSPECT_HOVER_BASE_LIFT;
      f.useGroundModel = elev < SWAP_ELEVATION_M;
      f.showTrail = false;
      f.shadowActive = true;
      f.shadowSurfaceY = FEISHU_PERCH_POS.y;
      f.curPos.set(FEISHU_PERCH_POS.x, FEISHU_PERCH_POS.y + elev, FEISHU_PERCH_POS.z);
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      f.nextPos.y = f.curPos.y;
      pose.perch = s * 0.4;
      pose.lift = (1.0 - s) * 0.8;
      pose.flap = (1.0 - s) * Math.sin(u * Math.PI * 2.5) * 0.45;
      pose.pitchOff = (1.0 - s) * 0.18;
      pose.shake = 0;
    } else {
      const rEnv = Math.sin(((c - 9.35) / 1.25) * Math.PI);
      f.useGroundModel = true;
      f.showTrail = false;
      f.shadowActive = true;
      f.shadowSurfaceY = FEISHU_PERCH_POS.y;
      f.curPos.copy(FEISHU_PERCH_POS);
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      pose.perch = (1.0 - rEnv) * 0.35;
      pose.rest = rEnv * 0.78;
      pose.blink = Math.max(computeOrganicBlink(t, 0.3), rEnv * 0.85);
      pose.shake = 0;
    }
    dampPose(f, dt, t, pose);
  }

  function updateFeishu(
    t: number,
    dt: number,
    gateActive: boolean,
    currentP: number,
    camera: THREE.Camera,
    curFog: THREE.Color | null | undefined,
    inspectKind: string | null | undefined,
  ): void {
    const isInspecting = inspectKind === 'feishu';
    if ((gateActive && currentP >= 0.2) || isInspecting) ensureFeishuLoaded();

    const hero = feishuFlock[0];
    if (isInspecting && !wasInspecting && hero) {
      inspectClock = 0.0;
      inspectChirpFired = false;
      // Cleanly zero residual walk/bank/shake/look velocity on inspect entry -> ZERO first-click jolt or vibration!
      hero.wakeShakeT = 0;
      hero.curShake = 0;
      hero.curWalkAmp = 0;
      hero.curBank = 0;
      hero.curPitchOffset = 0;
      hero.curFlap = 0;
      hero.curCrouch = 0;
      hero.curRest = 0;
      hero.curPerch = 0.35;
      hero.useGroundModel = true;
      hero.groundBlend = 1.0;
      hero.curPos.copy(FEISHU_PERCH_POS);
      hero.nextPos.copy(FEISHU_PERCH_LOOK);
      hero.smoothLookDir.subVectors(FEISHU_PERCH_LOOK, FEISHU_PERCH_POS).normalize();
    } else if (!isInspecting && wasInspecting && hero) {
      hero.state = 'PERCH_IDLE';
      hero.zone = 'pine';
      hero.zoneU = 0.5;
      hero.timer = 4.2;
      hero.wakeShakeT = 0;
      hero.curShake = 0;
      hero.useGroundModel = true;
      hero.groundBlend = 1.0;
      hero.initialized = false;
    }
    wasInspecting = isInspecting;

    const approach = THREE.MathUtils.smoothstep(-camera.position.z, 102.0, 122.0);
    const depart = 1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 162.0, 180.0);
    feishuAppear = isInspecting
      ? 1.0
      : THREE.MathUtils.damp(feishuAppear, approach * depart, 3.0, dt);

    const vis = feishuAppear > 0.015;
    feishuRoot.visible = vis;
    if (!vis) {
      feishuFlock.forEach((f) => {
        f.initialized = false;
      });
      return;
    }

    feishuInspectMix = THREE.MathUtils.damp(feishuInspectMix, isInspecting ? 1.0 : 0.0, 4.2, dt);
    feishuSwoopBoost = Math.max(0, feishuSwoopBoost - dt * 0.22);
    const speedMul =
      (1.0 + feishuSwoopBoost * 0.42) * THREE.MathUtils.lerp(1.0, 0.78, feishuInspectMix);

    activeGliders.length = 0;
    feishuFlock.forEach((f, idx) => {
      f.op = 0.0;
      f.showTrail = false;
      f.shadowActive = false;
      if (isInspecting && idx === 0) {
        updateHeroInspectGreet(f, t, dt, camera);
        return;
      }

      f.wakeShakeT = 0;

      // 1) PERCH_IDLE: grounded upright perch + camera gaze + curious head-tilt ("歪头杀", ZERO hover/shake!)
      if (f.state === 'PERCH_IDLE') {
        f.timer -= dt;
        f.op = feishuAppear;
        f.useGroundModel = true;
        sampleZonePoint(f.zone, f.zoneU, f.curPos, f);
        f.shadowActive = true;
        f.shadowSurfaceY = sampleZoneSurface(f.zone, f.zoneU, _tmpPt).y;
        defaultZoneLook(f.zone, f.curPos, f.nextPos, f.smoothLookDir.z < -0.1 ? -1 : 1);
        const g = computeGazeAndTilt(f, t, camera, 1.0);
        dampPose(f, dt, t, {
          perch: f.zone === 'parapet_s' || f.zone === 'parapet_n' ? 0.32 : 0.72,
          shake: 0,
          yaw: g.yaw,
          pitch: g.pitch,
          roll: g.roll,
        });
        if (f.timer <= 0) chooseNextResidentAction(f);
        return;
      }

      // 2) REST_NAP: cozy curled-tail nap grounded snugly on pine bough or slate parapet + gentle wake!
      if (f.state === 'REST_NAP') {
        f.timer -= dt;
        f.napElapsed += dt;
        f.op = feishuAppear;
        f.useGroundModel = true;
        sampleZonePoint(f.zone, f.zoneU, f.curPos, f);
        f.shadowActive = true;
        f.shadowSurfaceY = sampleZoneSurface(f.zone, f.zoneU, _tmpPt).y;
        defaultZoneLook(f.zone, f.curPos, f.nextPos, f.smoothLookDir.z < -0.1 ? -1 : 1);
        dampPose(f, dt, t, {
          rest: 1.0,
          shake: 0,
          rPerch: 4.2,
          rRest: 3.8,
          rHead: 3.0,
          rBlink: 6.0,
          yaw: 0.14 * f.tiltDir,
          pitch: -0.06,
          roll: 0.1 * f.tiltDir,
          blink: 0.9 + Math.sin(t * 1.15 + idx) * 0.04,
        });
        if (f.timer <= 0 || (f.napElapsed > 2.2 && f.curPos.distanceTo(camera.position) < 8.6)) {
          f.state = 'PERCH_IDLE';
          f.timer = 3.2 + Math.random() * 1.8;
          f.wakeShakeT = 0;
          f.tiltDir *= -1;
        }
        return;
      }

      // 3) GROUND_WALK: true paw-grounded quadruped scurry along sculpted pine bough & slate parapet!
      if (f.state === 'GROUND_WALK') {
        f.op = feishuAppear;
        f.useGroundModel = true;
        const dir = f.walkTargetU >= f.zoneU ? 1 : -1;
        const writeWalkLook = (): void => {
          if (f.zone === 'parapet_s' || f.zone === 'parapet_n') {
            // PARAPET_S_Z / PARAPET_N_Z descend in Z as u goes 0 -> 1; constant 1.2m horizontal look target never collapses at endpoints!
            f.nextPos.set(f.curPos.x, f.curPos.y, f.curPos.z - dir * 1.2);
          } else if (f.zone === 'pine') {
            PINE_BOUGH_CURVE.getTangent(THREE.MathUtils.clamp(f.zoneU, 0.02, 0.98), _fTan);
            _fTan.multiplyScalar(dir);
            _fTan.y = 0;
            if (_fTan.lengthSq() > 1e-6) _fTan.normalize();
            else _fTan.set(-dir, 0, 0);
            f.nextPos.copy(f.curPos).add(_fTan);
          } else {
            defaultZoneLook(f.zone, f.curPos, f.nextPos);
          }
        };
        if (f.walkPauseT > 0) {
          f.walkPauseT -= dt;
          sampleZonePoint(f.zone, f.zoneU, f.curPos, f);
          f.shadowActive = true;
          f.shadowSurfaceY = sampleZoneSurface(f.zone, f.zoneU, _tmpPt).y;
          writeWalkLook();
          const g = computeGazeAndTilt(f, t, camera, 1.05);
          dampPose(f, dt, t, {
            perch: 0.08,
            walk: 0,
            shake: 0,
            yaw: g.yaw,
            pitch: g.pitch + 0.04,
            roll: g.roll,
          });
          return;
        }
        const prevPos = sampleZonePoint(f.zone, f.zoneU, _tmpPt, f);
        f.zoneU += dir * Math.min(Math.abs(f.walkTargetU - f.zoneU), f.walkSpeed * dt);
        sampleZonePoint(f.zone, f.zoneU, f.curPos, f);
        f.curWalkPhase += f.curPos.distanceTo(prevPos) * 10.5; // Foot-locked natural quadruped stride cadence!
        f.shadowActive = true;
        f.shadowSurfaceY = sampleZoneSurface(f.zone, f.zoneU, _tmpPt).y;
        // Keep nextPos strictly flush with curPos surface (ZERO endpoint collapse & ZERO lookAt pitch jitter!)
        writeWalkLook();
        dampPose(f, dt, t, {
          perch: 0.0,
          walk: 1.0,
          shake: 0,
          yaw: Math.sin(f.curWalkPhase * 0.5) * 0.08,
          pitch: 0.02,
          roll: Math.sin(f.curWalkPhase * 0.5) * 0.04,
        });
        if (Math.abs(f.walkTargetU - f.zoneU) > 0.24 && Math.random() < dt * 0.22) {
          f.walkPauseT = 1.05 + Math.random() * 0.55;
          f.tiltDir *= -1;
          return;
        }
        if (Math.abs(f.walkTargetU - f.zoneU) < 0.015) {
          f.state = 'PERCH_IDLE';
          f.timer = 2.8 + Math.random() * 2.2;
        }
        return;
      }

      // 4) SHORT_HOP: agile wing-assisted hop between pine bough, gilded post & parapet rail
      if (f.state === 'SHORT_HOP') {
        f.hopT += dt;
        const u = Math.min(1.0, f.hopT / f.hopDur);
        f.op = feishuAppear;
        f.shadowActive = true;
        if (u < 0.22) {
          const cu = u / 0.22;
          f.useGroundModel = true;
          f.curPos.copy(f.hopFrom);
          f.shadowSurfaceY = f.hopFrom.y;
          f.nextPos.set(f.hopTo.x, f.hopFrom.y, f.hopTo.z);
          dampPose(f, dt, t, {
            perch: 0.25,
            crouch: Math.sin(cu * Math.PI * 0.5),
            pitch: -0.14 * cu,
          });
        } else {
          const au = (u - 0.22) / 0.78;
          const ease = au * au * (3 - 2 * au);
          const dEase = 6 * au * (1 - au);
          const baseY = THREE.MathUtils.lerp(f.hopFrom.y, f.hopTo.y, ease);
          f.curPos.lerpVectors(f.hopFrom, f.hopTo, ease);
          f.curPos.y = baseY + Math.sin(au * Math.PI) * f.hopArcH;
          const surfaceRefY = Math.max(au < 0.5 ? f.hopFrom.y : f.hopTo.y, baseY);
          f.useGroundModel = f.curPos.y - surfaceRefY < SWAP_ELEVATION_M;
          f.shadowSurfaceY = surfaceRefY;
          // Analytic velocity tangent with smooth touchdown level-out -> ZERO -85° pre-landing nose-dive!
          const flare = THREE.MathUtils.smoothstep(au, 0.64, 1.0);
          const dxH = f.hopTo.x - f.hopFrom.x;
          const dyH = f.hopTo.y - f.hopFrom.y;
          const dzH = f.hopTo.z - f.hopFrom.z;
          const hScale = Math.max(0.35, dEase);
          const horizLen = Math.max(0.25, Math.hypot(dxH, dzH) * hScale);
          const rawVy =
            (dyH * dEase + Math.cos(au * Math.PI) * Math.PI * f.hopArcH) * (1.0 - flare);
          const clampedVy = THREE.MathUtils.clamp(rawVy, -horizLen * 0.52, horizLen * 0.58);
          f.nextPos.set(
            f.curPos.x + dxH * hScale,
            f.curPos.y + clampedVy,
            f.curPos.z + dzH * hScale,
          );
          f.showTrail = f.hopArcH > 0.6 && au > 0.15 && au < 0.85;
          dampPose(f, dt, t, {
            perch: flare * 0.5,
            flap: Math.sin(au * Math.PI * 2.5) * 0.68 * (1.0 - flare * 0.65),
            lift: 0.45 + flare * 0.4,
            pitchOff: flare * 0.14,
          });
          if (!f.chirpPlayed && f.hopArcH > 0.6 && typeof onPlayFoley === 'function') {
            f.chirpPlayed = true;
            if (f.curPos.distanceTo(camera.position) < 22.0) {
              onPlayFoley('feishu_chirp', {
                pan: THREE.MathUtils.clamp((f.curPos.x - camera.position.x) * 0.08, -0.6, 0.6),
                intensity: 0.48,
              });
            }
          }
        }
        if (u >= 1.0) {
          f.zone = f.hopDestZone;
          f.zoneU = f.hopDestU;
          f.useGroundModel = true;
          f.groundBlend = 1.0;
          f.wakeShakeT = 0;
          if (f.zone === 'parapet_s' || f.zone === 'parapet_n') {
            startGroundWalk(f, f.zoneU < 0.5 ? 0.82 : 0.16);
          } else {
            f.state = 'PERCH_IDLE';
            f.timer = 3.0 + Math.random() * 2.0;
          }
        }
        return;
      }

      // 5) LEAP_LAUNCH: grounded crouch anticipation -> spread-wing launch onto scenic canyon route
      if (f.state === 'LEAP_LAUNCH') {
        f.launchT += dt;
        const u = Math.min(1.0, f.launchT / 1.08);
        f.op = feishuAppear;
        f.shadowActive = true;
        f.shadowSurfaceY = f.launchStart.y;
        const launchEnd = f.curve.getPoint(0.02, _launchEnd);
        const launchNext = f.curve.getPoint(0.08, _launchNext);
        if (u < 0.46) {
          const cu = u / 0.46;
          f.useGroundModel = true;
          f.curPos.copy(f.launchStart);
          f.nextPos.set(launchEnd.x, f.launchStart.y + 0.25 * cu, launchEnd.z);
          dampPose(f, dt, t, {
            perch: THREE.MathUtils.lerp(0.45, 0.1, cu),
            crouch: Math.sin(cu * Math.PI * 0.5),
            pitch: -0.18 * cu,
          });
        } else {
          const su = (u - 0.46) / 0.54;
          const ease = 1.0 - Math.pow(1.0 - su, 2.2);
          f.curPos.lerpVectors(f.launchStart, launchEnd, ease);
          f.curPos.y += Math.sin(su * Math.PI) * 0.45;
          f.useGroundModel = f.curPos.y - f.launchStart.y < SWAP_ELEVATION_M;
          // Smoothly steer from launch path into Route entry tangent without a mid-launch heading jump
          f.nextPos.lerpVectors(launchEnd, launchNext, THREE.MathUtils.smoothstep(su, 0.0, 1.0));
          f.showTrail = su > 0.35;
          dampPose(f, dt, t, {
            flap: Math.sin(su * Math.PI * 3.0) * 0.85,
            lift: 0.65,
            pitch: 0.1,
          });
          if (!f.chirpPlayed && typeof onPlayFoley === 'function') {
            f.chirpPlayed = true;
            if (f.curPos.distanceTo(camera.position) < 28.0) {
              onPlayFoley('feishu_chirp', {
                pan: THREE.MathUtils.clamp((f.curPos.x - camera.position.x) * 0.08, -0.6, 0.6),
                intensity: 0.68,
              });
            }
          }
        }
        if (u >= 1.0) {
          f.state = 'THERMAL_GLIDE';
          f.useGroundModel = false;
          f.groundBlend = 0.0;
          f.u = 0.02;
          f.initialized = false;
          f.nearPassSfxPlayed = false;
        }
        return;
      }

      // 6) PERCH_LAND: smooth buoyant flare-up landing back onto pine bough or parapet post (zero teleport!)
      if (f.state === 'PERCH_LAND' && f.landCurve) {
        f.landT += dt;
        const u = Math.min(1.0, f.landT / f.landDur);
        const s = 1.0 - Math.pow(1.0 - u, 2.35);
        f.op = feishuAppear;
        f.showTrail = u < 0.62;
        f.landCurve.getPoint(s, f.curPos);
        const landSurfY = f.landCurve.points[f.landCurve.points.length - 1]?.y ?? f.curPos.y;
        f.useGroundModel = f.curPos.y - landSurfY < SWAP_ELEVATION_M;
        f.shadowActive = true;
        f.shadowSurfaceY = landSurfY;
        // Smooth tangent-to-perch level-out -> eliminates end-of-curve zero-length collapse & touchdown pitch snap!
        f.landCurve.getTangent(Math.min(0.98, s), _fTan);
        defaultZoneLook(f.landZone, f.curPos, _tmpPt, _fTan.z < -0.1 ? -1 : 1);
        _wantDir.subVectors(_tmpPt, f.curPos);
        if (_wantDir.lengthSq() > 1e-6) _wantDir.normalize();
        const levelBlend = THREE.MathUtils.smoothstep(u, 0.56, 0.95);
        _fTan.lerp(_wantDir, levelBlend);
        _fTan.y *= 1.0 - THREE.MathUtils.smoothstep(u, 0.6, 0.94);
        if (_fTan.lengthSq() > 1e-6) {
          _fTan.normalize();
          f.nextPos.copy(f.curPos).add(_fTan);
        } else {
          f.nextPos.copy(_tmpPt);
        }
        const flare = THREE.MathUtils.smoothstep(u, 0.35, 0.92);
        const touch = THREE.MathUtils.smoothstep(u, 0.72, 1.0);
        dampPose(f, dt, t, {
          perch: touch * 0.62,
          flap: (1.0 - touch) * Math.sin(u * Math.PI * 3.5) * 0.68,
          lift: flare * (1.0 - touch * 0.85) * 0.85,
          bank: (1.0 - u) * 0.14,
          pitchOff: flare * (1.0 - touch) * 0.2,
          pitch: 0.04,
        });
        if (u >= 1.0) {
          f.zone = f.landZone;
          f.useGroundModel = true;
          f.groundBlend = 1.0;
          f.zoneU = f.landU;
          f.state = 'PERCH_IDLE';
          f.timer = 3.8 + Math.random() * 2.4;
          f.wakeShakeT = 0;
          f.initialized = false;
        }
        return;
      }

      // 7) HIDDEN_REST (used only briefly by far canyon sky gliders #1 & #2 between flights)
      if (f.state === 'HIDDEN_REST') {
        f.timer -= dt;
        if (f.timer <= 0) assignFeishuFlight(f, { forceRoute: null, startU: 0.0 });
        return;
      }

      // 8) THERMAL_GLIDE & CLOUD_DIVE along 3D Catmull-Rom aerodynamics spline
      const uNow = THREE.MathUtils.clamp(f.u, 0.015, 0.985);
      f.curve.getPoint(uNow, _fPos);
      f.curve.getPoint(Math.max(0.0, uNow - 0.022), _fPrev);
      f.curve.getPoint(Math.min(1.0, uNow + 0.022), _fNext);
      _fTanPrev.subVectors(_fPos, _fPrev).normalize();
      _fTan.subVectors(_fNext, _fPos).normalize();

      if (f.u > 0.78 && f.state === 'THERMAL_GLIDE') f.state = 'CLOUD_DIVE';
      const isDiving = f.state === 'CLOUD_DIVE' && !f.tpl.returnLoop;
      const slope = THREE.MathUtils.clamp(_fTan.y, -0.45, 0.45);
      f.u +=
        dt *
        f.speed *
        speedMul *
        THREE.MathUtils.clamp((isDiving ? 1.18 : 1.0) - slope * 0.78, 0.76, 1.38);

      if (f.tpl.returnLoop && f.u >= 0.96) {
        startPerchLand(f);
        return;
      }
      if (f.u >= 1.0) {
        f.initialized = false;
        f.state = 'HIDDEN_REST';
        f.timer = 1.4 + Math.random() * 2.0;
        return;
      }

      const edgeIn = f.tpl.returnLoop ? 1.0 : THREE.MathUtils.smoothstep(f.u, 0.0, 0.14);
      const edgeOut = f.tpl.returnLoop ? 1.0 : 1.0 - THREE.MathUtils.smoothstep(f.u, 0.84, 1.0);
      f.op = feishuAppear * edgeIn * edgeOut;
      f.showTrail = true;

      // Advance smoothly all the way to u = 0.999 and derive _fNext from analytic tangent (zero end-of-route stall!)
      const uClamped = THREE.MathUtils.clamp(f.u, 0.0, 0.999);
      f.curve.getPoint(uClamped, _fPos);
      f.curve.getTangent(uClamped, _fTan);
      const bobY = Math.sin(t * 2.4 + idx * 1.7) * 0.12 + Math.cos(t * 1.3 + idx * 2.3) * 0.06;
      _fPos.y += bobY;
      _fNext.copy(_fPos).addScaledVector(_fTan, 1.4);
      enforceNanyanClearance(_fPos, f.tpl.crossPool);
      enforceNanyanClearance(_fNext, f.tpl.crossPool);

      const turnY = _fTanPrev.x * _fTan.z - _fTanPrev.z * _fTan.x;
      const targetBank = THREE.MathUtils.clamp(
        turnY * (isDiving ? 4.4 : 3.6) + Math.sin(t * 1.9 + idx * 2.1) * 0.09,
        -0.62,
        0.62,
      );
      const beatBurst = Math.pow(Math.max(0.0, Math.sin(t * 0.85 + idx * 1.9)), 4.0);
      dampPose(f, dt, t, {
        flap: isDiving
          ? -0.22
          : beatBurst * Math.sin(t * 9.5 + idx) * 0.62 + Math.max(0, slope) * 0.35,
        bank: targetBank,
        lift: THREE.MathUtils.clamp(slope * 2.2, -0.5, 1.0),
        speed: THREE.MathUtils.clamp((isDiving ? 0.55 : 0.0) - slope * 1.8, -0.4, 0.72),
        pitchOff: THREE.MathUtils.clamp(
          slope * 0.32 + Math.sin(t * 2.4 + idx) * 0.055,
          -0.22,
          0.26,
        ),
        yaw: THREE.MathUtils.clamp(-targetBank * 0.42 + Math.sin(t * 1.6 + idx) * 0.1, -0.32, 0.32),
        pitch: isDiving ? -0.14 : 0.06,
      });

      f.useGroundModel = false;
      f.curPos.copy(_fPos);
      f.nextPos.copy(_fNext);
      activeGliders.push(f);
    });

    // Pass 2: symmetric soft pairwise separation using separated positions (eliminates vertical kick oscillation!)
    const MIN_SEP = 3.8;
    for (let i = 0; i < activeGliders.length; i++) {
      for (let j = i + 1; j < activeGliders.length; j++) {
        const a = activeGliders[i];
        const b = activeGliders[j];
        if (!a || !b) continue;
        const dx = a.curPos.x + a.sepOffset.x - (b.curPos.x + b.sepOffset.x);
        const dy = a.curPos.y + a.sepOffset.y - (b.curPos.y + b.sepOffset.y);
        const dz = a.curPos.z + a.sepOffset.z - (b.curPos.z + b.sepOffset.z);
        const d = Math.hypot(dx, dy, dz);
        if (d > 0.001 && d < MIN_SEP) {
          const push = (MIN_SEP - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          const nz = dz / d;
          a.sepOffset.x = THREE.MathUtils.damp(a.sepOffset.x, nx * push, 6.5, dt);
          a.sepOffset.y = THREE.MathUtils.damp(a.sepOffset.y, ny * push + 0.16 * push, 6.5, dt);
          a.sepOffset.z = THREE.MathUtils.damp(a.sepOffset.z, nz * push * 0.6, 6.5, dt);
          b.sepOffset.x = THREE.MathUtils.damp(b.sepOffset.x, -nx * push, 6.5, dt);
          b.sepOffset.y = THREE.MathUtils.damp(b.sepOffset.y, -ny * push - 0.16 * push, 6.5, dt);
          b.sepOffset.z = THREE.MathUtils.damp(b.sepOffset.z, -nz * push * 0.6, 6.5, dt);
        }
      }
    }

    // Resolve live scene FogExp2 density so furMats, detailMats, trails & contact shadows dissolve identically
    const hostScene = resolveHostScene();
    const fogDensity = hostScene?.fog instanceof THREE.FogExp2 ? hostScene.fog.density : 0.0042;

    // Pass 3: apply transforms, smooth spherical turn damping, unified shader uniforms, contact shadows & cloud-wake trails
    feishuFlock.forEach((f, idx) => {
      const gliderOp = f.op || 0.0;
      const gVis = gliderOp > 0.015;
      f.grp.visible = gVis;

      // Smoothly damp glider trail opacity to 0 instead of 1-frame visibility pop
      const targetTrailOp = gVis && f.showTrail ? (0.34 + feishuSwoopBoost * 0.32) * gliderOp : 0.0;
      f.trailOpacity = THREE.MathUtils.damp(
        f.trailOpacity,
        targetTrailOp,
        targetTrailOp > f.trailOpacity ? 10.0 : 5.5,
        dt,
      );
      f.trail.mesh.visible = f.trailOpacity > 0.005;
      if (!f.trail.mesh.visible) {
        f.initialized = false;
        f.trailAccum = 0.0;
      }

      if (!gVis) {
        f.contactShadow.mesh.visible = false;
        if (f.trail.mesh.visible) {
          f.trail.mat.uniforms.uTime!.value = t;
          f.trail.mat.uniforms.uOpacity!.value = f.trailOpacity;
          if (curFog) (f.trail.mat.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
          f.trail.mat.uniforms.uFogDensity!.value = fogDensity;
        }
        return;
      }

      const isPinned = (idx === 0 && isInspecting) || GROUNDED_STATES.has(f.state);
      f.sepOffset.multiplyScalar(Math.exp(-dt * 2.5));
      if (isPinned) {
        _fPos.copy(f.curPos);
        _fNext.copy(f.nextPos);
      } else {
        _fPos.copy(f.curPos).add(f.sepOffset);
        _fNext.copy(f.nextPos).add(f.sepOffset);
        if (feishuInspectMix > 0.08 && _fPos.x > -17.5) {
          const shiftX = THREE.MathUtils.lerp(_fPos.x, -18.8, feishuInspectMix) - _fPos.x;
          _fPos.x += shiftX;
          _fNext.x += shiftX;
        }
        enforceNanyanClearance(_fPos, f.tpl.crossPool);
        enforceNanyanClearance(_fNext, f.tpl.crossPool);
      }

      // Shortest-arc spherical yaw + pitch direction damping -> ZERO 180° antiparallel zero-vector spin/snap!
      _wantDir.subVectors(_fNext, _fPos);
      if (_wantDir.lengthSq() > 1e-6) {
        _wantDir.normalize();
        if (f.smoothLookDir.lengthSq() < 1e-6) {
          f.smoothLookDir.copy(_wantDir);
        } else {
          const curYaw = Math.atan2(f.smoothLookDir.x, f.smoothLookDir.z);
          const curHoriz = Math.hypot(f.smoothLookDir.x, f.smoothLookDir.z);
          const curPitch = Math.atan2(f.smoothLookDir.y, Math.max(1e-4, curHoriz));
          const wantYaw = Math.atan2(_wantDir.x, _wantDir.z);
          const wantHoriz = Math.hypot(_wantDir.x, _wantDir.z);
          const wantPitch = Math.atan2(_wantDir.y, Math.max(1e-4, wantHoriz));
          let dYaw = wantYaw - curYaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          const clampedDt = Math.min(dt, 0.05);
          const turnAlpha = 1.0 - Math.exp(-(isPinned ? 6.8 : 10.5) * clampedDt);
          const maxYawStep = (isPinned ? 4.8 : 6.8) * clampedDt;
          const maxPitchStep = 3.8 * clampedDt;
          const stepYaw = THREE.MathUtils.clamp(dYaw * turnAlpha, -maxYawStep, maxYawStep);
          const stepPitch = THREE.MathUtils.clamp(
            (wantPitch - curPitch) * turnAlpha,
            -maxPitchStep,
            maxPitchStep,
          );
          const nextYaw = curYaw + stepYaw;
          const nextPitch = THREE.MathUtils.clamp(curPitch + stepPitch, -0.78, 0.78);
          const cosP = Math.cos(nextPitch);
          f.smoothLookDir.set(
            Math.sin(nextYaw) * cosP,
            Math.sin(nextPitch),
            Math.cos(nextYaw) * cosP,
          );
        }
        _fNext.copy(_fPos).add(f.smoothLookDir);
      }

      f.grp.position.copy(_fPos);
      f.grp.lookAt(_fNext);
      f.grp.rotateZ(f.curBank);
      f.modelSlot.rotation.x = -f.curPitchOffset;
      f.modelSlot.rotation.y = isPinned
        ? 0.0
        : THREE.MathUtils.clamp(-f.curBank * 0.18, -0.18, 0.18);

      // Update dynamic 0.32m × 0.56m soft radial contact-shadow decal beneath grounded/launching squirrels
      if (f.shadowActive) {
        const elev = Math.max(0.0, _fPos.y - f.shadowSurfaceY);
        const hFade = 1.0 - THREE.MathUtils.smoothstep(elev, 0.02, 0.45);
        const shadowOp = gliderOp * hFade;
        f.contactShadow.mesh.visible = shadowOp > 0.008;
        if (f.contactShadow.mesh.visible) {
          f.contactShadow.mesh.position.set(_fPos.x, f.shadowSurfaceY + 0.005, _fPos.z);
          f.contactShadow.mesh.rotation.y = Math.atan2(f.smoothLookDir.x, f.smoothLookDir.z);
          f.contactShadow.mesh.scale.setScalar(f.scale * (1.0 + elev * 0.45));
          f.contactShadow.mat.uniforms.uOpacity!.value = shadowOp;
          if (curFog) (f.contactShadow.mat.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
          f.contactShadow.mat.uniforms.uFogDensity!.value = fogDensity;
        }
      } else {
        f.contactShadow.mesh.visible = false;
      }

      if (
        !isPinned &&
        !f.nearPassSfxPlayed &&
        f.u > 0.25 &&
        f.u < 0.72 &&
        typeof onPlayFoley === 'function'
      ) {
        const dCam = _fPos.distanceTo(camera.position);
        if (dCam < 16.0) {
          f.nearPassSfxPlayed = true;
          onPlayFoley('feishu_whoosh', {
            pan: THREE.MathUtils.clamp((_fPos.x - camera.position.x) * 0.08, -0.65, 0.65),
            intensity: THREE.MathUtils.clamp(1.0 - dCam / 17.5, 0.3, 0.76),
          });
        }
      }

      // Crisp 0.06s mid-air swap keeping the dominant rig depth-writing -> ZERO dual-transparent X-ray flicker!
      const targetGround = f.useGroundModel && groundModelLoaded ? 1.0 : 0.0;
      const blendStep = dt > 0 ? Math.min(1.0, dt / MODEL_CROSSFADE_SEC) : 1.0;
      if (targetGround > f.groundBlend) {
        f.groundBlend = Math.min(1.0, f.groundBlend + blendStep);
      } else if (targetGround < f.groundBlend) {
        f.groundBlend = Math.max(0.0, f.groundBlend - blendStep);
      }
      const groundWeight = groundModelLoaded ? f.groundBlend : 0.0;
      const glideWeight = 1.0 - groundWeight;
      f.groundSlot.visible = groundWeight > 0.005;
      f.glideSlot.visible = glideWeight > 0.005;

      f.modelSlot.scale.setScalar(
        f.scale * THREE.MathUtils.lerp(1.0, idx === 0 ? 1.08 : 0.92, feishuInspectMix),
      );
      const baseOp = gliderOp >= 0.96 || (idx === 0 && isInspecting) ? 1.0 : gliderOp;
      const groundDominant = groundWeight >= glideWeight;
      const groundOp = groundDominant ? baseOp : baseOp * groundWeight;
      const glideOp = groundDominant ? baseOp * glideWeight : baseOp;
      const groundDepth = groundDominant && baseOp > 0.85;
      const glideDepth = !groundDominant && baseOp > 0.85;
      // Extinguish bright eye catchlights cleanly while blinking or napping (zero glowing white slits!)
      const catchlightFade = 1.0 - THREE.MathUtils.smoothstep(f.curBlink, 0.45, 0.85);
      const inspectMixVal = idx === 0 ? feishuInspectMix : feishuInspectMix * 0.45;

      // Sync unified articulation uniforms onto both rigs without array spread allocations so pose swaps are seamless
      const syncAu = (au: FeishuSharedAnimUniforms, groundPose: number): void => {
        au.uTime.value = t;
        au.uBank.value = f.curBank;
        au.uPerch.value = f.curPerch;
        au.uFlap.value = f.curFlap;
        au.uCrouch.value = f.curCrouch;
        au.uHeadYaw.value = f.curHeadYaw;
        au.uHeadPitch.value = f.curHeadPitch;
        au.uHeadRoll.value = f.curHeadRoll;
        au.uBlink.value = f.curBlink;
        au.uLift.value = f.curLift;
        au.uSpeed.value = f.curSpeedBias;
        au.uRest.value = f.curRest;
        au.uWalkPhase.value = f.curWalkPhase;
        au.uWalkAmp.value = f.curWalkAmp;
        au.uShake.value = 0.0;
        au.uGroundPose.value = groundPose;
      };
      syncAu(f.animUniforms, 0.0);
      syncAu(f.groundAnimUniforms, 1.0);

      if (f.glideSlot.visible) {
        for (let i = 0; i < f.furMats.length; i++) {
          const fm = f.furMats[i]!;
          fm.uniforms.uInspectMix!.value = inspectMixVal;
          fm.uniforms.uOpacity!.value = glideOp;
          fm.uniforms.uFogDensity!.value = fogDensity;
          fm.depthWrite = glideDepth;
          if (curFog) (fm.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
        }
        for (let i = 0; i < f.detailMats.all.length; i++) {
          const dm = f.detailMats.all[i]!;
          const isCatchlight = dm === f.detailMats.catchlight;
          dm.opacity = isCatchlight ? glideOp * catchlightFade : glideOp;
          dm.depthWrite = isCatchlight ? glideDepth && catchlightFade > 0.5 : glideDepth;
        }
      }
      if (f.groundSlot.visible) {
        for (let i = 0; i < f.groundFurMats.length; i++) {
          const fm = f.groundFurMats[i]!;
          fm.uniforms.uInspectMix!.value = inspectMixVal;
          fm.uniforms.uOpacity!.value = groundOp;
          fm.uniforms.uFogDensity!.value = fogDensity;
          fm.depthWrite = groundDepth;
          if (curFog) (fm.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
        }
        for (let i = 0; i < f.groundDetailMats.all.length; i++) {
          const dm = f.groundDetailMats.all[i]!;
          const isCatchlight = dm === f.groundDetailMats.catchlight;
          dm.opacity = isCatchlight ? groundOp * catchlightFade : groundOp;
          dm.depthWrite = isCatchlight ? groundDepth && catchlightFade > 0.5 : groundDepth;
        }
      }

      if (!f.trail.mesh.visible) return;
      f.trail.mat.uniforms.uTime!.value = t;
      f.trail.mat.uniforms.uOpacity!.value = f.trailOpacity;
      if (curFog) (f.trail.mat.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
      f.trail.mat.uniforms.uFogDensity!.value = fogDensity;

      const curPos = f.grp.position;
      if (!f.initialized) {
        for (let i = 0; i <= TRAIL_SEGS; i++) f.history[i]?.copy(curPos);
        f.trailAccum = 0.0;
        f.initialized = true;
      } else if (f.showTrail) {
        f.trailAccum += Math.min(dt, 0.1);
        while (f.trailAccum >= TRAIL_SAMPLE_DT) {
          f.trailAccum -= TRAIL_SAMPLE_DT;
          for (let i = TRAIL_SEGS; i > 0; i--) {
            const prevHist = f.history[i - 1];
            if (prevHist) f.history[i]?.copy(prevHist);
          }
          f.history[0]?.copy(curPos);
        }
        // Keep head segment seamlessly attached to squirrel every rendered frame
        f.history[0]?.copy(curPos);
      }

      const cosB = Math.cos(f.curBank);
      const sinB = Math.sin(f.curBank);
      const posAttr = f.trail.geo.attributes.position as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const cur = f.history[i];
        const prev = f.history[Math.max(0, i - 1)];
        const next = f.history[Math.min(TRAIL_SEGS, i + 1)];
        if (!cur || !prev || !next) continue;
        _fTan.subVectors(prev, next);
        if (_fTan.lengthSq() < 1e-6) _fTan.set(0, 0, -1);
        _fTan.normalize();
        _fSide.crossVectors(_fTan, _fUp).normalize();
        const halfW = (0.14 + (i / TRAIL_SEGS) * 0.2) * f.scale;
        const sx = _fSide.x * cosB * halfW;
        const sy = sinB * halfW * 0.72;
        const sz = _fSide.z * cosB * halfW;
        const pIdx = i * 6;
        posArr[pIdx + 0] = cur.x - sx;
        posArr[pIdx + 1] = cur.y - sy;
        posArr[pIdx + 2] = cur.z - sz;
        posArr[pIdx + 3] = cur.x + sx;
        posArr[pIdx + 4] = cur.y + sy;
        posArr[pIdx + 5] = cur.z + sz;
      }
      posAttr.needsUpdate = true;
    });
  }

  function dispose(): void {
    for (const load of [glideLoad, groundLoad]) {
      if (load.retryTimer !== null) {
        clearTimeout(load.retryTimer);
        load.retryTimer = null;
      }
    }
    contactShadowGeo.dispose();
    for (const f of feishuFlock) {
      for (const fm of f.furMats) fm.dispose?.();
      for (const fm of f.groundFurMats) fm.dispose?.();
      for (const dm of f.detailMats.all) dm.dispose?.();
      for (const dm of f.groundDetailMats.all) dm.dispose?.();
      f.trail.geo?.dispose?.();
      f.trail.mat?.dispose?.();
      f.contactShadow.mat?.dispose?.();
    }
  }

  return {
    feishuGroup: feishuFlock[0]!.grp,
    feishuFlock,
    feishuHit: feishuFlock[0]!.hit,
    FEISHU_PERCH_POS,
    triggerFeishuGlide,
    updateFeishu,
    dispose,
  };
}
