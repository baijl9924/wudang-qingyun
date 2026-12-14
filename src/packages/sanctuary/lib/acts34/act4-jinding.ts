import * as THREE from 'three';
import { TERRACE4_Y as DEFAULT_TERRACE4_Y, type SummitDawnState } from '../../../topography';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import type { Acts34SharedCraft, DeferredTexOptions, PanoramicPhotoOptions } from './shared-craft';
import { createSummitCraneGeometries } from './summit-crane-geometry';
import { attachTianzhuGoldenHall3D, type SummitGoldenHallController } from './summit-golden-hall';

/**
 * acts34/act4-jinding.ts — Act 4 Tianzhu Golden Summit 360° Panoramic Sanctuary (1612M),
 * Swirling 3D Vertex-Displaced Dawn Cloud-Sea, 360° Song-Dynasty Horizon,
 * Celestial Taiji Light-Canopy, 136° Curved Real-Photo Sanctuary Arc,
 * and 7 Gliding Song-Ink Auspicious Cloud Cranes (金顶瑞鹤).
 *
 * All heavy Act 4 textures (/real_v3/rotunda_ancient_scroll_360.webp,
 * /gallery_real/jindian_2025_b.webp, /real_v7/photos/sunrise_wudang.webp,
 * /real_v7/photos/sunset_wudang_a.webp) are strictly deferred behind
 * idempotent ensureAct4AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export type Act4FoleyHandler = (
  type: 'crane_call',
  opts?: { readonly pan?: number; readonly intensity?: number },
) => void;

export interface BuildAct4JindingOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly TERRACE4_Y?: number;
  readonly STAIR3_Z1?: number;
  readonly interactables?: THREE.Object3D[];
  readonly onPlayFoley?: Act4FoleyHandler | null;
}

export interface Act4JindingUpdateOptions {
  readonly summitMix?: number;
  readonly currentP?: number;
  readonly inspectKind?: string | null;
  readonly dawn?: Pick<
    SummitDawnState,
    | 'coldMistMix'
    | 'cloudRimMix'
    | 'curtainUpperOpen'
    | 'curtainLowerOpen'
    | 'ridgeGlintMix'
    | 'hallBodyMix'
  > | null;
  readonly routeBodyLit?: number | null;
  readonly lowTier?: boolean;
  readonly reducedMotion?: boolean;
  readonly camX?: number;
  readonly curDpr?: number;
}

export interface Act4JindingController {
  readonly goldenHallGroup: THREE.Group;
  readonly goldenHallAnchor: THREE.Vector3;
  readonly summitGoldenHall: SummitGoldenHallController;
  readonly SUMMIT_CENTER_Z: number;
  readonly RIM_RADIUS: number;
  setFog(color?: THREE.Color | null): void;
  ensureAct4AssetsLoaded(): void;
  setFarHidden(): void;
  update(t: number, dt: number, camZ: number, options?: Act4JindingUpdateOptions): void;
}

interface DeferredTexBinding {
  readonly url: string;
  readonly opts: DeferredTexOptions;
  readonly mat: THREE.ShaderMaterial;
  readonly onLoad?: (tex: THREE.Texture) => void;
}

interface CurvedPanoramicPanel {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly hitMesh: THREE.Mesh | null;
  loaded: boolean;
  readonly texUrl: string;
}

interface CurvedPanoramicPanelOptions extends PanoramicPhotoOptions {
  readonly texUrl: string;
  readonly centerTheta: number;
  readonly arcRad: number;
  readonly height: number;
  readonly yCenter: number;
  readonly radiusOffset?: number;
  readonly renderOrder?: number;
  readonly clickableKind?: string | null;
  readonly hitHeight?: number | null;
  readonly hitYCenter?: number | null;
  readonly deferLoad?: boolean;
}

interface SummitCloudRingEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly baseAng: number;
  readonly rad: number;
}

interface CraneSpec {
  readonly cx: number;
  readonly rx: number;
  readonly rz: number;
  readonly cz: number;
  readonly yBase: number;
  readonly yAmp: number;
  readonly speed: number;
  readonly phase: number;
  readonly scale: number;
  readonly flap: number;
}

interface SummitCrane {
  readonly spec: CraneSpec;
  readonly grp: THREE.Group;
  readonly wingMat: THREE.ShaderMaterial;
  readonly idx: number;
}

export function buildAct4Jinding({
  root,
  shared,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
  STAIR3_Z1 = -184.0,
  interactables = [],
  onPlayFoley = null,
}: BuildAct4JindingOptions): Act4JindingController {
  const {
    stoneMat,
    baseFogColor,
    nanyanBasaltMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    addSculptedKarstCrag,
    addBox,
    makePanoramicPhotoMat,
  } = shared;

  const PASS_UV_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;

  const SUMMIT_CENTER_Z = -206.2;
  const RIM_RADIUS = 22.0;

  /* --------------------------------------------------------------------------
     4A. CARVED HANBAIYU WHITE-MARBLE SUMERU CIRCULAR RIM BALUSTRADES,
         CEREMONIAL AXIAL MIRROR-POOL STONE CURBS, PALACE LANTERNS & KARST
     -------------------------------------------------------------------------- */
  const summitRimGroup = new THREE.Group();
  summitRimGroup.name = 'SummitCircularRim';
  summitRimGroup.visible = false;
  root.add(summitRimGroup);

  // Deferred weathered Hanbaiyu white-marble balustrade + weathered grey bluestone threshold (ONE unbroken 360° Sky-Mirror pool — ZERO axial curbs!)
  const marblePanelMat = new THREE.MeshStandardMaterial({
    color: 0xd6d1c8,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.38,
    normalScale: new THREE.Vector2(1.95, 1.95),
  });
  const marbleStoneMat = new THREE.MeshStandardMaterial({
    color: 0xdcd7ce,
    roughness: 0.8,
    metalness: 0.02,
    envMapIntensity: 0.36,
    normalScale: new THREE.Vector2(1.35, 1.35),
  });
  const marbleDeckMat = new THREE.MeshStandardMaterial({
    color: 0x72787e,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.28,
    normalScale: new THREE.Vector2(1.65, 1.65),
  });

  // Tightened circular Hanbaiyu Sumeru balustrade spacing (64 carved bays -> finely proportioned Ming imperial rhythm!)
  const rimSegs = 64;
  const rimAngles: number[] = [];
  const postIdxSet = new Set<number>();
  for (let i = 0; i < rimSegs; i++) {
    const aMid = ((i + 0.5) / rimSegs) * Math.PI * 2;
    // Leave clean 7.6m entry opening on south side (+Z) connecting from Three-Heaven-Gates steps
    if (Math.cos(aMid) > 0.945 && Math.abs(Math.sin(aMid)) < 0.24) continue;
    // Leave clean northern arrival opening (-Z) where the 3D Golden Hall marble terrace & Danbi stairs dock flush!
    if (Math.cos(aMid) < -0.972 && Math.abs(Math.sin(aMid)) < 0.235) continue;
    rimAngles.push(aMid);
    postIdxSet.add(i % rimSegs);
    postIdxSet.add((i + 1) % rimSegs);
  }
  const rimPostAngles = Array.from(postIdxSet).map((idx) => (idx / rimSegs) * Math.PI * 2);

  // Exact non-overlapping chord length + InstancedMesh batching (carved Sumeru sill + relief panel + handrail + lotus posts!)
  const rimSegLen = 2 * RIM_RADIUS * Math.sin(Math.PI / rimSegs) - 0.004;
  const postW = 0.24;
  const bayInnerLen = Math.max(0.4, rimSegLen - postW * 0.92);

  const instRimSkirt = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen - 0.004, 0.78, 0.48),
    nanyanBasaltMat,
    rimAngles.length,
  );
  // Continuous Hanbaiyu marble sill plunging -0.20m cleanly into the Sky-Mirror water -> ZERO dark horizontal base gap under circular balustrade!
  const instRimSill = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen + 0.012, 0.42, 0.42),
    marbleStoneMat,
    rimAngles.length,
  );
  const instRimPanel = new THREE.InstancedMesh(
    new THREE.BoxGeometry(bayInnerLen, 0.52, 0.14),
    marblePanelMat,
    rimAngles.length,
  );
  const instRimRail = new THREE.InstancedMesh(
    new THREE.BoxGeometry(bayInnerLen + 0.04, 0.1, 0.26),
    marbleStoneMat,
    rimAngles.length,
  );
  const instRimPost = new THREE.InstancedMesh(
    new THREE.BoxGeometry(postW, 0.94, postW),
    marbleStoneMat,
    rimPostAngles.length,
  );
  const instRimPostCap = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.29, 0.06, 0.29),
    marbleStoneMat,
    rimPostAngles.length,
  );
  const instRimFinial = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.036, 0.098, 0.22, 8),
    marbleStoneMat,
    rimPostAngles.length,
  );

  const _rimDummy = new THREE.Object3D();
  rimAngles.forEach((aMid, idx) => {
    const px = Math.sin(aMid) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * RIM_RADIUS;
    _rimDummy.rotation.set(0, aMid, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y - 0.48, pz);
    _rimDummy.updateMatrix();
    instRimSkirt.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.01, pz);
    _rimDummy.updateMatrix();
    instRimSill.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.48, pz);
    _rimDummy.updateMatrix();
    instRimPanel.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.78, pz);
    _rimDummy.updateMatrix();
    instRimRail.setMatrixAt(idx, _rimDummy.matrix);
  });
  rimPostAngles.forEach((ang, idx) => {
    const px = Math.sin(ang) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(ang) * RIM_RADIUS;
    _rimDummy.rotation.set(0, ang, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y + 0.47, pz);
    _rimDummy.updateMatrix();
    instRimPost.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.97, pz);
    _rimDummy.updateMatrix();
    instRimPostCap.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 1.11, pz);
    _rimDummy.updateMatrix();
    instRimFinial.setMatrixAt(idx, _rimDummy.matrix);
  });
  instRimSkirt.instanceMatrix.needsUpdate = true;
  instRimSill.instanceMatrix.needsUpdate = true;
  instRimPanel.instanceMatrix.needsUpdate = true;
  instRimRail.instanceMatrix.needsUpdate = true;
  instRimPost.instanceMatrix.needsUpdate = true;
  instRimPostCap.instanceMatrix.needsUpdate = true;
  instRimFinial.instanceMatrix.needsUpdate = true;
  summitRimGroup.add(
    instRimSkirt,
    instRimSill,
    instRimPanel,
    instRimRail,
    instRimPost,
    instRimPostCap,
    instRimFinial,
  );

  // Upgrade every circular balustrade finial to sculpted Ming lotus-bud finial when shared arch kit loads
  onMingArchKitReady((kit) => {
    swapGeometrySafe(instRimFinial, kit.lotusFinial);
    rimPostAngles.forEach((ang, idx) => {
      const px = Math.sin(ang) * RIM_RADIUS;
      const pz = SUMMIT_CENTER_Z + Math.cos(ang) * RIM_RADIUS;
      _rimDummy.rotation.set(0, ang, 0);
      _rimDummy.scale.setScalar(1.05);
      _rimDummy.position.set(px, TERRACE4_Y + 0.99, pz);
      _rimDummy.updateMatrix();
      instRimFinial.setMatrixAt(idx, _rimDummy.matrix);
    });
    instRimFinial.instanceMatrix.needsUpdate = true;
  });

  // Submerged Hanbaiyu foundation anchor strictly below waterline (top at TERRACE4_Y - 0.04) so the GLB's continuous carved Hanbaiyu marble Sumeru plinth plunges straight into the Sky-Mirror with ZERO pitch-black waterline rectangles!
  const northApron = addBox(
    summitRimGroup,
    10.8,
    0.42,
    6.9,
    marbleStoneMat,
    0.0,
    TERRACE4_Y - 0.25,
    -232.8,
  );
  northApron.receiveShadow = true;
  const stairWaterSkirt = addBox(
    summitRimGroup,
    3.2,
    0.42,
    1.15,
    marbleStoneMat,
    0.0,
    TERRACE4_Y - 0.25,
    -228.72,
  );
  stairWaterSkirt.receiveShadow = true;

  // Flush weathered Hanbaiyu inner waterline curb sealing the circular balustrade solidly to the Sky-Mirror surface (ZERO black contact gap!)
  const instRimWaterEdge = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen + 0.02, 0.18, 0.36),
    marbleStoneMat,
    rimAngles.length,
  );
  rimAngles.forEach((aMid, idx) => {
    const px = Math.sin(aMid) * (RIM_RADIUS - 0.2);
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * (RIM_RADIUS - 0.2);
    _rimDummy.rotation.set(0, aMid, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y - 0.02, pz);
    _rimDummy.updateMatrix();
    instRimWaterEdge.setMatrixAt(idx, _rimDummy.matrix);
  });
  instRimWaterEdge.instanceMatrix.needsUpdate = true;
  instRimWaterEdge.receiveShadow = true;
  summitRimGroup.add(instRimWaterEdge);

  // Ceremonial Flared Summit Entry Wings connecting Stairway 3 top newels into the circular Hanbaiyu rim
  addBox(
    summitRimGroup,
    6.32,
    0.24,
    0.92,
    marbleDeckMat,
    0.0,
    TERRACE4_Y - 0.105,
    STAIR3_Z1 - 0.42,
  );
  addBox(
    summitRimGroup,
    5.84,
    0.04,
    0.16,
    marbleDeckMat,
    0.0,
    TERRACE4_Y - 0.002,
    STAIR3_Z1 - 0.87,
  );

  const rimGapAngle = (2.0 / rimSegs) * Math.PI * 2;
  const rimEndX = Math.sin(rimGapAngle) * RIM_RADIUS;
  const rimEndZ = SUMMIT_CENTER_Z + Math.cos(rimGapAngle) * RIM_RADIUS;
  for (const sd of [-1, 1] as const) {
    const x0 = sd * 2.92;
    const z0 = STAIR3_Z1 - 0.04;
    const x1 = sd * rimEndX;
    const z1 = rimEndZ;
    const wingLen = Math.hypot(x1 - x0, z1 - z0) + 0.28;
    const wingMidX = (x0 + x1) * 0.5;
    const wingMidZ = (z0 + z1) * 0.5;
    const wingRotY = Math.atan2(x1 - x0, z1 - z0);

    // Solid bluestone/marble triangular deck slab starting strictly outside summitEntryApron (|x| >= 3.16)
    const fillShape = new THREE.Shape();
    fillShape.moveTo(sd * 3.16, -STAIR3_Z1 + 0.04);
    fillShape.lineTo(sd * (rimEndX + 0.12), -rimEndZ);
    const arcSteps = 5;
    for (let ai = 0; ai <= arcSteps; ai++) {
      const xArc = THREE.MathUtils.lerp(rimEndX + 0.04, 3.16, ai / arcSteps);
      const zArc =
        SUMMIT_CENTER_Z +
        Math.sqrt(Math.max(1.0, (RIM_RADIUS - 0.12) * (RIM_RADIUS - 0.12) - xArc * xArc));
      fillShape.lineTo(sd * xArc, -zArc);
    }
    fillShape.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(fillShape, { depth: 0.24, bevelEnabled: false });
    fillGeo.rotateX(-Math.PI / 2);
    const fillDeck = new THREE.Mesh(fillGeo, stoneMat);
    fillDeck.position.set(0, TERRACE4_Y - 0.232, 0);
    summitRimGroup.add(fillDeck);

    addBox(
      summitRimGroup,
      0.46,
      0.78,
      wingLen + 0.04,
      nanyanBasaltMat,
      wingMidX,
      TERRACE4_Y - 0.38,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.38,
      0.22,
      wingLen,
      marbleStoneMat,
      wingMidX,
      TERRACE4_Y + 0.11,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.16,
      0.52,
      wingLen - 0.24,
      marblePanelMat,
      wingMidX,
      TERRACE4_Y + 0.48,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.26,
      0.1,
      wingLen,
      marbleStoneMat,
      wingMidX,
      TERRACE4_Y + 0.78,
      wingMidZ,
      { rotY: wingRotY },
    );
    // Corner terminal Hanbaiyu post cleanly anchoring where the flared entry wing meets the circular rim
    addBox(summitRimGroup, 0.36, 1.0, 0.36, marbleStoneMat, x1, TERRACE4_Y + 0.5, z1);
    addBox(summitRimGroup, 0.42, 0.07, 0.42, marbleStoneMat, x1, TERRACE4_Y + 1.03, z1);
  }

  // Sculpted Tianzhu Peak Rocky Cliff Massif cradling Terrace 4's circular summit rim
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    if (Math.cos(a) > 0.82 && Math.abs(Math.sin(a)) < 0.56) continue;
    const radSpan = Math.cos(a) > 0.45 ? 3.1 : 4.2;
    addSculptedKarstCrag(summitRimGroup, {
      cx: Math.sin(a) * (RIM_RADIUS - 2.2),
      cz: SUMMIT_CENTER_Z + Math.cos(a) * (RIM_RADIUS - 2.2),
      rx: radSpan,
      rz: radSpan,
      yTop: TERRACE4_Y - 0.82,
      yBot: TERRACE4_Y - 8.6,
      segs: 24,
      tiers: 10,
      seed: 90.0 + k * 2.3,
      taperPow: 1.24,
      rectPow: 1.65,
    });
  }

  // Monumental sculpted dark-bronze Ming pagoda palace lanterns with tight warm amber window halation (ZERO skinny sticks or giant fuzzy peach blobs!)
  const lanternBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x27231e,
    roughness: 0.56,
    metalness: 0.72,
    envMapIntensity: 0.52,
  });
  const lanternStonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x525558,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.26,
  });
  // Luminous warm candle-core frosted lantern window shader (deep warm bronze-amber edges near mullions -> flickering golden candle heart — ZERO flat opaque cream-yellow sticker!)
  const lanternWindowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float paneU = fract(vUv.x * 6.0) - 0.5;
        float paneV = vUv.y - 0.44;
        float distEdge = max(abs(paneU) * 2.0, abs(vUv.y - 0.5) * 2.0);
        float flameR2 = paneU * paneU * 5.2 + paneV * paneV * 4.4;
        float flick = 0.93 + 0.07 * sin(uTime * 3.1 + floor(vUv.x * 6.0) * 1.4);
        float flameCore = exp(-flameR2 * 5.8) * flick;
        float warmGlass = exp(-flameR2 * 1.65) * (1.0 - smoothstep(0.68, 0.98, distEdge));
        vec3 borderBronze = vec3(0.14, 0.065, 0.020);
        vec3 amberPane    = vec3(0.86, 0.40, 0.09);
        vec3 candleHeart  = vec3(1.55, 0.98, 0.36);
        vec3 col = mix(borderBronze, amberPane, clamp(warmGlass * 1.15, 0.0, 1.0));
        col = mix(col, candleHeart, clamp(flameCore * 0.92, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const lanternGlowHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.94 + 0.06 * sin(uTime * 2.6);
        // Tight realistic amber window halation (NO giant foggy peach orb!)
        float a = (exp(-r2 * 11.5) * 0.42 + exp(-r2 * 3.8) * 0.14) * (1.0 - smoothstep(0.38, 1.0, r2)) * flick;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.96, 0.46, 0.10), vec3(1.14, 0.78, 0.32), exp(-r2 * 8.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.34));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const addSummitPagodaLantern = (lx: number, baseY: number, lz: number): void => {
    const lg = new THREE.Group();
    lg.position.set(lx, baseY, lz);
    const addCyl = (
      rTop: number,
      rBot: number,
      h: number,
      segs: number,
      yMid: number,
      mat: THREE.Material,
    ): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
      m.position.y = yMid;
      m.castShadow = true;
      m.receiveShadow = true;
      lg.add(m);
    };
    // Carved stepped octagonal weathered stone plinth grounded cleanly -0.08m into the terrace deck
    addCyl(0.34, 0.38, 0.22, 8, 0.03, lanternStonePlinthMat);
    addCyl(0.25, 0.3, 0.13, 8, 0.2, lanternStonePlinthMat);
    // Sturdy fluted dark-bronze Ming pedestal & lotus collar (NOT a skinny stick!)
    addCyl(0.14, 0.21, 0.16, 8, 0.34, lanternBronzeMat);
    addCyl(0.088, 0.11, 0.62, 8, 0.72, lanternBronzeMat);
    addCyl(0.24, 0.12, 0.12, 6, 1.08, lanternBronzeMat); // carved hexagonal lotus lantern tray
    // Warm amber frosted lantern window chamber + 6 dark-bronze corner mullions & horizontal lattice
    addCyl(0.19, 0.19, 0.42, 6, 1.35, lanternWindowMat);
    for (let si = 0; si < 6; si++) {
      const ang = (si / 6) * Math.PI * 2;
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.44, 0.036), lanternBronzeMat);
      stile.position.set(Math.sin(ang) * 0.205, 1.35, Math.cos(ang) * 0.205);
      stile.rotation.y = ang;
      lg.add(stile);
    }
    addCyl(0.225, 0.225, 0.035, 6, 1.35, lanternBronzeMat); // mid lattice band
    addCyl(0.235, 0.235, 0.05, 6, 1.57, lanternBronzeMat); // upper frieze cornice
    // Sweeping 2-tier upturned hexagonal dark-bronze Ming pagoda roof (攒尖亭顶) + bronze lotus spire finial!
    addCyl(0.21, 0.44, 0.18, 6, 1.68, lanternBronzeMat);
    addCyl(0.06, 0.23, 0.16, 6, 1.84, lanternBronzeMat);
    addCyl(0.014, 0.055, 0.18, 8, 1.99, lanternBronzeMat);
    summitRimGroup.add(lg);
  };

  for (const deg of [45, 151, 209, 315] as const) {
    const rad = (deg * Math.PI) / 180;
    const lx = Math.sin(rad) * (RIM_RADIUS - 0.62);
    const lz = SUMMIT_CENTER_Z + Math.cos(rad) * (RIM_RADIUS - 0.62);
    addSummitPagodaLantern(lx, TERRACE4_Y, lz);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), lanternGlowHaloMat);
    halo.position.set(lx, TERRACE4_Y + 1.35, lz);
    halo.lookAt(0, TERRACE4_Y + 1.85, SUMMIT_CENTER_Z + 8.0);
    halo.renderOrder = 4;
    summitRimGroup.add(halo);
  }

  /* --------------------------------------------------------------------------
     4B. 360° 3D VERTEX-DISPLACED DAWN CLOUD-SEA + CLOUD RING + DAWN HALO
     -------------------------------------------------------------------------- */
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
      uWarmMix: { value: 0.0 },
      uRimWarm: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      float waveHeight(vec2 q, float t) {
        float w1 = sin(q.x * 0.052 + t * 0.28) * cos(q.y * 0.048 - t * 0.22);
        float w2 = sin((q.x * 0.092 - q.y * 0.074) + t * 0.36) * 0.55;
        float w3 = cos((q.x * 0.145 + q.y * 0.125) - t * 0.44) * 0.28;
        return (w1 + w2 + w3);
      }

      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        // Keep billowing cloud-sea valley floor cleanly below the balustrade & surrounding pine-forested peaks (r > 0.16)
        float ampMask = smoothstep(0.16, 0.30, r) * (1.0 - smoothstep(0.62, 0.92, r));
        float h0 = waveHeight(p.xy, uTime);
        float eps = 1.6;
        float hx = waveHeight(p.xy + vec2(eps, 0.0), uTime);
        float hy = waveHeight(p.xy + vec2(0.0, eps), uTime);
        float amp = 1.45 * ampMask;
        p.z += h0 * amp; // plane rotated -PI/2 around X -> local +Z displaces world +Y!

        // Analytical displaced cloud-billow normal in world space
        float dX = ((hx - h0) / eps) * amp;
        float dZ = -((hy - h0) / eps) * amp;
        vBillowN = normalize(vec3(-dX, 1.0, -dZ));
        vCrest = clamp(h0 * 0.42 + 0.5, 0.0, 1.0);

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uSummitMix;
      uniform float uWarmMix;
      uniform float uRimWarm;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        // Dual-layer real photographic billowing cloud-sea combined with true 3D vertex wave relief!
        vec2 uv1 = vW.xz * 0.013 + vec2(uTime * 0.006, -uTime * 0.004);
        vec2 uv2 = vW.xz * 0.025 - vec2(uTime * 0.004, uTime * 0.005);
        float c1 = texture2D(uMap, uv1).r;
        float c2 = texture2D(uMap, uv2).r;
        float texBillow = smoothstep(0.28, 0.85, c1 * 0.65 + c2 * 0.35);
        float billows = clamp(mix(texBillow, vCrest, 0.38), 0.0, 1.0);

        // Directional golden dawn sun scattering across billowing 3D cloud-sea valley pillows (Shot A cool silver-blue mist -> Shot B molten violet-gold sunrise sea!)
        vec3 sunDir = normalize(vec3(-0.18, 0.44, -0.88));
        float sunFace = clamp(dot(normalize(vBillowN), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sunAngle = clamp((-centered.y + 0.64) * 0.76, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.11, 0.17, 0.29), vec3(0.22, 0.17, 0.27), uWarmMix);
        vec3 pillowCol = mix(vec3(0.56, 0.64, 0.78), vec3(1.04, 0.70, 0.40), uWarmMix);
        vec3 col = mix(troughCol, pillowCol, clamp(billows * (0.58 + 0.48 * sunFace), 0.0, 1.0));
        col += vec3(0.38, 0.19, 0.05) * sunAngle * billows * sunFace * max(uWarmMix, uRimWarm * 0.68);

        float innerFade = smoothstep(0.145, 0.215, r);
        float outerFade = 1.0 - smoothstep(0.38, 0.74, r);
        // Smooth analytical Stairway 3 corridor clearance so billowing cloud-sea hugs the flanks without hard tread Z-cuts!
        float inStairZ = smoothstep(-186.5, -183.5, vW.z) * (1.0 - smoothstep(-161.5, -157.5, vW.z));
        float stairCorridorClear = 1.0 - inStairZ * (1.0 - smoothstep(3.2, 7.2, abs(vW.x)));
        float reveal = smoothstep(0.02, 0.54, uSummitMix);
        float a = innerFade * outerFade * stairCorridorClear * (0.68 + 0.30 * billows) * reveal;
        if (a < 0.005) discard;
        vec3 horizonTint = mix(vec3(0.18, 0.25, 0.38), vec3(0.86, 0.56, 0.34), uWarmMix);
        col = mix(col, horizonTint, smoothstep(0.46, 0.76, r) * 0.32);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.90));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  registerCloudSeaUniform(cloudSeaMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 96, 96), cloudSeaMat);
  cloudSeaMesh.rotation.x = -Math.PI / 2;
  cloudSeaMesh.position.set(0, TERRACE4_Y - 3.6, SUMMIT_CENTER_Z);
  cloudSeaMesh.renderOrder = 2;
  cloudSeaMesh.visible = false;
  root.add(cloudSeaMesh);

  // Rich 3-tier billowing 3D Sea of Clouds (云海/云瀑) cascading across the valleys & lapping below the circular Hanbaiyu balustrade!
  const summitCloudRing: SummitCloudRingEntry[] = [];
  const cloudBankRings: ReadonlyArray<{
    readonly count: number;
    readonly radMin: number;
    readonly radSpan: number;
    readonly w: number;
    readonly h: number;
    readonly yBase: number;
    readonly yJitter: number;
    readonly op: number;
    readonly renderOrder: number;
  }> = [
    // Tier 1: Near-balustrade billowing cloud-sea cushions rolling right below the circular Hanbaiyu rim!
    {
      count: 14,
      radMin: RIM_RADIUS + 8.0,
      radSpan: 5.5,
      w: 24.0,
      h: 6.4,
      yBase: TERRACE4_Y - 1.6,
      yJitter: 0.85,
      op: 0.9,
      renderOrder: 3,
    },
    // Tier 2: Mid-valley swirling cloud cascades weaving organically between the flanking pine-forested Wudang peaks!
    {
      count: 12,
      radMin: RIM_RADIUS + 20.5,
      radSpan: 8.0,
      w: 34.0,
      h: 8.6,
      yBase: TERRACE4_Y - 0.7,
      yJitter: 1.1,
      op: 0.86,
      renderOrder: 3,
    },
    // Tier 3: Distant horizon cloud-sea swells cradling the jagged distant karst peaks in luminous dawn mist!
    {
      count: 10,
      radMin: RIM_RADIUS + 36.0,
      radSpan: 9.0,
      w: 46.0,
      h: 10.2,
      yBase: TERRACE4_Y + 0.1,
      yJitter: 1.25,
      op: 0.78,
      renderOrder: 2,
    },
  ];
  let cloudBankSeq = 0;
  for (const ring of cloudBankRings) {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + (ring.w < 28 ? 0.22 : ring.w < 38 ? 0.54 : 0.86);
      // Clear corridor directly in front/behind Golden Hall so cloud banks billow around left & right valleys without crossing the hall!
      if (Math.cos(ang) < -0.92 && Math.abs(Math.sin(ang)) < 0.34) {
        continue;
      }
      const rad = ring.radMin + ((i * 37) % 10) * 0.1 * ring.radSpan;
      // Use clean RGBA transparent cumulus puff textures (indices 2 & 3 -> cloud_puff_3 / cloud_puff_4) for zero dark-box edges!
      const puffIdx =
        puffTexs.length >= 4 ? 2 + (cloudBankSeq % 2) : cloudBankSeq % Math.max(1, puffTexs.length);
      const tex = puffTexs[puffIdx] ?? photoFallbackTex;
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uTime: { value: 0 },
          uWarm: { value: 0.9 },
          uStrength: { value: 0.0 },
          uSeed: { value: cloudBankSeq * 1.73 },
          uRingOp: { value: ring.op },
        },
        vertexShader: PASS_UV_VERT,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform float uWarm;
          uniform float uStrength;
          uniform float uSeed;
          uniform float uRingOp;
          varying vec2 vUv;
          void main() {
            if (uStrength < 0.008) discard;
            vec2 c = (vUv - 0.5) * 2.0;
            float env = (1.0 - smoothstep(0.10, 0.96, abs(c.x))) * smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
            if (env < 0.006) discard;
            vec2 u1 = clamp(vUv * vec2(0.96, 0.96) + vec2(0.02 + sin(uTime * 0.05 + uSeed) * 0.02, 0.02), 0.01, 0.99);
            vec2 u2 = clamp(vec2(1.0 - vUv.x, vUv.y) * vec2(0.92, 0.92) + vec2(0.04, 0.04), 0.01, 0.99);
            vec4 tx1 = texture2D(uMap, u1);
            vec4 tx2 = texture2D(uMap, u2);
            float billow = smoothstep(0.08, 0.82, tx1.a * 0.68 + tx2.a * 0.32);
            // Sculpted volumetric Sea-of-Clouds: luminous moonlit silver-blue billows in twilight -> rose-mauve troughs & glowing apricot-gold crests at sunrise!
            vec3 trough   = mix(vec3(0.16, 0.23, 0.37), vec3(0.32, 0.24, 0.34), uWarm);
            vec3 midPuff  = mix(vec3(0.38, 0.48, 0.65), vec3(0.84, 0.56, 0.38), uWarm);
            vec3 sunCrest = mix(vec3(0.68, 0.77, 0.89), vec3(1.24, 0.88, 0.54), uWarm);
            float hLit = clamp(vUv.y * 0.58 + billow * 0.52, 0.0, 1.0);
            vec3 col = mix(trough, midPuff, smoothstep(0.08, 0.54, hLit));
            col = mix(col, sunCrest, smoothstep(0.48, 0.92, hLit));
            float a = billow * env * uStrength * uRingOp;
            if (a < 0.008) discard;
            gl_FragColor = vec4(col, clamp(a, 0.0, 0.88));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      registerPuffUniform(puffIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ring.w, ring.h), mat);
      const yOff = Math.sin(cloudBankSeq * 2.1) * ring.yJitter;
      mesh.position.set(
        Math.sin(ang) * rad,
        ring.yBase + yOff,
        SUMMIT_CENTER_Z + Math.cos(ang) * rad,
      );
      mesh.lookAt(0, TERRACE4_Y + 1.8, SUMMIT_CENTER_Z);
      mesh.renderOrder = ring.renderOrder;
      mesh.visible = false;
      root.add(mesh);
      summitCloudRing.push({ mesh, mat, baseAng: ang, rad });
      cloudBankSeq++;
    }
  }

  // Linear-Space Calibrated Painterly Golden-Dawn Sky & Sculpted Volumetric Cumulus Cloud Canopy (ZERO center seam!)
  const summitSkyCloudsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uWarmMix: { value: 0 },
      uSummitMix: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWarmMix;
      uniform float uSummitMix;
      varying vec3 vDir;

      float scHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float scNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x),
          mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float scFbm(vec2 p) {
        float v = 0.50 * scNoise(p);
        p = mat2(0.80, -0.60, 0.60, 0.80) * p * 2.06 + vec2(3.1, 1.7);
        v += 0.27 * scNoise(p);
        p = mat2(0.84, 0.54, -0.54, 0.84) * p * 2.10 + vec2(7.4, 4.2);
        v += 0.14 * scNoise(p);
        p = mat2(0.76, -0.65, 0.65, 0.76) * p * 2.14 + vec2(1.9, 6.3);
        v += 0.09 * scNoise(p);
        return v;
      }

      void main() {
        float env = smoothstep(0.04, 0.52, uSummitMix);
        if (env < 0.005) discard;
        float h = clamp(vDir.y, 0.0, 1.0);
        if (h < 0.005) discard;
        float az = atan(vDir.x, -vDir.z); // 0 = north directly behind Golden Hall & Xuanwu
        float forwardMask = smoothstep(-0.30, 0.35, -vDir.z);

        // Pure translucent backlit cumulus cloud accents harmonizing with upgraded photographic skyDomeMat (ZERO opaque sky overwrite, ZERO Shot B daytime star dots!)
        vec2 cUv = vec2(vDir.x * 3.5 + uTime * 0.005, h * 6.8);
        vec2 cWarp = vec2(scFbm(cUv * 1.35 + vec2(1.4, 2.8)) - 0.5, scFbm(cUv * 1.35 + vec2(5.2, 0.9)) - 0.5);
        float cDensity = scFbm(cUv + cWarp * 0.82);
        float cDetail = scFbm(cUv * 2.6 - cWarp * 0.48);
        float puffField = cDensity * 0.68 + cDetail * 0.32;

        // Flanking sculpted cumulus banks on left & right shoulders (|az| ~ 0.16..0.62) leaving open photographic sky cleanly behind Xuanwu!
        float flankWeight = 0.22 + 0.78 * smoothstep(0.14, 0.44, abs(az));
        float cloudBandY = smoothstep(0.04, 0.11, h) * (1.0 - smoothstep(0.24, 0.40, h));
        float cloudMask = smoothstep(0.42, 0.70, puffField * (0.72 + 0.44 * flankWeight)) * cloudBandY;

        vec2 toSun = vec2(-vDir.x, 0.08 - h);
        float sunDist = length(vec2(vDir.x * 1.45, (h - 0.08) * 2.4));
        vec2 sunStep = (toSun / max(length(toSun), 0.12)) * 0.20;
        float cTowardSun = scFbm((cUv + sunStep) + cWarp * 0.82);
        float selfLit = clamp((cDensity - cTowardSun) * 3.6 + 0.36, 0.0, 1.0);
        float sunProximity = exp(-sunDist * sunDist * 2.1);

        // Cool slate-indigo twilight clouds (Shot A) -> dramatic dark cool-violet-bellied vs fiery amber-gold-rimmed cumulus (Shot B) + serene cool steel-blue upper sky deepen!
        vec3 cloudBelly = mix(vec3(0.06, 0.095, 0.185), vec3(0.09, 0.08, 0.16), uWarmMix);
        vec3 cloudMid   = mix(vec3(0.15, 0.22, 0.34), vec3(0.46, 0.26, 0.24), uWarmMix);
        vec3 cloudRim   = mix(vec3(0.32, 0.40, 0.54), vec3(1.28, 0.66, 0.20), uWarmMix);
        vec3 cloudCol = mix(cloudBelly, cloudMid, smoothstep(0.22, 0.70, selfLit));
        float rimWeight = clamp(sunProximity * (0.48 + 0.52 * selfLit) + (1.0 - smoothstep(0.05, 0.20, h)) * 0.28, 0.0, 1.0);
        cloudCol = mix(cloudCol, cloudRim, rimWeight * (0.42 + 0.58 * (1.0 - smoothstep(0.44, 0.76, cDensity))));

        // Gentle cool steel-blue upper-sky richness in Shot B (h > 0.17) so backlit cumulus Xuanwu & golden sunrise clouds POP dramatically (ZERO daytime stars!)
        float upperSteelMask = smoothstep(0.16, 0.34, h) * uWarmMix;
        vec3 upperSteelCol = vec3(0.068, 0.125, 0.265);
        vec3 outCol = mix(upperSteelCol, cloudCol, clamp(cloudMask * 1.15, 0.0, 1.0));
        float horizonFade = smoothstep(0.005, 0.055, h) * (1.0 - smoothstep(0.68, 0.94, h));
        float alpha = clamp(max(cloudMask * mix(0.26, 0.78, uWarmMix), upperSteelMask * 0.58) * horizonFade * forwardMask * env, 0.0, 0.80);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(outCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const summitSkyCloudsDome = new THREE.Mesh(
    new THREE.SphereGeometry(118.0, 48, 24),
    summitSkyCloudsMat,
  );
  summitSkyCloudsDome.position.set(0, TERRACE4_Y - 2.0, SUMMIT_CENTER_Z);
  summitSkyCloudsDome.renderOrder = 0;
  summitSkyCloudsDome.visible = false;
  root.add(summitSkyCloudsDome);

  // Dramatic sculpted backlit sunrise cumulus shoulder clouds framing Shot B's left & right mid-sky (act4_target_b.jpg: deep cool plum-violet bellies + incandescent molten-gold inner rims facing the ridge sunburst!)
  const upperSkyClouds: Array<{
    readonly mesh: THREE.Mesh;
    readonly mat: THREE.ShaderMaterial;
    readonly baseX: number;
    readonly phase: number;
    readonly baseOp: number;
  }> = [];
  const upperCloudSpecs = [
    {
      x: -23.5,
      y: TERRACE4_Y + 12.6,
      z: -252.5,
      w: 32.0,
      h: 16.0,
      op: 0.88,
      texIdx: 2,
      phase: 0.3,
      sunSide: 1.0,
    },
    {
      x: 24.0,
      y: TERRACE4_Y + 12.2,
      z: -253.0,
      w: 33.0,
      h: 16.0,
      op: 0.88,
      texIdx: 3,
      phase: 1.9,
      sunSide: -1.0,
    },
    {
      x: -14.8,
      y: TERRACE4_Y + 9.2,
      z: -254.0,
      w: 22.0,
      h: 11.0,
      op: 0.72,
      texIdx: 3,
      phase: 3.4,
      sunSide: 1.0,
    },
    {
      x: 15.2,
      y: TERRACE4_Y + 9.0,
      z: -254.5,
      w: 22.0,
      h: 11.0,
      op: 0.72,
      texIdx: 2,
      phase: 5.1,
      sunSide: -1.0,
    },
  ] as const;
  for (const uc of upperCloudSpecs) {
    const tex = puffTexs[uc.texIdx % Math.max(1, puffTexs.length)] ?? photoFallbackTex;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uWarm: { value: 0.85 },
        uSunSide: { value: uc.sunSide },
        uSeed: { value: uc.phase * 2.13 },
      },
      vertexShader: PASS_UV_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uWarm;
        uniform float uSunSide;
        uniform float uSeed;
        varying vec2 vUv;

        float ucHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ucNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(ucHash(i), ucHash(i + vec2(1.0, 0.0)), f.x),
            mix(ucHash(i + vec2(0.0, 1.0)), ucHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float ucFbm(vec2 p) {
          float v = 0.52 * ucNoise(p);
          p = mat2(0.80, -0.60, 0.60, 0.80) * p * 2.05 + vec2(3.1, 1.7);
          v += 0.28 * ucNoise(p);
          p = mat2(0.82, 0.57, -0.57, 0.82) * p * 2.12 + vec2(6.4, 4.1);
          v += 0.20 * ucNoise(p);
          return v;
        }

        void main() {
          if (uOpacity < 0.006) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c * vec2(1.02, 1.15), c * vec2(1.02, 1.15));
          if (r2 > 0.98) discard;
          float oval = pow(max(1.0 - smoothstep(0.04, 0.96, r2), 0.0001), 0.95);
          vec2 q = c * vec2(2.3, 2.0) + vec2(uSeed * 2.7 + uTime * 0.015, uSeed * 1.3);
          float w = ucFbm(q * 0.85 + vec2(1.4, -2.1)) - 0.5;
          float d1 = ucFbm(q + vec2(w, -w) * 0.95);
          float d2 = ucFbm(q * 2.1 - vec2(w * 0.6, w * 0.6));
          float billow = d1 * 0.66 + d2 * 0.34;
          float cloudMask = smoothstep(0.24, 0.68, oval * 0.88 + (billow - 0.38) * 0.72) * smoothstep(0.0, 0.22, oval);
          if (cloudMask < 0.01) discard;

          // Backlit volumetric sunrise cumulus shading: deep cool violet-slate belly away from sun vs blazing molten-gold inner silver-lining!
          float towardSun = clamp(0.42 + uSunSide * c.x * 0.58 + (0.5 - vUv.y) * 0.42, 0.0, 1.0);
          float coreDepth = smoothstep(0.26, 0.84, cloudMask) * (1.0 - towardSun * 0.55);
          float silverEdge = smoothstep(0.06, 0.46, cloudMask) * (1.0 - smoothstep(0.40, 0.86, coreDepth));
          vec3 shadowCloud = mix(vec3(0.08, 0.11, 0.19), vec3(0.14, 0.11, 0.21), uWarm);
          vec3 midCloud    = mix(vec3(0.22, 0.28, 0.40), vec3(0.56, 0.36, 0.36), uWarm);
          vec3 rimCloud    = mix(vec3(0.46, 0.54, 0.68), vec3(1.48, 0.92, 0.38), uWarm);
          vec3 col = mix(shadowCloud, midCloud, smoothstep(0.16, 0.72, (1.0 - coreDepth) * 0.55 + billow * 0.45));
          col = mix(col, rimCloud, clamp(silverEdge * (0.44 + 0.66 * towardSun) + pow(max(towardSun, 0.0001), 2.2) * 0.36, 0.0, 1.0));
          float a = clamp(cloudMask * uOpacity, 0.0, 0.86);
          if (a < 0.008) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    registerPuffUniform(uc.texIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(uc.w, uc.h), mat);
    mesh.position.set(uc.x, uc.y, uc.z);
    mesh.renderOrder = 1;
    mesh.visible = false;
    root.add(mesh);
    upperSkyClouds.push({ mesh, mat, baseX: uc.x, phase: uc.phase, baseOp: uc.op });
  }

  // Subtle warm golden-amber crepuscular mist bloom behind Xuanwu (lets Coordinator's deep steel-indigo skyDomeMat & cloud-occluded god-rays shine 100% unwashed!)
  const dawnHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 origin = vec2(0.50, 0.24);
        vec2 d = (vUv - origin) * vec2(1.65, 1.32);
        float r2 = dot(d, d);
        float r = sqrt(r2);
        if (r > 1.02) discard;
        float ang = r > 1e-4 ? atan(d.y, d.x) : 0.0;

        float innerSun = exp(-r2 * 145.0) * 0.30;
        float softMist = exp(-r2 * 22.0) * 0.09;
        float asymCloudBreak = smoothstep(0.22, 0.94, 0.5 + 0.5 * cos(ang * 4.0 - 0.35 + sin(ang * 2.0) * 0.75));
        float upperFan = smoothstep(-0.02, 0.20, d.y);
        float broadShaft = asymCloudBreak * smoothstep(0.06, 0.22, r) * (1.0 - smoothstep(0.30, 0.90, r)) * upperFan * 0.16;

        float shimmer = 0.96 + 0.04 * sin(uTime * 0.36);
        float radialMask = 1.0 - smoothstep(0.52, 1.0, r);
        float env = smoothstep(0.02, 0.48, uSummitMix);
        float intensity = (innerSun + softMist + broadShaft) * shimmer * radialMask * env;

        vec3 rayCol = vec3(1.18, 0.64, 0.18);
        vec3 coreCol = vec3(1.52, 0.96, 0.36);
        vec3 col = mix(rayCol, coreCol, clamp(exp(-r2 * 38.0), 0.0, 1.0));

        float alpha = clamp(intensity * 0.30, 0.0, 0.28);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(118, 56), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 25.0, -251.0);
  dawnHalo.renderOrder = 1;
  dawnHalo.visible = false;
  root.add(dawnHalo);

  // Restrained warm golden dawn rim glow behind the main ridge (soft poetic backlight — NEVER a blinding white fireball bleaching Xuanwu!)
  const ridgeSunStarMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        float r = sqrt(r2);
        if (r > 1.0) discard;
        float env = smoothstep(0.08, 0.58, uSummitMix);
        if (env < 0.005) discard;
        float ang = atan(d.y, d.x);
        float aboveRidge = smoothstep(-0.32, 0.14, d.y);
        float core = exp(-r2 * 48.0) * 0.46;
        float innerHalo = exp(-r2 * 14.0) * 0.22;
        float warmAura = exp(-r2 * 4.6) * 0.14 * smoothstep(-0.18, 0.28, d.y);
        float softRays = (0.55 + 0.45 * cos(ang * 6.0 + 0.4) * cos(ang * 3.0 - 0.2))
          * exp(-r2 * 3.8) * smoothstep(-0.04, 0.34, d.y) * 0.08;
        float flick = 0.97 + 0.03 * sin(uTime * 1.4);
        float intensity = (core + innerHalo + warmAura + softRays) * (1.0 - smoothstep(0.46, 1.0, r)) * aboveRidge * flick * env;
        vec3 col = mix(vec3(1.06, 0.62, 0.20), vec3(1.34, 0.96, 0.48), clamp(exp(-r2 * 30.0), 0.0, 1.0));
        float alpha = clamp(intensity * 0.62, 0.0, 0.32);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ridgeSunStar = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2), ridgeSunStarMat);
  ridgeSunStar.position.set(0.0, TERRACE4_Y + 9.0, -232.25);
  ridgeSunStar.renderOrder = 6;
  ridgeSunStar.visible = false;
  root.add(ridgeSunStar);

  // Distant Misty Wudang Karst Mountain Silhouettes behind the valley Sea of Clouds (speckle-free atmospheric depth!)
  const summitPeaksMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uLoaded: { value: 0.0 },
      uTime: { value: 0 },
      uWarmMix: { value: 0 },
      uSummitMix: { value: 0 },
      uFogColor: { value: baseFogColor.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalDir;
      void main() {
        vUv = uv;
        vLocalDir = normalize(vec3(position.x, 0.0, position.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uLoaded;
      uniform float uTime;
      uniform float uWarmMix;
      uniform float uSummitMix;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vLocalDir;

      void main() {
        float vis = smoothstep(0.04, 0.48, uSummitMix);
        if (vis < 0.005 || uLoaded < 0.5) discard;
        float az = atan(vLocalDir.x, -vLocalDir.z); // 0 = directly north behind Golden Hall
        float y = vUv.y;

        // Linear multi-ridge Wudang karst silhouette mapping across entire front viewport (showcasing craggy Wudang peaks rising above the valley Sea of Clouds!)
        float frontU = clamp((az + 0.90) / 1.80, 0.0, 1.0);
        float texU = mix(0.04, 0.96, frontU);
        float centerDip = mix(0.28, 0.02, smoothstep(0.14, 0.42, abs(az)));
        float texV = clamp(mix(0.14, 0.98, y) + centerDip, 0.01, 0.99);
        vec4 pk = texture2D(uMap, vec2(texU, texV));
        if (pk.a < 0.04) discard;

        // Dreamy 1612m misty distant Wudang mountain silhouettes fused softly into alpine cloud-sea & horizon fog (zero sharp cardboard cutouts!)
        float lum = min(dot(pk.rgb, vec3(0.30, 0.58, 0.12)), 0.42) / 0.42;
        vec3 coolDist = mix(vec3(0.11, 0.18, 0.32), vec3(0.24, 0.34, 0.50), lum);
        coolDist = mix(coolDist, uFogColor * 0.94, 0.42);
        vec3 warmDist = mix(vec3(0.14, 0.16, 0.20), vec3(0.34, 0.31, 0.28), lum);
        float sunSide = exp(-az * az * 1.8);
        warmDist += vec3(0.22, 0.13, 0.06) * (0.22 + 0.78 * sunSide);
        warmDist = mix(warmDist, uFogColor * 0.96, 0.34);
        vec3 col = mix(coolDist, warmDist, uWarmMix);

        // Luminous Sea-of-Clouds valley mist wrapping lower distant mountain bases
        float wisp = 0.5 + 0.5 * sin(az * 9.0 + uTime * 0.08 + y * 8.0);
        float baseMist = 1.0 - smoothstep(0.08, 0.44 + 0.08 * wisp, y);
        vec3 mistCol = mix(mix(uFogColor * 0.96, vec3(0.42, 0.52, 0.68), 0.38), vec3(0.96, 0.78, 0.56), uWarmMix);
        col = mix(col, mistCol, baseMist * 0.88);

        float botFade = smoothstep(0.0, 0.08, y);
        float topFade = 1.0 - smoothstep(0.80, 0.98, y);
        float alpha = pk.a * botFade * topFade * vis * mix(0.74, 0.72, uWarmMix);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(summitPeaksMat);
  const summitPeakHorizon = new THREE.Mesh(
    new THREE.CylinderGeometry(72.0, 72.0, 23.0, 96, 1, true),
    summitPeaksMat,
  );
  summitPeakHorizon.position.set(0, TERRACE4_Y + 3.6, SUMMIT_CENTER_Z);
  summitPeakHorizon.renderOrder = 1;
  summitPeakHorizon.visible = false;
  root.add(summitPeakHorizon);

  /* --------------------------------------------------------------------------
     4C. 360° OUTER SONG-DYNASTY GOLDEN HORIZON + CELESTIAL TAIJI SKY-CANOPY
         + SEAMLESS 136° CURVED REAL-PHOTO GOLDEN SUMMIT SANCTUARY ARC
     -------------------------------------------------------------------------- */
  const act4DeferredTexBindings: DeferredTexBinding[] = [];

  // Outer 360° Continuous Song-Dynasty Panoramic Mountain Horizon (《千里江山图》 Public Domain)
  const outerScrollMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uFogColor: { value: baseFogColor.clone() },
      uSummitMix: { value: 0.0 },
    },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec3 tx = texture2D(uMap, vec2(vUv.x, vUv.y)).rgb;
        float lum = dot(tx, vec3(0.299, 0.587, 0.114));
        vec3 gilded = mix(vec3(lum) * vec3(0.95, 0.88, 0.76), tx * vec3(1.06, 0.96, 0.80), 0.72);
        vec3 col = mix(gilded, uFogColor, 0.28);
        float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float a = vFade * smoothstep(0.04, 0.62, uSummitMix) * 0.68;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(outerScrollMat);
  act4DeferredTexBindings.push({
    url: '/real_v3/rotunda_ancient_scroll_360.webp',
    opts: { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping },
    mat: outerScrollMat,
  });

  const outerHorizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(54.0, 54.0, 22.0, 72, 1, true),
    outerScrollMat,
  );
  outerHorizonRing.position.set(0, TERRACE4_Y + 6.8, SUMMIT_CENTER_Z);
  outerHorizonRing.visible = false;
  root.add(outerHorizonRing);

  // Celestial Overhead Rotating Golden Taiji & Bagua Astronomical Light-Halo
  const taijiCanopyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = r > 1e-4 ? atan(p.y, p.x) : 0.0;
        float rot = uTime * 0.09;
        float ca = cos(rot), sa = sin(rot);
        vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        // Delicate astronomical rings & 8-direction Bagua compass ticks
        float dOuter = (r - 0.78) * 42.0;
        float dInner = (r - 0.52) * 38.0;
        float dCore  = (r - 0.26) * 34.0;
        float ringOuter = exp(-(dOuter * dOuter)) * 0.65;
        float ringInner = exp(-(dInner * dInner)) * 0.55;
        float ringCore  = exp(-(dCore * dCore)) * 0.35;
        float sector8 = smoothstep(0.92, 0.99, abs(cos((ang - rot) * 4.0))) * smoothstep(0.54, 0.58, r) * (1.0 - smoothstep(0.74, 0.78, r));

        // Ethereal Yin-Yang S-curve light filament inside r < 0.52
        float sCurveX = sin(clamp(pr.y / 0.52, -1.0, 1.0) * 3.14159) * 0.19;
        float sDist = abs(pr.x - sCurveX) * 26.0;
        float taijiArc = exp(-(sDist * sDist)) * (1.0 - smoothstep(0.46, 0.53, r)) * 0.52;
        float dEyeA = length(pr - vec2(0.0, 0.25)) * 20.0;
        float dEyeB = length(pr - vec2(0.0, -0.25)) * 20.0;
        float eyeA = exp(-(dEyeA * dEyeA)) * 0.58;
        float eyeB = exp(-(dEyeB * dEyeB)) * 0.35;

        float haloGlow = exp(-r * r * 3.2) * 0.16;
        float intensity = (ringOuter + ringInner + ringCore + sector8 * 0.38 + taijiArc + eyeA + eyeB + haloGlow)
                        * (1.0 - smoothstep(0.84, 1.0, r)) * (smoothstep(0.20, 0.82, uSummitMix) * 0.72);
        vec3 col = mix(vec3(0.86, 0.54, 0.18), vec3(0.98, 0.74, 0.38), clamp(ringOuter + taijiArc, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * 0.28, 0.0, 0.19));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const taijiCanopy = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), taijiCanopyMat);
  taijiCanopy.rotation.x = Math.PI / 2;
  taijiCanopy.position.set(0, TERRACE4_Y + 16.5, SUMMIT_CENTER_Z - 3.5);
  taijiCanopy.visible = false;
  root.add(taijiCanopy);

  const ARC_R = 20.6;
  const goldenHallGroup = new THREE.Group();
  goldenHallGroup.name = 'TianzhuGoldenHall';
  goldenHallGroup.position.set(0, TERRACE4_Y, SUMMIT_CENTER_Z - ARC_R);
  root.add(goldenHallGroup);

  const sanctuaryArcRoot = new THREE.Group();
  sanctuaryArcRoot.position.set(0, 0, ARC_R);
  goldenHallGroup.add(sanctuaryArcRoot);

  function addCurvedPanoramicPanel({
    texUrl,
    centerTheta,
    arcRad,
    height,
    yCenter,
    radiusOffset = 0,
    renderOrder = 2,
    clickableKind = null,
    hitHeight = null,
    hitYCenter = null,
    deferLoad = true,
    ...matOpts
  }: CurvedPanoramicPanelOptions): CurvedPanoramicPanel {
    const mat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: true,
      edgeSoftX: 0.18,
      edgeSoftY: 0.05,
      topAlphaSoft: 0.26,
      warmTint: [1.05, 1.0, 0.92],
      fogScale: 0.24,
      opacity: 0.0,
      depthWrite: false,
      ...matOpts,
    });

    const rUse = ARC_R + radiusOffset;
    const thetaStart = centerTheta - arcRad * 0.5;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rUse, rUse, height, 48, 1, true, thetaStart, arcRad),
      mat,
    );
    mesh.position.y = yCenter;
    mesh.renderOrder = renderOrder;
    sanctuaryArcRoot.add(mesh);

    let hitMesh: THREE.Mesh | null = null;
    if (clickableKind) {
      const hUse = typeof hitHeight === 'number' ? hitHeight : height;
      const yUse = typeof hitYCenter === 'number' ? hitYCenter : yCenter;
      hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rUse - 0.1, rUse - 0.1, hUse, 20, 1, true, thetaStart, arcRad),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
      );
      hitMesh.position.y = yUse;
      hitMesh.userData = { kind: clickableKind };
      sanctuaryArcRoot.add(hitMesh);
      interactables.push(hitMesh);
    }
    const panel: CurvedPanoramicPanel = { mesh, mat, hitMesh, loaded: false, texUrl };
    if (deferLoad && texUrl) {
      act4DeferredTexBindings.push({
        url: texUrl,
        opts: { srgb: true },
        mat,
        onLoad: () => {
          panel.loaded = true;
        },
      });
    }
    return panel;
  }

  // Left & Right Grand Overlapping Wudang Sunrise/Sunset Real-Photo Mountain Scrolls (unfolding majestically behind 3D Golden Hall as dawn breaks!)
  const wingBaseOpts = {
    arcRad: 1.18,
    height: 15.2,
    yCenter: 7.45,
    radiusOffset: 11.8,
    edgeSoftX: 0.34,
    edgeSoftY: 0.12,
    topAlphaSoft: 0.42,
    warmTint: [1.1, 0.96, 0.82] as const,
    skyKeyStrength: 0.56,
    skyKeyMinY: 0.48,
    dawnGrade: 0.36,
    shadowLift: 0.22,
    cloudVeilNear: 48.0,
    cloudVeilFar: 88.0,
    cloudVeilFade: 0.42,
    fogScale: 0.22,
    renderOrder: 1,
  };
  const leftWingPanel = addCurvedPanoramicPanel({
    ...wingBaseOpts,
    texUrl: '/real_v7/photos/sunrise_wudang.webp',
    centerTheta: Math.PI + 0.68,
  });
  const rightWingPanel = addCurvedPanoramicPanel({
    ...wingBaseOpts,
    texUrl: '/real_v7/photos/sunset_wudang_a.webp',
    centerTheta: Math.PI - 0.68,
  });

  // Center Hero Curved Panoramic Canvas: Lazy Zero-Flash Fallback ONLY if 3D Golden Hall GLB fails to load!
  const centerHeroPanel = addCurvedPanoramicPanel({
    texUrl: '/gallery_real/jindian_2025_b.webp',
    centerTheta: Math.PI,
    arcRad: 0.86,
    height: 9.0,
    yCenter: 4.55,
    radiusOffset: 0.0,
    edgeSoftX: 0.28,
    edgeSoftY: 0.07,
    topAlphaSoft: 0.32,
    warmTint: [1.05, 0.93, 0.78],
    skyKeyStrength: 0.92,
    skyKeyMinY: 0.44,
    dawnGrade: 0.74,
    cloudVeilNear: 34.0,
    cloudVeilFar: 68.0,
    cloudVeilFade: 0.78,
    fogScale: 0.26,
    renderOrder: 2,
    clickableKind: 'golden_hall',
    hitHeight: 4.8,
    hitYCenter: 2.45,
    deferLoad: false,
  });
  centerHeroPanel.mesh.visible = false;
  const summitWingPanels = [leftWingPanel, rightWingPanel] as const;
  let centerFallbackRequested = false;
  const summitGoldenHall = attachTianzhuGoldenHall3D({
    root,
    centerHeroPanel,
    centerHeroHit: centerHeroPanel.hitMesh,
    interactables,
    puffTexs,
    registerPuffUniform,
    TERRACE4_Y,
    fogColor: baseFogColor,
    onFallbackNeeded: () => {
      if (centerFallbackRequested) return;
      centerFallbackRequested = true;
      loadDeferredTex('/gallery_real/jindian_2025_b.webp', { srgb: true }, (tex) => {
        if (centerHeroPanel.mat.uniforms.uMap) {
          centerHeroPanel.mat.uniforms.uMap.value = tex;
        }
        centerHeroPanel.loaded = true;
        if (!summitGoldenHall.has3D()) centerHeroPanel.mesh.visible = true;
      });
    },
  });
  goldenHallGroup.visible = false;

  // Subtle Golden Dawn Dust Motes drifting peacefully over the 1612m sky-mirror
  const MOTE_COUNT = 180;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeed = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ang = (i * 2.399963) % (Math.PI * 2);
    const rad = 3.5 + ((i * 37) % 100) * 0.175;
    motePos[i * 3 + 0] = Math.sin(ang) * rad;
    motePos[i * 3 + 1] = TERRACE4_Y + 0.5 + ((i * 53) % 100) * 0.095;
    motePos[i * 3 + 2] = SUMMIT_CENTER_Z + Math.cos(ang) * rad;
    moteSeed[i] = i * 0.37;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const initialDpr =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.0) : 1.0;
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
      uPixelRatio: { value: initialDpr },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.26 + aSeed) * 0.52;
        p.y += sin(uTime * 0.38 + aSeed * 1.6) * 0.34;
        p.z += cos(uTime * 0.22 + aSeed * 1.2) * 0.52;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((24.0 * uPixelRatio) / max(-mv.z, 1.0), 1.4 * uPixelRatio, 5.2 * uPixelRatio);
        vAlpha = 0.38 + 0.48 * sin(uTime * 1.2 + aSeed * 2.9);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSummitMix;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float disc = 1.0 - smoothstep(0.14, 0.5, d);
        gl_FragColor = vec4(1.0, 0.74, 0.34, disc * vAlpha * (smoothstep(0.16, 0.78, uSummitMix) * 0.70));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const summitMotes = new THREE.Points(moteGeo, moteMat);
  summitMotes.onBeforeRender = (renderer) => {
    moteMat.uniforms.uPixelRatio!.value = renderer.getPixelRatio();
  };
  summitMotes.visible = false;
  root.add(summitMotes);

  /* --------------------------------------------------------------------------
     4D. AUSPICIOUS SONG-INK CLOUD CRANES (金顶瑞鹤 · 凌云盘旋)
         7 sculptural Xuan-white & pine-ink red-crowned cranes gliding serenely
         in front of the 136° Golden Summit Sanctuary with dual-hinge wingbeats!
     -------------------------------------------------------------------------- */
  const summitCranesGroup = new THREE.Group();
  summitCranesGroup.name = 'SummitAuspiciousCranes';
  summitCranesGroup.visible = false;
  root.add(summitCranesGroup);

  const craneGeos = createSummitCraneGeometries();

  const mkCraneMat = (
    color: string,
    emissive: string,
    emissiveIntensity: number,
    roughness: number,
    metalness = 0.0,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      emissive: new THREE.Color(emissive),
      emissiveIntensity,
      roughness,
      metalness,
      transparent: true,
      opacity: 1.0,
      ...extra,
    });
  // Vertex-colored lofted plumage shared by body/neck/head/crown & trailing feathered legs
  const craneBodyMat = mkCraneMat('#ffffff', '#4e6686', 0.08, 0.7, 0.04, {
    vertexColors: true,
  });
  const craneInkMat = mkCraneMat('#19212a', '#10161e', 0.06, 0.78, 0.05, {
    side: THREE.DoubleSide,
  });
  const craneBeakMat = mkCraneMat('#cfb36e', '#4c5c72', 0.08, 0.44, 0.06);
  const craneCoolEmissive = new THREE.Color('#4e6686');
  const craneWarmEmissive = new THREE.Color('#d8b67c');
  const craneBeakCoolEmissive = new THREE.Color('#4c5c72');
  const craneBeakWarmEmissive = new THREE.Color('#9c7d3c');
  const craneCoolTint = new THREE.Color(0.76, 0.84, 0.95);
  const craneWarmTint = new THREE.Color(1.0, 0.99, 0.96);

  function makeCraneWingMat(phaseOffset: number, flapSpeed: number): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phaseOffset },
        uSpeed: { value: flapSpeed },
        uOpacity: { value: 0.0 },
        uWarmMix: { value: 0.0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0046 },
      },
      vertexShader: /* glsl */ `
        attribute float aSurface;
        uniform float uTime;
        uniform float uPhase;
        uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vWorldNormal;
        varying float vLift;
        varying float vSurface;

        vec2 rotXY(vec2 v, float a) {
          float cs = cos(a);
          float sn = sin(a);
          return vec2(cs * v.x - sn * v.y, sn * v.x + cs * v.y);
        }

        void main() {
          vUv = uv;
          vSurface = aSurface;
          vec3 p = position;
          vec3 n = normal;
          float s = uv.x; // 0 shoulder -> 1 wingtip
          float side = p.x >= 0.0 ? 1.0 : -1.0;
          float ph = uTime * uSpeed + uPhase;

          // True avian flap-burst -> flat-glide cadence: tranquil soaring punctuated by deep wingbeats
          float glideCycle = smoothstep(0.15, 0.55, sin(uTime * 0.42 + uPhase * 1.7));

          // Arc-length-preserving 2-hinge rotation: carpal wrist fold (s = 0.36) then shoulder hinge (x = ±0.044)
          float wOuter = smoothstep(0.32, 0.42, s);
          float wristAng = sin(ph - 0.95) * 0.34 * glideCycle - 0.06 * (1.0 - glideCycle);
          vec2 wristP = vec2(side * 0.476, 0.043);
          float outerAng = side * wristAng * wOuter;
          p.xy = wristP + rotXY(p.xy - wristP, outerAng);
          n.xy = rotXY(n.xy, outerAng);

          float wShoulder = smoothstep(0.02, 0.14, s);
          float shoulderAng = sin(ph) * 0.32 * glideCycle + 0.07 * (1.0 - glideCycle);
          vec2 shoulderP = vec2(side * 0.044, 0.015);
          float innerAng = side * shoulderAng * wShoulder;
          p.xy = shoulderP + rotXY(p.xy - shoulderP, innerAng);
          n.xy = rotXY(n.xy, innerAng);

          // Subtle aerodynamic feather pronation/supination twist during active wingbeats
          float twist = cos(ph - 0.5 * s) * 0.045 * (uv.y - 0.35) * s * glideCycle;
          p.y += twist;
          n.yz = rotXY(n.yz, twist * 1.4);

          vLift = p.y - position.y;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * n);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform float uWarmMix;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vWorldNormal;
        varying float vLift;
        varying float vSurface;

        void main() {
          float s = vUv.x;
          float c = vUv.y;
          float isUpper = smoothstep(-0.2, 0.2, vSurface);

          // Iconic Chinese red-crowned crane plumage: luminous Xuan-white inner wing + crisp deep Song-ink black primary wingtips & trailing tertials
          float tipInk = smoothstep(0.56, 0.76, s);
          float trailInk = smoothstep(0.52, 0.78, c) * smoothstep(0.24, 0.54, s);
          float inkMask = clamp(max(tipInk, trailInk * 0.96), 0.0, 1.0);

          float ribs = 0.95 + 0.05 * sin(s * 62.0 + c * 4.5);

          // Dawn-synchronized plumage palette: cool moonlit slate-silver in Shot A twilight (uWarmMix=0) -> warm golden sunrise in Shot B (uWarmMix=1)
          vec3 coolUpperWhite = vec3(0.56, 0.64, 0.76) * ribs;
          vec3 coolLowerWhite = vec3(0.40, 0.48, 0.60) * (0.94 + 0.06 * ribs);
          vec3 warmUpperWhite = vec3(0.98, 0.95, 0.89) * ribs;
          vec3 warmLowerWhite = vec3(0.84, 0.87, 0.90) * (0.94 + 0.06 * ribs);
          vec3 whitePlume = mix(
            mix(coolLowerWhite, coolUpperWhite, isUpper),
            mix(warmLowerWhite, warmUpperWhite, isUpper),
            uWarmMix
          );
          vec3 coolInk = vec3(0.030, 0.048, 0.082) * (0.90 + 0.10 * ribs);
          vec3 warmInk = vec3(0.048, 0.065, 0.092) * (0.90 + 0.10 * ribs);
          vec3 inkPlume = mix(coolInk, warmInk, uWarmMix);

          // Directional dawn-sun diffuse & grazing Fresnel rim lighting from analytically rotated world normal
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vW);
          vec3 sunDir = normalize(vec3(-0.28, 0.46, -0.84));
          float wrapDiff = clamp(dot(N, sunDir) * 0.5 + 0.5, 0.0, 1.0);
          float directSun = max(dot(N, sunDir), 0.0);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0), 2.2);

          vec3 col = mix(whitePlume, inkPlume, inkMask);
          col *= mix(0.76 + 0.28 * wrapDiff, 0.72 + 0.32 * wrapDiff + 0.24 * directSun, uWarmMix);

          float sunKiss = (1.0 - c) * (0.48 + 0.52 * smoothstep(-0.3, 0.45, vLift)) * (0.45 + 0.55 * wrapDiff);
          vec3 twilightKiss = vec3(0.14, 0.22, 0.34) * sunKiss * (0.35 + 0.65 * isUpper) * (1.0 - inkMask * 0.72);
          vec3 sunriseKiss = vec3(0.28, 0.18, 0.07) * sunKiss * (0.35 + 0.65 * isUpper) * (1.0 - inkMask * 0.72);
          col += mix(twilightKiss, sunriseKiss, uWarmMix);

          // Translucent sunrise backlighting through thin trailing feathers on underside (suppressed in cool twilight)
          float backLit = (1.0 - isUpper) * smoothstep(0.30, 0.95, c) * (1.0 - inkMask * 0.72) * (0.52 + 0.48 * smoothstep(-0.2, 0.45, vLift));
          col += vec3(0.30, 0.20, 0.09) * backLit * uWarmMix;

          // Leading-edge + Fresnel rim: moonlit silver-indigo at twilight -> gilded dawn rim at sunrise
          float edgeRim = exp(-c * 8.5) * (0.16 + 0.14 * isUpper) + fres * 0.28 * (1.0 - inkMask * 0.55);
          vec3 rimCol = mix(vec3(0.46, 0.62, 0.86), vec3(1.06, 0.86, 0.50), uWarmMix);
          col += rimCol * edgeRim;

          // Feathered primary wingtip silhouette cutout at outer tip (s > 0.82) for delicate splayed crane feathers
          float tipFade = 1.0;
          if (s > 0.82) {
            float ts = (s - 0.82) / 0.18;
            float finger = 0.5 + 0.5 * sin(c * 24.0 + ts * 2.5);
            float cut = 1.0 - smoothstep(0.04 + ts * 0.72, 0.18 + ts * 0.72, finger * (1.0 - ts * 0.55) + (1.0 - c) * 0.35);
            tipFade = 1.0 - cut * smoothstep(0.84, 0.98, s);
          }

          // Match Three.js FogExp2 identically so wings & body dissolve together into alpine mist
          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * dist;
          float fogFactor = clamp(1.0 - exp(-(fd * fd)), 0.0, 1.0);
          col = mix(col, uFogColor, fogFactor);

          // Crisp alpha-cutout when depthWrite is active (uOpacity > 0.92) to avoid translucent tip depth-buffer artifacts
          if (uOpacity > 0.92 && tipFade < 0.45) discard;
          float finalA = uOpacity > 0.92 ? uOpacity : uOpacity * tipFade;
          if (finalA < 0.02) discard;
          gl_FragColor = vec4(col, finalA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  // 7 harmonized Auspicious Cranes: sweeping 3.2–5.5m perimeter ellipses strictly clear of Golden Hall eaves (|x| > 6.5m),
  // separated altitude tiers (>= 1.4m per side -> zero mid-air wingtip collisions) & graceful ~0.9–1.4 m/s soaring airspeed!
  const CRANE_SPECS: readonly CraneSpec[] = [
    {
      cx: -10.3,
      rx: 3.4,
      rz: 4.8,
      cz: -231.5,
      yBase: TERRACE4_Y + 6.2,
      yAmp: 0.28,
      speed: 0.28,
      phase: 0.35,
      scale: 0.56,
      flap: 2.85,
    },
    {
      cx: -10.8,
      rx: 3.6,
      rz: 5.2,
      cz: -232.8,
      yBase: TERRACE4_Y + 7.8,
      yAmp: 0.26,
      speed: 0.25,
      phase: -0.75,
      scale: 0.48,
      flap: 2.76,
    },
    {
      cx: -10.0,
      rx: 3.2,
      rz: 4.4,
      cz: -233.6,
      yBase: TERRACE4_Y + 9.4,
      yAmp: 0.24,
      speed: -0.29,
      phase: 1.35,
      scale: 0.42,
      flap: 2.7,
    },
    {
      cx: 10.2,
      rx: 3.3,
      rz: 4.6,
      cz: -231.2,
      yBase: TERRACE4_Y + 5.6,
      yAmp: 0.28,
      speed: -0.29,
      phase: -0.35,
      scale: 0.54,
      flap: 2.9,
    },
    {
      cx: 10.7,
      rx: 3.5,
      rz: 5.4,
      cz: -232.6,
      yBase: TERRACE4_Y + 7.0,
      yAmp: 0.28,
      speed: -0.255,
      phase: 0.85,
      scale: 0.46,
      flap: 2.74,
    },
    {
      cx: 10.4,
      rx: 3.4,
      rz: 4.9,
      cz: -233.2,
      yBase: TERRACE4_Y + 8.5,
      yAmp: 0.26,
      speed: 0.275,
      phase: -1.45,
      scale: 0.44,
      flap: 2.92,
    },
    {
      cx: 11.0,
      rx: 3.8,
      rz: 5.5,
      cz: -234.2,
      yBase: TERRACE4_Y + 10.0,
      yAmp: 0.24,
      speed: 0.24,
      phase: 2.05,
      scale: 0.38,
      flap: 2.8,
    },
  ];

  let lastCamX = 0.0;
  const summitCranes: SummitCrane[] = CRANE_SPECS.map((spec, idx) => {
    const grp = new THREE.Group();
    grp.scale.setScalar(spec.scale);
    const wingMat = makeCraneWingMat(idx * 1.45, spec.flap);
    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x = 0,
      y = 0,
      z = 0,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };
    const wingMesh = addPart(craneGeos.wings, wingMat, 0, 0.024, 0.03);
    if (idx === 0) {
      wingMesh.onBeforeRender = (_renderer, _scene, camera) => {
        lastCamX = camera.position.x;
      };
    }
    addPart(craneGeos.body, craneBodyMat);
    addPart(craneGeos.beak, craneBeakMat);
    addPart(craneGeos.tail, craneInkMat);
    addPart(craneGeos.legs, craneBodyMat);
    summitCranesGroup.add(grp);
    return { spec, grp, wingMat, idx };
  });

  const _craneNextPos = new THREE.Vector3();
  let nextCraneCallT = -1.0;

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act4AssetsLoaded = false;
  function ensureAct4AssetsLoaded(): void {
    if (act4AssetsLoaded) return;
    act4AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    summitGoldenHall.ensureLoaded();
    // Deferred Hanbaiyu white-marble balustrade + tiled damp dark bluestone curbs/apron/submerged paving (zero cold-start load!)
    const cloneRepeat = (src: THREE.Texture, rx: number, ry: number): THREE.Texture => {
      const t = src.clone();
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
      return t;
    };
    // Deferred misty distant karst peak silhouettes (close-in R=36m flanking cliff cutouts retired so 1612m summit floats freely above endless cloud-sea!)
    loadDeferredTex(
      '/real_v7/zixiao_diorama/wudang_karst_peaks.webp',
      { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping },
      (tex) => {
        if (summitPeaksMat.uniforms.uMap) summitPeaksMat.uniforms.uMap.value = tex;
        if (summitPeaksMat.uniforms.uLoaded) summitPeaksMat.uniforms.uLoaded.value = 1.0;
      },
    );
    loadDeferredTex('/pbr/baked/ming_balustrade_diff.webp', { srgb: true }, (tex) => {
      marblePanelMat.map = tex;
      marblePanelMat.needsUpdate = true;
    });
    loadDeferredTex('/pbr/baked/ming_balustrade_nor.webp', { srgb: false }, (tex) => {
      marblePanelMat.normalMap = tex;
      marblePanelMat.needsUpdate = true;
    });
    loadDeferredTex(
      '/pbr/baked/bluestone_diff.webp',
      { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.map = tex;
        marbleDeckMat.map = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_nor.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.normalMap = tex;
        marbleDeckMat.normalMap = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
        marbleDeckMat.normalMap.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_rough.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.roughnessMap = tex;
        marbleDeckMat.roughnessMap = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    for (const item of act4DeferredTexBindings) {
      loadDeferredTex(item.url, item.opts, (tex) => {
        if (item.mat.uniforms.uMap) {
          item.mat.uniforms.uMap.value = tex;
        }
        item.onLoad?.(tex);
      });
    }
  }

  function setFarHidden(): void {
    summitRimGroup.visible = false;
    goldenHallGroup.visible = false;
    summitGoldenHall.setFarHidden();
    cloudSeaMesh.visible = false;
    for (const sc of summitCloudRing) sc.mesh.visible = false;
    summitSkyCloudsDome.visible = false;
    for (const uc of upperSkyClouds) uc.mesh.visible = false;
    dawnHalo.visible = false;
    ridgeSunStar.visible = false;
    summitPeakHorizon.visible = false;
    outerHorizonRing.visible = false;
    taijiCanopy.visible = false;
    summitMotes.visible = false;
    summitCranesGroup.visible = false;
  }

  let tierDecorScale = 1.0;
  let lowTierScale = 1.0;

  function update(
    t: number,
    dt: number,
    camZ: number,
    {
      summitMix = 0,
      currentP = 0,
      inspectKind = null,
      dawn = null,
      routeBodyLit = null,
      lowTier = false,
      reducedMotion = false,
      camX,
      curDpr,
    }: Act4JindingUpdateOptions = {},
  ): void {
    if (typeof camX === 'number' && Number.isFinite(camX)) {
      lastCamX = camX;
    }
    if (typeof curDpr === 'number' && Number.isFinite(curDpr) && curDpr > 0) {
      moteMat.uniforms.uPixelRatio!.value = curDpr;
    }
    // Act 4 Golden Summit: ALWAYS physically present behind Three-Heaven-Gates clouds — ZERO distance pop-in!
    const inSummitRimRange = camZ < -108.0;
    const inSummitZone = camZ < -140.0;
    const coldMist = dawn ? dawn.coldMistMix : 0.0;
    const baseRimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const baseBodyLit = dawn ? dawn.hallBodyMix : summitMix;

    // Honor native Cool Star-Abyss (p=0.855, 清冷星渊 · 屋脊初金) -> Molten Golden Sunrise Climax (p=0.918..0.958)!
    const camVis = THREE.MathUtils.smoothstep(-camZ, 180.0, 186.5);
    const sunriseSurge = THREE.MathUtils.smoothstep(currentP, 0.918, 0.958);
    const rimWarm = Math.max(baseRimWarm, sunriseSurge);
    const bodyLit = Math.max(baseBodyLit, sunriseSurge);
    const warmMix = Math.max(baseBodyLit, sunriseSurge);
    const visSummitMix = Math.max(summitMix, camVis * 0.92);
    const haloDrive = Math.max(baseBodyLit, sunriseSurge);
    const animT = reducedMotion ? 0.0 : t;
    const wantDecor = lowTier || reducedMotion ? 0.0 : 1.0;
    tierDecorScale = reducedMotion
      ? wantDecor
      : THREE.MathUtils.damp(tierDecorScale, wantDecor, 4.0, dt);
    lowTierScale = reducedMotion
      ? lowTier
        ? 0.0
        : 1.0
      : THREE.MathUtils.damp(lowTierScale, lowTier ? 0.0 : 1.0, 4.0, dt);

    summitRimGroup.visible = inSummitRimRange;
    // Synchronize circular Hanbaiyu white marble color smoothly with Golden Hall central Sumeru pedestal (cool moonlit Hanbaiyu in Shot A -> warm ivory Hanbaiyu in Shot B!)
    marbleStoneMat.color.setRGB(
      THREE.MathUtils.lerp(0.76, 0.87, warmMix),
      THREE.MathUtils.lerp(0.81, 0.84, warmMix),
      THREE.MathUtils.lerp(0.9, 0.8, warmMix),
    );
    marblePanelMat.color.setRGB(
      THREE.MathUtils.lerp(0.73, 0.85, warmMix),
      THREE.MathUtils.lerp(0.78, 0.82, warmMix),
      THREE.MathUtils.lerp(0.87, 0.78, warmMix),
    );
    lanternWindowMat.uniforms.uTime!.value = animT;
    lanternGlowHaloMat.uniforms.uTime!.value = animT;
    goldenHallGroup.visible = camZ < -115.0;
    // Unfold the twin curved Wudang sunrise/sunset mountain scrolls strictly as dawn breaks (p >= 0.92),
    // keeping entry mist & Starfall Recall uncluttered while giving Sunrise Climax rich panoramic flanking vistas!
    const wingVis =
      inspectKind === 'golden_hall'
        ? 0.96
        : THREE.MathUtils.smoothstep(bodyLit, 0.06, 0.78) * (1.0 - coldMist * 0.94) * 0.92;
    for (const sp of summitWingPanels) {
      sp.mat.uniforms.uTime!.value = animT;
      sp.mat.uniforms.uOpacity!.value = sp.loaded ? wingVis : 0.0;
    }
    centerHeroPanel.mat.uniforms.uTime!.value = animT;
    summitGoldenHall.update({
      t,
      dt,
      camZ,
      summitMix,
      currentP,
      inspectKind,
      dawn,
      lowTier,
      reducedMotion,
    });

    cloudSeaMat.uniforms.uTime!.value = animT;
    cloudSeaMat.uniforms.uSummitMix!.value = visSummitMix * lowTierScale;
    cloudSeaMat.uniforms.uWarmMix!.value = warmMix;
    cloudSeaMat.uniforms.uRimWarm!.value = rimWarm * lowTierScale;
    cloudSeaMesh.visible =
      lowTierScale > 0.02 && (visSummitMix > 0.005 || rimWarm > 0.005) && camZ < -145.0;
    const showCloudRing =
      lowTierScale > 0.02 && (visSummitMix > 0.01 || warmMix > 0.005 || rimWarm > 0.04);
    for (const sc of summitCloudRing) {
      sc.mesh.visible = showCloudRing;
      if (!showCloudRing) continue;
      const a = sc.baseAng + animT * 0.008;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.8, SUMMIT_CENTER_Z);
      if (sc.mat.uniforms.uTime) sc.mat.uniforms.uTime.value = animT;
      sc.mat.uniforms.uWarm!.value = warmMix;
      sc.mat.uniforms.uStrength!.value =
        (0.8 + 0.18 * warmMix) *
        lowTierScale *
        THREE.MathUtils.smoothstep(Math.max(visSummitMix, rimWarm * 0.6), 0.04, 0.56);
    }
    const effColdMist = coldMist * (1.0 - camVis);
    // Keep procedural inner sky-cloud dome & flat oval upperSkyClouds disabled so Coordinator's 2K photographic HDR skyDomeMat shines 100% pure!
    summitSkyCloudsDome.visible = false;
    for (const uc of upperSkyClouds) {
      uc.mesh.visible = false;
    }
    const haloScale = lowTier ? tierDecorScale : reducedMotion ? 0.55 : 1.0;
    dawnHaloMat.uniforms.uTime!.value = animT;
    dawnHaloMat.uniforms.uSummitMix!.value = 0.0;
    dawnHalo.visible = false;
    ridgeSunStarMat.uniforms.uTime!.value = animT;
    ridgeSunStarMat.uniforms.uSummitMix!.value = haloDrive * haloScale;
    ridgeSunStar.visible = haloDrive * haloScale > 0.01 && camZ < -150.0;

    const peakVisVal = visSummitMix * (1.0 - effColdMist * 0.9) * (1.0 - wingVis * 0.55);
    const showPeaks = visSummitMix > 0.01 && camZ < -145.0;
    summitPeaksMat.uniforms.uTime!.value = animT;
    summitPeaksMat.uniforms.uWarmMix!.value = warmMix;
    summitPeaksMat.uniforms.uSummitMix!.value = peakVisVal;
    summitPeakHorizon.visible = showPeaks;

    // Keep legacy beige outerScrollRing disabled so our crisp pine-forested Wudang peaks & billowing cloud-sea breathe cleanly!
    outerScrollMat.uniforms.uSummitMix!.value = 0.0;
    outerHorizonRing.visible = false;
    taijiCanopyMat.uniforms.uTime!.value = animT;
    taijiCanopyMat.uniforms.uSummitMix!.value = baseBodyLit * tierDecorScale;
    taijiCanopy.visible = tierDecorScale > 0.02 && baseBodyLit > 0.22;
    moteMat.uniforms.uTime!.value = animT;
    moteMat.uniforms.uSummitMix!.value = bodyLit * tierDecorScale;
    summitMotes.visible = tierDecorScale > 0.02 && bodyLit > 0.18;

    // Update 7 gliding Song-ink Cloud Cranes flanking left & right of Golden Hall cleanly in BOTH Shot A & Shot B
    const craneOp =
      THREE.MathUtils.smoothstep(-camZ, 174.0, 186.0) *
      (1.0 - effColdMist) *
      (0.58 + 0.42 * bodyLit);
    summitCranesGroup.visible = inSummitZone && craneOp > 0.005;
    if (summitCranesGroup.visible) {
      const craneDepthWrite = craneOp > 0.92;
      craneBodyMat.opacity = craneOp;
      craneBodyMat.depthWrite = craneDepthWrite;
      craneBodyMat.color.copy(craneCoolTint).lerp(craneWarmTint, warmMix);
      craneBodyMat.emissive.copy(craneCoolEmissive).lerp(craneWarmEmissive, warmMix);
      craneBodyMat.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.16, warmMix);
      craneInkMat.opacity = craneOp;
      craneInkMat.depthWrite = craneDepthWrite;
      craneBeakMat.opacity = craneOp;
      craneBeakMat.depthWrite = craneDepthWrite;
      craneBeakMat.emissive.copy(craneBeakCoolEmissive).lerp(craneBeakWarmEmissive, warmMix);
      craneBeakMat.emissiveIntensity = THREE.MathUtils.lerp(0.07, 0.2, warmMix);

      for (const cr of summitCranes) {
        const s = cr.spec;
        const ang = s.phase + animT * s.speed;
        const angNext = ang + Math.sign(s.speed) * 0.04;
        const phaseOff = cr.idx * 1.45;
        const glideCycle = THREE.MathUtils.smoothstep(
          Math.sin(animT * 0.42 + phaseOff * 1.7),
          0.15,
          0.55,
        );
        // Subtle aerodynamic body counter-bob synchronized with flap-burst -> flat-glide cadence
        const wingBeatBob = reducedMotion
          ? 0.0
          : -Math.sin(animT * s.flap + phaseOff) * 0.038 * s.scale * glideCycle;
        cr.grp.position.set(
          s.cx + Math.sin(ang) * s.rx,
          s.yBase + Math.sin(ang * 2.0 + cr.idx) * s.yAmp + wingBeatBob,
          s.cz + Math.cos(ang) * s.rz,
        );
        _craneNextPos.set(
          s.cx + Math.sin(angNext) * s.rx,
          s.yBase + Math.sin(angNext * 2.0 + cr.idx) * s.yAmp + wingBeatBob,
          s.cz + Math.cos(angNext) * s.rz,
        );
        cr.grp.lookAt(_craneNextPos);
        cr.grp.rotateZ(Math.sign(s.speed) * -0.16);
        cr.wingMat.depthWrite = craneDepthWrite;
        cr.wingMat.uniforms.uTime!.value = animT;
        cr.wingMat.uniforms.uOpacity!.value = craneOp;
        cr.wingMat.uniforms.uWarmMix!.value = warmMix;
      }
      // Occasional distant spatial red-crowned crane call (鹤唳九霄) at 1612m Golden Summit:
      // gated strictly by route progress (never inspect viewP) and armed once dawn lights up!
      const routeLitNow = typeof routeBodyLit === 'number' ? routeBodyLit : baseBodyLit;
      if (routeLitNow < 0.4) {
        nextCraneCallT = -1.0;
      } else if (!inspectKind && routeLitNow > 0.55 && typeof onPlayFoley === 'function') {
        if (nextCraneCallT < 0.0) {
          nextCraneCallT = t + 5.0 + Math.random() * 5.0;
        } else if (t >= nextCraneCallT) {
          nextCraneCallT = t + 16.0 + Math.random() * 8.0;
          const lead = summitCranes[Math.floor(Math.random() * summitCranes.length)];
          const pan = lead
            ? THREE.MathUtils.clamp((lead.grp.position.x - lastCamX) * 0.045, -0.68, 0.68)
            : 0.0;
          onPlayFoley('crane_call', { pan, intensity: 0.48 });
        }
      }
    }
  }

  return {
    goldenHallGroup,
    goldenHallAnchor: summitGoldenHall.hallAnchor,
    summitGoldenHall,
    SUMMIT_CENTER_Z,
    RIM_RADIUS,
    setFog: (color) => summitGoldenHall.setFog(color),
    ensureAct4AssetsLoaded,
    setFarHidden,
    update,
  };
}
