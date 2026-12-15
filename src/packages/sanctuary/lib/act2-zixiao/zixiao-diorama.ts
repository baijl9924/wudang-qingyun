import * as THREE from 'three';
import {
  STAIR_Z1,
  TERRACE2_Y,
  ZIXIAO_CENSER_INFO,
  ZIXIAO_HOTSPOTS,
  type ZixiaoHotspot,
} from '../../../topography';
import type { SanctuaryMaterials, SanctuaryTexLoader } from '../craft/materials';
import { notifySanctuaryWarmup } from '../craft/asset-cache';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import { attachZixiaoBlenderAssets } from './zixiao-blender-assets';
import {
  applyWudangBluestoneCraftShader,
  buildMingBronzeCenser,
  buildMingCloisterWings,
  buildSculpted3DDanbiGeometry,
  createDanbiDragonReliefMapsAsync,
  makeCarvedBalustradeMaps,
  type DanbiAsyncBakeHandle,
  type PbrThreeMapSet,
} from './zixiao-craft';
import { buildZixiaoMountainGateFacade } from './zixiao-gate-facade';
import {
  buildZixiaoHotspotsAndLoupe,
  type ZixiaoHotspotEntry,
  type ZixiaoHotspotInspectPose,
} from './zixiao-hotspots';
import { buildZixiaoPalaceVestibule } from './zixiao-vestibule';

export type ZixiaoHallUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uDepthMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uPassThrough: THREE.IUniform<number>;
  uSunPulse: THREE.IUniform<number>;
  uInspectMix: THREE.IUniform<number>;
  uInspectDirect: THREE.IUniform<number>;
  uInspectFocusUv: THREE.IUniform<THREE.Vector2>;
  uHallSize: THREE.IUniform<THREE.Vector2>;
};

export type ZixiaoHallShaderMat = THREE.ShaderMaterial & {
  uniforms: ZixiaoHallUniforms;
};

type FoliageOrPeakShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uTime: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
    uFogDensity: THREE.IUniform<number>;
    uFogScale: THREE.IUniform<number>;
    uOpacity: THREE.IUniform<number>;
    uPassThrough: THREE.IUniform<number>;
    uInspectMix: THREE.IUniform<number>;
    uPreArchFog: THREE.IUniform<number>;
    uSwayAmp: THREE.IUniform<number>;
    uIsPeak: THREE.IUniform<number>;
    uFlipX: THREE.IUniform<number>;
    uUvRange: THREE.IUniform<THREE.Vector4>;
    uWarmGrade: THREE.IUniform<number>;
  };
};

type MidMistShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uTime: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
    uOpacity: THREE.IUniform<number>;
  };
};

export interface ZixiaoDioramaState {
  readonly inspecting?: { readonly kind?: string } | null;
  readonly act2CurtainVis?: number;
  readonly hoveredObj?: THREE.Object3D | null;
}

export interface BuildZixiaoRoyalPlazaOptions {
  readonly scene: THREE.Scene;
  readonly loadTex?: SanctuaryTexLoader;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
  readonly interactables: THREE.Object3D[];
}

export interface ZixiaoRoyalPlazaUpdateArgs {
  readonly t: number;
  readonly dt: number;
  readonly camera: THREE.Camera;
  readonly curFog: THREE.Color;
  readonly curFogDensity: number;
  readonly state: ZixiaoDioramaState;
}

export interface ZixiaoRoyalPlaza {
  readonly root: THREE.Group;
  readonly hallMesh: THREE.Mesh;
  readonly hallMat: ZixiaoHallShaderMat;
  readonly peakMesh: THREE.Mesh;
  readonly censerGroup: THREE.Group;
  readonly censerPos: THREE.Vector3;
  ensureCliffIslandLoaded(): void;
  ensurePreloaded(): void;
  readonly hotspotEntries: readonly ZixiaoHotspotEntry[];
  showDetailForHotspot(
    spot: ZixiaoHotspot,
    options?: { readonly replayInk?: boolean },
  ): ZixiaoHotspotInspectPose | null;
  replayDetailInk(): void;
  triggerCenserPlume(): void;
  update(args: ZixiaoRoyalPlazaUpdateArgs): void;
  dispose(): void;
}

/**
 * Act 2 — 「展」· 紫霄宫皇家崇台 (Open Ming Courtyard + 3D Zixiao Hall Diorama + 展旗峰).
 */
