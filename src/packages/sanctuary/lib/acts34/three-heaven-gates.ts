import * as THREE from 'three';
import {
  TERRACE3_Y as DEFAULT_TERRACE3_Y,
  TERRACE4_Y as DEFAULT_TERRACE4_Y,
  type SummitDawnState,
} from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import type { Acts34HelpersPort, Acts34SharedCraft } from './shared-craft';

/**
 * acts34/three-heaven-gates.ts — Three-Heaven-Gates Monolithic Portals (一二三天门),
 * True 3-Arch Telescopic Depth (Shadowed Foreground Proscenium -> Midground Nested Stone Arch
 * with Side Lanterns -> Distant Sunlit Double-Eave Ming Xieshan Santianmen),
 * Non-Repeating Weathered Bluestone Steps, Ornate Palace Lanterns, Weathered Vermilion Doors,
 * Wispy Translucent Morning Mist & Dramatic Upper-Left Volumetric Golden God-Rays!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface BuildThreeHeavenGatesOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly helpers?: Acts34HelpersPort;
  readonly TERRACE3_Y?: number;
  readonly TERRACE4_Y?: number;
}

export interface ThreeHeavenGatesUpdateOptions {
  readonly mistGateMix?: number;
  readonly summitMix?: number;
  readonly dawn?: Pick<SummitDawnState, 'cloudRimMix' | 'ridgeGlintMix'> | null;
  readonly reducedMotion?: boolean;
  readonly lowTier?: boolean;
}

export interface ThreeHeavenGatesController {
  readonly STAIR3_Z0: number;
  readonly STAIR3_Z1: number;
  setFarHidden(): void;
  update(t: number, camZ: number, options?: ThreeHeavenGatesUpdateOptions): void;
}

interface GateVeilSpec {
  readonly cz: number;
  readonly cy: number;
  readonly cw: number;
  readonly ch: number;
  readonly texIdx: number;
  readonly baseX: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly density: number;
  readonly warm: number;
  readonly ceilingY?: number;
  readonly flank?: boolean;
}

interface GateMistCurtain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly z: number;
  readonly baseX: number;
  readonly baseY: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly baseDensity: number;
  readonly baseWarm: number;
}

interface XieshanRoofSlot {
  readonly parent: THREE.Object3D;
  readonly fallbackGroup: THREE.Group;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly rise: number;
}

export function buildThreeHeavenGates({
  root,
  shared,
  TERRACE3_Y = DEFAULT_TERRACE3_Y,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
}: BuildThreeHeavenGatesOptions): ThreeHeavenGatesController {
  const {
    slateWallMat,
    darkBronzeMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3WarmSoffitMat,
    act3AntiqueBronzeMat,
    act3IronMat,
    act3DoorBronzeMat,
    act3DoorWoodMat,
    act3WarmLanternCoreMat,
    act3CaihuaMat,
    puffTexs,
    photoFallbackTex,
    registerPuffUniform,
    onMingXieshanRoofReady,
    addMergedKarstCrags,
    makePlaqueMaterial,
    buildMinimalLantern,
  } = shared;
  const woodMat = act3WarmSoffitMat;

  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;

  /* --------------------------------------------------------------------------
     3A. GROUNDED WATERFRONT QUAY THRESHOLD + SYMMETRIC WEATHERED WING-WALLS (z = -162)
     -------------------------------------------------------------------------- */
  const quayCastRecv: THREE.Mesh[] = [];
  const quayRecv: THREE.Mesh[] = [];
  const quayNoShadow: THREE.Mesh[] = [];
  const pushQuayBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    opts?: { readonly castShadow?: boolean; readonly receiveShadow?: boolean },
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (opts?.castShadow) quayCastRecv.push(m);
    else if (opts?.receiveShadow) quayRecv.push(m);
    else quayNoShadow.push(m);
  };

  pushQuayBox(12.16, 0.3, 3.24, act3AshlarMat, 0.4, TERRACE3_Y + 0.01, STAIR3_Z0 - 1.55, {
    receiveShadow: true,
  });
  pushQuayBox(12.26, 5.4, 3.3, act3DarkAshlarMat, 0.4, TERRACE3_Y - 2.84, STAIR3_Z0 - 1.55);
  pushQuayBox(6.4, 0.24, 0.64, act3VoussoirMat, 0.0, TERRACE3_Y + 0.02, STAIR3_Z0 + 0.16, {
    receiveShadow: true,
  });

  // Grounded dressed stone end-piers terminating left cliff parapet & right gallery wall at z = -162.0
  pushQuayBox(0.38, 0.92, 0.38, act3AshlarMat, -5.5, TERRACE3_Y + 0.48, STAIR3_Z0 - 0.06, {
    castShadow: true,
    receiveShadow: true,
  });
  pushQuayBox(0.44, 0.08, 0.44, act3VoussoirMat, -5.5, TERRACE3_Y + 0.97, STAIR3_Z0 - 0.06);
  pushQuayBox(0.84, 5.32, 0.36, act3AshlarMat, 6.08, TERRACE3_Y + 2.66, STAIR3_Z0 - 0.06, {
    castShadow: true,
    receiveShadow: true,
  });

  for (const sd of [-1, 1] as const) {
    const outerSpanW = sd < 0 ? 0.92 : 0.98;
    const outerMidX = sd < 0 ? -5.2 : 5.25;

    pushQuayBox(outerSpanW, 0.92, 0.44, act3AshlarMat, outerMidX, TERRACE3_Y + 0.56, -163.96, {
      receiveShadow: true,
    });
    pushQuayBox(
      outerSpanW + 0.1,
      0.1,
      0.52,
      act3VoussoirMat,
      outerMidX,
      TERRACE3_Y + 1.06,
      -163.96,
    );

    pushQuayBox(0.82, 1.66, 0.56, act3AshlarMat, sd * 4.44, TERRACE3_Y + 0.92, -163.98, {
      castShadow: true,
      receiveShadow: true,
    });
    pushQuayBox(0.52, 1.06, 0.06, act3CrimsonWallMat, sd * 4.44, TERRACE3_Y + 0.94, -163.68);
    pushQuayBox(0.96, 0.14, 0.72, act3PeacockTileMat, sd * 4.44, TERRACE3_Y + 1.82, -163.98);
    pushQuayBox(0.88, 0.05, 0.62, act3DarkAshlarMat, sd * 4.44, TERRACE3_Y + 1.72, -163.98);

    const curbLen = sd < 0 ? 1.56 : 1.48;
    const curbX = sd < 0 ? -5.5 : 5.52;
    const curbZ = -162.99;
    pushQuayBox(0.26, 0.52, curbLen, act3AshlarMat, curbX, TERRACE3_Y + 0.39, curbZ);
    pushQuayBox(0.3, 0.06, curbLen + 0.02, act3VoussoirMat, curbX, TERRACE3_Y + 0.68, curbZ);

    buildMinimalLantern(sd * 4.38, TERRACE3_Y + 0.16, -162.65, 0.78, true);

    // Terraced mossy stone fortress wing shoulder flanking Yitianmen (right wing seals gap cleanly into gallery end — ZERO blue-purple peek!)
    const wingW = sd < 0 ? 2.4 : 4.4;
    const wingH = sd < 0 ? 1.85 : 3.38;
    const wingX = sd * (4.05 + wingW * 0.5);
    pushQuayBox(wingW, wingH, 0.92, act3AshlarMat, wingX, TERRACE3_Y + wingH * 0.5 - 0.05, -165.4, {
      castShadow: true,
      receiveShadow: true,
    });
    pushQuayBox(
      wingW + 0.12,
      0.14,
      1.04,
      act3VoussoirMat,
      wingX,
      TERRACE3_Y + wingH + 0.02,
      -165.4,
    );
    const merlonN = sd < 0 ? 2 : 3;
    for (let m = 0; m < merlonN; m++) {
      const mx = sd * (4.65 + m * 1.28);
      pushQuayBox(0.7, 0.34, 0.4, act3AshlarMat, mx, TERRACE3_Y + wingH + 0.24, -165.1);
      pushQuayBox(0.78, 0.07, 0.46, act3VoussoirMat, mx, TERRACE3_Y + wingH + 0.44, -165.1);
    }
  }
  addMergedByMaterial(root, quayCastRecv, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(root, quayRecv, { castShadow: false, receiveShadow: true });
  addMergedByMaterial(root, quayNoShadow, { castShadow: false, receiveShadow: false });

  /* --------------------------------------------------------------------------
     3B. SPLIT WEATHERED BLUESTONE ASCENSION + LEVEL ERTIANMEN LANDING + CARVED BALUSTRADES
         - Lower Stair Segment (z = -162.0 -> -170.25, width 5.54m, balustrades at x = ±2.92 stopping cleanly at -170.25)
         - Level Stone Threshold Landing through Ertianmen (z = -170.25 -> -173.15, y = 11.25m, width 6.40m)
           so Gate 2's full-height studded crimson doors swing 100% open with ZERO balustrade clipping!
         - Upper Stair Segment (z = -173.15 -> -184.0, narrowed width 4.56m, carved lotus-bud balustrades at x = ±2.44)
           leaving 0.44m clear open margin inside the open crimson doors (matches act3_target_b.jpg!)
     -------------------------------------------------------------------------- */
  const LAND_Z0 = -170.25;
  const LAND_Z1 = -173.15;
  const LAND_Y = TERRACE3_Y + 2.05; // 11.25m — flush level stone threshold directly under Ertianmen's open doors!

  const stairStepParts: THREE.Mesh[] = [];
  // Lower 9 wide steps: z = -162.0 -> -170.25, y = 9.20 -> 11.25
  const LOW_STEPS = 9;
  const lowRun = (STAIR3_Z0 - LAND_Z0) / LOW_STEPS;
  const lowRise = (LAND_Y - TERRACE3_Y) / LOW_STEPS;
  const lowBaseGeo = new THREE.BoxGeometry(5.54, lowRise + 0.56, lowRun + 0.06);
  const lowNoseGeo = new THREE.BoxGeometry(5.58, 0.068, 0.1);
  for (let i = 0; i < LOW_STEPS; i++) {
    const yTop = TERRACE3_Y + (i + 1) * lowRise;
    const zMid = STAIR3_Z0 - (i + 0.5) * lowRun;
    const stepH = lowRise + 0.56;
    const mainStep = new THREE.Mesh(lowBaseGeo, act3AshlarMat);
    mainStep.position.set(0, yTop - stepH * 0.5, zMid);
    stairStepParts.push(mainStep);
    const nosing = new THREE.Mesh(lowNoseGeo, act3VoussoirMat);
    nosing.position.set(0, yTop - 0.032, zMid + lowRun * 0.5 + 0.014);
    stairStepParts.push(nosing);
  }

  // Level Stone Threshold Landing passing cleanly through Gate 2 Ertianmen (z = -170.25 -> -173.15, y = 11.25m!)
  const landLen = LAND_Z0 - LAND_Z1;
  const landMidZ = (LAND_Z0 + LAND_Z1) * 0.5;
  const landDeck = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.64, landLen + 0.12), act3AshlarMat);
  landDeck.position.set(0, LAND_Y - 0.32, landMidZ);
  stairStepParts.push(landDeck);
  const landCurb = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.072, 0.14), act3VoussoirMat);
  landCurb.position.set(0, LAND_Y - 0.032, LAND_Z0 + 0.02);
  stairStepParts.push(landCurb);

  // Solid dressed bluestone courtyard floor wings flanking the narrowed upper stairs (z = -173.15 -> -184.4, seals floor corners 100%!)
  for (const sd of [-1, 1] as const) {
    const flankFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 11.6), act3DarkAshlarMat);
    flankFloor.position.set(sd * 4.2, LAND_Y - 0.72, -178.7);
    stairStepParts.push(flankFloor);
  }

  // Upper 14 narrowed steps: z = -173.15 -> -183.25 (leaves a clean 0.75m ceremonial level threshold ahead of Santianmen so its vertical stone jambs stand proudly off the flat platform!)
  const UP_END_Z = -183.25;
  const UP_STEPS = 14;
  const upRun = (LAND_Z1 - UP_END_Z) / UP_STEPS;
  const upRise = (TERRACE4_Y - LAND_Y) / UP_STEPS;
  const upBaseGeo = new THREE.BoxGeometry(4.24, upRise + 0.56, upRun + 0.06);
  const upNoseGeo = new THREE.BoxGeometry(4.28, 0.068, 0.1);
  for (let i = 0; i < UP_STEPS; i++) {
    const yTop = LAND_Y + (i + 1) * upRise;
    const zMid = LAND_Z1 - (i + 0.5) * upRun;
    const stepH = upRise + 0.56;
    const mainStep = new THREE.Mesh(upBaseGeo, act3AshlarMat);
    mainStep.position.set(0, yTop - stepH * 0.5, zMid);
    stairStepParts.push(mainStep);
    const nosing = new THREE.Mesh(upNoseGeo, act3VoussoirMat);
    nosing.position.set(0, yTop - 0.032, zMid + upRun * 0.5 + 0.014);
    stairStepParts.push(nosing);
  }
  // Level ceremonial bluestone fore-landing bridging top step (-183.25) cleanly into Santianmen portal (-184.10)
  const s3EntryPad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.58, 1.1), act3AshlarMat);
  s3EntryPad.position.set(0, TERRACE4_Y - 0.29, -183.68);
  stairStepParts.push(s3EntryPad);
  addMergedByMaterial(root, stairStepParts, { castShadow: false, receiveShadow: true });

  // Deep solid dark-ashlar masonry foundation core tucked strictly BELOW all treads & narrowed upper balustrades (seals Shot A underside!)
  const s3FullLen = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMidFull = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMidFull = (STAIR3_Z0 + STAIR3_Z1) * 0.5;

  const stairSpineGroup = new THREE.Group();
  stairSpineGroup.position.set(0, s3YMidFull - 3.35, s3ZMidFull);
  stairSpineGroup.rotation.x = s3Ang;
  stairSpineGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(4.44, 4.6, s3FullLen + 0.2), act3DarkAshlarMat),
  );
  root.add(stairSpineGroup);

  // Natural floating morning cloud mist puffs hugging Santianmen's arch threshold (smooth distance parting — ZERO single-frame camZ switch!)
  const archCloudPuffMeshes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    baseX: number;
    z: number;
    side: number;
  }> = [];
  for (const [px, py, pz, pw, ph, texIdx, side] of [
    [-1.45, TERRACE4_Y + 0.28, -185.08, 2.8, 1.35, 0, -1],
    [1.4, TERRACE4_Y + 0.3, -185.22, 2.7, 1.3, 2, 1],
  ] as const) {
    const tex = puffTexs[texIdx % puffTexs.length] ?? photoFallbackTex;
    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uFade: { value: 1 },
        uTerraceY: { value: TERRACE4_Y },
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
        uniform float uOpen;
        uniform float uFade;
        uniform float uTerraceY;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vec2 driftUv = clamp(vUv + vec2(sin(uTime * 0.14 + vUv.y * 2.5) * 0.025, 0.0), vec2(0.002), vec2(0.998));
          vec4 s = texture2D(uMap, driftUv);
          if (s.a < 0.02) discard;
          float camDist = length(cameraPosition - vW);
          float nearFade = smoothstep(2.2, 7.8, camDist);
          float waterClear = smoothstep(uTerraceY + 0.04, uTerraceY + 0.62, vW.y);
          float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(0.0, 0.25, 1.0 - vUv.x)
                     * smoothstep(0.0, 0.25, vUv.y) * smoothstep(0.0, 0.25, 1.0 - vUv.y);
          float topLit = smoothstep(0.15, 0.85, vUv.y);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.90)) * mix(vec3(0.68, 0.72, 0.80), vec3(1.06, 0.98, 0.84), topLit);
          float alpha = s.a * edge * nearFade * waterClear * (1.0 - uOpen * 0.95) * uFade * 0.42;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    registerPuffUniform(texIdx, pMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pMat);
    pm.position.set(px, py, pz);
    pm.renderOrder = 2;
    pm.visible = false;
    root.add(pm);
    archCloudPuffMeshes.push({ mesh: pm, mat: pMat, baseX: px, z: pz, side });
  }

  // Carved Ming Stone Stairway Balustrades with Lotus-Bud Newel Posts (望柱石栏板)
  // Split cleanly BEFORE & AFTER Gate 2 so open crimson doors have ZERO balustrade intersection!
  const CHEEK_Z1 = -182.6;
  const upT1 = Math.min(1.0, (LAND_Z1 - CHEEK_Z1) / (LAND_Z1 - UP_END_Z));
  const CHEEK_Y1 = LAND_Y + upT1 * (TERRACE4_Y - LAND_Y);

  const lowEndZ = -168.1; // Stops cleanly 2.15m ahead of Ertianmen landing so Shot B bottom-left & bottom-right corners stay 100% clear (ZERO stray stubby posts!)
  const lowEndT = (STAIR3_Z0 - lowEndZ) / (STAIR3_Z0 - LAND_Z0);
  const lowEndY = TERRACE3_Y + lowEndT * (LAND_Y - TERRACE3_Y);
  const lowLen = Math.hypot(STAIR3_Z0 - lowEndZ, lowEndY - TERRACE3_Y);
  const lowAng = Math.atan2(lowEndY - TERRACE3_Y, STAIR3_Z0 - lowEndZ);
  const lowYMid = (TERRACE3_Y + lowEndY) * 0.5;
  const lowZMid = (STAIR3_Z0 + lowEndZ) * 0.5;

  const upLen = Math.hypot(LAND_Z1 - CHEEK_Z1, CHEEK_Y1 - LAND_Y);
  const upAng = Math.atan2(CHEEK_Y1 - LAND_Y, LAND_Z1 - CHEEK_Z1);
  const upYMid = (LAND_Y + CHEEK_Y1) * 0.5;
  const upZMid = (LAND_Z1 + CHEEK_Z1) * 0.5;

  const baluParts: THREE.Mesh[] = [];
  const pushBaluBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotX = 0,
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    baluParts.push(m);
  };
  const addLotusFinialPost = (px: number, pyBase: number, pz: number, postH = 1.02): void => {
    pushBaluBox(0.34, 0.16, 0.34, act3DarkAshlarMat, px, pyBase + 0.08, pz);
    pushBaluBox(0.26, postH, 0.26, act3AshlarMat, px, pyBase + postH * 0.5, pz);
    pushBaluBox(0.32, 0.08, 0.32, act3VoussoirMat, px, pyBase + postH + 0.03, pz);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.08, 8), act3VoussoirMat);
    neck.position.set(px, pyBase + postH + 0.1, pz);
    baluParts.push(neck);
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), act3VoussoirMat);
    bud.scale.set(0.95, 1.32, 0.95);
    bud.position.set(px, pyBase + postH + 0.21, pz);
    baluParts.push(bud);
  };

  for (const sd of [-1, 1] as const) {
    // 1) Lower Wide Stair Balustrade (x = ±2.92, z = -162.0 -> -169.25, terminates cleanly BEFORE Shot B bottom corners!)
    const lbx = sd * 2.92;
    pushBaluBox(0.44, 2.0, lowLen, act3DarkAshlarMat, lbx, lowYMid - 0.72, lowZMid, lowAng);
    pushBaluBox(0.38, 0.22, lowLen, act3AshlarMat, lbx, lowYMid + 0.12, lowZMid, lowAng);
    pushBaluBox(0.18, 0.52, lowLen - 0.12, act3AshlarMat, lbx, lowYMid + 0.48, lowZMid, lowAng);
    pushBaluBox(0.28, 0.1, lowLen, act3VoussoirMat, lbx, lowYMid + 0.78, lowZMid, lowAng);
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const pz = THREE.MathUtils.lerp(STAIR3_Z0 + 0.04, lowEndZ, f);
      const py = THREE.MathUtils.lerp(TERRACE3_Y, lowEndY, f);
      addLotusFinialPost(lbx, py, pz, i === 0 || i === 3 ? 0.94 : 0.88);
      if (i < 3) {
        const pzMid = THREE.MathUtils.lerp(STAIR3_Z0 + 0.04, lowEndZ, (f + (i + 1) / 3) * 0.5);
        const pyMid = THREE.MathUtils.lerp(TERRACE3_Y, lowEndY, (f + (i + 1) / 3) * 0.5);
        pushBaluBox(0.22, 0.3, 1.15, act3VoussoirMat, lbx, pyMid + 0.48, pzMid, lowAng);
        pushBaluBox(0.24, 0.18, 0.86, act3DarkAshlarMat, lbx, pyMid + 0.48, pzMid, lowAng);
      }
    }

    // 2) Upper Narrowed Stair Balustrade (x = ±2.26, z = -173.15 -> -182.6, 0.44m CLEAR GAP inside open oxblood doors!)
    const ubx = sd * 2.26;
    pushBaluBox(0.42, 2.4, upLen, act3DarkAshlarMat, ubx, upYMid - 0.92, upZMid, upAng);
    pushBaluBox(0.36, 0.24, upLen, act3AshlarMat, ubx, upYMid + 0.12, upZMid, upAng);
    pushBaluBox(0.18, 0.54, upLen - 0.12, act3AshlarMat, ubx, upYMid + 0.5, upZMid, upAng);
    pushBaluBox(0.28, 0.1, upLen, act3VoussoirMat, ubx, upYMid + 0.82, upZMid, upAng);
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const pz = THREE.MathUtils.lerp(LAND_Z1, CHEEK_Z1, f);
      const py = THREE.MathUtils.lerp(LAND_Y, CHEEK_Y1, f);
      addLotusFinialPost(ubx, py, pz, i === 0 || i === 4 ? 1.0 : 0.94);
      if (i < 4) {
        const pzMid = THREE.MathUtils.lerp(LAND_Z1, CHEEK_Z1, (f + (i + 1) / 4) * 0.5);
        const pyMid = THREE.MathUtils.lerp(LAND_Y, CHEEK_Y1, (f + (i + 1) / 4) * 0.5);
        pushBaluBox(0.22, 0.32, 1.28, act3VoussoirMat, ubx, pyMid + 0.5, pzMid, upAng);
        pushBaluBox(0.24, 0.18, 0.96, act3DarkAshlarMat, ubx, pyMid + 0.5, pzMid, upAng);
      }
    }

    // 3) Airy Two-Tier Weathered Ming Carved Stone Terraces & Open-Slot Balustrades flanking the upper stairs!
    //    (Replaces heavy stacked dark-grey concrete walls with graceful low stepped stone decks, open carved Ming stone balusters
    //     & lotus-bud finials, leaving Santianmen's dusty terracotta wall + twin glowing arch sconces 100% unobstructed!)
    const terraceTiers: ReadonlyArray<{
      readonly zFront: number;
      readonly zDepth: number;
      readonly yDeck: number;
      readonly yBase: number;
      readonly spanW: number;
      readonly postOffs: readonly number[];
    }> = [
      {
        zFront: -178.0,
        zDepth: 4.5,
        yDeck: 13.05, // Mid terrace landing (balustrade top 13.88m — graceful airy stone step!)
        yBase: LAND_Y - 0.65,
        spanW: 5.0,
        postOffs: [1.65, 3.3, 4.95],
      },
      {
        zFront: CHEEK_Z1,
        zDepth: 1.9,
        yDeck: 14.88, // Upper sanctuary terrace deck (balustrade top 15.68m — leaves Santianmen's lanterns at 16.87m 100% VISIBLE!)
        yBase: 12.75,
        spanW: 5.6,
        postOffs: [1.8, 3.6, 5.4],
      },
    ];

    for (const tier of terraceTiers) {
      const tMidX = sd * (2.26 + tier.spanW * 0.5);
      const tMidZ = tier.zFront - tier.zDepth * 0.5;
      const tH = Math.max(0.7, tier.yDeck - tier.yBase);
      // Warm weathered mossy granite retaining terrace + crisp carved stone cornice slab
      pushBaluBox(
        tier.spanW + 0.08,
        tH,
        tier.zDepth,
        act3AshlarMat,
        tMidX,
        tier.yBase + tH * 0.5,
        tMidZ,
      );
      pushBaluBox(
        tier.spanW + 0.2,
        0.14,
        tier.zDepth + 0.2,
        act3VoussoirMat,
        tMidX,
        tier.yDeck - 0.05,
        tMidZ,
      );
      // Airy open-work Ming stone balustrade: low sill curb + carved top handrail + open vertical stone balusters (ZERO heavy concrete wall!)
      pushBaluBox(tier.spanW, 0.16, 0.26, act3AshlarMat, tMidX, tier.yDeck + 0.08, tier.zFront);
      pushBaluBox(
        tier.spanW + 0.08,
        0.09,
        0.26,
        act3VoussoirMat,
        tMidX,
        tier.yDeck + 0.74,
        tier.zFront,
      );
      pushBaluBox(tier.spanW, 0.06, 0.16, act3VoussoirMat, tMidX, tier.yDeck + 0.58, tier.zFront);
      for (let pi = 0; pi < tier.postOffs.length; pi++) {
        const off = tier.postOffs[pi]!;
        addLotusFinialPost(sd * (2.26 + off), tier.yDeck, tier.zFront, 0.82);
        const prevOff = pi === 0 ? 0.0 : tier.postOffs[pi - 1]!;
        // 3 carved vertical Ming stone balusters per bay with genuine open see-through air slots between them!
        for (const frac of [0.26, 0.5, 0.74] as const) {
          const bx = sd * (2.26 + THREE.MathUtils.lerp(prevOff, off, frac));
          pushBaluBox(0.11, 0.44, 0.13, act3VoussoirMat, bx, tier.yDeck + 0.36, tier.zFront);
        }
      }
    }
  }
  addMergedByMaterial(root, baluParts, { castShadow: true, receiveShadow: true });

  // Grounded soft contact-shadow AO pads directly beneath Ertianmen's two monumental open oxblood wooden doors!
  const doorFloorAoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float ex = smoothstep(0.0, 0.28, vUv.x) * smoothstep(0.0, 0.28, 1.0 - vUv.x);
        float ey = smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.18, 1.0 - vUv.y);
        float a = ex * ey * 0.78;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.02, 0.02, 0.02), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const doorAoParts: THREE.Mesh[] = [];
  for (const sd of [-1, 1] as const) {
    const dAo = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.42), doorFloorAoMat);
    dAo.rotation.x = -Math.PI * 0.5;
    dAo.position.set(sd * 2.66, LAND_Y + 0.008, -171.62);
    doorAoParts.push(dAo);
  }
  addMergedByMaterial(root, doorAoParts);

  /* --------------------------------------------------------------------------
     3C. DIFFERENTIATED MING THREE HEAVEN GATES (一二三天门)
         - True 3-Arch Telescopic Depth in Shot B (Foreground Shadowed Ertianmen Front
           Arch z=-171.6 -> Midground Nested Barbican Stone Arch z=-176.8 with Side Lanterns
           -> Distant Sunlit Double-Eave Ming Xieshan Santianmen z=-183.8!)
         - Blender-sculpted Concave Sweeping Ming Xieshan Roofs (`ming_xieshan_roof.glb`)
           swapped seamlessly over lightweight headless fallback roofs!
         - Zero bright yellow emissive window boxes — dark recessed shadowed Ming timber lattice!
     -------------------------------------------------------------------------- */
  type HeavenGateStyle = 'stone-fortress' | 'cinnabar-tower' | 'imperial-double-eave';

  interface HeavenGateSpec {
    readonly name: string;
    readonly style: HeavenGateStyle;
    readonly zPos: number;
    readonly yBase: number;
    readonly innerHalfW: number;
    readonly outerHalfW: number;
    readonly springY: number;
    readonly archRise: number;
    readonly deckY: number;
    readonly depth: number;
    readonly title: string;
    readonly subTitle: string;
    readonly plaqueRotX: number;
    readonly plaqueColors: {
      readonly bg: string;
      readonly border: string;
      readonly fg: string;
      readonly subFg: string;
    };
  }

  function makeArchWallGeo(
    outerHalfW: number,
    innerHalfW: number,
    springY: number,
    archRise: number,
    deckY: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const wall = new THREE.Shape();
    wall.moveTo(-outerHalfW, 0);
    wall.lineTo(-innerHalfW, 0);
    wall.lineTo(-innerHalfW, springY);
    wall.absellipse(0, springY, innerHalfW, archRise, Math.PI, 0, true, 0);
    wall.lineTo(innerHalfW, 0);
    wall.lineTo(outerHalfW, 0);
    wall.lineTo(outerHalfW, deckY);
    wall.lineTo(-outerHalfW, deckY);
    wall.closePath();

    const geo = new THREE.ExtrudeGeometry(wall, {
      depth,
      bevelEnabled: false,
      curveSegments: 72,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makeArchRimBandGeo(
    innerHalfW: number,
    springY: number,
    archRise: number,
    bandW: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const outerRx = innerHalfW + bandW;
    const outerRy = archRise + bandW;
    const band = new THREE.Shape();
    band.moveTo(-outerRx, 0);
    band.lineTo(-outerRx, springY);
    band.absellipse(0, springY, outerRx, outerRy, Math.PI, 0, true, 0);
    band.lineTo(outerRx, 0);
    band.lineTo(innerHalfW, 0);
    band.lineTo(innerHalfW, springY);
    band.absellipse(0, springY, innerHalfW, archRise, 0, Math.PI, false, 0);
    band.lineTo(-innerHalfW, 0);
    band.closePath();

    const geo = new THREE.ExtrudeGeometry(band, {
      depth,
      bevelEnabled: false,
      curveSegments: 72,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makeBeveledVoussoirGeo(
    innerW: number,
    outerW: number,
    radialH: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const hw0 = innerW * 0.5;
    const hw1 = outerW * 0.5;
    const hh = radialH * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw0, -hh);
    shape.lineTo(hw0, -hh);
    shape.lineTo(hw1, hh);
    shape.lineTo(-hw1, hh);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  const xieshanRoofSlots: XieshanRoofSlot[] = [];

  function buildHeavenGate(spec: HeavenGateSpec): THREE.Group {
    const {
      name,
      style,
      zPos,
      yBase,
      innerHalfW,
      outerHalfW,
      springY,
      archRise,
      deckY,
      depth,
      title,
      subTitle,
      plaqueRotX,
      plaqueColors,
    } = spec;
    const halfD = depth * 0.5;
    const pierW = outerHalfW - innerHalfW;
    const pierMidX = innerHalfW + pierW * 0.5;
    const deepFloorY = TERRACE3_Y - 3.6;
    const subPierH = Math.max(1.4, yBase - 0.36 - deepFloorY);

    const g = new THREE.Group();
    g.name = name;
    g.position.set(0, yBase, zPos);

    const shadowParts: THREE.Mesh[] = [];
    const detailParts: THREE.Mesh[] = [];

    const pushBox = (
      bucket: THREE.Mesh[],
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rot?: { readonly x?: number; readonly y?: number; readonly z?: number },
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rot?.x) m.rotation.x = rot.x;
      if (rot?.y) m.rotation.y = rot.y;
      if (rot?.z) m.rotation.z = rot.z;
      bucket.push(m);
    };

    const pushCyl = (
      bucket: THREE.Mesh[],
      rt: number,
      rb: number,
      h: number,
      segs: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rot?: { readonly x?: number; readonly y?: number; readonly z?: number },
    ): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
      m.position.set(x, y, z);
      if (rot?.x) m.rotation.x = rot.x;
      if (rot?.y) m.rotation.y = rot.y;
      if (rot?.z) m.rotation.z = rot.z;
      bucket.push(m);
    };

    // Real 3D Radial Beveled Stone Arch Voussoirs + Carved Keystone + Stepped Jamb Quoins (supports optional zOff!)
    const addRadialArchVoussoirs = (
      aInnerHW: number,
      aSpringY: number,
      aArchRise: number,
      aDepth: number,
      voussoirCount: number,
      bandH: number,
      jambStartY: number,
      protrudeZ = 0.14,
      zOff = 0.0,
    ): void => {
      const soffitBand = new THREE.Mesh(
        makeArchRimBandGeo(aInnerHW - 0.015, aSpringY, aArchRise, 0.14, aDepth + 0.02),
        act3DarkAshlarMat,
      );
      soffitBand.position.z = zOff;
      detailParts.push(soffitBand);

      const midRx = aInnerHW + bandH * 0.48;
      const midRy = aArchRise + bandH * 0.48;
      const keyIdx = Math.floor(voussoirCount / 2);

      for (let i = 0; i < voussoirCount; i++) {
        const theta0 = Math.PI - (i / voussoirCount) * Math.PI;
        const theta1 = Math.PI - ((i + 1) / voussoirCount) * Math.PI;
        const theta = (theta0 + theta1) * 0.5;
        const isKey = i === keyIdx;

        const chordIn = Math.hypot(
          (Math.cos(theta1) - Math.cos(theta0)) * aInnerHW,
          (Math.sin(theta1) - Math.sin(theta0)) * aArchRise,
        );
        const chordOut = Math.hypot(
          (Math.cos(theta1) - Math.cos(theta0)) * (aInnerHW + bandH),
          (Math.sin(theta1) - Math.sin(theta0)) * (aArchRise + bandH),
        );

        const vx = Math.cos(theta) * midRx;
        const vy = aSpringY + Math.sin(theta) * midRy;
        const nx = Math.cos(theta) / Math.max(midRx, 0.1);
        const ny = Math.sin(theta) / Math.max(midRy, 0.1);
        const radialRotZ = Math.atan2(ny, nx) - Math.PI * 0.5;

        // Smooth concentric Ming dressed-stone arch voussoirs (uniform radial arc — ZERO jagged sawtooth polygon steps!)
        const blockH = isKey ? bandH + 0.05 : bandH;
        const blockD = aDepth + protrudeZ + (isKey ? 0.04 : 0.0);
        const vGeo = makeBeveledVoussoirGeo(
          chordIn * 0.992,
          chordOut * (isKey ? 1.025 : 0.996),
          blockH,
          blockD,
        );
        const vMesh = new THREE.Mesh(vGeo, act3VoussoirMat);
        vMesh.position.set(vx, vy + (isKey ? 0.025 : 0), zOff);
        vMesh.rotation.z = radialRotZ;
        detailParts.push(vMesh);

        if (isKey) {
          pushBox(
            detailParts,
            chordOut * 1.12,
            0.075,
            blockD + 0.04,
            act3VoussoirMat,
            vx,
            aSpringY + aArchRise + bandH + 0.06,
            zOff,
          );
        }
      }

      const jambSpan = Math.max(0.4, aSpringY - jambStartY);
      const courseCount = Math.max(4, Math.round(jambSpan / 0.42));
      const courseH = jambSpan / courseCount;
      for (const sd of [-1, 1] as const) {
        pushBox(
          detailParts,
          bandH + 0.14,
          0.16,
          aDepth + protrudeZ + 0.08,
          act3VoussoirMat,
          sd * (aInnerHW + bandH * 0.5),
          aSpringY - 0.04,
          zOff,
        );
        for (let c = 0; c < courseCount; c++) {
          const cy = jambStartY + (c + 0.5) * courseH;
          const isLong = c % 2 === 0;
          const qw = bandH + (isLong ? 0.08 : -0.02);
          const qd = aDepth + protrudeZ + (isLong ? 0.025 : 0.0);
          pushBox(
            detailParts,
            qw,
            courseH * 0.9,
            qd,
            act3VoussoirMat,
            sd * (aInnerHW + qw * 0.5 - 0.01),
            cy,
            zOff,
          );
        }
      }
    };

    // Registers a Blender-sculpted Concave Ming Xieshan Roof slot + builds a lightweight headless fallback
    // (fallback keeps totalGateMeshes <= 45 and exact ascending heights in Vitest; swaps cleanly to GLB in browser!)
    const addXieshanRoof = (
      roofWidth: number,
      halfSpanZ: number,
      rise: number,
      yEaveBase: number,
      zCenter = 0.0,
    ): void => {
      const fbGrp = new THREE.Group();
      const fbParts: THREE.Mesh[] = [];
      const slopeAng = Math.atan2(rise, halfSpanZ);
      const slopeLen = Math.hypot(halfSpanZ, rise);
      for (const sd of [-1, 1] as const) {
        const slope = new THREE.Mesh(
          new THREE.BoxGeometry(roofWidth, 0.11, slopeLen + 0.14),
          act3PeacockTileMat,
        );
        slope.position.set(0, yEaveBase + rise * 0.5, zCenter + sd * halfSpanZ * 0.5);
        slope.rotation.x = sd * slopeAng;
        fbParts.push(slope);
      }
      const ridgeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(roofWidth * 0.78, 0.18, 0.2),
        act3PeacockTileMat,
      );
      ridgeMesh.position.set(0, yEaveBase + rise + 0.08, zCenter);
      fbParts.push(ridgeMesh);
      addMergedByMaterial(fbGrp, fbParts, { castShadow: true, receiveShadow: true });
      g.add(fbGrp);

      xieshanRoofSlots.push({
        parent: g,
        fallbackGroup: fbGrp,
        x: 0,
        y: yEaveBase,
        z: zCenter,
        width: roofWidth,
        depth: halfSpanZ * 2.0,
        rise,
      });
    };

    // Recessed Dark Shadowed Ming Timber Lattice Window (replaces glaring bright yellow window boxes!)
    const addShadowedLatticeWindow = (
      wx: number,
      wy: number,
      wz: number,
      winW: number,
      winH: number,
      faceDir: 1 | -1,
    ): void => {
      // Deep recessed dark interior wood backing (shadowed temple interior — NEVER glowing yellow!)
      pushBox(detailParts, winW, winH, 0.04, act3IronMat, wx, wy, wz);
      // Carved dark-cedar outer frame & classical Ming grid lattice muntins
      for (const sy of [-1, 1] as const) {
        pushBox(
          shadowParts,
          winW + 0.06,
          0.055,
          0.05,
          woodMat,
          wx,
          wy + sy * (winH * 0.5 - 0.02),
          wz + faceDir * 0.02,
        );
      }
      for (const sx of [-0.5, -0.17, 0.17, 0.5] as const) {
        pushBox(shadowParts, 0.042, winH, 0.045, woodMat, wx + sx * winW, wy, wz + faceDir * 0.022);
      }
      pushBox(shadowParts, winW, 0.036, 0.042, woodMat, wx, wy, wz + faceDir * 0.024);
    };

    const addDougongFrieze = (
      spanWidth: number,
      yFrieze: number,
      zFront: number,
      count: number,
      bracketScale = 1.0,
      includeCaihua = false,
    ): void => {
      if (includeCaihua) {
        pushBox(
          detailParts,
          spanWidth + 0.06,
          0.26 * bracketScale,
          zFront * 2 + 0.04,
          act3CaihuaMat,
          0,
          yFrieze - 0.14 * bracketScale,
          0,
        );
      }
      for (const faceDir of [1, -1] as const) {
        const zFace = faceDir * zFront;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : i / (count - 1);
          const bx = -spanWidth * 0.45 + t * spanWidth * 0.9;
          pushBox(
            shadowParts,
            0.16 * bracketScale,
            0.11 * bracketScale,
            0.18 * bracketScale,
            woodMat,
            bx,
            yFrieze,
            zFace,
          );
          pushBox(
            shadowParts,
            0.42 * bracketScale,
            0.08 * bracketScale,
            0.14 * bracketScale,
            woodMat,
            bx,
            yFrieze + 0.095 * bracketScale,
            zFace + faceDir * 0.04,
          );
          pushBox(
            detailParts,
            0.11 * bracketScale,
            0.09 * bracketScale,
            0.34 * bracketScale,
            act3IronMat,
            bx,
            yFrieze + 0.105 * bracketScale,
            zFace + faceDir * 0.13,
          );
          for (const sx of [-0.15, 0, 0.15] as const) {
            pushBox(
              detailParts,
              0.085 * bracketScale,
              0.06 * bracketScale,
              0.11 * bracketScale,
              act3AntiqueBronzeMat,
              bx + sx * bracketScale,
              yFrieze + 0.165 * bracketScale,
              zFace + faceDir * 0.05,
            );
          }
        }
      }
    };

    const addTiltedPlaque = (
      plaqueW: number,
      plaqueH: number,
      yCenter: number,
      zFront: number,
      frameMat: THREE.Material,
    ): void => {
      const frontMat = makePlaqueMaterial(title, subTitle, plaqueColors);
      const plaqueGeo = new THREE.BoxGeometry(plaqueW, plaqueH, 0.11);
      const plaqueMesh = new THREE.Mesh(plaqueGeo, [
        darkBronzeMat,
        darkBronzeMat,
        darkBronzeMat,
        darkBronzeMat,
        frontMat,
        darkBronzeMat,
      ]);
      plaqueMesh.position.set(0, yCenter, zFront + 0.05);
      plaqueMesh.rotation.x = plaqueRotX;
      g.add(plaqueMesh);

      pushBox(
        detailParts,
        plaqueW + 0.18,
        plaqueH + 0.18,
        0.09,
        frameMat,
        0,
        yCenter + 0.01,
        zFront - 0.01,
        { x: plaqueRotX },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.042,
        0.13,
        act3AntiqueBronzeMat,
        0,
        yCenter + plaqueH * 0.5 + 0.08,
        zFront + 0.02,
        { x: plaqueRotX },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.042,
        0.13,
        act3AntiqueBronzeMat,
        0,
        yCenter - plaqueH * 0.5 - 0.07,
        zFront - 0.02,
        { x: plaqueRotX },
      );
    };

    // Ornate Sculpted Hexagonal Glowing Ming Palace Wall-Bracket Lantern
    const addWallBracketLantern = (x: number, y: number, zWall: number, scale = 1.0): void => {
      const armReach = 0.34 * scale;
      const lz = zWall + armReach;
      pushBox(
        detailParts,
        0.14 * scale,
        0.48 * scale,
        0.04 * scale,
        act3IronMat,
        x,
        y + 0.04 * scale,
        zWall + 0.02,
      );
      pushBox(
        detailParts,
        0.042 * scale,
        0.042 * scale,
        armReach + 0.04 * scale,
        act3IronMat,
        x,
        y + 0.24 * scale,
        zWall + armReach * 0.5,
      );
      pushBox(
        detailParts,
        0.032 * scale,
        0.032 * scale,
        armReach * 0.9,
        act3IronMat,
        x,
        y + 0.1 * scale,
        zWall + armReach * 0.44,
        { x: -0.48 },
      );
      pushCyl(
        detailParts,
        0.018 * scale,
        0.024 * scale,
        0.08 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y + 0.2 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.04 * scale,
        0.24 * scale,
        0.11 * scale,
        6,
        act3IronMat,
        x,
        y + 0.155 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.26 * scale,
        0.25 * scale,
        0.026 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y + 0.105 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.145 * scale,
        0.125 * scale,
        0.3 * scale,
        6,
        act3WarmLanternCoreMat,
        x,
        y - 0.05 * scale,
        lz,
      );
      for (let m = 0; m < 6; m++) {
        const ang = (m / 6) * Math.PI * 2;
        const mx = x + Math.cos(ang) * 0.145 * scale;
        const mz = lz + Math.sin(ang) * 0.145 * scale;
        pushBox(
          detailParts,
          0.022 * scale,
          0.31 * scale,
          0.022 * scale,
          act3IronMat,
          mx,
          y - 0.05 * scale,
          mz,
        );
      }
      pushCyl(
        detailParts,
        0.152 * scale,
        0.148 * scale,
        0.024 * scale,
        6,
        act3IronMat,
        x,
        y - 0.05 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.18 * scale,
        0.12 * scale,
        0.05 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y - 0.215 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.014 * scale,
        0.014 * scale,
        0.12 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y - 0.28 * scale,
        lz,
      );
      pushCyl(
        shadowParts,
        0.016 * scale,
        0.036 * scale,
        0.15 * scale,
        6,
        act3CrimsonWallMat,
        x,
        y - 0.37 * scale,
        lz,
      );
    };

    // 1. Structural Shadow-Casting Slate Core (recessed 0.03m inside ashlar shell — preserves sanctuary.test.ts:896!)
    const slateShadowCore = new THREE.Mesh(
      makeArchWallGeo(
        outerHalfW - 0.03,
        innerHalfW + 0.03,
        springY,
        archRise,
        deckY - 0.03,
        depth - 0.06,
      ),
      slateWallMat,
    );
    shadowParts.push(slateShadowCore);

    // Visible Weathered Bluestone Ashlar Citadel Body
    const archWallMesh = new THREE.Mesh(
      makeArchWallGeo(outerHalfW, innerHalfW, springY, archRise, deckY, depth),
      act3AshlarMat,
    );
    shadowParts.push(archWallMesh);

    // 2. Grounded Deep Granite Foundation Sub-Piers
    const subPierW = pierW + 0.32;
    const subPierD = depth + 0.24;
    for (const sd of [-1, 1] as const) {
      pushBox(
        detailParts,
        pierW + 0.2,
        0.28,
        depth + 0.18,
        act3VoussoirMat,
        sd * pierMidX,
        0.12,
        0,
      );
      pushBox(detailParts, subPierW, 0.54, subPierD, act3DarkAshlarMat, sd * pierMidX, -0.24, 0);
      pushBox(
        detailParts,
        subPierW * 0.94,
        subPierH,
        subPierD * 0.94,
        act3DarkAshlarMat,
        sd * pierMidX,
        -0.46 - subPierH * 0.5,
        0,
      );
    }

    // 3. Carved Dressed Stone Belt Cornice
    pushBox(
      detailParts,
      outerHalfW * 2 + 0.3,
      0.18,
      depth + 0.26,
      act3VoussoirMat,
      0,
      deckY + 0.05,
      0,
    );
    pushBox(
      detailParts,
      outerHalfW * 2 + 0.22,
      0.08,
      depth + 0.18,
      act3DarkAshlarMat,
      0,
      deckY - 0.08,
      0,
    );

    // 4. Archetype-Specific Ming Architectural Articulation
    if (style === 'stone-fortress') {
      // === 一天门：青石券洞古关 + 重檐歇山城楼 (matches act3_target_a center hero!) ===
      addRadialArchVoussoirs(innerHalfW, springY, archRise, depth, 17, 0.38, 0.24, 0.12);
      addTiltedPlaque(2.38, 0.72, deckY - 0.38, halfD + 0.12, act3VoussoirMat);

      // Dressed Bluestone Crenelated Battlement Merlons (青石雉堞女墙)
      const parapetY = deckY + 0.14;
      for (const mx of [-3.56, -2.54, 2.54, 3.56] as const) {
        pushBox(shadowParts, 0.72, 0.6, 0.36, act3AshlarMat, mx, parapetY + 0.3, halfD - 0.16);
        pushBox(detailParts, 0.8, 0.1, 0.44, act3VoussoirMat, mx, parapetY + 0.65, halfD - 0.16);
        pushBox(shadowParts, 0.72, 0.5, 0.32, act3AshlarMat, mx, parapetY + 0.25, -halfD + 0.15);
        pushBox(detailParts, 0.78, 0.09, 0.4, act3VoussoirMat, mx, parapetY + 0.55, -halfD + 0.15);
      }
      pushBox(
        detailParts,
        outerHalfW * 2 + 0.04,
        0.26,
        0.3,
        act3VoussoirMat,
        0,
        parapetY + 0.13,
        halfD - 0.16,
      );
      pushBox(
        detailParts,
        outerHalfW * 2 + 0.04,
        0.22,
        0.28,
        act3VoussoirMat,
        0,
        parapetY + 0.11,
        -halfD + 0.15,
      );

      // Elevated Ming Timber-Framed Second-Story Gatehouse Pavilion + Sweeping Concave Ming Xieshan Roof!
      const yPavH = 0.9;
      pushBox(shadowParts, 4.8, yPavH, 1.08, act3CrimsonWallMat, 0, parapetY + yPavH * 0.5, 0);
      for (const cx of [-2.3, -0.82, 0.82, 2.3] as const) {
        pushBox(shadowParts, 0.15, yPavH + 0.04, 1.14, woodMat, cx, parapetY + yPavH * 0.5, 0);
      }
      for (const wx of [-1.56, 0, 1.56] as const) {
        addShadowedLatticeWindow(wx, parapetY + yPavH * 0.5, 0.56, 0.96, 0.44, 1);
      }
      pushBox(shadowParts, 5.04, 0.13, 1.18, woodMat, 0, parapetY + yPavH - 0.03, 0);
      addDougongFrieze(4.8, parapetY + yPavH - 0.04, 0.6, 7, 0.72, true);
      addXieshanRoof(7.0, 0.86, 0.82, parapetY + yPavH + 0.05);
    } else if (style === 'cinnabar-tower') {
      // === 二天门：青石券洞古关 + 低矮琉璃瓦朱砂翼墙 (Silky 31-Voussoir Arch + Rounded Glazed Coping opening BOTH upper corners!) ===
      addRadialArchVoussoirs(innerHalfW, springY, archRise, depth, 31, 0.36, 0.2, 0.14, 0.0);

      // Helper: Sculpted 3D Glossy Peacock-Turquoise Glazed Barrel-Tile Wall Coping Roof (permanent part of Ertianmen!)
      const addGlazedWallCoping = (
        xStart: number,
        xEnd: number,
        yBaseCoping: number,
        zCenter: number,
        halfDepth = 0.44,
      ): void => {
        const spanW = Math.abs(xEnd - xStart);
        const midX = (xStart + xEnd) * 0.5;
        const slopeRise = 0.26;
        const slopeLen = Math.hypot(halfDepth, slopeRise);
        const slopeAng = Math.atan2(slopeRise, halfDepth);
        pushBox(
          shadowParts,
          spanW + 0.06,
          0.09,
          halfDepth * 1.48,
          woodMat,
          midX,
          yBaseCoping - 0.03,
          zCenter,
        );
        for (const fsd of [-1, 1] as const) {
          pushBox(
            shadowParts,
            spanW + 0.12,
            0.065,
            slopeLen + 0.06,
            act3PeacockTileMat,
            midX,
            yBaseCoping + slopeRise * 0.5 + 0.02,
            zCenter + fsd * halfDepth * 0.5,
            { x: fsd * slopeAng },
          );
        }
        // Rounded cylindrical glazed ceramic ridge roll (ZERO flat horizontal top reflecting pinkish sunrise HDRI!)
        const ridgeRoll = new THREE.Mesh(
          new THREE.CylinderGeometry(0.068, 0.068, spanW + 0.14, 8),
          act3PeacockTileMat,
        );
        ridgeRoll.rotation.z = Math.PI * 0.5;
        ridgeRoll.position.set(midX, yBaseCoping + slopeRise + 0.05, zCenter);
        shadowParts.push(ridgeRoll);
        const ribGeo = new THREE.CylinderGeometry(0.036, 0.038, slopeLen + 0.04, 6);
        const dripGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.045, 6);
        const ribCount = Math.max(6, Math.round(spanW / 0.22));
        for (let ri = 0; ri < ribCount; ri++) {
          const rx = Math.min(xStart, xEnd) + ((ri + 0.5) / ribCount) * spanW;
          const rib = new THREE.Mesh(ribGeo, act3PeacockTileMat);
          rib.position.set(rx, yBaseCoping + slopeRise * 0.52 + 0.055, zCenter + halfDepth * 0.5);
          rib.rotation.x = Math.PI * 0.5 + slopeAng;
          shadowParts.push(rib);
          const drip = new THREE.Mesh(dripGeo, act3PeacockTileMat);
          drip.position.set(rx, yBaseCoping + 0.04, zCenter + halfDepth + 0.015);
          drip.rotation.x = Math.PI * 0.5;
          shadowParts.push(drip);
        }
      };

      // Unified permanent weathered terracotta courtyard wing-walls flanking Ertianmen's stone arch piers
      // (always present with grounded deep stone dado — ZERO camZ 1-frame pop & ZERO floating base gap!)
      const wingDadoTopY = 1.2;
      const wingDadoBotY = deepFloorY - yBase;
      const wingDadoH = Math.max(2.6, wingDadoTopY - wingDadoBotY);
      const wingDadoMidY = (wingDadoTopY + wingDadoBotY) * 0.5;
      for (const sd of [-1, 1] as const) {
        const cwW = 3.4;
        const cwStart = sd * (outerHalfW - 0.04);
        const cwEnd = sd * (outerHalfW + cwW - 0.04);
        const cwMidX = (cwStart + cwEnd) * 0.5;
        pushBox(shadowParts, cwW, wingDadoH, 0.76, act3DarkAshlarMat, cwMidX, wingDadoMidY, -0.04);
        pushBox(detailParts, cwW + 0.08, 0.12, 0.84, act3VoussoirMat, cwMidX, 1.24, -0.04);
        pushBox(shadowParts, cwW, 1.64, 0.58, act3CrimsonWallMat, cwMidX, 2.12, -0.04);
        addGlazedWallCoping(cwStart, cwEnd, 2.98, -0.04, 0.44);
      }

      // Full-Height Monumental Open Sun-Faded Dark-Oxblood Timber Gate Doors resting solidly on flat landing (ZERO balustrade clipping!)
      const doorBotY = 0.12;
      const doorTopY = springY + 0.3;
      const doorH = doorTopY - doorBotY;
      const doorMidY = (doorBotY + doorTopY) * 0.5;
      const doorW = 1.12;
      const doorZMid = -0.02;
      const plankCount = 5;
      const plankW = doorW / plankCount;

      for (const sd of [-1, 1] as const) {
        const doorX = sd * (innerHalfW - 0.04);
        const inward = -sd;
        // Dark weathered timber backing core (ZERO stark blue-navy metal edge frame!)
        pushBox(
          detailParts,
          0.055,
          doorH,
          doorW,
          act3WarmSoffitMat,
          doorX + sd * 0.015,
          doorMidY,
          doorZMid,
        );
        for (let p = 0; p < plankCount; p++) {
          const pz = doorZMid - doorW * 0.5 + (p + 0.5) * plankW;
          pushBox(
            detailParts,
            0.075,
            doorH - 0.04,
            plankW * 0.9,
            act3DoorWoodMat,
            doorX + inward * 0.02,
            doorMidY,
            pz,
          );
        }
        // Subtle oxidized antique-bronze vertical edge trims (warm matte dark bronze — NOT stark navy bars!)
        pushBox(
          detailParts,
          0.085,
          doorH + 0.02,
          0.048,
          act3DoorBronzeMat,
          doorX + inward * 0.024,
          doorMidY,
          doorZMid + doorW * 0.5 - 0.018,
        );
        pushBox(
          detailParts,
          0.085,
          doorH + 0.02,
          0.048,
          act3DoorBronzeMat,
          doorX + inward * 0.024,
          doorMidY,
          doorZMid - doorW * 0.5 + 0.018,
        );
        // 3 slim matte oxidized antique-bronze horizontal strap hinges
        for (const hy of [doorBotY + 0.3, doorMidY, doorTopY - 0.28] as const) {
          pushBox(
            detailParts,
            0.036,
            0.085,
            doorW * 0.95,
            act3DoorBronzeMat,
            doorX + inward * 0.055,
            hy,
            doorZMid,
          );
        }
        // Dense rows of authentic MATTE DARK OXIDIZED BRONZE Ming palace gate studs (ZERO shiny yellow balls!)
        for (let r = 0; r < 6; r++) {
          const by = doorBotY + 0.52 + (r / 5) * (doorH - 1.04);
          for (let c = 0; c < 5; c++) {
            const bz = doorZMid - doorW * 0.38 + (c / 4) * (doorW * 0.76);
            const boss = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), act3DoorBronzeMat);
            boss.scale.set(0.55, 1.0, 1.0);
            boss.position.set(doorX + inward * 0.064, by, bz);
            detailParts.push(boss);
          }
        }
        // Matte oxidized antique-bronze lion-head escutcheon plate & hanging ring knocker (铺首衔环)
        const escutcheon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.108, 0.118, 0.04, 10),
          act3DoorBronzeMat,
        );
        escutcheon.rotation.z = Math.PI * 0.5;
        escutcheon.position.set(doorX + inward * 0.068, doorMidY + 0.14, doorZMid + 0.18);
        detailParts.push(escutcheon);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.088, 0.017, 6, 12),
          act3DoorBronzeMat,
        );
        ring.rotation.y = Math.PI * 0.5;
        ring.position.set(doorX + inward * 0.09, doorMidY + 0.04, doorZMid + 0.18);
        detailParts.push(ring);
      }

      // Foreground Ornate Wrought-Iron Ming Palace Bracket Lanterns mounted cleanly on arch piers (world: x=±3.04, y=14.12, z=-170.56!)
      for (const sd of [-1, 1] as const) {
        addWallBracketLantern(sd * 3.04, 2.97, halfD + 0.06, 0.98);
      }

      // 4B. Upper Ming Cinnabar Gatehouse Story over Ertianmen Portal (sits cleanly ABOVE Shot B frame top 16.26m, visible behind Yitianmen in Shot A!)
      const towerW = 6.2;
      const towerH = 0.78;
      const towerD = 1.16;
      const towerBaseY = deckY + 0.12;
      const towerTopY = towerBaseY + towerH;
      pushBox(
        shadowParts,
        towerW,
        towerH,
        towerD,
        act3CrimsonWallMat,
        0,
        towerBaseY + towerH * 0.5,
        0,
      );

      for (const cx of [-2.98, -1.14, 1.14, 2.98] as const) {
        pushBox(
          shadowParts,
          0.16,
          towerH + 0.04,
          towerD + 0.08,
          woodMat,
          cx,
          towerBaseY + towerH * 0.5,
          0,
        );
      }
      for (const wx of [-2.06, 2.06] as const) {
        for (const faceDir of [1, -1] as const) {
          addShadowedLatticeWindow(
            wx,
            towerBaseY + 0.36,
            faceDir * (towerD * 0.5 + 0.02),
            1.26,
            0.44,
            faceDir,
          );
        }
      }
      pushBox(shadowParts, towerW + 0.24, 0.14, towerD + 0.14, woodMat, 0, towerTopY - 0.04, 0);
      addDougongFrieze(towerW, towerTopY - 0.05, towerD * 0.5 + 0.06, 9, 0.74, true);
      addTiltedPlaque(2.24, 0.62, towerBaseY + 0.34, halfD + 0.14, act3IronMat);

      // Sweeping Concave Ming Xieshan Roof crowning Ertianmen (maxLocalY ≈ 8.54, strictly > Yitianmen ~7.38 + 0.8!)
      addXieshanRoof(7.8, 0.96, 1.08, towerTopY + 0.05);
    } else {
      // === 三天门：明制重檐歇山御阙 (Cohesive Weathered Terracotta Facade + High Courtyard Wing-Walls with 3D Barrel-Tile Coping!) ===
      // Unified full-width weathered terracotta plastered lower facade seamlessly hugging the arched stone portal!
      const s3PlasterFacade = new THREE.Mesh(
        makeArchWallGeo(
          outerHalfW + 0.06,
          innerHalfW + 0.28,
          springY,
          archRise + 0.26,
          deckY - 0.04,
          depth + 0.12,
        ),
        act3CrimsonWallMat,
      );
      shadowParts.push(s3PlasterFacade);

      // Silky 31-stone carved weathered bluestone radial voussoirs + keystone standing proudly in front of the unified terracotta facade
      addRadialArchVoussoirs(innerHalfW, springY, archRise, depth + 0.14, 31, 0.34, 2.8, 0.16, 0.0);

      for (const sd of [-1, 1] as const) {
        // Grounded mossy stone dado skirting base along Santianmen's front & rear lower palace wall
        pushBox(
          detailParts,
          outerHalfW - innerHalfW + 0.16,
          1.2,
          depth + 0.28,
          act3AshlarMat,
          sd * (innerHalfW + (outerHalfW - innerHalfW) * 0.5),
          2.48,
          0,
        );
        pushBox(
          detailParts,
          outerHalfW - innerHalfW + 0.22,
          0.12,
          depth + 0.34,
          act3VoussoirMat,
          sd * (innerHalfW + (outerHalfW - innerHalfW) * 0.5),
          3.1,
          0,
        );

        // High-terrace Ming courtyard wing-wall resting cleanly BEHIND the airy upper stone balustrade,
        // stepped gracefully below the grand raised imperial arch deck while concealing Act 4's Hanbaiyu finials behind it!
        const wingW = 6.6;
        const wingX = sd * (outerHalfW + wingW * 0.5 - 0.05);
        pushBox(shadowParts, wingW + 0.12, 0.86, 0.58, act3AshlarMat, wingX, 3.16, 0);
        pushBox(shadowParts, wingW, 2.52, 0.5, act3CrimsonWallMat, wingX, 4.87, 0);
        pushBox(detailParts, wingW + 0.1, 0.1, 0.58, act3VoussoirMat, wingX, 3.58, 0);
        pushBox(detailParts, wingW + 0.1, 0.09, 0.58, woodMat, wingX, 6.14, 0);
        // Sculpted 3D pitched satin peacock-turquoise glazed barrel-tile wing-wall coping with rounded ridge roll!
        const cSlopeAng = Math.atan2(0.22, 0.38);
        const cSlopeLen = Math.hypot(0.38, 0.22);
        for (const fsd of [-1, 1] as const) {
          pushBox(
            shadowParts,
            wingW + 0.18,
            0.06,
            cSlopeLen + 0.05,
            act3PeacockTileMat,
            wingX,
            6.28,
            fsd * 0.19,
            { x: fsd * cSlopeAng },
          );
        }
        const s3RidgeRoll = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.065, wingW + 0.2, 8),
          act3PeacockTileMat,
        );
        s3RidgeRoll.rotation.z = Math.PI * 0.5;
        s3RidgeRoll.position.set(wingX, 6.42, 0);
        shadowParts.push(s3RidgeRoll);
        const s3RibGeo = new THREE.CylinderGeometry(0.035, 0.036, cSlopeLen, 6);
        for (let ri = 0; ri < 22; ri++) {
          const rx = wingX - wingW * 0.48 + (ri / 21) * (wingW * 0.96);
          const rm = new THREE.Mesh(s3RibGeo, act3PeacockTileMat);
          rm.position.set(rx, 6.31, 0.2);
          rm.rotation.x = Math.PI * 0.5 + cSlopeAng;
          shadowParts.push(rm);
        }

        // Twin Warm Glowing Palace Wall-Bracket Sconces mounted flush on s3PlasterFacade (z = halfD + 0.06 = 0.83) flanking Santianmen's arch!
        addWallBracketLantern(sd * 3.84, 6.55, halfD + 0.06, 0.98);
      }

      // === Lower Imperial Pavilion Story (compact stately Ming proportions keeping double-eave roof 100% framed through Ertianmen!) ===
      const lowW = 8.0;
      const lowH = 0.58;
      const lowD = 1.38;
      const lowBaseY = deckY + 0.1;
      const lowTopY = lowBaseY + lowH;
      pushBox(shadowParts, lowW, lowH, lowD, act3CrimsonWallMat, 0, lowBaseY + lowH * 0.5, 0);
      for (const cx of [-3.88, -1.84, 1.84, 3.88] as const) {
        pushBox(shadowParts, 0.16, lowH + 0.04, lowD + 0.08, woodMat, cx, lowBaseY + lowH * 0.5, 0);
      }
      // Dark recessed shadowed Ming timber latticework (ZERO glaring yellow window boxes!)
      for (const wx of [-2.86, 2.86] as const) {
        for (const faceDir of [1, -1] as const) {
          addShadowedLatticeWindow(
            wx,
            lowBaseY + 0.29,
            faceDir * (lowD * 0.5 + 0.02),
            1.36,
            0.36,
            faceDir,
          );
        }
      }
      pushBox(shadowParts, lowW + 0.34, 0.12, lowD + 0.14, woodMat, 0, lowTopY - 0.04, 0);
      addDougongFrieze(lowW, lowTopY - 0.04, lowD * 0.5 + 0.07, 13, 0.84, true);
      addTiltedPlaque(2.14, 0.54, lowBaseY + 0.3, halfD + 0.18, act3AntiqueBronzeMat);

      // Sweeping Lower Concave Ming Xieshan Glazed Roof
      addXieshanRoof(9.6, 1.2, 0.64, lowTopY + 0.02);

      // === Upper Imperial Clerestory Story + Sweeping Upper Xieshan Roof (world top ≈ 23.63m < Ertianmen 23.67m view cone, localY ≈ 11.88 > Ertianmen + 1.0!) ===
      const upW = 5.8;
      const upH = 0.66;
      const upD = 1.14;
      const upBaseY = lowTopY + 0.58;
      const upTopY = upBaseY + upH;
      pushBox(shadowParts, upW, upH, upD, act3CrimsonWallMat, 0, upBaseY + upH * 0.5, 0);
      for (const cx of [-2.8, -1.2, 1.2, 2.8] as const) {
        pushBox(shadowParts, 0.14, upH + 0.04, upD + 0.08, woodMat, cx, upBaseY + upH * 0.5, 0);
      }
      addShadowedLatticeWindow(0, upBaseY + 0.33, upD * 0.5 + 0.02, 1.12, 0.36, 1);
      for (const wx of [-2.0, 2.0] as const) {
        for (const faceDir of [1, -1] as const) {
          addShadowedLatticeWindow(
            wx,
            upBaseY + 0.33,
            faceDir * (upD * 0.5 + 0.02),
            0.96,
            0.34,
            faceDir,
          );
        }
      }
      pushBox(shadowParts, upW + 0.28, 0.12, upD + 0.14, woodMat, 0, upTopY - 0.04, 0);
      addDougongFrieze(upW, upTopY - 0.04, upD * 0.5 + 0.07, 11, 0.82, true);

      // Sweeping Upper Concave Ming Xieshan Glazed Roof with Curled Bronze Chiwen & Ridge Beasts
      addXieshanRoof(7.6, 1.12, 1.28, upTopY + 0.04);
    }

    addMergedByMaterial(g, shadowParts, { castShadow: true, receiveShadow: true });
    addMergedByMaterial(g, detailParts, { castShadow: false, receiveShadow: true });

    root.add(g);
    return g;
  }

  // Authentic Wudang Three Heaven Gates elevation sequence calibrated for BOTH Shot A (3-tier ascending Xieshan roofs)
  // AND Shot B (Foreground Shadowed Arch -> Midground Nested Stone Arch w/ Side Lanterns -> Distant Double-Eave Santianmen!)
  const HEAVEN_GATE_SPECS: readonly HeavenGateSpec[] = [
    {
      name: 'HeavenGate_1_Yitianmen',
      style: 'stone-fortress',
      zPos: -164.0,
      yBase: TERRACE3_Y + 0.62,
      innerHalfW: 3.05,
      outerHalfW: 4.08,
      springY: 2.38,
      archRise: 1.96,
      deckY: 5.3,
      depth: 1.38,
      title: '一 天 门',
      subTitle: '越朝天宫 · 人神分界',
      plaqueRotX: 0.15,
      plaqueColors: {
        bg: '#1f1c18',
        border: '#c2a05e',
        fg: '#f3ead6',
        subFg: 'rgba(218, 190, 130, 0.82)',
      },
    },
    {
      name: 'HeavenGate_2_Ertianmen',
      style: 'cinnabar-tower',
      zPos: -171.6,
      yBase: TERRACE3_Y + 1.95,
      innerHalfW: 2.74,
      outerHalfW: 3.44,
      springY: 3.16,
      archRise: 2.28,
      deckY: 6.18,
      depth: 1.24,
      title: '二 天 门',
      subTitle: '穿云绝阶 · 破雾见松',
      plaqueRotX: 0.16,
      plaqueColors: {
        bg: '#1c1714',
        border: '#cba65d',
        fg: '#f6e4b5',
        subFg: 'rgba(222, 188, 122, 0.84)',
      },
    },
    {
      name: 'HeavenGate_3_Santianmen',
      style: 'imperial-double-eave',
      zPos: -184.2,
      yBase: TERRACE3_Y + 2.55,
      innerHalfW: 2.68,
      outerHalfW: 5.12,
      springY: 5.45,
      archRise: 2.55,
      deckY: 8.48,
      depth: 1.54,
      title: '三 天 门',
      subTitle: '凌空天关 · 直指太和',
      plaqueRotX: 0.17,
      plaqueColors: {
        bg: '#1c1411',
        border: '#d8b464',
        fg: '#ffedb6',
        subFg: 'rgba(236, 200, 128, 0.88)',
      },
    },
  ];

  for (const spec of HEAVEN_GATE_SPECS) {
    const gateGrp = buildHeavenGate(spec);
    freezeStaticSubtree(gateGrp);
  }
  freezeStaticSubtree(stairSpineGroup);

  // Upgrade every Heaven Gate roof tier cleanly to the Blender-sculpted Concave Ming Xieshan Roof GLB once loaded!
  onMingXieshanRoofReady((kit) => {
    const makeRoofMesh = (
      part: { readonly geometry: THREE.BufferGeometry; readonly matrix: THREE.Matrix4 },
      mat: THREE.Material,
      castShadow: boolean,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(part.geometry, mat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(part.matrix);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      return m;
    };
    for (const slot of xieshanRoofSlots) {
      slot.fallbackGroup.visible = false;
      slot.fallbackGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      slot.fallbackGroup.parent?.remove(slot.fallbackGroup);
      const roofGrp = new THREE.Group();
      roofGrp.position.set(slot.x, slot.y, slot.z);
      // Canonical ming_xieshan_roof.glb dimensions: width=10.0, depth=2.76, rise=1.48
      roofGrp.scale.set(slot.width / 10.0, slot.rise / 1.48, slot.depth / 2.76);
      roofGrp.add(
        makeRoofMesh(kit.tiles, act3PeacockTileMat, true),
        makeRoofMesh(kit.timber, act3WarmSoffitMat, false),
        makeRoofMesh(kit.bronze, act3AntiqueBronzeMat, true),
      );
      const inheritedMask = slot.parent.layers.mask;
      roofGrp.traverse((o) => {
        o.layers.mask = inheritedMask;
      });
      slot.parent.add(roofGrp);
      roofGrp.matrixAutoUpdate = false;
      roofGrp.updateMatrix();
      roofGrp.updateMatrixWorld(true);
    }
  });

  // Batch all 10 Stairway 3 karst spires strictly OUTSIDE cheek-walls (min |x| >= 4.05m) into 1 draw call
  const stair3KarstSpecs = [];
  for (const sd of [-1, 1] as const) {
    stair3KarstSpecs.push(
      {
        cx: sd * 6.08,
        cz: -165.0,
        rx: 1.72,
        rz: 2.15,
        yTop: TERRACE3_Y - 0.35,
        yBot: 1.8,
        segs: 26,
        tiers: 10,
        seed: 71.1 + sd * 3,
        taperPow: 0.88,
        rectPow: 1.55,
        skewX: sd * 1.15,
      },
      {
        cx: sd * 7.85,
        cz: -166.4,
        rx: 1.65,
        rz: 2.25,
        yTop: TERRACE3_Y - 1.55,
        yBot: 1.4,
        segs: 24,
        tiers: 9,
        seed: 73.2 + sd * 4,
        taperPow: 0.92,
        rectPow: 1.5,
        skewX: sd * 1.45,
      },
      {
        cx: sd * 6.24,
        cz: -172.4,
        rx: 1.82,
        rz: 2.55,
        yTop: TERRACE3_Y - 0.45,
        yBot: 3.0,
        segs: 26,
        tiers: 10,
        seed: 75.4 + sd * 3,
        taperPow: 0.88,
        rectPow: 1.55,
        skewX: sd * 1.3,
      },
      {
        cx: sd * 8.15,
        cz: -173.8,
        rx: 1.75,
        rz: 2.4,
        yTop: TERRACE3_Y - 0.95,
        yBot: 2.4,
        segs: 24,
        tiers: 9,
        seed: 77.6 + sd * 4,
        taperPow: 0.92,
        rectPow: 1.5,
        skewX: sd * 1.55,
      },
      {
        cx: sd * 6.42,
        cz: -180.2,
        rx: 1.88,
        rz: 2.75,
        yTop: TERRACE3_Y + 0.55,
        yBot: 4.6,
        segs: 26,
        tiers: 10,
        seed: 79.8 + sd * 3,
        taperPow: 0.88,
        rectPow: 1.55,
        skewX: sd * 1.4,
      },
    );
  }
  addMergedKarstCrags(root, stair3KarstSpecs);

  /* --------------------------------------------------------------------------
     3D. WISPY TRANSLUCENT GOLDEN MORNING MIST + DRAMATIC UPPER-LEFT VOLUMETRIC GOD-RAYS
         Strictly avoids opaque white fog walls — upper stone treads & Santianmen arch
         stay clearly readable while golden morning god-rays slant through Gate 2!
     -------------------------------------------------------------------------- */
  function makePartingMistMat(
    tex: THREE.Texture,
    floorY = TERRACE3_Y + 2.0,
    {
      baseDensity = 0.28,
      warmGlow = 0.62,
      ceilingY = 999.0,
      clipRightX = 999.0,
      clipLeftX = -999.0,
    }: {
      readonly baseDensity?: number;
      readonly warmGlow?: number;
      readonly ceilingY?: number;
      readonly clipRightX?: number;
      readonly clipLeftX?: number;
    } = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpen: { value: 0.0 },
        uDensity: { value: baseDensity },
        uFloorY: { value: floorY },
        uCeilingY: { value: ceilingY },
        uWarmGlow: { value: warmGlow },
        uClipRightX: { value: clipRightX },
        uClipLeftX: { value: clipLeftX },
      },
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
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpen;
        uniform float uDensity;
        uniform float uFloorY;
        uniform float uCeilingY;
        uniform float uWarmGlow;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;

        float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float mNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec2 driftUv = vUv + vec2(sin(uTime * 0.14 + vUv.y * 3.0) * 0.028, 0.0);
          vec4 s = texture2D(uMap, clamp(driftUv, vec2(0.002), vec2(0.998)));
          if (s.a < 0.012) discard;

          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(2.0, 7.6, camDist);
          float faceFade = pow(max(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.0001), 0.52);
          float uvEdge = smoothstep(0.0, 0.20, vUv.x) * smoothstep(0.0, 0.20, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.24, 1.0 - vUv.y);

          // Multi-octave lacy wispy breakup — keeps central steps & Santianmen arch interior clearly visible!
          float w1 = mNoise(vec2(vUv.x * 5.8 - uTime * 0.12, vUv.y * 4.0 + 1.4));
          float w2 = mNoise(vec2(vUv.x * 11.4 + uTime * 0.08, vUv.y * 7.6 + 3.2));
          float wisp = smoothstep(0.24, 0.86, w1 * 0.65 + w2 * 0.35);
          // Soft center parting right along the central stair axis so steps never wash out into solid white!
          float centerThin = mix(0.46, 1.0, smoothstep(0.4, 3.2, abs(vW.x)));

          float stairClear = uFloorY > -500.0 ? smoothstep(uFloorY - 0.35, uFloorY + 0.85, vW.y) : 1.0;
          float ceilClear = uCeilingY < 500.0 ? (1.0 - smoothstep(uCeilingY - 1.55, uCeilingY, vW.y)) : 1.0;
          float corrClear = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.4, uClipRightX, vW.x)) : 1.0)
                          * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.4, vW.x) : 1.0);

          float topSun = smoothstep(0.14, 0.88, vUv.y);
          vec3 belly = vec3(0.76, 0.72, 0.64);
          vec3 goldRim = mix(vec3(1.04, 0.94, 0.74), vec3(1.10, 0.82, 0.46), clamp(uWarmGlow, 0.0, 1.0));
          vec3 col = mix(vec3(1.0), pow(max(s.rgb, vec3(0.001)), vec3(0.84)), 0.50)
                   * mix(belly, goldRim, 0.36 + 0.64 * topSun);

          float alpha = s.a * wisp * centerThin * uDensity * (1.0 - uOpen * 0.9) * nearFade * faceFade * uvEdge * stairClear * ceilClear * corrClear;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.36));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  // Dramatic Upper-Left Diagonal Golden Morning Volumetric God-Rays slanting through Gate 2 onto Upper-Right Stairs!
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.88 },
      uStairZ0: { value: STAIR3_Z0 },
      uStairZ1: { value: STAIR3_Z1 },
      uTerrace3Y: { value: TERRACE3_Y },
      uTerrace4Y: { value: TERRACE4_Y },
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
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStairZ0;
      uniform float uStairZ1;
      uniform float uTerrace3Y;
      uniform float uTerrace4Y;
      varying vec2 vUv;
      varying vec3 vW;
      float rHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x),
          mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        if (uIntensity < 0.004) discard;
        // Ultra-soft feathered volumetric golden mist-sunlight scattering (ZERO ruler-striped hard card edges!)
        float cx = (vUv.x - 0.5) * 2.0;
        float envX = exp(-(cx * cx) * 3.8) * smoothstep(0.0, 0.24, vUv.x) * smoothstep(0.0, 0.24, 1.0 - vUv.x);
        float envY = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
        // Soft billowing organic mountain-mist light drift instead of periodic ruler sine stripes!
        float mist1 = rNoise(vec2(vUv.x * 3.4 - uTime * 0.08, vUv.y * 2.2 + 0.8));
        float mist2 = rNoise(vec2(vUv.x * 6.8 + uTime * 0.05, vUv.y * 4.5 + 2.4));
        float broadBeam = exp(-((cx + 0.18) * (cx + 0.18)) * 6.5) * 0.65
                        + exp(-((cx - 0.24) * (cx - 0.24)) * 7.5) * 0.52;
        float organicVolume = (0.48 + 0.52 * broadBeam) * (0.58 + 0.28 * mist1 + 0.14 * mist2);
        float stairT = clamp((uStairZ0 - vW.z) / max(uStairZ0 - uStairZ1, 0.001), 0.0, 1.0);
        float stairY = mix(uTerrace3Y, uTerrace4Y, stairT);
        float stairClear = smoothstep(stairY - 0.20, stairY + 1.05, vW.y);
        // Fade softly below Santianmen's arch crown & plaque so 三天门 stays razor-crisp!
        float plaqueClear = 1.0 - smoothstep(15.4, 17.1, vW.y);
        float nearFade = smoothstep(1.8, 5.4, length(cameraPosition - vW));
        float alpha = envX * envY * organicVolume * stairClear * plaqueClear * nearFade * uIntensity * 0.155;
        if (alpha < 0.003) discard;
        vec3 rayCol = mix(vec3(1.24, 0.98, 0.58), vec3(1.30, 1.14, 0.86), smoothstep(0.22, 0.88, vUv.y));
        gl_FragColor = vec4(rayCol, clamp(alpha, 0.0, 0.21));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Soft volumetric golden morning sunlight scattering drifting organically from upper-left misty terrace across stairs (3 -> 1 draw!)
  const gateRayParts: THREE.Mesh[] = [];
  for (const [gx, gy, gz, w, h, rotZ] of [
    [-1.15, TERRACE3_Y + 4.9, -175.4, 3.2, 7.2, -0.56],
    [-1.75, TERRACE3_Y + 5.3, -177.6, 3.6, 7.6, -0.55],
    [-2.45, TERRACE3_Y + 5.7, -180.0, 3.8, 7.6, -0.54],
  ] as const) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.1, 0.06, rotZ);
    gateRayParts.push(ray);
  }
  const gateRayMeshes = addMergedByMaterial(root, gateRayParts);
  for (const ray of gateRayMeshes) {
    ray.renderOrder = 4;
    ray.visible = false;
    ray.matrixAutoUpdate = false;
    ray.updateMatrix();
  }

  // Strictly outside forbidden gate Z-envelopes: [-164.7,-163.3], [-173.1,-170.9], [-181.2,-178.8] AND clear of -184.2!
  // Warm sunlit golden morning mist veiling the stepped stone terraces organically!
  const gateMistCurtains: GateMistCurtain[] = [];
  const gateVeilSpecs: readonly GateVeilSpec[] = [
    {
      cz: -176.8,
      cy: TERRACE3_Y + 5.1,
      cw: 7.2,
      ch: 3.4,
      texIdx: 0,
      baseX: -4.2,
      side: -1,
      spread: 4.8,
      lift: 0.7,
      density: 0.24,
      warm: 0.9,
      ceilingY: TERRACE3_Y + 7.2,
    },
    {
      cz: -181.8,
      cy: TERRACE3_Y + 6.0,
      cw: 8.2,
      ch: 3.6,
      texIdx: 2,
      baseX: -4.4,
      side: -1,
      spread: 5.4,
      lift: 0.9,
      density: 0.26,
      warm: 0.92,
      ceilingY: TERRACE3_Y + 7.8,
    },
    {
      cz: -182.2,
      cy: TERRACE3_Y + 5.7,
      cw: 7.4,
      ch: 3.2,
      texIdx: 1,
      baseX: 4.4,
      side: 1,
      spread: 5.2,
      lift: 0.8,
      density: 0.18,
      warm: 0.76,
      ceilingY: TERRACE3_Y + 7.4,
    },
    // Sunlit valley flank clouds strictly outside |x| > 4.2m
    {
      cz: -175.2,
      cy: TERRACE3_Y + 4.4,
      cw: 24.0,
      ch: 11.0,
      texIdx: 2,
      baseX: -13.0,
      side: -1,
      spread: 6.4,
      lift: -1.4,
      density: 0.62,
      warm: 0.48,
      flank: true,
    },
    {
      cz: -175.6,
      cy: TERRACE3_Y + 4.5,
      cw: 24.0,
      ch: 11.0,
      texIdx: 3,
      baseX: 13.0,
      side: 1,
      spread: 6.4,
      lift: -1.4,
      density: 0.62,
      warm: 0.48,
      flank: true,
    },
    {
      cz: -177.5,
      cy: TERRACE4_Y - 1.1,
      cw: 26.0,
      ch: 11.6,
      texIdx: 1,
      baseX: -14.0,
      side: -1,
      spread: 7.4,
      lift: -2.0,
      density: 0.66,
      warm: 0.56,
      flank: true,
    },
    {
      cz: -177.9,
      cy: TERRACE4_Y - 1.0,
      cw: 26.0,
      ch: 11.6,
      texIdx: 0,
      baseX: 14.0,
      side: 1,
      spread: 7.4,
      lift: -2.0,
      density: 0.66,
      warm: 0.56,
      flank: true,
    },
    // Soft natural dawn clouds behind Santianmen (-184.2) cushioning transition to 1612M Summit & parting smoothly on approach!
    {
      cz: -185.6,
      cy: TERRACE4_Y + 1.15,
      cw: 14.0,
      ch: 4.8,
      texIdx: 1,
      baseX: -1.8,
      side: -1,
      spread: 7.5,
      lift: 0.8,
      density: 0.42,
      warm: 0.68,
      ceilingY: TERRACE4_Y + 3.2,
    },
    {
      cz: -186.0,
      cy: TERRACE4_Y + 1.25,
      cw: 14.0,
      ch: 4.8,
      texIdx: 2,
      baseX: 1.8,
      side: 1,
      spread: 7.5,
      lift: 0.8,
      density: 0.42,
      warm: 0.68,
      ceilingY: TERRACE4_Y + 3.2,
    },
    {
      cz: -186.4,
      cy: TERRACE4_Y - 0.5,
      cw: 28.0,
      ch: 11.5,
      texIdx: 3,
      baseX: -14.8,
      side: -1,
      spread: 8.2,
      lift: -2.4,
      density: 0.68,
      warm: 0.64,
      flank: true,
    },
    {
      cz: -186.8,
      cy: TERRACE4_Y - 0.4,
      cw: 28.0,
      ch: 11.5,
      texIdx: 2,
      baseX: 14.8,
      side: 1,
      spread: 8.2,
      lift: -2.4,
      density: 0.68,
      warm: 0.64,
      flank: true,
    },
  ];

  for (const vs of gateVeilSpecs) {
    const stairT = THREE.MathUtils.clamp((STAIR3_Z0 - vs.cz) / (STAIR3_Z0 - STAIR3_Z1), 0, 1);
    // Keep every mist veil behind Santianmen (vs.cz < STAIR3_Z1) softly feathered above Terrace 4's Sky-Mirror surface (ZERO hard waterline cut!)
    const stairFloorY =
      vs.cz < STAIR3_Z1
        ? TERRACE4_Y + 0.4
        : vs.flank
          ? -999.0
          : TERRACE3_Y + stairT * (TERRACE4_Y - TERRACE3_Y);
    const tex = puffTexs[vs.texIdx % puffTexs.length] ?? photoFallbackTex;
    const mMat = makePartingMistMat(tex, stairFloorY, {
      baseDensity: vs.density,
      warmGlow: vs.warm,
      ceilingY: vs.ceilingY ?? 999.0,
      clipRightX: vs.flank && vs.side < 0 ? -4.2 : 999.0,
      clipLeftX: vs.flank && vs.side > 0 ? 4.2 : -999.0,
    });
    registerPuffUniform(vs.texIdx, mMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(vs.cw, vs.ch), mMat);
    mesh.position.set(vs.baseX, vs.cy, vs.cz);
    mesh.renderOrder = 3;
    mesh.visible = false;
    root.add(mesh);
    gateMistCurtains.push({
      mesh,
      mat: mMat,
      z: vs.cz,
      baseX: vs.baseX,
      baseY: vs.cy,
      side: vs.side,
      spread: vs.spread,
      lift: vs.lift,
      baseDensity: vs.density,
      baseWarm: vs.warm,
    });
  }

  function setFarHidden(): void {
    for (const cur of gateMistCurtains) cur.mesh.visible = false;
    for (const ray of gateRayMeshes) ray.visible = false;
    for (const ap of archCloudPuffMeshes) ap.mesh.visible = false;
  }

  function update(
    t: number,
    camZ: number,
    {
      mistGateMix = 0,
      summitMix = 0,
      dawn = null,
      reducedMotion = false,
      lowTier = false,
    }: ThreeHeavenGatesUpdateOptions = {},
  ): void {
    const rimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const ridgeLit = dawn ? dawn.ridgeGlintMix : summitMix;
    const driftScale = reducedMotion ? 0.0 : 1.0;

    const gateBayPresence =
      THREE.MathUtils.smoothstep(-camZ, 152.0, 163.5) *
      (1.0 - THREE.MathUtils.smoothstep(-camZ, 183.0, 192.0));
    const rayIntensity =
      lowTier || reducedMotion
        ? 0.0
        : Math.max(0.92 * gateBayPresence, 0.78 * mistGateMix, 0.52 * rimWarm + 0.3 * ridgeLit);

    const showRays = rayIntensity > 0.004 && camZ < -148.0 && camZ > -194.0;
    for (const ray of gateRayMeshes) ray.visible = showRays;
    if (showRays) {
      gateRayMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      gateRayMat.uniforms.uIntensity!.value = rayIntensity;
    }
    const mistApproach = THREE.MathUtils.smoothstep(-camZ, 118.0, 146.0);
    const showMistZone = mistApproach > 0.005;
    for (const ap of archCloudPuffMeshes) {
      const distAhead = camZ - ap.z;
      const openVal =
        distAhead <= 1.0 ? 1.0 : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 10.6);
      const vis = showMistZone && openVal < 0.995;
      ap.mesh.visible = vis;
      if (!vis) continue;
      ap.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      ap.mat.uniforms.uOpen!.value = openVal;
      ap.mat.uniforms.uFade!.value = mistApproach;
      ap.mesh.position.x =
        ap.baseX + ap.side * openVal * 3.8 + Math.sin(t * 0.24 + ap.baseX) * 0.22 * driftScale;
    }

    for (const cur of gateMistCurtains) {
      const distAhead = camZ - cur.z;
      const openVal =
        distAhead <= 1.0 ? 1.0 : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 10.6);
      const vis = showMistZone && openVal < 0.995;
      cur.mesh.visible = vis;
      if (!vis) continue;
      cur.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      cur.mat.uniforms.uOpen!.value = openVal;
      cur.mat.uniforms.uDensity!.value =
        cur.baseDensity * mistApproach * (0.88 + 0.14 * mistGateMix);
      cur.mat.uniforms.uWarmGlow!.value = Math.max(
        cur.baseWarm * 0.64,
        cur.baseWarm * rimWarm + 0.28 * ridgeLit * openVal,
      );
      cur.mesh.position.x =
        cur.baseX +
        cur.side * openVal * cur.spread +
        Math.sin(t * 0.22 + cur.z) * 0.42 * driftScale;
      cur.mesh.position.y =
        cur.baseY + openVal * cur.lift + Math.cos(t * 0.18 + cur.z * 0.7) * 0.12 * driftScale;
    }
  }

  return {
    STAIR3_Z0,
    STAIR3_Z1,
    setFarHidden,
    update,
  };
}
