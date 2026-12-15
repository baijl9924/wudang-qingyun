import * as THREE from 'three';
import {
  TERRACE2_Y as DEFAULT_TERRACE2_Y,
  TERRACE3_Y as DEFAULT_TERRACE3_Y,
  TERRACE4_Y as DEFAULT_TERRACE4_Y,
  type SummitDawnState,
} from '../../../topography';
import { setSubtreeReflectionIncluded } from '../craft/scene-lifecycle';
import { buildAct3Nanyan } from './act3-nanyan';
import { buildAct4Jinding, type Act4FoleyHandler } from './act4-jinding';
import {
  createActs34SharedCraft,
  type Acts34HelpersPort,
  type Acts34MaterialsPort,
  type Acts34SkyAssetsPort,
} from './shared-craft';
import type { SummitGoldenHallController } from './summit-golden-hall';
import { buildThreeHeavenGates } from './three-heaven-gates';

/**
 * acts34-orchestrator.ts — Minimalist Song-Ink Architectural Sanctuaries Orchestrator for Acts 3 & 4
 * 《青云问道 · 武当》五幕完整典藏版
 *
 * Modular architecture under ./:
 * - shared-craft.ts      : Shared materials, karst cliff shader, panoramic/cloud shaders & deferred tex hydration
 * - act3-nanyan.ts       : Zixiao Rear Courtyard, Stairway 2, Act 3 Nanyan Cliff Gallery & Dragon-Head Incense
 * - three-heaven-gates.ts: Grounded waterfront quay, wing-walls, 24-step climb & 一二三天门 parting cloud veils
 * - act4-jinding.ts      : Act 4 Tianzhu Golden Summit 360° Sanctuary, cloud-sea, Taiji canopy & 7 Song-ink cranes
 *
 * Performance Slimming:
 * - ZERO cold-start downloads for Act 3/4 heavy assets (GLBs, PBR maps, panoramic photos)
 * - Act 3 assets hydrate lazily when camZ < -24 (or progress >= 0.20) so they are warm before Act 2 entry
 * - Act 4 assets hydrate lazily when camZ < -122 (or progress >= 0.60)
 * - Per-frame Act 3/4 update math skips cleanly when camZ > -36 while keeping Act 2->3 rear courtyard,
 *   Stairway 2, and Nanyan sightline visible seamlessly as soon as camZ <= -36 (in sync with Zixiao Hall!)
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface BuildActs3And4Options {
  readonly scene: THREE.Scene;
  readonly materials?: Acts34MaterialsPort;
  readonly helpers?: Acts34HelpersPort;
  readonly loadTex?: unknown;
  readonly skyAssets?: Acts34SkyAssetsPort;
  readonly TERRACE2_Y?: number;
  readonly TERRACE3_Y?: number;
  readonly TERRACE4_Y?: number;
  readonly interactables?: THREE.Object3D[];
  readonly onPlayFoley?: Act4FoleyHandler | null;
  readonly windowMeta?: unknown;
}

export interface Acts3And4UpdateOptions {
  readonly nanyanMix?: number;
  readonly mistGateMix?: number;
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
}

export interface Acts3And4Controller {
  readonly group: THREE.Group;
  readonly dragonArtifactGroup: THREE.Group;
  readonly goldenHallGroup: THREE.Group;
  readonly goldenHallAnchor: THREE.Vector3;
  readonly summitGoldenHall: SummitGoldenHallController;
  readonly SUMMIT_CENTER_Z: number;
  readonly RIM_RADIUS: number;
  update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    options?: Acts3And4UpdateOptions,
  ): void;
  triggerDragonIncense(): void;
  setFog(
    color?: THREE.Color | THREE.ColorRepresentation | null,
    density?: number,
    progress?: number,
  ): void;
  ensureAct3AssetsLoaded(): void;
  ensureAct4AssetsLoaded(): void;
  ensureAssetsForProgress(p: number): void;
}

export function buildActs3And4({
  scene,
  materials = {},
  helpers = {},
  skyAssets = {},
  TERRACE2_Y = DEFAULT_TERRACE2_Y,
  TERRACE3_Y = DEFAULT_TERRACE3_Y,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
  interactables = [],
  onPlayFoley = null,
}: BuildActs3And4Options): Acts3And4Controller {
  const root = new THREE.Group();
  root.name = 'WudangActs3And4';
  scene.add(root);

  const shared = createActs34SharedCraft({
    root,
    materials,
    skyAssets,
  });

  const act3Group = new THREE.Group();
  act3Group.name = 'Act3NanyanGroup';
  root.add(act3Group);

  const act3 = buildAct3Nanyan({
    root: act3Group,
    shared,
    helpers,
    TERRACE2_Y,
    TERRACE3_Y,
    interactables,
  });

  const gatesGroup = new THREE.Group();
  gatesGroup.name = 'ThreeHeavenGatesGroup';
  root.add(gatesGroup);

  const gates = buildThreeHeavenGates({
    root: gatesGroup,
    shared,
    helpers,
    TERRACE3_Y,
    TERRACE4_Y,
  });

  const act4 = buildAct4Jinding({
    root,
    shared,
    TERRACE4_Y,
    STAIR3_Z1: gates.STAIR3_Z1,
    interactables,
    onPlayFoley,
  });

  /* ==========================================================================
     DEFERRED ASSET HYDRATION & FOG / PER-FRAME ORCHESTRATION
     ========================================================================== */
  function ensureAct3AssetsLoaded(): void {
    act3.ensureAct3AssetsLoaded();
  }

  function ensureAct4AssetsLoaded(): void {
    act4.ensureAct4AssetsLoaded();
  }

  function ensureAssetsForProgress(p: number): void {
    if (typeof p !== 'number' || Number.isNaN(p)) return;
    if (p >= 0.2) act3.ensureAct3AssetsLoaded();
    if (p >= 0.48) act4.summitGoldenHall?.ensureLoaded?.();
    if (p >= 0.6) act4.ensureAct4AssetsLoaded();
  }

  const lastFogColor = shared.baseFogColor.clone();
  let lastFogDensity = 0.0085;
  let fogDirty = false;

  function setFog(
    color?: THREE.Color | THREE.ColorRepresentation | null,
    density?: number,
    progress?: number,
  ): void {
    if (typeof progress === 'number') {
      ensureAssetsForProgress(progress);
    }
    if (color instanceof THREE.Color) {
      lastFogColor.copy(color);
    } else if (color !== undefined && color !== null) {
      lastFogColor.set(color);
    }
    if (typeof density === 'number') {
      lastFogDensity = density;
    }
    if (root.visible) {
      shared.syncFog(lastFogColor, lastFogDensity);
      act4.setFog(lastFogColor);
      fogDirty = false;
    } else {
      fogDirty = true;
    }
  }

  let farCulled = false;
  let gatesReflectionIncluded: boolean | null = null;

  function update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    {
      nanyanMix = 0,
      mistGateMix = 0,
      summitMix = 0,
      currentP = 0,
      inspectKind = null,
      dawn = null,
      routeBodyLit = null,
      lowTier = false,
      reducedMotion = false,
    }: Acts3And4UpdateOptions = {},
  ): void {
    const camZ = camPos ? camPos.z : 0;

    // 1. Progressive deferred asset hydration well ahead of player arrival (hydrate Act 3 during Act 1 before Zixiao Gate!)
    if (camZ < -24.0) act3.ensureAct3AssetsLoaded();
    if (camZ < -104.0) act4.ensureAct4AssetsLoaded();

    // 2. Keep Act 2->3 rear courtyard, Stairway 2 & Nanyan visible across the entire Taiji Bridge / Zixiao Gate / Hall doorway sightline (camZ <= -36)
    const hasAct34Mix = nanyanMix > 0.005 || mistGateMix > 0.005 || summitMix > 0.005;
    const showRoot = camZ <= -36.0 || hasAct34Mix;
    root.visible = showRoot;
    if (showRoot && fogDirty) {
      shared.syncFog(lastFogColor, lastFogDensity);
      act4.setFog(lastFogColor);
      fogDirty = false;
    }

    // 3. Skip heavy Act 3/4 per-frame math cleanly when far away in Act 0/1 (camZ > -36); Act 4 remains self-culled until camZ < -108
    if (camZ > -36.0 && !hasAct34Mix) {
      if (!farCulled) {
        act3.setFarHidden();
        gates.setFarHidden();
        act4.setFarHidden();
        farCulled = true;
      }
      return;
    }

    farCulled = false;

    // 4. Shared lantern breathing + sculpted karst cliff rolling mist
    const animT = reducedMotion ? 0.0 : t;
    const warmMix = dawn ? dawn.ridgeGlintMix * 0.38 + dawn.hallBodyMix * 0.62 : summitMix;
    shared.amberLanternMat.emissiveIntensity = reducedMotion
      ? 0.86
      : 0.84 + 0.1 * Math.sin(t * 1.8);
    shared.karstCliffMat.uniforms.uTime!.value = animT;
    shared.karstCliffMat.uniforms.uDawnMix!.value = warmMix;

    // 5. Submodule visibility culling & per-frame updates (zero visual loss — strict sightline bounds)
    const showAct3 = camZ > -186.0 || nanyanMix > 0.005 || inspectKind === 'dragon';
    act3Group.visible = showAct3;
    // Wake static Three Heaven Gates architecture early (camZ <= -60, before Zixiao Plaza -> Hall exit)
    // so the gates never pop in while exiting Zixiao Hall; keep them on layer 1 (excluded from Zixiao planar
    // mirror reflection) and keep mist curtains/rays hidden until approaching Nanyan / quay (camZ <= -118).
    const showGates = (camZ <= -60.0 && camZ >= -198.0) || mistGateMix > 0.005;
    gatesGroup.visible = showGates;
    const gatesInReflection = camZ <= -118.0 || mistGateMix > 0.005;
    if (showGates && gatesReflectionIncluded !== gatesInReflection) {
      gatesReflectionIncluded = gatesInReflection;
      setSubtreeReflectionIncluded(gatesGroup, gatesInReflection);
    }

    if (showAct3) {
      act3.update(t, dt, camPos, camZ, { nanyanMix, mistGateMix });
    } else {
      act3.setFarHidden();
    }
    if (showGates && gatesInReflection) {
      gates.update(t, camZ, { mistGateMix, summitMix, dawn, reducedMotion, lowTier });
    } else {
      gates.setFarHidden();
    }
    act4.update(t, dt, camZ, {
      summitMix,
      currentP,
      inspectKind,
      dawn,
      routeBodyLit,
      lowTier,
      reducedMotion,
    });
  }

  return {
    group: root,
    update,
    dragonArtifactGroup: act3.dragonArtifactGroup,
    goldenHallGroup: act4.goldenHallGroup,
    goldenHallAnchor: act4.goldenHallAnchor,
    summitGoldenHall: act4.summitGoldenHall,
    SUMMIT_CENTER_Z: act4.SUMMIT_CENTER_Z,
    RIM_RADIUS: act4.RIM_RADIUS,
    triggerDragonIncense: act3.triggerDragonIncense,
    setFog,
    ensureAct3AssetsLoaded,
    ensureAct4AssetsLoaded,
    ensureAssetsForProgress,
  };
}
