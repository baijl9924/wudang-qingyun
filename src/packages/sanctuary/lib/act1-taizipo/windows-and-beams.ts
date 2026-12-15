import * as THREE from 'three';
import {
  TERRACE4_Y,
  WINDOWS,
  redWallCenterX,
  resolveRedWallBayHalfWidth,
  type CorridorWindow,
} from '../../../topography';
import { loadCachedSanctuaryGltf, notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import type { SanctuaryMaterials, SanctuaryTexLoader } from '../craft/materials';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import {
  PORTAL_WALL_HALF_T,
  applyMingBifoldPose,
  buildAct1PortalAssembly,
  createPortalMaterials,
  createWindowSpotConeMaterial,
  createWindowVistaMaterial,
  type BifoldPair,
  type PortalMistShaderMaterial,
  type SpotConeShaderMaterial,
  type WindowVistaShaderMaterial,
} from './portal-windows';

export type CorridorWindowLike = CorridorWindow & {
  readonly freestanding?: boolean;
};

export interface SanctuaryInspectRef {
  readonly kind: string;
  readonly win?: CorridorWindow;
}

export interface WindowsAndBeamsState {
  readonly entered: boolean;
  readonly portalZooming: boolean;
  readonly inspecting: SanctuaryInspectRef | null;
  readonly mouseNdc: THREE.Vector2;
  readonly mouseSmooth: THREE.Vector2;
  readonly hoveredObj: THREE.Object3D | null;
  readonly beamsExploded: boolean;
  beamsExplodeVal: number;
}

export interface WindowEntry {
  readonly win: CorridorWindow;
  readonly winIdx: number;
  readonly isPortal: boolean;
  readonly group: THREE.Group;
  readonly mountGrp: THREE.Group;
  readonly plane: THREE.Mesh;
  readonly hitPlane: THREE.Mesh;
  readonly mat: WindowVistaShaderMaterial;
  readonly frameMat: THREE.MeshStandardMaterial;
  readonly spotConeMat: SpotConeShaderMaterial;
  readonly portalMistMat: PortalMistShaderMaterial | null;
  readonly portalFxGroup?: THREE.Group | null;
  readonly leftBifold: BifoldPair | null;
  readonly rightBifold: BifoldPair | null;
  portalOpenT: number;
  lastAppliedOpenT?: number;
  lastFrameHex?: number;
  inspectStartOpenT: number;
  wasFocused: boolean;
  prevAnimVal: number;
  replayingCloseOpen: boolean;
  readonly basePos: THREE.Vector3;
  readonly baseQuat: THREE.Quaternion;
  readonly normal: THREE.Vector3;
  readonly rightVec: THREE.Vector3;
  hoverVal: number;
  litVal: number;
  inspectMix: number;
  animVal: number;
  tiltX: number;
  tiltY: number;
}

export interface TwelveBeamFallbackEntry {
  readonly mesh: THREE.Group;
  readonly baseY: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly tier: number;
}

export type GlbMovable =
  | {
      readonly obj: THREE.Object3D;
      readonly kind: 'beam';
      readonly tier: number;
      readonly dirX: number;
      readonly dirZ: number;
      readonly basePos: THREE.Vector3;
    }
  | {
      readonly obj: THREE.Object3D;
      readonly kind: 'crown';
      readonly basePos: THREE.Vector3;
    };

export type SurveyHaloUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uFocus: THREE.IUniform<number>;
  uExplode: THREE.IUniform<number>;
};

export interface BuildWindowsAndBeamsOptions {
  readonly scene: THREE.Scene;
  readonly loadTex: SanctuaryTexLoader;
  readonly loadMgr?: THREE.LoadingManager;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
  readonly deferBeams?: boolean;
}

export interface UpdateWindowsAndBeamsArgs {
  readonly t: number;
  readonly dt: number;
  readonly camera: THREE.Camera;
  readonly raycaster: THREE.Raycaster;
  readonly curFog: THREE.Color;
  readonly curFogDensity?: number;
  readonly state: WindowsAndBeamsState;
}

export interface WindowsAndBeamsSystem {
  readonly interactables: THREE.Object3D[];
  readonly windowEntries: WindowEntry[];
  readonly artifactGroup: THREE.Group;
  readonly plinthRing: THREE.Mesh;
  readonly beamsCore: THREE.Group;
  readonly fallbackBeamsGroup: THREE.Group;
  readonly twelveBeams: readonly TwelveBeamFallbackEntry[];
  readonly glbMovables: readonly GlbMovable[];
  isBeamsGlbLoaded(): boolean;
  ensureAct1Ready(): void;
  readonly artifactHit: THREE.Mesh;
  updateWindowsAndBeams(args: UpdateWindowsAndBeamsArgs): void;
}

interface BeamGlbUserData {
  readonly kind?: unknown;
  readonly dir?: unknown;
  readonly tier?: unknown;
  readonly y?: unknown;
}

function isRenderableMesh(obj: THREE.Object3D): obj is THREE.Mesh {
  return 'isMesh' in obj && (obj as { isMesh?: boolean }).isMesh === true;
}

/**
 * Builds the 7 gallery palace windows (3 Act 1 bifold Nine-Bend portals + 4 Act 3/4 corridor windows)
 * and the interactive 3D 「一柱十二梁」 Wuyunlou mortise-and-tenon cutaway stage.
 */
