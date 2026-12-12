import * as THREE from 'three';
import { createWudangGltfLoader } from './gltf-loader.js?v=1';
import { TERRACE4_Y, WINDOWS, redWallCenterX } from './scene-data.js?v=11';
import {
  PORTAL_WALL_HALF_T,
  createPortalMaterials,
  createWindowSpotConeMaterial,
  createWindowVistaMaterial,
  buildAct1PortalAssembly,
  applyMingBifoldPose
} from './portal-windows.js?v=3';

export function buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1, materials, deferBeams = false }) {
  const {
    slateWallMat, basaltWallMat, stoneMat, bronzeMat, timberMat, lampGlowMat, MAX_SPOTS, spotLiftArr,
    stoneDiff, stoneNor, stoneRough, woodDiff, woodNor, woodRough,
    emeraldTileMat, glazedTileMat, redPillarMat, eaveSoffitMat
  } = materials;

  const deferredTexLoader = new THREE.TextureLoader();
  const deferredWinPlaceholder = new THREE.DataTexture(new Uint8Array([22, 30, 38, 255]), 1, 1);
  deferredWinPlaceholder.colorSpace = THREE.SRGBColorSpace;
  deferredWinPlaceholder.needsUpdate = true;
  let act1WinTexLoaded = !deferBeams;
  let act3WinTexLoaded = false;

/* ============================================================================
   7. REAL PALACE WINDOW VIEWS (GLSL LIVING CLOUD-LIGHT & HOVER INK-REVEAL!)
   ============================================================================ */
const interactables = [];
const windowEntries = [];
const lampHardwareMat = new THREE.MeshStandardMaterial({
  color: 0x4f4030,
  roughness: 0.44,
  metalness: 0.78,
  envMapIntensity: 0.95
});
const portalMats = createPortalMaterials({
  stoneDiff, stoneNor, stoneRough, woodDiff, woodNor, woodRough,
  emeraldTileMat, glazedTileMat, redPillarMat, eaveSoffitMat
});

WINDOWS.forEach((win, winIdx) => {
  const isAct1Portal = win.actId === 'act1';
  const WALL_HALF_T = PORTAL_WALL_HALF_T;

  // Compute exact wall-centerline portal alignment matching terrace-architecture.js's punched hole!
  let portalCenterX = win.pos[0];
  let portalRotY = win.rotY;
  if (isAct1Portal) {
    const az = win.pos[2];
    const halfBay = win.w * 0.5 + 0.28;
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
    // mountGrp centered dead-on inside the 62cm punched red wall hole (z = +0.31 courtyard face, z = -0.31 back face)
    mountGrp.position.set(portalCenterX, win.pos[1], win.pos[2]);
    mountGrp.rotation.y = portalRotY;
    // grp holds the recessed 2.5D parallax diorama vista inside the chamber
    grp.position.set(portalCenterX, win.pos[1], win.pos[2]);
    grp.rotation.y = portalRotY;
  } else {
    grp.position.set(win.pos[0], win.pos[1], win.pos[2]);
    grp.rotation.y = win.rotY;
    mountGrp.position.set(win.pos[0], win.pos[1], win.pos[2]);
    mountGrp.rotation.y = win.rotY;
  }

  // Hollow 4-rail bronze frame (in Act 1 Portal: clean stepped threshold fillet at z = +0.345 -> ZERO coplanar overlap!)
  const frameMat = bronzeMat.clone();
  const border = isAct1Portal ? 0.026 : 0.075;
  const fDepth = isAct1Portal ? 0.032 : 0.09;
  const railZ = isAct1Portal ? WALL_HALF_T + 0.042 : 0.02;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  topRail.position.set(0, (win.h + border) * 0.5, railZ);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  botRail.position.set(0, -(win.h + border) * 0.5, railZ);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  leftRail.position.set(-(win.w + border) * 0.5, 0, railZ);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  rightRail.position.set((win.w + border) * 0.5, 0, railZ);
  for (const r of [topRail, botRail, leftRail, rightRail]) {
    r.castShadow = true;
    r.receiveShadow = true;
  }
  if (isAct1Portal) {
    mountGrp.add(topRail, botRail, leftRail, rightRail);
  } else {
    grp.add(topRail, botRail, leftRail, rightRail);
  }

  // Soft overhead warm-gold wash cone (Act 1 Portal: volumetric slanted dawn sunbeam shafts inside chamber!)
  const spotConeMat = createWindowSpotConeMaterial(isAct1Portal);

  let leftBifold = null;
  let rightBifold = null;
  let portalMistMat = null;
  let hitPlane = null;

  if (isAct1Portal) {
    const built = buildAct1PortalAssembly({
      win,
      winIdx,
      grp,
      mountGrp,
      spotConeMat,
      bronzeMat,
      portalMats
    });
    leftBifold = built.leftBifold;
    rightBifold = built.rightBifold;
    portalMistMat = built.portalMistMat;
    hitPlane = built.hitPlane;
  } else {
    const lampW = win.w * 0.46;
    const lampY = win.h * 0.5 + 0.30;
    const lampBar = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.032, 0.056), lampHardwareMat);
    lampBar.position.set(0, lampY, 0.30);
    lampBar.castShadow = true;
    const lampFilament = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.86, 0.012, 0.028), lampGlowMat);
    lampFilament.position.set(0, lampY - 0.018, 0.30);
    for (const ax of [-lampW * 0.34, lampW * 0.34]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.30), lampHardwareMat);
      arm.position.set(ax, lampY + 0.006, 0.15);
      const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.020, 10), lampHardwareMat);
      rosette.rotation.x = Math.PI / 2;
      rosette.position.set(ax, lampY + 0.006, 0.01);
      mountGrp.add(arm, rosette);
    }
    const spotCone = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.38, win.h * 1.32), spotConeMat);
    spotCone.position.set(0, 0.14, 0.14);
    spotCone.renderOrder = 4;
    mountGrp.add(lampBar, lampFilament, spotCone);
  }
  scene.add(mountGrp);

  const tex = (isAct1Portal && !deferBeams) ? loadTex(win.img, true) : deferredWinPlaceholder;
  const mat = createWindowVistaMaterial({ tex, win, isPortal: isAct1Portal, fogAct1 });

  const planeGeo = isAct1Portal
    ? new THREE.PlaneGeometry(win.w * 1.92, win.h * 1.44, 56, 40)
    : new THREE.PlaneGeometry(win.w, win.h);
  const plane = new THREE.Mesh(planeGeo, mat);
  plane.position.z = isAct1Portal ? 0.0 : 0.05;
  plane.userData = { kind: 'window', win, group: grp };
  grp.add(plane);

  // Sculptural Ming stele backing & slender bronze plinth supports for open-air Act 4 summit gallery monoliths
  if (win.freestanding) {
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2.4, win.h + border * 2.4, 0.14), slateWallMat);
    backSlab.position.set(0, 0, -0.09);
    grp.add(backSlab);
    const legH = Math.max(0.5, (win.pos[1] - win.h * 0.5) - TERRACE4_Y + 0.08);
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
  // For Act 1 Portal, basePos anchors cleanly on the courtyard threshold (z = +0.31) so labels, audio & inspect camera align!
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
    hitPlane: hitPlane || plane,
    mat,
    frameMat,
    spotConeMat,
    portalMistMat,
    leftBifold,
    rightBifold,
    portalOpenT: 0.24,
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
    tiltY: 0
  });
});

