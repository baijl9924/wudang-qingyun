/**
 * Wudang Craft Atelier — Three.js 3D Turntable Vitrine Stage Controller
 * Manages isolated WebGLRenderer, feathered dark-museum softbox PMREM, studio lights,
 * sculpted Wudang Ming lacquer & bronze Sumeru turntable, engraved Xiantian Bagua dial,
 * Feishu sculpted stand GLB wiring, orbit/drag rotation, lazy GLB loading, Twelve-Beams explode,
 * postcard flip, resize observer, RAF loop, and clean WebGL disposal.
 */

import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { create3DPostcardExhibit, type PostcardExhibitUserData } from '../../shichen/mesh3d';
import { isReducedMotion, sanitizeGlbUrl } from './dom-security';
import {
  buildFeishuStandMaterials,
  buildFigurineMaterials,
  createPlinthTopMaps,
  createVitrinePbrMaps,
  disposeObjectResources,
  type PlinthTopMaps,
} from './vitrine-materials';
import type {
  FigurineFinish,
  FigurineItem,
  LiveShichenInfo,
  VitrineLightMode,
  VitrinePbrMaps,
  VitrineRuntimeState,
  VitrineStudioController,
} from './types';

const FEISHU_STAND_GLB_URL = '/models/vitrine_feishu_stand.glb';

interface ExplodableBeamEntry {
  readonly obj: THREE.Object3D;
  readonly kind: 'beam';
  readonly tier: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly basePos: THREE.Vector3;
}

interface ExplodableCrownEntry {
  readonly obj: THREE.Object3D;
  readonly kind: 'crown';
  readonly basePos: THREE.Vector3;
}

type ExplodableEntry = ExplodableBeamEntry | ExplodableCrownEntry;

interface VitrineSceneUserData {
  baseY?: number;
  origMatName?: string;
  isPostcardExhibit?: boolean;
  updateMotif?: (motifId: string) => void;
  repaint?: () => void;
  markDisposed?: () => void;
  kind?: string;
  dir?: readonly [number, number];
  tier?: number;
  y?: number;
}

export interface VitrineStudioOptions {
  readonly state: VitrineRuntimeState;
  readonly getActiveItem: () => FigurineItem | null;
  readonly getSelectedFinish: (item: FigurineItem) => FigurineFinish | undefined;
  readonly getUnlockedWonders: () => readonly string[];
  readonly getLiveShichenState?: () => LiveShichenInfo | null;
  readonly getCanvasWrap: () => HTMLElement | null;
  readonly getStageCol: () => HTMLElement | null;
  readonly getLightBtn: () => HTMLButtonElement | null;
  readonly setLoaderState: (
    text: string,
    opts?: { readonly spinner?: boolean; readonly retry?: boolean },
  ) => void;
  readonly hideLoader: () => void;
  readonly syncAutoRotateUI: () => void;
  readonly syncExplodeButtonInPlace: () => void;
  readonly syncFlipButtonInPlace: () => void;
  readonly playUiFoley: (kind?: 'qing' | 'wood' | 'paper' | 'finish') => void;
  readonly onDisposeExternal?: () => void;
}

const SOFTWARE_VITRINE_GL_RE = /swiftshader|llvmpipe|software|mesa offscreen|subzero/i;

function detectSoftwareVitrineGL(renderer: THREE.WebGLRenderer | null): boolean {
  try {
    const gl = renderer?.getContext();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = String(
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    return SOFTWARE_VITRINE_GL_RE.test(info);
  } catch {
    return false;
  }
}

function createVitrineGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  if (typeof loader.setMeshoptDecoder === 'function') {
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

/** Smooth radial feathered diffuser map so PMREM softboxes never cast sharp mirror stripes. */
function createFeatheredSoftboxTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.5);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.76, 'rgba(255,255,255,0.20)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build a crisp chamfered Ming architectural trim ring via LatheGeometry (no sausage toruses). */
function createChamferedRingGeo(
  rInner: number,
  rOuter: number,
  yBottom: number,
  yTop: number,
  chamfer: number,
  radialSegments = 72,
): THREE.LatheGeometry {
  const c = Math.min(chamfer, (yTop - yBottom) * 0.42, (rOuter - rInner) * 0.42);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, yBottom),
    new THREE.Vector2(rOuter - c, yBottom),
    new THREE.Vector2(rOuter, yBottom + c),
    new THREE.Vector2(rOuter, yTop - c),
    new THREE.Vector2(rOuter - c, yTop),
    new THREE.Vector2(rInner, yTop),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Build a curved, beveled, openwork Ming double-scroll Ruyi cloud cartouche plaque
 * (`如意卷云束腰铜饰`) bent cylindrically to hug the concave cinnabar Sumeru waist.
 */
function createRuyiCartoucheGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Symmetrical double-scroll Ruyi cloud silhouette centered around y = -0.124
  shape.moveTo(0.0, -0.07);
  shape.lineTo(0.032, -0.07);
  // Upper-right outward-curling Ruyi volute
  shape.bezierCurveTo(0.058, -0.066, 0.098, -0.068, 0.106, -0.088);
  shape.bezierCurveTo(0.112, -0.104, 0.094, -0.116, 0.072, -0.116);
  // Pinched cloud waist
  shape.quadraticCurveTo(0.054, -0.124, 0.072, -0.132);
  // Lower-right outward-curling Ruyi volute
  shape.bezierCurveTo(0.094, -0.132, 0.112, -0.144, 0.106, -0.16);
  shape.bezierCurveTo(0.098, -0.18, 0.058, -0.182, 0.032, -0.178);
  shape.lineTo(0.0, -0.178);
  shape.lineTo(-0.032, -0.178);
  // Lower-left symmetrical Ruyi volute
  shape.bezierCurveTo(-0.058, -0.182, -0.098, -0.18, -0.106, -0.16);
  shape.bezierCurveTo(-0.112, -0.144, -0.094, -0.132, -0.072, -0.132);
  // Pinched left waist
  shape.quadraticCurveTo(-0.054, -0.124, -0.072, -0.116);
  // Upper-left symmetrical Ruyi volute
  shape.bezierCurveTo(-0.094, -0.116, -0.112, -0.104, -0.106, -0.088);
  shape.bezierCurveTo(-0.098, -0.068, -0.058, -0.066, -0.032, -0.07);
  shape.closePath();

  // Paired filigree openwork cutouts so rich crimson cinnabar lacquer shows through
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      const cy = -0.124 + sy * 0.031;
      const hole = new THREE.Path();
      hole.absellipse(sx * 0.064, cy, 0.017, 0.011, 0, Math.PI * 2, false, 0);
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });

  // Bend vertices cylindrically onto the concave cinnabar waist (R ~ 1.088..1.096)
  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const yNorm = (y + 0.124) / 0.058;
      const rWaist = 1.088 + yNorm * yNorm * 0.008;
      const r = rWaist + z;
      const ang = x / rWaist;
      pos.setXYZ(i, Math.sin(ang) * r, y, Math.cos(ang) * r);
    }
    pos.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/** Raised central sculpted bronze pearl-spine bar centered inside each Ruyi waist plaque. */
function createRuyiSpineGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.068);
  shape.quadraticCurveTo(0.012, -0.095, 0.016, -0.124);
  shape.quadraticCurveTo(0.012, -0.153, 0, -0.18);
  shape.quadraticCurveTo(-0.012, -0.153, -0.016, -0.124);
  shape.quadraticCurveTo(-0.012, -0.095, 0, -0.068);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 8,
  });

  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const yNorm = (y + 0.124) / 0.058;
      const rWaist = 1.092 + yNorm * yNorm * 0.008;
      const r = rWaist + z;
      const ang = x / rWaist;
      pos.setXYZ(i, Math.sin(ang) * r, y, Math.cos(ang) * r);
    }
    pos.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create the bespoke Wudang Ming Lacquer & Cast-Bronze Sumeru Turntable
 * (`武当玄漆鎏金八卦须弥展台`, height 0.34, top gallery surface flush at Y = 0.000).
 */
function buildSumeruTurntable(
  plinthTopMaps: PlinthTopMaps,
  pbrMaps: VitrinePbrMaps,
): {
  readonly group: THREE.Group;
  readonly bronzeMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();
  group.name = 'Wudang_Sumeru_Turntable';

  // Velvety Ming Obsidian-Ebony Push-Lacquer (`玄黑推光大漆`) — deep museum ink-lacquer gravitas
  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1218,
    roughness: 0.45,
    metalness: 0.07,
    clearcoat: 0.28,
    clearcoatRoughness: 0.34,
    bumpMap: pbrMaps.lacquerGrainBump ?? null,
    bumpScale: 0.003,
    envMapIntensity: 0.74,
  });

  // Matte-satin Ming Imperial Cinnabar recessed lacquer band (`#6F1E18`) across the tall Sumeru waist
  const cinnabarBandMat = new THREE.MeshPhysicalMaterial({
    color: 0x6f1e18,
    roughness: 0.44,
    metalness: 0.05,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    bumpMap: pbrMaps.lacquerGrainBump ?? null,
    bumpScale: 0.003,
    envMapIntensity: 0.8,
  });

  // Engraved 1024px Taiji × Xiantian Bagua × 24 Solar Terms top dial with paired roughness & bump
  const topDiskMat = new THREE.MeshPhysicalMaterial({
    map: plinthTopMaps.map,
    roughness: plinthTopMaps.roughnessMap ? 1.0 : 0.44,
    roughnessMap: plinthTopMaps.roughnessMap,
    bumpMap: plinthTopMaps.bumpMap,
    bumpScale: 0.01,
    metalness: 0.28,
    clearcoat: 0.24,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.98,
  });

  // Brushed antique Ming cast-bronze moldings & ornate Ruyi cloud plaques
  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0a85c,
    roughness: pbrMaps.bronzeRough ? 0.84 : 0.32,
    roughnessMap: pbrMaps.bronzeRough ?? null,
    bumpMap: pbrMaps.bronzeBump ?? null,
    bumpScale: 0.006,
    metalness: 0.9,
    clearcoat: 0.14,
    clearcoatRoughness: 0.28,
    emissive: 0x201506,
    emissiveIntensity: 0.07,
    envMapIntensity: 1.24,
  });

  // 1. Taller Sculpted Ming Sumeru Body (`LatheGeometry`, 72 segs, Y = -0.340..0.000)
  const sumeruProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(1.22, -0.34),
    // Recessed shadow toe-kick
    new THREE.Vector2(1.22, -0.332),
    new THREE.Vector2(1.298, -0.326),
    new THREE.Vector2(1.304, -0.306),
    // Sweeping Ming ogee/bell-curve obsidian foot (`下枭须弥座`)
    new THREE.Vector2(1.292, -0.296),
    new THREE.Vector2(1.268, -0.278),
    new THREE.Vector2(1.224, -0.254),
    new THREE.Vector2(1.168, -0.228),
    new THREE.Vector2(1.124, -0.208),
    new THREE.Vector2(1.104, -0.194),
    // Tall recessed concave Ming Sumeru waist backing (`束腰`, Y = -0.186..-0.060)
    new THREE.Vector2(1.094, -0.184),
    new THREE.Vector2(1.086, -0.154),
    new THREE.Vector2(1.083, -0.124),
    new THREE.Vector2(1.086, -0.094),
    new THREE.Vector2(1.094, -0.064),
    // Flared upper obsidian crown collar rising to top bronze cornice
    new THREE.Vector2(1.116, -0.052),
    new THREE.Vector2(1.148, -0.036),
    new THREE.Vector2(1.17, -0.022),
    new THREE.Vector2(1.168, -0.008),
    new THREE.Vector2(1.152, -0.002),
    new THREE.Vector2(1.146, -0.008),
  ];
  const sumeruBody = new THREE.Mesh(new THREE.LatheGeometry(sumeruProfile, 72), lacquerMat);
  sumeruBody.name = 'Sumeru_Lacquer_Body';
  sumeruBody.receiveShadow = true;

  // 2. Flush Top Engraved Taiji × Xiantian Bagua Dial Disk at Y = 0.000 (R = 1.150)
  const topDial = new THREE.Mesh(new THREE.CircleGeometry(1.15, 72), topDiskMat);
  topDial.name = 'Bagua_Top_Dial';
  topDial.rotation.x = -Math.PI * 0.5;
  topDial.position.y = 0.0;
  topDial.receiveShadow = true;

  // 3. Proud Recessed Ming Imperial Cinnabar Sumeru Waist (`#6F1E18`, Y = -0.184..-0.064)
  const cinnabarProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.092, -0.185),
    new THREE.Vector2(1.097, -0.18),
    new THREE.Vector2(1.091, -0.152),
    new THREE.Vector2(1.088, -0.124),
    new THREE.Vector2(1.091, -0.096),
    new THREE.Vector2(1.097, -0.068),
    new THREE.Vector2(1.092, -0.063),
  ];
  const cinnabarBand = new THREE.Mesh(
    new THREE.LatheGeometry(cinnabarProfile, 72),
    cinnabarBandMat,
  );
  cinnabarBand.name = 'Sumeru_Cinnabar_Waist';
  cinnabarBand.receiveShadow = true;

  // 4. Bold Chamfered Brushed-Bronze Architectural Cornice & Base Moldings
  const topBezelRing = new THREE.Mesh(
    createChamferedRingGeo(1.148, 1.186, -0.022, 0.0045, 0.0055),
    bronzeMat,
  );
  topBezelRing.name = 'Sumeru_Top_Cornice_Ring';

  const waistUpperRing = new THREE.Mesh(
    createChamferedRingGeo(1.092, 1.132, -0.068, -0.052, 0.0042),
    bronzeMat,
  );
  waistUpperRing.name = 'Sumeru_Waist_Upper_Molding';

  const waistLowerRing = new THREE.Mesh(
    createChamferedRingGeo(1.092, 1.128, -0.196, -0.18, 0.0042),
    bronzeMat,
  );
  waistLowerRing.name = 'Sumeru_Waist_Lower_Molding';

  const footRing = new THREE.Mesh(
    createChamferedRingGeo(1.27, 1.314, -0.338, -0.304, 0.006),
    bronzeMat,
  );
  footRing.name = 'Sumeru_Foot_Molding';

  // 5. 8 Curved Ornate Bronze Double-Scroll Ruyi Cloud Waist Plaques (`如意卷云束腰铜饰`)
  const plaqueInst = new THREE.InstancedMesh(createRuyiCartoucheGeo(), bronzeMat, 8);
  plaqueInst.name = 'Sumeru_Ruyi_Waist_Plaques';
  plaqueInst.receiveShadow = true;

  const spineInst = new THREE.InstancedMesh(createRuyiSpineGeo(), bronzeMat, 8);
  spineInst.name = 'Sumeru_Ruyi_Spine_Beads';
  spineInst.receiveShadow = true;

  // 6. 8 Miniature Cast-Bronze Octagonal Compass Studs (`八卦方位金钉`, inset around top deck)
  const studGeo = new THREE.CylinderGeometry(0.014, 0.021, 0.009, 8);
  const studInst = new THREE.InstancedMesh(studGeo, bronzeMat, 8);
  studInst.name = 'Bagua_Compass_Studs';
  studInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const theta = (i + 0.5) * (Math.PI / 4);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Curved plaques & spines are pre-bent around R_waist at angle 0 (+Z), so pure Y rotation places all 8
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, theta, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plaqueInst.setMatrixAt(i, dummy.matrix);
    spineInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cosT * 1.106, 0.0035, sinT * 1.106);
    dummy.rotation.set(0, -theta + Math.PI / 8, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    studInst.setMatrixAt(i, dummy.matrix);
  }
  plaqueInst.instanceMatrix.needsUpdate = true;
  spineInst.instanceMatrix.needsUpdate = true;
  studInst.instanceMatrix.needsUpdate = true;

  group.add(
    sumeruBody,
    topDial,
    cinnabarBand,
    topBezelRing,
    waistUpperRing,
    waistLowerRing,
    footRing,
    plaqueInst,
    spineInst,
    studInst,
  );

  return { group, bronzeMat };
}

