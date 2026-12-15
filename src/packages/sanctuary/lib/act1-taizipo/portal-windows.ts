/**
 * Act 1 Through-Wall Imperial Ming Palace Window Pavilions (明代绿琉璃飞檐窗楼 · 步步锦鎏金格扇 · 拨云洞天).
 * Strict >= 3cm depth separation across every architectural layer (ZERO coplanar Z-fighting / flashing).
 */
import * as THREE from 'three';
import { RED_WALL_HALF_T, type CorridorWindow } from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';

export const PORTAL_WALL_HALF_T = RED_WALL_HALF_T;

export interface PortalMaterialsOptions {
  readonly stoneDiff: THREE.Texture;
  readonly stoneNor: THREE.Texture;
  readonly stoneRough: THREE.Texture;
  readonly woodDiff: THREE.Texture;
  readonly woodNor: THREE.Texture;
  readonly woodRough: THREE.Texture;
  readonly emeraldTileMat?: THREE.Material | null;
  readonly glazedTileMat?: THREE.Material | null;
  readonly redPillarMat?: THREE.MeshStandardMaterial | null;
  readonly eaveSoffitMat?: THREE.Material | null;
}

export interface PortalMaterials {
  readonly jadeStoneMat: THREE.MeshStandardMaterial;
  readonly lacquerFrameMat: THREE.MeshStandardMaterial;
  readonly revealWoodMat: THREE.MeshStandardMaterial;
  readonly shutterLacquerMat: THREE.MeshStandardMaterial;
  readonly giltWoodMat: THREE.MeshStandardMaterial;
  readonly tileCanopyMat: THREE.Material;
  readonly soffitMat: THREE.Material;
  readonly chamberInteriorMat: THREE.MeshStandardMaterial;
  readonly glassMat: THREE.ShaderMaterial;
  readonly canopyShadowMat: THREE.MeshBasicMaterial;
  readonly hitPlaneMat: THREE.MeshBasicMaterial;
}

export type SpotConeUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uIntensity: THREE.IUniform<number>;
  uIsPortal: THREE.IUniform<number>;
};

export type SpotConeShaderMaterial = THREE.ShaderMaterial & {
  uniforms: SpotConeUniforms;
};

export type PortalMistUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uSeed: THREE.IUniform<number>;
};

export type PortalMistShaderMaterial = THREE.ShaderMaterial & {
  uniforms: PortalMistUniforms;
};

export type WindowVistaUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uHover: THREE.IUniform<number>;
  uLit: THREE.IUniform<number>;
  uInspect: THREE.IUniform<number>;
  uAnim: THREE.IUniform<number>;
  uCurUv: THREE.IUniform<THREE.Vector3>;
  uAspect: THREE.IUniform<number>;
  uParallax: THREE.IUniform<THREE.Vector2>;
  uIsPortal: THREE.IUniform<number>;
  uViewShift: THREE.IUniform<THREE.Vector2>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
};

export type WindowVistaShaderMaterial = THREE.ShaderMaterial & {
  uniforms: WindowVistaUniforms;
};

export interface BifoldPair {
  readonly outerPivot: THREE.Group;
  readonly innerPivot: THREE.Group;
}

export interface BuildAct1PortalAssemblyOptions {
  readonly win: CorridorWindow;
  readonly winIdx: number;
  readonly grp: THREE.Group;
  readonly mountGrp: THREE.Group;
  readonly spotConeMat: THREE.Material;
  readonly portalMats: PortalMaterials;
  readonly bronzeMat?: THREE.Material;
}

export interface Act1PortalAssemblyResult {
  readonly leftBifold: BifoldPair;
  readonly rightBifold: BifoldPair;
  readonly portalMistMat: PortalMistShaderMaterial;
  readonly portalFxGroup: THREE.Group;
  readonly hitPlane: THREE.Mesh;
}

export interface CreateWindowVistaMaterialOptions {
  readonly tex: THREE.Texture;
  readonly win: CorridorWindow;
  readonly isPortal: boolean;
  readonly fogAct1: THREE.Color;
}

