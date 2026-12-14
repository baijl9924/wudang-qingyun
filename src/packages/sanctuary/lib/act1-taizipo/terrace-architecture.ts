import * as THREE from 'three';
import {
  RED_WALL_HALF_T,
  STAIR_Z0,
  STAIR_Z1,
  TERRACE1_Y,
  TERRACE2_Y,
  WINDOWS,
  redWallCenterX,
  resolveRedWallBayHalfWidth,
  type CorridorWindow,
} from '../../../topography';
import type { SanctuaryMaterials } from '../craft/materials';
import { notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';

export interface FloatingStepEntry {
  readonly grp: THREE.Group;
  readonly baseY: number;
  readonly phase: number;
}

export type UnderCloudUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
};

export type CascadeUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

export type ArchPortalUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uOpen: THREE.IUniform<number>;
  uCursorUv: THREE.IUniform<THREE.Vector3>;
  uVortexVel: THREE.IUniform<number>;
  uTaijiPhase: THREE.IUniform<number>;
  uTaijiTex: THREE.IUniform<THREE.Texture | null>;
  uMistVortexTex: THREE.IUniform<THREE.Texture | null>;
};

export type SunbeamUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
};

export type TypedShaderMat<U extends Record<string, THREE.IUniform>> = THREE.ShaderMaterial & {
  uniforms: U;
};

export interface SkylightCloudUniformContainer {
  readonly uniforms: {
    readonly uTime: { value: number };
    readonly uMorningMix: { value: number };
  };
}

export interface SunbeamConfig {
  readonly pos: readonly [number, number, number];
  readonly rot: readonly [number, number, number];
  readonly size: readonly [number, number];
}

export interface BuildTerrace12ArchitectureOptions {
  readonly scene: THREE.Scene;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
}

export interface Terrace12Architecture {
  readonly act1Group: THREE.Group;
  readonly bridgeGroup: THREE.Group;
  readonly gatehouseGroup: THREE.Group;
  readonly floatingSteps: readonly FloatingStepEntry[];
  readonly underCloudMat: TypedShaderMat<UnderCloudUniforms>;
  readonly underClouds: readonly (readonly [number, number, number, number, number])[];
  readonly taijiArrayMat: null;
  readonly taijiBridgeArray: null;
  readonly archHaloMesh: null;
  readonly cascadeMat: TypedShaderMat<CascadeUniforms>;
  readonly archPortalMat: TypedShaderMat<ArchPortalUniforms>;
  readonly archPortalMesh: THREE.Mesh;
  readonly skylightCloudMat: SkylightCloudUniformContainer;
  readonly zixiaoCloudCanopy: null;
  readonly sunbeamMat: TypedShaderMat<SunbeamUniforms>;
  readonly beamConfigs: readonly SunbeamConfig[];
  updateFloatingSteps(t: number, prefersReduced?: boolean): void;
  updateVisibility(camZ: number, inspectKind?: string | null): void;
}

type WallBay =
  | { readonly kind: 'moon'; readonly z: number; readonly halfW: number }
  | {
      readonly kind: 'portal';
      readonly z: number;
      readonly halfW: number;
      readonly holeW: number;
      readonly holeH: number;
      readonly holeY: number;
      readonly win: CorridorWindow;
    };

/**
 * Builds Terrace 1 (Nine-Bend Red Wall with punched moon/portal bays, colonnade,
 * and curved emerald glazed tile roof) plus the Taiji Cloud Bridge up to the Terrace 2 Zixiao Archway.
 */
