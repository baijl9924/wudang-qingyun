import * as THREE from 'three';
import { STAIR_Z0, STAIR_Z1, TERRACE1_Y, TERRACE2_Y } from '../../../topography';
import { notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import type { SanctuaryMaterials } from '../craft/materials';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import type {
  ArchPortalUniforms,
  CascadeUniforms,
  FloatingStepEntry,
  TypedShaderMat,
  UnderCloudUniforms,
} from './terrace-architecture';

/**
 * Taiji Cloud Bridge (太极浮石云桥) & Terrace 2 Zixiao Imperial Archway Gatehouse:
 *  - 14 instanced floating cloud-bridge steps (42 -> 3 draws) with bobbing matrix updater
 *  - Cloud-cascading bridge piers, moonlit stone vault, Taiji portal mist curtain,
 *    and deferred Ming Xieshan crown GLB swap with fallback disposal.
 */

export interface BuildCloudBridgeAndGatehouseOptions {
  readonly bridgeGroup: THREE.Group;
  readonly gatehouseGroup: THREE.Group;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
}

export interface CloudBridgeAndGatehouseResult {
  readonly floatingSteps: readonly FloatingStepEntry[];
  readonly underCloudMat: TypedShaderMat<UnderCloudUniforms>;
  readonly underClouds: readonly (readonly [number, number, number, number, number])[];
  readonly taijiArrayMat: null;
  readonly taijiBridgeArray: null;
  readonly archHaloMesh: null;
  readonly cascadeMat: TypedShaderMat<CascadeUniforms>;
  readonly archPortalMat: TypedShaderMat<ArchPortalUniforms>;
  readonly archPortalMesh: THREE.Mesh;
  readonly stairBaseMistGroup: THREE.Group;
  readonly shotAVaultGroup: THREE.Group;
  writeFloatingStepMatrices(t: number, prefersReduced?: boolean): void;
}

export function buildCloudBridgeAndGatehouse({
  bridgeGroup,
  gatehouseGroup,
  fogAct1,
  materials,
}: BuildCloudBridgeAndGatehouseOptions): CloudBridgeAndGatehouseResult {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    bridgePierMistMat,
    copingMat,
    glazedTileMat,
    bronzeMat,
    redPillarMat,
    taijiArrayTex,
    portalMistTex,
    addCurvedArchRoof,
  } = materials;

  // --- B. ETHEREAL WUDANG ASCENSION: 「太极浮石云桥 · 凌波登仙桥」 ---
  // Batched into 3 InstancedMeshes (42 draws -> 3 draws!) with live bobbing animation via updateFloatingSteps()
  const CLOUD_STEP_COUNT = 14;
  const stepRun = (STAIR_Z0 - STAIR_Z1) / CLOUD_STEP_COUNT;
  const stepRise = (TERRACE2_Y - TERRACE1_Y) / CLOUD_STEP_COUNT;
  const floatingSteps: FloatingStepEntry[] = [];

  interface CloudStepMeta {
    readonly x: number;
    readonly yBase: number;
    readonly z: number;
    readonly slabW: number;
    readonly slabD: number;
    readonly phase: number;
    readonly anchor: THREE.Group;
  }
  const cloudStepMetas: CloudStepMeta[] = [];

  const instStepSlab = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, stepRise + 0.04, 1),
    stoneMat,
    CLOUD_STEP_COUNT,
  );
  instStepSlab.castShadow = true;
  instStepSlab.receiveShadow = true;

  const instStepUnder = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.08, 1),
    slateWallMat,
    CLOUD_STEP_COUNT,
  );
  const instStepFrontGold = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.022, 0.032),
    copingMat,
    CLOUD_STEP_COUNT,
  );

  const stepDummy = new THREE.Object3D();
  let stepKitSwapped = false;

  const writeFloatingStepMatrices = (t: number, prefersReduced = false): void => {
    for (let i = 0; i < cloudStepMetas.length; i++) {
      const s = cloudStepMetas[i]!;
      const bob = prefersReduced ? 0.0 : Math.sin(t * 1.05 + s.phase) * 0.028;
      const curY = s.yBase + bob;
      s.anchor.position.y = curY;

      // 1. Main tread slab (Box fallback vs sculpted kit.cloudBridgeStep)
      stepDummy.rotation.set(0, 0, 0);
      if (stepKitSwapped) {
        stepDummy.position.set(s.x, curY, s.z);
        stepDummy.scale.set(s.slabW, 1.38, s.slabD * 1.06);
      } else {
        stepDummy.position.set(s.x, curY - (stepRise + 0.04) * 0.5, s.z);
        stepDummy.scale.set(s.slabW, 1.0, s.slabD);
      }
      stepDummy.updateMatrix();
      instStepSlab.setMatrixAt(i, stepDummy.matrix);

      // 2. Underside shadow plinth
      stepDummy.position.set(s.x, curY - stepRise - 0.04, s.z);
      stepDummy.scale.set(s.slabW * 0.96, 1.0, s.slabD * 0.94);
      stepDummy.updateMatrix();
      instStepUnder.setMatrixAt(i, stepDummy.matrix);

      // 3. Front chiseled nosing lip
      stepDummy.position.set(s.x, curY - 0.012, s.z + s.slabD * 0.5 + 0.008);
      stepDummy.scale.set(s.slabW + 0.02, 1.0, 1.0);
      stepDummy.updateMatrix();
      instStepFrontGold.setMatrixAt(i, stepDummy.matrix);
    }
    instStepSlab.instanceMatrix.needsUpdate = true;
    instStepUnder.instanceMatrix.needsUpdate = true;
    instStepFrontGold.instanceMatrix.needsUpdate = true;
  };

  for (let i = 0; i < CLOUD_STEP_COUNT; i++) {
    const u = (i + 0.5) / CLOUD_STEP_COUNT;
    const yBase = TERRACE1_Y + (i + 1) * stepRise;
    const zMid = STAIR_Z0 - (i + 0.5) * stepRun;
    const sWaveX = Math.sin(u * Math.PI * 2.0) * 0.08;
    const slabW = 5.45 - Math.sin(u * Math.PI) * 0.22;
    const slabD = stepRun * 1.06;
    const anchor = new THREE.Group();
    anchor.position.set(sWaveX, yBase, zMid);
    cloudStepMetas.push({ x: sWaveX, yBase, z: zMid, slabW, slabD, phase: i * 0.45, anchor });
    floatingSteps.push({ grp: anchor, baseY: yBase, phase: i * 0.45 });
  }
  writeFloatingStepMatrices(0, true);
  instStepSlab.computeBoundingSphere();
  instStepUnder.computeBoundingSphere();
  instStepFrontGold.computeBoundingSphere();
  if (instStepSlab.boundingSphere) instStepSlab.boundingSphere.radius += 0.2;
  if (instStepUnder.boundingSphere) instStepUnder.boundingSphere.radius += 0.2;
  if (instStepFrontGold.boundingSphere) instStepFrontGold.boundingSphere.radius += 0.2;
  bridgeGroup.add(instStepSlab, instStepUnder, instStepFrontGold);

  onMingArchKitReady((kit) => {
    swapGeometrySafe(instStepSlab, kit.cloudBridgeStep);
    stepKitSwapped = true;
    writeFloatingStepMatrices(0, true);
    instStepSlab.computeBoundingSphere();
    if (instStepSlab.boundingSphere) instStepSlab.boundingSphere.radius += 0.2;
  });

  // Solid stepped weathered bluestone cheek walls (垂带) + bridge piers/columns/stringers/tie-beams merged by material (~78 draws -> ~7 draws!)
  const bridgeShadowParts: THREE.Mesh[] = [];
  const bridgeStaticParts: THREE.Mesh[] = [];
  const stairTotalLen = Math.hypot(STAIR_Z0 - STAIR_Z1, TERRACE2_Y - TERRACE1_Y);
  const stairSlopeAng = Math.atan2(TERRACE2_Y - TERRACE1_Y, STAIR_Z0 - STAIR_Z1);
  for (const sd of [-1, 1] as const) {
    const cheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.92, stairTotalLen + 0.4),
      slateWallMat,
    );
    cheek.position.set(
      sd * 2.94,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 + 0.14,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    cheek.rotation.x = stairSlopeAng;
    const cheekCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, stairTotalLen + 0.44),
      slateWallMat,
    );
    cheekCap.position.set(
      sd * 2.94,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 + 0.62,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    cheekCap.rotation.x = stairSlopeAng;
    bridgeShadowParts.push(cheek, cheekCap);
  }
  addMergedByMaterial(bridgeGroup, bridgeShadowParts, { castShadow: true, receiveShadow: true });

  const bridgeRailCollarGeo = new THREE.TorusGeometry(0.152, 0.022, 8, 16);
  const bridgeCapSeatGeo = new THREE.CylinderGeometry(0.145, 0.155, 0.05, 14);
  const bridgePierMat = slateWallMat;
  const bridgeDeepPierMat = bridgePierMistMat || slateWallMat;
  const bridgeStepSlope = (TERRACE2_Y - TERRACE1_Y) / (STAIR_Z0 - STAIR_Z1);
  const ceremonialRopeMat = new THREE.MeshStandardMaterial({
    color: 0x8e723c,
    emissive: new THREE.Color(0x1c1406),
    emissiveIntensity: 0.14,
    roughness: 0.44,
    metalness: 0.64,
    envMapIntensity: 0.78,
  });

  for (const sd of [-1, 1] as const) {
    const railPts: THREE.Vector3[] = [];
    for (let p = 0; p < 3; p++) {
      const frac = p / 2;
      const pz = STAIR_Z0 - 1.3 - frac * 13.2;
      const stepYAtP = TERRACE1_Y + (STAIR_Z0 - pz) * bridgeStepSlope;
      const railY = stepYAtP + 0.98;
      const pyTop = railY + 1.85;
      const baseDeckY = stepYAtP - 0.22;
      const pierDepth = 16.0;

      const deepPier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.42, pierDepth, 14),
        bridgeDeepPierMat,
      );
      deepPier.position.set(sd * 3.85, baseDeckY - pierDepth * 0.5, pz);
      bridgeStaticParts.push(deepPier);

      const pierCapital = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.3, 0.24, 14),
        bridgePierMat,
      );
      pierCapital.position.set(sd * 3.85, baseDeckY - 0.12, pz);
      bridgeStaticParts.push(pierCapital);
      if (p > 0) {
        const waistHoop = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.026, 8, 20), bronzeMat);
        waistHoop.rotation.x = Math.PI / 2;
        waistHoop.position.set(sd * 3.85, baseDeckY - 1.05, pz);
        bridgeStaticParts.push(waistHoop);
      }

      const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 12), stoneMat);
      colBase.position.set(sd * 3.85, baseDeckY + 0.12, pz);
      bridgeStaticParts.push(colBase);

      const colH = pyTop - (baseDeckY + 0.24);
      const colShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.148, colH, 12),
        redPillarMat,
      );
      colShaft.position.set(sd * 3.85, baseDeckY + 0.24 + colH * 0.5, pz);
      bridgeStaticParts.push(colShaft);

      const capSeat = new THREE.Mesh(bridgeCapSeatGeo, bronzeMat);
      capSeat.position.set(sd * 3.85, pyTop + 0.08, pz);
      bridgeStaticParts.push(capSeat);
      const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), bronzeMat);
      capRing.rotation.x = Math.PI / 2;
      capRing.position.set(sd * 3.85, pyTop + 0.08, pz);
      bridgeStaticParts.push(capRing);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bronzeMat);
      lotus.scale.set(1, 1.4, 1);
      lotus.position.set(sd * 3.85, pyTop + 0.19, pz);
      bridgeStaticParts.push(lotus);

      const railCollar = new THREE.Mesh(bridgeRailCollarGeo, bronzeMat);
      railCollar.rotation.x = Math.PI / 2;
      railCollar.position.set(sd * 3.85, railY, pz);
      bridgeStaticParts.push(railCollar);
      railPts.push(new THREE.Vector3(sd * 3.85, railY, pz));
    }

    const rp0 = railPts[0];
    const rp1 = railPts[1];
    const rp2 = railPts[2];
    if (rp0 && rp1 && rp2) {
      const midPt = rp1.clone();
      const s1 = rp0.clone().lerp(midPt, 0.5);
      s1.y -= 0.24;
      const s2 = midPt.clone().lerp(rp2, 0.5);
      s2.y -= 0.24;
      const endDock = new THREE.Vector3(sd * 3.88, TERRACE2_Y + 1.24, STAIR_Z1 + 0.03);
      const s3 = rp2.clone().lerp(endDock, 0.5);
      s3.y -= 0.16;
      const railCurve = new THREE.CatmullRomCurve3([rp0, s1, midPt, s2, rp2, s3, endDock]);
      bridgeStaticParts.push(
        new THREE.Mesh(new THREE.TubeGeometry(railCurve, 36, 0.022, 8, false), ceremonialRopeMat),
      );
    }
    const jambRosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.155, 0.08, 16),
      bronzeMat,
    );
    jambRosette.rotation.x = Math.PI / 2;
    jambRosette.position.set(sd * 3.88, TERRACE2_Y + 1.24, STAIR_Z1 + 0.04);
    bridgeStaticParts.push(jambRosette);

    const archSpan = STAIR_Z0 - STAIR_Z1;
    const archLen = Math.hypot(archSpan, TERRACE2_Y - TERRACE1_Y);
    const archAng = Math.atan2(TERRACE2_Y - TERRACE1_Y, archSpan);
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, archLen - 0.35),
      bridgePierMat,
    );
    stringer.position.set(
      sd * 1.18,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 - 0.3,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    stringer.rotation.x = archAng;
    const stringerGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.032, archLen - 0.45),
      bronzeMat,
    );
    stringerGold.position.set(
      sd * 1.26,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 - 0.24,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    stringerGold.rotation.x = archAng;
    bridgeStaticParts.push(stringer, stringerGold);
  }

  for (let p = 0; p < 3; p++) {
    const pz = STAIR_Z0 - 1.3 - (p / 2) * 13.2;
    const stepYAtP = TERRACE1_Y + (STAIR_Z0 - pz) * bridgeStepSlope;
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(7.72, 0.22, 0.3), bridgePierMat);
    tieBeam.position.set(0, stepYAtP - 0.38, pz);
    const tieTrim = new THREE.Mesh(new THREE.BoxGeometry(7.76, 0.032, 0.34), bronzeMat);
    tieTrim.position.set(0, stepYAtP - 0.27, pz);
    bridgeStaticParts.push(tieBeam, tieTrim);
  }

  const bridgeTopSillRiser = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.36, 0.42), bridgePierMat);
  bridgeTopSillRiser.position.set(0, TERRACE2_Y - 0.18, STAIR_Z1 - 0.14);
  bridgeStaticParts.push(bridgeTopSillRiser);
  addMergedByMaterial(bridgeGroup, bridgeStaticParts);

  const underCloudUniforms: UnderCloudUniforms = { uTime: { value: 0 } };
  const underCloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: underCloudUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * vec2(4.2, 2.0) + vec2(uTime * 0.06, 0.0);
        float f = n(p) * 0.62 + n(p * 2.2 + 3.0) * 0.38;
        vec2 c = (vUv - 0.5) * 2.0;
        float edgeY = smoothstep(0.0, 0.38, vUv.y) * smoothstep(0.0, 0.38, 1.0 - vUv.y);
        float mask = pow(1.0 - smoothstep(0.08, 0.94, dot(c, c)), 1.7) * edgeY * smoothstep(0.26, 0.82, f);
        gl_FragColor = vec4(vec3(0.90, 0.88, 0.83), mask * 0.14);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<UnderCloudUniforms>;

  const underClouds: readonly (readonly [number, number, number, number, number])[] = [
    [0, TERRACE2_Y - 2.68, STAIR_Z1 + 0.9, 10.5, 2.4],
    [-4.2, TERRACE2_Y - 2.85, STAIR_Z1 - 0.6, 7.2, 2.2],
    [4.2, TERRACE2_Y - 2.85, STAIR_Z1 - 0.6, 7.2, 2.2],
  ];
  for (const [ux, uy, uz, uw, uh] of underClouds) {
    const um = new THREE.Mesh(new THREE.PlaneGeometry(uw, uh), underCloudMat);
    um.position.set(ux, uy, uz);
    bridgeGroup.add(um);
  }

  const taijiArrayMat = null;
  const taijiBridgeArray = null;
  const archHaloMesh = null;

  const cascadeUniforms: CascadeUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: fogAct1.clone() },
  };
  const cascadeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: cascadeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float f1 = vnoise(vec2(vUv.x * 32.0, vUv.y * 4.0 + uTime * 1.4));
        float f2 = vnoise(vec2(vUv.x * 64.0 + 7.0, vUv.y * 7.0 + uTime * 2.2));
        float threads = smoothstep(0.52, 0.90, f1 * 0.55 + f2 * 0.45);
        float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float vertFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
        vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.98, 0.97, 0.94), threads * 0.7);
        float alpha = (0.015 + threads * 0.045) * edgeFade * vertFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<CascadeUniforms>;

  for (const sd of [-1, 1] as const) {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.4, TERRACE2_Y * 0.65), cascadeMat);
    spill.position.set(sd * 4.5, TERRACE2_Y * 0.42, STAIR_Z1 + 1.8);
    bridgeGroup.add(spill);
  }

  // --- C. TERRACE 2: ZIXIAO ELEVATED IMPERIAL TERRACE ARCHWAY ---
  const archShape = new THREE.Shape();
  archShape.moveTo(-6.6, 0);
  archShape.lineTo(6.6, 0);
  archShape.lineTo(6.6, 6.2);
  archShape.lineTo(-6.6, 6.2);
  archShape.closePath();
  const archHole = new THREE.Path();
  archHole.moveTo(-2.85, 0);
  archHole.lineTo(-2.85, 3.1);
  archHole.absarc(0, 3.1, 2.85, Math.PI, 0, true);
  archHole.lineTo(2.85, 0);
  archHole.closePath();
  archShape.holes.push(archHole);

  const zixiaoArch = new THREE.Mesh(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
    redWallMat,
  );
  zixiaoArch.position.set(0, TERRACE2_Y, STAIR_Z1 - 0.72);
  gatehouseGroup.add(zixiaoArch);

  // Real 3D shadowed vaulted stone archway tunnel + recessed inner stone archway behind Zixiao Gatehouse
  // Strictly gated in shader to Shot A entry vista (cameraPosition.z >= -11.5) so it renders cleanly in BOTH
  // Shot A main view & water reflection while staying 100% invisible for Shot B's Taiji vortex and Act 2's walk-through!
  const shotAVaultMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uStoneDiff: { value: materials.stoneDiff },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uStoneDiff;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        if (cameraPosition.z < -11.5) discard;
        vec3 tex = texture2D(uStoneDiff, vUv * 2.2).rgb;
        float depthFrac = clamp((${(STAIR_Z1 - 0.72).toFixed(2)} - vWorldPos.z) / 3.8, 0.0, 1.0);
        // Deep cool-umber shadowed masonry tunnel catching warm backlit golden bounce around the recessed inner arch
        vec3 stone = tex * vec3(0.18, 0.16, 0.15);
        float topShade = 0.68 + 0.32 * abs(vWorldNorm.x);
        vec3 col = stone * topShade + vec3(0.20, 0.15, 0.08) * depthFrac * 0.54;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shotAVaultGroup = new THREE.Group();
  shotAVaultGroup.name = 'ShotAArchVault';
  const vaultParts: THREE.Mesh[] = [];
  // Half-cylinder along world Z covering arch top Y >= TERRACE2_Y + 3.1 (derived: theta in [-PI/2, PI/2], Rx(-PI/2) maps +z -> +Y, -y -> Z)
  const vaultBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(2.86, 2.86, 3.8, 24, 1, true, -Math.PI * 0.5, Math.PI),
    shotAVaultMat,
  );
  vaultBarrel.rotation.x = -Math.PI * 0.5;
  vaultBarrel.position.set(0, TERRACE2_Y + 3.1, STAIR_Z1 - 2.62);
  const vaultWallL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.15, 3.8), shotAVaultMat);
  vaultWallL.position.set(-2.96, TERRACE2_Y + 1.55, STAIR_Z1 - 2.62);
  const vaultWallR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.15, 3.8), shotAVaultMat);
  vaultWallR.position.set(2.96, TERRACE2_Y + 1.55, STAIR_Z1 - 2.62);
  // 3D stone tunnel floor + 2 carved intermediate stone barrel-vault ribs giving unmistakable nested architectural depth in Shot A!
  const vaultFloor = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.16, 3.9), shotAVaultMat);
  vaultFloor.position.set(0, TERRACE2_Y - 0.06, STAIR_Z1 - 2.62);
  const vaultRibGeo = new THREE.TorusGeometry(2.74, 0.13, 8, 28, Math.PI);
  const vaultRib1 = new THREE.Mesh(vaultRibGeo, shotAVaultMat);
  vaultRib1.position.set(0, TERRACE2_Y + 3.1, STAIR_Z1 - 1.9);
  const vaultRib2 = new THREE.Mesh(vaultRibGeo, shotAVaultMat);
  vaultRib2.position.set(0, TERRACE2_Y + 3.1, STAIR_Z1 - 3.3);
  vaultParts.push(vaultBarrel, vaultWallL, vaultWallR, vaultFloor, vaultRib1, vaultRib2);

  // Recessed inner secondary stone arch frame (z = STAIR_Z1 - 4.45) silhouetted cleanly through Shot A's backlit golden mist!
  const innerArchShape = new THREE.Shape();
  innerArchShape.moveTo(-3.1, 0);
  innerArchShape.lineTo(3.1, 0);
  innerArchShape.lineTo(3.1, 6.0);
  innerArchShape.lineTo(-3.1, 6.0);
  innerArchShape.closePath();
  const innerArchHole = new THREE.Path();
  innerArchHole.moveTo(-1.42, 0);
  innerArchHole.lineTo(-1.42, 2.02);
  innerArchHole.absarc(0, 2.02, 1.42, Math.PI, 0, true);
  innerArchHole.lineTo(1.42, 0);
  innerArchHole.closePath();
  innerArchShape.holes.push(innerArchHole);
  const innerArchMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(innerArchShape, { depth: 0.42, bevelEnabled: false }),
    shotAVaultMat,
  );
  innerArchMesh.position.set(0, TERRACE2_Y, STAIR_Z1 - 4.52);
  vaultParts.push(innerArchMesh);
  addMergedByMaterial(shotAVaultGroup, vaultParts);
  gatehouseGroup.add(shotAVaultGroup);

  const archPortalUniforms: ArchPortalUniforms = {
    uTime: { value: 0 },
    uOpen: { value: 0 },
    uCursorUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
    uVortexVel: { value: 0.0 },
    uTaijiPhase: { value: 0.0 },
    uTaijiTex: { value: taijiArrayTex },
    uMistVortexTex: { value: portalMistTex },
  };
  const archPortalMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: archPortalUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform vec3 uCursorUv;
      uniform float uVortexVel;
      uniform float uTaijiPhase;
      uniform sampler2D uTaijiTex;
      uniform sampler2D uMistVortexTex;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.54 * vnoise(p);
        p = p * 2.03 + vec2(1.7, 3.1);
        v += 0.30 * vnoise(p);
        p = p * 2.03 + vec2(1.7, 3.1);
        v += 0.16 * vnoise(p);
        return v;
      }
      void main() {
        float lx = (vUv.x - 0.5) * 6.0;
        float ly = vUv.y * 6.1;
        float ad = ly < 3.1 ? abs(lx) - 2.86 : length(vec2(lx, ly - 3.1)) - 2.86;
        if (ad > 0.0) discard;

        vec2 dc = (vUv - uCursorUv.xy) * vec2(1.0, 1.02);
        float cDist2 = dot(dc, dc);
        float cMask = exp(-cDist2 * 13.5) * uCursorUv.z;
        float swirlAng = cMask * (1.25 + 1.65 * uVortexVel);
        float csA = cos(swirlAng), snA = sin(swirlAng);
        vec2 warpedUv = uCursorUv.xy + mat2(csA, -snA, snA, csA) * dc;

        vec2 cc = vec2((warpedUv.x - 0.5) * 6.0, warpedUv.y * 6.1 - 2.75);
        float r = length(cc / vec2(2.7, 3.0));
        float openRad = uOpen * 1.65;
        float taijiFade = 1.0 - smoothstep(0.45, 0.92, uOpen);
        if (uOpen > 0.22 && r < openRad - 0.34 && taijiFade < 0.01 && cMask < 0.02) discard;

        float f = fbm(vec2(cc.x, cc.y + 2.75) * 0.52 + vec2(uTime * 0.07, -uTime * 0.05));
        float sw = 0.5;
        if (uOpen <= 0.001 || r >= openRad - 0.30) {
          float ang = r * 2.1 - uTime * 0.16 + cMask * (0.8 + uVortexVel);
          float cR = cos(ang), sR = sin(ang);
          vec2 rc = mat2(cR, -sR, sR, cR) * cc;
          sw = fbm(rc * 0.48 + f * 1.3 + vec2(0.0, -uTime * 0.06));
        }

        float taijiA = 0.0;
        if (taijiFade > 0.005) {
          float tSpin = uTaijiPhase;
          vec2 tc = (vUv - vec2(0.5, 0.48)) * vec2(1.32, 1.36) + (vec2(f, sw) - 0.5) * 0.06;
          float ct = cos(tSpin), st = sin(tSpin);
          vec2 tuv = mat2(ct, -st, st, ct) * tc + 0.5;
          float tIn = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
          taijiA = texture2D(uTaijiTex, clamp(tuv, 0.0, 1.0)).a * tIn
                 * (0.42 + 0.46 * clamp(uVortexVel, 0.0, 1.2) + 0.26 * cMask) * taijiFade;
        }

        // Distance-aware atmospheric archway transition:
        // - From distant entry vista (Shot A, camZ > -6): warm sunlit golden morning mist inside a recessed inner courtyard archway silhouette!
        // - Upon closer approach (Shot B, camZ < -13): crisp sculptural silver-pearl swirling Taiji cloud vortex with true mid-tone depth (NEVER clips to flat white in ACES/bloom!)
        float shotAMix = smoothstep(-13.2, -5.2, cameraPosition.z);

        float vAng = -uTime * 0.065 + cMask * (0.45 + 0.55 * uVortexVel);
        float cV = cos(vAng), sV = sin(vAng);
        vec2 pRel = (vUv - vec2(0.5, 0.48)) * vec2(0.90, 0.90);
        vec2 rotRel = mat2(cV, -sV, sV, cV) * pRel;
        vec2 mistUv = clamp(rotRel + 0.5 + (vec2(f, sw) - 0.5) * 0.048, 0.01, 0.99);
        vec3 vortexTex = texture2D(uMistVortexTex, mistUv).rgb;
        float vLum = dot(vortexTex, vec3(0.299, 0.587, 0.114));
        // Multi-octave feathery silk-cloud filaments swirling organically over the Taiji vortex core (kills rubbery 2-arm CG spiral look!)
        float theta = atan(cc.y, cc.x);
        float spiralPhi = theta * 2.0 + r * 4.2 - uTime * 0.14;
        vec2 wispP = vec2(cos(spiralPhi), sin(spiralPhi)) * (1.2 + r * 1.45) + cc * 0.72;
        float finePlume = fbm(wispP * 1.35 + vec2(f * 1.8, -sw * 1.6));
        float silkStrands = smoothstep(0.22, 0.84, fbm(wispP * 2.85 + vec2(finePlume * 2.1, uTime * 0.05)));
        // Pearlescent luminous misty Taiji cloud vortex with warm-silver sunlit rim & crisp sculptural slate-jade swirl troughs (reflected clearly in water!)
        float swirlRidge = clamp(smoothstep(0.08, 0.88, vLum) * 0.64 + finePlume * 0.20 + silkStrands * 0.20, 0.0, 1.0);
        float swirlContrast = smoothstep(0.12, 0.86, swirlRidge);
        vec3 vortexCol = mix(vec3(0.18, 0.25, 0.31), vec3(0.64, 0.66, 0.67), swirlContrast);
        // Soft pearlescent atmospheric bloom wrapping arch perimeter & top step (zero razor cutout line!)
        float rimFeather = exp(ad * 2.4);
        vortexCol = mix(vortexCol * mix(0.76, 1.0, smoothstep(0.0, 0.42, -ad)), vec3(0.65, 0.66, 0.66), rimFeather * 0.36);
        float lowerMist = (1.0 - smoothstep(0.0, 0.48, vUv.y)) * exp(-abs(vUv.x - 0.5) * 1.15);
        vortexCol = mix(vortexCol, vec3(0.64, 0.66, 0.66), lowerMist * 0.48);

        // Shot A: true recessed 3D vaulted stone tunnel opening into a feathered sunlit misty inner courtyard archway (ZERO flat opaque cream oval card!)
        float innerAd = ly < 1.98 ? abs(lx) - 1.32 : length(vec2(lx, ly - 1.98)) - 1.32;
        float inInnerArch = 1.0 - smoothstep(-0.34, 0.42, innerAd);
        float innerBloom = exp(-max(innerAd, 0.0) * 1.65) * 0.42;
        float floorHaze = (1.0 - smoothstep(0.0, 0.46, vUv.y)) * (0.58 + 0.42 * f);
        vec3 vaultMist = mix(vec3(0.26, 0.23, 0.19), vec3(0.68, 0.60, 0.46), clamp(inInnerArch * 0.88 + innerBloom * 0.35, 0.0, 1.0));
        vec3 distantVaultCol = mix(vaultMist, vec3(0.66, 0.58, 0.44), floorHaze * 0.48);

        vec3 mistCol = mix(vortexCol, distantVaultCol, shotAMix);
        float taijiVis = taijiA * (1.0 - shotAMix);
        mistCol = mix(mistCol, vec3(0.90, 0.70, 0.34), clamp(taijiVis * 0.85, 0.0, 0.82));

        float cursorPart = exp(-cDist2 * 10.5) * uCursorUv.z * (0.46 + 0.34 * clamp(uVortexVel, 0.0, 1.2));
        float cursorGlow = exp(-abs(sqrt(cDist2) - 0.24) * 14.0) * uCursorUv.z * (0.18 + 0.34 * clamp(uVortexVel, 0.0, 1.2));

        float rr = r + (f - 0.5) * 0.34;
        float baseAlpha = smoothstep(openRad - 0.07, openRad + 0.04, rr) * (0.94 + 0.06 * sw);
        if (uOpen < 0.001) baseAlpha = 0.94 + 0.06 * sw;
        // In Shot A, keep outer stone barrel vault crystal-clear while softly glowing mist fills the recessed inner archway & lower threshold!
        float shotATrans = clamp(0.03 + 0.30 * floorHaze + 0.62 * inInnerArch * (0.72 + 0.28 * f) + innerBloom * 0.22, 0.0, 0.82);
        baseAlpha *= mix(1.0, shotATrans, shotAMix);
        baseAlpha *= (1.0 - clamp(cursorPart, 0.0, 0.76));
        float ring = exp(-abs(rr - openRad) * 18.0) * step(0.002, uOpen) * (1.0 - uOpen);
        mistCol += vec3(0.96, 0.74, 0.32) * (ring * 0.9 + cursorGlow * 0.55);
        float alpha = max(max(baseAlpha, ring * 0.82), max(taijiA * 0.86, cursorGlow * 0.42)) * smoothstep(0.0, 0.14, -ad) * smoothstep(0.0, 0.16, vUv.y);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mistCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<ArchPortalUniforms>;

  const archPortalMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.1), archPortalMat);
  archPortalMesh.position.set(0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36);
  archPortalMesh.renderOrder = 4;
  gatehouseGroup.add(archPortalMesh);

  // 3-layer organic volumetric mist spill rolling out of the archway threshold across the top 3 stone steps (100% DISSOLVES the hard horizontal top-step cutoff seam in BOTH Shot A & Shot B!)
  const portalBloomMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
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
      varying vec2 vUv;
      varying vec3 vW;
      float pH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pN(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(pH(i), pH(i + vec2(1.0, 0.0)), f.x), mix(pH(i + vec2(0.0, 1.0)), pH(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.42)) * vec2(1.9, 2.2);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float wisp = pN(vUv * vec2(5.0, 3.5) + vW.zz * 0.3) * 0.6 + pN(vUv * vec2(10.0, 7.0) + 2.3) * 0.4;
        float g = exp(-r2 * 2.2) * (1.0 - smoothstep(0.18, 1.0, r2)) * (0.58 + 0.42 * wisp);
        float shotAMix = smoothstep(-13.2, -5.2, cameraPosition.z);
        vec3 col = mix(vec3(0.92, 0.94, 0.95), vec3(0.98, 0.87, 0.68), shotAMix);
        gl_FragColor = vec4(col, g * mix(0.32, 0.14, shotAMix));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const portalBloomMeshes: THREE.Mesh[] = [];
  for (const [py, pz, pw, ph] of [
    [TERRACE2_Y + 0.32, STAIR_Z1 + 0.22, 6.4, 2.9],
    [TERRACE2_Y - 0.02, STAIR_Z1 + 1.05, 6.8, 2.5],
    [TERRACE2_Y - 0.36, STAIR_Z1 + 2.05, 7.0, 2.2],
  ] as const) {
    const pMist = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), portalBloomMat);
    pMist.position.set(0, py, pz);
    portalBloomMeshes.push(pMist);
  }
  const portalBloomGrp = new THREE.Group();
  addMergedByMaterial(portalBloomGrp, portalBloomMeshes, {
    castShadow: false,
    receiveShadow: false,
  });
  portalBloomGrp.traverse((o) => {
    if (o instanceof THREE.Mesh) o.renderOrder = 5;
  });
  bridgeGroup.add(portalBloomGrp);
  // Low water-hugging golden morning mist softening the stair base & bronze stand into the water in Shot A (cleanly parted in Shot B!)
  const stairBaseMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      float mH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mN(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mH(i), mH(i + vec2(1.0, 0.0)), f.x), mix(mH(i + vec2(0.0, 1.0)), mH(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.36)) * vec2(1.85, 2.25);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float w = mN(vUv * vec2(6.0, 3.0)) * 0.65 + mN(vUv * vec2(12.0, 6.0) + 1.7) * 0.35;
        float shotA = smoothstep(-13.2, -5.2, cameraPosition.z);
        float a = exp(-r2 * 2.2) * (1.0 - smoothstep(0.16, 1.0, r2)) * (0.52 + 0.48 * w) * 0.15 * shotA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.98, 0.88, 0.70), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const stairBaseMistMeshes: THREE.Mesh[] = [];
  for (const [my, mz, mw, mh] of [
    [0.85, -47.6, 10.5, 2.4],
    [1.15, -50.2, 9.6, 2.6],
  ] as const) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), stairBaseMistMat);
    sm.position.set(-0.6, my, mz);
    stairBaseMistMeshes.push(sm);
  }
  const stairBaseMistGroup = new THREE.Group();
  addMergedByMaterial(stairBaseMistGroup, stairBaseMistMeshes, {
    castShadow: false,
    receiveShadow: false,
  });
  stairBaseMistGroup.traverse((o) => {
    if (o instanceof THREE.Mesh) o.renderOrder = 5;
  });
  bridgeGroup.add(stairBaseMistGroup);

  zixiaoArch.castShadow = true;
  zixiaoArch.receiveShadow = true;
  const T2_Z_START = STAIR_Z1 - 0.68;
  const BASTION_Z = T2_Z_START + 0.52;
  const bastionShadowParts: THREE.Mesh[] = [];
  const bastionTrimParts: THREE.Mesh[] = [];
  for (const sd of [-1, 1] as const) {
    const bastion = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.58, 0.92), slateWallMat);
    bastion.position.set(sd * 5.05, TERRACE2_Y - 0.28, BASTION_Z);
    bastionShadowParts.push(bastion);
    const bCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 1.04), copingMat);
    bCap.position.set(sd * 5.05, TERRACE2_Y + 0.02, BASTION_Z);
    const bGold = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 1.04), bronzeMat);
    bGold.position.set(sd * 5.05, TERRACE2_Y - 0.1, BASTION_Z);
    bastionTrimParts.push(bCap, bGold);
  }
  addMergedByMaterial(gatehouseGroup, bastionShadowParts, {
    castShadow: true,
    receiveShadow: true,
  });
  addMergedByMaterial(gatehouseGroup, bastionTrimParts);
  const gateRoofFallback = addCurvedArchRoof(gatehouseGroup, {
    width: 17.0,
    halfSpanZ: 2.75,
    rise: 2.86,
    yBase: TERRACE2_Y + 6.42,
    zCenter: STAIR_Z1 - 0.36,
    castShadow: true,
  });

  // Hero Museum-Grade Blender 3.4.1 Sculpted Zixiao Gatehouse Crown (/models/zixiao_gatehouse_crown.glb):
  // Sweeping concave Ming Xieshan roof, 60 chunky 3D cylindrical barrel-tile ribs, scalloped wadang, 44 exposed curved rafters,
  // 23 deeply sculpted 3-tier polychrome Ming dougong bracket clusters, ridge beasts & twin gilded curled dragon chiwen!
  if (typeof window !== 'undefined') {
    const gateCrownLoader = createWudangGltfLoader();
    gateCrownLoader.load('/models/zixiao_gatehouse_crown.glb', (gltf) => {
      const crown = gltf.scene;
      crown.position.set(0, TERRACE2_Y + 6.58, STAIR_Z1 - 0.36);
      const crownTileMat = glazedTileMat.clone();
      crownTileMat.color.setHex(0x4a98a4);
      crownTileMat.emissive.setHex(0x061b20);
      crownTileMat.emissiveIntensity = 0.11;
      crownTileMat.roughness = 0.11;
      crownTileMat.metalness = 0.12;
      crownTileMat.clearcoat = 1.0;
      crownTileMat.clearcoatRoughness = 0.06;
      crownTileMat.envMapIntensity = 4.3;
      crownTileMat.side = THREE.DoubleSide;
      crownTileMat.shadowSide = THREE.FrontSide;
      crownTileMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vRTW;\nvarying vec3 vRTN;')
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
             vRTN = normalize(mat3(modelMatrix) * objectNormal);`,
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
             vRTW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vRTW;\nvarying vec3 vRTN;')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             vec3 rV = normalize(cameraPosition - vRTW);
             vec3 rN = normalize(vRTN);
             float rNdv = clamp(abs(dot(rN, rV)), 0.0, 1.0);
             float rOm = max(1.0 - rNdv, 0.0001);
             float rFres = rOm * rOm * rOm;
             float rSky = smoothstep(0.05, 0.82, rN.y);
             float rCrest = smoothstep(0.18, 0.84, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 3.4);
             vec3 rSunL = normalize(vec3(-0.74, 0.44, 0.50));
             vec3 rSkyL = normalize(vec3(0.14, 0.96, 0.24));
             float rSpecSun = pow(max(dot(rN, normalize(rSunL + rV)), 0.0001), 78.0);
             float rSpecSky = pow(max(dot(rN, normalize(rSkyL + rV)), 0.0001), 32.0);
             vec3 rPeacock = mix(diffuseColor.rgb * vec3(0.60, 1.12, 1.14), vec3(0.06, 0.23, 0.27), 0.28);
             diffuseColor.rgb = rPeacock * mix(0.46, 1.18, rCrest);
             vec3 rGlint = vec3(0.76, 0.94, 0.98) * ((0.06 + 0.94 * rFres) * rSky * (0.20 + 0.80 * rCrest) * 0.82 + rSpecSky * 1.05 * (0.24 + 0.76 * rCrest))
                         + vec3(1.00, 0.98, 0.92) * rSpecSun * (0.22 + 0.78 * rCrest) * 1.68;
             totalEmissiveRadiance += min(rGlint, vec3(2.15));`,
          );
      };
      crownTileMat.customProgramCacheKey = () => 'wudang_roof_porcelain_unified_v7';
      const crownRidgeMat = glazedTileMat.clone();
      crownRidgeMat.color.setHex(0x4f929c);
      crownRidgeMat.emissive.setHex(0x05161a);
      crownRidgeMat.emissiveIntensity = 0.1;
      crownRidgeMat.roughness = 0.16;
      crownRidgeMat.clearcoat = 0.95;
      crownRidgeMat.clearcoatRoughness = 0.1;
      crownRidgeMat.envMapIntensity = 3.2;
      const crownSoffitMat = new THREE.MeshStandardMaterial({
        map: materials.woodDiff,
        normalMap: materials.woodNor,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: materials.woodRough,
        color: 0x74503c,
        emissive: new THREE.Color(0x281a12),
        emissiveIntensity: 0.44,
        roughness: 0.78,
        metalness: 0.0,
        envMapIntensity: 0.3,
      });
      const crownGoldMat = new THREE.MeshStandardMaterial({
        color: 0xc8a454,
        emissive: new THREE.Color(0x2c1d06),
        emissiveIntensity: 0.22,
        roughness: 0.3,
        metalness: 0.84,
        envMapIntensity: 1.15,
      });
      const crownDougongJade = new THREE.MeshStandardMaterial({
        color: 0x2c5c62,
        emissive: new THREE.Color(0x0b1e22),
        emissiveIntensity: 0.22,
        roughness: 0.62,
        metalness: 0.06,
        envMapIntensity: 0.26,
      });
      const crownCrimsonMat = new THREE.MeshStandardMaterial({
        color: 0x883024,
        emissive: new THREE.Color(0x200806),
        emissiveIntensity: 0.26,
        roughness: 0.66,
        metalness: 0.04,
      });
      const crownCaihuaMat = new THREE.MeshStandardMaterial({
        map: materials.caihuaTex,
        color: 0x72888c,
        emissive: new THREE.Color(0x102026),
        emissiveIntensity: 0.24,
        roughness: 0.64,
        metalness: 0.08,
      });
      crown.traverse((obj) => {
        if (!('isMesh' in obj) || !(obj as THREE.Mesh).isMesh) return;
        const mObj = obj as THREE.Mesh;
        const isSmallOrnament = /Wadang|Beast|Dougong|Rib|Finial|Chiwen/i.test(mObj.name);
        mObj.castShadow = !isSmallOrnament;
        mObj.receiveShadow = true;
        const orig = Array.isArray(mObj.material) ? mObj.material : [mObj.material];
        const mapped = orig.map((mat) => {
          const mn = mat?.name ?? '';
          if (mn.includes('PeacockTile')) return crownTileMat;
          if (mn.includes('RidgeGlaze')) return crownRidgeMat;
          if (mn.includes('GoldChiwen')) return crownGoldMat;
          if (mn.includes('DougongJade')) return crownDougongJade;
          if (mn.includes('CrimsonBeam')) return crownCrimsonMat;
          if (mn.includes('HexiCaihua')) return crownCaihuaMat;
          return crownSoffitMat;
        });
        mObj.material = Array.isArray(mObj.material) ? mapped : (mapped[0] ?? crownTileMat);
      });
      gatehouseGroup.add(crown);
      freezeStaticSubtree(crown);
      gateRoofFallback.visible = false;
      gateRoofFallback.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      notifySanctuaryWarmup(crown);
    });
  }

  // Sleek symmetrical flanking courtyard side-pavilion turquoise roofs framing Zixiao Gatehouse cleanly (never chunky in Shot B!)
  for (const sd of [-1, 1] as const) {
    const flankGrp = new THREE.Group();
    flankGrp.position.set(sd * 8.1, TERRACE2_Y + 3.95, STAIR_Z1 - 1.85);
    addCurvedArchRoof(flankGrp, {
      width: 4.6,
      halfSpanZ: 1.45,
      rise: 1.15,
      yBase: 0.0,
      zCenter: 0.0,
      castShadow: false,
      ceramicChiwen: true,
    });
    gatehouseGroup.add(flankGrp);
  }

  return {
    floatingSteps,
    underCloudMat,
    underClouds,
    taijiArrayMat,
    taijiBridgeArray,
    archHaloMesh,
    cascadeMat,
    archPortalMat,
    archPortalMesh,
    stairBaseMistGroup,
    shotAVaultGroup,
    writeFloatingStepMatrices,
  };
}