/* ============================================================================
   8. INTERACTIVE 3D 「一柱十二梁」 MUSEUM ARCHITECTURAL CUTAWAY STAGE (方案 A)
      Low octagonal Sumeru lotus plinth + gilded architectural survey halo +
      pure-timber chamfered GLB (/twelve_beams_baked.glb?v=5) + translucent
      Wuyunlou wireframe eaves + staggered 3-tier explode & dashed mortise guides!
   ============================================================================ */
const artifactGroup = new THREE.Group();
artifactGroup.position.set(-2.35, 1.55, -43.2);
scene.add(artifactGroup);

// 8A. Sleek Water-Hugging Octagonal Bluestone Sumeru Lotus Plinth (贴水八角青石须弥莲台, only 0.29m above water!)
const plinthBasalt = basaltWallMat || slateWallMat || stoneMat;
const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.12, 8), plinthBasalt);
plinthBase.rotation.y = Math.PI / 8;
plinthBase.position.y = -1.52;
plinthBase.castShadow = true;
plinthBase.receiveShadow = true;

const plinthWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.74, 0.08, 8), slateWallMat || stoneMat);
plinthWaist.rotation.y = Math.PI / 8;
plinthWaist.position.y = -1.42;
plinthWaist.castShadow = true;
plinthWaist.receiveShadow = true;