export function buildWindowsAndBeams({
  scene,
  loadTex,
  loadMgr,
  fogAct1,
  materials,
  deferBeams = false,
}: BuildWindowsAndBeamsOptions): WindowsAndBeamsSystem {
  const {
    slateWallMat,
    basaltWallMat,
    stoneMat,
    bronzeMat,
    timberMat,
    lampGlowMat,
    MAX_SPOTS,
    spotLiftArr,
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
  } = materials;

  const deferredTexLoader = new THREE.TextureLoader();
  const deferredWinPlaceholder = new THREE.DataTexture(new Uint8Array([22, 30, 38, 255]), 1, 1);
  deferredWinPlaceholder.colorSpace = THREE.SRGBColorSpace;
  deferredWinPlaceholder.needsUpdate = true;
  let act1WinTexLoaded = !deferBeams;
  let act3WinTexLoaded = false;

  /* ==========================================================================
     7. REAL PALACE WINDOW VIEWS (GLSL LIVING CLOUD-LIGHT & HOVER INK-REVEAL)
     ========================================================================== */
  const interactables: THREE.Object3D[] = [];
  const windowEntries: WindowEntry[] = [];
  const lampHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x4f4030,
    roughness: 0.44,
    metalness: 0.78,
    envMapIntensity: 0.95,
  });
  const portalMats = createPortalMaterials({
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
  });

  WINDOWS.forEach((win, winIdx) => {
    const winLike: CorridorWindowLike = win;
    const isAct1Portal = win.actId === 'act1';
    const WALL_HALF_T = PORTAL_WALL_HALF_T;

    let portalCenterX = win.pos[0];
    let portalRotY = win.rotY;
    if (isAct1Portal) {
      const az = win.pos[2];
      const halfBay = resolveRedWallBayHalfWidth(win.w);
      const zA = az + halfBay;
      const zB = az - halfBay;
      const xA = redWallCenterX(zA);
      const xB = redWallCenterX(zB);
      portalCenterX = (xA + xB) * 0.5;
      portalRotY = Math.atan2(-(zA - zB), xA - xB);
    }

    const grp = new THREE.Group();
    const mountGrp = new THREE.Group();
    if (isAct1Portal) {
      mountGrp.position.set(portalCenterX, win.pos[1], win.pos[2]);
      mountGrp.rotation.y = portalRotY;
      grp.position.set(portalCenterX, win.pos[1], win.pos[2]);
      grp.rotation.y = portalRotY;
    } else {
      grp.position.set(win.pos[0], win.pos[1], win.pos[2]);
      grp.rotation.y = win.rotY;
      mountGrp.position.set(win.pos[0], win.pos[1], win.pos[2]);
      mountGrp.rotation.y = win.rotY;
    }

    const frameMat = bronzeMat.clone();
    const border = isAct1Portal ? 0.026 : 0.075;
    const fDepth = isAct1Portal ? 0.032 : 0.09;
    const railZ = isAct1Portal ? WALL_HALF_T + 0.042 : 0.02;
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(win.w + border * 2, border, fDepth),
      frameMat,
    );
    topRail.position.set(0, (win.h + border) * 0.5, railZ);
    const botRail = new THREE.Mesh(
      new THREE.BoxGeometry(win.w + border * 2, border, fDepth),
      frameMat,
    );
    botRail.position.set(0, -(win.h + border) * 0.5, railZ);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
    leftRail.position.set(-(win.w + border) * 0.5, 0, railZ);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
    rightRail.position.set((win.w + border) * 0.5, 0, railZ);
    addMergedByMaterial(isAct1Portal ? mountGrp : grp, [topRail, botRail, leftRail, rightRail], {
      castShadow: false,
      receiveShadow: true,
    });

    const spotConeMat = createWindowSpotConeMaterial(isAct1Portal);

    let leftBifold: BifoldPair | null = null;
    let rightBifold: BifoldPair | null = null;
    let portalMistMat: PortalMistShaderMaterial | null = null;
    let portalFxGroup: THREE.Group | null = null;
    let hitPlane: THREE.Mesh | null = null;

    if (isAct1Portal) {
      const built = buildAct1PortalAssembly({
        win,
        winIdx,
        grp,
        mountGrp,
        spotConeMat,
        bronzeMat,
        portalMats,
      });
      leftBifold = built.leftBifold;
      rightBifold = built.rightBifold;
      portalMistMat = built.portalMistMat;
      portalFxGroup = built.portalFxGroup;
      hitPlane = built.hitPlane;
    } else {
      const lampW = win.w * 0.46;
      const lampY = win.h * 0.5 + 0.3;
      const lampBar = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.032, 0.056), lampHardwareMat);
      lampBar.position.set(0, lampY, 0.3);
      const lampFilament = new THREE.Mesh(
        new THREE.BoxGeometry(lampW * 0.86, 0.012, 0.028),
        lampGlowMat,
      );
      lampFilament.position.set(0, lampY - 0.018, 0.3);
      const lampHwParts: THREE.Mesh[] = [lampBar];
      for (const ax of [-lampW * 0.34, lampW * 0.34]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.3), lampHardwareMat);
        arm.position.set(ax, lampY + 0.006, 0.15);
        const rosette = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.036, 0.02, 10),
          lampHardwareMat,
        );
        rosette.rotation.x = Math.PI / 2;
        rosette.position.set(ax, lampY + 0.006, 0.01);
        lampHwParts.push(arm, rosette);
      }
      addMergedByMaterial(mountGrp, lampHwParts, { castShadow: false, receiveShadow: false });
      const spotCone = new THREE.Mesh(
        new THREE.PlaneGeometry(win.w * 1.38, win.h * 1.32),
        spotConeMat,
      );
      spotCone.position.set(0, 0.14, 0.14);
      spotCone.renderOrder = 4;
      mountGrp.add(lampFilament, spotCone);
    }
    scene.add(mountGrp);
    const mountDynamic = new Set<THREE.Object3D>();
    if (leftBifold) {
      mountDynamic.add(leftBifold.outerPivot);
      mountDynamic.add(leftBifold.innerPivot);
    }
    if (rightBifold) {
      mountDynamic.add(rightBifold.outerPivot);
      mountDynamic.add(rightBifold.innerPivot);
    }
    freezeStaticSubtree(mountGrp, mountDynamic);

    const tex = isAct1Portal && !deferBeams ? loadTex(win.img, true) : deferredWinPlaceholder;
    const mat = createWindowVistaMaterial({ tex, win, isPortal: isAct1Portal, fogAct1 });

    const planeGeo = isAct1Portal
      ? new THREE.PlaneGeometry(win.w * 1.92, win.h * 1.44, 56, 40)
      : new THREE.PlaneGeometry(win.w, win.h);
    const plane = new THREE.Mesh(planeGeo, mat);
    plane.position.z = isAct1Portal ? 0.0 : 0.05;
    plane.userData = { kind: 'window', win, group: grp };
    grp.add(plane);

    if (winLike.freestanding) {
      const backSlab = new THREE.Mesh(
        new THREE.BoxGeometry(win.w + border * 2.4, win.h + border * 2.4, 0.14),
        slateWallMat,
      );
      backSlab.position.set(0, 0, -0.09);
      grp.add(backSlab);
      const legH = Math.max(0.5, win.pos[1] - win.h * 0.5 - TERRACE4_Y + 0.08);
      for (const lx of [-win.w * 0.34, win.w * 0.34]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, legH, 8), bronzeMat);
        leg.position.set(lx, -(win.h * 0.5 + legH * 0.5), -0.05);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8), stoneMat);
        foot.position.set(lx, -(win.h * 0.5 + legH) + 0.06, -0.05);
        grp.add(leg, foot);
      }
    }

    scene.add(grp);
    interactables.push(isAct1Portal && hitPlane ? hitPlane : plane);

    const baseQuat = mountGrp.quaternion.clone();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(baseQuat).normalize();
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(baseQuat).normalize();
    const basePos = isAct1Portal
      ? mountGrp.position.clone().addScaledVector(normal, WALL_HALF_T)
      : grp.position.clone();
    if (isAct1Portal) {
      grp.position.copy(basePos).addScaledVector(normal, -1.04);
    }

    windowEntries.push({
      win,
      winIdx,
      isPortal: isAct1Portal,
      group: grp,
      mountGrp,
      plane,
      hitPlane: hitPlane ?? plane,
      mat,
      frameMat,
      spotConeMat,
      portalMistMat,
      portalFxGroup,
      leftBifold,
      rightBifold,
      portalOpenT: 0.0,
      lastAppliedOpenT: 0.0,
      lastFrameHex: -1,
      inspectStartOpenT: 0.24,
      wasFocused: false,
      prevAnimVal: 1.0,
      replayingCloseOpen: false,
      basePos,
      baseQuat,
      normal,
      rightVec,
      hoverVal: 0,
      litVal: 0.45,
      inspectMix: 0,
      animVal: 1.0,
      tiltX: 0,
      tiltY: 0,
    });
  });

  /* ==========================================================================
     8. INTERACTIVE 3D 「一柱十二梁」 MUSEUM ARCHITECTURAL CUTAWAY STAGE
     ========================================================================== */
  const artifactGroup = new THREE.Group();
  artifactGroup.position.set(-2.35, 1.55, -43.2);
  // Warm golden morning rim-light sculpting the tiered Twelve Beams stand cleanly against the stairs
  const beamsRimLight = materials.pointLightPool.register({
    id: 'act1_beams_rim',
    color: 0xffcb6b,
    intensity: 11.5,
    distance: 7.5,
    decay: 1.25,
    x: -2.35 - 1.15,
    y: 1.55 + 0.95,
    z: -43.2 + 1.15,
    priorityInspectKind: 'artifact',
  });
  scene.add(artifactGroup);

  const plinthBasalt = basaltWallMat || slateWallMat || stoneMat;
  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.12, 8), plinthBasalt);
  plinthBase.rotation.y = Math.PI / 8;
  plinthBase.position.y = -1.52;
  plinthBase.castShadow = true;
  plinthBase.receiveShadow = true;

  const plinthWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.74, 0.08, 8),
    slateWallMat || stoneMat,
  );
  plinthWaist.rotation.y = Math.PI / 8;
  plinthWaist.position.y = -1.42;
  plinthWaist.castShadow = true;
  plinthWaist.receiveShadow = true;

  const plinthWaistGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.752, 0.752, 0.016, 8, 1, true),
    bronzeMat,
  );
  plinthWaistGold.rotation.y = Math.PI / 8;
  plinthWaistGold.position.y = -1.42;

  const plinthDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.84, 0.11, 8), stoneMat);
  plinthDeck.rotation.y = Math.PI / 8;
  plinthDeck.position.y = -1.325;
  plinthDeck.castShadow = true;
  plinthDeck.receiveShadow = true;

  const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.014, 10, 36), bronzeMat);
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = -1.268;
  artifactGroup.add(plinthBase, plinthWaist, plinthWaistGold, plinthDeck, plinthRing);

  const surveyHaloUniforms: SurveyHaloUniforms = {
    uTime: { value: 0 },
    uFocus: { value: 0 },
    uExplode: { value: 0 },
  };
  const surveyHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: surveyHaloUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFocus;
      uniform float uExplode;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r < 0.52 || r > 1.0) discard;
        float ang = atan(p.y, p.x);

        float dIn  = (r - 0.62) / 0.0045;
        float dMid = (r - 0.78) / 0.0038;
        float dOut = (r - 0.94) / 0.0042;
        float ringIn  = exp(-(dIn * dIn)) * 0.72;
        float ringMid = exp(-(dMid * dMid)) * 0.56;
        float ringOut = exp(-(dOut * dOut)) * 0.48;

        float tick12 = smoothstep(0.985, 0.998, abs(cos((ang - uTime * 0.04) * 6.0)))
                     * smoothstep(0.62, 0.64, r) * (1.0 - smoothstep(0.93, 0.95, r)) * 0.62;
        float tick36 = smoothstep(0.96, 0.995, abs(cos((ang + uTime * 0.025) * 18.0)))
                     * smoothstep(0.78, 0.79, r) * (1.0 - smoothstep(0.845, 0.855, r)) * 0.45;

        float dArc = (r - 0.94) / 0.0075;
        float arcA = smoothstep(0.45, 0.96, cos(ang - uTime * 0.22)) * exp(-(dArc * dArc)) * 0.65;

        float mask = ringIn + ringMid + ringOut + tick12 + tick36 + arcA;
        // Strictly hidden while resting so Shot A/B water around the antique bronze stand has ZERO aliased bright gold pixel specks; blooms smoothly on hover/inspect/explode!
        float boost = clamp(uFocus * 0.72 + uExplode * 0.58, 0.0, 0.92);
        float alpha = clamp(mask * boost, 0.0, 0.82);
        if (alpha < 0.006) discard;
        vec3 col = mix(vec3(0.84, 0.69, 0.40), vec3(1.00, 0.91, 0.66), clamp(uFocus * 0.55 + uExplode * 0.45 + arcA * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as THREE.ShaderMaterial & { uniforms: SurveyHaloUniforms };

  const surveyHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 3.25), surveyHaloMat);
  surveyHaloMesh.rotation.x = -Math.PI / 2;
  surveyHaloMesh.position.y = -1.505;
  surveyHaloMesh.renderOrder = 3;
  surveyHaloMesh.visible = false;
  artifactGroup.add(surveyHaloMesh);

  const beamsCore = new THREE.Group();
  beamsCore.position.y = -1.265;
  artifactGroup.add(beamsCore);

  const wireframeEaveMat = new THREE.LineBasicMaterial({
    color: 0xe6c178,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const wireframeEaveGroup = new THREE.Group();
  wireframeEaveGroup.visible = false;
  (function buildWuyunlouWireframeEaves() {
    const segs: number[] = [];
    type Vec3 = readonly [number, number, number];
    const pushSeg = (a: Vec3, b: Vec3): void => {
      segs.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    };

    const yCollar = 2.48;
    const yEaveMid = 2.06;
    const yEaveTip = 2.18;
    const rIn = 0.44;
    const rOut = 1.18;
    const rTip = 1.34;

    const corners: readonly (readonly [number, number])[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const c0 = corners[i];
      const c1 = corners[(i + 1) % 4];
      if (!c0 || !c1) continue;
      const [cx0, cz0] = c0;
      const [cx1, cz1] = c1;
      pushSeg([cx0 * rIn, yCollar, cz0 * rIn], [cx1 * rIn, yCollar, cz1 * rIn]);
      pushSeg([cx0 * 0.84, 2.22, cz0 * 0.84], [cx1 * 0.84, 2.22, cz1 * 0.84]);
      const steps = 6;
      for (let s = 0; s < steps; s++) {
        const u0 = s / steps;
        const u1 = (s + 1) / steps;
        const evalEdge = (u: number): Vec3 => {
          const t = u * 2 - 1;
          const px = THREE.MathUtils.lerp(cx0, cx1, u);
          const pz = THREE.MathUtils.lerp(cz0, cz1, u);
          const kick = t * t;
          const rad = THREE.MathUtils.lerp(rOut, rTip, kick);
          const py = THREE.MathUtils.lerp(yEaveMid, yEaveTip, kick);
          return [px * rad, py, pz * rad];
        };
        pushSeg(evalEdge(u0), evalEdge(u1));
      }
      const hipSteps = 5;
      for (let s = 0; s < hipSteps; s++) {
        const u0 = s / hipSteps;
        const u1 = (s + 1) / hipSteps;
        const evalHip = (u: number): Vec3 => {
          const rad = THREE.MathUtils.lerp(rIn, rTip, u);
          const sag = Math.sin(u * Math.PI) * 0.14;
          const py = THREE.MathUtils.lerp(yCollar, yEaveTip, u) - sag;
          return [cx0 * rad, py, cz0 * rad];
        };
        pushSeg(evalHip(u0), evalHip(u1));
      }
      pushSeg([cx0 * 0.96, 0.72, cz0 * 0.96], [cx0 * 0.96, 2.08, cz0 * 0.96]);
    }

    const wfGeo = new THREE.BufferGeometry();
    wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    const wfLines = new THREE.LineSegments(wfGeo, wireframeEaveMat);
    wireframeEaveGroup.add(wfLines);
  })();
  beamsCore.add(wireframeEaveGroup);

  const fallbackBeamsGroup = new THREE.Group();
  fallbackBeamsGroup.position.y = 1.05;
  beamsCore.add(fallbackBeamsGroup);
  const masterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 2.08, 8), timberMat);
  fallbackBeamsGroup.add(masterCol);

  const twelveBeams: TwelveBeamFallbackEntry[] = [];
  const tierHeights = [-0.46, 0.04, 0.54] as const;
  for (let tier = 0; tier < 3; tier++) {
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2 + (tier === 1 ? Math.PI / 4 : 0);
      const len = 1.24 - tier * 0.08;
      const beam = new THREE.Group();
      const woodBar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.125, len), timberMat);
      const tenonCap = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.135, 0.09), timberMat);
      tenonCap.position.z = len * 0.45;
      beam.add(woodBar, tenonCap);
      beam.rotation.y = ang;
      const baseY = tierHeights[tier] ?? 0;
      beam.position.y = baseY;
      fallbackBeamsGroup.add(beam);
      twelveBeams.push({
        mesh: beam,
        baseY,
        dirX: Math.sin(ang),
        dirZ: Math.cos(ang),
        tier,
      });
    }
  }

  const glbSharedMats = {
    stone: new THREE.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNor,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: stoneRough,
      color: 0x90887a,
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.16,
      vertexColors: true,
    }),
    wedge: new THREE.MeshStandardMaterial({
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: woodRough,
      color: 0x4c2815,
      roughness: 0.58,
      metalness: 0.0,
      envMapIntensity: 0.22,
      vertexColors: true,
    }),
    mortise: new THREE.MeshStandardMaterial({
      color: 0x100a07,
      roughness: 0.94,
      metalness: 0.0,
      vertexColors: true,
    }),
    vermilion: new THREE.MeshPhysicalMaterial({
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: woodRough,
      color: 0x764c34,
      emissive: new THREE.Color(0x1c0d06),
      emissiveIntensity: 0.2,
      roughness: 0.36,
      metalness: 0.68,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
      envMapIntensity: 2.2,
      vertexColors: true,
    }),
    nanmu: new THREE.MeshPhysicalMaterial({
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: woodRough,
      color: 0x845838,
      emissive: new THREE.Color(0x221208),
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.52,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
      envMapIntensity: 1.4,
      vertexColors: true,
    }),
  };

  const guideLineMat = new THREE.LineDashedMaterial({
    color: 0xf2cf82,
    dashSize: 0.048,
    gapSize: 0.032,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  let mortiseGuideLines: THREE.LineSegments | null = null;

  const glbMovables: GlbMovable[] = [];
  let beamsGlbLoaded = false;
  let beamsLoadStarted = false;

  function ensureBeamsLoaded(): void {
    if (beamsLoadStarted) return;
    beamsLoadStarted = true;
    loadCachedSanctuaryGltf(
      '/models/twelve_beams_baked.glb',
      (gltf) => {
        const glbRoot = gltf.scene.clone(true);
        // Slender weathered bronze-lacquer architectural profile harmonizing gracefully with the misty stair base!
        glbRoot.scale.set(0.74, 0.86, 0.74);
        const guideVerts: number[] = [];
        const seenGuideKeys = new Set<string>();

        glbRoot.traverse((obj) => {
          if (!isRenderableMesh(obj)) return;
          obj.castShadow = true;
          obj.receiveShadow = true;
          const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          const mName = origMat?.name ?? '';

          if (mName.includes('Stone')) {
            obj.material = glbSharedMats.stone;
          } else if (
            mName.includes('Hardwood') ||
            mName.includes('Wedge') ||
            mName.includes('Bronze')
          ) {
            obj.material = glbSharedMats.wedge;
          } else if (mName.includes('Mortise')) {
            obj.material = glbSharedMats.mortise;
          } else if (mName.includes('Vermilion')) {
            obj.material = glbSharedMats.vermilion;
          } else {
            obj.material = glbSharedMats.nanmu;
          }

          const ex = (obj.userData ?? {}) as BeamGlbUserData;
          if (ex.kind === 'beam' && Array.isArray(ex.dir) && ex.dir.length >= 2) {
            const tier = typeof ex.tier === 'number' ? ex.tier : 0;
            const dx = Number(ex.dir[0]);
            const dz = Number(ex.dir[1]);
            if (Number.isFinite(dx) && Number.isFinite(dz)) {
              glbMovables.push({
                obj,
                kind: 'beam',
                tier,
                dirX: dx,
                dirZ: dz,
                basePos: obj.position.clone(),
              });
              const yRef = typeof ex.y === 'number' ? ex.y : 0.84 + tier * 0.54;
              const gKey = `${tier}:${dx.toFixed(2)}:${dz.toFixed(2)}`;
              if (!seenGuideKeys.has(gKey)) {
                seenGuideKeys.add(gKey);
                guideVerts.push(
                  dx * 0.145,
                  yRef,
                  dz * 0.145,
                  dx * 0.66,
                  yRef + (tier - 1) * 0.12,
                  dz * 0.66,
                );
              }
            }
          } else if (ex.kind === 'crown') {
            glbMovables.push({
              obj,
              kind: 'crown',
              basePos: obj.position.clone(),
            });
          }
        });

        if (guideVerts.length > 0) {
          const gGeo = new THREE.BufferGeometry();
          gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
          mortiseGuideLines = new THREE.LineSegments(gGeo, guideLineMat);
          mortiseGuideLines.computeLineDistances();
          mortiseGuideLines.visible = false;
          glbRoot.add(mortiseGuideLines);
        }

        beamsCore.add(glbRoot);
        fallbackBeamsGroup.visible = false;
        beamsGlbLoaded = true;
        notifySanctuaryWarmup(glbRoot);
      },
      () => {
        // Fallback geometry remains visible if GLB fails to load
      },
      deferBeams ? undefined : loadMgr,
    );
  }
  if (!deferBeams) ensureBeamsLoaded();

  function ensureAct1WindowTextures(): void {
    if (act1WinTexLoaded) return;
    act1WinTexLoaded = true;
    for (const we of windowEntries) {
      if (!we.isPortal) continue;
      const t = deferredTexLoader.load(we.win.img, (loaded) => notifySanctuaryWarmup(loaded));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      we.mat.uniforms.uMap.value = t;
    }
  }

  function ensureAct3WindowTextures(): void {
    if (act3WinTexLoaded) return;
    act3WinTexLoaded = true;
    for (const we of windowEntries) {
      if (we.isPortal) continue;
      const t = deferredTexLoader.load(we.win.img, (loaded) => notifySanctuaryWarmup(loaded));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      we.mat.uniforms.uMap.value = t;
    }
  }

  const artifactHit = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 2.75, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  artifactHit.position.y = 0.1;
  artifactHit.userData = { kind: 'artifact' };
  artifactGroup.add(artifactHit);
  interactables.push(artifactHit);

  let beamsAngle = 0.35;
  let beamsFocusMix = 0.0;

  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpTargetQuat = new THREE.Quaternion();
  const tmpToCam = new THREE.Vector3();

  function updateWindowsAndBeams({
    t,
    dt,
    camera,
    raycaster,
    curFog,
    curFogDensity,
    state,
  }: UpdateWindowsAndBeamsArgs): void {
    const camZ = camera.position.z;
    if (deferBeams && (state.entered || state.portalZooming || camZ < 4.0)) {
      ensureBeamsLoaded();
      ensureAct1WindowTextures();
    }
    if (
      !act3WinTexLoaded &&
      (camZ < -24.0 ||
        (state.inspecting &&
          state.inspecting.kind === 'window' &&
          state.inspecting.win?.actId === 'act3'))
    ) {
      ensureAct3WindowTextures();
    }
    if (state.inspecting && state.inspecting.kind === 'window') {
      raycaster.setFromCamera(state.mouseNdc, camera);
    }

    for (const we of windowEntries) {
      const isFocused = Boolean(
        state.inspecting && state.inspecting.kind === 'window' && state.inspecting.win === we.win,
      );
      // Asymmetric lookahead: keep gallery windows ahead visible up to 78m (so all 4 Nanyan gallery
      // windows are already present upon exiting Zixiao Hall with zero forward pop-in), while culling
      // cleanly 42m behind the camera.
      const dzAhead = camZ - we.basePos.z;
      if (
        !isFocused &&
        (dzAhead > 78.0 || dzAhead < -42.0) &&
        we.inspectMix < 0.01 &&
        we.hoverVal < 0.01
      ) {
        we.group.visible = false;
        we.mountGrp.visible = false;
        continue;
      }
      we.group.visible = true;
      we.mountGrp.visible = true;
      const targetH =
        state.hoveredObj === we.hitPlane || state.hoveredObj === we.plane || isFocused ? 1.0 : 0.0;
      we.hoverVal += (targetH - we.hoverVal) * Math.min(1, dt * 5.0);
      we.inspectMix = THREE.MathUtils.damp(we.inspectMix, isFocused ? 1.0 : 0.0, 5.2, dt);

      if (isFocused) {
        we.animVal = Math.min(1.0, we.animVal + dt / 2.85);
      } else if (we.inspectMix < 0.02) {
        we.animVal = 1.0;
      }

      if (typeof we.winIdx === 'number' && we.winIdx < MAX_SPOTS) {
        spotLiftArr[we.winIdx] = we.inspectMix;
      }

      const distW = Math.hypot(camera.position.x - we.basePos.x, camera.position.z - we.basePos.z);
      const nearBeacon =
        (1.0 - THREE.MathUtils.smoothstep(distW, 12.0, 25.0)) * (1.0 - we.inspectMix);

      if (we.isPortal) {
        if (isFocused && !we.wasFocused) {
          we.inspectStartOpenT = we.portalOpenT;
          we.replayingCloseOpen = false;
        } else if (isFocused && we.animVal < we.prevAnimVal - 0.15) {
          we.replayingCloseOpen = true;
        }
        if (!isFocused || we.animVal >= 0.96) {
          we.replayingCloseOpen = false;
        }
        we.wasFocused = isFocused;
        we.prevAnimVal = we.animVal;

        // Keep Ming bifold casement doors flush-closed & recessed inside jambs while browsing (matching Target B v2!), opening gracefully on hover or click-inspect!
        void distW;
        let targetOpenT: number;
        if (isFocused) {
          if (we.replayingCloseOpen) {
            if (we.animVal < 0.22) {
              targetOpenT = 0.04;
            } else {
              const u = THREE.MathUtils.clamp((we.animVal - 0.22) / 0.5, 0, 1);
              targetOpenT = 0.04 + u * u * (3.0 - 2.0 * u) * 0.96;
            }
          } else {
            const u = THREE.MathUtils.clamp(we.animVal / 0.5, 0, 1);
            targetOpenT = THREE.MathUtils.lerp(we.inspectStartOpenT, 1.0, u * u * (3.0 - 2.0 * u));
          }
        } else {
          targetOpenT = Math.min(0.72, we.hoverVal * 0.68);
        }
        const openRate = we.replayingCloseOpen && we.animVal < 0.22 ? 9.5 : 5.2;
        we.portalOpenT = THREE.MathUtils.damp(we.portalOpenT, targetOpenT, openRate, dt);
        if (Math.abs(we.portalOpenT - (we.lastAppliedOpenT ?? -1)) > 1e-4) {
          we.lastAppliedOpenT = we.portalOpenT;
          applyMingBifoldPose(we.leftBifold, we.rightBifold, we.portalOpenT);
        }
        if (we.portalFxGroup) {
          we.portalFxGroup.visible = we.portalOpenT > 0.002;
        }

        const recessOffset = THREE.MathUtils.lerp(-1.04, -0.34, we.inspectMix);
        we.group.position.copy(we.basePos).addScaledVector(we.normal, recessOffset);
        const scaleX = THREE.MathUtils.lerp(1.0, 0.555, we.inspectMix);
        const scaleY = THREE.MathUtils.lerp(1.0, 0.735, we.inspectMix);
        we.group.scale.set(scaleX, scaleY, 1.0);

        const targetTX = isFocused ? state.mouseSmooth.x * 0.045 : 0.0;
        const targetTY = isFocused ? -state.mouseSmooth.y * 0.032 : 0.0;
        we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
        we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
        if (isFocused || Math.abs(we.tiltX) > 1e-4 || Math.abs(we.tiltY) > 1e-4) {
          tmpEuler.set(we.tiltY, we.tiltX, 0);
          tmpQuat.setFromEuler(tmpEuler);
          tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
          we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));
        }

        tmpToCam.subVectors(camera.position, we.basePos).normalize();
        const vx = THREE.MathUtils.clamp(tmpToCam.dot(we.rightVec), -0.85, 0.85);
        const vy = THREE.MathUtils.clamp(tmpToCam.y, -0.5, 0.5);
        we.mat.uniforms.uViewShift.value.set(vx, vy);

        if (we.portalMistMat && we.portalOpenT > 0.002) {
          we.portalMistMat.uniforms.uTime.value = t;
          // Keep resting portal glass crystal-clear dark sanctuary interior (zero milky white glare streak in Shot B water reflection!)
          we.portalMistMat.uniforms.uOpacity.value =
            (0.02 + 0.06 * we.hoverVal) * (1.0 - we.inspectMix * 0.92);
        }
        if (we.portalOpenT > 0.002) {
          we.spotConeMat.uniforms.uTime.value = t;
          we.spotConeMat.uniforms.uIntensity.value =
            (0.025 + we.hoverVal * 0.14) * (1.0 - we.inspectMix * 0.82);
        }
      } else {
        const lift = we.inspectMix * 0.36;
        we.group.position.copy(we.basePos).addScaledVector(we.normal, lift);
        const targetTX = isFocused ? state.mouseSmooth.x * 0.062 : 0.0;
        const targetTY = isFocused ? -state.mouseSmooth.y * 0.042 : 0.0;
        we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
        we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
        if (isFocused || Math.abs(we.tiltX) > 1e-4 || Math.abs(we.tiltY) > 1e-4) {
          tmpEuler.set(we.tiltY, we.tiltX, 0);
          tmpQuat.setFromEuler(tmpEuler);
          tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
          we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));
        }
        we.spotConeMat.uniforms.uTime.value = t;
        we.spotConeMat.uniforms.uIntensity.value =
          (nearBeacon * 0.24 + we.hoverVal * 0.16) * (1.0 - we.inspectMix);
      }

      if (we.isPortal) {
        if (we.lastFrameHex !== 0xc89a46) {
          we.lastFrameHex = 0xc89a46;
          we.frameMat.emissive.setHex(0xc89a46);
        }
        we.frameMat.emissiveIntensity = 0.04 + we.hoverVal * 0.2 + we.inspectMix * 0.14;
      } else {
        const frameBreath = 0.5 + 0.5 * Math.sin(t * 2.1 + we.win.pos[2] * 0.4);
        const glowAmt = Math.max(
          nearBeacon * (0.36 + 0.34 * frameBreath),
          we.hoverVal * 0.95,
          we.inspectMix * 0.72,
        );
        if (we.lastFrameHex !== 0xe2b155) {
          we.lastFrameHex = 0xe2b155;
          we.frameMat.emissive.setHex(0xe2b155);
        }
        we.frameMat.emissiveIntensity = glowAmt * 0.56;
      }

      const cv = we.mat.uniforms.uCurUv.value;
      if (isFocused) {
        we.group.updateMatrixWorld(true);
        const pHit = raycaster.intersectObject(we.plane, false)[0];
        if (pHit && pHit.uv) {
          cv.x = THREE.MathUtils.damp(cv.x, pHit.uv.x, 8.5, dt);
          cv.y = THREE.MathUtils.damp(cv.y, pHit.uv.y, 8.5, dt);
          cv.z = THREE.MathUtils.damp(cv.z, 1.0, 5.0, dt);
        } else {
          cv.z = THREE.MathUtils.damp(cv.z, 0.0, 3.5, dt);
        }
      } else {
        cv.z = THREE.MathUtils.damp(cv.z, 0.0, 5.0, dt);
      }

      const otherDim = state.inspecting && !isFocused ? 0.35 : 1.0;
      const targetLit = (1.0 - THREE.MathUtils.smoothstep(distW, 8.0, 26.0)) * otherDim;
      we.litVal += (targetLit - we.litVal) * Math.min(1, dt * 3.5);
      we.mat.uniforms.uTime.value = t;
      we.mat.uniforms.uHover.value = we.hoverVal;
      we.mat.uniforms.uLit.value = isFocused ? 1.0 : Math.max(we.litVal, we.hoverVal);
      we.mat.uniforms.uInspect.value = we.inspectMix;
      we.mat.uniforms.uAnim.value = we.animVal;
      we.mat.uniforms.uParallax.value.set(state.mouseSmooth.x, state.mouseSmooth.y);
      we.mat.uniforms.uFogColor.value.copy(curFog);
      if (typeof curFogDensity === 'number') {
        we.mat.uniforms.uFogDensity.value = curFogDensity * 0.85;
      }
    }

    const isInspectArt = Boolean(state.inspecting && state.inspecting.kind === 'artifact');
    const showArtifact = camZ > -68.5 || isInspectArt;
    artifactGroup.visible = showArtifact;
    beamsRimLight.intensity = showArtifact ? 11.5 : 0.0;
    if (camZ < -66.0 && !isInspectArt) return;
    const isHoverArt = state.hoveredObj === artifactHit;
    beamsFocusMix = THREE.MathUtils.damp(
      beamsFocusMix,
      isInspectArt || isHoverArt ? 1.0 : 0.0,
      4.5,
      dt,
    );
    const turnSpeed = isInspectArt ? 0.042 : isHoverArt ? 0.055 : 0.072;
    beamsAngle += dt * turnSpeed;
    beamsCore.rotation.y = beamsAngle;

    state.beamsExplodeVal +=
      ((state.beamsExploded ? 1.0 : 0.0) - state.beamsExplodeVal) * Math.min(1, dt * 3.8);
    const ev = state.beamsExplodeVal;

    const showSurveyHalo = beamsFocusMix > 0.005 || ev > 0.005;
    surveyHaloMesh.visible = showSurveyHalo;
    if (showSurveyHalo) {
      surveyHaloMat.uniforms.uTime.value = t;
      surveyHaloMat.uniforms.uFocus.value = beamsFocusMix;
      surveyHaloMat.uniforms.uExplode.value = ev;
    }

    wireframeEaveGroup.position.y = ev * 0.18;
    const wfOp = 0.42 * beamsFocusMix + 0.24 * ev;
    wireframeEaveMat.opacity = wfOp;
    wireframeEaveGroup.visible = wfOp > 0.01;

    if (mortiseGuideLines) {
      const gOp = THREE.MathUtils.smoothstep(ev, 0.08, 0.58) * 0.88;
      guideLineMat.opacity = gOp;
      mortiseGuideLines.visible = gOp > 0.01;
    }

    if (beamsGlbLoaded && glbMovables.length > 0) {
      const tierEase = [
        THREE.MathUtils.smoothstep(ev, 0.0, 0.7),
        THREE.MathUtils.smoothstep(ev, 0.14, 0.84),
        THREE.MathUtils.smoothstep(ev, 0.26, 0.96),
      ] as const;
      const crownE = THREE.MathUtils.smoothstep(ev, 0.34, 1.0);
      for (const m of glbMovables) {
        if (m.kind === 'beam') {
          const te = tierEase[Math.min(2, Math.max(0, m.tier))] ?? tierEase[0];
          m.obj.position.x = m.basePos.x + m.dirX * te * 0.46;
          m.obj.position.z = m.basePos.z + m.dirZ * te * 0.46;
          m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.13;
        } else if (m.kind === 'crown') {
          m.obj.position.y = m.basePos.y + crownE * 0.3;
        }
      }
    } else {
      for (const b of twelveBeams) {
        b.mesh.position.x = b.dirX * ev * 0.44;
        b.mesh.position.z = b.dirZ * ev * 0.44;
        b.mesh.position.y = b.baseY + (b.tier - 1) * ev * 0.24;
      }
    }
  }

  return {
    interactables,
    windowEntries,
    artifactGroup,
    plinthRing,
    beamsCore,
    fallbackBeamsGroup,
    twelveBeams,
    glbMovables,
    isBeamsGlbLoaded: () => beamsGlbLoaded,
    ensureAct1Ready: () => {
      ensureBeamsLoaded();
      ensureAct1WindowTextures();
    },
    artifactHit,
    updateWindowsAndBeams,
  };
}