/**
 * Sleek procedural Ming bronze cloud-cradle fallback shown inside `flightStandGroup`
 * before `/models/vitrine_feishu_stand.glb` completes loading or if offline.
 */
function buildProceduralFeishuStandFallback(bronzeMat: THREE.Material): THREE.Group {
  const fb = new THREE.Group();
  fb.name = 'Feishu_Stand_Fallback';

  // Octagonal stepped bronze base socket resting at Y = 0
  const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.165, 0.045, 8), bronzeMat);
  baseFoot.position.set(0, 0.0225, -0.18);
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.032, 16), bronzeMat);
  baseCollar.position.set(0, 0.06, -0.18);

  // Graceful sculpted S-curve Ming cloud stem rising cleanly to cradle at (0, 0.566, 0)
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, -0.18),
    new THREE.Vector3(0, 0.22, -0.24),
    new THREE.Vector3(0, 0.42, -0.12),
    new THREE.Vector3(0, 0.558, 0.0),
  ]);
  const stemMesh = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 28, 0.019, 12, false),
    bronzeMat,
  );
  stemMesh.castShadow = true;

  // Delicate curled Ming cloud flourish hugging the stem waist
  const curlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.21, -0.235),
    new THREE.Vector3(0.045, 0.26, -0.25),
    new THREE.Vector3(0.075, 0.305, -0.21),
    new THREE.Vector3(0.048, 0.325, -0.17),
  ]);
  const curlMesh = new THREE.Mesh(new THREE.TubeGeometry(curlCurve, 18, 0.01, 8, false), bronzeMat);

  // Flared lotus-petal cradle cup cradling Feishu cleanly at Y = 0.568
  const cupProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.548),
    new THREE.Vector2(0.022, 0.552),
    new THREE.Vector2(0.046, 0.562),
    new THREE.Vector2(0.062, 0.574),
    new THREE.Vector2(0.054, 0.576),
    new THREE.Vector2(0.026, 0.565),
    new THREE.Vector2(0.0, 0.562),
  ];
  const cradleCup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 24), bronzeMat);

  fb.add(baseFoot, baseCollar, stemMesh, curlMesh, cradleCup);
  return fb;
}

/**
 * Grounded museum studio shadow-catcher & subtle warm/cool Wudang incense-mist halo
 * sitting directly underneath the turntable base (`Y = -0.285`).
 */
function createStudioFloorHalo(): {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCoolMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCoolMix;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        // Grounded contact ambient-occlusion shadow directly beneath the turntable footprint
        float aoMask = 1.0 - smoothstep(0.30, 0.50, r);
        float aoAlpha = aoMask * aoMask * 0.84;

        // Restrained Palace Museum floor-bounce & subtle Wudang incense-mist penumbra
        float ringIn = smoothstep(0.34, 0.46, r);
        float ringOut = 1.0 - smoothstep(0.46, 0.78, r);
        float halo = ringIn * ringOut;
        float haloAlpha = halo * halo * 0.11;

        // Rich dark-museum amber-gold vs cool Qinglan mountain mist undertone (never milky grey)
        vec3 warmHalo = mix(vec3(0.24, 0.10, 0.06), vec3(0.40, 0.28, 0.13), smoothstep(0.38, 0.64, r));
        vec3 coolHalo = mix(vec3(0.06, 0.13, 0.20), vec3(0.15, 0.32, 0.42), smoothstep(0.38, 0.64, r));
        vec3 mistCol = mix(warmHalo, coolHalo, uCoolMix);
        vec3 shadowCol = vec3(0.012, 0.015, 0.022);

        float totalAlpha = clamp(aoAlpha + haloAlpha, 0.0, 0.88);
        float glowShare = haloAlpha / max(0.0001, aoAlpha + haloAlpha);
        vec3 finalCol = mix(shadowCol, mistCol, glowShare);

        gl_FragColor = vec4(finalCol, totalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), material);
  mesh.name = 'Studio_Floor_Mist_Halo';
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = -0.345;
  return { mesh, material };
}