export function buildTerrace12Architecture({
  scene,
  fogAct1,
  materials,
}: BuildTerrace12ArchitectureOptions): Terrace12Architecture {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    bridgePierMistMat,
    copingMat,
    glazedTileMat,
    emeraldTileMat,
    eaveSoffitMat,
    glazedEaveMats,
    emeraldEaveMats,
    bronzeMat,
    timberMat,
    redPillarMat,
    taijiArrayTex,
    portalMistTex,
    makeMingCurvedEaveGeo,
    addCurvedArchRoof,
  } = materials;

  const taizipoTileMat = emeraldTileMat || glazedTileMat;
  const taizipoEaveMats: THREE.Material[] = [...(emeraldEaveMats || glazedEaveMats)];

  // Regional visibility groups so Act 1 corridor & Taiji bridge are cleanly culled once past Act 2 gate
  const act1Group = new THREE.Group();
  act1Group.name = 'Act1TaizipoCorridor';
  scene.add(act1Group);

  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'Act12TaijiBridge';
  scene.add(bridgeGroup);

  const gatehouseGroup = new THREE.Group();
  gatehouseGroup.name = 'Act12ZixiaoGatehouse';
  scene.add(gatehouseGroup);

  // --- A. TERRACE 1: SEAMLESS MITERED NINE-BEND RED WALL + 3 MOON WINDOWS + 3 PORTALS ---
  const WALL_H = 4.65;
  const WALL_HALF_T = RED_WALL_HALF_T;
  const MOON_WIN_ZS = [-10.2, -23.5, -35.0] as const;
  const MOON_HALF_W = 1.05;
  const MOON_RADIUS = 0.68;
  const MOON_CENTER_Y = 2.38;

  function redWallMiterNormal(z: number): readonly [number, number] {
    const dx = redWallCenterX(z - 0.08) - redWallCenterX(z + 0.08);
    const dz = -0.16;
    const inv = 1.0 / Math.hypot(dx, dz);
    return [-dz * inv, dx * inv];
  }

  const redWallRibbonMeshes: THREE.Mesh[] = [];
  function buildMiteredRedWallRibbon(zStart: number, zEnd: number, steps = 10): void {
    const yBot = -0.12;
    const yTop = WALL_H - 0.1;
    const inPts: [number, number][] = [];
    const outPts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const z = zStart + (zEnd - zStart) * (i / steps);
      const cx = redWallCenterX(z);
      const [nx, nz] = redWallMiterNormal(z);
      inPts.push([cx - nx * WALL_HALF_T, z - nz * WALL_HALF_T]);
      outPts.push([cx + nx * WALL_HALF_T, z + nz * WALL_HALF_T]);
    }
    const pos: number[] = [];
    const idx: number[] = [];
    type Vec3 = readonly [number, number, number];
    const pushQuad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => {
      const base = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (let i = 0; i < steps; i++) {
      const in0 = inPts[i];
      const in1 = inPts[i + 1];
      const out0 = outPts[i];
      const out1 = outPts[i + 1];
      if (!in0 || !in1 || !out0 || !out1) continue;
      const [ix0, iz0] = in0;
      const [ix1, iz1] = in1;
      const [ox0, oz0] = out0;
      const [ox1, oz1] = out1;
      pushQuad([ix0, yBot, iz0], [ix0, yTop, iz0], [ix1, yTop, iz1], [ix1, yBot, iz1]);
      pushQuad([ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTop, oz1], [ox0, yTop, oz0]);
      pushQuad([ix0, yTop, iz0], [ox0, yTop, oz0], [ox1, yTop, oz1], [ix1, yTop, iz1]);
    }

    const inFirst = inPts[0];
    const outFirst = outPts[0];
    if (inFirst && outFirst) {
      pushQuad(
        [inFirst[0], yBot, inFirst[1]],
        [outFirst[0], yBot, outFirst[1]],
        [outFirst[0], yTop, outFirst[1]],
        [inFirst[0], yTop, inFirst[1]],
      );
    }
    const inLast = inPts[steps];
    const outLast = outPts[steps];
    if (inLast && outLast) {
      pushQuad(
        [inLast[0], yBot, inLast[1]],
        [inLast[0], yTop, inLast[1]],
        [outLast[0], yTop, outLast[1]],
        [outLast[0], yBot, outLast[1]],
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, redWallMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    redWallRibbonMeshes.push(mesh);
  }

  const act1PortalBays: WallBay[] = WINDOWS.filter((w) => w.actId === 'act1').map((win) => ({
    kind: 'portal',
    z: win.pos[2],
    halfW: resolveRedWallBayHalfWidth(win.w),
    holeW: win.w + 0.14,
    holeH: win.h + 0.14,
    holeY: win.pos[1],
    win,
  }));

  const allWallBays: WallBay[] = [
    ...MOON_WIN_ZS.map((z): WallBay => ({ kind: 'moon', z, halfW: MOON_HALF_W })),
    ...act1PortalBays,
  ].sort((a, b) => b.z - a.z);

  let spanCursorZ = 4.0;
  for (const bay of allWallBays) {
    const bayTopZ = bay.z + bay.halfW;
    const bayBotZ = bay.z - bay.halfW;
    if (spanCursorZ - bayTopZ > 0.12) {
      const steps = Math.max(4, Math.min(12, Math.round((spanCursorZ - bayTopZ) * 1.4)));
      buildMiteredRedWallRibbon(spanCursorZ, bayTopZ, steps);
    }
    spanCursorZ = bayBotZ;
  }
  if (spanCursorZ - -51.0 > 0.12) {
    buildMiteredRedWallRibbon(spanCursorZ, -51.0, 12);
  }
  addMergedByMaterial(act1Group, redWallRibbonMeshes, {
    castShadow: true,
    receiveShadow: true,
  });

  // Dark matte weathered stone reveal liner inside moon windows (hoisted outside bay loop to share programs/materials!)
  const moonRevealStoneMat = new THREE.MeshStandardMaterial({
    color: 0x26211d,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.05,
    side: THREE.BackSide,
  });
  const farMoonRevealMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0x7a6850,
    emissive: new THREE.Color(0x20180d),
    emissiveIntensity: 0.28,
    roughness: 0.52,
    metalness: 0.28,
    envMapIntensity: 0.54,
    side: THREE.BackSide,
  });
  const moonAlcoveMat = new THREE.MeshBasicMaterial({
    color: 0x120d0a,
    side: THREE.BackSide,
  });
  const farMoonGoldGlintMat = new THREE.MeshStandardMaterial({
    color: 0xe6c470,
    emissive: new THREE.Color(0x6e4d18),
    emissiveIntensity: 0.48,
    roughness: 0.2,
    metalness: 0.88,
    envMapIntensity: 2.6,
  });
  const farMoonInnerBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd8b262,
    emissive: new THREE.Color(0x4c3410),
    emissiveIntensity: 0.36,
    roughness: 0.24,
    metalness: 0.82,
    envMapIntensity: 2.2,
    side: THREE.BackSide,
  });
  const farMoonDeepInteriorMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float rimSun = smoothstep(0.32, 0.96, r) * smoothstep(-0.35, 0.85, c.x * 0.72 + c.y * 0.55);
        float innerSky = (1.0 - smoothstep(0.0, 0.78, r)) * smoothstep(0.28, 0.88, vUv.y);
        vec3 col = vec3(0.022, 0.020, 0.018);
        col = mix(col, vec3(0.18, 0.14, 0.09), innerSky * 0.42);
        col += vec3(0.32, 0.24, 0.13) * rimSun * 0.72;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const moonLanternHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float g = exp(-r2 * 4.4) * (1.0 - smoothstep(0.30, 1.0, r2));
        gl_FragColor = vec4(vec3(1.0, 0.56, 0.14), g * 0.52);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  for (const bay of allWallBays) {
    const zA = bay.z + bay.halfW;
    const zB = bay.z - bay.halfW;
    const xA = redWallCenterX(zA);
    const xB = redWallCenterX(zB);
    const vx = xA - xB;
    const vz = zA - zB;
    const panelW = Math.hypot(vx, vz) + 0.02;
    const rotY = Math.atan2(-vz, vx);

    const winGrp = new THREE.Group();
    winGrp.position.set((xA + xB) * 0.5, 0, (zA + zB) * 0.5);
    winGrp.rotation.y = rotY;

    const panelShape = new THREE.Shape();
    panelShape.moveTo(-panelW * 0.5, -0.12);
    panelShape.lineTo(panelW * 0.5, -0.12);
    panelShape.lineTo(panelW * 0.5, WALL_H - 0.1);
    panelShape.lineTo(-panelW * 0.5, WALL_H - 0.1);
    panelShape.closePath();

    const hole = new THREE.Path();
    if (bay.kind === 'moon') {
      hole.absarc(0, MOON_CENTER_Y, MOON_RADIUS, 0, Math.PI * 2, true);
    } else {
      const hw = bay.holeW * 0.5;
      const hh = bay.holeH * 0.5;
      const cy = bay.holeY;
      hole.moveTo(-hw, cy - hh);
      hole.lineTo(-hw, cy + hh);
      hole.lineTo(hw, cy + hh);
      hole.lineTo(hw, cy - hh);
      hole.closePath();
    }
    panelShape.holes.push(hole);

    const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
      depth: WALL_HALF_T * 2,
      bevelEnabled: false,
      curveSegments: bay.kind === 'moon' ? 32 : 4,
    });
    panelGeo.translate(0, 0, -WALL_HALF_T);
    const panelMesh = new THREE.Mesh(panelGeo, redWallMat);
    panelMesh.castShadow = true;
    panelMesh.receiveShadow = true;
    winGrp.add(panelMesh);

    if (bay.kind === 'moon') {
      const isNearMoon = bay.z > -15.0;
      const revealMat = isNearMoon ? moonRevealStoneMat : farMoonRevealMat;
      const revealLiner = new THREE.Mesh(
        new THREE.CylinderGeometry(
          MOON_RADIUS - 0.008,
          MOON_RADIUS - 0.008,
          WALL_HALF_T * 2 + (isNearMoon ? 0.012 : 0.16),
          36,
          1,
          true,
        ),
        revealMat,
      );
      revealLiner.rotation.x = Math.PI / 2;
      revealLiner.position.set(0, MOON_CENTER_Y, isNearMoon ? 0 : -0.05);

      // Crisp sculpted weathered carved-stone moon-window surround with radial masonry bevels matching Target A & B!
      const nearMoonStoneMat = isNearMoon
        ? new THREE.MeshStandardMaterial({
            map: materials.stoneDiff,
            normalMap: materials.stoneNor,
            normalScale: new THREE.Vector2(1.45, 1.45),
            roughnessMap: materials.stoneRough,
            color: 0xb6b8ba,
            emissive: new THREE.Color(0x202224),
            emissiveIntensity: 0.22,
            roughness: 0.9,
            metalness: 0.0,
            envMapIntensity: 0.1,
          })
        : copingMat;
      const stoneRingFront = new THREE.Mesh(
        new THREE.TorusGeometry(
          MOON_RADIUS + (isNearMoon ? 0.046 : 0.04),
          isNearMoon ? 0.044 : 0.038,
          14,
          48,
        ),
        nearMoonStoneMat,
      );
      stoneRingFront.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.012);
      const moonTrimParts: THREE.Mesh[] = [];
      if (isNearMoon) {
        // 12 radial chiseled stone masonry bevel joints around Shot A's foreground oval oculus (merged into 1 draw)
        const jGeo = new THREE.BoxGeometry(0.012, 0.086, 0.042);
        for (let sj = 0; sj < 12; sj++) {
          const sa = (sj * Math.PI * 2) / 12;
          const jBlock = new THREE.Mesh(jGeo, slateWallMat);
          jBlock.position.set(
            Math.cos(sa) * (MOON_RADIUS + 0.046),
            MOON_CENTER_Y + Math.sin(sa) * (MOON_RADIUS + 0.046),
            WALL_HALF_T + 0.036,
          );
          jBlock.rotation.z = sa - Math.PI * 0.5;
          moonTrimParts.push(jBlock);
        }
      }
      const ringFront = new THREE.Mesh(
        new THREE.TorusGeometry(MOON_RADIUS + 0.004, 0.016, 10, 32),
        bronzeMat,
      );
      ringFront.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.014);
      const ringBack = new THREE.Mesh(
        new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.026, 10, 32),
        bronzeMat,
      );
      ringBack.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.01);
      moonTrimParts.push(ringFront, ringBack);

      // Deeply shadowed dark wooden alcove behind the moon window; near bay (z > -15) frames a delicate warm hanging lantern
      const moonBackRoom = new THREE.Mesh(
        new THREE.CylinderGeometry(MOON_RADIUS + 0.04, MOON_RADIUS + 0.04, 1.05, 24, 1, false),
        moonAlcoveMat,
      );
      moonBackRoom.rotation.x = Math.PI / 2;
      moonBackRoom.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.52);

      winGrp.add(revealLiner, stoneRingFront, moonBackRoom);

      if (bay.z > -15.0) {
        // Warm glowing sculpted parchment palace lantern centered inside Shot A's deeply recessed circular stone oculus (soft glowing candle core with warm radial parchment gradient — NEVER a flat rectangle!)
        const moonLanternWarmMat = new THREE.ShaderMaterial({
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vN;
            void main() {
              vUv = uv;
              vN = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vN;
            void main() {
              float vGrad = 1.0 - abs(vUv.y - 0.5) * 2.0;
              float centerGlow = smoothstep(0.0, 0.95, vGrad) * (0.55 + 0.45 * abs(vN.z));
              vec3 col = mix(vec3(0.95, 0.34, 0.04), vec3(1.58, 0.92, 0.22), centerGlow);
              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        });
        const moonLanternCore = new THREE.Mesh(
          new THREE.SphereGeometry(0.155, 14, 12),
          moonLanternWarmMat,
        );
        moonLanternCore.scale.set(0.88, 1.25, 0.88);
        moonLanternCore.position.set(-0.36, MOON_CENTER_Y - 0.01, 0.22);
        winGrp.updateMatrix();
        const moonBounceWorld = new THREE.Vector3(-0.3, MOON_CENTER_Y, 0.28).applyMatrix4(
          winGrp.matrix,
        );
        materials.pointLightPool.register({
          id: 'act1_moon_alcove',
          color: 0xff9630,
          intensity: 3.0,
          distance: 3.6,
          decay: 1.6,
          x: moonBounceWorld.x,
          y: moonBounceWorld.y,
          z: moonBounceWorld.z,
        });
        const moonLanternCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.195, 0.09, 6),
          eaveSoffitMat,
        );
        moonLanternCap.position.set(-0.36, MOON_CENTER_Y + 0.21, 0.22);
        const moonLanternBot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.075, 0.075, 6),
          eaveSoffitMat,
        );
        moonLanternBot.position.set(-0.36, MOON_CENTER_Y - 0.22, 0.22);
        const moonHaloGeo = new THREE.PlaneGeometry(0.92, 0.92);
        const moonHalo = new THREE.Mesh(moonHaloGeo, moonLanternHaloMat);
        moonHalo.position.set(-0.36, MOON_CENTER_Y - 0.01, 0.24);
        const moonHaloCross = new THREE.Mesh(moonHaloGeo, moonLanternHaloMat);
        moonHaloCross.position.set(-0.36, MOON_CENTER_Y - 0.01, 0.24);
        moonHaloCross.rotation.y = Math.PI * 0.5;
        moonTrimParts.push(moonLanternCap, moonLanternBot);
        const mBarGeo = new THREE.BoxGeometry(0.016, 0.37, 0.016);
        for (let ml = 0; ml < 6; ml++) {
          const ma = (ml * Math.PI) / 3;
          const mBar = new THREE.Mesh(mBarGeo, eaveSoffitMat);
          mBar.position.set(
            -0.36 + Math.cos(ma) * 0.148,
            MOON_CENTER_Y - 0.01,
            0.22 + Math.sin(ma) * 0.148,
          );
          moonTrimParts.push(mBar);
        }
        winGrp.add(moonLanternCore, moonHalo, moonHaloCross);
      } else {
        // Deep sculpted warm beveled brass-and-plaster moon-window opening revealing true 45cm wall thickness & sunlit inner reveal depth (ZERO flat brown sticker!)
        const glintRing = new THREE.Mesh(
          new THREE.TorusGeometry(MOON_RADIUS + 0.008, 0.036, 16, 48),
          farMoonGoldGlintMat,
        );
        glintRing.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.014);
        const innerBrassLip = new THREE.Mesh(
          new THREE.CylinderGeometry(MOON_RADIUS - 0.004, MOON_RADIUS - 0.004, 0.48, 36, 1, true),
          farMoonInnerBrassMat,
        );
        innerBrassLip.rotation.x = Math.PI / 2;
        innerBrassLip.position.set(0, MOON_CENTER_Y, WALL_HALF_T - 0.22);
        const deepShadowDisc = new THREE.Mesh(
          new THREE.CircleGeometry(MOON_RADIUS - 0.01, 32),
          farMoonDeepInteriorMat,
        );
        deepShadowDisc.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.18);
        winGrp.add(glintRing, innerBrassLip, deepShadowDisc);
      }
      addMergedByMaterial(winGrp, moonTrimParts);
    }
    act1Group.add(winGrp);
  }

  // Continuous Mitered Chiseled Bluestone Plinth Base (青石勒脚) along the 55m Nine-Bend Red Wall
  (function buildRedWallStonePlinth() {
    const segs = 48;
    const pPos: number[] = [];
    const pUvs: number[] = [];
    const pIdx: number[] = [];
    const capPos: number[] = [];
    const capUvs: number[] = [];
    const capIdx: number[] = [];
    const y0 = -0.14;
    const y1 = 0.44;
    const yCap = 0.49;
    const inOff = -(WALL_HALF_T + 0.08);
    const outOff = WALL_HALF_T + 0.06;
    const capInOff = -(WALL_HALF_T + 0.1);
    const capOutOff = WALL_HALF_T + 0.08;

    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) * 28.0;
      const z = 4.1 - (i / segs) * 55.2;
      const cx = redWallCenterX(z);
      const [nx, nz] = redWallMiterNormal(z);
      pPos.push(
        cx + nx * inOff,
        y0,
        z + nz * inOff,
        cx + nx * inOff,
        y1,
        z + nz * inOff,
        cx + nx * outOff,
        y1,
        z + nz * outOff,
        cx + nx * outOff,
        y0,
        z + nz * outOff,
      );
      pUvs.push(u, 0.0, u, 0.62, u, 1.12, u, 1.74);
      capPos.push(
        cx + nx * capInOff,
        y1,
        z + nz * capInOff,
        cx + nx * capInOff,
        yCap,
        z + nz * capInOff,
        cx + nx * capOutOff,
        yCap,
        z + nz * capOutOff,
        cx + nx * capOutOff,
        y1,
        z + nz * capOutOff,
      );
      capUvs.push(u, 0.0, u, 0.16, u, 0.64, u, 0.8);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (const targetIdx of [pIdx, capIdx]) {
        targetIdx.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
        targetIdx.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
        targetIdx.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
      }
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUvs, 2));
    pGeo.setIndex(pIdx);
    pGeo.computeVertexNormals();
    // Weathered pale-grey chiseled Wudang bluestone dado with mossy mortar depth & dark wet capillary waterline (matches Target A & B!)
    const wetPlinthMat = new THREE.MeshStandardMaterial({
      map: materials.stoneDiff,
      normalMap: materials.stoneNor,
      normalScale: new THREE.Vector2(3.1, 3.1),
      roughnessMap: materials.stoneRough,
      color: 0xc2c6c4,
      emissive: new THREE.Color(0x303536),
      emissiveIntensity: 0.34,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.24,
    });
    wetPlinthMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlinthW;')
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vPlinthW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlinthW;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // Weathered irregular Wudang bluestone ashlar courses with organic mortar depth + capillary damp darkening (never crushed black!)
           float courseY = floor(vPlinthW.y * 4.2);
           float blockZ = vPlinthW.z * 0.78 + mod(courseY, 2.0) * 0.48;
           float jH = smoothstep(0.02, 0.08, abs(fract(vPlinthW.y * 4.2) - 0.5));
           float jV = smoothstep(0.015, 0.06, abs(fract(blockZ) - 0.5));
           float blockHash = fract(sin(floor(blockZ) * 127.1 + courseY * 311.7) * 43758.5453);
           float mortar = mix(0.46, 1.0, jH * jV);
           float wetGrad = 1.0 - smoothstep(0.0, 0.26, vPlinthW.y);
           float mossBand = smoothstep(0.04, 0.16, vPlinthW.y) * (1.0 - smoothstep(0.16, 0.36, vPlinthW.y));
           float topSeamAO = mix(0.68, 1.0, smoothstep(0.0, 0.12, abs(vPlinthW.y - 0.46)));
           diffuseColor.rgb *= mortar * topSeamAO * (0.80 + 0.34 * blockHash);
           diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.46, 0.46), wetGrad);
           diffuseColor.rgb *= mix(vec3(1.0), vec3(0.76, 0.88, 0.70), mossBand * 0.48);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float wetRoughGrad = 1.0 - smoothstep(0.0, 0.26, vPlinthW.y);
           roughnessFactor = mix(roughnessFactor, 0.22, wetRoughGrad * 0.80);`,
        );
    };
    wetPlinthMat.customProgramCacheKey = () => 'wudang_wet_ashlar_plinth_v4';
    const pMesh = new THREE.Mesh(pGeo, wetPlinthMat);
    pMesh.castShadow = true;
    pMesh.receiveShadow = true;
    act1Group.add(pMesh);

    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
    cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
    cGeo.setIndex(capIdx);
    cGeo.computeVertexNormals();
    const cMesh = new THREE.Mesh(cGeo, wetPlinthMat);
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    act1Group.add(cMesh);
  })();

  // Single Continuous Seamless Curved Emerald-Turquoise Glazed Tile Roof Ribbon capping the 55m Nine-Bend Red Wall
  (function buildCurvedNineBendRoof() {
    const segsZ = 220;
    const profPts: readonly (readonly [number, number, number])[] = [
      [-0.96, -0.02, 1.0],
      [-0.78, -0.01, 0.82],
      [-0.56, 0.14, 0.58],
      [-0.3, 0.38, 0.3],
      [0.0, 0.68, 0.0],
      [0.3, 0.38, 0.3],
      [0.56, 0.14, 0.58],
      [0.78, -0.01, 0.82],
      [0.92, -0.02, 1.0],
    ];
    const P = profPts.length;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const ridgePos: number[] = [];
    const ridgeUvs: number[] = [];
    const ridgeIdx: number[] = [];
    const timberPos: number[] = [];
    const timberUvs: number[] = [];
    const timberIdx: number[] = [];
    const timberUvScale = 0.65;
    const timberSideLen = Math.hypot(0.06, 0.24);
    const timberV0 = 0.0;
    const timberV1 = timberSideLen * timberUvScale;
    const timberV2 = (timberSideLen + 1.18) * timberUvScale;
    const timberV3 = (timberSideLen * 2 + 1.18) * timberUvScale;
    let accArc = 0;
    let prevX = redWallCenterX(4.2);
    let prevZ = 4.2;

    const wadangCoords: Array<readonly [number, number, number, number, number, number]> = [];
    const rafterCoords: Array<readonly [number, number, number, number]> = [];
    let lastWadangArc = -1;
    let lastRafterArc = -1;

    for (let i = 0; i <= segsZ; i++) {
      const t = i / segsZ;
      const z = 4.2 - t * 55.4;
      const cx = redWallCenterX(z);
      if (i > 0) accArc += Math.hypot(cx - prevX, z - prevZ);
      prevX = cx;
      prevZ = z;
      const [nx, nz] = redWallMiterNormal(z);
      const uCoord = accArc * 0.24;
      const yaw = Math.atan2(nx, nz);

      for (let j = 0; j < P; j++) {
        const pt = profPts[j];
        if (!pt) continue;
        const [off, dy, vf] = pt;
        pos.push(cx + nx * off, WALL_H - 0.06 + dy, z + nz * off);
        uvs.push(uCoord, vf * 0.48);
      }

      if (accArc - lastWadangArc >= 0.24) {
        lastWadangArc = accArc;
        wadangCoords.push([cx - nx * 0.94, WALL_H - 0.11, z - nz * 0.94, nx, nz, yaw]);
      }
      if (accArc - lastRafterArc >= 0.92) {
        lastRafterArc = accArc;
        rafterCoords.push([cx - nx * 0.56, WALL_H - 0.18, z - nz * 0.56, yaw]);
      }

      const ry = WALL_H + 0.6;
      ridgePos.push(
        cx - nx * 0.085,
        ry,
        z - nz * 0.085,
        cx + nx * 0.085,
        ry,
        z + nz * 0.085,
        cx + nx * 0.072,
        ry + 0.125,
        z + nz * 0.072,
        cx - nx * 0.072,
        ry + 0.125,
        z - nz * 0.072,
      );
      ridgeUvs.push(uCoord, 0.0, uCoord, 0.3, uCoord, 0.6, uCoord, 0.9);
      const ty = WALL_H - 0.1;
      const uTimber = accArc * timberUvScale;
      const tInBotX = cx - nx * 0.58;
      const tInBotZ = z - nz * 0.58;
      const tOutBotX = cx + nx * 0.54;
      const tOutBotZ = z + nz * 0.54;
      const tOutTopX = cx + nx * 0.6;
      const tOutTopZ = z + nz * 0.6;
      const tInTopX = cx - nx * 0.64;
      const tInTopZ = z - nz * 0.64;
      const tBotY = ty - 0.2;
      const tTopY = ty + 0.05;

      // Split inner fascia, soffit bottom, and outer fascia into 3 vertex pairs so each face
      // keeps crisp carpentry normals and distortion-free world-metric wood-grain UVs.
      timberPos.push(
        tInBotX,
        tBotY,
        tInBotZ,
        tInTopX,
        tTopY,
        tInTopZ,
        tInBotX,
        tBotY,
        tInBotZ,
        tOutBotX,
        tBotY,
        tOutBotZ,
        tOutBotX,
        tBotY,
        tOutBotZ,
        tOutTopX,
        tTopY,
        tOutTopZ,
      );
      timberUvs.push(
        uTimber,
        timberV0,
        uTimber,
        timberV1,
        uTimber,
        timberV1,
        uTimber,
        timberV2,
        uTimber,
        timberV2,
        uTimber,
        timberV3,
      );
    }

    for (let i = 0; i < segsZ; i++) {
      for (let j = 0; j < P - 1; j++) {
        const a = i * P + j;
        const b = (i + 1) * P + j;
        const c = (i + 1) * P + (j + 1);
        const d = i * P + (j + 1);
        idx.push(a, d, c, a, c, b);
      }
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      ridgeIdx.push(
        r0 + 0,
        r0 + 3,
        r1 + 3,
        r0 + 0,
        r1 + 3,
        r1 + 0,
        r0 + 3,
        r0 + 2,
        r1 + 2,
        r0 + 3,
        r1 + 2,
        r1 + 3,
        r0 + 2,
        r0 + 1,
        r1 + 1,
        r0 + 2,
        r1 + 1,
        r1 + 2,
      );
      const t0 = i * 6;
      const t1 = (i + 1) * 6;
      timberIdx.push(
        t0 + 0,
        t0 + 1,
        t1 + 1,
        t0 + 0,
        t1 + 1,
        t1 + 0,
        t0 + 2,
        t1 + 2,
        t1 + 3,
        t0 + 2,
        t1 + 3,
        t0 + 3,
        t0 + 5,
        t0 + 4,
        t1 + 4,
        t0 + 5,
        t1 + 4,
        t1 + 5,
      );
    }

    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roofGeo.setIndex(idx);
    roofGeo.computeVertexNormals();
    const roofMesh = new THREE.Mesh(roofGeo, taizipoTileMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    act1Group.add(roofMesh);

    const sofPos = new Float32Array(pos.length);
    for (let k = 0; k < pos.length; k += 3) {
      sofPos[k] = pos[k] ?? 0;
      sofPos[k + 1] = (pos[k + 1] ?? 0) - 0.085;
      sofPos[k + 2] = pos[k + 2] ?? 0;
    }
    const sofIdx: number[] = [];
    for (let k = 0; k < idx.length; k += 3) {
      const i0 = idx[k];
      const i1 = idx[k + 1];
      const i2 = idx[k + 2];
      if (i0 !== undefined && i1 !== undefined && i2 !== undefined) {
        sofIdx.push(i0, i2, i1);
      }
    }
    const sofGeo = new THREE.BufferGeometry();
    sofGeo.setAttribute('position', new THREE.Float32BufferAttribute(sofPos, 3));
    sofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    sofGeo.setIndex(sofIdx);
    sofGeo.computeVertexNormals();
    const sofMesh = new THREE.Mesh(sofGeo, eaveSoffitMat);
    sofMesh.receiveShadow = true;
    act1Group.add(sofMesh);

    const ridgeGeo = new THREE.BufferGeometry();
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgePos, 3));
    ridgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ridgeUvs, 2));
    ridgeGeo.setIndex(ridgeIdx);
    ridgeGeo.computeVertexNormals();
    const ridgeMesh = new THREE.Mesh(ridgeGeo, taizipoTileMat);
    ridgeMesh.castShadow = true;
    act1Group.add(ridgeMesh);

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(timberPos, 3));
    tGeo.setAttribute('uv', new THREE.Float32BufferAttribute(timberUvs, 2));
    tGeo.setIndex(timberIdx);
    tGeo.computeVertexNormals();
    const tMesh = new THREE.Mesh(tGeo, timberMat);
    tMesh.castShadow = true;
    tMesh.receiveShadow = true;
    act1Group.add(tMesh);

    // Dense 24cm sculpted 3D cylindrical glazed barrel-tile ribs (筒瓦) + round eave drip tile-ends (瓦当) aligned exactly up the curved coping slope!
    const eDummy = new THREE.Object3D();
    const instWallWadang = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.12, 10),
      taizipoTileMat,
      wadangCoords.length,
    );
    const instWallRib = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.044, 0.046, 1.06, 8),
      taizipoTileMat,
      wadangCoords.length,
    );
    wadangCoords.forEach(([wx, wy, wz, nx, nz, yaw], k) => {
      eDummy.position.set(wx, wy + 0.02, wz);
      eDummy.rotation.set(0, yaw, Math.PI * 0.5);
      eDummy.scale.set(1, 1, 1);
      eDummy.updateMatrix();
      instWallWadang.setMatrixAt(k, eDummy.matrix);
      // Exact 3D vector alignment from inner eave lip straight up to the center ridge!
      const midX = wx + nx * 0.47;
      const midY = wy + 0.34;
      const midZ = wz + nz * 0.47;
      eDummy.position.set(midX, midY, midZ);
      eDummy.lookAt(wx + nx * 0.94, wy + 0.72, wz + nz * 0.94);
      eDummy.rotateX(Math.PI * 0.5);
      eDummy.scale.set(1, 1, 1);
      eDummy.updateMatrix();
      instWallRib.setMatrixAt(k, eDummy.matrix);
    });
    instWallWadang.instanceMatrix.needsUpdate = true;
    instWallRib.instanceMatrix.needsUpdate = true;
    instWallRib.castShadow = false;
    instWallRib.receiveShadow = true;
    act1Group.add(instWallWadang, instWallRib);

    const instWallBracket = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.16),
      timberMat,
      rafterCoords.length,
    );
    rafterCoords.forEach(([rx, ry, rz, yaw], k) => {
      eDummy.position.set(rx, ry, rz);
      eDummy.rotation.set(0, yaw, 0);
      eDummy.scale.set(1, 1, 1);
      eDummy.updateMatrix();
      instWallBracket.setMatrixAt(k, eDummy.matrix);
    });
    instWallBracket.instanceMatrix.needsUpdate = true;
    instWallBracket.castShadow = false;
    act1Group.add(instWallBracket);

    onMingArchKitReady((kit) => {
      swapGeometrySafe(instWallBracket, kit.dougong);
      rafterCoords.forEach(([rx, ry, rz, yaw], k) => {
        eDummy.position.set(rx, ry - 0.02, rz);
        eDummy.rotation.set(0, yaw + Math.PI * 0.5, 0);
        eDummy.scale.set(0.62, 0.62, 0.62);
        eDummy.updateMatrix();
        instWallBracket.setMatrixAt(k, eDummy.matrix);
      });
      instWallBracket.instanceMatrix.needsUpdate = true;
    });
  })();

  // Sculpted High-Craft Blender Double-Eaved Ming Xieshan Palace Hall (/models/taizipo_upper_hall.glb) rising behind the right Nine-Bend Red Wall in Shot A
  // Genuine hyperbolic concave roof sweep, sagged ridge, soaring upturned flying corners, 3D barrel-tile ribs & wadang, recessed 和玺彩画 + 3-tier sculpted 斗拱 & ceramic dragon chiwen (100% off-screen in Shot B!)
  (function buildRightBackgroundHallRoof() {
    const bgHall = new THREE.Group();
    // Mounted STRICTLY BEHIND the Nine-Bend Red Wall (left wall face at x >= 7.25 vs red wall x ~ 5.8 -> ZERO wall clipping!) elevated +0.60m so ornate polychrome dougong, painted 和玺彩画 & dragon chiwen soar cleanly above the coping!
    bgHall.position.set(12.2, 4.38, -18.5);
    bgHall.rotation.y = Math.PI + 0.02;
    bgHall.scale.setScalar(1.06);
    const attachTilePorcelainSheen = (mat: THREE.MeshPhysicalMaterial, _keyTag: string): void => {
      mat.onBeforeCompile = (shader) => {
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
      mat.customProgramCacheKey = () => 'wudang_roof_porcelain_unified_v7';
    };
    const bgTileMat = glazedTileMat.clone();
    bgTileMat.color.setHex(0x4a98a4);
    bgTileMat.emissive.setHex(0x061b20);
    bgTileMat.emissiveIntensity = 0.11;
    bgTileMat.roughness = 0.11;
    bgTileMat.metalness = 0.12;
    bgTileMat.clearcoat = 1.0;
    bgTileMat.clearcoatRoughness = 0.06;
    bgTileMat.envMapIntensity = 4.3;
    bgTileMat.side = THREE.DoubleSide;
    bgTileMat.shadowSide = THREE.FrontSide;
    attachTilePorcelainSheen(bgTileMat, 'bghall');
    const bgRidgeMat = glazedTileMat.clone();
    bgRidgeMat.color.setHex(0x4f929c);
    bgRidgeMat.emissive.setHex(0x05161a);
    bgRidgeMat.emissiveIntensity = 0.1;
    bgRidgeMat.roughness = 0.14;
    bgRidgeMat.clearcoat = 0.95;
    bgRidgeMat.clearcoatRoughness = 0.08;
    bgRidgeMat.envMapIntensity = 3.6;
    // Warm sunlit red-wall & sky upward bounce keeping Shot A's upper-right palace soffit, rafters & painted wood/jade dougong finely articulated!
    const bgCaihuaMat = new THREE.MeshStandardMaterial({
      map: materials.caihuaTex,
      color: 0x7a9690,
      emissive: new THREE.Color(0x162c2c),
      emissiveIntensity: 0.38,
      roughness: 0.66,
      metalness: 0.06,
      envMapIntensity: 0.3,
    });
    const bgDougongJadeMat = new THREE.MeshStandardMaterial({
      color: 0x32625c,
      emissive: new THREE.Color(0x122624),
      emissiveIntensity: 0.38,
      roughness: 0.64,
      metalness: 0.06,
      envMapIntensity: 0.3,
    });
    const bgSoffitMat = new THREE.MeshStandardMaterial({
      map: materials.woodDiff,
      normalMap: materials.woodNor,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughnessMap: materials.woodRough,
      color: 0x7e523a,
      emissive: new THREE.Color(0x321e12),
      emissiveIntensity: 0.58,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.3,
    });
    const bgRafterMat = new THREE.MeshStandardMaterial({
      map: materials.woodDiff,
      normalMap: materials.woodNor,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughnessMap: materials.woodRough,
      color: 0xb07c58,
      emissive: new THREE.Color(0x462a16),
      emissiveIntensity: 0.72,
      roughness: 0.68,
      metalness: 0.0,
      envMapIntensity: 0.38,
    });
    // ZERO close-range PointLights on bgHall corners (eliminates the bright greenish-white specular/bloom light-leak spot on the upturned corner eave!)

    if (typeof window !== 'undefined') {
      const hallLoader = createWudangGltfLoader();
      hallLoader.load('/models/taizipo_upper_hall.glb', (gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if (!('isMesh' in obj) || !(obj as THREE.Mesh).isMesh) return;
          const mObj = obj as THREE.Mesh;
          mObj.castShadow = false;
          mObj.receiveShadow = true;
          const orig = Array.isArray(mObj.material) ? mObj.material : [mObj.material];
          const mapped = orig.map((mat) => {
            const mn = mat?.name ?? '';
            if (mn.includes('PeacockTile')) return bgTileMat;
            if (mn.includes('RidgeGlaze')) return bgRidgeMat;
            if (mn.includes('HexiCaihua')) return bgCaihuaMat;
            if (mn.includes('Dougong')) return bgDougongJadeMat;
            if (mn.includes('AntiqueGold')) return bgRafterMat;
            return bgSoffitMat;
          });
          mObj.material = Array.isArray(mObj.material) ? mapped : (mapped[0] ?? bgTileMat);
        });
        bgHall.add(model);
        notifySanctuaryWarmup(model);
      });
    }
    act1Group.add(bgHall);
  })();

  // Left chiseled bluestone walkway + OPEN-AIR MING IMPERIAL COLONNADE
  const walkL1 = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.34, 57.0), stoneMat);
  walkL1.position.set(-5.04, -0.02, -21.8);
  walkL1.receiveShadow = true;
  act1Group.add(walkL1);
  // Weathered bluestone canal curb (slateWallMat with wet capillary waterline darkening)
  const curbL1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 57.0), slateWallMat);
  curbL1.position.set(-3.84, 0.08, -21.8);
  curbL1.receiveShadow = true;
  curbL1.castShadow = false;
  act1Group.add(curbL1);
  // Sculpted Openwork Ming Stone Balustrade (透雕石栏杆 — true 3D open-air gaps between carved balusters so golden morning sunlight shafts slice directly across the left granite walkway!)
  const parapetBaseL1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 55.2), slateWallMat);
  parapetBaseL1.position.set(-6.12, 0.16, -21.8);
  parapetBaseL1.castShadow = true;
  parapetBaseL1.receiveShadow = true;
  act1Group.add(parapetBaseL1);
  const railCapL1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 55.0), copingMat);
  railCapL1.position.set(-6.12, 0.68, -21.8);
  railCapL1.castShadow = true;
  railCapL1.receiveShadow = true;
  act1Group.add(railCapL1);

  const colZList: number[] = [];
  const lanternZList: number[] = [];
  const balPostZList: number[] = [];
  const balPanelZList: number[] = [];
  for (let z = 1.0; z >= -47.0; z -= 6.8) {
    colZList.push(z);
    if (z - 3.4 >= -48.0) lanternZList.push(z - 3.4);
    for (let sub = 1; sub <= 2; sub++) {
      const bz = z - (6.8 * sub) / 3;
      if (bz >= -48.0) balPostZList.push(bz);
    }
    for (let p = 0; p < 3; p++) {
      const pz = z - (6.8 * (p + 0.5)) / 3;
      if (pz >= -48.0) balPanelZList.push(pz);
    }
  }
  const instPlinthSquare = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.62, 0.16, 0.62),
    slateWallMat,
    colZList.length,
  );
  // Fuller sculpted carved Ming stone drum column base (鼓形柱础)
  const instPlinth = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.25, 0.33, 0.32, 18),
    copingMat,
    colZList.length,
  );
  const instDrumRim = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.28, 0.058, 10, 20),
    copingMat,
    colZList.length,
  );
  const instPillar = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.145, 0.16, 3.3, 16),
    redPillarMat,
    colZList.length,
  );
  const instCollar = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.08, 14),
    bronzeMat,
    colZList.length,
  );
  instPlinthSquare.castShadow = false;
  instPlinthSquare.receiveShadow = true;
  instPlinth.castShadow = false;
  instPlinth.receiveShadow = true;
  instDrumRim.castShadow = false;
  instDrumRim.receiveShadow = true;
  instPillar.castShadow = true;
  instPillar.receiveShadow = true;

  const colDummy = new THREE.Object3D();
  colZList.forEach((z, idx) => {
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    colDummy.position.set(-6.05, 0.22, z);
    colDummy.updateMatrix();
    instPlinthSquare.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-6.05, 0.42, z);
    colDummy.updateMatrix();
    instPlinth.setMatrixAt(idx, colDummy.matrix);
    colDummy.rotation.set(Math.PI * 0.5, 0, 0);
    colDummy.position.set(-6.05, 0.4, z);
    colDummy.updateMatrix();
    instDrumRim.setMatrixAt(idx, colDummy.matrix);
    colDummy.rotation.set(0, 0, 0);
    colDummy.position.set(-6.05, 2.24, z);
    colDummy.updateMatrix();
    instPillar.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-6.05, 3.92, z);
    colDummy.updateMatrix();
    instCollar.setMatrixAt(idx, colDummy.matrix);
  });
  instPlinthSquare.instanceMatrix.needsUpdate = true;
  instPlinth.instanceMatrix.needsUpdate = true;
  instDrumRim.instanceMatrix.needsUpdate = true;
  instPillar.instanceMatrix.needsUpdate = true;
  instCollar.instanceMatrix.needsUpdate = true;
  act1Group.add(instPlinthSquare, instPlinth, instDrumRim, instPillar, instCollar);

  // Chiseled neutral cool-grey Ming Wudang granite balustrade panels (sunlit cool limestone relief in Shot A, crisp balanced stone in Shot B)
  const carvedParapetMat = new THREE.MeshStandardMaterial({
    map: materials.balustradeDiff,
    normalMap: materials.balustradeNor,
    normalScale: new THREE.Vector2(2.4, 2.4),
    roughnessMap: materials.stoneRough,
    color: 0x8c9598,
    emissive: new THREE.Color(0x161a1c),
    emissiveIntensity: 0.22,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  // Spaced vertical carved Ming openwork stone balusters (透雕石栏杆 — true pierced sunlight slots matching walkway sunlight-bar shader!)
  const balusterOffsets = [-0.66, -0.24, 0.24, 0.66] as const;
  const instBalPanel = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.39, 0.12),
    carvedParapetMat,
    balPanelZList.length * balusterOffsets.length,
  );
  const instBalCarve = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.055, 2.02),
    copingMat,
    balPanelZList.length,
  );
  const instBalInner = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.055, 2.02),
    copingMat,
    balPanelZList.length,
  );
  instBalPanel.castShadow = true;
  instBalPanel.receiveShadow = true;
  instBalCarve.receiveShadow = true;
  instBalInner.receiveShadow = true;
  balPanelZList.forEach((pz, idx) => {
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    balusterOffsets.forEach((dz, bi) => {
      colDummy.position.set(-6.12, 0.43, pz + dz);
      colDummy.updateMatrix();
      instBalPanel.setMatrixAt(idx * balusterOffsets.length + bi, colDummy.matrix);
    });
    colDummy.position.set(-6.12, 0.63, pz);
    colDummy.updateMatrix();
    instBalCarve.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-6.12, 0.23, pz);
    colDummy.updateMatrix();
    instBalInner.setMatrixAt(idx, colDummy.matrix);
  });
  instBalPanel.instanceMatrix.needsUpdate = true;
  instBalCarve.instanceMatrix.needsUpdate = true;
  instBalInner.instanceMatrix.needsUpdate = true;
  act1Group.add(instBalPanel, instBalCarve, instBalInner);

  const instMidPost = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 0.82, 0.32),
    copingMat,
    balPostZList.length,
  );
  // Muted dark patinated antique-bronze / weathered stone lotus post finials (harmonizing with both Target A stone & Target B dark bronze — ZERO neon yellow!)
  const weatheredFinialMat = new THREE.MeshStandardMaterial({
    color: 0x6c5c40,
    emissive: new THREE.Color(0x0b0804),
    emissiveIntensity: 0.03,
    roughness: 0.38,
    metalness: 0.64,
    envMapIntensity: 0.82,
  });
  const instLotusBud = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.08, 12, 10),
    weatheredFinialMat,
    balPostZList.length,
  );
  instMidPost.castShadow = true;
  instMidPost.receiveShadow = true;
  balPostZList.forEach((mz, idx) => {
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    colDummy.position.set(-6.12, 0.56, mz);
    colDummy.updateMatrix();
    instMidPost.setMatrixAt(idx, colDummy.matrix);
    colDummy.scale.set(1, 1.32, 1);
    colDummy.position.set(-6.12, 1.02, mz);
    colDummy.updateMatrix();
    instLotusBud.setMatrixAt(idx, colDummy.matrix);
  });
  instMidPost.instanceMatrix.needsUpdate = true;
  instLotusBud.instanceMatrix.needsUpdate = true;
  act1Group.add(instMidPost, instLotusBud);

  // Carved Ming lintel fascia (额枋) + light-tight outer eave fascia drop completely blocking low 15-deg sun leak onto inner purlins/rafters (ZERO LED glow strip!)
  const colFrieze = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.82, 51.6), eaveSoffitMat);
  colFrieze.position.set(-6.05, 4.16, -23.0);
  colFrieze.castShadow = true;
  colFrieze.receiveShadow = true;
  act1Group.add(colFrieze);
  const colOuterBlocker = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 51.8), eaveSoffitMat);
  colOuterBlocker.position.set(-7.04, 4.18, -23.0);
  colOuterBlocker.castShadow = true;
  act1Group.add(colOuterBlocker);
  const colLowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 51.4), timberMat);
  colLowerRail.position.set(-6.05, 3.78, -23.0);
  colLowerRail.castShadow = true;
  colLowerRail.receiveShadow = true;
  act1Group.add(colLowerRail);

  // Authentic sculpted carved openwork Ming cloud-scroll spandrel brackets (透雕雀替 — pierced cloud-scroll cutouts letting morning sky glimmer through!)
  const quetiShape = new THREE.Shape();
  quetiShape.moveTo(0.0, 0.0);
  quetiShape.lineTo(0.96, 0.0);
  quetiShape.bezierCurveTo(0.88, -0.14, 0.74, -0.22, 0.58, -0.24);
  quetiShape.bezierCurveTo(0.44, -0.26, 0.32, -0.35, 0.26, -0.5);
  quetiShape.bezierCurveTo(0.18, -0.6, 0.08, -0.64, 0.0, -0.64);
  quetiShape.closePath();
  // Carved openwork scroll apertures (镂空雕花)
  const qHole1 = new THREE.Path();
  qHole1.absellipse(0.16, -0.2, 0.085, 0.095, 0, Math.PI * 2, false, 0);
  const qHole2 = new THREE.Path();
  qHole2.absellipse(0.46, -0.12, 0.13, 0.062, 0, Math.PI * 2, false, 0);
  quetiShape.holes.push(qHole1, qHole2);
  const quetiScrollGeo = new THREE.ExtrudeGeometry(quetiShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
  });
  quetiScrollGeo.translate(0, 0, -0.07);
  // Rotate so shape extends along +Z (colonnade axis) with thickness along X
  quetiScrollGeo.rotateY(-Math.PI * 0.5);
  const instQueti = new THREE.InstancedMesh(quetiScrollGeo, timberMat, colZList.length * 2);
  const instTieBeam = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.18, 0.14, 0.14),
    timberMat,
    colZList.length,
  );
  colZList.forEach((z, idx) => {
    for (let s = 0; s < 2; s++) {
      const sign = s === 0 ? -1 : 1;
      colDummy.position.set(-6.04, 3.76, z + sign * 0.14);
      colDummy.rotation.set(0, sign > 0 ? 0 : Math.PI, 0);
      colDummy.scale.set(1, 1, 1);
      colDummy.updateMatrix();
      instQueti.setMatrixAt(idx * 2 + s, colDummy.matrix);
    }
    colDummy.position.set(-5.48, 4.38, z);
    colDummy.rotation.set(0, 0, -0.16);
    colDummy.scale.set(1, 1, 1);
    colDummy.updateMatrix();
    instTieBeam.setMatrixAt(idx, colDummy.matrix);
  });
  instQueti.instanceMatrix.needsUpdate = true;
  instQueti.castShadow = false;
  instTieBeam.instanceMatrix.needsUpdate = true;
  act1Group.add(instQueti, instTieBeam);

  const colDougongZList: number[] = [];
  for (let z = 1.6; z >= -48.0; z -= 1.36) colDougongZList.push(z);
  const instColDougong = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.2, 0.22),
    timberMat,
    colDougongZList.length,
  );
  colDougongZList.forEach((dz, idx) => {
    colDummy.position.set(-5.68, 4.32, dz);
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    colDummy.updateMatrix();
    instColDougong.setMatrixAt(idx, colDummy.matrix);
  });
  instColDougong.instanceMatrix.needsUpdate = true;
  instColDougong.castShadow = false;
  act1Group.add(instColDougong);

  // Light-tight wider roof shadow deck completely sealing direct morning sunlight off inner colonnade purlins & rafters (100% eliminates the continuous glowing orange strip along the eaves!)
  const colShadowBlanket = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.16, 52.4), eaveSoffitMat);
  colShadowBlanket.position.set(-5.85, 4.92, -23.0);
  colShadowBlanket.rotation.z = -0.3;
  colShadowBlanket.castShadow = true;
  const colInnerBaffle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 52.0), eaveSoffitMat);
  colInnerBaffle.position.set(-4.52, 4.44, -23.0);
  colInnerBaffle.castShadow = true;
  act1Group.add(colShadowBlanket, colInnerBaffle);

  const colInnerPurlin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 51.6), timberMat);
  colInnerPurlin.position.set(-5.42, 4.2, -23.0);
  colInnerPurlin.castShadow = false;
  colInnerPurlin.receiveShadow = true;
  const colOuterPurlin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 51.6), timberMat);
  colOuterPurlin.position.set(-4.84, 4.02, -23.0);
  colOuterPurlin.castShadow = false;
  colOuterPurlin.receiveShadow = true;
  act1Group.add(colInnerPurlin, colOuterPurlin);

  // Dense proud carved timber rafters contrasting crisply against the recessed dark walnut eave soffit!
  const colRafterCount = 136;
  const instColRafter = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.62, 0.105, 0.088),
    timberMat,
    colRafterCount,
  );
  instColRafter.castShadow = false;
  instColRafter.receiveShadow = true;
  for (let i = 0; i < colRafterCount; i++) {
    const rz = 2.4 - (i / (colRafterCount - 1)) * 50.8;
    colDummy.position.set(-5.32, 4.16, rz);
    colDummy.rotation.set(0, 0, -0.32);
    colDummy.scale.set(1, 1, 1);
    colDummy.updateMatrix();
    instColRafter.setMatrixAt(i, colDummy.matrix);
  }
  instColRafter.instanceMatrix.needsUpdate = true;
  act1Group.add(instColRafter);

  // Warm amber-gold hexagonal Ming palace lanterns (宫灯) with glowing parchment gradient, rich dark burgundy tassels & soft localized warm pools onto shadowed walnut rafters!
  const colLanternFrameMat = new THREE.MeshStandardMaterial({
    color: 0x26150c,
    roughness: 0.56,
    metalness: 0.28,
  });
  const colLanternGlowMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 mvPosition = vec4(position, 1.0);
        vec3 transformedNormal = normal;
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          transformedNormal = mat3(instanceMatrix) * transformedNormal;
        #endif
        vN = normalize(normalMatrix * transformedNormal);
        gl_Position = projectionMatrix * modelViewMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      void main() {
        // Warm translucent parchment lantern gradient with glowing honey-gold core fading softly to amber edges (ZERO flat pale-yellow panels!)
        float vGrad = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float hGrad = 1.0 - abs(fract(vUv.x * 6.0) - 0.5) * 1.45;
        float coreMask = smoothstep(0.08, 0.96, vGrad) * clamp(hGrad, 0.26, 1.0) * (0.50 + 0.50 * abs(vN.z));
        vec3 col = mix(vec3(0.84, 0.36, 0.06), vec3(2.15, 1.56, 0.70), coreMask * coreMask);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const colLanternFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd274 });
  const lanternHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        // Tight localized warm amber lantern halation (preserves deep shadowed dark mahogany rafters between lanterns!)
        float g = exp(-r2 * 2.35) * (1.0 - smoothstep(0.08, 1.0, r2));
        gl_FragColor = vec4(vec3(1.0, 0.64, 0.22), g * 0.30);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Warm amber palace-lantern pools lifting dark colonnade rafters into readable warm mid-tones without orange flood!
  for (let li = 0; li < lanternZList.length; li++) {
    const lz = lanternZList[li]!;
    materials.pointLightPool.register({
      id: `act1_col_bounce_${li}`,
      color: 0xffaa48,
      intensity: 3.25,
      distance: 6.4,
      decay: 1.65,
      x: -5.52,
      y: 3.46,
      z: lz,
    });
  }

  // Hoisted shared tassel material + merged static colonnade lantern fixtures (77 draws -> 5 draws!)
  const colLanternTasselMat = new THREE.MeshStandardMaterial({
    color: 0x6c1410,
    emissive: new THREE.Color(0x280604),
    emissiveIntensity: 0.28,
    roughness: 0.82,
  });
  const colLanternStaticParts: THREE.Mesh[] = [];
  const colLanternFallbackParts: THREE.Mesh[] = [];
  const colLanternFallbackGroup = new THREE.Group();
  const rodGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.86, 6);
  const tasselGeo = new THREE.CylinderGeometry(0.02, 0.04, 0.36, 6);
  const fbCapGeo = new THREE.CylinderGeometry(0.15, 0.34, 0.15, 6);
  const fbCoreGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.56, 6);
  const fbBotGeo = new THREE.CylinderGeometry(0.28, 0.15, 0.12, 6);
  const flameGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const haloGeo = new THREE.PlaneGeometry(1.64, 1.64);
  const barGeo = new THREE.BoxGeometry(0.011, 0.56, 0.011);

  for (const lz of lanternZList) {
    const lx = -5.58;
    const ly = 3.32;
    const rod = new THREE.Mesh(rodGeo, bronzeMat);
    rod.position.set(lx, ly + 0.64, lz);
    const tassel = new THREE.Mesh(tasselGeo, colLanternTasselMat);
    tassel.position.set(lx, ly - 0.48, lz);
    const halo1 = new THREE.Mesh(haloGeo, lanternHaloMat);
    halo1.position.set(lx, ly, lz);
    const halo2 = new THREE.Mesh(haloGeo, lanternHaloMat);
    halo2.position.set(lx, ly, lz);
    halo2.rotation.y = Math.PI * 0.5;
    colLanternStaticParts.push(rod, tassel, halo1, halo2);

    // Rich honey-amber inner candle core & fallback lattice muntin bars belong inside colLanternFallbackParts so hiding fallback on GLB load leaves zero clipping bars!
    const innerFlame = new THREE.Mesh(flameGeo, colLanternFlameMat);
    innerFlame.position.set(lx, ly, lz);
    colLanternFallbackParts.push(innerFlame);
    for (let m = 0; m < 6; m++) {
      const ang = (m * Math.PI) / 3;
      const bar = new THREE.Mesh(barGeo, colLanternFrameMat);
      bar.position.set(lx + Math.cos(ang) * 0.24, ly, lz + Math.sin(ang) * 0.24);
      colLanternFallbackParts.push(bar);
    }

    const cap = new THREE.Mesh(fbCapGeo, colLanternFrameMat);
    cap.position.set(lx, ly + 0.32, lz);
    const core = new THREE.Mesh(fbCoreGeo, colLanternGlowMat);
    core.position.set(lx, ly, lz);
    const bot = new THREE.Mesh(fbBotGeo, colLanternFrameMat);
    bot.position.set(lx, ly - 0.3, lz);
    colLanternFallbackParts.push(cap, core, bot);
  }
  addMergedByMaterial(act1Group, colLanternStaticParts);
  addMergedByMaterial(colLanternFallbackGroup, colLanternFallbackParts);
  act1Group.add(colLanternFallbackGroup);

  // Upgrade Act 1 balustrade finials, colonnade dougong & palace lanterns in-place via shared GLB kit
  onMingArchKitReady((kit) => {
    swapGeometrySafe(instLotusBud, kit.lotusFinial);
    balPostZList.forEach((mz, idx) => {
      // Seat lotus finial cleanly onto instMidPost top (y = 0.970, eliminating 2cm air gap)
      colDummy.position.set(-6.12, 0.968, mz);
      colDummy.rotation.set(0, 0, 0);
      colDummy.scale.set(0.84, 0.84, 0.84);
      colDummy.updateMatrix();
      instLotusBud.setMatrixAt(idx, colDummy.matrix);
    });
    instLotusBud.instanceMatrix.needsUpdate = true;

    swapGeometrySafe(instColDougong, kit.dougong);
    colDougongZList.forEach((dz, idx) => {
      colDummy.position.set(-5.76, 4.38, dz);
      colDummy.rotation.set(0, Math.PI * 0.5, 0);
      colDummy.scale.set(0.62, 0.64, 0.64);
      colDummy.updateMatrix();
      instColDougong.setMatrixAt(idx, colDummy.matrix);
    });
    instColDougong.instanceMatrix.needsUpdate = true;

    colLanternFallbackGroup.visible = false;
    colLanternFallbackGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    const instLanternFrame = new THREE.InstancedMesh(
      kit.palaceLanternFrame,
      colLanternFrameMat,
      lanternZList.length,
    );
    const instLanternCore = new THREE.InstancedMesh(
      kit.palaceLanternCore,
      colLanternGlowMat,
      lanternZList.length,
    );
    lanternZList.forEach((lz, idx) => {
      colDummy.position.set(-5.58, 3.32, lz);
      colDummy.rotation.set(0, 0, 0);
      colDummy.scale.setScalar(1.46);
      colDummy.updateMatrix();
      instLanternFrame.setMatrixAt(idx, colDummy.matrix);
      instLanternCore.setMatrixAt(idx, colDummy.matrix);
    });
    instLanternFrame.instanceMatrix.needsUpdate = true;
    instLanternCore.instanceMatrix.needsUpdate = true;
    act1Group.add(instLanternFrame, instLanternCore);
  });

  const colBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 51.6), eaveSoffitMat);
  colBeam.position.set(-6.05, 4.46, -23.0);
  colBeam.castShadow = false;
  act1Group.add(colBeam);

  const colEaveIn = new THREE.Mesh(
    makeMingCurvedEaveGeo(51.8, 1.78, 0.68, 0.095, 0.11, 1),
    taizipoEaveMats,
  );
  colEaveIn.position.set(-6.22, 4.5, -23.0);
  colEaveIn.castShadow = true;
  colEaveIn.receiveShadow = true;
  act1Group.add(colEaveIn);
  const colEaveOut = new THREE.Mesh(
    makeMingCurvedEaveGeo(51.8, 0.96, 0.68, 0.065, 0.095, -1),
    taizipoEaveMats,
  );
  colEaveOut.position.set(-6.22, 4.5, -23.0);
  colEaveOut.castShadow = true;
  act1Group.add(colEaveOut);
  const colRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 51.9), taizipoTileMat);
  colRidgeGold.position.set(-6.22, 5.22, -23.0);
  act1Group.add(colRidgeGold);

  // Dense crisp cylindrical glazed eave drip tile-ends (瓦当) & visible turquoise glazed eave fascia along the left colonnade inner eave edge
  const colWadangCount = 216;
  const instColWadang = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.074, 0.074, 0.18, 10),
    taizipoTileMat,
    colWadangCount,
  );
  for (let i = 0; i < colWadangCount; i++) {
    const wz = 2.6 - (i / (colWadangCount - 1)) * 51.2;
    colDummy.position.set(-4.38, 4.49, wz);
    colDummy.rotation.set(0, 0, Math.PI * 0.5);
    colDummy.scale.set(1, 1, 1);
    colDummy.updateMatrix();
    instColWadang.setMatrixAt(i, colDummy.matrix);
  }
  instColWadang.instanceMatrix.needsUpdate = true;
  const colGlazedFasciaLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.09, 51.6),
    taizipoTileMat,
  );
  colGlazedFasciaLip.position.set(-4.46, 4.55, -23.0);
  act1Group.add(instColWadang, colGlazedFasciaLip);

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

  const skylightCloudMat: SkylightCloudUniformContainer = {
    uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 } },
  };
  const zixiaoCloudCanopy = null;

  const sunbeamUniforms: SunbeamUniforms = {
    uTime: { value: 0 },
    uMorningMix: { value: 0 },
  };
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: sunbeamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uMorningMix;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float face = pow(max(abs(dot(normalize(vN), V)), 0.0001), 0.70);
        float horiz = sin(vUv.x * 3.14159);
        horiz = horiz * horiz;
        float vert = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.64, 1.0, vUv.y));
        float rays = 0.38 + 0.62 * pow(max(sin(vUv.x * 9.5 + uTime * 0.10) * sin(vUv.x * 9.5 + uTime * 0.10), 0.0001), 1.6);
        float distBeamGate = vW.z > -60.0 ? smoothstep(-13.2, -5.2, cameraPosition.z) : 1.0;
        float alpha = horiz * vert * face * rays * mix(0.24, 0.05, uMorningMix) * distBeamGate;
        vec3 col = mix(vec3(1.18, 0.94, 0.56), vec3(1.00, 0.94, 0.80), uMorningMix);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<SunbeamUniforms>;

  // Delicate diagonal golden morning crepuscular shafts slanting from the left corridor exit across Shot A's lower steps & far water (Act 2 legacy vertical white columns removed cleanly — Act 2 now renders its own directional upper-left sunbeams in zixiao-diorama.ts!)
  const beamConfigs: readonly SunbeamConfig[] = [
    { pos: [-7.8, 2.9, -20.0], rot: [0.0, 0.36, -0.66], size: [7.4, 6.8] },
    { pos: [-6.8, 2.8, -32.5], rot: [0.0, 0.28, -0.64], size: [6.8, 6.2] },
    { pos: [-2.8, 2.2, -46.8], rot: [0.0, 0.14, -0.78], size: [7.2, 4.4] },
    { pos: [-1.4, 2.4, -49.5], rot: [0.0, 0.08, -0.74], size: [6.6, 4.2] },
  ];
  const sunbeamMeshes: THREE.Mesh[] = [];
  for (const bc of beamConfigs) {
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(bc.size[0], bc.size[1]), sunbeamMat);
    bm.position.set(bc.pos[0], bc.pos[1], bc.pos[2]);
    bm.rotation.set(bc.rot[0], bc.rot[1], bc.rot[2]);
    sunbeamMeshes.push(bm);
  }
  const sunbeamGroup = new THREE.Group();
  addMergedByMaterial(sunbeamGroup, sunbeamMeshes, {
    castShadow: false,
    receiveShadow: false,
  });
  act1Group.add(sunbeamGroup);

  // Freeze all static Terrace 1-2 meshes (zero per-frame matrix compose/multiply overhead!)
  freezeStaticSubtree(act1Group);
  freezeStaticSubtree(bridgeGroup);
  freezeStaticSubtree(gatehouseGroup);
  freezeStaticSubtree(shotAVaultGroup);

  let lastStepsReduced = false;
  function updateFloatingSteps(t: number, prefersReduced = false): void {
    if (prefersReduced && lastStepsReduced) return;
    lastStepsReduced = prefersReduced;
    writeFloatingStepMatrices(t, prefersReduced);
  }

  function updateVisibility(camZ: number, inspectKind: string | null = null): void {
    act1Group.visible = camZ > -72.0 || inspectKind === 'window' || inspectKind === 'artifact';
    bridgeGroup.visible = camZ > -72.0;
    gatehouseGroup.visible = camZ > -104.0;
    shotAVaultGroup.visible = camZ > -12.5;
    // Shader alpha fades strictly to 0 past camZ <= -13.2; skip transparent draws completely!
    const showShotAFx = camZ > -13.5;
    stairBaseMistGroup.visible = showShotAFx;
    sunbeamGroup.visible = showShotAFx;
  }

  return {
    act1Group,
    bridgeGroup,
    gatehouseGroup,
    floatingSteps,
    underCloudMat,
    underClouds,
    taijiArrayMat,
    taijiBridgeArray,
    archHaloMesh,
    cascadeMat,
    archPortalMat,
    archPortalMesh,
    skylightCloudMat,
    zixiaoCloudCanopy,
    sunbeamMat,
    beamConfigs,
    updateFloatingSteps,
    updateVisibility,
  };
}