const plinthWaistGold = new THREE.Mesh(new THREE.CylinderGeometry(0.752, 0.752, 0.016, 8, 1, true), bronzeMat);
plinthWaistGold.rotation.y = Math.PI / 8;
plinthWaistGold.position.y = -1.42;

const plinthDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.84, 0.11, 8), stoneMat);
plinthDeck.rotation.y = Math.PI / 8;
plinthDeck.position.y = -1.325;
plinthDeck.castShadow = true;
plinthDeck.receiveShadow = true;

const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.014, 10, 36), bronzeMat);
plinthRing.rotation.x = Math.PI / 2;
plinthRing.position.y = -1.268;
artifactGroup.add(plinthBase, plinthWaist, plinthWaistGold, plinthDeck, plinthRing);

// 8B. Gilded Architectural Survey & Azimuth Measurement Halo floating gently above mirror water!
const surveyHaloMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uFocus: { value: 0 },
    uExplode: { value: 0 }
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
    uniform float uFocus;
    uniform float uExplode;
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r < 0.52 || r > 1.0) discard;
      float ang = atan(p.y, p.x);

      // Ultra-crisp concentric museum survey hairlines
      float dIn  = (r - 0.62) / 0.0045;
      float dMid = (r - 0.78) / 0.0038;
      float dOut = (r - 0.94) / 0.0042;
      float ringIn  = exp(-(dIn * dIn)) * 0.72;
      float ringMid = exp(-(dMid * dMid)) * 0.56;
      float ringOut = exp(-(dOut * dOut)) * 0.48;

      // 12 primary radial beam-axis marks + 36 fine degree graduation ticks
      float tick12 = smoothstep(0.985, 0.998, abs(cos((ang - uTime * 0.04) * 6.0)))
                   * smoothstep(0.62, 0.64, r) * (1.0 - smoothstep(0.93, 0.95, r)) * 0.62;
      float tick36 = smoothstep(0.96, 0.995, abs(cos((ang + uTime * 0.025) * 18.0)))
                   * smoothstep(0.78, 0.79, r) * (1.0 - smoothstep(0.845, 0.855, r)) * 0.45;

      // Subtle slow vernier measurement arc sweeping around outer ring
      float dArc = (r - 0.94) / 0.0075;
      float arcA = smoothstep(0.45, 0.96, cos(ang - uTime * 0.22)) * exp(-(dArc * dArc)) * 0.65;

      float mask = ringIn + ringMid + ringOut + tick12 + tick36 + arcA;
      float boost = 0.44 + 0.34 * uFocus + 0.28 * uExplode;
      float alpha = clamp(mask * boost, 0.0, 0.82);
      if (alpha < 0.006) discard;
      vec3 col = mix(vec3(0.84, 0.69, 0.40), vec3(1.00, 0.91, 0.66), clamp(uFocus * 0.55 + uExplode * 0.45 + arcA * 0.4, 0.0, 1.0));
      gl_FragColor = vec4(col, alpha);
    }
  `
});
const surveyHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 3.25), surveyHaloMat);
surveyHaloMesh.rotation.x = -Math.PI / 2;
surveyHaloMesh.position.y = -1.505;
surveyHaloMesh.renderOrder = 3;
artifactGroup.add(surveyHaloMesh);

const beamsCore = new THREE.Group();
beamsCore.position.y = -1.265;
artifactGroup.add(beamsCore);

// 8C. Translucent Gilded Wireframe Projection of Wuyunlou's Curved Overhanging Eave Frame (五云楼局部飞檐线框投影)
const wireframeEaveMat = new THREE.LineBasicMaterial({
  color: 0xe6c178,
  transparent: true,
  opacity: 0.26,
  depthWrite: false
});
const wireframeEaveGroup = new THREE.Group();
(function buildWuyunlouWireframeEaves() {
  const segs = [];
  const pushSeg = (a, b) => { segs.push(a[0], a[1], a[2], b[0], b[1], b[2]); };

  const yCollar = 2.48;
  const yEaveMid = 2.06;
  const yEaveTip = 2.18; // authentic Ming concave flying-eave corner upkick (反宇起翘)
  const rIn = 0.44;
  const rOut = 1.18;
  const rTip = 1.34;

  // Inner upper roof collar square + outer curved eave fascia profile
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [cx0, cz0] = corners[i];
    const [cx1, cz1] = corners[(i + 1) % 4];
    pushSeg([cx0 * rIn, yCollar, cz0 * rIn], [cx1 * rIn, yCollar, cz1 * rIn]);
    pushSeg([cx0 * 0.84, 2.22, cz0 * 0.84], [cx1 * 0.84, 2.22, cz1 * 0.84]);
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps, u1 = (s + 1) / steps;
      const evalEdge = (u) => {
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
      const u0 = s / hipSteps, u1 = (s + 1) / hipSteps;
      const evalHip = (u) => {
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

// Lightweight fallback silhouette (hidden the instant /twelve_beams_baked.glb loads)
const fallbackBeamsGroup = new THREE.Group();
fallbackBeamsGroup.position.y = 1.05;
beamsCore.add(fallbackBeamsGroup);
const masterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 2.08, 8), timberMat);
fallbackBeamsGroup.add(masterCol);

const twelveBeams = [];
const tierHeights = [-0.46, 0.04, 0.54];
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
    beam.position.y = tierHeights[tier];
    fallbackBeamsGroup.add(beam);
    twelveBeams.push({
      mesh: beam,
      baseY: tierHeights[tier],
      dirX: Math.sin(ang),
      dirZ: Math.cos(ang),
      tier
    });
  }
}

// Shared 5 calibrated PBR material archetypes for the 30 pure-timber GLB nodes (zero duplicate material leaks!)
const glbSharedMats = {
  stone: new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: stoneRough,
    color: 0x76828e,
    roughness: 0.72,
    metalness: 0.06,
    envMapIntensity: 0.95,
    vertexColors: true
  }),
  wedge: new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: woodRough,
    color: 0x5c341d,
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.30,
    clearcoatRoughness: 0.34,
    envMapIntensity: 1.0,
    vertexColors: true
  }),
  mortise: new THREE.MeshStandardMaterial({
    color: 0x100a07,
    roughness: 0.94,
    metalness: 0.0,
    vertexColors: true
  }),
  vermilion: new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: woodRough,
    color: 0x8a2a20,
    roughness: 0.38,
    metalness: 0.03,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.96,
    vertexColors: true
  }),
  nanmu: new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: woodRough,
    color: 0xb17144,
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.26,
    clearcoatRoughness: 0.36,
    envMapIntensity: 1.05,
    vertexColors: true
  })
};

// 8D. Fine Gilded Dashed Mortise-and-Tenon Assembly Guide Lines (visible during choreographed explode!)
const guideLineMat = new THREE.LineDashedMaterial({
  color: 0xf2cf82,
  dashSize: 0.048,
  gapSize: 0.032,
  transparent: true,
  opacity: 0.0,
  depthWrite: false
});
let mortiseGuideLines = null;

// Conceptual True-Chamfered glTF 2.0 「一柱十二梁」 Mortise-and-Tenon Model (纯木梁枋 + 硬木楔榫 + 覆盆柱础，无金属箍钉)
const glbMovables = [];
let beamsGlbLoaded = false;
let beamsLoadStarted = false;
function ensureBeamsLoaded() {
  if (beamsLoadStarted) return;
  beamsLoadStarted = true;
  const beamsGltfLoader = createWudangGltfLoader(deferBeams ? undefined : loadMgr);
  beamsGltfLoader.load('/twelve_beams_baked.glb?v=7', (gltf) => {
    const glbRoot = gltf.scene;
    glbRoot.scale.setScalar(0.84);
    const replacedOrigMats = new Set();
    const guideVerts = [];
    const seenGuideKeys = new Set();

    glbRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const origMat = obj.material;
      const mName = origMat?.name || '';
      if (origMat && typeof origMat.dispose === 'function') replacedOrigMats.add(origMat);

      if (mName.includes('Stone')) {
        obj.material = glbSharedMats.stone;
      } else if (mName.includes('Hardwood') || mName.includes('Wedge') || mName.includes('Bronze')) {
        obj.material = glbSharedMats.wedge;
      } else if (mName.includes('Mortise')) {
        obj.material = glbSharedMats.mortise;
      } else if (mName.includes('Vermilion')) {
        obj.material = glbSharedMats.vermilion;
      } else {
        obj.material = glbSharedMats.nanmu;
      }

      const ex = obj.userData || {};
      if (ex.kind === 'beam' && Array.isArray(ex.dir)) {
        const tier = ex.tier || 0;
        const dx = ex.dir[0];
        const dz = ex.dir[1];
        glbMovables.push({
          obj,
          kind: 'beam',
          tier,
          dirX: dx,
          dirZ: dz,
          basePos: obj.position.clone()
        });
        const yRef = typeof ex.y === 'number' ? ex.y : (0.84 + tier * 0.54);
        const gKey = `${tier}:${dx.toFixed(2)}:${dz.toFixed(2)}`;
        if (!seenGuideKeys.has(gKey)) {
          seenGuideKeys.add(gKey);
          guideVerts.push(
            dx * 0.145, yRef, dz * 0.145,
            dx * 0.66,  yRef + (tier - 1) * 0.12, dz * 0.66
          );
        }
      } else if (ex.kind === 'crown') {
        glbMovables.push({
          obj,
          kind: 'crown',
          basePos: obj.position.clone()
        });
      }
    });

    for (const m of replacedOrigMats) {
      try { m.dispose(); } catch (_) {}
    }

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
  }, undefined, () => {
    // Fallback geometry remains visible if GLB fails to load
  });
}
if (!deferBeams) ensureBeamsLoaded();

function ensureAct1WindowTextures() {
  if (act1WinTexLoaded) return;
  act1WinTexLoaded = true;
  for (const we of windowEntries) {
    if (!we.isPortal) continue;
    const t = deferredTexLoader.load(we.win.img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    we.mat.uniforms.uMap.value = t;
  }
}

function ensureAct3WindowTextures() {
  if (act3WinTexLoaded) return;
  act3WinTexLoaded = true;
  for (const we of windowEntries) {
    if (we.isPortal) continue;
    const t = deferredTexLoader.load(we.win.img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    we.mat.uniforms.uMap.value = t;
  }
}

// Clickable invisible bounding cylinder for effortless Raycaster selection
const artifactHit = new THREE.Mesh(
  new THREE.CylinderGeometry(1.12, 1.12, 2.75, 12),
  new THREE.MeshBasicMaterial({ visible: false })
);
artifactHit.position.y = 0.10;
artifactHit.userData = { kind: 'artifact' };
artifactGroup.add(artifactHit);
interactables.push(artifactHit);

let beamsAngle = 0.35;
let beamsFocusMix = 0.0;

const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpTargetQuat = new THREE.Quaternion();
const tmpToCam = new THREE.Vector3();

function updateWindowsAndBeams({ t, dt, camera, raycaster, curFog, curFogDensity, state }) {
  const camZ = camera.position.z;
  if (deferBeams && (state.entered || state.portalZooming || camZ < 4.0)) {
    ensureBeamsLoaded();
    ensureAct1WindowTextures();
  }
  if (!act3WinTexLoaded && (camZ < -56.0 || (state.inspecting && state.inspecting.kind === 'window' && state.inspecting.win?.actId === 'act3'))) {
    ensureAct3WindowTextures();
  }
  if (state.inspecting && state.inspecting.kind === 'window') {
    raycaster.setFromCamera(state.mouseNdc, camera);
  }
  for (const we of windowEntries) {
    const isFocused = Boolean(state.inspecting && state.inspecting.kind === 'window' && state.inspecting.win === we.win);
    if (!isFocused && Math.abs(camZ - we.basePos.z) > 56.0 && we.inspectMix < 0.01 && we.hoverVal < 0.01) {
      continue;
    }
    const targetH = (state.hoveredObj === we.hitPlane || state.hoveredObj === we.plane || isFocused) ? 1.0 : 0.0;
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
    const nearBeacon = (1.0 - THREE.MathUtils.smoothstep(distW, 12.0, 25.0)) * (1.0 - we.inspectMix);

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

      // 1. Outward-folding 4-leaf Ming bifold shutter choreography (ZERO clipping with recessed 2.5D vista!):
      const walkOpen = 1.0 - THREE.MathUtils.smoothstep(distW, 8.0, 22.0);
      let targetOpenT;
      if (isFocused) {
        if (we.replayingCloseOpen) {
          // Ceremonial replay ("推窗拨云"): smooth close (0.00..0.22) -> dramatic bifold throw-open (0.22..0.72) synced with parting clouds!
          if (we.animVal < 0.22) {
            targetOpenT = 0.04;
          } else {
            const u = THREE.MathUtils.clamp((we.animVal - 0.22) / 0.50, 0, 1);
            targetOpenT = 0.04 + (u * u * (3.0 - 2.0 * u)) * 0.96;
          }
        } else {
          // Initial click from corridor: exact S-curve from current corridor angle straight to 100% open!
          const u = THREE.MathUtils.clamp(we.animVal / 0.50, 0, 1);
          targetOpenT = THREE.MathUtils.lerp(we.inspectStartOpenT, 1.0, u * u * (3.0 - 2.0 * u));
        }
      } else {
        targetOpenT = Math.min(0.82, Math.max(0.22 + walkOpen * 0.44, 0.22 + we.hoverVal * 0.56));
      }
      const openRate = we.replayingCloseOpen && we.animVal < 0.22 ? 9.5 : 5.2;
      we.portalOpenT = THREE.MathUtils.damp(we.portalOpenT, targetOpenT, openRate, dt);
      applyMingBifoldPose(we.leftBifold, we.rightBifold, we.portalOpenT);

      // 2. Recessed 2.5D relief vista sits deeply behind the 62cm wall (huge corridor parallax!) and frames full edge-to-edge on inspect!
      const recessOffset = THREE.MathUtils.lerp(-1.04, -0.34, we.inspectMix);
      we.group.position.copy(we.basePos).addScaledVector(we.normal, recessOffset);
      const scaleX = THREE.MathUtils.lerp(1.0, 0.555, we.inspectMix); // 1.92 * 0.555 = 1.065 (clean uncropped full width!)
      const scaleY = THREE.MathUtils.lerp(1.0, 0.735, we.inspectMix); // 1.44 * 0.735 = 1.058 (clean edge-to-edge height!)
      we.group.scale.set(scaleX, scaleY, 1.0);

      // Subtle tilt inside open portal during close inspection
      const targetTX = isFocused ? state.mouseSmooth.x * 0.045 : 0.0;
      const targetTY = isFocused ? -state.mouseSmooth.y * 0.032 : 0.0;
      we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
      we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
      tmpEuler.set(we.tiltY, we.tiltX, 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
      we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));

      // Compute camera view-angle relative to portal plane for live 2.5D tangent-space depth parallax!
      tmpToCam.subVectors(camera.position, we.basePos).normalize();
      const vx = THREE.MathUtils.clamp(tmpToCam.dot(we.rightVec), -0.85, 0.85);
      const vy = THREE.MathUtils.clamp(tmpToCam.y, -0.5, 0.5);
      we.mat.uniforms.uViewShift.value.set(vx, vy);

      // Update mid-chamber mist veil & dawn sunbeams (clear away gently on close inspect!)
      if (we.portalMistMat) {
        we.portalMistMat.uniforms.uTime.value = t;
        we.portalMistMat.uniforms.uOpacity.value = (0.18 + 0.08 * walkOpen) * (1.0 - we.inspectMix * 0.92);
      }
      we.spotConeMat.uniforms.uTime.value = t;
      we.spotConeMat.uniforms.uIntensity.value = (0.14 + walkOpen * 0.22 + we.hoverVal * 0.14) * (1.0 - we.inspectMix * 0.82);
    } else {
      const lift = we.inspectMix * 0.36;
      we.group.position.copy(we.basePos).addScaledVector(we.normal, lift);
      const targetTX = isFocused ? state.mouseSmooth.x * 0.062 : 0.0;
      const targetTY = isFocused ? -state.mouseSmooth.y * 0.042 : 0.0;
      we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
      we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
      tmpEuler.set(we.tiltY, we.tiltX, 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
      we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));
      we.spotConeMat.uniforms.uTime.value = t;
      we.spotConeMat.uniforms.uIntensity.value = (nearBeacon * 0.24 + we.hoverVal * 0.16) * (1.0 - we.inspectMix);
    }

    if (we.isPortal) {
      // Calm, steady antique-gold patina on Act 1 palace portals — ZERO flashing/blinking!
      we.frameMat.emissive.setHex(0xc89a46);
      we.frameMat.emissiveIntensity = 0.04 + we.hoverVal * 0.20 + we.inspectMix * 0.14;
    } else {
      const frameBreath = 0.5 + 0.5 * Math.sin(t * 2.1 + we.win.pos[2] * 0.4);
      const glowAmt = Math.max(nearBeacon * (0.36 + 0.34 * frameBreath), we.hoverVal * 0.95, we.inspectMix * 0.72);
      we.frameMat.emissive.setHex(0xe2b155);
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

    const otherDim = (state.inspecting && !isFocused) ? 0.35 : 1.0;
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

  // Restrained meditative museum turn (cull Twelve Beams behind solid Zixiao Archway when inside Act 2+!)
  const isInspectArt = Boolean(state.inspecting && state.inspecting.kind === 'artifact');
  artifactGroup.visible = camZ > -68.5 || isInspectArt;
  if (camZ < -66.0 && !isInspectArt) return;
  const isHoverArt = state.hoveredObj === artifactHit;
  beamsFocusMix = THREE.MathUtils.damp(beamsFocusMix, (isInspectArt || isHoverArt) ? 1.0 : 0.0, 4.5, dt);
  const turnSpeed = isInspectArt ? 0.042 : (isHoverArt ? 0.055 : 0.072);
  beamsAngle += dt * turnSpeed;
  beamsCore.rotation.y = beamsAngle;

  state.beamsExplodeVal += ((state.beamsExploded ? 1.0 : 0.0) - state.beamsExplodeVal) * Math.min(1, dt * 3.8);
  const ev = state.beamsExplodeVal;

  surveyHaloMat.uniforms.uTime.value = t;
  surveyHaloMat.uniforms.uFocus.value = beamsFocusMix;
  surveyHaloMat.uniforms.uExplode.value = ev;

  wireframeEaveGroup.position.y = ev * 0.18;
  wireframeEaveMat.opacity = 0.28 + 0.28 * beamsFocusMix + 0.14 * ev;

  if (mortiseGuideLines) {
    const gOp = THREE.MathUtils.smoothstep(ev, 0.08, 0.58) * 0.88;
    guideLineMat.opacity = gOp;
    mortiseGuideLines.visible = gOp > 0.01;
  }

  if (beamsGlbLoaded && glbMovables.length > 0) {
    // Choreographed 3-tier staggered slide-out (lower -> mid -> upper -> dougong crown)
    const tierEase = [
      THREE.MathUtils.smoothstep(ev, 0.00, 0.70),
      THREE.MathUtils.smoothstep(ev, 0.14, 0.84),
      THREE.MathUtils.smoothstep(ev, 0.26, 0.96)
    ];
    const crownE = THREE.MathUtils.smoothstep(ev, 0.34, 1.00);
    for (const m of glbMovables) {
      if (m.kind === 'beam') {
        const te = tierEase[Math.min(2, Math.max(0, m.tier))] || tierEase[0];
        m.obj.position.x = m.basePos.x + m.dirX * te * 0.46;
        m.obj.position.z = m.basePos.z + m.dirZ * te * 0.46;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.13;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + crownE * 0.30;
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
    ensureAct1Ready: () => { ensureBeamsLoaded(); ensureAct1WindowTextures(); },
    artifactHit,
    updateWindowsAndBeams
  };
}