export function createVitrineStudio({
  state,
  getActiveItem,
  getSelectedFinish,
  getUnlockedWonders,
  getLiveShichenState = () => null,
  getCanvasWrap,
  getStageCol,
  getLightBtn,
  setLoaderState,
  hideLoader,
  syncAutoRotateUI,
  syncExplodeButtonInPlace,
  syncFlipButtonInPlace,
  playUiFoley,
  onDisposeExternal,
}: VitrineStudioOptions): VitrineStudioController {
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let pmremRT: THREE.WebGLRenderTarget | null = null;
  let envLightMode: VitrineLightMode | null = null;
  let plinthTopMaps: PlinthTopMaps = { map: null, roughnessMap: null, bumpMap: null };
  let pbrMaps: VitrinePbrMaps = {};
  let keyLight: THREE.DirectionalLight | null = null;
  let rimLight: THREE.DirectionalLight | null = null;
  let fillLight: THREE.DirectionalLight | null = null;
  let hemiLight: THREE.HemisphereLight | null = null;
  let floorHaloMesh: THREE.Mesh | null = null;
  let floorHaloMat: THREE.ShaderMaterial | null = null;
  let plinthGroup: THREE.Group | null = null;
  let flightStandGroup: THREE.Group | null = null;
  let flightStandFallback: THREE.Group | null = null;
  let flightStandModelWrap: THREE.Group | null = null;
  let flightStandLoaded = false;
  let modelStage: THREE.Group | null = null;
  let gltfLoader: GLTFLoader | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let resizeListener: (() => void) | null = null;
  let rafId = 0;
  let lastFrameTs = 0;
  let loadSeq = 0;
  let isSoftwareGL = false;
  let stageInitialized = false;
  let activeModelWrap: THREE.Group | null = null;
  let activeModelItem: FigurineItem | null = null;
  let activeMovables: ExplodableEntry[] = [];
  let activeGuideLines: THREE.LineSegments | null = null;
  let activeGuideMat: THREE.LineDashedMaterial | null = null;

  const glbCache = new Map<string, THREE.Group>();
  const glbPending = new Map<string, Promise<THREE.Group>>();
  const stageCleanups: Array<() => void> = [];

  const listenStage = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    stageCleanups.push(() => target.removeEventListener(type, handler, options));
  };

  const flipAnim = {
    active: false,
    startMs: 0,
    durationMs: 420,
    fromY: 0,
    toY: 0,
    fromPitch: 0.13,
    toPitch: 0.13,
  };

  const orbit = {
    rotY: -0.22,
    targetRotY: -0.22,
    velY: 0,
    pitch: 0.22,
    targetPitch: 0.22,
    zoom: 1.0,
    targetZoom: 1.0,
    dragging: false,
    pointerId: null as number | null,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    axisLocked: false,
    lastX: 0,
    lastY: 0,
    lastTs: 0,
  };

  function isOccluded(): boolean {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.hidden ||
      document.body.classList.contains('shichen-open') ||
      document.body.classList.contains('lightbox-open'),
    );
  }

  function clearActiveModel(): void {
    if (!modelStage) return;
    if (activeModelWrap) {
      const ud = activeModelWrap.userData as VitrineSceneUserData | PostcardExhibitUserData;
      if (typeof ud.markDisposed === 'function') {
        ud.markDisposed();
      }
      const isCard = Boolean(ud.isPostcardExhibit);
      modelStage.remove(activeModelWrap);
      disposeObjectResources(activeModelWrap, { disposeGeometry: isCard, onlyShopOwned: true });
      activeModelWrap = null;
    }
    activeModelItem = null;
    if (activeGuideLines) {
      activeGuideLines.geometry.dispose();
      activeGuideLines = null;
    }
    if (activeGuideMat) {
      activeGuideMat.dispose();
      activeGuideMat = null;
    }
    activeMovables = [];
  }

  function loadCachedGlb(url: string): Promise<THREE.Group> {
    const cached = glbCache.get(url);
    if (cached) return Promise.resolve(cached);
    let pending = glbPending.get(url);
    if (!pending) {
      pending = new Promise<THREE.Group>((resolve, reject) => {
        if (!gltfLoader) {
          reject(new Error('GLTF loader unavailable'));
          return;
        }
        gltfLoader.load(
          url,
          (gltf) => {
            glbPending.delete(url);
            if (!gltf || !gltf.scene) {
              reject(new Error('Empty GLTF scene'));
              return;
            }
            if (state.disposed) {
              disposeObjectResources(gltf.scene, { disposeGeometry: true, onlyShopOwned: false });
              reject(new Error('Disposed'));
              return;
            }
            glbCache.set(url, gltf.scene);
            resolve(gltf.scene);
          },
          undefined,
          (err) => {
            glbPending.delete(url);
            reject(err instanceof Error ? err : new Error('GLB load failed'));
          },
        );
      });
      glbPending.set(url, pending);
    }
    return pending;
  }

  function applyFinishToFeishuStand(finishId: string): void {
    if (!flightStandModelWrap || !flightStandLoaded) return;
    disposeObjectResources(flightStandModelWrap, { disposeGeometry: false, onlyShopOwned: true });
    const matPicker = buildFeishuStandMaterials(finishId, pbrMaps);
    flightStandModelWrap.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const objData = mesh.userData as VitrineSceneUserData;
      if (!objData.origMatName) {
        const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        objData.origMatName = m?.name || '';
      }
      mesh.material = matPicker(mesh.name || '', objData.origMatName);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }

  function mountFeishuStandScene(parsedStand: THREE.Group, finishId: string): void {
    if (!flightStandModelWrap || !flightStandFallback || state.disposed) return;
    disposeObjectResources(flightStandModelWrap, { disposeGeometry: false, onlyShopOwned: true });
    flightStandModelWrap.clear();

    const clone = parsedStand.clone(true);
    clone.position.set(0, 0, 0);
    clone.scale.setScalar(1.0);
    flightStandModelWrap.add(clone);
    flightStandLoaded = true;
    applyFinishToFeishuStand(finishId);
    flightStandFallback.visible = false;
    flightStandModelWrap.visible = true;
    renderOneFrame();
  }

  function ensureFeishuStandLoaded(finishId: string): void {
    if (!flightStandModelWrap || !gltfLoader) return;
    if (flightStandLoaded) {
      applyFinishToFeishuStand(finishId);
      if (flightStandFallback) flightStandFallback.visible = false;
      flightStandModelWrap.visible = true;
      return;
    }
    const standUrl = sanitizeGlbUrl(FEISHU_STAND_GLB_URL);
    if (!standUrl) return;
    const cached = glbCache.get(standUrl);
    if (cached) {
      mountFeishuStandScene(cached, finishId);
      return;
    }
    void loadCachedGlb(standUrl).then(
      (standScene) => {
        if (state.disposed) return;
        const curItem = activeModelItem || getActiveItem();
        const curFin = curItem ? (getSelectedFinish(curItem)?.id ?? finishId) : finishId;
        mountFeishuStandScene(standScene, curFin);
      },
      () => {
        // Keep sleek procedural Ming bronze cloud-cradle fallback visible if stand GLB fails.
      },
    );
  }

  function handleVisibilityChange(): void {
    if (typeof document !== 'undefined' && !document.hidden && state.inView && !state.disposed) {
      wakeLoop();
    }
  }

  function handlePageShow(ev: Event): void {
    const e = ev as PageTransitionEvent;
    if (e.persisted && !state.disposed && state.inView) {
      renderOneFrame();
      wakeLoop();
    }
  }

  function rebuildEnvironment(mode: VitrineLightMode = state.lightMode): void {
    if (!renderer || !scene || isSoftwareGL) return;
    if (pmremRT) {
      try {
        pmremRT.dispose();
      } catch {
        // Ignore PMREM disposal errors.
      }
      pmremRT = null;
    }
    const cool = mode === 'cool';
    // Custom Palace Museum Dark-Gallery Feathered Softbox Studio PMREM
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const studioScene = new THREE.Scene();
    studioScene.background = new THREE.Color(cool ? 0x090f17 : 0x0b0e14);
    const softboxTex = createFeatheredSoftboxTexture();

    const addSoftbox = (
      w: number,
      h: number,
      colorHex: number,
      intensity: number,
      pos: readonly [number, number, number],
      lookAtTarget: readonly [number, number, number],
    ): void => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex).multiplyScalar(intensity),
          map: softboxTex,
          side: THREE.DoubleSide,
          transparent: Boolean(softboxTex),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(lookAtTarget[0], lookAtTarget[1], lookAtTarget[2]);
      studioScene.add(m);
    };

    // 1. Broad architectural overhead gallery skylight strip
    addSoftbox(
      11.0,
      7.5,
      cool ? 0xdcf0ff : 0xf7eee0,
      cool ? 2.75 : 2.6,
      [0.0, 9.2, 0.8],
      [0, 0.5, 0],
    );
    // 2. Feathered primary key softbox (warm ivory-gold vs crisp Qinglan mountain daylight)
    addSoftbox(
      5.4,
      9.5,
      cool ? 0xd8ecff : 0xffeccf,
      cool ? 4.4 : 4.8,
      [6.8, 5.4, 5.4],
      [0, 0.75, 0],
    );
    // 3. Sculpting back-rim diffuser (burnished gold kick vs celadon mountain rim)
    addSoftbox(
      4.0,
      8.8,
      cool ? 0x7ac5e0 : 0xffcb72,
      cool ? 5.2 : 5.6,
      [-6.2, 4.4, -5.6],
      [0, 0.75, 0],
    );
    // 4. Elevated gentle celadon shadow fill (raised to Y=4.2 so it never paints a blue band on plinth wall)
    addSoftbox(
      5.6,
      5.8,
      cool ? 0x8cc8e0 : 0x7daec6,
      cool ? 2.1 : 1.3,
      [-6.4, 4.2, 4.4],
      [0, 0.85, 0],
    );
    // 5. Subtle museum dark-wood floor bounce
    addSoftbox(14.0, 14.0, cool ? 0x162432 : 0x261f18, 0.55, [0, -5.2, 0], [0, 0, 0]);

    pmremRT = pmremGen.fromScene(studioScene, 0.044);
    studioScene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
    });
    if (softboxTex) softboxTex.dispose();
    pmremGen.dispose();
    scene.environment = pmremRT.texture;
    scene.environmentIntensity = cool ? 1.04 : 1.02;
    envLightMode = mode;
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function dispose(): void {
    state.disposed = true;
    stopLoop();
    try {
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (resizeListener && typeof window !== 'undefined') {
        window.removeEventListener('resize', resizeListener);
        resizeListener = null;
      }
      for (const cleanup of stageCleanups) {
        cleanup();
      }
      stageCleanups.length = 0;
      if (typeof onDisposeExternal === 'function') onDisposeExternal();
      clearActiveModel();
      if (flightStandModelWrap) {
        disposeObjectResources(flightStandModelWrap, {
          disposeGeometry: false,
          onlyShopOwned: true,
        });
        flightStandModelWrap.clear();
        flightStandLoaded = false;
      }
      glbPending.clear();
      for (const cachedScene of glbCache.values()) {
        disposeObjectResources(cachedScene, { disposeGeometry: true, onlyShopOwned: false });
      }
      glbCache.clear();
      if (plinthGroup) {
        disposeObjectResources(plinthGroup, { disposeGeometry: true, onlyShopOwned: false });
      }
      if (floorHaloMesh) {
        floorHaloMesh.geometry.dispose();
        floorHaloMesh = null;
      }
      if (floorHaloMat) {
        floorHaloMat.dispose();
        floorHaloMat = null;
      }
      if (pmremRT) {
        pmremRT.dispose();
        pmremRT = null;
      }
      plinthTopMaps.map?.dispose();
      plinthTopMaps.roughnessMap?.dispose();
      plinthTopMaps.bumpMap?.dispose();
      plinthTopMaps = { map: null, roughnessMap: null, bumpMap: null };
      for (const tx of Object.values(pbrMaps)) {
        if (tx && typeof tx.dispose === 'function') tx.dispose();
      }
      pbrMaps = {};
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
    } catch {
      // Ignore WebGL cleanup errors on teardown.
    }
  }

  function handlePageHide(ev: Event): void {
    const e = ev as PageTransitionEvent;
    // Preserve full WebGL state when browser stores page in bfcache
    if (e.persisted) {
      stopLoop();
      return;
    }
    dispose();
  }

  function initThreeStage(canvasWrap: HTMLElement): void {
    if (renderer || state.disposed) return;
    if (typeof WebGLRenderingContext === 'undefined') {
      setLoaderState('当前浏览器未启用 WebGL，可浏览右侧展品工艺规制', {
        spinner: false,
        retry: false,
      });
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoaderState('当前设备暂无法创建三维展台，可浏览右侧展品工艺规制', {
        spinner: false,
        retry: false,
      });
      return;
    }

    isSoftwareGL = detectSoftwareVitrineGL(renderer);
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const isMobileVitrine = /Android|iPhone|iPad|iPod/i.test(ua) || vw < 820;
    const w = Math.max(240, canvasWrap.clientWidth || 640);
    const h = Math.max(240, canvasWrap.clientHeight || 440);
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    renderer.setPixelRatio(
      isSoftwareGL ? Math.min(dpr, 0.75) : Math.min(dpr, isMobileVitrine ? 1.5 : 2),
    );
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGL;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasWrap.appendChild(renderer.domElement);

    listenStage(renderer.domElement, 'webglcontextlost', (e) => {
      e.preventDefault();
      state.contextLost = true;
      stopLoop();
      setLoaderState('三维画布上下文已暂停，稍候自动恢复', { spinner: false, retry: false });
    });
    listenStage(renderer.domElement, 'webglcontextrestored', () => {
      if (state.disposed) return;
      state.contextLost = false;
      rebuildEnvironment(state.lightMode);
      if (plinthTopMaps.map) plinthTopMaps.map.needsUpdate = true;
      if (plinthTopMaps.roughnessMap) plinthTopMaps.roughnessMap.needsUpdate = true;
      if (plinthTopMaps.bumpMap) plinthTopMaps.bumpMap.needsUpdate = true;
      const ud = activeModelWrap?.userData as VitrineSceneUserData | undefined;
      if (ud?.isPostcardExhibit && typeof ud.repaint === 'function') {
        ud.repaint();
      }
      if (activeModelWrap) hideLoader();
      else loadModelForActiveItem();
      renderOneFrame();
      wakeLoop();
    });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 1.35, 5.65);
    camera.lookAt(0, 0.56, 0);

    rebuildEnvironment(state.lightMode);
    pbrMaps = createVitrinePbrMaps();

    hemiLight = new THREE.HemisphereLight(0xf6e8d0, 0x1c1916, 0.54);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff0d4, 2.48);
    keyLight.position.set(3.6, 5.5, 4.4);
    keyLight.castShadow = true;
    const shadowRes = isMobileVitrine ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    Object.assign(keyLight.shadow.camera, {
      near: 1,
      far: 14,
      left: -2.6,
      right: 2.6,
      top: 2.6,
      bottom: -2.6,
    });
    keyLight.shadow.bias = -0.00018;
    keyLight.shadow.normalBias = 0.036;
    keyLight.shadow.radius = 2.4;
    scene.add(keyLight);

    rimLight = new THREE.DirectionalLight(0xe8be6e, 1.92);
    rimLight.position.set(-4.2, 3.4, -3.8);
    scene.add(rimLight);

    fillLight = new THREE.DirectionalLight(0x8fb5cc, 0.62);
    fillLight.position.set(-3.2, 2.1, 3.6);
    scene.add(fillLight);

    // Grounded museum floor shadow-catcher & luminous warm/cool mist halo beneath turntable
    const floorHalo = createStudioFloorHalo();
    floorHaloMesh = floorHalo.mesh;
    floorHaloMat = floorHalo.material;
    scene.add(floorHaloMesh);

    // Sculpted Wudang Ming Lacquer & Cast-Bronze Sumeru Turntable + Engraved Xiantian Bagua Dial
    plinthTopMaps = createPlinthTopMaps();
    const builtPlinth = buildSumeruTurntable(plinthTopMaps, pbrMaps);
    plinthGroup = builtPlinth.group;
    scene.add(plinthGroup);

    // Exhibit #04 Feishu Flight Stand (sleek bronze cloud-cradle fallback + lazy sculpted GLB mount)
    flightStandGroup = new THREE.Group();
    flightStandGroup.name = 'Feishu_Flight_Stand_Root';
    flightStandFallback = buildProceduralFeishuStandFallback(builtPlinth.bronzeMat);
    flightStandModelWrap = new THREE.Group();
    flightStandModelWrap.name = 'Feishu_Stand_Glb_Wrap';
    flightStandModelWrap.visible = false;
    flightStandGroup.add(flightStandFallback, flightStandModelWrap);
    flightStandGroup.visible = false;
    plinthGroup.add(flightStandGroup);

    modelStage = new THREE.Group();
    plinthGroup.add(modelStage);

    gltfLoader = createVitrineGltfLoader();

    listenStage(canvasWrap, 'pointerdown', (ev) => {
      const e = ev as PointerEvent;
      if (orbit.dragging || !e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      flipAnim.active = false;
      orbit.dragging = true;
      orbit.pointerId = e.pointerId;
      orbit.pointerType = e.pointerType || 'mouse';
      orbit.startX = e.clientX;
      orbit.startY = e.clientY;
      orbit.axisLocked = orbit.pointerType !== 'touch';
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = performance.now();
      orbit.velY = 0;
      if (orbit.axisLocked) {
        canvasWrap.classList.add('is-dragging');
        try {
          canvasWrap.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors.
        }
      }
      wakeLoop();
    });

    listenStage(canvasWrap, 'pointermove', (ev) => {
      const e = ev as PointerEvent;
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      if (!orbit.axisLocked) {
        const adx = Math.abs(e.clientX - orbit.startX);
        const ady = Math.abs(e.clientY - orbit.startY);
        if (adx < 5 && ady < 5) return;
        if (ady > adx * 1.15) {
          orbit.dragging = false;
          orbit.pointerId = null;
          return;
        }
        orbit.axisLocked = true;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        orbit.lastTs = performance.now();
        canvasWrap.classList.add('is-dragging');
        try {
          canvasWrap.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors.
        }
        return;
      }
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      const now = performance.now();
      const dt = Math.max(0.008, Math.min(0.06, (now - orbit.lastTs) / 1000));
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = now;

      const dRot = dx * 0.011;
      orbit.targetRotY += dRot;
      orbit.rotY = orbit.targetRotY;
      orbit.velY = orbit.velY * 0.5 + (dRot / dt) * 0.5;
      orbit.targetPitch = THREE.MathUtils.clamp(orbit.targetPitch + dy * 0.0055, -0.22, 0.72);
      wakeLoop();
    });

    const endDrag = (ev: Event): void => {
      const e = ev as PointerEvent;
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      const wasLocked = orbit.axisLocked;
      orbit.dragging = false;
      orbit.pointerId = null;
      canvasWrap.classList.remove('is-dragging');
      try {
        if (canvasWrap.hasPointerCapture(e.pointerId)) {
          canvasWrap.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore pointer capture errors.
      }
      // Do not inject rotational flick inertia when browser cancels pointer for vertical touch scrolling
      if (
        wasLocked &&
        e.type !== 'pointercancel' &&
        e.type !== 'lostpointercapture' &&
        performance.now() - orbit.lastTs <= 90
      ) {
        orbit.targetRotY += THREE.MathUtils.clamp(orbit.velY * 0.16, -0.9, 0.9);
      }
      wakeLoop();
    };
    listenStage(canvasWrap, 'pointerup', endDrag);
    listenStage(canvasWrap, 'pointercancel', endDrag);
    listenStage(canvasWrap, 'lostpointercapture', endDrag);

    listenStage(
      canvasWrap,
      'wheel',
      (ev) => {
        const e = ev as WheelEvent;
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        orbit.targetZoom = THREE.MathUtils.clamp(
          orbit.targetZoom + (e.deltaY > 0 ? 0.12 : -0.12),
          0.72,
          1.38,
        );
        wakeLoop();
      },
      { passive: false },
    );

    const onResize = (): void => {
      if (state.disposed || state.contextLost || !renderer || !camera) return;
      const rw = Math.max(240, canvasWrap.clientWidth || 640);
      const rh = Math.max(240, canvasWrap.clientHeight || 440);
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const dprCap = isSoftwareGL
        ? 0.75
        : /Android|iPhone|iPad|iPod/i.test(ua) || winW < 820
          ? 1.5
          : 2;
      renderer.setPixelRatio(Math.min(winDpr, dprCap));
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
      renderOneFrame();
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(canvasWrap);
    } else if (typeof window !== 'undefined') {
      resizeListener = onResize;
      window.addEventListener('resize', resizeListener);
    }

    if (typeof document !== 'undefined') {
      listenStage(document, 'visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      listenStage(window, 'pageshow', handlePageShow);
      listenStage(window, 'pagehide', handlePageHide);
    }
  }

  function ensureStageReady(): void {
    const canvasWrap = getCanvasWrap();
    if (stageInitialized || state.disposed || !canvasWrap) return;
    stageInitialized = true;
    initThreeStage(canvasWrap);
    applyStudioLighting();
    loadModelForActiveItem();
  }

  function applyStudioLighting(): void {
    if (!keyLight || !rimLight || !fillLight || !hemiLight) return;
    const cool = state.lightMode === 'cool';
    if (envLightMode !== state.lightMode) {
      rebuildEnvironment(state.lightMode);
    }
    keyLight.color.setHex(cool ? 0xe2f2ff : 0xfff0d4);
    keyLight.intensity = cool ? 2.32 : 2.48;
    rimLight.color.setHex(cool ? 0x7ac4dc : 0xe8be6e);
    rimLight.intensity = cool ? 2.05 : 1.92;
    fillLight.color.setHex(cool ? 0x9bc8de : 0x8fb5cc);
    fillLight.intensity = cool ? 0.78 : 0.62;
    hemiLight.color.setHex(cool ? 0xd4ebf8 : 0xf6e8d0);
    hemiLight.groundColor.setHex(cool ? 0x101c26 : 0x1c1916);
    hemiLight.intensity = cool ? 0.58 : 0.54;

    if (floorHaloMat?.uniforms.uCoolMix) {
      floorHaloMat.uniforms.uCoolMix.value = cool ? 1.0 : 0.0;
    }

    const stageCol = getStageCol();
    const lightBtn = getLightBtn();
    if (stageCol) stageCol.classList.toggle('light-cool', cool);
    if (lightBtn) {
      lightBtn.textContent = cool ? '清岚光' : '暖金光';
      lightBtn.setAttribute('aria-pressed', cool ? 'true' : 'false');
    }
    renderOneFrame();
  }

  function applyFinishToActiveModel(item: FigurineItem, finishId: string): void {
    if (!activeModelWrap || !activeModelItem || activeModelItem.id !== item.id) return;
    const wrapData = activeModelWrap.userData as VitrineSceneUserData;
    if (item.kind === 'postcard' && typeof wrapData.updateMotif === 'function') {
      wrapData.updateMotif(finishId);
      wakeLoop();
      return;
    }
    disposeObjectResources(activeModelWrap, { disposeGeometry: false, onlyShopOwned: true });
    const matPicker = buildFigurineMaterials(item.id, finishId, pbrMaps);
    activeModelWrap.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const objData = mesh.userData as VitrineSceneUserData;
      if (!objData.origMatName) {
        const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        objData.origMatName = m?.name || '';
      }
      mesh.material = matPicker(mesh.name || '', objData.origMatName);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    if (item.camera?.flightStand) {
      applyFinishToFeishuStand(finishId);
    }
    renderOneFrame();
  }

  function mountPostcardExhibit(item: FigurineItem): void {
    if (!modelStage) return;
    clearActiveModel();
    const fin = getSelectedFinish(item);
    const wrap = create3DPostcardExhibit(
      fin?.id ?? 'jinding_dawn',
      getUnlockedWonders,
      () => renderOneFrame(),
      getLiveShichenState,
    );
    activeModelWrap = wrap;
    activeModelItem = item;
    modelStage.add(wrap);
    if (flightStandGroup) flightStandGroup.visible = false;

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.28;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.14;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
  }

  function mountParsedModel(item: FigurineItem, parsedScene: THREE.Group): void {
    if (!modelStage) return;
    clearActiveModel();
    const clone = parsedScene.clone(true);
    clone.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const s = (item.camera?.scaleTarget ?? 2.15) / maxDim;
    const cradleY = item.camera?.flightStand ? 0.578 : 0.0;
    const zOff = Number(item.camera?.zOffset ?? 0);
    clone.scale.setScalar(s);
    clone.position.set(
      -rawCenter.x * s,
      -rawBox.min.y * s + (item.camera?.elevY ?? 0) - cradleY,
      -rawCenter.z * s + zOff,
    );

    const wrap = new THREE.Group();
    wrap.position.set(0, cradleY, 0);
    wrap.userData = { baseY: cradleY } satisfies VitrineSceneUserData;
    wrap.add(clone);

    activeMovables = [];
    if (item.camera?.explodable) {
      const guideVerts: number[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const ex = (mesh.userData ?? {}) as VitrineSceneUserData;
        if (ex.kind === 'beam') {
          const dir = Array.isArray(ex.dir) ? ex.dir : ([1, 0] as const);
          const basePos = mesh.position.clone();
          const tier = Number(ex.tier ?? 0);
          const yCoord = Number(ex.y ?? basePos.y);
          activeMovables.push({
            obj: mesh,
            kind: 'beam',
            tier,
            dirX: dir[0],
            dirZ: dir[1],
            basePos,
          });
          // Emit one dashed guide line per beam (skip wedge child duplicates)
          if (!String(mesh.name || '').includes('Wedge')) {
            guideVerts.push(0, yCoord, 0, dir[0] * 0.52, yCoord + (tier - 1) * 0.14, dir[1] * 0.52);
          }
        } else if (ex.kind === 'crown') {
          activeMovables.push({ obj: mesh, kind: 'crown', basePos: mesh.position.clone() });
        }
      });

      if (guideVerts.length) {
        activeGuideMat = new THREE.LineDashedMaterial({
          color: 0xf2cf82,
          dashSize: 0.055,
          gapSize: 0.036,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const gGeo = new THREE.BufferGeometry();
        gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
        activeGuideLines = new THREE.LineSegments(gGeo, activeGuideMat);
        activeGuideLines.computeLineDistances();
        activeGuideLines.visible = false;
        clone.add(activeGuideLines);
      }
    }

    activeModelWrap = wrap;
    activeModelItem = item;
    modelStage.add(wrap);

    const fin = getSelectedFinish(item);
    const finId = fin?.id ?? '';
    const usesFlightStand = Boolean(item.camera?.flightStand);
    if (flightStandGroup) {
      flightStandGroup.visible = usesFlightStand;
      if (usesFlightStand) {
        ensureFeishuStandLoaded(finId);
      }
    }

    applyFinishToActiveModel(item, finId);

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.35;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.22;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
  }

  function loadModelForActiveItem(): void {
    const item = getActiveItem();
    if (!item || !modelStage) return;
    const seq = ++loadSeq;

    if (item.kind === 'postcard') {
      mountPostcardExhibit(item);
      return;
    }

    if (!gltfLoader) return;
    const url = sanitizeGlbUrl(item.glbUrl);
    if (!url) {
      setLoaderState('展品模型路径校验未通过', { spinner: false, retry: false });
      return;
    }
    const cached = glbCache.get(url);
    if (cached) {
      mountParsedModel(item, cached);
      return;
    }

    // Clear previous exhibit cleanly before async load so stale meshes cannot be mutated mid-flight
    flipAnim.active = false;
    clearActiveModel();
    if (flightStandGroup) flightStandGroup.visible = false;
    renderOneFrame();
    const shortTitle = (item.title.split('·')[0] ?? item.title).trim();
    setLoaderState(`正在入柜《${shortTitle}》3D 原模…`, { spinner: true, retry: false });

    void loadCachedGlb(url).then(
      (sceneObj) => {
        if (state.disposed || seq !== loadSeq) return;
        mountParsedModel(item, sceneObj);
      },
      () => {
        if (!state.disposed && seq === loadSeq) {
          setLoaderState('三维展品加载受阻，可点击重试或先浏览右侧工艺说明', {
            spinner: false,
            retry: true,
          });
        }
      },
    );
  }

  function applyExplodePositions(ev: number): void {
    const tierEase = [
      THREE.MathUtils.smoothstep(ev, 0.0, 0.7),
      THREE.MathUtils.smoothstep(ev, 0.14, 0.84),
      THREE.MathUtils.smoothstep(ev, 0.26, 0.96),
    ] as const;
    const crownE = THREE.MathUtils.smoothstep(ev, 0.34, 1.0);
    for (const m of activeMovables) {
      if (m.kind === 'beam') {
        const te = tierEase[Math.min(2, Math.max(0, m.tier))] ?? tierEase[0];
        m.obj.position.x = m.basePos.x + m.dirX * te * 0.48;
        m.obj.position.z = m.basePos.z + m.dirZ * te * 0.48;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.14;
      } else {
        m.obj.position.y = m.basePos.y + crownE * 0.34;
      }
    }
    if (activeGuideLines && activeGuideMat) {
      const op = THREE.MathUtils.smoothstep(ev, 0.08, 0.55) * 0.88;
      activeGuideMat.opacity = op;
      activeGuideLines.visible = op > 0.01;
    }
  }

  function renderOneFrame(): void {
    if (state.disposed || state.contextLost || !renderer || !scene || !camera) return;
    const item = activeModelItem || getActiveItem();
    if (plinthGroup) plinthGroup.rotation.y = orbit.rotY;
    const aspect = camera.aspect || 1;
    const portraitPull = aspect < 1.0 ? Math.min(1.36, 1.0 / Math.max(0.72, aspect)) : 1.0;
    const baseDist = item?.camera?.dist ?? 5.15;
    const baseLookY = item?.camera?.lookY ?? 0.78;
    const radius = (baseDist + state.explodeVal * 0.85) * orbit.zoom * portraitPull;
    const lookY = baseLookY + state.explodeVal * 0.16;
    camera.position.set(0, lookY + Math.sin(orbit.pitch) * radius, Math.cos(orbit.pitch) * radius);
    camera.lookAt(0, lookY, 0);
    renderer.render(scene, camera);
  }

  function stepLoop(now: number): void {
    if (
      state.disposed ||
      state.contextLost ||
      !state.inView ||
      isOccluded() ||
      !renderer ||
      !scene ||
      !camera
    ) {
      rafId = 0;
      return;
    }

    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = now;

    if (flipAnim.active) {
      const u = Math.min(1, Math.max(0, (now - flipAnim.startMs) / flipAnim.durationMs));
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      orbit.rotY = orbit.targetRotY = flipAnim.fromY + (flipAnim.toY - flipAnim.fromY) * ease;
      orbit.pitch = orbit.targetPitch =
        flipAnim.fromPitch + (flipAnim.toPitch - flipAnim.fromPitch) * ease;
      if (u >= 1) {
        orbit.rotY = orbit.targetRotY = flipAnim.toY;
        orbit.pitch = orbit.targetPitch = flipAnim.toPitch;
        flipAnim.active = false;
      }
    } else {
      if (!orbit.dragging && state.autoRotate) orbit.targetRotY += dt * 0.3;
      const damp = 1 - Math.exp(-7.5 * dt);
      orbit.rotY += (orbit.targetRotY - orbit.rotY) * damp;
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * damp;
    }
    orbit.zoom += (orbit.targetZoom - orbit.zoom) * (1 - Math.exp(-8.0 * dt));

    const mounted = activeModelItem || getActiveItem();
    if (mounted?.kind === 'postcard' && !flipAnim.active) {
      const facingBack = Math.cos(orbit.rotY) < 0;
      if (facingBack !== state.postcardBack) {
        state.postcardBack = facingBack;
        syncFlipButtonInPlace();
      }
    }
    const bobbing = Boolean(activeModelWrap && mounted?.camera?.flightStand && !isReducedMotion());
    const wrapData = activeModelWrap?.userData as VitrineSceneUserData | undefined;
    const baseY = wrapData?.baseY ?? 0;
    if (bobbing && activeModelWrap) {
      // Pivot gracefully right around the brass cradle cup at Y=0.578
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = Math.sin(now * 0.002) * 0.036;
      activeModelWrap.rotation.z = Math.cos(now * 0.0015) * 0.032;
    } else if (activeModelWrap) {
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = 0;
      activeModelWrap.rotation.z = 0;
    }

    const targetEv = state.exploded ? 1.0 : 0.0;
    if (activeMovables.length > 0) {
      state.explodeVal += (targetEv - state.explodeVal) * (1 - Math.exp(-4.6 * dt));
      applyExplodePositions(state.explodeVal);
    }

    renderOneFrame();

    // Sleep when settled & idle (saves battery/GPU when autoRotate is paused or reduced-motion is enabled)
    const settled =
      !flipAnim.active &&
      !state.autoRotate &&
      !orbit.dragging &&
      !bobbing &&
      Math.abs(orbit.targetRotY - orbit.rotY) < 0.0005 &&
      Math.abs(orbit.targetPitch - orbit.pitch) < 0.0005 &&
      Math.abs(orbit.targetZoom - orbit.zoom) < 0.0005 &&
      Math.abs(targetEv - state.explodeVal) < 0.0005;

    if (settled) {
      orbit.rotY = orbit.targetRotY;
      orbit.pitch = orbit.targetPitch;
      orbit.zoom = orbit.targetZoom;
      state.explodeVal = targetEv;
      renderOneFrame();
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(stepLoop);
  }

  function wakeLoop(): void {
    if (
      rafId ||
      state.disposed ||
      state.contextLost ||
      !state.inView ||
      isOccluded() ||
      !renderer
    ) {
      return;
    }
    lastFrameTs = 0;
    rafId = requestAnimationFrame(stepLoop);
  }

  function toggleTwelveBeamsExplode(): void {
    const item = getActiveItem();
    if (!item?.camera?.explodable) return;
    state.exploded = !state.exploded;
    syncExplodeButtonInPlace();
    playUiFoley('wood');
    if (isReducedMotion()) {
      state.explodeVal = state.exploded ? 1.0 : 0.0;
      applyExplodePositions(state.explodeVal);
      renderOneFrame();
      return;
    }
    wakeLoop();
  }

  function togglePostcardFlip(): void {
    const item = getActiveItem();
    if (item?.kind !== 'postcard') return;
    // Pause auto-rotation when inspecting front/back face so the card stays readable
    if (state.autoRotate) {
      state.autoRotate = false;
      syncAutoRotateUI();
    }
    const nextBack = !(Math.cos(orbit.rotY) < 0);
    state.postcardBack = nextBack;
    syncFlipButtonInPlace();

    const baseFront = item.camera?.initRotY ?? 0.26;
    const targetBase = nextBack ? Math.PI - 0.16 : baseFront;
    let delta = (((targetBase - orbit.rotY) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (delta > Math.PI * 1.5) delta -= Math.PI * 2;
    if (Math.abs(delta) < 0.2) delta = Math.PI;
    const toY = orbit.rotY + delta;
    const toPitch = nextBack ? 0.08 : (item.camera?.initPitch ?? 0.13);

    playUiFoley('paper');
    if (isReducedMotion()) {
      flipAnim.active = false;
      orbit.rotY = orbit.targetRotY = toY;
      orbit.pitch = orbit.targetPitch = toPitch;
      renderOneFrame();
      return;
    }

    Object.assign(flipAnim, {
      active: true,
      startMs: performance.now(),
      durationMs: 420,
      fromY: orbit.rotY,
      toY,
      fromPitch: orbit.pitch,
      toPitch,
    });
    wakeLoop();
  }

  function zoomBy(delta: number): void {
    orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + delta, 0.72, 1.38);
    wakeLoop();
  }

  function resetView(): void {
    const item = getActiveItem();
    flipAnim.active = false;
    const baseRot = item?.camera?.initRotY ?? 0.35;
    orbit.targetRotY = baseRot + Math.round((orbit.rotY - baseRot) / (Math.PI * 2)) * Math.PI * 2;
    orbit.targetPitch = item?.camera?.initPitch ?? 0.2;
    orbit.targetZoom = 1.0;
    if (state.postcardBack) {
      state.postcardBack = false;
      syncFlipButtonInPlace();
    }
    if (isReducedMotion()) {
      orbit.rotY = orbit.targetRotY;
      orbit.pitch = orbit.targetPitch;
      orbit.zoom = orbit.targetZoom;
      renderOneFrame();
      return;
    }
    wakeLoop();
  }

  function cancelFlipAnim(): void {
    flipAnim.active = false;
  }

  function repaintPostcardIfActive(): void {
    const ud = activeModelWrap?.userData as VitrineSceneUserData | undefined;
    if (ud?.isPostcardExhibit && typeof ud.repaint === 'function') {
      ud.repaint();
    }
  }

  return {
    ensureStageReady,
    isStageInitialized: () => stageInitialized,
    applyStudioLighting,
    applyFinishToActiveModel,
    loadModelForActiveItem,
    toggleTwelveBeamsExplode,
    togglePostcardFlip,
    zoomBy,
    resetView,
    cancelFlipAnim,
    repaintPostcardIfActive,
    wakeLoop,
    stopLoop,
    dispose,
  };
}
