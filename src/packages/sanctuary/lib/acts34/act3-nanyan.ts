import * as THREE from 'three';
import {
  TERRACE2_Y as DEFAULT_TERRACE2_Y,
  TERRACE3_Y as DEFAULT_TERRACE3_Y,
} from '../../../topography';
import { loadCachedSanctuaryGltf, notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import type { Acts34HelpersPort, Acts34SharedCraft } from './shared-craft';

/**
 * acts34/act3-nanyan.ts — Zixiao Rear Courtyard, 14-Step Stairway 2,
 * and Act 3 Nanyan Cliff Mirror Gallery (南岩绝壁 · 1050M · 龙头香).
 *
 * All heavy Act 3 assets (/models/nanyan_cliff_pine.glb, quartzite PBR maps,
 * Dragon-Head Incense, HeXi Caihua, & Wudang canyon cliff/peak panoramas) are
 * strictly deferred behind idempotent ensureAct3AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface BuildAct3NanyanOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly helpers?: Acts34HelpersPort;
  readonly TERRACE2_Y?: number;
  readonly TERRACE3_Y?: number;
  readonly interactables?: THREE.Object3D[];
}

export interface Act3NanyanUpdateOptions {
  readonly nanyanMix?: number;
  readonly mistGateMix?: number;
}

export interface Act3NanyanController {
  readonly dragonArtifactGroup: THREE.Group;
  triggerDragonIncense(): void;
  ensureAct3AssetsLoaded(): void;
  setFarHidden(): void;
  update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    camZ: number,
    options?: Act3NanyanUpdateOptions,
  ): void;
}

interface DeferredPhotoBinding {
  readonly url: string;
  readonly mat: THREE.ShaderMaterial;
}

interface CliffMistRibbon {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly baseX: number;
  readonly baseOp: number;
  readonly phase: number;
}

export function buildAct3Nanyan({
  root,
  shared,
  helpers = {},
  TERRACE2_Y = DEFAULT_TERRACE2_Y,
  TERRACE3_Y = DEFAULT_TERRACE3_Y,
  interactables = [],
}: BuildAct3NanyanOptions): Act3NanyanController {
  const {
    darkBronzeMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3PeacockEaveMats,
    act3WarmSoffitMat,
    act3CenserBronzeMat,
    act3DragonStoneMat,
    act3AntiqueBronzeMat,
    act3IronMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    ensureAct3CraftTexturesLoaded,
    onMingXieshanRoofReady,
    addMergedKarstCrags,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeCutoutCliffMat,
    makeRealCloudPuffMat,
  } = shared;
  const { makeMingCurvedEaveGeo } = helpers;
  const woodMat = act3WarmSoffitMat;

  /* ==========================================================================
     1. ZIXIAO REAR SUNLIT MOUNTAIN COURTYARD (紫霄后庭云台, z = -103.5 -> -108.8, y = 5.32m)
        + MONOTONIC 14-STEP CLOUD STAIRWAY (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
        Weathered mossy Ming dressed ashlar stone steps & parapets (zero garish gold stripes!)
     ========================================================================== */
  const ZIXIAO_REAR_Y = TERRACE2_Y + 1.72; // 5.32m — flush with Zixiao Main Hall sanctuary floor!
  const REAR_DECK_Z0 = -103.52;
  const STAIR2_Z0 = -108.8;
  const STAIR2_Z1 = -121.2;

  const rearDeckLen = REAR_DECK_Z0 - STAIR2_Z0;
  const rearDeckMidZ = (REAR_DECK_Z0 + STAIR2_Z0) * 0.5;
  const act3StaticCastRecv: THREE.Mesh[] = [];
  const act3StaticRecv: THREE.Mesh[] = [];
  const act3StaticNoShadow: THREE.Mesh[] = [];
  const pushStaticBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    opts?: {
      readonly castShadow?: boolean;
      readonly receiveShadow?: boolean;
      readonly rotX?: number;
      readonly rotY?: number;
    },
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (opts?.rotX) m.rotation.x = opts.rotX;
    if (opts?.rotY) m.rotation.y = opts.rotY;
    if (opts?.castShadow) {
      act3StaticCastRecv.push(m);
    } else if (opts?.receiveShadow) {
      act3StaticRecv.push(m);
    } else {
      act3StaticNoShadow.push(m);
    }
  };

  pushStaticBox(11.0, 0.34, rearDeckLen, act3AshlarMat, 0, ZIXIAO_REAR_Y - 0.17, rearDeckMidZ, {
    receiveShadow: true,
  });
  pushStaticBox(10.8, 0.72, rearDeckLen, act3DarkAshlarMat, 0, ZIXIAO_REAR_Y - 0.68, rearDeckMidZ);

  for (const sd of [-1, 1] as const) {
    // Dressed stone side parapets & return walls cleanly docked into Stairway 2 newels
    pushStaticBox(
      0.28,
      0.62,
      rearDeckLen,
      act3AshlarMat,
      sd * 5.25,
      ZIXIAO_REAR_Y + 0.31,
      rearDeckMidZ,
    );
    pushStaticBox(
      0.34,
      0.07,
      rearDeckLen + 0.04,
      act3VoussoirMat,
      sd * 5.25,
      ZIXIAO_REAR_Y + 0.655,
      rearDeckMidZ,
    );
    pushStaticBox(
      2.03,
      0.62,
      0.28,
      act3AshlarMat,
      sd * 4.105,
      ZIXIAO_REAR_Y + 0.31,
      STAIR2_Z0 + 0.12,
    );
    pushStaticBox(
      2.01,
      0.07,
      0.34,
      act3VoussoirMat,
      sd * 4.095,
      ZIXIAO_REAR_Y + 0.655,
      STAIR2_Z0 + 0.12,
    );

    for (const pz of [-104.6, -106.7, -108.65] as const) {
      pushStaticBox(0.26, 0.82, 0.26, act3DarkAshlarMat, sd * 5.25, ZIXIAO_REAR_Y + 0.41, pz);
      pushStaticBox(0.32, 0.07, 0.32, act3VoussoirMat, sd * 5.25, ZIXIAO_REAR_Y + 0.855, pz);
    }
    buildMinimalLantern(sd * 3.55, ZIXIAO_REAR_Y + 0.02, STAIR2_Z0 + 0.42, 0.82, true);
  }

  // 14 Broad Monotonic Mossy Stone Cloud Steps (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
  const STEP2_COUNT = 14;
  const step2Run = (STAIR2_Z0 - STAIR2_Z1) / STEP2_COUNT;
  const step2Rise = (TERRACE3_Y - ZIXIAO_REAR_Y) / STEP2_COUNT;

  for (let i = 0; i < STEP2_COUNT; i++) {
    const yTop = ZIXIAO_REAR_Y + (i + 1) * step2Rise;
    const zMid = STAIR2_Z0 - (i + 0.5) * step2Run;
    const stepH = step2Rise + 0.48;
    pushStaticBox(5.6, stepH, step2Run + 0.04, act3AshlarMat, 0, yTop - stepH * 0.5, zMid, {
      receiveShadow: true,
    });
    if (i === 4 || i === 8) {
      for (const sd of [-1, 1] as const) {
        pushStaticBox(0.15, 0.78, 0.15, darkBronzeMat, sd * 2.94, yTop + 0.39, zMid);
        pushStaticBox(0.2, 0.05, 0.2, act3VoussoirMat, sd * 2.94, yTop + 0.8, zMid);
      }
    }
  }

  const s2Len = Math.hypot(STAIR2_Z0 - STAIR2_Z1, TERRACE3_Y - ZIXIAO_REAR_Y);
  const s2Ang = Math.atan2(TERRACE3_Y - ZIXIAO_REAR_Y, STAIR2_Z0 - STAIR2_Z1);
  const s2YMid = (ZIXIAO_REAR_Y + TERRACE3_Y) * 0.5;
  const s2ZMid = (STAIR2_Z0 + STAIR2_Z1) * 0.5;

  pushStaticBox(6.0, 1.48, s2Len - 0.12, act3DarkAshlarMat, 0, s2YMid - 0.86, s2ZMid, {
    rotX: s2Ang,
  });

  const rootKarstSpecs = [
    {
      cx: 0.0,
      cz: -112.4,
      rx: 4.1,
      rz: 2.7,
      yTop: ZIXIAO_REAR_Y - 0.85,
      yBot: 1.0,
      segs: 18,
      tiers: 7,
      seed: 31.4,
      taperPow: 1.05,
    },
    {
      cx: 0.0,
      cz: -118.4,
      rx: 4.3,
      rz: 2.7,
      yTop: ZIXIAO_REAR_Y + 1.05,
      yBot: 1.2,
      segs: 18,
      tiers: 7,
      seed: 35.9,
      taperPow: 1.08,
    },
  ];

  for (const sd of [-1, 1] as const) {
    pushStaticBox(
      0.26,
      0.36,
      s2Len - 0.12,
      act3AshlarMat,
      sd * 2.94,
      s2YMid + 0.06,
      s2ZMid - 0.04,
      {
        rotX: s2Ang,
      },
    );
    pushStaticBox(
      0.06,
      0.036,
      s2Len - 0.1,
      act3AntiqueBronzeMat,
      sd * 2.94,
      s2YMid + 0.78,
      s2ZMid - 0.03,
      { rotX: s2Ang },
    );
    pushStaticBox(
      0.34,
      0.86,
      0.34,
      act3AshlarMat,
      sd * 2.94,
      ZIXIAO_REAR_Y + 0.43,
      STAIR2_Z0 + 0.04,
    );
    pushStaticBox(
      0.4,
      0.07,
      0.4,
      act3VoussoirMat,
      sd * 2.94,
      ZIXIAO_REAR_Y + 0.895,
      STAIR2_Z0 + 0.04,
    );
    pushStaticBox(0.36, 0.86, 0.36, act3AshlarMat, sd * 2.94, TERRACE3_Y + 0.43, STAIR2_Z1 - 0.06);
    pushStaticBox(
      0.42,
      0.07,
      0.42,
      act3VoussoirMat,
      sd * 2.94,
      TERRACE3_Y + 0.895,
      STAIR2_Z1 - 0.06,
    );
  }

  // Dry bluestone entry threshold apron at top of Stairway 2 bridging into mirrorTerrace3 (-121.55)
  pushStaticBox(11.6, 0.28, 0.56, act3AshlarMat, 0.08, TERRACE3_Y + 0.015, STAIR2_Z1 - 0.16, {
    receiveShadow: true,
  });

  /* ==========================================================================
     2. ACT 3: NANYAN CLIFF MIRROR GALLERY (南岩绝壁 · 1050M, y = +9.2m)
        Aged Mottled Ming Cinnabar Gallery Wall + Glossy Peacock-Turquoise Eaves
        + Mossy Ashlar Walkways & Cliff Parapet + Dragon Head Incense Shrine
        + Soaring Sunlit Wudang Karst Canyon Cliffs & Gnarled Cliff Pines!
     ========================================================================== */
  const ACT3_Z0 = -121.2;
  const ACT3_Z1 = -162.0;
  const ACT3_LEN = ACT3_Z0 - ACT3_Z1; // 40.8m
  const ACT3_ZMID = (ACT3_Z0 + ACT3_Z1) * 0.5; // -141.6

  // Right Aged Mottled Ming Cinnabar Gallery Wall (x = +6.1, inner face +5.76 matching WINDOWS[6..9])
  pushStaticBox(0.68, 5.25, ACT3_LEN, act3CrimsonWallMat, 6.1, TERRACE3_Y + 2.62, ACT3_ZMID, {
    castShadow: true,
    receiveShadow: true,
  });
  // Weathered mossy dressed ashlar stone base dado + carved coping strip
  pushStaticBox(0.78, 0.62, ACT3_LEN + 0.1, act3AshlarMat, 6.08, TERRACE3_Y + 0.3, ACT3_ZMID, {
    receiveShadow: true,
  });
  pushStaticBox(0.82, 0.08, ACT3_LEN + 0.12, act3VoussoirMat, 6.07, TERRACE3_Y + 0.63, ACT3_ZMID);

  // Glossy Peacock-Turquoise Glazed Curved Eaves + Exposed Dark-Cedar Beam & Rafters!
  if (typeof makeMingCurvedEaveGeo === 'function') {
    pushStaticBox(
      0.88,
      0.18,
      ACT3_LEN + 0.12,
      act3WarmSoffitMat,
      6.02,
      TERRACE3_Y + 5.2,
      ACT3_ZMID,
    );
    // Warm cedar cornice fascia beneath rafters
    pushStaticBox(0.1, 0.12, ACT3_LEN, woodMat, 5.74, TERRACE3_Y + 5.02, ACT3_ZMID);

    // Dense exposed dark-walnut 3D eave rafters + emerald-peacock ceramic drip-tile ends along entire 41m gallery overhang!
    const galRafters: THREE.Mesh[] = [];
    const galRafGeo = new THREE.BoxGeometry(1.28, 0.082, 0.072);
    const galDripGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.07, 8);
    for (let z = ACT3_Z0 - 0.35; z >= ACT3_Z1 + 0.35; z -= 0.44) {
      const rf = new THREE.Mesh(galRafGeo, woodMat);
      rf.position.set(5.64, TERRACE3_Y + 5.21, z);
      rf.rotation.z = 0.24;
      galRafters.push(rf);
      const wd = new THREE.Mesh(galDripGeo, act3PeacockTileMat);
      wd.position.set(4.92, TERRACE3_Y + 5.31, z);
      wd.rotation.z = Math.PI * 0.5;
      galRafters.push(wd);
    }
    addMergedByMaterial(root, galRafters, { castShadow: false, receiveShadow: true });

    const nyEaveIn = new THREE.Mesh(
      makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 1.18, 0.54, 0.065, 0.09, -1),
      act3PeacockEaveMats as unknown as THREE.Material[],
    );
    nyEaveIn.position.set(6.1, TERRACE3_Y + 5.26, ACT3_ZMID);
    nyEaveIn.castShadow = true;
    nyEaveIn.receiveShadow = true;
    const nyEaveOut = new THREE.Mesh(
      makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 0.8, 0.54, 0.05, 0.09, 1),
      act3PeacockEaveMats as unknown as THREE.Material[],
    );
    nyEaveOut.position.set(6.1, TERRACE3_Y + 5.26, ACT3_ZMID);
    root.add(nyEaveIn, nyEaveOut);
    // Rounded cylindrical glazed ceramic main roof ridge roll (eliminates bright flat blue-white glare stripe!)
    const nyRidgeRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, ACT3_LEN + 0.5, 10),
      act3PeacockTileMat,
    );
    nyRidgeRoll.rotation.x = Math.PI * 0.5;
    nyRidgeRoll.position.set(6.1, TERRACE3_Y + 5.83, ACT3_ZMID);
    root.add(nyRidgeRoll);
  } else {
    addBox(
      root,
      1.08,
      0.24,
      ACT3_LEN + 0.3,
      act3PeacockTileMat,
      6.02,
      TERRACE3_Y + 5.34,
      ACT3_ZMID,
    );
  }

  // Museum Smoked Glass Glaze & Dark Oxidized Bronze Shadow-Box Framing over the 4 Act 3 Right-Wall Artworks
  // (Tones down backlit LCD-screen brightness into authentic glass-covered museum artworks under overhanging eaves!
  //  Strictly non-interactive overlay that hides automatically when camera approaches to inspect an artwork!)
  const museumGlassGroup = new THREE.Group();
  museumGlassGroup.name = 'Act3MuseumArtworkGlaze';
  const museumGlassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {},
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
      void main() {
        // Subtle recessed shadow-box inner vignette + crisp top overhanging eave shadow softening overhead picture light glare!
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float frameVig = 1.0 - smoothstep(0.0, 0.085, min(edgeX, edgeY));
        float topEaveShade = smoothstep(0.36, 0.98, vUv.y);
        // Subtle oblique museum-glass skylight reflection ribbon (gives real glass depth instead of flat LCD!)
        float diag = (vUv.x * 0.72 - vUv.y * 0.58 + 0.16) / 0.24;
        float glassGlint = exp(-(diag * diag)) * smoothstep(0.20, 0.88, vUv.y) * 0.13;
        vec3 absorbCol = vec3(0.048, 0.045, 0.042);
        vec3 reflCol = vec3(0.74, 0.78, 0.80);
        vec3 col = mix(absorbCol, reflCol, glassGlint / max(0.34 + glassGlint, 0.001));
        float alpha = clamp(0.26 + topEaveShade * 0.28 + frameVig * 0.34 + glassGlint * 0.58, 0.0, 0.72);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const museumFrameParts: THREE.Mesh[] = [];
  for (const [wz, ww, wh] of [
    [-129.0, 3.5, 2.35],
    [-139.0, 3.5, 2.35],
    [-148.5, 3.5, 2.35],
    [-156.5, 3.4, 2.28],
  ] as const) {
    const wy = TERRACE3_Y + 2.3;
    const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.02, wh - 0.02), museumGlassMat);
    glassMesh.position.set(5.656, wy, wz);
    glassMesh.rotation.y = -Math.PI * 0.5;
    glassMesh.renderOrder = 2;
    museumGlassGroup.add(glassMesh);

    // Slim dark oxidized antique-bronze museum frame molding capping bright tan edges
    // Inset inner reveal by 10mm and expand outer casing by 10mm & depth by 11-19mm so ZERO coplanar Z-fighting occurs against WINDOWS[3..6] bronze frames!
    const bT = 0.095;
    const fD = 0.12;
    const inH = wh - 0.02;
    const inW = ww - 0.02;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(fD, bT, inW + bT * 2), act3IronMat);
    topBar.position.set(5.696, wy + (inH + bT) * 0.5, wz);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(fD, bT, inW + bT * 2), act3IronMat);
    botBar.position.set(5.696, wy - (inH + bT) * 0.5, wz);
    const lBar = new THREE.Mesh(new THREE.BoxGeometry(fD, inH, bT), act3IronMat);
    lBar.position.set(5.696, wy, wz - (inW + bT) * 0.5);
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(fD, inH, bT), act3IronMat);
    rBar.position.set(5.696, wy, wz + (inW + bT) * 0.5);
    museumFrameParts.push(topBar, botBar, lBar, rBar);
  }
  addMergedByMaterial(museumGlassGroup, museumFrameParts, {
    castShadow: false,
    receiveShadow: true,
  });
  freezeStaticSubtree(museumGlassGroup);
  root.add(museumGlassGroup);

  // Architectural mossy stone bay pilasters framing WINDOWS[6..9] at z = -129, -139, -148.5, -156.5
  for (const pz of [-124.2, -134.0, -143.8, -152.6, -160.6] as const) {
    pushStaticBox(0.2, 5.04, 0.28, act3AshlarMat, 5.77, TERRACE3_Y + 2.52, pz, {
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Right & Left weathered mossy dressed stone walkways flanking mirrorTerrace3 (end strictly at z=-161.95!)
  const nanyanWalkLen = 41.04;
  const nanyanWalkMidZ = -141.43;
  pushStaticBox(1.44, 0.28, nanyanWalkLen, act3AshlarMat, 5.04, TERRACE3_Y + 0.02, nanyanWalkMidZ, {
    receiveShadow: true,
  });
  pushStaticBox(
    1.44,
    0.28,
    nanyanWalkLen,
    act3AshlarMat,
    -4.88,
    TERRACE3_Y + 0.02,
    nanyanWalkMidZ,
    {
      receiveShadow: true,
    },
  );
  // Chiseled dressed stone pool-edge curbs grounding both walkways cleanly into the mirror pool
  pushStaticBox(0.2, 0.06, nanyanWalkLen, act3VoussoirMat, 4.38, TERRACE3_Y + 0.14, nanyanWalkMidZ);
  pushStaticBox(
    0.2,
    0.06,
    nanyanWalkLen,
    act3VoussoirMat,
    -4.22,
    TERRACE3_Y + 0.14,
    nanyanWalkMidZ,
  );

  // Grounded dark-ashlar cliff cornice beneath Terrace 3
  pushStaticBox(12.2, 0.56, ACT3_LEN + 0.6, act3DarkAshlarMat, 0.35, TERRACE3_Y - 0.38, ACT3_ZMID);

  // Monumental multi-tiered organic Nanyan karst precipice crags cradling Terrace 3
  const nanyanCliffSpecs = [
    {
      cx: -4.4,
      cz: -123.6,
      rx: 2.55,
      rz: 2.8,
      yTop: TERRACE3_Y - 0.62,
      yBot: 2.0,
      segs: 26,
      tiers: 10,
      seed: 41.2,
      rectPow: 1.75,
      skewX: -0.75,
    },
    {
      cx: 4.9,
      cz: -123.4,
      rx: 2.65,
      rz: 2.9,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.8,
      segs: 26,
      tiers: 10,
      seed: 43.7,
      rectPow: 1.75,
      skewX: 0.8,
    },
    {
      cx: -6.8,
      cz: -125.0,
      rx: 2.1,
      rz: 2.6,
      yTop: TERRACE3_Y - 1.55,
      yBot: 1.6,
      segs: 24,
      tiers: 9,
      seed: 44.3,
      rectPow: 1.65,
      skewX: -1.1,
    },
    {
      cx: 7.2,
      cz: -124.8,
      rx: 2.2,
      rz: 2.8,
      yTop: TERRACE3_Y - 1.42,
      yBot: 1.5,
      segs: 24,
      tiers: 9,
      seed: 44.9,
      rectPow: 1.65,
      skewX: 1.15,
    },
    {
      cx: 0.2,
      cz: -126.2,
      rx: 5.8,
      rz: 4.6,
      yTop: TERRACE3_Y - 0.64,
      yBot: 1.2,
      segs: 26,
      tiers: 9,
      seed: 45.1,
      rectPow: 2.1,
    },
    {
      cx: -6.0,
      cz: -133.2,
      rx: 3.2,
      rz: 6.8,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.2,
      segs: 26,
      tiers: 10,
      seed: 47.9,
      rectPow: 1.8,
      skewX: -1.0,
    },
    {
      cx: -6.4,
      cz: -144.6,
      rx: 3.4,
      rz: 4.4,
      yTop: TERRACE3_Y - 0.52,
      yBot: 1.0,
      segs: 26,
      tiers: 10,
      seed: 51.3,
      rectPow: 1.75,
      skewX: -1.15,
    },
    {
      cx: -5.8,
      cz: -155.4,
      rx: 3.1,
      rz: 6.6,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.4,
      segs: 26,
      tiers: 10,
      seed: 54.6,
      rectPow: 1.8,
      skewX: -0.9,
    },
    {
      cx: 6.5,
      cz: -136.5,
      rx: 3.8,
      rz: 11.8,
      yTop: TERRACE3_Y - 0.56,
      yBot: 1.2,
      segs: 26,
      tiers: 9,
      seed: 58.2,
      rectPow: 1.9,
      skewX: 0.9,
    },
    {
      cx: 6.5,
      cz: -152.5,
      rx: 3.8,
      rz: 9.8,
      yTop: TERRACE3_Y - 0.56,
      yBot: 1.4,
      segs: 26,
      tiers: 9,
      seed: 61.8,
      rectPow: 1.9,
      skewX: 0.9,
    },
  ];
  // Batch all 13 root karst crags (Stairway 2 + Nanyan cliffs + Feishu perch outcrop) into 1 draw call
  addMergedKarstCrags(root, [
    ...rootKarstSpecs,
    ...nanyanCliffSpecs,
    {
      cx: -7.35,
      cz: -135.8,
      rx: 1.4,
      rz: 1.45,
      yTop: TERRACE3_Y - 0.12,
      yBot: TERRACE3_Y - 3.4,
      segs: 22,
      tiers: 8,
      seed: 66.2,
      rectPow: 1.65,
      skewX: -0.45,
    },
  ]);
  const feishuPinePerch = new THREE.Group();
  feishuPinePerch.name = 'NanyanFeishuPinePerch';
  feishuPinePerch.position.set(-5.95, TERRACE3_Y - 0.1, -135.8);
  root.add(feishuPinePerch);

  // Weathered mossy stepped stone cliff outcrop left of Yitianmen grounding the gnarled cliff pine organically (ZERO floating cut trunk!)
  pushStaticBox(2.8, 3.8, 3.4, act3DarkAshlarMat, -7.4, TERRACE3_Y - 0.85, -165.4, {
    receiveShadow: true,
    rotY: 0.18,
  });
  pushStaticBox(2.1, 1.75, 2.4, act3AshlarMat, -7.1, TERRACE3_Y + 0.55, -165.6, {
    castShadow: true,
    receiveShadow: true,
    rotY: 0.28,
  });
  pushStaticBox(1.8, 0.86, 2.2, act3VoussoirMat, -6.9, TERRACE3_Y + 1.42, -165.9, {
    receiveShadow: true,
    rotY: 0.14,
  });

  // Grounded twin 3D gnarled Wudang cliff pines growing directly out of the weathered rocky cliff outcrop beside Yitianmen!
  const shotAYitianmenPineAnchor = new THREE.Group();
  shotAYitianmenPineAnchor.name = 'ShotAYitianmenCliffPine';
  shotAYitianmenPineAnchor.position.set(-6.85, TERRACE3_Y + 1.08, -165.8);
  shotAYitianmenPineAnchor.rotation.y = 0.24;
  shotAYitianmenPineAnchor.scale.setScalar(1.18);
  const shotAYitianmenUpperPineAnchor = new THREE.Group();
  shotAYitianmenUpperPineAnchor.name = 'ShotAYitianmenUpperCliffPine';
  shotAYitianmenUpperPineAnchor.position.set(-6.35, TERRACE3_Y + 1.5, -165.9);
  shotAYitianmenUpperPineAnchor.rotation.y = -0.38;
  shotAYitianmenUpperPineAnchor.scale.setScalar(0.94);
  root.add(shotAYitianmenPineAnchor, shotAYitianmenUpperPineAnchor);

  // Shot B dedicated framing group (towering sunlit Wudang granite cliffs + lush deep-emerald 3D cliff pines framing BOTH outer & inner flanks!)
  const shotBBackdropGroup = new THREE.Group();
  shotBBackdropGroup.name = 'ShotBWudangCliffAndPines';
  shotBBackdropGroup.visible = false;
  root.add(shotBBackdropGroup);

  // Sculpted 3D Wudang karst crag anchors grounding all 4 Shot B cliff pines cleanly into solid rock (1 merged draw!)
  addMergedKarstCrags(shotBBackdropGroup, [
    {
      cx: -11.0,
      cz: -181.2,
      rx: 2.35,
      rz: 2.45,
      yTop: TERRACE3_Y + 7.95,
      yBot: TERRACE3_Y - 1.8,
      segs: 16,
      tiers: 9,
      seed: 81.3,
      taperPow: 0.78,
      rectPow: 1.6,
      skewX: -0.9,
    },
    {
      cx: 11.2,
      cz: -181.7,
      rx: 2.35,
      rz: 2.45,
      yTop: TERRACE3_Y + 8.15,
      yBot: TERRACE3_Y - 1.8,
      segs: 16,
      tiers: 9,
      seed: 83.7,
      taperPow: 0.78,
      rectPow: 1.6,
      skewX: 0.9,
    },
    {
      cx: -12.8,
      cz: -185.2,
      rx: 2.15,
      rz: 2.25,
      yTop: TERRACE3_Y + 6.75,
      yBot: TERRACE3_Y - 1.2,
      segs: 16,
      tiers: 9,
      seed: 86.1,
      taperPow: 0.82,
      rectPow: 1.6,
      skewX: -0.75,
    },
    {
      cx: 12.8,
      cz: -185.2,
      rx: 2.15,
      rz: 2.25,
      yTop: TERRACE3_Y + 6.95,
      yBot: TERRACE3_Y - 1.2,
      segs: 16,
      tiers: 9,
      seed: 88.5,
      taperPow: 0.82,
      rectPow: 1.6,
      skewX: 0.75,
    },
  ]);

  // Outer mountain-pass 3D gnarled Wudang pines crowning the towering sunlit cliffs outside Ertianmen's stone arch!
  const shotBOuterPineL = new THREE.Group();
  shotBOuterPineL.position.set(-10.4, TERRACE3_Y + 7.6, -181.2);
  shotBOuterPineL.rotation.y = 0.72;
  shotBOuterPineL.scale.setScalar(1.22);
  const shotBOuterPineR = new THREE.Group();
  shotBOuterPineR.position.set(10.6, TERRACE3_Y + 7.8, -181.6);
  shotBOuterPineR.rotation.y = -2.35;
  shotBOuterPineR.scale.setScalar(1.25);

  // Inner flanking gnarled Wudang cliff pines tucked strictly outside Santianmen's arch sightline & Terrace 4's circular rim
  const shotBPineLeftAnchor = new THREE.Group();
  shotBPineLeftAnchor.name = 'ShotBInnerPineLeft';
  shotBPineLeftAnchor.position.set(-12.2, TERRACE3_Y + 6.4, -185.1);
  shotBPineLeftAnchor.rotation.y = 2.05;
  shotBPineLeftAnchor.scale.setScalar(1.04);
  const shotBPineRightAnchor = new THREE.Group();
  shotBPineRightAnchor.name = 'ShotBInnerPineRight';
  shotBPineRightAnchor.position.set(12.2, TERRACE3_Y + 6.6, -185.2);
  shotBPineRightAnchor.rotation.y = -0.52;
  shotBPineRightAnchor.scale.setScalar(1.06);
  shotBBackdropGroup.add(
    shotBOuterPineL,
    shotBOuterPineR,
    shotBPineLeftAnchor,
    shotBPineRightAnchor,
  );

  const nanyanPineUniforms = { uTime: { value: 0 } };

  function loadDeferredNanyanPine(): void {
    loadCachedSanctuaryGltf(
      '/models/nanyan_cliff_pine.glb',
      (gltf) => {
        if (!gltf || !gltf.scene) return;
        const pineProto = gltf.scene.clone(true);
        const clonedMats = new Map<THREE.Material, THREE.Material>();
        pineProto.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          // Cliff-void pines overhang the abyss; skip shadow pass to save 7x GLB bark depth draws
          obj.castShadow = false;
          obj.receiveShadow = true;
          const origList = Array.isArray(obj.material) ? obj.material : [obj.material];
          const nextList = origList.map((orig) => {
            if (!orig) return orig;
            const existing = clonedMats.get(orig);
            if (existing) return existing;
            const m = orig.clone();
            clonedMats.set(orig, m);
            if (m instanceof THREE.MeshStandardMaterial) {
              const mn = m.name || '';
              if (mn.includes('Needles')) {
                m.side = THREE.DoubleSide;
                m.alphaTest = 0.34;
                m.transparent = false;
                m.depthWrite = true;
                m.envMapIntensity = 0.42;
                m.roughness = 0.86;
                m.metalness = 0.0;
                // True 3D volumetric sunlit deep-emerald Wudang pine needles (directional sun-lit crowns vs rich deep pine shadow — NEVER #000 black AND NEVER flat 2D green!)
                m.color.setHex(0x6c9c54);
                m.emissive = new THREE.Color(0x0c1e0c);
                m.emissiveIntensity = 0.2;
                m.vertexColors = true;
                if (m.map) {
                  m.map.wrapS = THREE.ClampToEdgeWrapping;
                  m.map.wrapT = THREE.ClampToEdgeWrapping;
                  m.map.anisotropy = 4;
                }
                m.onBeforeCompile = (shader) => {
                  shader.uniforms.uPineTime = nanyanPineUniforms.uTime;
                  shader.vertexShader = shader.vertexShader
                    .replace(
                      '#include <common>',
                      '#include <common>\nuniform float uPineTime;\nvarying float vPineCrown;\nvarying vec3 vPineW;\nvarying vec3 vPineN;',
                    )
                    .replace(
                      '#include <beginnormal_vertex>',
                      `#include <beginnormal_vertex>
                       vPineN = normalize(mat3(modelMatrix) * objectNormal);`,
                    )
                    .replace(
                      '#include <begin_vertex>',
                      `#include <begin_vertex>
                       float swayW = clamp(1.0 - uv.y, 0.0, 1.0);
                       vPineCrown = swayW;
                       swayW *= swayW;
                       float swayInv = 1.0 / max(length(modelMatrix[0].xyz), 1.0);
                       float ph = position.x * 0.95 + position.z * 0.75 + position.y * 1.15;
                       transformed.x += sin(uPineTime * 1.50 + ph) * 0.020 * swayInv * swayW;
                       transformed.y += cos(uPineTime * 1.18 + ph * 1.3) * 0.012 * swayInv * swayW;`,
                    )
                    .replace(
                      '#include <worldpos_vertex>',
                      `#include <worldpos_vertex>
                       vPineW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                    );
                  shader.fragmentShader = shader.fragmentShader
                    .replace(
                      '#include <common>',
                      '#include <common>\nvarying float vPineCrown;\nvarying vec3 vPineW;\nvarying vec3 vPineN;',
                    )
                    .replace(
                      '#include <emissivemap_fragment>',
                      `#include <emissivemap_fragment>
                       // 3D directional morning sun-kissed canopy top vs deep forest-emerald shaded underside!
                       vec3 pN = normalize(vPineN) * (gl_FrontFacing ? 1.0 : -1.0);
                       float sunTop = clamp(dot(pN, normalize(vec3(-0.55, 0.72, 0.42))) * 0.5 + 0.5, 0.0, 1.0);
                       float crownLit = smoothstep(0.22, 0.90, sunTop * 0.65 + vPineCrown * 0.35);
                       float pineDist = length(cameraPosition - vPineW);
                       float pFd = 0.024 * pineDist;
                       float fogAtten = exp(-(pFd * pFd));
                       float twilightAtten = 1.0 - smoothstep(172.0, 188.0, -vPineW.z) * 0.62;
                       float mistLift = smoothstep(16.0, 42.0, pineDist) * 0.10 * twilightAtten;
                       vec3 shadowEmerald = vec3(0.015, 0.038, 0.020);
                       vec3 sunlitOlive = vec3(0.085, 0.135, 0.045);
                       totalEmissiveRadiance += mix(shadowEmerald, sunlitOlive, crownLit) * fogAtten * twilightAtten
                                              + vec3(0.08, 0.11, 0.12) * mistLift;`,
                    );
                };
                m.customProgramCacheKey = () => 'wudang_nanyan_pine_needles_v8_s3b';
                m.needsUpdate = true;
              } else {
                m.envMapIntensity = 0.28;
                m.roughness = 0.92;
                m.metalness = 0.0;
                m.color.setHex(0x6e5b4b);
                m.emissive = new THREE.Color(0x140f0b);
                m.emissiveIntensity = 0.22;
                m.vertexColors = true;
                if (m.normalScale) m.normalScale.set(1.3, 1.3);
                m.needsUpdate = true;
              }
            }
            return m;
          });
          obj.material = Array.isArray(obj.material) ? nextList : (nextList[0] ?? obj.material);
        });
        feishuPinePerch.add(pineProto);
        // Reuse shared GPU pine buffers across twin Yitianmen 3D cliff pines & Shot B outer/inner flanks!
        shotAYitianmenPineAnchor.add(pineProto.clone(true));
        shotAYitianmenUpperPineAnchor.add(pineProto.clone(true));
        shotBOuterPineL.add(pineProto.clone(true));
        shotBOuterPineR.add(pineProto.clone(true));
        shotBPineLeftAnchor.add(pineProto.clone(true));
        shotBPineRightAnchor.add(pineProto.clone(true));
        notifySanctuaryWarmup(pineProto);
      },
      () => {
        const perchBarkMat = new THREE.MeshStandardMaterial({
          color: 0x2c2119,
          roughness: 0.92,
          metalness: 0.02,
        });
        const boughCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.08, 0.12, 0.0),
          new THREE.Vector3(-0.75, 1.1, -0.06),
          new THREE.Vector3(-1.7, 1.92, 0.05),
          new THREE.Vector3(-2.65, 2.15, 0.18),
        ]);
        feishuPinePerch.add(
          new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 16, 0.12, 8, false), perchBarkMat),
        );
      },
    );
  }

  // Open Left Cliffside Mossy Dressed Stone Parapet (slim coping top = TERRACE3_Y + 0.695 so Feishu at +0.7375 sits visibly ON TOP!)
  for (const [segLen, segZ] of [
    [20.8, -131.6],
    [14.8, -154.6],
  ] as const) {
    pushStaticBox(0.22, 0.48, segLen, act3AshlarMat, -5.5, TERRACE3_Y + 0.38, segZ, {
      castShadow: true,
      receiveShadow: true,
    });
    // Slim dressed stone parapet coping (center +0.66, height 0.07 -> top = +0.695, cleanly cradling Feishu paws without belly clipping!)
    pushStaticBox(0.26, 0.07, segLen + 0.02, act3VoussoirMat, -5.5, TERRACE3_Y + 0.66, segZ, {
      receiveShadow: true,
    });
  }
  // Keep official Feishu perch post tops (-133.0 & -155.0) at EXACT +1.04; lower intermediate -142/-147.2 posts so Shot A sightline to Feishu is unobstructed!
  for (const pz of [-124.0, -133.0, -142.0, -147.2, -155.0, -160.0] as const) {
    const lowPost = pz === -142.0 || pz === -147.2;
    const pH = lowPost ? 0.6 : 0.84;
    const pY = lowPost ? TERRACE3_Y + 0.42 : TERRACE3_Y + 0.54;
    const capY = lowPost ? TERRACE3_Y + 0.755 : TERRACE3_Y + 1.0;
    pushStaticBox(0.28, pH, 0.28, act3AshlarMat, -5.5, pY, pz, {
      castShadow: true,
      receiveShadow: true,
    });
    pushStaticBox(0.34, 0.08, 0.34, act3VoussoirMat, -5.5, capY, pz);
  }

  // Cantilevered Cliffside Mossy Stone Viewing Balcony strictly OUTSIDE nanyanWalkL (x in [-7.13, -5.59])
  pushStaticBox(1.54, 0.28, 5.24, act3AshlarMat, -6.36, TERRACE3_Y + 0.02, -144.6, {
    receiveShadow: true,
  });
  pushStaticBox(2.84, 0.68, 5.04, act3DarkAshlarMat, -5.7, TERRACE3_Y - 0.46, -144.6);

  // Merge all static Stairway 2 & Nanyan masonry boxes by material (~76 draws -> ~9 draws)
  addMergedByMaterial(root, act3StaticCastRecv, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(root, act3StaticRecv, { castShadow: false, receiveShadow: true });
  addMergedByMaterial(root, act3StaticNoShadow, { castShadow: false, receiveShadow: false });

  // Warm Glowing Wall-Bracket Palace Lantern Sconces flanking artworks along Right Cinnabar Gallery (matches act3_target_a!)
  // Mount pilaster lanterns (-143.8, -152.6) flush on x=5.67 stone pilaster face, and wall lanterns (-153.8, -159.2) flush on x=5.76 plaster face!
  for (const [lx, lz, wallFaceX] of [
    [5.36, -143.8, 5.67],
    [5.36, -152.6, 5.67],
    [5.44, -153.8, 5.76],
    [5.44, -159.2, 5.76],
  ] as const) {
    buildMinimalLantern(lx, TERRACE3_Y + 3.52, lz, 0.92, false, 1, root, wallFaceX);
  }
  const teaGlowLight = shared.pointLightPool
    ? shared.pointLightPool.register({
        id: 'act3_tea_glow',
        color: 0xffcb88,
        intensity: 0.0,
        distance: 11.0,
        decay: 1.45,
        x: 4.4,
        y: TERRACE3_Y + 2.85,
        z: -154.0,
      })
    : (() => {
        const l = new THREE.PointLight(0xffcb88, 0.0, 11.0, 1.45);
        l.position.set(4.4, TERRACE3_Y + 2.85, -154.0);
        (root.parent ?? root).add(l);
        return l;
      })();

  /* --------------------------------------------------------------------------
     2B. ARCHITECTURAL CLIFF VIEWING SHRINE: 「两仪殿绝壁石窟洞窗 · 天下第一龙头香」
         Weathered mossy carved stone arch voussoirs + keystone + aged mottled
         cinnabar plaster + glossy 3D barrel-tile peacock-turquoise roof + muted
         antique-bronze Chiwen + luminous sunlit curling incense smoke!
     -------------------------------------------------------------------------- */
  const dragonArtifactGroup = new THREE.Group();
  dragonArtifactGroup.name = 'NanyanDragonIncense';
  dragonArtifactGroup.position.set(-5.48, TERRACE3_Y + 2.0, -144.6);
  dragonArtifactGroup.rotation.y = 0.36;
  root.add(dragonArtifactGroup);

  const DRAGON_WALL_W = 2.82;
  const DRAGON_WALL_Y0 = -1.12;
  const DRAGON_WALL_Y1 = 1.96;
  const DRAGON_OPEN_RX = 0.8;
  const DRAGON_OPEN_Y0 = -0.96;
  const DRAGON_ARCH_Y = 0.62;
  const DRAGON_ARCH_RY = 0.7;
  const DRAGON_WALL_D = 0.38;

  // 1) Stepped Mossy Weathered Ashlar Sumeru Foundation rooted solidly into cantilevered balcony
  addBox(dragonArtifactGroup, 2.98, 0.74, 0.84, act3DarkAshlarMat, 0, -1.96, -0.16, {
    castShadow: true,
    receiveShadow: true,
  });
  addBox(dragonArtifactGroup, 2.8, 0.28, 0.68, act3AshlarMat, 0, -1.45, -0.16, {
    receiveShadow: true,
  });
  addBox(dragonArtifactGroup, 3.04, 0.22, 0.88, act3VoussoirMat, 0, -1.21, -0.16, {
    castShadow: true,
    receiveShadow: true,
  });

  // 2) Real 3D Punched Aged Mottled Ming Cinnabar Viewing Wall (ExtrudeGeometry with elliptical arch hole)
  const dWallShape = new THREE.Shape();
  dWallShape.moveTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.lineTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.closePath();

  const dArchHole = new THREE.Path();
  dArchHole.moveTo(-DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.lineTo(-DRAGON_OPEN_RX, DRAGON_ARCH_Y);
  dArchHole.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX, DRAGON_ARCH_RY, Math.PI, 0, true, 0);
  dArchHole.lineTo(DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.closePath();
  dWallShape.holes.push(dArchHole);

  const dWallGeo = new THREE.ExtrudeGeometry(dWallShape, {
    depth: DRAGON_WALL_D,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 32,
  });
  dWallGeo.translate(0, 0, -DRAGON_WALL_D + 0.02);
  const dWallMesh = new THREE.Mesh(dWallGeo, act3CrimsonWallMat);
  dWallMesh.castShadow = true;
  dWallMesh.receiveShadow = true;
  dragonArtifactGroup.add(dWallMesh);

  // 3) Carved 3D Weathered Mossy Stone Jamb Quoins, 15 Radial Beveled Arch Voussoirs, Keystone & Corner Quoins
  const shrineStoneParts: THREE.Mesh[] = [];
  const pushShrineBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotZ = 0,
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotZ) m.rotation.z = rotZ;
    shrineStoneParts.push(m);
  };

  for (const sd of [-1, 1] as const) {
    const jx = sd * (DRAGON_OPEN_RX + 0.09);
    // Stepped stone jamb backing + alternating carved stone jamb quoins
    pushShrineBox(0.22, 1.66, 0.44, act3AshlarMat, jx, -0.15, -0.16);
    pushShrineBox(0.28, 0.22, 0.52, act3DarkAshlarMat, jx, -1.0, -0.16);
    pushShrineBox(0.3, 0.13, 0.52, act3VoussoirMat, jx, DRAGON_ARCH_Y + 0.02, -0.16);
    for (let q = 0; q < 5; q++) {
      const qy = -0.82 + q * 0.3;
      const isLong = q % 2 === 0;
      pushShrineBox(
        isLong ? 0.26 : 0.21,
        0.26,
        isLong ? 0.49 : 0.46,
        act3VoussoirMat,
        sd * (DRAGON_OPEN_RX + (isLong ? 0.11 : 0.085)),
        qy,
        -0.16,
      );
    }
    // Outer corner stone quoins framing the crimson plaster shrine wall
    pushShrineBox(
      0.16,
      DRAGON_WALL_Y1 - DRAGON_WALL_Y0,
      0.44,
      act3AshlarMat,
      sd * (DRAGON_WALL_W * 0.5 - 0.04),
      (DRAGON_WALL_Y0 + DRAGON_WALL_Y1) * 0.5,
      -0.16,
    );
  }

  // Recessed dark-ashlar inner cave soffit arch ring sealing any hairline seam cleanly
  const dSoffitShape = new THREE.Shape();
  dSoffitShape.absellipse(
    0,
    DRAGON_ARCH_Y,
    DRAGON_OPEN_RX + 0.08,
    DRAGON_ARCH_RY + 0.08,
    0,
    Math.PI,
    false,
    0,
  );
  dSoffitShape.absellipse(
    0,
    DRAGON_ARCH_Y,
    DRAGON_OPEN_RX - 0.025,
    DRAGON_ARCH_RY - 0.025,
    Math.PI,
    0,
    true,
    0,
  );
  dSoffitShape.closePath();
  const dSoffitGeo = new THREE.ExtrudeGeometry(dSoffitShape, {
    depth: 0.44,
    bevelEnabled: false,
    curveSegments: 28,
  });
  dSoffitGeo.translate(0, 0, -0.37);
  shrineStoneParts.push(new THREE.Mesh(dSoffitGeo, act3DarkAshlarMat));

  // 15 Sculpted 3D Beveled Radial Stone Arch Voussoirs + Projecting Carved Keystone (replaces smooth black ring & orange stripe!)
  const dVoussoirCount = 15;
  const dBandH = 0.18;
  const dKeyIdx = Math.floor(dVoussoirCount / 2);
  for (let i = 0; i < dVoussoirCount; i++) {
    const t0 = Math.PI - (i / dVoussoirCount) * Math.PI;
    const t1 = Math.PI - ((i + 1) / dVoussoirCount) * Math.PI;
    const theta = (t0 + t1) * 0.5;
    const isKey = i === dKeyIdx;

    const midRx = DRAGON_OPEN_RX + dBandH * 0.48;
    const midRy = DRAGON_ARCH_RY + dBandH * 0.48;
    const vx = Math.cos(theta) * midRx;
    const vy = DRAGON_ARCH_Y + Math.sin(theta) * midRy;
    const nx = Math.cos(theta) / midRx;
    const ny = Math.sin(theta) / midRy;
    const rotZ = Math.atan2(ny, nx) - Math.PI * 0.5;

    const cIn = Math.hypot(
      (Math.cos(t1) - Math.cos(t0)) * DRAGON_OPEN_RX,
      (Math.sin(t1) - Math.sin(t0)) * DRAGON_ARCH_RY,
    );
    const cOut = Math.hypot(
      (Math.cos(t1) - Math.cos(t0)) * (DRAGON_OPEN_RX + dBandH),
      (Math.sin(t1) - Math.sin(t0)) * (DRAGON_ARCH_RY + dBandH),
    );
    const bh = isKey ? dBandH + 0.08 : dBandH + (i % 2 === 0 ? 0.025 : -0.01);
    const bd = isKey ? 0.52 : 0.47 + (i % 2 === 0 ? 0.018 : 0.0);

    const vShape = new THREE.Shape();
    vShape.moveTo(-cIn * 0.44, -bh * 0.5);
    vShape.lineTo(cIn * 0.44, -bh * 0.5);
    vShape.lineTo(cOut * (isKey ? 0.54 : 0.47), bh * 0.5);
    vShape.lineTo(-cOut * (isKey ? 0.54 : 0.47), bh * 0.5);
    vShape.closePath();
    const vGeo = new THREE.ExtrudeGeometry(vShape, {
      depth: bd,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    vGeo.translate(0, 0, -bd * 0.5);
    const vMesh = new THREE.Mesh(vGeo, act3VoussoirMat);
    vMesh.position.set(vx, vy + (isKey ? 0.025 : 0), -0.155);
    vMesh.rotation.z = rotZ;
    shrineStoneParts.push(vMesh);
  }

  // Carved weathered stone balustrade window sill + cantilevered stone corbel beam supporting the 3D stone dragon!
  pushShrineBox(DRAGON_OPEN_RX * 2 + 0.24, 0.2, 0.56, act3VoussoirMat, 0, -1.015, -0.155);
  pushShrineBox(0.94, 0.24, 0.66, act3AshlarMat, 0, -1.04, -0.62);
  pushShrineBox(0.74, 0.22, 0.48, act3DarkAshlarMat, 0, -1.24, -0.54);
  pushShrineBox(DRAGON_OPEN_RX * 2 + 0.14, 0.04, 0.05, act3DarkAshlarMat, 0, -0.905, 0.08);
  addMergedByMaterial(dragonArtifactGroup, shrineStoneParts, {
    castShadow: true,
    receiveShadow: true,
  });

  // Upper Aged Bronze Frieze Plaque ("两仪殿 · 龙头香") nestled cleanly between keystone and eave beam
  const dragonPlaqueMat = makePlaqueMaterial('两仪殿 · 龙头香', '元延祐年 · 凌空石龙', {
    bg: '#1f1813',
    border: '#bfa05e',
    fg: '#f3e7cf',
    subFg: 'rgba(218, 190, 134, 0.84)',
  });
  addBox(dragonArtifactGroup, 1.24, 0.34, 0.04, act3AntiqueBronzeMat, 0, 1.71, 0.045);
  addBox(
    dragonArtifactGroup,
    1.16,
    0.29,
    0.055,
    [
      act3AntiqueBronzeMat,
      act3AntiqueBronzeMat,
      act3AntiqueBronzeMat,
      act3AntiqueBronzeMat,
      dragonPlaqueMat,
      act3AntiqueBronzeMat,
    ],
    0,
    1.71,
    0.058,
  );

  // 4) Glossy Peacock-Turquoise Curved Ming Xieshan Shrine Roof (upgrades cleanly to ming_xieshan_roof.glb in browser!)
  const shrineRoofGrp = new THREE.Group();
  shrineRoofGrp.position.set(0, 2.02, -0.16);
  const sRoofW = 3.65;
  const sHalfSpanZ = 0.74;
  const sRise = 0.56;
  const shrineFallbackRoofGrp = new THREE.Group();
  shrineRoofGrp.add(shrineFallbackRoofGrp);

  const shrineRoofParts: THREE.Mesh[] = [];
  const pushRoofMesh = (m: THREE.Mesh): void => {
    shrineRoofParts.push(m);
  };
  const sBeam = new THREE.Mesh(
    new THREE.BoxGeometry(sRoofW - 0.35, 0.16, sHalfSpanZ * 1.15),
    act3WarmSoffitMat,
  );
  sBeam.position.set(0, -0.06, 0);
  pushRoofMesh(sBeam);
  if (typeof makeMingCurvedEaveGeo === 'function') {
    for (const dirX of [1, -1] as const) {
      const sGeo = makeMingCurvedEaveGeo(sRoofW, sHalfSpanZ, sRise, 0.085, 0.095, dirX);
      const sMesh = new THREE.Mesh(sGeo, act3PeacockEaveMats as unknown as THREE.Material[]);
      sMesh.rotation.y = -Math.PI / 2;
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      shrineFallbackRoofGrp.add(sMesh);
    }
  } else {
    const fallbackRoof = new THREE.Mesh(
      new THREE.BoxGeometry(sRoofW, 0.2, sHalfSpanZ * 1.8),
      act3PeacockTileMat,
    );
    fallbackRoof.position.y = 0.1;
    pushRoofMesh(fallbackRoof);
  }
  const sRidge = new THREE.Mesh(
    new THREE.BoxGeometry(sRoofW + 0.12, 0.14, 0.18),
    act3PeacockTileMat,
  );
  sRidge.position.set(0, sRise + 0.04, 0);
  pushRoofMesh(sRidge);
  addMergedByMaterial(shrineFallbackRoofGrp, shrineRoofParts, {
    castShadow: true,
    receiveShadow: true,
  });

  const shrineChiwenPairs: Array<{ mesh: THREE.Mesh; sd: -1 | 1 }> = [];
  const sChiwenX = sRoofW * 0.5 - 0.06;
  for (const sd of [-1, 1] as const) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.15), act3AntiqueBronzeMat);
    cw.position.set(sd * (sChiwenX + 0.03), sRise + 0.2, 0);
    cw.rotation.z = sd * -0.22;
    cw.castShadow = true;
    shrineFallbackRoofGrp.add(cw);
    shrineChiwenPairs.push({ mesh: cw, sd });
  }
  onMingArchKitReady((kit) => {
    for (const { mesh, sd } of shrineChiwenPairs) {
      swapGeometrySafe(mesh, kit.chiwen);
      mesh.position.set(sd * sChiwenX, sRise + 0.12, 0);
      mesh.rotation.set(0, sd === 1 ? 0 : Math.PI, 0);
      mesh.scale.setScalar(0.88);
    }
  });
  onMingXieshanRoofReady((kit) => {
    const sx = sRoofW / 10.0;
    const sy = sRise / 1.48;
    const sz = (sHalfSpanZ * 2.04) / 2.76;
    const hiRoof = new THREE.Group();
    hiRoof.scale.set(sx, sy, sz);
    const makePart = (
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
    hiRoof.add(
      makePart(kit.tiles, act3PeacockTileMat, true),
      makePart(kit.timber, act3WarmSoffitMat, false),
      makePart(kit.bronze, act3AntiqueBronzeMat, true),
    );
    shrineFallbackRoofGrp.visible = false;
    shrineFallbackRoofGrp.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    shrineFallbackRoofGrp.parent?.remove(shrineFallbackRoofGrp);
    shrineRoofGrp.add(hiRoof);
    freezeStaticSubtree(hiRoof);
  });
  dragonArtifactGroup.add(shrineRoofGrp);

  // 5) TRUE 3D OPEN-BACKED NANYAN DRAGON HEAD INCENSE (Blender GLB Bronze Censer + Carved Yuan Stone Dragon!)
  //    Zero opaque back wall and ZERO 2D flat photo sticker — sunlight & canyon cliffs shine right through the arch!
  const dragonIncense3DAnchor = new THREE.Group();
  dragonIncense3DAnchor.name = 'DragonIncense3DHero';
  dragonIncense3DAnchor.position.set(0, -0.915, -0.04);
  dragonIncense3DAnchor.scale.setScalar(0.96);
  dragonArtifactGroup.add(dragonIncense3DAnchor);

  // Lightweight procedural fallback until nanyan_dragon_incense.glb streams in
  const dragonFallback3D = new THREE.Group();
  const fbParts: THREE.Mesh[] = [];
  const fbBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.22, 0.34, 16),
    act3AntiqueBronzeMat,
  );
  fbBowl.position.set(0, 0.36, 0.06);
  fbParts.push(fbBowl);
  const fbDragonCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.48, 12),
    act3VoussoirMat,
  );
  fbDragonCol.position.set(0, 0.74, -0.44);
  fbParts.push(fbDragonCol);
  const fbMiniBurner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.09, 0.18, 12),
    act3AntiqueBronzeMat,
  );
  fbMiniBurner.position.set(0, 1.62, -0.44);
  fbParts.push(fbMiniBurner);
  addMergedByMaterial(dragonFallback3D, fbParts, { castShadow: true, receiveShadow: true });
  dragonIncense3DAnchor.add(dragonFallback3D);

  const dragonEmberMats: THREE.MeshStandardMaterial[] = [];
  let dragonGlbLoaded = false;
  function loadDeferredDragonIncense3D(): void {
    if (dragonGlbLoaded) return;
    dragonGlbLoaded = true;
    const isBrowserHttp =
      typeof window !== 'undefined' &&
      typeof window.location?.protocol === 'string' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:');
    if (!isBrowserHttp) return;
    const loader = createWudangGltfLoader();
    loader.load(
      '/models/nanyan_dragon_incense.glb',
      (gltf) => {
        if (!gltf || !gltf.scene) return;
        gltf.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          const tag = `${obj.name} ${obj.parent?.name ?? ''} ${origMat?.name ?? ''}`;
          obj.castShadow = !(tag.includes('Ember') || tag.includes('Stick') || tag.includes('Ash'));
          obj.receiveShadow = true;
          if (tag.includes('Bronze') || tag.includes('Burner')) {
            // Bind dedicated zero-purple oxidized antique Ming bronze shader directly!
            obj.material = act3CenserBronzeMat;
            return;
          }
          if (tag.includes('StoneDragon')) {
            // Bind dedicated weathered grey-tan Yuan carved limestone shader directly!
            obj.material = act3DragonStoneMat;
            return;
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!(m instanceof THREE.MeshStandardMaterial)) continue;
            if (tag.includes('Ember')) {
              m.color.setHex(0xff5218);
              m.emissive = new THREE.Color(0xff4210);
              m.emissiveIntensity = 2.6;
              m.metalness = 0.0;
              m.roughness = 0.38;
              m.envMapIntensity = 0.0;
              dragonEmberMats.push(m);
            } else if (tag.includes('Stick')) {
              m.color.setHex(0x881d14);
              m.metalness = 0.0;
              m.roughness = 0.82;
              m.envMapIntensity = 0.0;
            } else if (tag.includes('Ash')) {
              m.color.setHex(0x46423c);
              m.metalness = 0.0;
              m.roughness = 0.96;
              m.envMapIntensity = 0.0;
            }
            m.needsUpdate = true;
          }
        });
        dragonFallback3D.visible = false;
        dragonFallback3D.traverse((o) => {
          if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        dragonFallback3D.parent?.remove(dragonFallback3D);
        dragonIncense3DAnchor.add(gltf.scene);
        freezeStaticSubtree(gltf.scene);
        notifySanctuaryWarmup(gltf.scene);
      },
      undefined,
      () => {
        // Keep procedural fallback visible on offline/fallback environments
      },
    );
  }

  // 6) Dual-Layer Luminous Sunlit Curling 3D GLSL Incense Smoke (smooth edgeX fade — ZERO quad seams!)
  const makeIncenseSmokeMat = (
    baseOpacity = 0.44,
    spreadStart = 0.036,
    spreadEnd = 0.24,
  ): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0.0 },
        uSmokeParams: { value: new THREE.Vector3(baseOpacity, spreadStart, spreadEnd) },
      },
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
        uniform float uBoost;
        uniform vec3 uSmokeParams;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float faceFade = smoothstep(0.18, 0.62, abs(dot(normalize(vN), V)));
          if (faceFade < 0.01) discard;
          float y = vUv.y;
          // Dual interwoven delicate backlit sunlit incense tendrils curling upward
          float sway1 = sin(y * 5.8 - uTime * 1.15) * (0.04 + 0.14 * y)
                      + sin(y * 11.4 - uTime * 1.85) * (0.015 + 0.045 * y);
          float sway2 = cos(y * 4.9 - uTime * 0.92 + 1.4) * (0.035 + 0.12 * y)
                      + sin(y * 13.2 - uTime * 1.65 + 2.1) * (0.012 + 0.038 * y);
          float spread = mix(uSmokeParams.y, uSmokeParams.z, y);
          float dx1 = (vUv.x - 0.48 - sway1) / max(spread * 0.56, 0.015);
          float dx2 = (vUv.x - 0.54 - sway2) / max(spread * 0.48, 0.015);
          float filament = exp(-(dx1 * dx1)) * 0.72 + exp(-(dx2 * dx2)) * 0.58;
          float n1 = vnoise(vec2(vUv.x * 5.6, y * 6.8 - uTime * 0.72));
          float n2 = vnoise(vec2(vUv.x * 11.2 + 2.3, y * 12.0 - uTime * 1.05));
          float wispTex = 0.45 + 0.35 * n1 + 0.20 * n2;
          float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
          float env = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.62, 1.0, y)) * edgeX;
          float alpha = filament * env * wispTex * faceFade * (uSmokeParams.x + 0.36 * uBoost);
          if (alpha < 0.004) discard;
          vec3 col = mix(vec3(0.95, 0.96, 0.97), vec3(1.0, 0.91, 0.70), 0.38 + 0.42 * uBoost);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.74));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

  // Delicate curling sunlit gossamer silk incense smoke (gracefully visible beside carved Yuan stone dragon without occluding relief!)
  const incenseSmokeMat = makeIncenseSmokeMat(0.29, 0.018, 0.135);
  const dragonFarSmokeMat = makeIncenseSmokeMat(0.19, 0.014, 0.11);

  // Primary delicate sunlit smoke curling gracefully slightly rightward from the 3D tripod bronze censer incense sticks (crossed planes merged -> 1 draw!)
  const smokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.24), incenseSmokeMat);
  smokeRibbon.position.set(0.09, 0.5, 0.04);
  smokeRibbon.rotation.set(-0.05, 0, -0.06);
  const smokeRibbonCross = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.24), incenseSmokeMat);
  smokeRibbonCross.position.set(0.09, 0.5, 0.04);
  smokeRibbonCross.rotation.set(-0.05, Math.PI * 0.5, -0.06);
  // Secondary whisper-thin wisp rising from the mini bronze burner atop the 3D carved stone dragon head (merged -> 1 draw!)
  const farSmokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.68), dragonFarSmokeMat);
  farSmokeRibbon.position.set(0.04, 1.36, -0.44);
  const farSmokeRibbonCross = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.68),
    dragonFarSmokeMat,
  );
  farSmokeRibbonCross.position.set(0.04, 1.36, -0.44);
  farSmokeRibbonCross.rotation.y = Math.PI * 0.5;
  addMergedByMaterial(dragonArtifactGroup, [
    smokeRibbon,
    smokeRibbonCross,
    farSmokeRibbon,
    farSmokeRibbonCross,
  ]);

  // Clickable bounding plane preserving exact `kind: 'dragon'` hook across the entire archway
  const dragonHit = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_WALL_W + 0.2, DRAGON_WALL_Y1 - DRAGON_WALL_Y0 + 0.4),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  dragonHit.position.set(0, 0.42, 0.12);
  dragonHit.userData = { kind: 'dragon' };
  dragonArtifactGroup.add(dragonHit);
  interactables.push(dragonHit);

  dragonArtifactGroup.updateMatrixWorld(true);
  freezeStaticSubtree(dragonArtifactGroup);

  let dragonPulse = 0.0;
  function triggerDragonIncense(): void {
    dragonPulse = 1.0;
  }

  /* --------------------------------------------------------------------------
     2C. SOARING SUNLIT WUDANG KARST CANYON CLIFFS, LUSH PINES & MISTY PEAKS
         Frames BOTH the left chasm (visible right through the open Dragon Shrine arch!)
         AND rises monumentally behind the right red gallery wall (matching act3_target_a.jpg!)
         while cleanly screening distant Act 4 rim geometry and hiding in Act 4!
         ALL textures strictly deferred inside ensureAct3AssetsLoaded()!
     -------------------------------------------------------------------------- */
  const act3DeferredPhotoBindings: DeferredPhotoBinding[] = [];

  const act3BackdropGroup = new THREE.Group();
  act3BackdropGroup.name = 'Act3KarstCanyonBackdrops';
  root.add(act3BackdropGroup);

  const canyonCutoutSpecs: ReadonlyArray<{
    readonly url: string;
    readonly pos: readonly [number, number, number];
    readonly rotY: number;
    readonly w: number;
    readonly h: number;
    readonly flipX?: boolean;
    readonly warmTint?: readonly [number, number, number];
    readonly fogScale?: number;
    readonly op?: number;
    readonly mistBaseY?: number;
    readonly mistTopY?: number;
    readonly swayAmp?: number;
    readonly order?: number;
    readonly shotAOnly?: boolean;
    readonly shotBOnly?: boolean;
    readonly clipLeftX?: number;
    readonly clipRightX?: number;
  }> = [
    // 1. SHOT A COLOSSAL TOWERING SUNLIT WUDANG GRANITE CLIFF FACE rising naturally above the Right Red Gallery Roof!
    //    Positioned so flipX's organic jagged granite & pine left silhouette rises majestically across the upper-right sky
    //    (Y-gated clipLeftX shields right gallery wall below roofline with ZERO vertical clip line against the sky!)
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [12.0, TERRACE3_Y + 13.8, -150.2],
      rotY: -0.34,
      w: 23.0,
      h: 31.0,
      flipX: true,
      warmTint: [1.06, 1.01, 0.88],
      fogScale: 0.08,
      op: 0.99,
      mistBaseY: 0.0,
      mistTopY: 0.04,
      order: -1,
      shotAOnly: true,
      clipLeftX: 6.26,
    },
    // Second towering sunlit granite cliff peak stepping naturally back into the misty upper-right canyon sky!
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [15.0, TERRACE3_Y + 13.4, -161.2],
      rotY: -0.26,
      w: 25.0,
      h: 31.0,
      flipX: true,
      warmTint: [1.02, 0.98, 0.9],
      fogScale: 0.14,
      op: 0.97,
      mistBaseY: 0.0,
      mistTopY: 0.09,
      order: -2,
      shotAOnly: true,
      clipLeftX: 6.3,
    },
    // Third receding sheer right granite cliff peak framing the misty upper-right valley past Yitianmen
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [21.5, TERRACE3_Y + 13.0, -175.5],
      rotY: -0.22,
      w: 28.0,
      h: 29.0,
      flipX: true,
      warmTint: [0.94, 0.96, 0.93],
      fogScale: 0.24,
      op: 0.92,
      mistBaseY: 0.02,
      mistTopY: 0.2,
      order: -3,
      shotAOnly: true,
      clipLeftX: 6.4,
    },
    // Lush deep-emerald Wudang pine crown peeking naturally above the far gallery roof beside the sunlit granite cliff base
    {
      url: '/real_v7/zixiao_diorama/zixiao_cypress_r.webp',
      pos: [9.6, TERRACE3_Y + 8.6, -161.5],
      rotY: -0.22,
      w: 8.2,
      h: 11.2,
      warmTint: [0.66, 0.82, 0.6],
      fogScale: 0.16,
      op: 0.95,
      mistBaseY: 0.0,
      mistTopY: 0.14,
      swayAmp: 0.07,
      order: -1,
      shotAOnly: true,
      clipLeftX: 6.26,
    },
    // 2. SHOT A FAR-LEFT ABYSS VERTIGO & DEEP CANYON SEAL (clipRightX: -6.8 strictly behind Feishu & left parapet — ZERO ghostly mist wash over Feishu!)
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-15.2, TERRACE3_Y - 1.2, -148.5],
      rotY: 0.56,
      w: 26.0,
      h: 28.0,
      flipX: false,
      warmTint: [0.94, 0.95, 0.88],
      fogScale: 0.18,
      op: 0.99,
      mistBaseY: 0.0,
      mistTopY: 0.03,
      order: -1,
      shotAOnly: true,
      clipRightX: -6.85,
    },
    // Deep canyon evergreen forest floor veil tucked strictly in far-left abyss (clipRightX: -7.2, NEVER overlaps Feishu or Yitianmen!)
    {
      url: '/real_v7/zixiao_diorama/zixiao_zhanqi_peak.webp',
      pos: [-24.5, TERRACE3_Y - 4.4, -149.0],
      rotY: 0.68,
      w: 32.0,
      h: 18.0,
      flipX: false,
      warmTint: [0.84, 0.92, 0.86],
      fogScale: 0.22,
      op: 0.96,
      mistBaseY: 0.0,
      mistTopY: 0.02,
      order: -2,
      shotAOnly: true,
      clipRightX: -7.2,
    },
    // Sheer sunlit Nanyan left chasm cliff gorge visible wide open past parapet & through Dragon Shrine arch!
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-18.2, TERRACE3_Y + 4.4, -160.2],
      rotY: 0.44,
      w: 32.0,
      h: 26.5,
      flipX: false,
      warmTint: [1.0, 0.99, 0.91],
      fogScale: 0.22,
      op: 0.97,
      mistBaseY: 0.0,
      mistTopY: 0.1,
      order: -1,
      shotAOnly: true,
      clipRightX: -6.85,
    },
    // Second monumental sheer sunlit canyon cliff plunging into the deep left chasm gorge between Dragon Shrine & Yitianmen!
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-14.2, TERRACE3_Y + 8.0, -172.5],
      rotY: 0.34,
      w: 24.0,
      h: 26.5,
      flipX: false,
      warmTint: [0.97, 0.98, 0.92],
      fogScale: 0.26,
      op: 0.95,
      mistBaseY: 0.02,
      mistTopY: 0.16,
      order: -2,
      shotAOnly: true,
    },
    // Third distant receding canyon cliff silhouette fading into layered morning valley mist
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-23.5, TERRACE3_Y + 7.0, -181.0],
      rotY: 0.32,
      w: 34.0,
      h: 25.0,
      flipX: false,
      warmTint: [0.9, 0.94, 0.94],
      fogScale: 0.4,
      op: 0.88,
      mistBaseY: 0.04,
      mistTopY: 0.28,
      order: -3,
      shotAOnly: true,
    },
    // Mid-distance misty layered karst peak visible cleanly in the left valley chasm between Dragon Shrine & Yitianmen!
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-12.2, TERRACE3_Y + 6.4, -177.5],
      rotY: 0.28,
      w: 20.0,
      h: 24.0,
      flipX: false,
      warmTint: [0.91, 0.95, 0.96],
      fogScale: 0.46,
      op: 0.82,
      mistBaseY: 0.04,
      mistTopY: 0.34,
      order: -3,
      shotAOnly: true,
    },
    // Flanking deep emerald mountain pines behind Yitianmen's left & right stone shoulders (far from 3D pines -> zero 2D bisection!)
    {
      url: '/real_v7/zixiao_diorama/zixiao_cypress_l.webp',
      pos: [-11.8, TERRACE3_Y + 6.6, -174.5],
      rotY: 0.16,
      w: 11.4,
      h: 13.4,
      warmTint: [0.68, 0.82, 0.64],
      fogScale: 0.3,
      op: 0.9,
      mistBaseY: 0.02,
      mistTopY: 0.22,
      swayAmp: 0.05,
      order: -2,
      shotAOnly: true,
    },
    {
      url: '/real_v7/zixiao_diorama/zixiao_cypress_r.webp',
      pos: [12.0, TERRACE3_Y + 7.4, -173.5],
      rotY: -0.16,
      w: 11.8,
      h: 14.2,
      warmTint: [0.7, 0.84, 0.66],
      fogScale: 0.28,
      op: 0.92,
      mistBaseY: 0.02,
      mistTopY: 0.2,
      swayAmp: 0.05,
      order: -2,
      shotAOnly: true,
    },
    // 3. SHOT B MONUMENTAL GROUNDED SUNLIT GRANITE CLIFFS ON BOTH OUTER PASS CORNERS (3D sculpted pines + crags own the pine bands!)
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-12.2, TERRACE3_Y + 8.6, -183.4],
      rotY: 0.26,
      w: 21.0,
      h: 26.5,
      flipX: false,
      warmTint: [1.05, 1.0, 0.9],
      fogScale: 0.14,
      op: 0.98,
      mistBaseY: 0.0,
      mistTopY: 0.12,
      order: -2,
      shotBOnly: true,
    },
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [12.4, TERRACE3_Y + 8.8, -183.8],
      rotY: -0.26,
      w: 21.0,
      h: 26.5,
      flipX: true,
      warmTint: [1.05, 1.0, 0.9],
      fogScale: 0.15,
      op: 0.98,
      mistBaseY: 0.0,
      mistTopY: 0.12,
      order: -2,
      shotBOnly: true,
    },
  ];

  const shotACutouts: Array<{
    readonly mesh: THREE.Mesh;
    readonly mat: THREE.ShaderMaterial;
    readonly baseOp: number;
  }> = [];
  const shotBCutouts: Array<{
    readonly mesh: THREE.Mesh;
    readonly mat: THREE.ShaderMaterial;
    readonly baseOp: number;
  }> = [];
  const cutoutMats: THREE.ShaderMaterial[] = [];
  for (const cs of canyonCutoutSpecs) {
    const baseOp = cs.op ?? 0.94;
    const cMat = makeCutoutCliffMat(photoFallbackTex, {
      flipX: cs.flipX ?? false,
      warmTint: cs.warmTint ?? [1.0, 1.0, 0.96],
      fogScale: cs.fogScale ?? 0.3,
      opacity: baseOp,
      mistBaseY: cs.mistBaseY ?? 0.02,
      mistTopY: cs.mistTopY ?? 0.24,
      swayAmp: cs.swayAmp ?? 0.0,
      clipLeftX: cs.clipLeftX ?? -999.0,
      clipRightX: cs.clipRightX ?? 999.0,
    });
    act3DeferredPhotoBindings.push({ url: cs.url, mat: cMat });
    cutoutMats.push(cMat);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(cs.w, cs.h, cs.swayAmp ? 2 : 1, cs.swayAmp ? 6 : 1),
      cMat,
    );
    m.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    m.rotation.y = cs.rotY;
    m.renderOrder = cs.order ?? -2;
    if (cs.shotBOnly) {
      shotBBackdropGroup.add(m);
      shotBCutouts.push({ mesh: m, mat: cMat, baseOp });
    } else {
      act3BackdropGroup.add(m);
      if (cs.shotAOnly) shotACutouts.push({ mesh: m, mat: cMat, baseOp });
    }
  }

  // Far atmospheric misty Wudang karst mountain ridges strictly outside Terrace 4's Sky-Mirror pool & balustrade
  // (replaces repetitive blue sawtooth peaks behind Yitianmen + preserves dayue_taihe_cloudsea.webp contract!)
  const vistaSpecs: ReadonlyArray<{
    readonly name: string;
    readonly url: string;
    readonly pos: readonly [number, number, number];
    readonly rotY: number;
    readonly w: number;
    readonly h: number;
    readonly op: number;
  }> = [
    {
      name: 'Act3VistaLeftCanyon',
      url: '/real_v7/official/dayue_taihe_cloudsea.webp',
      pos: [-34.5, TERRACE3_Y + 6.4, -152.0],
      rotY: 0.62,
      w: 54.0,
      h: 28.0,
      op: 0.82,
    },
    {
      name: 'Act3VistaFarLeft',
      url: '/real_v7/photos_extra/liuzr_wd_12.webp',
      pos: [-34.0, TERRACE3_Y + 14.5, -246.0],
      rotY: 0.16,
      w: 92.0,
      h: 46.0,
      op: 0.72,
    },
    {
      name: 'Act3VistaFarRight',
      url: '/real_v7/official/dayue_taihe_cloudsea.webp',
      pos: [40.0, TERRACE3_Y + 13.8, -245.0],
      rotY: -0.22,
      w: 92.0,
      h: 46.0,
      op: 0.7,
    },
  ];

  const vistaEntries: Array<{
    readonly mesh: THREE.Mesh;
    readonly mat: THREE.ShaderMaterial;
    readonly baseOp: number;
  }> = [];
  for (const vp of vistaSpecs) {
    const vMat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: false,
      edgeSoftX: 0.26,
      edgeSoftY: 0.24,
      topAlphaSoft: 0.34,
      warmTint: [0.94, 0.97, 1.0],
      fogScale: 0.24,
      opacity: vp.op,
      depthWrite: false,
      skyKeyStrength: 0.76,
      skyKeyMinY: 0.52,
    });
    act3DeferredPhotoBindings.push({ url: vp.url, mat: vMat });
    const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vp.w, vp.h), vMat);
    vMesh.name = vp.name;
    vMesh.position.set(vp.pos[0], vp.pos[1], vp.pos[2]);
    vMesh.rotation.y = vp.rotY;
    vMesh.renderOrder = -4;
    act3BackdropGroup.add(vMesh);
    vistaEntries.push({ mesh: vMesh, mat: vMat, baseOp: vp.op });
  }
  freezeStaticSubtree(act3BackdropGroup);
  freezeStaticSubtree(shotBBackdropGroup);

  // Luminous sunlit morning valley mist ribbons drifting softly through the left canyon chasm & flanking Yitianmen
  const cliffMistRibbons: CliffMistRibbon[] = [];
  const ribbonSpecs: ReadonlyArray<
    readonly [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  > = [
    // All left valley mist ribbons pushed strictly OUTSIDE & BEHIND Feishu & left parapet (clipRightX <= -7.8, ZERO mist in front of Feishu!)
    [-21.5, TERRACE3_Y - 0.8, -124.0, 22.0, 8.6, 0.12, 0, 0.54, -999.0, -8.4, -999.0],
    [-24.5, TERRACE3_Y + 0.2, -141.0, 24.0, 9.0, 0.08, 2, 0.46, -999.0, -8.6, -999.0],
    [-20.5, TERRACE3_Y - 1.2, -158.0, 22.0, 8.2, -0.06, 1, 0.48, -999.0, -8.2, -999.0],
    [-18.5, TERRACE3_Y - 1.2, -112.0, 18.0, 6.8, 0.06, 3, 0.46, -999.0, -8.0, -999.0],
    [18.5, TERRACE3_Y + 4.8, -148.0, 22.0, 8.0, -0.14, 0, 0.4, -999.0, 999.0, 6.8],
    // Soft luminous mountain mist hugging the lower flanks outside 一天门 (kept completely behind Feishu & clear of stairs!)
    [-14.2, TERRACE3_Y + 1.8, -166.2, 16.0, 6.4, 0.22, 2, 0.52, TERRACE3_Y - 0.4, -7.2, -999.0],
    [14.6, TERRACE3_Y + 2.4, -166.2, 16.0, 6.4, -0.22, 3, 0.46, TERRACE3_Y - 0.2, 999.0, 6.4],
    [-11.8, TERRACE3_Y + 1.6, -166.4, 10.5, 4.6, 0.18, 0, 0.4, TERRACE3_Y - 0.2, -7.2, -999.0],
    [10.8, TERRACE3_Y + 2.0, -165.4, 10.5, 4.6, -0.18, 1, 0.4, TERRACE3_Y - 0.2, 999.0, 5.8],
    [-12.4, TERRACE3_Y + 3.4, -170.4, 13.0, 5.4, 0.14, 1, 0.42, TERRACE3_Y + 1.8, -5.6, -999.0],
    [12.8, TERRACE3_Y + 3.6, -170.8, 13.0, 5.4, -0.14, 2, 0.4, TERRACE3_Y + 1.8, 999.0, 5.6],
    // Valley mist veils screening distant Act 4 rim flanks outside Yitianmen in Shot A (strictly outside |x| > 4.6!)
    [-9.2, TERRACE3_Y + 5.6, -174.6, 12.5, 5.6, 0.12, 0, 0.62, TERRACE3_Y + 2.2, -4.6, -999.0],
    [9.4, TERRACE3_Y + 5.8, -174.8, 12.5, 5.6, -0.12, 3, 0.6, TERRACE3_Y + 2.2, 999.0, 4.6],
  ];

  for (const [mx, my, mz, mw, mh, rotY, texIdx, op, floorY, clipRightX, clipLeftX] of ribbonSpecs) {
    const tex = puffTexs[texIdx % puffTexs.length] ?? photoFallbackTex;
    const mat = makeRealCloudPuffMat(tex, {
      baseOpacity: op,
      warmDawn: 0.24,
      floorY,
      clipRightX,
      clipLeftX,
    });
    registerPuffUniform(texIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    fogAwareMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.position.set(mx, my, mz);
    m.rotation.y = rotY;
    root.add(m);
    cliffMistRibbons.push({ mesh: m, mat, baseX: mx, baseOp: op, phase: mz * 0.11 });
  }

  // Deep valley TRUE 3D vertex-displaced cloud-sea drifting below the Nanyan 1050M cliff chasm!
  const nanyanCloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uNanyanMix: { value: 0.0 },
      uRangeFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        float env = 1.0 - smoothstep(0.45, 1.0, r);
        float w1 = sin(p.x * 0.085 + uTime * 0.26) * cos(p.y * 0.075 - uTime * 0.20);
        float w2 = sin((p.x + p.y) * 0.14 - uTime * 0.34) * 0.5;
        float disp = (w1 * 0.65 + w2 * 0.35) * 2.4 * env;
        p.z += disp;
        vWaveH = disp * 0.42;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uNanyanMix;
      uniform float uRangeFade;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        vec2 uv1 = vW.xz * 0.015 + vec2(uTime * 0.005, -uTime * 0.003);
        vec2 uv2 = vW.xz * 0.028 - vec2(uTime * 0.003, uTime * 0.004);
        float lum = texture2D(uMap, uv1).r * 0.65 + texture2D(uMap, uv2).r * 0.35;
        float billows = clamp(smoothstep(0.28, 0.84, lum) + vWaveH * 0.26, 0.0, 1.0);
        vec3 col = mix(vec3(0.42, 0.49, 0.54), vec3(0.96, 0.96, 0.94), billows);
        float edge = 1.0 - smoothstep(0.45, 0.98, r);
        float a = edge * (0.36 + 0.54 * billows) * (0.25 + 0.75 * uNanyanMix) * uRangeFade;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  registerCloudSeaUniform(
    nanyanCloudSeaMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
  );
  const nanyanCloudSea = new THREE.Mesh(
    new THREE.PlaneGeometry(148, 148, 56, 56),
    nanyanCloudSeaMat,
  );
  nanyanCloudSea.rotation.x = -Math.PI / 2;
  nanyanCloudSea.position.set(-28.0, TERRACE3_Y - 4.8, -142.0);
  nanyanCloudSea.visible = false;
  root.add(nanyanCloudSea);

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act3AssetsLoaded = false;
  function ensureAct3AssetsLoaded(): void {
    if (act3AssetsLoaded) return;
    act3AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    ensureAct3CraftTexturesLoaded();
    loadDeferredNanyanPine();
    loadDeferredDragonIncense3D();
    // Preserve progressive preload contract for Nanyan dragon archive image
    loadDeferredTex('/gallery_real/nanyan_dragon.webp', { srgb: true });
    for (const item of act3DeferredPhotoBindings) {
      loadDeferredTex(item.url, { srgb: true }, (tex) => {
        if (item.mat.uniforms.uMap) {
          item.mat.uniforms.uMap.value = tex;
        }
      });
    }
  }

  function setFarHidden(): void {
    nanyanCloudSea.visible = false;
    act3BackdropGroup.visible = false;
    shotBBackdropGroup.visible = false;
    museumGlassGroup.visible = false;
    teaGlowLight.intensity = 0.0;
  }

  function update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    camZ: number,
    { nanyanMix = 0, mistGateMix = 0 }: Act3NanyanUpdateOptions = {},
  ): void {
    nanyanPineUniforms.uTime.value = t;
    teaGlowLight.intensity = camZ < -118.0 && camZ > -176.0 ? 8.5 : 0.0;
    // Show museum glass glaze before exiting Zixiao Hall so it never pops on during Stairway 2 climb; hide cleanly during artwork inspect!
    const camX = camPos ? camPos.x : 0;
    museumGlassGroup.visible = camZ < -94.0 && camZ > -165.0 && camX < 3.2;

    // Fade Act 3 distant canyon vistas cleanly BEFORE Santianmen (camZ -173.5 -> -179.5) so they never overlap Terrace 4's Sky-Mirror or balustrade!
    const act3VistaFade = THREE.MathUtils.smoothstep(camZ, -179.5, -173.5);
    const showAct3Backdrop = camZ < -78.0 && camZ > -179.5;
    act3BackdropGroup.visible = showAct3Backdrop;
    for (const ve of vistaEntries) {
      ve.mesh.visible = act3VistaFade > 0.005;
      if (ve.mesh.visible) ve.mat.uniforms.uOpacity!.value = ve.baseOp * act3VistaFade;
      else ve.mat.uniforms.uOpacity!.value = 0.0;
    }
    const shotAFade = camZ < -78.0 ? THREE.MathUtils.smoothstep(camZ, -163.5, -159.0) : 0.0;
    for (const sc of shotACutouts) {
      sc.mesh.visible = shotAFade > 0.005;
      if (sc.mesh.visible) sc.mat.uniforms.uOpacity!.value = sc.baseOp * shotAFade;
      else sc.mat.uniforms.uOpacity!.value = 0.0;
    }
    // Fade Shot B cliff cutouts before Santianmen and retire Shot B flanks cleanly once inside Santianmen's portal (-183.8)!
    const shotBIn = 1.0 - THREE.MathUtils.smoothstep(camZ, -161.5, -158.0);
    const shotBOut = THREE.MathUtils.smoothstep(camZ, -182.5, -178.5);
    const shotBCutoutFade = shotBIn * shotBOut;
    const showShotBBackdrop = camZ <= -158.0 && camZ > -183.8;
    shotBBackdropGroup.visible = showShotBBackdrop;
    for (const sc of shotBCutouts) {
      sc.mesh.visible = shotBCutoutFade > 0.005;
      if (sc.mesh.visible) sc.mat.uniforms.uOpacity!.value = sc.baseOp * shotBCutoutFade;
      else sc.mat.uniforms.uOpacity!.value = 0.0;
    }
    if (showAct3Backdrop || showShotBBackdrop) {
      for (const cm of cutoutMats) {
        cm.uniforms.uTime!.value = t;
      }
    }

    // 1. Living 3D Dragon-Head Incense ember glow pulse + dual-layer curling backlit smoke
    const inNanyanZone = camZ < -104.0 && camZ > -186.0;
    if (dragonPulse > 0.001) {
      dragonPulse = Math.max(0, dragonPulse - dt * 0.45);
    }
    if (inNanyanZone) {
      for (const em of dragonEmberMats) {
        em.emissiveIntensity = 2.0 + Math.sin(t * 2.8) * 0.28 + dragonPulse * 2.4;
      }
      incenseSmokeMat.uniforms.uTime!.value = t;
      incenseSmokeMat.uniforms.uBoost!.value = dragonPulse;
      dragonFarSmokeMat.uniforms.uTime!.value = t + 3.7;
      dragonFarSmokeMat.uniforms.uBoost!.value = dragonPulse;
    }

    // 2. Real photographic cliffside cloud puffs + deep valley cloud-sea gentle drift (smooth distance envelopes, zero hard pop)
    const cloudSeaFade =
      THREE.MathUtils.smoothstep(-camZ, 36.0, 68.0) *
      (1.0 - THREE.MathUtils.smoothstep(-camZ, 178.0, 192.0));
    const showCloudSea = cloudSeaFade > 0.005;
    nanyanCloudSea.visible = showCloudSea;
    if (showCloudSea) {
      nanyanCloudSeaMat.uniforms.uTime!.value = t;
      nanyanCloudSeaMat.uniforms.uNanyanMix!.value = nanyanMix;
      nanyanCloudSeaMat.uniforms.uRangeFade!.value = cloudSeaFade;
    }
    const ribbonFade =
      THREE.MathUtils.smoothstep(-camZ, 72.0, 102.0) *
      (1.0 - THREE.MathUtils.smoothstep(-camZ, 178.0, 192.0));
    const showMistRibbons = ribbonFade > 0.005;
    for (const rb of cliffMistRibbons) {
      rb.mesh.visible = showMistRibbons;
      if (!showMistRibbons) continue;
      rb.mat.uniforms.uTime!.value = t;
      rb.mat.uniforms.uStrength!.value =
        rb.baseOp * ribbonFade * (0.72 + 0.32 * nanyanMix + 0.16 * mistGateMix);
      rb.mesh.position.x = rb.baseX + Math.sin(t * 0.14 + rb.phase) * 1.85;
    }
  }

  return {
    dragonArtifactGroup,
    triggerDragonIncense,
    ensureAct3AssetsLoaded,
    setFarHidden,
    update,
  };
}