export function buildZixiaoRoyalPlaza({
  scene,
  fogAct1,
  materials,
  interactables,
}: BuildZixiaoRoyalPlazaOptions): ZixiaoRoyalPlaza {
  const { slateWallMat, basaltWallMat, stoneMat, bronzeMat, cloudSeaRealTex } = materials;

  const basaltMat = basaltWallMat || slateWallMat;
  const root = new THREE.Group();
  root.name = 'ZixiaoRoyalPlazaDiorama';
  scene.add(root);

  const T2_Z_START = STAIR_Z1 - 0.68;
  const BASIN_Z_END = -85.35;
  const STEP_Z0 = -85.2;
  const STEP_Z1 = -94.85;
  const STEP_RISE_TOTAL = 1.72;

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f24,
    roughness: 0.4,
    metalness: 0.8,
    envMapIntensity: 1.2,
  });
  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b6,
    emissive: new THREE.Color(0xff9c34),
    emissiveIntensity: 2.8,
    roughness: 0.28,
    metalness: 0.02,
    toneMapped: false,
  });

  const balMaps = makeCarvedBalustradeMaps(4);
  // Keep Scene 1 Zixiao Gate facade balustrade tint untouched for zero Scene 1 regression
  const gateCarvedBalMat = new THREE.MeshStandardMaterial({
    map: balMaps.map,
    normalMap: balMaps.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: balMaps.roughnessMap,
    color: 0x6c7c88,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  // Cool Weathered Grey Wudang Bluestone Ashlar suite for Act 2 3-tier Sumeru plaza, balustrades & steps (ZERO flat beige clay!)
  const ashlarDiff = materials.stoneDiff.clone();
  ashlarDiff.repeat.set(2.4, 1.2);
  ashlarDiff.needsUpdate = true;
  const ashlarNor = materials.stoneNor.clone();
  ashlarNor.repeat.set(2.4, 1.2);
  ashlarNor.needsUpdate = true;
  const ashlarRough = materials.stoneRough.clone();
  ashlarRough.repeat.set(2.4, 1.2);
  ashlarRough.needsUpdate = true;

  const riserDiff = materials.stoneDiff.clone();
  riserDiff.repeat.set(3.4, 1.3);
  riserDiff.needsUpdate = true;
  const riserNor = materials.stoneNor.clone();
  riserNor.repeat.set(3.4, 1.3);
  riserNor.needsUpdate = true;
  const riserRough = materials.stoneRough.clone();
  riserRough.repeat.set(3.4, 1.3);
  riserRough.needsUpdate = true;

  // Weathered Mossy Grey Wudang Bluestone Ashlar suite with crisp sunlit golden-stone vs cool shadow-map balustrade/step contrast!
  const hanbaiyuPanelMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: materials.balustradeDiff,
      normalMap: materials.balustradeNor,
      normalScale: new THREE.Vector2(1.95, 1.95),
      color: 0xadaba0,
      roughness: 0.89,
      metalness: 0.0,
      envMapIntensity: 0.1,
    }),
    {
      cacheKey: 'wudang_act2_bal_panel_v2',
      baseY: TERRACE2_Y,
      indirectScale: 0.36,
      directScale: 1.64,
      mossGain: 0.22,
      mortarGain: 0.12,
    },
  );
  const hanbaiyuStoneMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: ashlarDiff,
      normalMap: ashlarNor,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughnessMap: ashlarRough,
      color: 0xa7a59b,
      roughness: 0.89,
      metalness: 0.0,
      envMapIntensity: 0.1,
    }),
    {
      cacheKey: 'wudang_act2_stone_cap_v2',
      baseY: TERRACE2_Y,
      indirectScale: 0.36,
      directScale: 1.66,
      mossGain: 0.24,
      mortarGain: 0.2,
    },
  );
  // Deeply shadowed weathered grey bluestone for stair risers & retaining walls -> dramatic dark-riser vs sunlit-tread architectural contrast!
  const hanbaiyuWallMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: riserDiff,
      normalMap: riserNor,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughnessMap: riserRough,
      color: 0x56595a,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.08,
    }),
    {
      cacheKey: 'wudang_act2_riser_wall_v2',
      baseY: TERRACE2_Y,
      indirectScale: 0.34,
      directScale: 1.38,
      mossGain: 0.32,
      mortarGain: 0.28,
    },
  );
  const stairTreadMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: ashlarDiff,
      normalMap: ashlarNor,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: ashlarRough,
      color: 0xb4b1a6,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.09,
    }),
    {
      cacheKey: 'wudang_act2_stair_tread_v2',
      baseY: TERRACE2_Y,
      indirectScale: 0.34,
      directScale: 1.72,
      mossGain: 0.18,
      mortarGain: 0.22,
    },
  );

  // Defer 512x1024 (524k px) Danbi procedural relief bake until approaching Act 2 (`ensureBackdropTextures`)
  const danbiPlaceholderDiff = new THREE.DataTexture(new Uint8Array([146, 148, 144, 255]), 1, 1);
  danbiPlaceholderDiff.colorSpace = THREE.SRGBColorSpace;
  danbiPlaceholderDiff.needsUpdate = true;
  const danbiPlaceholderNor = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  danbiPlaceholderNor.needsUpdate = true;
  const danbiPlaceholderRough = new THREE.DataTexture(new Uint8Array([220, 220, 220, 255]), 1, 1);
  danbiPlaceholderRough.needsUpdate = true;
  let danbiBakedMaps: PbrThreeMapSet | null = null;
  let danbiBakeHandle: DanbiAsyncBakeHandle | null = null;

  const danbiMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: danbiPlaceholderDiff,
      normalMap: danbiPlaceholderNor,
      normalScale: new THREE.Vector2(2.45, 2.45),
      roughnessMap: danbiPlaceholderRough,
      vertexColors: true,
      color: 0xb2afa3,
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
    {
      cacheKey: 'wudang_act2_danbi_relief_v4',
      baseY: TERRACE2_Y,
      indirectScale: 0.36,
      directScale: 1.72,
      mossGain: 0.14,
      mortarGain: 0.02,
    },
  );

  /* ==========================================================================
     1. EXPANSIVE OPEN-AIR IMPERIAL COURTYARD, SKY-MIRROR CURBS & ENCLOSURE WALLS
     ========================================================================== */
  const plazaGroup = new THREE.Group();
  root.add(plazaGroup);

  const wingLen = T2_Z_START - BASIN_Z_END;
  const wingMidZ = (T2_Z_START + BASIN_Z_END) * 0.5;

  const frontEntryDeck = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.32, 1.55), stoneMat);
  frontEntryDeck.position.set(0, TERRACE2_Y - 0.14, T2_Z_START - 0.36);

  const plazaCastRecvParts: THREE.Mesh[] = [];
  const plazaRecvParts: THREE.Mesh[] = [frontEntryDeck];
  const plazaNoShadowParts: THREE.Mesh[] = [];

  buildMingCloisterWings({
    plazaGroup,
    TERRACE2_Y,
    wingLen,
    wingMidZ,
    materials,
    basaltMat: hanbaiyuStoneMat,
    darkBronzeMat,
    amberLanternMat,
    carvedBalMat: hanbaiyuPanelMat,
  });

  const gateFacade = buildZixiaoMountainGateFacade({
    plazaGroup: root,
    TERRACE2_Y,
    STAIR_Z1,
    materials,
    fogAct1,
    basaltMat,
    darkBronzeMat,
    amberLanternMat,
    carvedBalMat: gateCarvedBalMat,
  });

  /* ==========================================================================
     2. MONUMENTAL 3-TIER HANBAIYU SUMERU TERRACE, NATURAL STONE STEPS & `云龙丹陛`
     ========================================================================== */
  const STEP_COUNT = 10;
  const stepRun = (STEP_Z0 - STEP_Z1) / STEP_COUNT;
  const stepRise = STEP_RISE_TOTAL / STEP_COUNT;

  const flightW = 4.65 - 1.37;
  const flightMidX = (1.37 + 4.65) * 0.5;
  const treadSlabGeo = new THREE.BoxGeometry(flightW + 0.02, 0.078, stepRun + 0.082);
  for (let i = 0; i < STEP_COUNT; i++) {
    const yTop = TERRACE2_Y + (i + 1) * stepRise;
    const zMid = STEP_Z0 - (i + 0.5) * stepRun;
    const riserH = (i + 1) * stepRise + 0.44;
    const riserGeo = new THREE.BoxGeometry(flightW, riserH, stepRun + 0.02);
    for (const sd of [-1, 1] as const) {
      // Darker weathered bluestone recessed stair riser + overhanging bluestone nosing slab + physical shadow groove!
      const riser = new THREE.Mesh(riserGeo, hanbaiyuWallMat);
      riser.position.set(sd * flightMidX, yTop - 0.072 - riserH * 0.5, zMid - 0.028);
      const treadSlab = new THREE.Mesh(treadSlabGeo, stairTreadMat);
      treadSlab.position.set(sd * flightMidX, yTop - 0.039, zMid + 0.024);
      plazaCastRecvParts.push(riser, treadSlab);
    }
  }

  const lotusFinialCoords: Array<readonly [number, number, number]> = [];
  const tierConfigs: readonly {
    readonly zFront: number;
    readonly zBack: number;
    readonly h: number;
  }[] = [
    { zFront: -85.45, zBack: -88.7, h: 0.62 },
    { zFront: -88.7, zBack: -91.85, h: 1.18 },
    { zFront: -91.85, zBack: -95.08, h: STEP_RISE_TOTAL - 0.004 },
  ];
  const BAY_COUNT = 5;
  for (const sd of [-1, 1] as const) {
    for (const tc of tierConfigs) {
      const depth = tc.zFront - tc.zBack;
      const zMid = (tc.zFront + tc.zBack) * 0.5;
      const wTier = 10.45;
      const xMid = sd * (4.9 + wTier * 0.5);

      // Pale weathered Hanbaiyu Sumeru retaining masonry + projecting stone cornice ledge (ZERO bronze strips!)
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wTier, tc.h + 0.4, depth), hanbaiyuWallMat);
      wall.position.set(xMid, TERRACE2_Y + tc.h * 0.5 - 0.2, zMid);
      plazaRecvParts.push(wall);
      const topSlab = new THREE.Mesh(
        new THREE.BoxGeometry(wTier + 0.06, 0.13, depth + 0.08),
        hanbaiyuStoneMat,
      );
      topSlab.position.set(xMid, TERRACE2_Y + tc.h - 0.035, zMid + 0.02);
      plazaCastRecvParts.push(topSlab);

      // Segmented 5-bay carved Hanbaiyu marble balustrades (each bay maps 1:1 to a crisp lotus-cloud relief panel!)
      const balH = 0.56;
      const balY = TERRACE2_Y + tc.h + 0.03;
      const xStart = 5.06;
      const xEnd = 15.16;
      const baySpan = (xEnd - xStart) / BAY_COUNT;
      const bz = tc.zFront - 0.1;

      // Molded lower stone sill (地袱) + beveled upper marble handrail (寻杖)
      const totalBalW = xEnd - xStart;
      const totalMidX = sd * ((xStart + xEnd) * 0.5);
      const sillRail = new THREE.Mesh(
        new THREE.BoxGeometry(totalBalW, 0.08, 0.18),
        hanbaiyuStoneMat,
      );
      sillRail.position.set(totalMidX, balY + 0.04, bz);
      plazaRecvParts.push(sillRail);
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(totalBalW + 0.04, 0.085, 0.21),
        hanbaiyuStoneMat,
      );
      topRail.position.set(totalMidX, balY + balH + 0.045, bz);
      plazaCastRecvParts.push(topRail);

      const panelGeo = new THREE.BoxGeometry(baySpan - 0.24, balH - 0.08, 0.11);
      for (let bi = 0; bi < BAY_COUNT; bi++) {
        const bx = sd * (xStart + (bi + 0.5) * baySpan);
        const panel = new THREE.Mesh(panelGeo, hanbaiyuPanelMat);
        panel.position.set(bx, balY + 0.06 + (balH - 0.08) * 0.5, bz);
        plazaCastRecvParts.push(panel);
      }

      // Sculpted chamfered Hanbaiyu marble newel posts (望柱) crowned with 8-petal lotus finials!
      const postH = balH + 0.24;
      const postGeo = new THREE.BoxGeometry(0.22, postH, 0.22);
      const neckGeo = new THREE.BoxGeometry(0.25, 0.045, 0.25);
      for (let pk = 0; pk <= BAY_COUNT; pk++) {
        const px = sd * (xStart + pk * baySpan);
        const post = new THREE.Mesh(postGeo, hanbaiyuStoneMat);
        post.position.set(px, balY + postH * 0.5, bz);
        plazaCastRecvParts.push(post);
        const neck = new THREE.Mesh(neckGeo, hanbaiyuStoneMat);
        neck.position.set(px, balY + postH + 0.02, bz);
        plazaNoShadowParts.push(neck);
        lotusFinialCoords.push([px, balY + postH + 0.04, bz]);
      }
    }
  }

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(28.0, 2.2, 0.36), hanbaiyuStoneMat);
  upperDeck.position.set(0, TERRACE2_Y + STEP_RISE_TOTAL - 1.104, -94.96);
  plazaRecvParts.push(upperDeck);
  const hallSillPlinthL = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), hanbaiyuStoneMat);
  hallSillPlinthL.position.set(-6.1, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  const hallSillPlinthR = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), hanbaiyuStoneMat);
  hallSillPlinthR.position.set(6.1, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  plazaGroup.add(hallSillPlinthL, hallSillPlinthR);

  // Authentic Warm Weathered Limestone & Curved Peacock-Slate Ming Courtyard Side-Halls (`东西配殿`, ZERO boxy dark sheds!)
  const sideHallWallMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: ashlarDiff,
      normalMap: ashlarNor,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: ashlarRough,
      color: 0xa29c91,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.16,
    }),
    {
      cacheKey: 'wudang_act2_sidehall_wall_v1',
      baseY: TERRACE2_Y + 0.5,
      indirectScale: 0.56,
      directScale: 1.28,
      mossGain: 0.22,
      mortarGain: 0.18,
    },
  );
  const sideHallTimberMat = new THREE.MeshStandardMaterial({
    color: 0x4e2117,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });
  const sideHallRoofMat = new THREE.MeshStandardMaterial({
    map: materials.tileMaps.diff,
    normalMap: materials.tileMaps.nor,
    normalScale: new THREE.Vector2(1.05, 1.05),
    color: 0x43686f,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 0.44,
  });
  const sideHallGableShape = new THREE.Shape([
    new THREE.Vector2(-2.2, 0.0),
    new THREE.Vector2(2.2, 0.0),
    new THREE.Vector2(0.0, 1.48),
  ]);
  const sideHallGableGeo = new THREE.ExtrudeGeometry(sideHallGableShape, {
    depth: 0.34,
    bevelEnabled: false,
  });
  sideHallGableGeo.translate(0, 0, -0.17);
  for (const sd of [-1, 1] as const) {
    const ox = sd * 14.75;
    const oy = TERRACE2_Y + 0.55;
    const oz = -90.2;
    const shWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.15, 6.8), sideHallWallMat);
    shWall.position.set(ox, oy + 1.58, oz);
    plazaCastRecvParts.push(shWall);
    // Ming cinnabar corner columns + carved timber fascia bar under curved eaves
    for (const cx of [-2.12, 2.12] as const) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.12, 3.18, 8),
        sideHallTimberMat,
      );
      col.position.set(ox + cx, oy + 1.59, oz + 3.36);
      plazaNoShadowParts.push(col);
    }
    const shFascia = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.34, 0.24), sideHallTimberMat);
    shFascia.position.set(ox, oy + 2.98, oz + 3.38);
    plazaNoShadowParts.push(shFascia);
    const gableFront = new THREE.Mesh(sideHallGableGeo, sideHallWallMat);
    gableFront.position.set(ox, oy + 3.12, oz + 3.34);
    plazaCastRecvParts.push(gableFront);
    // Authentic curved Ming double-sloped glazed roof eaves (`makeMingCurvedEaveGeo`) + ridge finials
    for (const rSd of [-1, 1] as const) {
      const curvedSlope = new THREE.Mesh(
        materials.makeMingCurvedEaveGeo(7.6, 2.65, 1.48, 0.14, 0.22, rSd),
        sideHallRoofMat,
      );
      curvedSlope.position.set(ox, oy + 3.16, oz);
      plazaCastRecvParts.push(curvedSlope);
    }
    const shRidge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 7.65), sideHallRoofMat);
    shRidge.position.set(ox, oy + 4.68, oz);
    const shFinialF = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.26), sideHallRoofMat);
    shFinialF.position.set(ox, oy + 4.86, oz + 3.75);
    plazaNoShadowParts.push(shRidge, shFinialF);
  }

  // TRUE 3D Sculpted High-Relief Weathered Bluestone Cloud-Dragon Danbi Ramp (`高浮雕云龙丹陛`, ZERO flat vector sticker!)
  const rampLen = Math.hypot(STEP_Z0 - STEP_Z1, STEP_RISE_TOTAL);
  const rampAng = Math.atan2(STEP_RISE_TOTAL, STEP_Z0 - STEP_Z1);
  const rampMidY = TERRACE2_Y + STEP_RISE_TOTAL * 0.5 + 0.065;
  const rampMidZ = (STEP_Z0 + STEP_Z1) * 0.5;
  const dbShape = new THREE.Shape([
    new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.14),
    new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y - 0.14),
    new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y + STEP_RISE_TOTAL - 0.04),
    new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.04),
  ]);
  const dbGeo = new THREE.ExtrudeGeometry(dbShape, { depth: 2.74, bevelEnabled: false });
  dbGeo.rotateY(Math.PI / 2);
  dbGeo.translate(-1.37, 0, 0);
  const danbiBacking = new THREE.Mesh(dbGeo, hanbaiyuWallMat);
  plazaRecvParts.push(danbiBacking);
  const danbiBaseSlab = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.14, rampLen), hanbaiyuWallMat);
  danbiBaseSlab.position.set(0, rampMidY - 0.02, rampMidZ);
  danbiBaseSlab.rotation.x = rampAng;
  plazaCastRecvParts.push(danbiBaseSlab);

  // Real 3D vertex-displaced 80x160 high-relief carved cloud-dragon stone surface catching directional raking sunlight!
  const danbiReliefGeo = buildSculpted3DDanbiGeometry(2.44, rampLen - 0.08, 0.115);
  const danbiMesh = new THREE.Mesh(danbiReliefGeo, danbiMat);
  danbiMesh.position.set(0, rampMidY + 0.044, rampMidZ);
  danbiMesh.rotation.x = rampAng;
  danbiMesh.castShadow = false;
  danbiMesh.receiveShadow = true;

  const danbiSideGeo = new THREE.BoxGeometry(0.16, 0.23, rampLen + 0.04);
  const danbiSideL = new THREE.Mesh(danbiSideGeo, hanbaiyuStoneMat);
  danbiSideL.position.set(-1.32, rampMidY + 0.035, rampMidZ);
  danbiSideL.rotation.x = rampAng;
  const danbiSideR = new THREE.Mesh(danbiSideGeo, hanbaiyuStoneMat);
  danbiSideR.position.set(1.32, rampMidY + 0.035, rampMidZ);
  danbiSideR.rotation.x = rampAng;
  plazaCastRecvParts.push(danbiSideL, danbiSideR);
  plazaGroup.add(danbiMesh);

  // Sloped Carved Hanbaiyu Marble Stair Balustrades & Lotus-Crowned Newel Posts (matching act2_target_a & b!)
  const stPostGeo = new THREE.BoxGeometry(0.23, 0.92, 0.23);
  const stNeckGeo = new THREE.BoxGeometry(0.26, 0.045, 0.26);
  for (const sd of [-1, 1] as const) {
    const sCurb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.36, rampLen + 0.06),
      hanbaiyuStoneMat,
    );
    sCurb.position.set(sd * 4.76, rampMidY + 0.08, rampMidZ);
    sCurb.rotation.x = rampAng;

    const sPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.44, rampLen - 0.14),
      hanbaiyuPanelMat,
    );
    sPanel.position.set(sd * 4.76, rampMidY + 0.44, rampMidZ);
    sPanel.rotation.x = rampAng;

    const sHandrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.09, rampLen + 0.08),
      hanbaiyuStoneMat,
    );
    sHandrail.position.set(sd * 4.76, rampMidY + 0.72, rampMidZ);
    sHandrail.rotation.x = rampAng;
    plazaCastRecvParts.push(sCurb, sPanel, sHandrail);

    for (let k = 0; k <= 4; k++) {
      const f = k / 4;
      const pz = STEP_Z0 - f * (STEP_Z0 - STEP_Z1);
      const py = TERRACE2_Y + f * STEP_RISE_TOTAL;
      const stPost = new THREE.Mesh(stPostGeo, hanbaiyuStoneMat);
      stPost.position.set(sd * 4.76, py + 0.46, pz);
      plazaCastRecvParts.push(stPost);
      const stNeck = new THREE.Mesh(stNeckGeo, hanbaiyuStoneMat);
      stNeck.position.set(sd * 4.76, py + 0.94, pz);
      plazaNoShadowParts.push(stNeck);
      lotusFinialCoords.push([sd * 4.76, py + 0.96, pz]);
    }
  }
  addMergedByMaterial(plazaGroup, plazaCastRecvParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(plazaGroup, plazaRecvParts, { castShadow: false, receiveShadow: true });
  addMergedByMaterial(plazaGroup, plazaNoShadowParts, { castShadow: false, receiveShadow: false });

  // Sculpted 8-petal Pale Hanbaiyu Lotus Post Finials across ALL 3 tiers & stair stringers (0 extra draw calls via InstancedMesh!)
  const fallbackLotusGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.098, 0.055),
      new THREE.Vector2(0.078, 0.135),
      new THREE.Vector2(0.048, 0.19),
      new THREE.Vector2(0.015, 0.225),
      new THREE.Vector2(0.0, 0.24),
    ],
    10,
  );
  const instLotusFinials = new THREE.InstancedMesh(
    fallbackLotusGeo,
    hanbaiyuStoneMat,
    lotusFinialCoords.length,
  );
  instLotusFinials.castShadow = false;
  instLotusFinials.receiveShadow = true;
  const finialDummy = new THREE.Object3D();
  lotusFinialCoords.forEach(([fx, fy, fz], idx) => {
    finialDummy.position.set(fx, fy, fz);
    finialDummy.rotation.set(0, 0, 0);
    finialDummy.scale.set(1, 1, 1);
    finialDummy.updateMatrix();
    instLotusFinials.setMatrixAt(idx, finialDummy.matrix);
  });
  instLotusFinials.instanceMatrix.needsUpdate = true;
  plazaGroup.add(instLotusFinials);
  freezeStaticSubtree(plazaGroup);

  onMingArchKitReady((kit) => {
    swapGeometrySafe(instLotusFinials, kit.lotusFinial);
    lotusFinialCoords.forEach(([fx, fy, fz], idx) => {
      finialDummy.position.set(fx, fy, fz);
      finialDummy.rotation.set(0, 0, 0);
      finialDummy.scale.set(0.92, 0.94, 0.92);
      finialDummy.updateMatrix();
      instLotusFinials.setMatrixAt(idx, finialDummy.matrix);
    });
    instLotusFinials.instanceMatrix.needsUpdate = true;
  });

  /* ==========================================================================
     3. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`, z = -83.10)
     ========================================================================== */
  const censer = buildMingBronzeCenser({
    bronzeMat,
    basaltMat: hanbaiyuStoneMat,
    slateMat: hanbaiyuWallMat,
    stoneMat: hanbaiyuStoneMat,
    censerInfo: ZIXIAO_CENSER_INFO,
    interactables,
    maxAniso: 4,
  });
  censer.group.position.set(0.0, TERRACE2_Y + 0.06, -83.1);
  root.add(censer.group);

  /* ==========================================================================
     4. LAYER 2 HERO: COMPLETE DOUBLE-EAVE 2.5D 紫霄大殿 + PALACE VESTIBULE
     ========================================================================== */
  const HALL_Z = -95.12;
  const HALL_W = 26.8;
  const HALL_H = HALL_W * (1046 / 1960);
  const HALL_BASE_Y = TERRACE2_Y + STEP_RISE_TOTAL - 0.04;
  const HALL_CENTER_Y = HALL_BASE_Y + HALL_H * 0.5;

  const vestibule = buildZixiaoPalaceVestibule({
    root,
    TERRACE2_Y,
    STEP_RISE_TOTAL,
    HALL_Z,
    materials,
    basaltMat,
    darkBronzeMat,
    amberLanternMat,
  });

  const deferredTexLoader = new THREE.TextureLoader();
  const loadLazyTex = (
    url: string,
    srgb = true,
    onLoad: ((tex: THREE.Texture) => void) | null = null,
  ): THREE.Texture => {
    if (typeof document === 'undefined' || typeof document.createElementNS !== 'function') {
      return blankTex;
    }
    const t = deferredTexLoader.load(url, (loaded) => {
      notifySanctuaryWarmup(loaded);
      onLoad?.(loaded);
    });
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const blankTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blankTex.needsUpdate = true;
  const lazyLoadedTexs: THREE.Texture[] = [];
  let backdropLoaded = false;
  let hallTexLoaded = false;

  const hallUniforms: ZixiaoHallUniforms = {
    uMap: { value: blankTex },
    uDepthMap: { value: blankTex },
    uTime: { value: 0 },
    uFogColor: { value: fogAct1.clone() },
    uFogDensity: { value: 0.004 },
    uOpacity: { value: 1.0 },
    uPassThrough: { value: 0.0 },
    uSunPulse: { value: 0.0 },
    uInspectMix: { value: 0.0 },
    uInspectDirect: { value: 0.0 },
    uInspectFocusUv: { value: new THREE.Vector2(0.5, 0.42) },
    uHallSize: { value: new THREE.Vector2(HALL_W, HALL_H) },
  };
  const hallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: hallUniforms,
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
      uniform sampler2D uDepthMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uOpacity;
      uniform float uPassThrough;
      uniform float uSunPulse;
      uniform float uInspectMix;
      uniform float uInspectDirect;
      uniform vec2 uInspectFocusUv;
      uniform vec2 uHallSize;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        vec3 toCam = cameraPosition - vW;
        float vz = max(abs(toCam.z), 4.5);
        vec2 viewSlope = clamp(vec2(toCam.x / vz, toCam.y / vz), vec2(-0.55, -0.35), vec2(0.55, 0.35));
        float pomStrength = 0.038 * (1.0 - uInspectMix * 0.65);

        vec2 curUv = vUv;
        float h = texture2D(uDepthMap, curUv).r;
        for (int i = 0; i < 3; i++) {
          float dh = h - 0.42;
          vec2 targetUv = clamp(vUv - viewSlope * vec2(1.0, uHallSize.x / uHallSize.y) * (dh * pomStrength), vec2(0.002), vec2(0.998));
          curUv = mix(curUv, targetUv, 0.68);
          h = texture2D(uDepthMap, curUv).r;
        }

        vec4 smp = texture2D(uMap, curUv);
        float baseAlpha = texture2D(uMap, vUv).a;
        float alpha = mix(smp.a, max(smp.a, baseAlpha), smoothstep(0.70, 0.96, vUv.y) * 0.35) * uOpacity;
        if (alpha < 0.015) discard;
        vec3 col = smp.rgb;

        float sunWave = sin(curUv.x * 3.6 - uTime * 0.24 + curUv.y * 1.3) * 0.5 + 0.5;
        col *= (0.95 + 0.075 * sunWave + uSunPulse * 0.07);
        float tileBand = smoothstep(0.52, 0.62, curUv.y) * (1.0 - smoothstep(0.88, 0.96, curUv.y));
        float glazeSpec = pow(max(0.0, sin(curUv.x * 14.0 - viewSlope.x * 4.5 - uTime * 0.26) * 0.5 + 0.5), 4.5);
        col += vec3(0.42, 0.78, 0.86) * tileBand * glazeSpec * 0.08;

        float plaqueBand = smoothstep(0.34, 0.39, curUv.y) * (1.0 - smoothstep(0.47, 0.52, curUv.y));
        col += vec3(0.95, 0.80, 0.44) * plaqueBand * (0.02 + 0.055 * uSunPulse);

        if (uInspectMix > 0.005) {
          vec2 fdUv = (curUv - uInspectFocusUv) * vec2(1.55, 1.85);
          float focusSpot = exp(-dot(fdUv, fdUv) * 2.8);
          float flankDim = mix(0.42, 0.52, uInspectDirect);
          float mult = mix(flankDim, 1.04, focusSpot * uInspectDirect);
          col *= mix(1.0, mult, uInspectMix);
        }

        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * 0.20 * dist * (1.0 - uInspectMix * 0.88);
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.26);
        col = mix(col, uFogColor, fogF);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as ZixiaoHallShaderMat;

  const hallMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallMat);
  hallMesh.position.set(0.0, HALL_CENTER_Y, HALL_Z);
  hallMesh.renderOrder = 3;
  root.add(hallMesh);

  /* ==========================================================================
     5. 3D GNARLED WUDANG FRAMING PINES + NON-MIRRORED KARST PEAKS + GOD-RAYS
     ========================================================================== */
  function makeFoliageOrPeakMat(
    tex: THREE.Texture,
    {
      fogScale = 0.22,
      swayAmp = 0.0,
      isPeak = false,
      flipX = false,
      uvRange = [0, 1, 0, 1],
      warmGrade = 0.0,
    }: {
      readonly fogScale?: number;
      readonly swayAmp?: number;
      readonly isPeak?: boolean;
      readonly flipX?: boolean;
      readonly uvRange?: readonly [number, number, number, number];
      readonly warmGrade?: number;
    } = {},
  ): FoliageOrPeakShaderMat {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.004 },
        uFogScale: { value: fogScale },
        uOpacity: { value: 1.0 },
        uPassThrough: { value: 0.0 },
        uInspectMix: { value: 0.0 },
        uPreArchFog: { value: 0.0 },
        uSwayAmp: { value: swayAmp },
        uIsPeak: { value: isPeak ? 1.0 : 0.0 },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uUvRange: { value: new THREE.Vector4(uvRange[0], uvRange[1], uvRange[2], uvRange[3]) },
        uWarmGrade: { value: warmGrade },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwayAmp;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec3 p = position;
          if (uSwayAmp > 0.0001) {
            float crown = smoothstep(0.22, 0.95, uv.y);
            p.x += sin(uTime * 0.78 + position.x * 0.35 + uv.y * 2.4) * uSwayAmp * crown;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uOpacity;
        uniform float uPassThrough;
        uniform float uInspectMix;
        uniform float uPreArchFog;
        uniform float uIsPeak;
        uniform float uFlipX;
        uniform vec4 uUvRange;
        uniform float uWarmGrade;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          float rawU = uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x;
          vec2 uv = vec2(mix(uUvRange.x, uUvRange.y, rawU), mix(uUvRange.z, uUvRange.w, vUv.y));
          vec4 smp = texture2D(uMap, uv);
          float rawAlpha = smp.a;
          vec3 col = smp.rgb;
          float alpha = rawAlpha * uOpacity;

          if (alpha < 0.015) discard;
          // Harmonize background mountain ranges into unified lush verdant-ochre misty Wudang geology (ZERO icy alpine snow peaks!)
          if (uWarmGrade > 0.01) {
            float luma = dot(col, vec3(0.30, 0.59, 0.11));
            vec3 verdantWudang = mix(vec3(0.11, 0.20, 0.13), vec3(0.64, 0.63, 0.53), smoothstep(0.06, 0.90, luma));
            vec3 warmed = vec3(col.r * 1.12, col.g * 1.10, col.b * 0.68);
            col = mix(col, mix(warmed, verdantWudang, 0.68), uWarmGrade);
          }
          // Grounded stratified Wudang karst peaks descending solidly into forested valleys (ZERO floating rock cutoffs!)
          float ridgeLight = smoothstep(0.28, 0.92, vUv.y);
          float drift = sin(vUv.x * 3.8 + uTime * 0.12) * 0.5 + 0.5;
          col = mix(col, col * vec3(1.08, 1.05, 0.92), ridgeLight * 0.54);
          col *= (0.94 + 0.06 * drift * ridgeLight);
          float sideFeather = smoothstep(0.0, 0.05, vUv.x) * smoothstep(0.0, 0.05, 1.0 - vUv.x);
          float mistWave = sin(vUv.x * 11.0 + uTime * 0.05) * 0.025 + sin(vUv.x * 23.0 + 1.4) * 0.014;
          float baseFeather = smoothstep(0.0, 0.10, vUv.y + mistWave);
          // Clear central Zixiao Hall doorway & rear-stair corridor so rear cliff/peak photos never seal the doorway!
          float portalGapX = smoothstep(3.4, 6.8, abs(vW.x));
          float portalAboveY = smoothstep(12.2, 16.0, vW.y);
          float portalClear = max(portalGapX, portalAboveY);
          alpha *= sideFeather * baseFeather * portalClear * (1.0 - smoothstep(0.0, 1.0, uPassThrough));
          col *= mix(1.0, 0.50, uInspectMix);

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist * (1.0 - uInspectMix * 0.85);
          float maxFog = mix(0.24, 0.68, uPreArchFog);
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, maxFog);
          vec3 valleyMist = mix(uFogColor, vec3(0.84, 0.86, 0.82), 0.34);
          col = mix(col, valleyMist, fogF);

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as FoliageOrPeakShaderMat;
  }

  const blenderAssets = attachZixiaoBlenderAssets({
    root,
    TERRACE2_Y,
    STEP_RISE_TOTAL,
    HALL_Z,
    censer,
    hallMesh,
    vestibule,
    fallbackSills: [hallSillPlinthL, hallSillPlinthR],
    pointLightPool: materials.pointLightPool,
  });

  // Gossamer high-altitude canyon ravine mist ribbon behind the hall (ZERO opaque white corner cotton-balls!)
  const midMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: cloudSeaRealTex },
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 uv1 = vUv * vec2(2.2, 1.2) + vec2(uTime * 0.012, 0.0);
        vec2 uv2 = vUv * vec2(3.4, 1.6) - vec2(uTime * 0.008, 0.003 * uTime);
        float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
        float wisp = smoothstep(0.36, 0.86, c);
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.60, 1.0, vUv.y));
        // Keep central upper-roof sky corridor airy & clear while organic mist drifts across mountain valleys!
        float centerClear = 0.22 + 0.78 * smoothstep(0.08, 0.36, abs(vUv.x - 0.5));
        float a = wisp * edgeX * edgeY * centerClear * 0.22 * uOpacity;
        if (a < 0.005) discard;
        vec3 col = mix(uFogColor, vec3(0.92, 0.94, 0.95), 0.52);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as MidMistShaderMat;
  const midMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(70.0, 8.6), midMistMat);
  midMistMesh.position.set(0.0, TERRACE2_Y + 9.4, -109.5);
  midMistMesh.renderOrder = 2;
  root.add(midMistMesh);

  // Crisp Diagonal Upper-Left Silvery-Gold Morning God-Rays piercing through the left pines into Shot B (act2_target_b!)
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        // Airy multi-strand delicate golden morning light filaments grazing past upper-left eaves (ZERO blunt grey-white fog cone!)
        vec2 origin = vec2(0.02, 1.24);
        vec2 d = vUv - origin;
        float dist = length(d);
        float ang = atan(d.x, max(-d.y, 0.05));
        float s1 = 0.5 + 0.5 * sin(ang * 32.0 + uTime * 0.07 + 0.4);
        float s2 = 0.5 + 0.5 * sin(ang * 52.0 - uTime * 0.05 + 1.9);
        float s3 = 0.5 + 0.5 * cos(ang * 18.0 + 1.1);
        float shafts = pow(max(s1, 0.0001), 4.6) * 0.56 + pow(max(s2, 0.0001), 4.2) * 0.28 + pow(max(s3, 0.0001), 5.0) * 0.16;
        float distFade = smoothstep(0.12, 0.38, dist) * (1.0 - smoothstep(0.58, 1.18, dist));
        float boxFade = smoothstep(0.08, 0.28, vUv.x) * smoothstep(0.08, 0.28, 1.0 - vUv.x)
                      * smoothstep(0.08, 0.30, vUv.y) * smoothstep(0.08, 0.36, 1.0 - vUv.y);
        float a = shafts * distFade * boxFade * 0.40 * uOpacity;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.0, 0.85, 0.48), vec3(1.0, 0.96, 0.80), smoothstep(0.24, 0.82, shafts));
        gl_FragColor = vec4(col, a);
      }
    `,
  }) as THREE.ShaderMaterial & {
    uniforms: { uTime: THREE.IUniform<number>; uOpacity: THREE.IUniform<number> };
  };
  const sunbeamSpecs: readonly {
    readonly pos: readonly [number, number, number];
    readonly rot: readonly [number, number, number];
    readonly size: readonly [number, number];
  }[] = [
    // Gossamer golden morning crepuscular rays slicing delicately across shadowed upper-left roof eaves!
    { pos: [-11.0, TERRACE2_Y + 13.4, -95.2], rot: [0.0, 0.06, 0.66], size: [15.5, 21.5] },
    { pos: [-14.0, TERRACE2_Y + 15.0, -103.0], rot: [0.0, 0.1, 0.7], size: [18.0, 22.5] },
  ];
  const sunbeamParts = sunbeamSpecs.map((sb) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sb.size[0], sb.size[1]), sunbeamMat);
    m.position.set(sb.pos[0], sb.pos[1], sb.pos[2]);
    m.rotation.set(sb.rot[0], sb.rot[1], sb.rot[2]);
    return m;
  });
  const sunbeamMeshes = addMergedByMaterial(root, sunbeamParts);
  for (const m of sunbeamMeshes) {
    m.renderOrder = 3;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
  }

  // Towering Grounded Unified Wudang Stratified Sandstone Massifs (Zhanqi Peak right + softer mist-veiled Wudang peak left — ZERO icy snow peaks & ZERO flat grey fog wall!)
  const peakMat = makeFoliageOrPeakMat(blankTex, {
    fogScale: 0.17,
    isPeak: true,
    flipX: false,
    uvRange: [0.04, 0.96, 0.24, 0.96],
    warmGrade: 0.92,
  });
  // Left recessed misty Wudang stratified sandstone massif (unified authentic Wudang geology, softer morning mist distance than Zhanqi Peak right!)
  const shoulderMatL = makeFoliageOrPeakMat(blankTex, {
    fogScale: 0.22,
    isPeak: true,
    flipX: true,
    uvRange: [0.28, 0.96, 0.16, 0.98],
    warmGrade: 0.28,
  });
  // Right monumental towering sunlit Wudang Zhanqi Peak sandstone massif rising solidly from forested foothills above upper-right roof!
  const shoulderMatR = makeFoliageOrPeakMat(blankTex, {
    fogScale: 0.1,
    isPeak: true,
    flipX: false,
    uvRange: [0.3, 0.96, 0.16, 0.98],
    warmGrade: 0.08,
  });
  // Distant verdant misty Wudang mountain ridge weaving organically behind the cliffs
  const farRangeMatR = makeFoliageOrPeakMat(blankTex, {
    fogScale: 0.2,
    isPeak: true,
    flipX: false,
    uvRange: [0.42, 0.98, 0.24, 0.94],
    warmGrade: 0.94,
  });

  const backdropMats: readonly FoliageOrPeakShaderMat[] = [
    peakMat,
    shoulderMatL,
    shoulderMatR,
    farRangeMatR,
  ];

  function ensureBackdropTextures(): void {
    if (backdropLoaded) return;
    backdropLoaded = true;
    if (!danbiBakedMaps && !danbiBakeHandle) {
      danbiBakeHandle = createDanbiDragonReliefMapsAsync(4, (maps) => {
        danbiBakeHandle = null;
        danbiBakedMaps = maps;
        danbiMat.map = maps.map;
        danbiMat.normalMap = maps.normalMap;
        danbiMat.roughnessMap = maps.roughnessMap;
        danbiMat.needsUpdate = true;
        danbiPlaceholderDiff.dispose();
        danbiPlaceholderNor.dispose();
        danbiPlaceholderRough.dispose();
        notifySanctuaryWarmup(maps.map);
        notifySanctuaryWarmup(maps.normalMap);
        notifySanctuaryWarmup(maps.roughnessMap);
      });
    }
    const ht = loadLazyTex('/real_v7/zixiao_diorama/zixiao_hall_cutout.webp', true, () => {
      hallTexLoaded = true;
    });
    const hdt = loadLazyTex('/real_v7/zixiao_diorama/zixiao_hall_depth.webp', false);
    const karstT = loadLazyTex('/real_v7/zixiao_diorama/wudang_karst_peaks.webp', true);
    const cliffT = loadLazyTex('/real_v7/zixiao_diorama/wudang_canyon_cliff.webp', true);
    hallMat.uniforms.uMap.value = ht;
    hallMat.uniforms.uDepthMap.value = hdt;
    // Unified authentic Wudang geology: lush verdant forested karst foothills + grounded sunlit stratified sandstone cliffs on BOTH left (recessed misty) & right (towering Zhanqi Peak)!
    peakMat.uniforms.uMap.value = karstT;
    shoulderMatL.uniforms.uMap.value = cliffT;
    shoulderMatR.uniforms.uMap.value = cliffT;
    farRangeMatR.uniforms.uMap.value = karstT;
    lazyLoadedTexs.push(ht, hdt, karstT, cliffT);
  }

  // Deep verdant forested valley foothills weaving continuously behind the hall & side-halls
  const PEAK_ARC_R = 56.0;
  const PEAK_ARC_RAD = 1.85;
  const peakGeo = new THREE.CylinderGeometry(
    PEAK_ARC_R,
    PEAK_ARC_R,
    14.5,
    56,
    1,
    true,
    Math.PI - PEAK_ARC_RAD * 0.5,
    PEAK_ARC_RAD,
  );
  const peakMesh = new THREE.Mesh(peakGeo, peakMat);
  peakMesh.position.set(0.0, TERRACE2_Y + 6.4, -84.0);
  peakMesh.renderOrder = 1;
  root.add(peakMesh);

  // Towering Grounded Stratified Zhanqi Peak Massifs placed strictly outside the central doorway axis (|X| > 5.1m)
  // so walking through Zixiao Main Hall toward Act 3 never hits a rear cliff photo card!
  const cliffShoulderL = new THREE.Mesh(new THREE.PlaneGeometry(41.0, 31.5), shoulderMatL);
  cliffShoulderL.name = 'ZixiaoCliffShoulderL';
  cliffShoulderL.position.set(-26.2, TERRACE2_Y + 19.2, -122.0);
  cliffShoulderL.rotation.y = 0.16;
  cliffShoulderL.renderOrder = 1;
  const cliffShoulderR = new THREE.Mesh(new THREE.PlaneGeometry(43.0, 34.5), shoulderMatR);
  cliffShoulderR.name = 'ZixiaoCliffShoulderR';
  cliffShoulderR.position.set(26.4, TERRACE2_Y + 19.6, -116.0);
  cliffShoulderR.rotation.y = -0.16;
  cliffShoulderR.renderOrder = 1;
  const cliffRangeR = new THREE.Mesh(new THREE.PlaneGeometry(40.0, 26.0), farRangeMatR);
  cliffRangeR.name = 'ZixiaoCliffRangeR';
  cliffRangeR.position.set(25.4, TERRACE2_Y + 16.5, -128.0);
  cliffRangeR.rotation.y = -0.14;
  cliffRangeR.renderOrder = 1;
  root.add(cliffShoulderL, cliffShoulderR, cliffRangeR);
  for (const staticBackdrop of [
    hallMesh,
    midMistMesh,
    peakMesh,
    cliffShoulderL,
    cliffShoulderR,
    cliffRangeR,
  ]) {
    staticBackdrop.matrixAutoUpdate = false;
    staticBackdrop.updateMatrix();
  }

  /* ==========================================================================
     6. DIRECT ON-HALL ARCHITECTURAL HOTSPOTS + MACRO DETAIL BLOOM STAGE
     ========================================================================== */
  let inspectMixVal = 0.0;
  let censerBoost = 0.0;
  let sunPulseVal = 0.0;

  const hotspots = buildZixiaoHotspotsAndLoupe({
    root,
    ZIXIAO_HOTSPOTS,
    HALL_W,
    HALL_H,
    HALL_Z,
    HALL_CENTER_Y,
    hallMat,
    interactables,
    blankTex,
    loadLazyTex,
    onHotspotInspectStart: () => {
      ensureBackdropTextures();
      danbiBakeHandle?.flushNow();
      blenderAssets.ensureLoaded();
      sunPulseVal = 1.0;
    },
  });
  const { hotspotEntries, showDetailForHotspot } = hotspots;

  function replayDetailInk(): void {
    hotspots.resetDetailAnim();
    sunPulseVal = 0.95;
    censerBoost = Math.max(censerBoost, 0.85);
    blenderAssets.triggerSunSweep();
  }

  function triggerCenserPlume(): void {
    censerBoost = 1.0;
    sunPulseVal = 0.65;
  }

  let wasAct2Active = true;
  let wasRearBackdropVisible = true;
  function update({
    t,
    dt,
    camera,
    curFog,
    curFogDensity,
    state,
  }: ZixiaoRoyalPlazaUpdateArgs): void {
    const camZ = camera.position.z;
    if (camZ < -12.0) ensureBackdropTextures();
    const inspectingZixiao = Boolean(
      state.inspecting && state.inspecting.kind === 'zixiao_hotspot',
    );
    if ((camZ > -16.0 || camZ < -128.0) && !inspectingZixiao) {
      const showGate = camZ > -128.0;
      const needsBlenderHide = Boolean(
        blenderAssets.state.hallGroup?.visible ||
        (!showGate && blenderAssets.state.cliffIsland?.visible),
      );
      if (wasAct2Active || gateFacade.group.visible !== showGate || needsBlenderHide) {
        wasAct2Active = false;
        plazaGroup.visible = false;
        censer.group.visible = false;
        gateFacade.group.visible = showGate;
        hallMesh.visible = false;
        midMistMesh.visible = false;
        for (const sb of sunbeamMeshes) sb.visible = false;
        peakMesh.visible = false;
        cliffShoulderL.visible = false;
        cliffShoulderR.visible = false;
        cliffRangeR.visible = false;
        hotspots.hideAll();
        vestibule.update(t, false);
        if (!showGate) {
          gateFacade.update(t, curFog, camZ);
          blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost: 0 });
        }
      }
      if (showGate) {
        gateFacade.update(t, curFog, camZ);
        blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost: 0 });
      }
      return;
    }

    wasAct2Active = true;
    const showInterior = (camZ < -36.0 && camZ > -128.0) || inspectingZixiao;
    if (showInterior) danbiBakeHandle?.flushNow();
    plazaGroup.visible = showInterior;
    censer.group.visible = showInterior;
    gateFacade.group.visible = camZ > -128.0;
    const inRange = camZ < -20.0 && camZ > -118.0;
    const usingBlenderHall = blenderAssets.state.hasHall;
    const approachFade = 1.0 - THREE.MathUtils.smoothstep(camZ, -60.0, -24.0);
    const preArchFog = THREE.MathUtils.smoothstep(camZ, -68.0, -44.0);

    const passThrough = 1.0 - THREE.MathUtils.smoothstep(camZ, -90.0, -81.0);
    const effPass = inspectingZixiao ? 0.0 : passThrough;

    const showHall = !usingBlenderHall && hallTexLoaded && camZ < -20.0 && camZ > -95.32;
    const showRearBackdrop =
      camZ < -23.5 && (camZ > -90.2 || inspectingZixiao) && approachFade > 0.004;
    const showVestibule = !usingBlenderHall && hallTexLoaded && camZ < -20.0 && camZ > -116.0;
    hallMesh.visible = showHall;
    midMistMesh.visible = showRearBackdrop;
    const showBeams = showRearBackdrop && camZ > -90.0;
    for (const sb of sunbeamMeshes) sb.visible = showBeams;
    peakMesh.visible = showRearBackdrop;
    cliffShoulderL.visible = showRearBackdrop;
    cliffShoulderR.visible = showRearBackdrop;
    cliffRangeR.visible = showRearBackdrop;
    vestibule.update(t, showVestibule);
    gateFacade.update(t, curFog, camZ);
    blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost });

    censerBoost = Math.max(0, censerBoost - dt * 0.42);
    sunPulseVal = Math.max(0, sunPulseVal - dt * 0.85);
    inspectMixVal = THREE.MathUtils.lerp(
      inspectMixVal,
      inspectingZixiao ? 1.0 : 0.0,
      Math.min(1, dt * 6.5),
    );

    if (showInterior) {
      censer.incenseMat.uniforms.uTime.value = t;
      censer.incenseMat.uniforms.uBoost.value = censerBoost;
      censer.incenseMat.uniforms.uOpacity.value = inRange
        ? approachFade * (1.0 - effPass * 0.85)
        : 0.0;
      if (!blenderAssets.state.hasCenser) {
        censer.emberMat.uniforms.uTime.value = t;
        censer.emberMat.uniforms.uBoost.value = censerBoost;
      }
    }

    if (showHall) {
      hallMat.uniforms.uTime.value = t;
      hallMat.uniforms.uFogColor.value.copy(curFog);
      hallMat.uniforms.uFogDensity.value = curFogDensity;
      hallMat.uniforms.uPassThrough.value = 0.0;
      hallMat.uniforms.uSunPulse.value = sunPulseVal;
      hallMat.uniforms.uInspectMix.value = inspectMixVal;
      hallMat.uniforms.uInspectDirect.value = hotspots.getInspectDirectVal();
      hallMat.uniforms.uOpacity.value = approachFade;
    }

    if (showRearBackdrop || wasRearBackdropVisible) {
      wasRearBackdropVisible = showRearBackdrop;
      for (const m of backdropMats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uFogColor.value.copy(curFog);
        m.uniforms.uFogDensity.value = curFogDensity;
        m.uniforms.uPassThrough.value = effPass;
        m.uniforms.uInspectMix.value = inspectMixVal;
        m.uniforms.uPreArchFog.value = preArchFog;
        m.uniforms.uOpacity.value = showRearBackdrop ? approachFade : 0.0;
      }

      midMistMat.uniforms.uTime.value = t;
      midMistMat.uniforms.uFogColor.value.copy(curFog);
      midMistMat.uniforms.uOpacity.value = showRearBackdrop
        ? approachFade * (1.0 - effPass) * (1.0 - inspectMixVal * 0.45)
        : 0.0;
    }

    if (showBeams) {
      // Diagonal golden morning god-rays: soft whisper in Shot A (-68.8), radiant piercing shafts in Shot B (-75.3)!
      const beamApproach = 1.0 - THREE.MathUtils.smoothstep(camZ, -75.5, -69.5);
      const beamExit = THREE.MathUtils.smoothstep(camZ, -91.5, -83.0);
      sunbeamMat.uniforms.uTime.value = t;
      sunbeamMat.uniforms.uOpacity.value =
        approachFade * (0.08 + 0.92 * beamApproach) * beamExit * (1.0 - inspectMixVal * 0.6);
    }

    hotspots.update({ t, dt, camZ, inspectingZixiao, state });
    // Hide floating concentric UI hotspot reticles at rest (only reveal on hover or active inspection — keeps all 3 hitboxes intact!)
    for (const he of hotspotEntries) {
      const showReticle = inspectingZixiao || he.hoverVal > 0.02;
      he.ringMesh.visible = showReticle;
      if (!showReticle) he.ringMat.uniforms.uOpacity.value = 0.0;
    }
  }

  function dispose(): void {
    danbiBakeHandle?.cancel();
    danbiBakeHandle = null;
    hotspots.dispose();
    vestibule.dispose();
    censer.disposeFallback();
    if (danbiBakedMaps) {
      danbiBakedMaps.map.dispose();
      danbiBakedMaps.normalMap.dispose();
      danbiBakedMaps.roughnessMap.dispose();
      danbiBakedMaps = null;
    } else {
      danbiPlaceholderDiff.dispose();
      danbiPlaceholderNor.dispose();
      danbiPlaceholderRough.dispose();
    }
    for (const tex of lazyLoadedTexs) tex.dispose();
    lazyLoadedTexs.length = 0;
    blankTex.dispose();
    sunbeamMat.dispose();
    blenderAssets.dispose();
  }

  return {
    root,
    hallMesh,
    hallMat,
    peakMesh,
    censerGroup: censer.group,
    censerPos: censer.group.position,
    ensureCliffIslandLoaded: () => {
      blenderAssets.ensureCliffIslandLoaded();
    },
    ensurePreloaded: () => {
      ensureBackdropTextures();
      blenderAssets.ensureLoaded();
    },
    hotspotEntries,
    showDetailForHotspot,
    replayDetailInk,
    triggerCenserPlume,
    update,
    dispose,
  };
}