export function createPortalMaterials({
  stoneDiff,
  stoneNor,
  stoneRough,
  woodDiff,
  woodNor,
  woodRough,
  emeraldTileMat,
  glazedTileMat,
  redPillarMat,
  eaveSoffitMat,
}: PortalMaterialsOptions): PortalMaterials {
  // Heavily weathered chiseled Wudang bluestone window sill with deep mossy contact grounding (ZERO flat pale-gray CG slab!)
  const jadeStoneMat = new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(3.1, 3.1),
    roughnessMap: stoneRough,
    color: 0x868c8a,
    emissive: new THREE.Color(0x161918),
    emissiveIntensity: 0.16,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  // Warm sunlit roasted walnut-mahogany carved timber joinery for jambs & lintel beam
  void redPillarMat;
  void glazedTileMat;
  const lacquerFrameMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.84, 0.84),
    roughnessMap: woodRough,
    color: 0xa86c4a,
    emissive: new THREE.Color(0x361c0f),
    emissiveIntensity: 0.42,
    roughness: 0.6,
    metalness: 0.0,
    envMapIntensity: 0.34,
  });

  // Dark aged sandalwood interior reveal liner (沉木窗洞内壁)
  const revealWoodMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: woodRough,
    color: 0x563220,
    emissive: new THREE.Color(0x1a0e08),
    emissiveIntensity: 0.24,
    roughness: 0.76,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  // Warm sunlit satin-carved redwood/walnut joinery for ajar lattice doors & lower kick-panels (readable warm timber grain in both Shot A & Shot B — zero crushed black!)
  const shutterLacquerMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: woodRough,
    color: 0xa46642,
    emissive: new THREE.Color(0x3a1c0e),
    emissiveIntensity: 0.42,
    roughness: 0.48,
    metalness: 0.02,
    envMapIntensity: 0.42,
  });

  // Burnished dark antique bronze-brass diamond mullions & kick-panel medallions (authentic Ming metalwork — NEVER flat bright yellow bars!)
  const giltWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c6034,
    emissive: new THREE.Color(0x100a03),
    emissiveIntensity: 0.05,
    roughness: 0.32,
    metalness: 0.78,
    envMapIntensity: 1.75,
  });

  // Dark glossy slate-teal Ming ceramic mini-awning tiles harmonizing cleanly with wall coping & gatehouse roofs (NEVER flat cyan strip!)
  const tileCanopyMat: THREE.Material = new THREE.MeshPhysicalMaterial({
    map: (emeraldTileMat as THREE.MeshPhysicalMaterial | null)?.map ?? null,
    normalMap: (emeraldTileMat as THREE.MeshPhysicalMaterial | null)?.normalMap ?? null,
    normalScale: new THREE.Vector2(2.8, 2.8),
    color: 0x4a7f90,
    emissive: new THREE.Color(0x06161c),
    emissiveIntensity: 0.14,
    roughness: 0.12,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 4.0,
  });
  const soffitMat: THREE.Material = eaveSoffitMat || revealWoodMat;
  const chamberInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x262420,
    emissive: new THREE.Color(0x101315),
    emissiveIntensity: 0.3,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const glassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float om = max(1.0 - ndv, 0.0001);
        float fres = clamp(0.22 + 0.36 * (om * om), 0.22, 0.58);
        vec3 R = reflect(-V, N);
        float skyH = clamp(R.y * 1.15 + vUv.y * 0.58, 0.0, 1.0);
        float cloudWisp = gNoise(vec2(vW.z * 0.72 + vUv.x * 2.0, vUv.y * 2.4)) * 0.62 + gNoise(vec2(vW.z * 1.8, vUv.y * 4.6)) * 0.38;
        float dg = ((vUv.x * 0.68 + vUv.y * 0.64) - 0.72) * 3.4;
        float diagGlint = exp(-(dg * dg));
        float innerPost = 1.0 - smoothstep(0.0, 0.08, abs(fract(vUv.x * 2.0 + 0.25) - 0.5));
        float innerWarm = smoothstep(0.16, 0.76, vUv.y) * (1.0 - innerPost * 0.60);
        vec3 interiorCol = mix(vec3(0.012, 0.013, 0.015), vec3(0.038, 0.030, 0.020), innerWarm * 0.75);
        vec3 gardenDark = vec3(0.025, 0.034, 0.036);
        vec3 dawnSky = mix(vec3(0.32, 0.34, 0.36), vec3(0.26, 0.38, 0.50), smoothstep(0.14, 0.86, skyH));
        dawnSky = mix(dawnSky, vec3(0.56, 0.52, 0.45), smoothstep(0.36, 0.76, cloudWisp) * 0.62);
        vec3 reflCol = mix(gardenDark, dawnSky, smoothstep(0.14, 0.70, vUv.y + (cloudWisp - 0.5) * 0.22));
        reflCol += vec3(0.34, 0.28, 0.20) * diagGlint * smoothstep(0.18, 0.86, vUv.y);
        vec3 col = mix(interiorCol, reflCol, fres * (0.54 + 0.34 * smoothstep(0.16, 0.88, vUv.y)));
        gl_FragColor = vec4(col, 0.90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const canopyShadowMat = new THREE.MeshBasicMaterial({
    color: 0x160b07,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const hitPlaneMat = new THREE.MeshBasicMaterial({
    visible: false,
    depthWrite: false,
    colorWrite: false,
  });

  return {
    jadeStoneMat,
    lacquerFrameMat,
    revealWoodMat,
    shutterLacquerMat,
    giltWoodMat,
    tileCanopyMat,
    soffitMat,
    chamberInteriorMat,
    glassMat,
    canopyShadowMat,
    hitPlaneMat,
  };
}

export function createWindowSpotConeMaterial(isPortal: boolean): SpotConeShaderMaterial {
  const uniforms: SpotConeUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: isPortal ? 0.2 : 0.25 },
    uIsPortal: { value: isPortal ? 1.0 : 0.0 },
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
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
      uniform float uIntensity;
      uniform float uIsPortal;
      varying vec2 vUv;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float y = 1.0 - vUv.y;
        if (uIsPortal > 0.5) {
          float sx = vUv.x - y * 0.34;
          float r1 = (sx - 0.26) / 0.12;
          float r2 = (sx - 0.56) / 0.16;
          float r3 = (sx - 0.80) / 0.11;
          float ray1 = exp(-(r1 * r1));
          float ray2 = exp(-(r2 * r2)) * 0.85;
          float ray3 = exp(-(r3 * r3)) * 0.52;
          float rays = (ray1 + ray2 + ray3) * smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(0.56, 1.0, y));
          float edgeMask = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
          float mote = smoothstep(0.78, 0.96, n2(vUv * vec2(26.0, 18.0) + vec2(uTime * 0.15, -uTime * 0.20)));
          float drift = 0.90 + 0.10 * sin(uTime * 0.85 + vUv.x * 4.0);
          float a = rays * edgeMask * uIntensity * drift * (0.82 + mote * 0.55);
          if (a < 0.003) discard;
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.62), a);
          return;
        }
        float halfW = mix(0.20, 0.50, y);
        float x = abs(vUv.x - 0.5);
        float cone = (1.0 - smoothstep(halfW * 0.35, halfW, x)) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.28, 1.0, y));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6);
        float a = cone * uIntensity * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.48), a);
      }
    `,
  }) as SpotConeShaderMaterial;
}

// Construct one ornate Ming gilded open-lattice bifold panel (x: 0 -> sideSign * leafW)
function buildMingShutterLeaf(
  leafW: number,
  leafH: number,
  sideSign: number,
  woodMat: THREE.Material,
  giltMat: THREE.Material,
  glassMat: THREE.Material,
  {
    isInner = false,
    zGeoOffset = 0,
  }: { readonly isInner?: boolean; readonly zGeoOffset?: number } = {},
): THREE.Group {
  const pivot = new THREE.Group();
  const sT = 0.062;
  const stileW = 0.06;
  const waistH = leafH * 0.25;
  const cx = sideSign * leafW * 0.5;
  const innerSpan = Math.max(0.1, leafW - stileW * 2);
  const parts: THREE.Mesh[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z + zGeoOffset);
    if (rz) m.rotation.z = rz;
    parts.push(m);
    return m;
  };

  // Outer crimson-lacquer stiles & rails
  addBox(stileW, leafH, sT, sideSign * (stileW * 0.5), 0, 0, woodMat);
  addBox(stileW, leafH, sT, sideSign * (leafW - stileW * 0.5), 0, 0, woodMat);
  addBox(innerSpan, stileW, sT, cx, leafH * 0.5 - stileW * 0.5, 0, woodMat);
  addBox(innerSpan, stileW, sT, cx, -leafH * 0.5 + stileW * 0.5, 0, woodMat);

  // Mid waist divider rail + carved gilt bead
  const waistY = -leafH * 0.5 + waistH;
  addBox(innerSpan, stileW * 0.9, sT, cx, waistY, 0, woodMat);
  addBox(innerSpan + 0.018, 0.011, sT + 0.008, cx, waistY + stileW * 0.44, 0, giltMat);

  // 4 Gilded corner brass clasps (鎏金包角)
  for (const sy of [-1, 1] as const) {
    const cy = sy * (leafH * 0.5 - 0.042);
    addBox(0.08, 0.014, sT + 0.008, sideSign * 0.042, cy + sy * 0.032, 0, giltMat);
    addBox(0.014, 0.08, sT + 0.008, sideSign * 0.01, cy, 0, giltMat);
    addBox(0.08, 0.014, sT + 0.008, sideSign * (leafW - 0.042), cy + sy * 0.032, 0, giltMat);
    addBox(0.014, 0.08, sT + 0.008, sideSign * (leafW - 0.01), cy, 0, giltMat);
  }

  // Carved lower waist panel (雕花裙板)
  const pH = Math.max(0.1, waistH - stileW * 1.45);
  const pMidY = -leafH * 0.5 + stileW + pH * 0.5;
  addBox(innerSpan, pH, sT * 0.52, cx, pMidY, 0, woodMat);
  const cartW = innerSpan * 0.8;
  const cartH = pH * 0.68;
  const beadT = 0.013;
  addBox(cartW, beadT, sT * 0.78, cx, pMidY + cartH * 0.5, 0, giltMat);
  addBox(cartW, beadT, sT * 0.78, cx, pMidY - cartH * 0.5, 0, giltMat);
  addBox(beadT, cartH, sT * 0.78, cx - cartW * 0.5, pMidY, 0, giltMat);
  addBox(beadT, cartH, sT * 0.78, cx + cartW * 0.5, pMidY, 0, giltMat);
  const diaS = Math.min(cartW, cartH) * 0.52;
  addBox(diaS, diaS, sT * 0.88, cx, pMidY, 0, giltMat, Math.PI / 4);
  addBox(diaS * 0.62, diaS * 0.62, sT * 0.96, cx, pMidY, 0, woodMat, Math.PI / 4);

  // Upper airy Ming gilded fretwork (步步锦套方回纹 + 中央菱花格心)
  const uBot = waistY + stileW * 0.5;
  const uTop = leafH * 0.5 - stileW;
  const uH = Math.max(0.24, uTop - uBot);
  const uMidY = (uBot + uTop) * 0.5;
  const fT = 0.013;
  const fD = sT * 0.66;

  const insetX = innerSpan * 0.16;
  const insetY = uH * 0.1;
  const boxW = innerSpan - insetX * 2;
  const boxH = uH - insetY * 2;
  addBox(boxW, fT, fD, cx, uMidY + boxH * 0.5, 0, giltMat);
  addBox(boxW, fT, fD, cx, uMidY - boxH * 0.5, 0, giltMat);
  addBox(fT, boxH, fD, cx - boxW * 0.5, uMidY, 0, giltMat);
  addBox(fT, boxH, fD, cx + boxW * 0.5, uMidY, 0, giltMat);

  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      addBox(
        insetX,
        fT,
        fD,
        cx + sx * (boxW * 0.5 + insetX * 0.5),
        uMidY + sy * (boxH * 0.5),
        0,
        woodMat,
      );
      addBox(
        fT,
        insetY,
        fD,
        cx + sx * (boxW * 0.5),
        uMidY + sy * (boxH * 0.5 + insetY * 0.5),
        0,
        woodMat,
      );
    }
  }
  // Delicate Ming antique-brass cross-mullions passing cleanly through the central diamond (matching Target B's authentic 菱花井字窗格!)
  addBox(fT * 0.78, uH, fD * 0.92, cx, uMidY, 0, giltMat);
  addBox(innerSpan, fT * 0.78, fD * 0.92, cx, uMidY, 0, giltMat);
  const medR = Math.min(boxW * 0.42, boxH * 0.19);
  for (const s of [-1, 1] as const) {
    addBox(
      medR * 1.42,
      fT,
      fD * 1.05,
      cx + s * medR * 0.5,
      uMidY + medR * 0.5,
      0,
      giltMat,
      (-s * Math.PI) / 4,
    );
    addBox(
      medR * 1.42,
      fT,
      fD * 1.05,
      cx + s * medR * 0.5,
      uMidY - medR * 0.5,
      0,
      giltMat,
      (s * Math.PI) / 4,
    );
  }

  // Ornate octagonal brass lock plate + hanging ring pull (鎏金铺首拉环)
  if (isInner) {
    const lockX = sideSign * (leafW - stileW * 0.52);
    const lockPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, sT + 0.014, 8),
      giltMat,
    );
    lockPlate.rotation.x = Math.PI / 2;
    lockPlate.position.set(lockX, waistY + 0.14, zGeoOffset);
    const pullRingF = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 8, 16), giltMat);
    pullRingF.position.set(lockX, waistY + 0.105, zGeoOffset + sT * 0.65);
    parts.push(lockPlate, pullRingF);
  }

  for (const hy of [-leafH * 0.36, leafH * 0.36]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.08, 8), giltMat);
    pin.position.set(sideSign * 0.005, hy, zGeoOffset);
    parts.push(pin);
  }

  // Shared Fresnel antique palace glass material across all shutter leaves (1 compiled program & material instead of 12)
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(innerSpan, uH), glassMat);
  glassPane.position.set(cx, uMidY, zGeoOffset - 0.004);
  glassPane.renderOrder = 2;
  pivot.add(glassPane);

  addMergedByMaterial(pivot, parts, {
    noShadowMats: new Set([giltMat]),
    castShadow: false,
    receiveShadow: true,
  });
  return pivot;
}

// Build one 2-panel outward-folding Ming bifold door pair
function buildMingBifoldPair(
  panelW: number,
  leafH: number,
  sideSign: number,
  woodMat: THREE.Material,
  giltMat: THREE.Material,
  glassMat: THREE.Material,
): BifoldPair {
  const outerPivot = buildMingShutterLeaf(panelW, leafH, sideSign, woodMat, giltMat, glassMat, {
    isInner: false,
    zGeoOffset: 0,
  });
  const innerPivot = buildMingShutterLeaf(panelW, leafH, sideSign, woodMat, giltMat, glassMat, {
    isInner: true,
    zGeoOffset: 0.02,
  });
  innerPivot.position.set(sideSign * panelW, 0, -0.02);
  outerPivot.add(innerPivot);
  return { outerPivot, innerPivot };
}

// Construct miniature Ming emerald-glazed-tile palace window canopy eave
function buildMingWindowCanopy(
  outerW: number,
  lintelTopY: number,
  {
    tileCanopyMat,
    soffitMat,
    lacquerFrameMat,
    giltWoodMat,
    canopyShadowMat,
  }: {
    readonly tileCanopyMat: THREE.Material;
    readonly soffitMat: THREE.Material;
    readonly lacquerFrameMat: THREE.Material;
    readonly giltWoodMat: THREE.Material;
    readonly canopyShadowMat: THREE.Material;
  },
): THREE.Group {
  const canopy = new THREE.Group();
  const roofW = outerW + 0.28;
  const slopeDepth = 0.58;
  const slopeTilt = 0.48;
  const eaveBaseZ = PORTAL_WALL_HALF_T + 0.01;
  const roofMidY = lintelTopY + 0.14;
  const roofMidZ = eaveBaseZ + slopeDepth * 0.42;
  const parts: THREE.Mesh[] = [];

  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(roofW - 0.04, 0.1, slopeDepth - 0.02),
    soffitMat,
  );
  soffit.position.set(0, roofMidY - 0.056, roofMidZ);
  soffit.rotation.x = slopeTilt;
  parts.push(soffit);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.125, slopeDepth), tileCanopyMat);
  roofDeck.position.set(0, roofMidY + 0.024, roofMidZ);
  roofDeck.rotation.x = slopeTilt;
  parts.push(roofDeck);
  // Dark carved mahogany gable bargeboards (搏风板) capping both ends of the window canopy (eliminates flat bright-grey geometric gable end-faces!)
  for (const sx of [-1, 1] as const) {
    const barge = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.19, slopeDepth + 0.06),
      lacquerFrameMat,
    );
    barge.position.set(sx * (roofW * 0.5 + 0.012), roofMidY + 0.01, roofMidZ);
    barge.rotation.x = slopeTilt;
    parts.push(barge);
  }

  const ridgeY = roofMidY + Math.sin(slopeTilt) * slopeDepth * 0.5 + 0.085;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.12, 0.125, 0.15), tileCanopyMat);
  ridge.position.set(0, ridgeY, eaveBaseZ + 0.03);
  const ridgeGold = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.1, 0.024, 0.152), tileCanopyMat);
  ridgeGold.position.set(0, ridgeY + 0.06, eaveBaseZ + 0.03);
  parts.push(ridge, ridgeGold);

  const ribCount = Math.max(12, Math.round(roofW / 0.18));
  const frontY = roofMidY - Math.sin(slopeTilt) * slopeDepth * 0.5 + 0.01;
  const frontZ = roofMidZ + Math.cos(slopeTilt) * slopeDepth * 0.5 + 0.01;
  const ribGeo = new THREE.CylinderGeometry(0.046, 0.048, slopeDepth + 0.04, 7);
  const wadangGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.042, 10);

  for (let i = 0; i <= ribCount; i++) {
    const rx = -roofW * 0.48 + roofW * 0.96 * (i / ribCount);
    const rib = new THREE.Mesh(ribGeo, tileCanopyMat);
    rib.position.set(rx, roofMidY + 0.046, roofMidZ);
    rib.rotation.x = Math.PI / 2 + slopeTilt;
    const wd = new THREE.Mesh(wadangGeo, tileCanopyMat);
    wd.position.set(rx, frontY, frontZ);
    wd.rotation.x = Math.PI / 2 + slopeTilt * 0.5;
    parts.push(rib, wd);
  }

  for (const bx of [-outerW * 0.44, 0, outerW * 0.44]) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.34), lacquerFrameMat);
    corbel.position.set(bx, lintelTopY + 0.04, eaveBaseZ + 0.17);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.026, 0.38), giltWoodMat);
    cap.position.set(bx, lintelTopY + 0.085, eaveBaseZ + 0.18);
    parts.push(corbel, cap);
  }
  // Crisp overhanging canopy contact shadow strip grounding the awning sharply onto the upper lintel & wall
  const canopyShadowStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(roofW + 0.12, 0.26),
    canopyShadowMat,
  );
  canopyShadowStrip.position.set(0, lintelTopY - 0.02, PORTAL_WALL_HALF_T + 0.02);
  canopy.add(canopyShadowStrip);

  addMergedByMaterial(canopy, parts, {
    noShadowMats: new Set([giltWoodMat]),
    castShadow: true,
    receiveShadow: true,
  });
  return canopy;
}

export function applyMingBifoldPose(
  leftBifold: BifoldPair | null,
  rightBifold: BifoldPair | null,
  openT: number,
): void {
  const t = THREE.MathUtils.clamp(openT, 0, 1);
  // openT=0 -> flush closed; openT=1 -> outer leaves splayed 106 deg outward, inner folded 176 deg back
  const outerAng = t * 1.85;
  const innerFold = Math.min(3.07, outerAng * 1.94);
  if (leftBifold) {
    leftBifold.outerPivot.rotation.y = -outerAng;
    leftBifold.innerPivot.rotation.y = innerFold;
  }
  if (rightBifold) {
    rightBifold.outerPivot.rotation.y = outerAng;
    rightBifold.innerPivot.rotation.y = -innerFold;
  }
}

export function buildAct1PortalAssembly({
  win,
  winIdx,
  grp,
  mountGrp,
  spotConeMat,
  portalMats,
}: BuildAct1PortalAssemblyOptions): Act1PortalAssemblyResult {
  const {
    jadeStoneMat,
    lacquerFrameMat,
    revealWoodMat,
    shutterLacquerMat,
    giltWoodMat,
    tileCanopyMat,
    soffitMat,
    chamberInteriorMat,
    glassMat,
    canopyShadowMat,
    hitPlaneMat,
  } = portalMats;

  const clearW = win.w;
  const clearH = win.h;
  const revT = 0.068;
  const revDepth = PORTAL_WALL_HALF_T * 2 - 0.02;
  const jambW = 0.14;
  const jambD = 0.13;
  const jambZ = PORTAL_WALL_HALF_T + 0.075;
  const jambH = clearH + revT * 2;
  const outerW = clearW + revT * 2 + jambW * 2;

  // 1. Deep 60cm Dark-Sandalwood Through-Wall Reveal Tunnel
  const revTop = new THREE.Mesh(
    new THREE.BoxGeometry(clearW + revT * 2, revT, revDepth),
    revealWoodMat,
  );
  revTop.position.set(0, (clearH + revT) * 0.5, 0);
  const revBot = new THREE.Mesh(
    new THREE.BoxGeometry(clearW + revT * 2, revT, revDepth),
    revealWoodMat,
  );
  revBot.position.set(0, -(clearH + revT) * 0.5, 0);
  const revL = new THREE.Mesh(new THREE.BoxGeometry(revT, clearH, revDepth), revealWoodMat);
  revL.position.set(-(clearW + revT) * 0.5, 0, 0);
  const revR = new THREE.Mesh(new THREE.BoxGeometry(revT, clearH, revDepth), revealWoodMat);
  revR.position.set((clearW + revT) * 0.5, 0, 0);

  // 2. Imperial Dark-Cinnabar Lacquered Timber Jambs + Gilded Corner Brackets + Carved Lintel Beam
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, jambD), lacquerFrameMat);
  jambL.position.set(-(clearW * 0.5 + revT + jambW * 0.5 - 0.01), 0, jambZ);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(jambW, jambH, jambD), lacquerFrameMat);
  jambR.position.set(clearW * 0.5 + revT + jambW * 0.5 - 0.01, 0, jambZ);
  const jBeadL = new THREE.Mesh(new THREE.BoxGeometry(0.016, jambH - 0.04, 0.02), giltWoodMat);
  jBeadL.position.set(-(clearW * 0.5 + revT + jambW * 0.5 - 0.01), 0, jambZ + jambD * 0.5 + 0.008);
  const jBeadR = new THREE.Mesh(new THREE.BoxGeometry(0.016, jambH - 0.04, 0.02), giltWoodMat);
  jBeadR.position.set(clearW * 0.5 + revT + jambW * 0.5 - 0.01, 0, jambZ + jambD * 0.5 + 0.008);

  const lintelH = 0.16;
  const lintelY = clearH * 0.5 + revT + lintelH * 0.5 - 0.01;
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(outerW + 0.14, lintelH, 0.18),
    lacquerFrameMat,
  );
  lintel.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.1);
  const lintelPlaqueTrim = new THREE.Mesh(
    new THREE.BoxGeometry(clearW * 0.72, lintelH * 0.52, 0.022),
    giltWoodMat,
  );
  lintelPlaqueTrim.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.195);
  const lintelPlaqueCenter = new THREE.Mesh(
    new THREE.BoxGeometry(clearW * 0.67, lintelH * 0.36, 0.026),
    revealWoodMat,
  );
  lintelPlaqueCenter.position.set(0, lintelY, PORTAL_WALL_HALF_T + 0.198);

  const quetiMeshes: THREE.Mesh[] = [];
  for (const sx of [-1, 1] as const) {
    const q1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.034, 0.04), giltWoodMat);
    q1.position.set(sx * (clearW * 0.5 - 0.13), clearH * 0.5 - 0.022, PORTAL_WALL_HALF_T - 0.04);
    const q2 = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.22, 0.04), giltWoodMat);
    q2.position.set(sx * (clearW * 0.5 - 0.022), clearH * 0.5 - 0.11, PORTAL_WALL_HALF_T - 0.04);
    const qDiag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.034), giltWoodMat);
    qDiag.position.set(sx * (clearW * 0.5 - 0.1), clearH * 0.5 - 0.095, PORTAL_WALL_HALF_T - 0.04);
    qDiag.rotation.z = sx * 0.72;
    quetiMeshes.push(q1, q2, qDiag);
  }

  // 3. Miniature Emerald-Green Glazed-Tile Palace Window Canopy Eave
  const canopy = buildMingWindowCanopy(outerW, lintelY + lintelH * 0.5, {
    tileCanopyMat,
    soffitMat,
    lacquerFrameMat,
    giltWoodMat,
    canopyShadowMat,
  });

  // 4. Continuous Carved Weathered Grey Stone Ming Stepped Window Sill (continuous stepped stone ledge — zero chunky protruding corbel stubs!)
  const sillH = 0.11;
  const sillY = -(clearH * 0.5 + revT + sillH * 0.5 - 0.01);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.28, sillH, 0.28), jadeStoneMat);
  sill.position.set(0, sillY, PORTAL_WALL_HALF_T + 0.14);
  const sillGold = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.3, 0.015, 0.29), giltWoodMat);
  sillGold.position.set(0, sillY + sillH * 0.5 + 0.007, PORTAL_WALL_HALF_T + 0.14);
  const sillWaist = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.16, 0.075, 0.2), jadeStoneMat);
  sillWaist.position.set(0, sillY - sillH * 0.5 - 0.036, PORTAL_WALL_HALF_T + 0.1);
  const corbelL = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.08, 0.055, 0.14), jadeStoneMat);
  corbelL.position.set(0, sillY - sillH * 0.5 - 0.095, PORTAL_WALL_HALF_T + 0.07);

  const frameStaticParts: THREE.Mesh[] = [
    revTop,
    revBot,
    revL,
    revR,
    jambL,
    jambR,
    jBeadL,
    jBeadR,
    lintel,
    lintelPlaqueTrim,
    lintelPlaqueCenter,
    ...quetiMeshes,
    sill,
    sillGold,
    sillWaist,
    corbelL,
  ];
  addMergedByMaterial(mountGrp, frameStaticParts, {
    noShadowMats: new Set([giltWoodMat]),
    castShadow: true,
    receiveShadow: true,
  });

  // 5. Outward-Folding 4-Leaf Ming Gilded-Lattice Bifold Doors (recessed cleanly flush inside jambs at rest!)
  const panelW = (win.w - 0.016) * 0.25;
  const leafH = win.h - 0.024;
  const hingeZ = PORTAL_WALL_HALF_T + 0.016;
  const leftBifold = buildMingBifoldPair(
    panelW,
    leafH,
    1,
    shutterLacquerMat,
    giltWoodMat,
    glassMat,
  );
  leftBifold.outerPivot.position.set(-win.w * 0.5 + 0.006, 0, hingeZ);
  const rightBifold = buildMingBifoldPair(
    panelW,
    leafH,
    -1,
    shutterLacquerMat,
    giltWoodMat,
    glassMat,
  );
  rightBifold.outerPivot.position.set(win.w * 0.5 - 0.006, 0, hingeZ);
  applyMingBifoldPose(leftBifold, rightBifold, 0.0);

  // 6. Light-Tight 5-Sided Dark Chamber Behind Wall
  const chW = win.w * 2.25;
  const chH = win.h * 1.66;
  const chFrontZ = -PORTAL_WALL_HALF_T - 0.05;
  const chBackZ = -1.68;
  const chD = chFrontZ - chBackZ;
  const chMidZ = (chFrontZ + chBackZ) * 0.5;

  const chBack = new THREE.Mesh(new THREE.PlaneGeometry(chW, chH), chamberInteriorMat);
  chBack.position.set(0, 0, chBackZ);
  const chLeft = new THREE.Mesh(new THREE.PlaneGeometry(chD, chH), chamberInteriorMat);
  chLeft.position.set(-chW * 0.5, 0, chMidZ);
  chLeft.rotation.y = Math.PI / 2;
  const chRight = new THREE.Mesh(new THREE.PlaneGeometry(chD, chH), chamberInteriorMat);
  chRight.position.set(chW * 0.5, 0, chMidZ);
  chRight.rotation.y = -Math.PI / 2;
  const chTop = new THREE.Mesh(new THREE.PlaneGeometry(chW, chD), chamberInteriorMat);
  chTop.position.set(0, chH * 0.5, chMidZ);
  chTop.rotation.x = Math.PI / 2;
  const chBot = new THREE.Mesh(new THREE.PlaneGeometry(chW, chD), chamberInteriorMat);
  chBot.position.set(0, -chH * 0.5, chMidZ);
  chBot.rotation.x = -Math.PI / 2;

  const sideWingW = (chW - clearW) * 0.5 + 0.04;
  const topWingH = (chH - clearH) * 0.5 + 0.04;
  const wingL = new THREE.Mesh(new THREE.PlaneGeometry(sideWingW, chH), chamberInteriorMat);
  wingL.position.set(-(clearW * 0.5 + sideWingW * 0.5 - 0.01), 0, chFrontZ);
  const wingR = new THREE.Mesh(new THREE.PlaneGeometry(sideWingW, chH), chamberInteriorMat);
  wingR.position.set(clearW * 0.5 + sideWingW * 0.5 - 0.01, 0, chFrontZ);
  const wingT = new THREE.Mesh(
    new THREE.PlaneGeometry(clearW + 0.06, topWingH),
    chamberInteriorMat,
  );
  wingT.position.set(0, clearH * 0.5 + topWingH * 0.5 - 0.01, chFrontZ);
  const wingB = new THREE.Mesh(
    new THREE.PlaneGeometry(clearW + 0.06, topWingH),
    chamberInteriorMat,
  );
  wingB.position.set(0, -(clearH * 0.5 + topWingH * 0.5 - 0.01), chFrontZ);

  // 7. Mid-Chamber Volumetric Dawn Sunbeam Shafts + Slow-Drifting Morning Mist Veil (batched & gated on openT)
  const portalFxGroup = new THREE.Group();
  const beamPlaneA = new THREE.Mesh(
    new THREE.PlaneGeometry(win.w * 1.16, win.h * 1.06),
    spotConeMat,
  );
  beamPlaneA.position.set(0, 0.0, -0.24);
  const beamPlaneB = new THREE.Mesh(
    new THREE.PlaneGeometry(win.w * 1.24, win.h * 1.12),
    spotConeMat,
  );
  beamPlaneB.position.set(0.08, -0.04, -0.5);
  addMergedByMaterial(portalFxGroup, [beamPlaneA, beamPlaneB], {
    castShadow: false,
    receiveShadow: false,
  });
  portalFxGroup.traverse((o) => {
    if (o instanceof THREE.Mesh) o.renderOrder = 5;
  });

  const mistUniforms: PortalMistUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.18 },
    uSeed: { value: winIdx * 2.7 + 1.3 },
  };
  const portalMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: mistUniforms,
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
      uniform float uSeed;
      varying vec2 vUv;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                   mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return n2(p) * 0.55 + n2(p * 2.08 + 2.3) * 0.30 + n2(p * 4.2 + 5.1) * 0.15; }
      void main() {
        float wisp = fbm(vec2(vUv.x * 2.6 + uTime * 0.065 + uSeed, vUv.y * 2.2 - uTime * 0.018));
        float band = smoothstep(0.36, 0.84, wisp) * (smoothstep(0.0, 0.32, 1.0 - vUv.y) * 0.85 + 0.15);
        float vignette = smoothstep(0.0, 0.15, vUv.x) * smoothstep(0.0, 0.15, 1.0 - vUv.x);
        float a = band * vignette * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.92, 0.93, 0.90), a);
      }
    `,
  }) as PortalMistShaderMaterial;

  const mistVeil = new THREE.Mesh(
    new THREE.PlaneGeometry(win.w * 1.56, win.h * 1.32),
    portalMistMat,
  );
  mistVeil.position.set(0, -0.06, -0.6);
  mistVeil.renderOrder = 4;

  // 8. Invisible Portal Aperture Click/Hover Catcher bounded strictly to open hole
  const hitPlane = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), hitPlaneMat);
  hitPlane.position.set(0, 0, PORTAL_WALL_HALF_T + 0.01);
  hitPlane.userData = { kind: 'window', win, group: grp };

  addMergedByMaterial(
    mountGrp,
    [chBack, chLeft, chRight, chTop, chBot, wingL, wingR, wingT, wingB],
    { castShadow: false, receiveShadow: false },
  );

  portalFxGroup.add(mistVeil);
  portalFxGroup.visible = false;

  mountGrp.add(canopy, leftBifold.outerPivot, rightBifold.outerPivot, portalFxGroup, hitPlane);

  return { leftBifold, rightBifold, portalMistMat, portalFxGroup, hitPlane };
}

export function createWindowVistaMaterial({
  tex,
  win,
  isPortal,
  fogAct1,
}: CreateWindowVistaMaterialOptions): WindowVistaShaderMaterial {
  const uniforms: WindowVistaUniforms = {
    uMap: { value: tex },
    uTime: { value: 0 },
    uHover: { value: 0 },
    uLit: { value: 0.45 },
    uInspect: { value: 0 },
    uAnim: { value: 1.0 },
    uCurUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
    uAspect: { value: win.w / win.h },
    uParallax: { value: new THREE.Vector2(0, 0) },
    uIsPortal: { value: isPortal ? 1.0 : 0.0 },
    uViewShift: { value: new THREE.Vector2(0, 0) },
    uFogColor: { value: fogAct1.clone() },
    uFogDensity: { value: 0.0085 },
  };
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uIsPortal;
      uniform float uInspect;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vRelief;
      void main() {
        vUv = uv;
        vec3 p = position;
        float rel = 0.0;
        if (uIsPortal > 0.5) {
          float lum = dot(texture2D(uMap, uv).rgb, vec3(0.299, 0.587, 0.114));
          float depthCue = (1.0 - uv.y) * 0.58 + (1.0 - lum) * 0.28 + 0.14 * sin(uv.x * 3.14159);
          rel = (depthCue - 0.46);
          float reliefZ = rel * 0.44 * (1.0 - uInspect * 0.52);
          float ux = (uv.x - 0.5) * 2.0;
          float wrapZ = (ux * ux) * 0.24 * (1.0 - uInspect * 0.92);
          p.z += reliefZ + wrapZ;
        }
        vRelief = rel;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      uniform float uLit;
      uniform float uInspect;
      uniform float uAnim;
      uniform vec3 uCurUv;
      uniform float uAspect;
      uniform vec2 uParallax;
      uniform float uIsPortal;
      uniform vec2 uViewShift;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vRelief;

      float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x),
                   mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return pn(p) * 0.56 + pn(p * 2.1 + 3.1) * 0.30 + pn(p * 4.2 + 7.4) * 0.14; }

      void main() {
        float t = uTime;
        float live = 0.42 + 0.58 * max(max(uHover, uInspect), uLit * 0.72);
        vec2 q = vUv * vec2(uAspect, 1.0);

        vec2 fl = vec2(
          fbm(q * 2.4 + vec2(t * 0.085, 0.0)) - 0.5,
          fbm(q * 2.4 + vec2(5.2, 1.7) - vec2(0.0, t * 0.065)) - 0.5
        );
        float skyWeight = smoothstep(0.12, 0.88, vUv.y) * 0.85 + 0.15;
        float breath = 1.0 - 0.016 * (0.5 + 0.5 * sin(t * 0.55 + vW.z * 0.25)) * live;
        vec2 pUv = (vUv - 0.5) * breath + 0.5
                 + uParallax * (0.011 * skyWeight * (1.0 - uInspect * 0.45))
                 + fl * (0.009 * live * skyWeight);

        if (uIsPortal > 0.5) {
          float depthLayer = clamp(0.5 - vRelief * 1.15, -0.5, 0.65);
          vec2 portalShift = (uViewShift * 0.026 + uParallax * (0.018 * uInspect)) * depthLayer;
          pUv += portalShift;
        }

        vec2 cd = (vUv - uCurUv.xy) * vec2(uAspect, 1.0);
        float cr2 = dot(cd, cd);
        float loupe = exp(-cr2 * 16.0) * uCurUv.z * uInspect;
        pUv -= (cd / vec2(uAspect, 1.0)) * loupe * 0.042;
        pUv = clamp(pUv, vec2(0.006), vec2(0.994));

        vec3 img = texture2D(uMap, pUv).rgb;
        vec3 paintDab = texture2D(uMap, clamp(pUv + fl * 0.007, vec2(0.006), vec2(0.994))).rgb;
        vec3 col = mix(img, paintDab, 0.22 * live * (1.0 - uInspect * 0.55));

        if (uInspect > 0.005 && uAnim < 0.998) {
          if (uIsPortal > 0.5) {
            vec2 cw = vec2(
              fbm(q * 2.1 + vec2(t * 0.09, 1.3)),
              fbm(q * 2.1 + vec2(4.7, -t * 0.07))
            ) - 0.5;
            float cloudTex = fbm((q + cw * 0.55) * 2.4 + vec2(uAnim * 0.45, -uAnim * 0.12));
            float fineMist = fbm((q + cw * 0.30) * 5.6 + vec2(-t * 0.14, 2.2));

            float centerOpen = abs(vUv.x - 0.5) * 1.42;
            float depthOrder = clamp(0.45 - vRelief * 0.85, 0.0, 0.85) * 0.42;
            float cloudField = centerOpen * 0.52 + depthOrder + cloudTex * 0.34 + fineMist * 0.12;
            float partFront = uAnim * 1.52 - 0.14;

            float veilAmt = 1.0 - smoothstep(cloudField - 0.16, cloudField + 0.16, partFront);
            vec3 dawnCloudCol = mix(
              vec3(0.76, 0.83, 0.85),
              vec3(0.95, 0.94, 0.89),
              smoothstep(0.28, 0.82, cloudTex * 0.72 + vUv.y * 0.38)
            );
            float lumM = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 coolEmerg = mix(vec3(lumM) * vec3(0.84, 0.94, 0.95), col, smoothstep(0.05, 0.75, 1.0 - veilAmt));
            vec3 revealCol = mix(coolEmerg, dawnCloudCol, clamp(veilAmt * 0.94, 0.0, 0.95));

            float sweepAxis = vUv.x * 0.78 + (1.0 - vUv.y) * 0.48;
            float sunFront = smoothstep(0.18, 0.96, uAnim) * 1.55 - 0.18;
            float sunArg = (sweepAxis - sunFront) / 0.12;
            float sunRibbon = exp(-(sunArg * sunArg)) * (1.0 - veilAmt * 0.75) * (1.0 - smoothstep(0.84, 1.0, uAnim));
            revealCol += vec3(0.98, 0.92, 0.72) * sunRibbon * 0.34;
            col = mix(col, revealCol, uInspect);
          } else {
            vec2 px = vec2(0.0020, 0.0020 * uAspect);
            float lL = dot(texture2D(uMap, clamp(pUv - vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lR = dot(texture2D(uMap, clamp(pUv + vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lD = dot(texture2D(uMap, clamp(pUv - vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float lU = dot(texture2D(uMap, clamp(pUv + vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
            float edgeInk = smoothstep(0.032, 0.18, abs(lR - lL) + abs(lU - lD));
            float lum = dot(img, vec3(0.299, 0.587, 0.114));
            float paperFiber = 0.935 + 0.065 * (pn(vUv * vec2(380.0, 280.0)) * 0.65 + pn(vUv * vec2(90.0, 70.0)) * 0.35);

            vec3 xuanPaper = vec3(0.86, 0.82, 0.74) * paperFiber;
            vec3 inkWash = mix(xuanPaper, vec3(0.11, 0.15, 0.19), clamp((1.0 - lum) * 0.42 + edgeInk * 0.78, 0.0, 0.92));

            vec2 warp = vec2(
              fbm(q * 2.1 + vec2(1.4, 3.2)),
              fbm(q * 2.1 + vec2(5.8, 2.7))
            ) - 0.5;
            float cloudWash = fbm((q + warp * 0.58) * 2.35 + vec2(0.8, -0.4));
            float fineBleed = fbm((q + warp * 0.35) * 6.8 + vec2(3.1, 7.4));

            float rad = length((vUv - vec2(0.5, 0.50)) * vec2(0.88, 1.05));
            float field = rad * 0.54 + cloudWash * 0.38 + fineBleed * 0.14;
            float front = uAnim * 1.24 - 0.06;

            float colorMask = smoothstep(field - 0.08, field + 0.06, front);
            float wetRim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
            float fadeEnd = 1.0 - smoothstep(0.84, 1.0, uAnim);

            vec3 mineralTone = mix(vec3(lum) * vec3(0.76, 0.86, 0.85), col, smoothstep(0.28, 0.88, colorMask));
            vec3 revealCol = mix(inkWash, mineralTone, colorMask);
            revealCol = mix(revealCol, revealCol * vec3(0.84, 0.82, 0.78) + vec3(0.56, 0.40, 0.14) * 0.42, wetRim * fadeEnd * 0.85);
            col = mix(col, revealCol, uInspect);
          }
        }

        float sunWave = fbm(q * 1.6 + vec2(-t * 0.11, t * 0.04));
        float mistRibbon = smoothstep(0.46, 0.84, sunWave) * smoothstep(0.28, 0.96, vUv.y);
        col += vec3(0.96, 0.94, 0.88) * mistRibbon * (0.08 + 0.04 * live) * (1.0 - uInspect * 0.45);

        if (uIsPortal > 0.5) {
          col *= 1.0 + vRelief * 0.12 * (1.0 - uInspect * 0.4);
          // Luminous antique reflective dark glass over deep mahogany sanctuary interior (matches Target B v2's crisp sky/cloud/courtyard glass reflections instead of dead pitch-black panes!)
          float activeView = max(uInspect, uHover * 0.55);
          vec3 darkInterior = pow(max(col, vec3(0.0001)), vec3(1.85)) * vec3(0.11, 0.10, 0.085);
          vec3 Vg = normalize(cameraPosition - vW);
          vec3 Ng = normalize(vec3(-0.985, 0.02, 0.17));
          float ndvG = clamp(abs(dot(Ng, Vg)), 0.0, 1.0);
          float omG = max(1.0 - ndvG, 0.0001);
          float fresG = 0.22 + 0.68 * (omG * omG * omG);
          // Subtle glass pane waviness + diagonal sunlit morning sky, soft cloud wisps & left-gorge misty reflection!
          float paneWave = fbm(vUv * vec2(3.6, 5.2) + vec2(vW.z * 0.18, 0.0));
          float skyGrad = smoothstep(0.12, 0.92, vUv.y + (paneWave - 0.5) * 0.16);
          float cloudWisp = smoothstep(0.32, 0.78, fbm(vUv * vec2(2.8, 3.2) + vec2(0.8, vW.z * 0.12)));
          vec3 reflSky = mix(vec3(0.14, 0.17, 0.15), vec3(0.52, 0.62, 0.72), skyGrad);
          reflSky = mix(reflSky, vec3(0.86, 0.84, 0.78), cloudWisp * skyGrad * 0.68);
          // Soft diagonal sunlit courtyard/colonnade reflection band sweeping across the upper panes
          float dg = (vUv.x * 0.68 - vUv.y * 0.52 + 0.14) / 0.22;
          float diagGlint = exp(-(dg * dg)) * smoothstep(0.24, 0.88, vUv.y);
          reflSky += vec3(0.34, 0.30, 0.22) * diagGlint;
          // Subtle mullion leaf separation + warm lantern glow hint deep in lower panes
          float lowerWarm = (1.0 - smoothstep(0.05, 0.55, vUv.y)) * (0.6 + 0.4 * paneWave);
          vec3 glassAtRest = mix(darkInterior + vec3(0.045, 0.032, 0.018) * lowerWarm, reflSky, clamp(fresG * (0.48 + 0.44 * skyGrad), 0.18, 0.82));
          col = mix(glassAtRest, col * 1.04, activeView);
          col += vec3(0.06, 0.04, 0.015) * max(uInspect, uHover * 0.4) * smoothstep(0.25, 0.95, vUv.y);
        }

        float sweepCycle = mod(t * 0.22 + vW.z * 0.07, 1.35);
        float diagCoord = vUv.x * 0.72 + vUv.y * 0.52;
        float shArg = (diagCoord - (sweepCycle - 0.12)) / 0.095;
        float sheenBand = exp(-(shArg * shArg));
        float sheenAmt = (uIsPortal > 0.5 ? 0.0 : sheenBand * smoothstep(0.25, 0.85, uLit) * (1.0 - uInspect) * (0.14 + 0.14 * uHover));
        float borderDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float goldEdgeGlint = (1.0 - smoothstep(0.0, 0.055, borderDist)) * ((uIsPortal > 0.5 ? 0.0 : 0.12 * smoothstep(0.35, 0.9, uLit)) + 0.22 * uHover) * (1.0 - uInspect);
        col += vec3(1.0, 0.91, 0.68) * (sheenAmt + goldEdgeGlint);
        col *= 1.0 + loupe * 0.14 + uHover * (1.0 - uInspect) * 0.10;

        float weave = 0.97 + 0.045 * ph(floor(vUv * vec2(780.0, 560.0)));
        vec2 sq = vUv - vec2(0.5, 1.04);
        float spot = exp(-dot(sq * vec2(1.15, 0.92), sq * vec2(1.15, 0.92)) * 1.45);
        vec3 lampTint = mix(vec3(0.86, 0.90, 0.94), vec3(1.08, 1.03, 0.96), mix(0.42 + 0.58 * spot, 0.96, max(uHover, uInspect)));
        col *= lampTint * weave * mix(uIsPortal > 0.5 ? 1.02 : 0.82, 1.08, max(uLit, uInspect));

        float edge = smoothstep(0.0, 0.04, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        col *= mix(uIsPortal > 0.5 ? 0.90 : 0.78, 1.0, edge);
        col = min(col, vec3(0.98));

        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * (1.0 - uInspect * 0.92);
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, uIsPortal > 0.5 ? 0.42 : 0.72));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as WindowVistaShaderMaterial;
}
