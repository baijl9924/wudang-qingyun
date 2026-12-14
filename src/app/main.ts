import '../styles/base-hud.css';
import '../styles/inspect-stage.css';
import '../styles/epilogue-shichen.css';
import '../styles/figurine-shop.css';
import '../styles/prologue.css';
import '../styles/summit-recall.css';

import * as THREE from 'three';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import {
  PENTATONIC_RATES,
  createOpeningAudioAdapter,
  wudangAudio,
  type OpeningAudioAdapter,
  type OpeningAudioStatePort,
} from '../packages/audio';
import {
  bindFullscreen,
  createCinema3DCutRenderer,
  type Cinema3DCutRenderer,
  type CinemaLiveCutMode,
  type LiveCutFrameArgs,
  type LiveCutPort,
} from '../packages/prologue';
import {
  buildActs3And4,
  buildCloudIpApparitions,
  buildMountainEnvironment,
  buildTerrace12Architecture,
  buildWindowsAndBeams,
  buildZixiaoRoyalPlaza,
  createOpeningMaterials,
  disposeMingArchKit,
  disposeSanctuaryAssetCache,
  setSanctuaryWarmupSink,
  type Acts3And4Controller,
  type CloudIpApparitionsController,
  type CloudWonderId,
  type MountainEnvironment,
  type SanctuaryMaterials,
  type Terrace12Architecture,
  type WindowsAndBeamsState,
  type WindowsAndBeamsSystem,
  type ZixiaoDioramaState,
  type ZixiaoRoyalPlaza,
} from '../packages/sanctuary';
import { createSanctuaryPostFx, type SanctuaryPostFx } from '../packages/sanctuary/postfx';
import {
  createSummitRecall,
  type RecallStatePort,
  type SummitRecallController,
} from '../packages/sanctuary/recall';
import {
  STAIR_Z0,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  VIEW,
  WINDOWS,
  computeRouteAudioState,
  computeSummitCameraFov,
  computeSummitDawnState,
  resolveTerraceChimeTransition,
  sampleRoute,
  type RouteSampleMutable,
} from '../packages/topography';
import {
  REFLECTION_EXCLUDE_LAYER,
  createMirrorWaterSystem,
  type MirrorWaterSystem,
  type WaterMirrorRuntimeState,
} from '../packages/water';
import { createAdaptiveQualityController } from './adaptive-quality';
import { createAppEventBus } from './event-bus';
import { createHudInspectAdapter, type HudInspectAdapter } from './hud-inspect-adapter';
import {
  bindWebGLContextRecovery,
  createIblManager,
  type IblManager,
  type WebGLContextRecoveryHandle,
} from './ibl-and-recovery';
import { createJourneyController, type JourneyController } from './journey-controller';
import {
  activateNoWebGLEpilogueFallback,
  type NoWebGLEpilogueFallbackHandle,
} from './no-webgl-fallback';
import {
  collectVisibleWarmupTargets,
  createUnblockedPreloader,
  detectSoftwareWebGL,
  disposeSceneGpuResources,
  scheduleBackgroundWarmup,
  warmUpCoreEntry,
  yieldToPaint,
  type BackgroundWarmupHandle,
} from './preloader';
import { createAppStore, type AppStore } from './store';

const FOG_ACT1 = new THREE.Color(0xe5decb);
const FOG_ACT2 = new THREE.Color(0xd9dfd6);
const FOG_ACT3 = new THREE.Color(0xd6d4ca);
const FOG_MIST_GATE = new THREE.Color(0xe3d6be);
const FOG_ACT4 = new THREE.Color(0xe6b882);
const FOG_ACT4_COOL = new THREE.Color(0x5c7396);

const TINT_ACT1 = new THREE.Color(0x161f21);
const TINT_ACT2 = new THREE.Color(0x202e28);
const TINT_ACT3 = new THREE.Color(0x1c342e);
const TINT_ACT4 = new THREE.Color(0x7c6852);

const CUT_ZIXIAO_STATE: ZixiaoDioramaState = {
  inspecting: null,
  act2CurtainVis: 1.0,
  hoveredObj: null,
};

const CUT_FOG_ZIXIAO = new THREE.Color(0xd2dce2);
const CUT_FOG_SUMMIT = new THREE.Color(0xd9c2a8);
const CUT_SUN_COL_ZIXIAO = new THREE.Color(1.04, 0.98, 0.88);
const CUT_SUN_COL_SUMMIT = new THREE.Color(1.2, 0.94, 0.64);
const CUT_SUN_COL_XUANYUE = new THREE.Color(1.14, 1.0, 0.8);
const CUT4_FULL_DAWN = {
  coldMistMix: 0.0,
  cloudRimMix: 1.0,
  curtainUpperOpen: 1.0,
  curtainLowerOpen: 1.0,
  ridgeGlintMix: 1.0,
  hallBodyMix: 1.0,
  xuanwuSilhouetteMix: 1.0,
  starChargeMix: 1.0,
  xuanwuMix: 1.0,
  quietSummitMix: 0.25,
} as const;

interface PackageStatePorts {
  readonly waterState: WaterMirrorRuntimeState;
  readonly audioState: OpeningAudioStatePort;
  readonly winBeamsState: WindowsAndBeamsState;
  readonly zixiaoState: ZixiaoDioramaState;
  readonly recallState: RecallStatePort;
}

function createPackageStatePorts(store: AppStore): PackageStatePorts {
  const { state } = store;

  const waterState: WaterMirrorRuntimeState = {
    get entered() {
      return state.runtime.entered;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
    get glPaused() {
      return state.runtime.glPaused;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get simTime() {
      return state.camera.simTime;
    },
  };

  const audioState: OpeningAudioStatePort = {
    get audioOn() {
      return state.runtime.audioOn;
    },
    set audioOn(v: boolean) {
      state.runtime.audioOn = v;
    },
    get preferredSound() {
      return state.runtime.preferredSound;
    },
    set preferredSound(v: boolean) {
      state.runtime.preferredSound = v;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get currentP() {
      return state.route.currentP;
    },
    get targetP() {
      return state.route.targetP;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
  };

  const winBeamsState: WindowsAndBeamsState = {
    get entered() {
      return state.runtime.entered;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get mouseNdc() {
      return state.interaction.mouseNdc;
    },
    get mouseSmooth() {
      return state.interaction.mouseSmooth;
    },
    get hoveredObj() {
      return state.interaction.hoveredObj;
    },
    get beamsExploded() {
      return state.interaction.beamsExploded;
    },
    get beamsExplodeVal() {
      return state.interaction.beamsExplodeVal;
    },
    set beamsExplodeVal(v: number) {
      state.interaction.beamsExplodeVal = v;
    },
  };

  const zixiaoState: ZixiaoDioramaState = {
    get inspecting() {
      return state.interaction.inspecting;
    },
    get act2CurtainVis() {
      return state.interaction.act2CurtainVis;
    },
    get hoveredObj() {
      return state.interaction.hoveredObj;
    },
  };

  const recallState: RecallStatePort = {
    get masterSeen() {
      return state.interaction.masterSeen;
    },
    get beamsOpened() {
      return state.interaction.beamsOpened;
    },
    get beamsExploded() {
      return state.interaction.beamsExploded;
    },
    get currentP() {
      return state.route.currentP;
    },
    get inspecting() {
      return state.interaction.inspecting;
    },
    get inEpilogue() {
      return state.runtime.inEpilogue;
    },
    get interludeActive() {
      return state.runtime.interludeActive;
    },
    get portalZooming() {
      return state.route.portalZooming;
    },
    get entered() {
      return state.runtime.entered;
    },
    get audioOn() {
      return state.runtime.audioOn;
    },
  };

  return { waterState, audioState, winBeamsState, zixiaoState, recallState };
}

function createCinemaLiveCutPort({
  renderer,
  scene,
  camera,
  materials,
  mirrorWater,
  archSystem,
  winBeams,
  winBeamsState,
  zixiaoDiorama,
  zixiaoState,
  acts34,
  cloudIp,
  envSystem,
  ibl,
  getSimTime,
}: {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly materials: SanctuaryMaterials;
  readonly mirrorWater: MirrorWaterSystem;
  readonly archSystem: Terrace12Architecture;
  readonly winBeams: WindowsAndBeamsSystem;
  readonly winBeamsState: WindowsAndBeamsState;
  readonly zixiaoDiorama: ZixiaoRoyalPlaza | null;
  readonly zixiaoState: ZixiaoDioramaState;
  readonly acts34: Acts3And4Controller | null;
  readonly cloudIp: CloudIpApparitionsController | null;
  readonly envSystem: MountainEnvironment;
  readonly ibl: IblManager;
  readonly getSimTime?: () => number;
}): LiveCutPort {
  const savedFogColor = new THREE.Color();
  const savedBgColor = new THREE.Color();
  const savedDirColor = new THREE.Color();
  const savedDirPos = new THREE.Vector3();
  const savedDirTargetPos = new THREE.Vector3();
  const savedSunDir = new THREE.Vector3();
  const savedSunColor = new THREE.Color();
  const savedSkyDomePos = new THREE.Vector3();
  const savedSkyFog = new THREE.Color();
  const savedMirrorTint = new THREE.Color();
  const sunDirScratch = new THREE.Vector3();
  const dummyRay = new THREE.Raycaster();
  const zeroNdc = new THREE.Vector2(0, 0);

  let warmedXuanyue = false;
  let warmedFull = false;
  let xuanyueTouchdownRippled = false;
  let savedFogDensity = 0.0046;
  let savedDirIntensity = 2.22;
  let savedHemiIntensity = 1.06;
  let savedEnvIntensity = 0.78;
  let savedArtifactSpotIntensity = 24.0;
  let savedActs34Visible = false;
  let savedSkyTime = 0;
  let savedSkyMorning = 0;
  let savedSkyDawn = 0;
  let savedSkyRim = 0;
  let savedSkyCold = 0;
  let savedArchMorning = 0;
  let savedArchDawn = 0;
  let savedArchCloudTime = 0;
  let savedMountainTime = 0;
  let savedMountainMorning = 0;
  let savedMountainDawn = 0;
  let savedMirrorMorning = 0;

  function applyAtmosphere({
    fogCol,
    fogDensity,
    waterTint,
    morningMix,
    dawnMix,
    rimWarm,
    sunX,
    sunY,
    sunZ,
    sunColor,
    dirColorHex,
    dirInt,
    hemiInt,
    envInt,
    t,
  }: {
    readonly fogCol: THREE.Color;
    readonly fogDensity: number;
    readonly waterTint: THREE.Color;
    readonly morningMix: number;
    readonly dawnMix: number;
    readonly rimWarm: number;
    readonly sunX: number;
    readonly sunY: number;
    readonly sunZ: number;
    readonly sunColor: THREE.Color;
    readonly dirColorHex: number;
    readonly dirInt: number;
    readonly hemiInt: number;
    readonly envInt: number;
    readonly t: number;
  }): void {
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(fogCol);
      scene.fog.density = fogDensity;
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(fogCol);
    }

    sunDirScratch.set(sunX, sunY, sunZ).normalize();
    materials.curSunDir.copy(sunDirScratch);
    materials.curSunColor.copy(sunColor);
    materials.dirLight.color.setHex(dirColorHex);
    materials.dirLight.intensity = dirInt;
    materials.dirLight.target.position.set(
      camera.position.x,
      camera.position.y,
      camera.position.z - 14.0,
    );
    materials.dirLight.position.set(
      camera.position.x + sunDirScratch.x * 36.0,
      camera.position.y + sunDirScratch.y * 36.0,
      camera.position.z - 14.0 + sunDirScratch.z * 36.0,
    );
    materials.dirLight.shadow.needsUpdate = true;
    materials.hemiLight.intensity = hemiInt;
    scene.environmentIntensity = envInt;

    materials.skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.88);
    const skyU = materials.skyDomeMat.uniforms;
    skyU.uTime.value = t;
    skyU.uMorningMix.value = morningMix;
    skyU.uDawnMix.value = dawnMix;
    skyU.uRimWarm.value = rimWarm;
    skyU.uColdMist.value = 0.0;
    skyU.uFogColor.value.copy(fogCol);

    for (const am of materials.archMats) {
      am.uniforms.uFogColor.value.copy(fogCol);
      am.uniforms.uFogDensity.value = fogDensity;
      am.uniforms.uMorningMix.value = morningMix;
      am.uniforms.uDawnMix.value = dawnMix;
      am.uniforms.uSunDir.value.copy(materials.curSunDir);
      am.uniforms.uSunColor.value.copy(materials.curSunColor);
      am.uniforms.uCloudTime.value = t;
    }

    for (const mm of envSystem.mountainMats) {
      mm.uniforms.uTime.value = t;
      mm.uniforms.uFogColor.value.copy(fogCol);
      mm.uniforms.uMorningMix.value = morningMix;
      if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = dawnMix;
    }

    mirrorWater.setFrameUniforms({
      time: t,
      fogColor: fogCol,
      fogDensity,
      waterTint,
      morningMix: Math.max(morningMix, dawnMix),
    });
    mirrorWater.setTimeUniform(t);
  }

  return {
    ensureReady(mode?: CinemaLiveCutMode): void {
      if (mode === 'xuanyue') {
        if (warmedXuanyue) {
          ibl.ensureFallbackIbl();
          return;
        }
        warmedXuanyue = true;
        envSystem.ensureDistantPeakPhotos(1);
        zixiaoDiorama?.ensureCliffIslandLoaded?.();
        ibl.ensureFallbackIbl();
        ibl.ensureDawnHdri();
        return;
      }
      if (warmedFull) {
        ibl.ensureFallbackIbl();
        return;
      }
      warmedXuanyue = true;
      warmedFull = true;
      zixiaoDiorama?.ensurePreloaded?.();
      acts34?.ensureAssetsForProgress(1.0);
      acts34?.ensureAct4AssetsLoaded();
      envSystem.ensureDistantPeakPhotos(2);
      ibl.ensureFallbackIbl();
      ibl.ensureSunriseHdri();
      // Kick off demand-driven Xuanwu GLB fetch silently ahead of legacy Cut 4
      if (cloudIp) {
        try {
          cloudIp.update({
            t: 0,
            dt: 0.016,
            gateActive: true,
            camera,
            raycaster: dummyRay,
            mouseNdc: zeroNdc,
            currentP: 0.65,
            routeP: 0.65,
            summitMix: 0,
            curFog: FOG_ACT1,
            inspectKind: 'xuanwu',
            reducedMotion: true,
            programmaticJump: true,
          });
          cloudIp.update({
            t: 0,
            dt: 0.016,
            gateActive: false,
            camera,
            raycaster: dummyRay,
            mouseNdc: zeroNdc,
            currentP: 0,
            routeP: 0,
            summitMix: 0,
            curFog: FOG_ACT1,
            inspectKind: null,
            reducedMotion: true,
            programmaticJump: true,
          });
        } catch {
          // Non-fatal: Cut 4 still renders Golden Hall & sky-mirror cleanly if preload fails.
        }
      }
    },
    prepareFrame({ mode, u, t, dt, sunElev }: LiveCutFrameArgs): void {
      if (scene.fog instanceof THREE.FogExp2) {
        savedFogColor.copy(scene.fog.color);
        savedFogDensity = scene.fog.density;
      }
      if (scene.background instanceof THREE.Color) {
        savedBgColor.copy(scene.background);
      }
      savedActs34Visible = acts34?.group.visible ?? false;
      savedDirColor.copy(materials.dirLight.color);
      savedDirIntensity = materials.dirLight.intensity;
      savedHemiIntensity = materials.hemiLight.intensity;
      savedEnvIntensity = scene.environmentIntensity;
      savedArtifactSpotIntensity = materials.artifactSpot.intensity;
      savedDirPos.copy(materials.dirLight.position);
      savedDirTargetPos.copy(materials.dirLight.target.position);
      savedSunDir.copy(materials.curSunDir);
      savedSunColor.copy(materials.curSunColor);
      savedSkyDomePos.copy(materials.skyDome.position);

      const skyU = materials.skyDomeMat.uniforms;
      savedSkyTime = skyU.uTime.value;
      savedSkyMorning = skyU.uMorningMix.value;
      savedSkyDawn = skyU.uDawnMix.value;
      savedSkyRim = skyU.uRimWarm.value;
      savedSkyCold = skyU.uColdMist.value;
      savedSkyFog.copy(skyU.uFogColor.value);

      const firstArch = materials.archMats[0];
      if (firstArch) {
        savedArchMorning = firstArch.uniforms.uMorningMix.value;
        savedArchDawn = firstArch.uniforms.uDawnMix.value;
        savedArchCloudTime = firstArch.uniforms.uCloudTime.value;
      }

      const firstMountain = envSystem.mountainMats[0];
      if (firstMountain) {
        savedMountainTime = firstMountain.uniforms.uTime.value;
        savedMountainMorning = firstMountain.uniforms.uMorningMix.value;
        savedMountainDawn = firstMountain.uniforms.uDawnMix?.value ?? 0;
      }

      const firstMirrorU = mirrorWater.mirrorTerraces[0].refl.material.uniforms;
      savedMirrorMorning = firstMirrorU.uMorningMix.value;
      savedMirrorTint.copy(firstMirrorU.uWaterTint.value);

      if (mode === 'zixiao' && zixiaoDiorama) {
        // Cut 3 (780M): Sweeping crane skim over Zixiao Mirror Pool up past peacock-blue eaves
        // Keep Act 3 visible behind Zixiao Hall's open central doorway (Act 4 stays self-culled until camZ < -108)
        if (acts34) {
          acts34.ensureAct3AssetsLoaded();
          acts34.update(t, dt, camera.position, {
            nanyanMix: 0,
            mistGateMix: 0,
            summitMix: 0,
            currentP: 0.44,
          });
          acts34.setFog(CUT_FOG_ZIXIAO, 0.0036);
        }
        mirrorWater.setActiveTerrace(2, camera.position.z);
        applyAtmosphere({
          fogCol: CUT_FOG_ZIXIAO,
          fogDensity: 0.0036,
          waterTint: TINT_ACT2,
          morningMix: 0.85,
          dawnMix: 0.12,
          rimWarm: 0.25,
          sunX: -0.44,
          sunY: Math.max(0.5, sunElev),
          sunZ: 0.28,
          sunColor: CUT_SUN_COL_ZIXIAO,
          dirColorHex: 0xfff0d4,
          dirInt: 2.34,
          hemiInt: 1.18,
          envInt: 0.92,
          t,
        });
        zixiaoDiorama.update({
          t,
          dt,
          camera,
          curFog: CUT_FOG_ZIXIAO,
          curFogDensity: 0.0036,
          state: CUT_ZIXIAO_STATE,
        });
      } else if (mode === 'summit' && acts34) {
        // Cut 4 (1612M): Hero crane-orbit framing real 3D Tianzhu Golden Hall & Celestial Xuanwu
        acts34.ensureAssetsForProgress(1.0);
        acts34.group.visible = true;
        zixiaoDiorama?.update({
          t,
          dt,
          camera,
          curFog: CUT_FOG_SUMMIT,
          curFogDensity: 0.0022,
          state: CUT_ZIXIAO_STATE,
        });
        mirrorWater.setActiveTerrace(4, camera.position.z);
        applyAtmosphere({
          fogCol: CUT_FOG_SUMMIT,
          fogDensity: 0.0022,
          waterTint: TINT_ACT4,
          morningMix: 0.45,
          dawnMix: 1.0,
          rimWarm: 1.0,
          sunX: -0.32,
          sunY: 0.44,
          sunZ: -0.82,
          sunColor: CUT_SUN_COL_SUMMIT,
          dirColorHex: 0xffd79e,
          dirInt: 2.48,
          hemiInt: 1.28,
          envInt: 1.08,
          t,
        });
        acts34.setFog(CUT_FOG_SUMMIT, 0.0022, 0.92);
        acts34.update(t, dt, camera.position, {
          nanyanMix: 0,
          mistGateMix: 0,
          summitMix: 1.0,
          currentP: 0.92,
          dawn: CUT4_FULL_DAWN,
          routeBodyLit: 1.0,
        });
        cloudIp?.update({
          t,
          dt,
          gateActive: true,
          camera,
          raycaster: dummyRay,
          mouseNdc: zeroNdc,
          currentP: 0.9,
          routeP: 0.9,
          summitMix: 1.0,
          dawn: CUT4_FULL_DAWN,
          curFog: CUT_FOG_SUMMIT,
          inspectKind: 'xuanwu',
          reducedMotion: true,
          programmaticJump: true,
        });
      } else {
        // Cut 5 (180M Xuanyue Cloud-Break Swoop): High mist glide clearing 1:1 into exact Act 0 (p=0.00)
        // Share the main loop's continuous simTime and exact Act 1 lighting/fog/IBL so handoff has zero flash or phase jump.
        const sceneTime = typeof getSimTime === 'function' ? getSimTime() : t;
        if (acts34) acts34.group.visible = false;
        ibl.ensureDawnHdri();
        ibl.syncEnvironmentForSlot('dawn', 0.0, { dt, reducedMotion: true });

        const clampedU = THREE.MathUtils.clamp(u, 0, 1);
        const mistClear = 1.0 - Math.pow(1.0 - clampedU, 2.2);
        const xuanyueFogDensity = THREE.MathUtils.lerp(0.0105, 0.0029, mistClear);

        zixiaoDiorama?.update({
          t: sceneTime,
          dt,
          camera,
          curFog: FOG_ACT1,
          curFogDensity: xuanyueFogDensity,
          state: CUT_ZIXIAO_STATE,
        });
        mirrorWater.setActiveTerrace(1, camera.position.z);
        applyAtmosphere({
          fogCol: FOG_ACT1,
          fogDensity: xuanyueFogDensity,
          waterTint: TINT_ACT1,
          morningMix: 0.0,
          dawnMix: 0.0,
          rimWarm: 0.0,
          sunX: -0.83,
          sunY: 0.26,
          sunZ: 0.49,
          sunColor: CUT_SUN_COL_XUANYUE,
          dirColorHex: 0xffe8c2,
          dirInt: 2.65,
          hemiInt: 1.22,
          envInt: 0.22,
          t: sceneTime,
        });
        // Match exact Act 0 linear directional light color, shadow snap & artifact spotlight
        materials.dirLight.color.setRGB(1.0, 0.91, 0.76);
        materials.artifactSpot.intensity = 24.0;
        const sSnap = 0.25;
        const stx = Math.round(camera.position.x / sSnap) * sSnap;
        const sty = Math.round(camera.position.y / sSnap) * sSnap;
        const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
        materials.dirLight.target.position.set(stx, sty, stz);
        materials.dirLight.position.set(
          stx + materials.curSunDir.x * 36.0,
          sty + materials.curSunDir.y * 36.0,
          stz + materials.curSunDir.z * 36.0,
        );

        // Keep distant mountain rings, clouds, cascades & windows alive on continuous sceneTime during aerial swoop
        for (const mr of envSystem.mountainRingEntries) {
          mr.mesh.position.z = mr.baseZ + camera.position.z * mr.parallaxZ;
          mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
        }
        archSystem.cascadeMat.uniforms.uTime.value = sceneTime;
        archSystem.underCloudMat.uniforms.uTime.value = sceneTime;
        archSystem.skylightCloudMat.uniforms.uTime.value = sceneTime;
        archSystem.skylightCloudMat.uniforms.uMorningMix.value = 0.0;
        archSystem.sunbeamMat.uniforms.uTime.value = sceneTime;
        archSystem.sunbeamMat.uniforms.uMorningMix.value = 0.0;
        envSystem.moteMat.uniforms.uTime.value = sceneTime;
        envSystem.moteMat.uniforms.uMorningMix.value = 0.0;
        envSystem.moteMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
        for (const cs of envSystem.cloudSheets) {
          cs.mat.uniforms.uTime.value = sceneTime;
          cs.mat.uniforms.uMorningMix.value = 0.0;
          cs.mesh.position.x = cs.baseX + Math.sin(sceneTime * 0.14 + cs.ph) * 2.0;
        }
        for (const fs of archSystem.floatingSteps) {
          fs.grp.position.y = fs.baseY + Math.sin(sceneTime * 1.05 + fs.phase) * 0.028;
        }
        winBeams.updateWindowsAndBeams({
          t: sceneTime,
          dt,
          camera,
          raycaster: dummyRay,
          curFog: FOG_ACT1,
          curFogDensity: xuanyueFogDensity,
          state: winBeamsState,
        });

        // Graceful touchdown ripple on Xuanyue mirror pool continuing the ginkgo leaf water ring ("一叶点水 · 镜开玄岳")
        if (clampedU < 0.1) {
          xuanyueTouchdownRippled = false;
        } else if (!xuanyueTouchdownRippled && clampedU >= 0.24) {
          xuanyueTouchdownRippled = true;
          mirrorWater.triggerRipple(mirrorWater.mirrorTerrace1, 0.0, -2.6, 0.38, sceneTime);
        }
        mirrorWater.updateWaterClickRings(sceneTime, camera, renderer.getPixelRatio());

        cloudIp?.update({
          t: sceneTime,
          dt,
          gateActive: false,
          camera,
          raycaster: dummyRay,
          mouseNdc: zeroNdc,
          currentP: 0.0,
          routeP: 0.0,
          summitMix: 0.0,
          curFog: FOG_ACT1,
          inspectKind: null,
          reducedMotion: true,
          programmaticJump: true,
        });
      }
      archSystem.updateVisibility(camera.position.z, null);
      materials.pointLightPool.update(camera.position, null);
    },
    restoreFrame(mode: CinemaLiveCutMode): void {
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(savedFogColor);
        scene.fog.density = savedFogDensity;
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(savedBgColor);
      }
      materials.curSunDir.copy(savedSunDir);
      materials.curSunColor.copy(savedSunColor);
      materials.dirLight.color.copy(savedDirColor);
      materials.dirLight.intensity = savedDirIntensity;
      materials.hemiLight.intensity = savedHemiIntensity;
      scene.environmentIntensity = savedEnvIntensity;
      materials.artifactSpot.intensity = savedArtifactSpotIntensity;
      materials.dirLight.position.copy(savedDirPos);
      materials.dirLight.target.position.copy(savedDirTargetPos);
      materials.dirLight.shadow.needsUpdate = true;
      materials.skyDome.position.copy(savedSkyDomePos);

      const skyU = materials.skyDomeMat.uniforms;
      skyU.uTime.value = savedSkyTime;
      skyU.uMorningMix.value = savedSkyMorning;
      skyU.uDawnMix.value = savedSkyDawn;
      skyU.uRimWarm.value = savedSkyRim;
      skyU.uColdMist.value = savedSkyCold;
      skyU.uFogColor.value.copy(savedSkyFog);

      for (const am of materials.archMats) {
        am.uniforms.uFogColor.value.copy(savedFogColor);
        am.uniforms.uFogDensity.value = savedFogDensity;
        am.uniforms.uMorningMix.value = savedArchMorning;
        am.uniforms.uDawnMix.value = savedArchDawn;
        am.uniforms.uSunDir.value.copy(savedSunDir);
        am.uniforms.uSunColor.value.copy(savedSunColor);
        am.uniforms.uCloudTime.value = savedArchCloudTime;
      }

      for (const mm of envSystem.mountainMats) {
        mm.uniforms.uTime.value = savedMountainTime;
        mm.uniforms.uFogColor.value.copy(savedFogColor);
        mm.uniforms.uMorningMix.value = savedMountainMorning;
        if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = savedMountainDawn;
      }

      if (acts34) {
        acts34.group.visible = savedActs34Visible;
      }
      if (zixiaoDiorama) {
        zixiaoDiorama.update({
          t: savedSkyTime,
          dt: 0.016,
          camera,
          curFog: savedFogColor,
          curFogDensity: savedFogDensity,
          state: zixiaoState,
        });
      }
      // Ensure Xuanwu hides cleanly whenever we return from Cut 4 so it never lingers at Act 0
      if (mode === 'summit' && cloudIp) {
        try {
          cloudIp.update({
            t: savedSkyTime,
            dt: 0.016,
            gateActive: false,
            camera,
            raycaster: dummyRay,
            mouseNdc: zeroNdc,
            currentP: 0.0,
            routeP: 0.0,
            summitMix: 0.0,
            curFog: savedFogColor,
            inspectKind: null,
            reducedMotion: true,
            programmaticJump: true,
          });
        } catch {
          // Never allow Xuanwu reset failure to block scene restoration.
        }
      }
      mirrorWater.setFrameUniforms({
        time: savedSkyTime,
        fogColor: savedFogColor,
        fogDensity: savedFogDensity,
        waterTint: savedMirrorTint,
        morningMix: savedMirrorMorning,
      });
      mirrorWater.setActiveTerrace(
        mirrorWater.getActiveTerraceIdx(camera.position.z),
        camera.position.z,
      );
      archSystem.updateVisibility(camera.position.z, null);
      materials.pointLightPool.update(camera.position, null);
    },
  };
}

function bootWudangApp(): void {
  if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
    try {
      history.scrollRestoration = 'manual';
    } catch {
      // Ignore restricted history API environments.
    }
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0);
  }

  const unbindFullscreen = bindFullscreen();

  const isMobile =
    typeof navigator !== 'undefined' &&
    (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (typeof window !== 'undefined' && window.innerWidth < 820));
  const prefersReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const byId = <T extends HTMLElement>(id: string): T | null =>
    typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;

  const stageEl = byId('gl-stage');
  const enterBtn = byId<HTMLButtonElement>('enterBtn');
  const enterMutedBtn = byId<HTMLButtonElement>('enterMutedBtn');
  const heroVeilEl = byId('heroVeil');
  const heroBellVideoEl = byId<HTMLVideoElement>('heroBellVideo');
  const entryMistVeilEl = byId('entryMistVeil');
  const odoNumEl = byId('odoNum');
  const odoFillEl = byId('odoFill');
  const odoTagEl = byId('odoTag');
  const loadNoteEl = byId('loadNote');

  if (!stageEl) return;
  const stageRoot: HTMLElement = stageEl;

  const store = createAppStore();
  const eventBus = createAppEventBus();
  const ports = createPackageStatePorts(store);
  const raycaster = new THREE.Raycaster();
  const timer = new THREE.Timer();
  timer.connect(document);

  const maxDpr =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2) : 1;
  const adaptiveQuality = createAdaptiveQualityController({ isMobile, maxDpr });

  let curDpr = maxDpr;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let ibl: IblManager | null = null;
  let recoveryHandle: WebGLContextRecoveryHandle | null = null;

  let materials: SanctuaryMaterials | null = null;
  let mirrorWater: MirrorWaterSystem | null = null;
  let archSystem: Terrace12Architecture | null = null;
  let envSystem: MountainEnvironment | null = null;
  let winBeams: WindowsAndBeamsSystem | null = null;
  let zixiaoDiorama: ZixiaoRoyalPlaza | null = null;
  let acts34: Acts3And4Controller | null = null;
  let cloudIp: CloudIpApparitionsController | null = null;
  let postFx: SanctuaryPostFx | null = null;
  let cinema3D: Cinema3DCutRenderer | null = null;
  let audioAdapter: OpeningAudioAdapter | null = null;
  let hud: HudInspectAdapter | null = null;
  let journey: JourneyController | null = null;
  let noWebglFallback: NoWebGLEpilogueFallbackHandle | null = null;
  let recall: SummitRecallController | null = null;
  let backgroundWarmupHandle: BackgroundWarmupHandle | null = null;

  let rawLoadProgress = 0.0;
  let preloadTimedOut = false;
  let mainLoopStarted = false;
  let backgroundHydrated = false;
  let deferredActsHydrated = false;
  let postPrologueGraceUntil = 0;
  let sunriseHdriRequested = false;
  let dawnHdriRequested = false;
  let sunriseHdriTimer = 0;
  let backgroundHydrateTimer = 0;
  let prologueAct1CompileTimerA = 0;
  let prologueAct1CompileTimerB = 0;
  let prologueTexTimer = 0;
  const warmedPrologueTexVersions = new WeakMap<THREE.Texture, number>();
  const prologueTexQueue: THREE.Texture[] = [];
  let assetsFallbackTimer = 0;
  let preloadTimeoutTimer = 0;
  let preloaderRafId = 0;
  let preloaderLastTs = 0;

  let lastChimeTerrace = 0;
  let acts34Primed = false;
  let lastSkyDark = false;
  let lastWakeTs = -10;
  let lastCascadeRipple = 0;
  let focusMixGlobal = 0.0;
  let shadowDirty = true;
  let artifactShadowDirty = true;
  let lastShadowSnapX = Number.NaN;
  let lastShadowSnapY = Number.NaN;
  let lastShadowSnapZ = Number.NaN;
  let lastShadowTerrace = -1;
  let lastShadowInspect: string | null = null;
  let lastShadowBeamsVal = -1;
  let lastShadowAnimRefreshT = -10;
  let lastArtifactNear = false;
  let lastArtifactSpinShadowT = -10;
  const lastShadowSunDir = new THREE.Vector3(0, 1, 0);

  const curFog = new THREE.Color();
  const curWaterTint = new THREE.Color();
  const desiredPosTmp = new THREE.Vector3();
  const desiredLookTmp = new THREE.Vector3();
  const sampleScratch: RouteSampleMutable = { pos: [0, 0, 0], look: [0, 0, 0], alt: 180 };

  function triggerDeferredActsHydration(): void {
    if (deferredActsHydrated || store.state.runtime.pageDisposed) return;
    deferredActsHydrated = true;
    zixiaoDiorama?.ensurePreloaded();
    if (!isMobile && !sunriseHdriRequested) {
      sunriseHdriRequested = true;
      ibl?.ensureSunriseHdri();
      acts34?.ensureAssetsForProgress(0.35);
    }
  }

  const pendingWarmupObjects: THREE.Object3D[] = [];
  const pendingWarmupTextures: THREE.Texture[] = [];
  setSanctuaryWarmupSink((target) => {
    if (store.state.runtime.pageDisposed) return;
    const isTex = 'isTexture' in target && (target as { isTexture?: boolean }).isTexture === true;
    if (!isTex) {
      // Newly hydrated GLB geometry may cast shadows or appear in reflections
      shadowDirty = true;
      artifactShadowDirty = true;
      mirrorWater?.invalidateReflection();
    }
    if (backgroundWarmupHandle) {
      if (isTex) backgroundWarmupHandle.enqueueTexture?.(target as THREE.Texture);
      else backgroundWarmupHandle.enqueueObject?.(target as THREE.Object3D);
      return;
    }
    if (isTex) {
      if (pendingWarmupTextures.length < 96) pendingWarmupTextures.push(target as THREE.Texture);
    } else if (pendingWarmupObjects.length < 64) {
      pendingWarmupObjects.push(target as THREE.Object3D);
    }
  });

  function triggerBackgroundHydrationAndWarmup(): void {
    if (backgroundHydrated || store.state.runtime.pageDisposed) return;
    backgroundHydrated = true;

    // Hydrate only Act 0/Act 1 essentials during Hero/Prologue so heavy Act 2–4 GLBs
    // never compete with or stall the prologue-to-Act-1 ripple landing.
    dawnHdriRequested = true;
    ibl?.ensureDawnHdri();
    envSystem?.ensureDistantPeakPhotos(1);
    winBeams?.ensureAct1Ready();
    cloudIp?.ensureAct1Loaded();
    zixiaoDiorama?.ensureCliffIslandLoaded();

    if (!backgroundWarmupHandle && renderer && scene && camera) {
      backgroundWarmupHandle = scheduleBackgroundWarmup({
        renderer,
        scene,
        camera,
        targetRenderTarget: postFx?.composerTarget ?? null,
        getPageDisposed: () => store.state.runtime.pageDisposed,
        shouldPause: () => {
          const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
          return Boolean(
            document.hidden ||
            store.state.runtime.interludeActive ||
            store.state.runtime.glPaused ||
            store.state.route.portalZooming ||
            nowMs < postPrologueGraceUntil ||
            Math.abs(store.state.route.targetP - store.state.route.currentP) > 0.12,
          );
        },
        materialsPerSlice: isMobile ? 2 : 4,
      });
      while (pendingWarmupObjects.length > 0) {
        const obj = pendingWarmupObjects.shift();
        if (obj) backgroundWarmupHandle.enqueueObject?.(obj);
      }
      while (pendingWarmupTextures.length > 0) {
        const tex = pendingWarmupTextures.shift();
        if (tex) backgroundWarmupHandle.enqueueTexture?.(tex);
      }
    }
  }

  eventBus.on('prologue:completed', () => {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    postPrologueGraceUntil = nowMs + 250;
    if (sunriseHdriTimer) {
      clearTimeout(sunriseHdriTimer);
      sunriseHdriTimer = 0;
    }
    if (!deferredActsHydrated && !store.state.runtime.pageDisposed) {
      sunriseHdriTimer = window.setTimeout(() => {
        sunriseHdriTimer = 0;
        triggerDeferredActsHydration();
      }, 600);
    }
  });

  const preloader = createUnblockedPreloader({
    odoNumEl,
    odoFillEl,
    odoTagEl,
    loadNoteEl,
    enterBtn,
    enterMutedBtn,
    heroVeilEl,
    entryMistVeilEl,
    prefersReduced,
    minDurationSec: 0,
    onComplete: () => {
      store.state.runtime.heroReady = true;
      store.state.runtime.assetsReady = true;
      rawLoadProgress = 1.0;
      if (!backgroundHydrateTimer) {
        backgroundHydrateTimer = window.setTimeout(() => {
          backgroundHydrateTimer = 0;
          triggerBackgroundHydrationAndWarmup();
        }, 450);
      }
    },
  });

  let heroBellReleased = false;
  const onHeroBellPlaying = (): void => {
    if (!heroBellReleased && heroBellVideoEl) {
      heroBellVideoEl.classList.add('is-playing');
    }
  };
  const onHeroVisibilityChange = (): void => {
    if (!heroBellVideoEl || heroBellReleased) return;
    if (document.hidden) {
      try {
        heroBellVideoEl.pause();
      } catch {
        // Ignore pause errors in restricted environments.
      }
      return;
    }
    if (
      !store.state.runtime.entered &&
      !store.state.runtime.interludeActive &&
      !store.state.runtime.inEpilogue
    ) {
      try {
        const res = heroBellVideoEl.play();
        if (res && typeof res.catch === 'function') {
          void res.catch(() => {});
        }
      } catch {
        // Ignore autoplay restrictions; static poster stays visible.
      }
    }
  };
  function stopHeroBellVideo(): void {
    if (heroBellReleased) return;
    heroBellReleased = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onHeroVisibilityChange);
    }
    if (!heroBellVideoEl) return;
    heroBellVideoEl.removeEventListener('playing', onHeroBellPlaying);
    heroBellVideoEl.classList.remove('is-playing');
    try {
      heroBellVideoEl.pause();
      heroBellVideoEl.removeAttribute('src');
      heroBellVideoEl.load();
    } catch {
      // Ignore media release errors in headless environments.
    }
  }
  function startHeroBellVideo(): void {
    if (
      heroBellReleased ||
      prefersReduced ||
      !heroBellVideoEl ||
      typeof heroBellVideoEl.play !== 'function'
    ) {
      return;
    }
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isAppleWebKit =
      /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android|Firefox/i.test(ua);
    const canMp4 =
      typeof heroBellVideoEl.canPlayType === 'function' &&
      heroBellVideoEl.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
    const canWebm =
      typeof heroBellVideoEl.canPlayType === 'function' &&
      heroBellVideoEl.canPlayType('video/webm; codecs="vp9"') !== '';
    const chosenSrc =
      isAppleWebKit && canMp4
        ? '/real_v7/prologue_mix/hero-bell-loop.mp4'
        : canWebm
          ? '/real_v7/prologue_mix/hero-bell-loop.webm'
          : '/real_v7/prologue_mix/hero-bell-loop.mp4';
    heroBellVideoEl.muted = true;
    heroBellVideoEl.loop = true;
    heroBellVideoEl.playsInline = true;
    heroBellVideoEl.preload = 'auto';
    heroBellVideoEl.addEventListener('playing', onHeroBellPlaying);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onHeroVisibilityChange);
    }
    heroBellVideoEl.src = chosenSrc;
    try {
      const res = heroBellVideoEl.play();
      if (res && typeof res.catch === 'function') {
        void res.catch(() => {});
      }
    } catch {
      // Static poster remains visible on restricted webviews.
    }
  }
  startHeroBellVideo();

  function pumpPrologueTextureWarmup(): void {
    prologueTexTimer = 0;
    if (
      store.state.runtime.pageDisposed ||
      !store.state.runtime.interludeActive ||
      !renderer ||
      typeof renderer.initTexture !== 'function'
    ) {
      prologueTexQueue.length = 0;
      return;
    }
    while (prologueTexQueue.length > 0) {
      const tx = prologueTexQueue.shift();
      if (!tx || !tx.image) continue;
      if (warmedPrologueTexVersions.get(tx) === tx.version) continue;
      warmedPrologueTexVersions.set(tx, tx.version);
      try {
        renderer.initTexture(tx);
      } catch {
        // Ignore transient texture upload failures during prologue warmup.
      }
      break;
    }
    if (prologueTexQueue.length > 0 && store.state.runtime.interludeActive) {
      prologueTexTimer = window.setTimeout(pumpPrologueTextureWarmup, 120);
    }
  }

  function enqueueVisiblePrologueTextures(): void {
    if (!scene || !renderer || typeof renderer.initTexture !== 'function') return;
    const { textures } = collectVisibleWarmupTargets(scene);
    for (const tx of textures) {
      if (warmedPrologueTexVersions.get(tx) !== tx.version) {
        prologueTexQueue.push(tx);
      }
    }
    if (prologueTexQueue.length > 0 && !prologueTexTimer) {
      // Wait 520ms so KHR_parallel_shader_compile finishes on the GPU thread before texSubImage2D runs.
      prologueTexTimer = window.setTimeout(pumpPrologueTextureWarmup, 520);
    }
  }

  function schedulePrologueAct1AsyncCompile(): void {
    if (
      !renderer ||
      !scene ||
      !camera ||
      detectSoftwareWebGL(renderer) ||
      typeof renderer.compileAsync !== 'function'
    ) {
      return;
    }
    const runAsyncCompile = (): void => {
      if (store.state.runtime.pageDisposed || !renderer || !scene || !camera) return;
      if (!store.state.runtime.interludeActive) return;
      // Bind linear-HDR render target so compileAsync populates the EXACT program cache keys
      // used by both cinema3D's offscreen target and postFx.composerTarget (not unused screen-sRGB variants!).
      const prevRt = renderer.getRenderTarget();
      if (postFx?.composerTarget) {
        renderer.setRenderTarget(postFx.composerTarget);
      }
      try {
        const compilePromise = renderer.compileAsync(scene, camera);
        void compilePromise.catch(() => {});
      } finally {
        renderer.setRenderTarget(prevRt);
      }
      // Pace-upload newly-loaded visible Act 1 GLB/panorama textures (1 per 90ms) so frame 556 never
      // stalls on 4 back-to-back texSubImage2D uploads in a single frame.
      enqueueVisiblePrologueTextures();
    };
    if (prologueAct1CompileTimerA) clearTimeout(prologueAct1CompileTimerA);
    if (prologueAct1CompileTimerB) clearTimeout(prologueAct1CompileTimerB);
    if (prologueTexTimer) {
      clearTimeout(prologueTexTimer);
      prologueTexTimer = 0;
    }
    prologueTexQueue.length = 0;
    // Non-blocking KHR_parallel_shader_compile passes during early prologue video so late-arriving
    // Act 1 GLBs (twelve_beams_baked, ming_arch_kit, wudang_taiji_master) are pre-compiled before frame 556.
    prologueAct1CompileTimerA = window.setTimeout(() => {
      prologueAct1CompileTimerA = 0;
      runAsyncCompile();
    }, 1000);
    prologueAct1CompileTimerB = window.setTimeout(() => {
      prologueAct1CompileTimerB = 0;
      runAsyncCompile();
    }, 2400);
  }

  eventBus.on('journey:enter-requested', () => {
    stopHeroBellVideo();
    if (backgroundHydrateTimer) {
      clearTimeout(backgroundHydrateTimer);
      backgroundHydrateTimer = 0;
    }
    backgroundHydrateTimer = window.setTimeout(() => {
      backgroundHydrateTimer = 0;
      triggerBackgroundHydrationAndWarmup();
    }, 0);
    schedulePrologueAct1AsyncCompile();
  });
  eventBus.on('journey:epilogue-entered', () => {
    stopHeroBellVideo();
  });

  function stopPreloaderRaf(): void {
    if (preloaderRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(preloaderRafId);
      preloaderRafId = 0;
    }
  }

  function preloaderRafTick(now: number): void {
    if (store.state.runtime.pageDisposed || mainLoopStarted) {
      preloaderRafId = 0;
      return;
    }
    const dt =
      preloaderLastTs > 0
        ? Math.min(0.05, Math.max(0.001, (now - preloaderLastTs) * 0.001))
        : 0.016;
    preloaderLastTs = now;
    if (!document.hidden) {
      store.state.camera.simTime += dt;
      preloader.tick(dt);
      hud?.updateBaguaCursor(dt);
    }
    preloaderRafId = requestAnimationFrame(preloaderRafTick);
  }
  if (typeof requestAnimationFrame === 'function') {
    preloaderRafId = requestAnimationFrame(preloaderRafTick);
  }

  function renderOne3DFrame(): void {
    ibl?.ensureFallbackIbl();
    postFx?.renderOne3DFrame();
  }

  function update3DLightCurtains(t: number, dt: number): void {
    if (!envSystem || !archSystem || !camera) return;
    const vis = envSystem.updateLightCurtains({
      t,
      dt,
      gateActive: Boolean(
        store.state.runtime.entered &&
        !store.state.runtime.interludeActive &&
        !store.state.route.portalZooming &&
        !store.state.interaction.inspecting,
      ),
      camera,
      raycaster,
      mouseNdc: store.state.interaction.mouseNdc,
      mouseSmooth: store.state.interaction.mouseSmooth,
      archPortalMat: archSystem.archPortalMat,
      archPortalMesh: archSystem.archPortalMesh,
      reducedMotion: prefersReduced,
    });
    store.state.interaction.act2CurtainVis = vis.act2CurtainVis;
    store.state.interaction.act4CurtainVis = vis.act4CurtainVis;
  }

  function mainAnimationTick(): void {
    if (
      document.hidden ||
      store.state.runtime.pageDisposed ||
      !renderer ||
      !scene ||
      !camera ||
      !materials ||
      !mirrorWater ||
      !archSystem ||
      !envSystem ||
      !winBeams ||
      !cloudIp ||
      !audioAdapter ||
      !hud ||
      !journey ||
      !recall
    ) {
      return;
    }

    timer.update();
    const rawDt = Math.min(0.5, timer.getDelta());
    const dt = Math.min(0.05, rawDt);
    store.state.camera.simTime += dt;
    const t = store.state.camera.simTime;

    const modalOpen = journey.isModalOpen();
    if (!store.state.runtime.heroReady) preloader.tick(dt);
    hud.updateBaguaCursor(dt);
    if (!store.state.runtime.heroReady) return;
    journey.syncEpilogueScrollState();

    if (
      store.state.runtime.interludeActive ||
      store.state.runtime.glPaused ||
      store.state.runtime.epiloguePaused ||
      modalOpen
    ) {
      return;
    }

    const { route, interaction, runtime } = store.state;
    interaction.mouseSmooth.lerp(interaction.mouseNdc, prefersReduced ? 1 : Math.min(1, dt * 4.5));

    // Hero cover subtle parallax before entry (leave CSS cloud banks & geese untouched)
    if (!route.portalZooming) {
      if (runtime.entered || runtime.revealed3DForRun) {
        if (hud.gateLayer && !hud.gateLayer.hidden) hud.gateLayer.hidden = true;
      } else {
        if (hud.gateLayer && hud.gateLayer.hidden) hud.gateLayer.hidden = false;
        if (hud.gatePeaks && !prefersReduced) {
          hud.gatePeaks.style.transform = `translate3d(${(-interaction.mouseSmooth.x * 8).toFixed(1)}px, ${(interaction.mouseSmooth.y * 5).toFixed(1)}px, 0)`;
        }
      }
    }

    const isPreEntryIdle =
      runtime.heroReady && !runtime.entered && !route.portalZooming && !runtime.interludeActive;
    if (isPreEntryIdle) return;

    if (runtime.entered) {
      curDpr = adaptiveQuality.sampleFrame(rawDt);
    }

    const routeDt = Math.min(0.35, rawDt);
    const summitStep = journey.tickSummit(rawDt);
    if (!summitStep && prefersReduced) {
      route.currentP = route.targetP;
    } else if (!summitStep) {
      const onStair1 =
        THREE.MathUtils.smoothstep(route.currentP, 0.29, 0.34) *
        (1.0 - THREE.MathUtils.smoothstep(route.currentP, 0.37, 0.41));
      const onStair2 =
        THREE.MathUtils.smoothstep(route.currentP, 0.53, 0.57) *
        (1.0 - THREE.MathUtils.smoothstep(route.currentP, 0.6, 0.63));
      const onStair3 =
        THREE.MathUtils.smoothstep(route.currentP, 0.72, 0.76) *
        (1.0 - THREE.MathUtils.smoothstep(route.currentP, 0.8, 0.83));
      const inAct4Approach = THREE.MathUtils.smoothstep(route.currentP, 0.808, 0.83);
      const dampRate =
        THREE.MathUtils.lerp(2.25, 1.72, Math.max(onStair1, onStair2, onStair3)) *
        THREE.MathUtils.lerp(1.0, 0.9, inAct4Approach);
      route.currentP += (route.targetP - route.currentP) * (1.0 - Math.exp(-dampRate * routeDt));
    }

    const vel = prefersReduced
      ? 0
      : Math.abs(route.currentP - route.prevP) / Math.max(routeDt, 0.001);
    const prevRouteP = route.prevP;
    route.prevP = route.currentP;
    const jumpTargetNow = route.jumpTargetP;
    const isProgrammaticJump = typeof jumpTargetNow === 'number';
    if (isProgrammaticJump && Math.abs(route.currentP - jumpTargetNow) < 0.012) {
      route.jumpTargetP = null;
    }

    // Camera spline pose & FOV bloom
    const sample = sampleRoute(route.currentP, sampleScratch);
    hud.updateStageUI(route.currentP, sample.alt);

    const inspecting = interaction.inspecting;
    const desiredPos = inspecting
      ? desiredPosTmp.copy(inspecting.camPos)
      : desiredPosTmp.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    const desiredLook = inspecting
      ? desiredLookTmp.copy(inspecting.lookPos)
      : desiredLookTmp.set(sample.look[0], sample.look[1], sample.look[2]);

    if (inspecting?.orbitCenter && !prefersReduced) {
      const oa = Math.sin((t - (inspecting.orbitT0 ?? 0)) * 0.24) * (inspecting.orbitAmp ?? 0.28);
      const orbitR = inspecting.orbitRadius ?? 18.6;
      const orbitY = inspecting.orbitY ?? desiredPos.y;
      desiredPos.set(
        inspecting.orbitCenter.x + Math.sin(oa) * orbitR,
        orbitY,
        inspecting.orbitCenter.z + Math.cos(oa) * orbitR,
      );
    }

    if (route.portalZooming) {
      desiredPos.set(0, 1.42 + route.portalProgress * 0.06, 5.4 - route.portalProgress * 7.2);
      desiredLook.set(0.0, 1.74, -26.0);
    } else if (!inspecting && !prefersReduced) {
      // Smoothly ease in mouse parallax & gentle camera breathing right after prologue landing (zero camera lurch)
      const entryAge = t - store.state.camera.entrySettleAt;
      const entryParallaxMix = entryAge < 0 ? 1.0 : THREE.MathUtils.smoothstep(entryAge, 0.0, 0.85);
      desiredPos.x += interaction.mouseSmooth.x * 0.14 * entryParallaxMix;
      desiredPos.y +=
        (interaction.mouseSmooth.y * 0.1 + Math.sin(t * 0.9) * 0.016) * entryParallaxMix;
      desiredLook.x += interaction.mouseSmooth.x * 0.36 * entryParallaxMix;
      desiredLook.y += interaction.mouseSmooth.y * 0.28 * entryParallaxMix;
      if (route.currentP > VIEW) {
        desiredLook.y -= recall.pitch(route.currentP) * desiredPos.distanceTo(desiredLook);
      }
    }

    if (prefersReduced) {
      store.state.camera.curPos.copy(desiredPos);
      store.state.camera.curLook.copy(desiredLook);
    } else {
      const camTight = inspecting ? 4.8 : 4.6;
      store.state.camera.curPos.lerp(desiredPos, 1.0 - Math.exp(-camTight * routeDt));
      store.state.camera.curLook.lerp(desiredLook, 1.0 - Math.exp(-camTight * routeDt));
    }
    camera.position.copy(store.state.camera.curPos);
    camera.lookAt(store.state.camera.curLook);
    camera.updateMatrixWorld();

    interaction.sealChargeCur = prefersReduced
      ? interaction.sealCharge || 0
      : THREE.MathUtils.damp(interaction.sealChargeCur, interaction.sealCharge || 0, 7.5, dt);
    const fovP =
      inspecting && typeof inspecting.viewP === 'number' ? inspecting.viewP : route.currentP;
    const targetFov =
      computeSummitCameraFov(fovP, {
        aspect: camera.aspect,
        inspecting: Boolean(inspecting),
        sealChargeCur: interaction.sealChargeCur,
        vel,
        reducedMotion: prefersReduced,
      }) + (!inspecting && !prefersReduced ? recall.fovBoost(route.currentP) : 0);

    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = prefersReduced
        ? targetFov
        : camera.fov + (targetFov - camera.fov) * Math.min(1, dt * 4.2);
      camera.updateProjectionMatrix();
    }

    update3DLightCurtains(t, dt);
    hud.updateFloatingArtworkLabels();

    // Multi-Reflector handoff, mountain rings & water wake ripples
    const activeTIdx = mirrorWater.getActiveTerraceIdx(camera.position.z);
    mirrorWater.setActiveTerrace(activeTIdx, camera.position.z);
    const activeMirrorNow = mirrorWater.getActiveMirrorByIdx(activeTIdx);

    materials.skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.88);
    for (const mr of envSystem.mountainRingEntries) {
      mr.mesh.position.z = mr.baseZ + camera.position.z * mr.parallaxZ;
      mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
    }

    const onMirrorPool =
      (activeTIdx === 1 && camera.position.z > -49) ||
      (activeTIdx === 2 && camera.position.z < -67.5 && camera.position.z > -81.1) ||
      (activeTIdx === 3 && camera.position.z < -122 && camera.position.z > -161.5) ||
      (activeTIdx === 4 && camera.position.z < -185);
    if (
      !prefersReduced &&
      vel > 0.01 &&
      t - lastWakeTs > 0.42 &&
      onMirrorPool &&
      route.currentP < 0.94
    ) {
      mirrorWater.triggerRipple(
        activeMirrorNow,
        camera.position.x,
        camera.position.z - 2.4,
        0.42,
        t,
      );
      lastWakeTs = t;
    }
    if (!prefersReduced && activeTIdx === 1 && t - lastCascadeRipple > 0.65) {
      mirrorWater.triggerRipple(mirrorWater.mirrorTerrace1, -3.9, STAIR_Z0 + 0.6, 0.46, t);
      mirrorWater.triggerRipple(mirrorWater.mirrorTerrace1, 3.9, STAIR_Z0 + 0.6, 0.46, t);
      lastCascadeRipple = t;
    }

    // 5-Act Atmospheric Progression & Scroll-Driven 5-Stage Golden Summit Dawn (#34)
    const lowTier = adaptiveQuality.getTier() === 'saver';
    const targetAtmoP =
      inspecting && typeof inspecting.viewP === 'number' ? inspecting.viewP : route.currentP;
    route.atmoP = prefersReduced
      ? targetAtmoP
      : route.atmoP + (targetAtmoP - route.atmoP) * (1.0 - Math.exp(-6.5 * dt));

    const morningMix = THREE.MathUtils.smoothstep(route.atmoP, 0.34, 0.48);
    const nanyanEnter = THREE.MathUtils.smoothstep(route.atmoP, 0.54, 0.64);
    const dawn = computeSummitDawnState(route.atmoP, { reducedMotion: prefersReduced, lowTier });
    const routeDawn =
      inspecting || Math.abs(route.atmoP - route.currentP) > 1e-4
        ? computeSummitDawnState(route.currentP, { reducedMotion: prefersReduced, lowTier })
        : dawn;

    const summitMix = dawn.dawnProgress;
    const nanyanMix = nanyanEnter * (1.0 - summitMix);
    const mistGateMix = dawn.coldMistMix;
    // Preserve native origin/main cool-star-abyss (p=0.855, ridgeGlintMix=0.48, hallBodyMix=0 -> 13.4% warm) -> full molten golden sunrise reversal (p=0.918..0.958, hallBodyMix->1.0)!
    const warmFogMix = dawn.ridgeGlintMix * 0.28 + dawn.hallBodyMix * 0.72;
    const warmWaterMix = dawn.ridgeGlintMix * 0.22 + dawn.hallBodyMix * 0.78;
    const warmLightMix = dawn.ridgeGlintMix * 0.38 + dawn.hallBodyMix * 0.62;

    const summitEnter = THREE.MathUtils.smoothstep(route.atmoP, 0.772, 0.812);
    const summitCoolMix = Math.max(summitMix, summitEnter) * (1.0 - warmFogMix);
    curFog.copy(FOG_ACT1).lerp(FOG_ACT2, morningMix);
    curFog.lerp(FOG_ACT3, nanyanEnter);
    curFog.lerp(FOG_ACT4_COOL, summitCoolMix * 0.94);
    curFog.lerp(FOG_ACT4, warmFogMix);
    curFog.lerp(FOG_MIST_GATE, mistGateMix * 0.68 * (1.0 - summitCoolMix * 0.85));

    let baseDensity = THREE.MathUtils.lerp(0.0029, 0.0028, morningMix);
    baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0032, nanyanEnter);
    const act4FogDensity = THREE.MathUtils.lerp(0.0031, 0.00145, warmFogMix);
    baseDensity = THREE.MathUtils.lerp(
      baseDensity,
      act4FogDensity,
      Math.max(warmFogMix, summitEnter),
    );
    // Unified Act 4 entry alpine fog envelope: ramps in right past Ertianmen (0.760 -> 0.786) so distant summit balustrades seen THROUGH Santianmen are strictly MORE veiled from afar and clarify naturally as you step closer (while near Santianmen stone arch at d=4m stays 98.6% crisp!)
    const entryAlpineFog =
      THREE.MathUtils.smoothstep(route.atmoP, 0.76, 0.786) *
      (1.0 - THREE.MathUtils.smoothstep(route.atmoP, 0.824, 0.892)) *
      (inspecting ? 0.0 : 1.0);
    const gateMistDensity = Math.min(dawn.coldMistDensity, 0.0064);
    const finalDensity =
      THREE.MathUtils.lerp(baseDensity, gateMistDensity, mistGateMix) + entryAlpineFog * 0.0235;

    if (scene.background instanceof THREE.Color) scene.background.copy(curFog);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(curFog);
      scene.fog.density = finalDensity;
    }

    curWaterTint.copy(TINT_ACT1).lerp(TINT_ACT2, morningMix);
    curWaterTint.lerp(TINT_ACT3, nanyanEnter);
    curWaterTint.lerp(TINT_ACT4, warmWaterMix);

    mirrorWater.setFrameUniforms({
      time: t,
      fogColor: curFog,
      fogDensity: finalDensity,
      waterTint: curWaterTint,
      cursorWorld: interaction.cursorWorld,
      morningMix: Math.max(morningMix, warmWaterMix),
    });

    const animT = prefersReduced ? 0.0 : t;
    const sunX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(-0.83, -0.62, morningMix),
      -0.36,
      warmLightMix,
    );
    const sunY = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.26, 0.6, morningMix),
      0.38,
      warmLightMix,
    );
    const sunZ = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.49, 0.42, morningMix),
      -0.76,
      warmLightMix,
    );
    materials.curSunDir.set(sunX, sunY, sunZ).normalize();
    materials.curSunColor.setRGB(
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.14, 1.12, morningMix), 1.24, warmLightMix),
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.0, 1.02, morningMix), 0.96, warmLightMix),
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.8, 0.86, morningMix), 0.64, warmLightMix),
    );
    // Crisp Act 2 辰时 warm raking key + Act 3 Three-Heaven-Gates chiaroscuro + Act 4 cool-starlight -> molten sunrise reversal (Act 1 morningMix=0 stays 100% locked at R70!)
    const act2Only = morningMix * (1.0 - nanyanEnter);
    const act3GateChiaro = THREE.MathUtils.clamp(nanyanMix * 0.45 + mistGateMix * 0.85, 0.0, 1.0);
    const act4CoolKey = summitMix * (1.0 - warmLightMix);
    materials.dirLight.color.setRGB(
      THREE.MathUtils.lerp(1.0, 0.82, act4CoolKey * 0.65),
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.91, 0.89, morningMix),
        THREE.MathUtils.lerp(0.88, 0.78, warmLightMix),
        summitMix,
      ),
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.76, 0.72, morningMix),
        THREE.MathUtils.lerp(0.98, 0.48, warmLightMix),
        summitMix,
      ),
    );
    const baseDir =
      THREE.MathUtils.lerp(2.65, 3.18, act2Only) +
      nanyanMix * 0.58 +
      mistGateMix * 0.25 -
      act4CoolKey * 0.55;
    materials.dirLight.intensity = THREE.MathUtils.lerp(
      baseDir,
      prefersReduced ? 2.65 : 2.95,
      warmLightMix,
    );
    const baseHemi =
      THREE.MathUtils.lerp(1.22, 0.96, act2Only) - act3GateChiaro * 0.34 - act4CoolKey * 0.28;
    materials.hemiLight.intensity = THREE.MathUtils.lerp(
      Math.max(0.74, baseHemi),
      prefersReduced ? 1.08 : 1.14,
      warmLightMix,
    );
    const nearArtifactSpot =
      (camera.position.z > -64.0 && camera.position.z < -22.0) || inspecting?.kind === 'artifact';
    materials.artifactSpot.intensity = camera.position.z > -64.0 ? 24.0 : 0.0;
    materials.artifactSpot.shadow.autoUpdate = false;
    const beamsVal = interaction.beamsExplodeVal;
    const beamsValChanged = Math.abs(beamsVal - lastShadowBeamsVal) > 1e-4;
    if (
      nearArtifactSpot &&
      (artifactShadowDirty ||
        !lastArtifactNear ||
        beamsValChanged ||
        (inspecting?.kind === 'artifact' && t - lastArtifactSpinShadowT >= 0.12))
    ) {
      materials.artifactSpot.shadow.needsUpdate = true;
      artifactShadowDirty = false;
      lastArtifactSpinShadowT = t;
    }
    lastArtifactNear = nearArtifactSpot;
    materials.pointLightPool.update(camera.position, inspecting?.kind ?? null);
    envSystem.setTaijiInspectFade(inspecting?.kind === 'taiji_master' ? 1 : 0, dt);

    const sSnap = 0.25;
    const stx = Math.round(camera.position.x / sSnap) * sSnap;
    const sty = Math.round(camera.position.y / sSnap) * sSnap;
    const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
    materials.dirLight.target.position.set(stx, sty, stz);
    materials.dirLight.position.set(
      stx + materials.curSunDir.x * 36.0,
      sty + materials.curSunDir.y * 36.0,
      stz + materials.curSunDir.z * 36.0,
    );
    const curInspectKind = inspecting?.kind ?? null;
    const snapMoved = stx !== lastShadowSnapX || sty !== lastShadowSnapY || stz !== lastShadowSnapZ;
    const sunMoved = lastShadowSunDir.dot(materials.curSunDir) < 0.99998;
    const act1AnimRefresh =
      !prefersReduced &&
      camera.position.z > -72.0 &&
      t - lastShadowAnimRefreshT >= 0.25 &&
      (camera.position.z < -30.0 || curInspectKind === 'artifact');
    if (
      shadowDirty ||
      snapMoved ||
      sunMoved ||
      activeTIdx !== lastShadowTerrace ||
      curInspectKind !== lastShadowInspect ||
      beamsValChanged ||
      act1AnimRefresh
    ) {
      materials.dirLight.shadow.needsUpdate = true;
      shadowDirty = false;
      lastShadowSnapX = stx;
      lastShadowSnapY = sty;
      lastShadowSnapZ = stz;
      lastShadowSunDir.copy(materials.curSunDir);
      lastShadowTerrace = activeTIdx;
      lastShadowInspect = curInspectKind;
      lastShadowBeamsVal = beamsVal;
      if (act1AnimRefresh || snapMoved) lastShadowAnimRefreshT = t;
    }

    if (!dawnHdriRequested && (runtime.entered || route.portalZooming)) {
      dawnHdriRequested = true;
      ibl?.ensureDawnHdri();
      envSystem.ensureDistantPeakPhotos(1);
      winBeams.ensureAct1Ready();
      zixiaoDiorama?.ensureCliffIslandLoaded();
    }
    if (
      runtime.entered &&
      (route.currentP >= 0.14 || route.targetP >= 0.14 || route.atmoP >= 0.14)
    ) {
      envSystem.ensureDistantPeakPhotos(2);
    }
    if (runtime.entered && runtime.audioOn) {
      audioAdapter.syncAudioStemsForProgress(
        isProgrammaticJump ? jumpTargetNow : Math.max(route.currentP || 0, route.targetP || 0),
        runtime.inEpilogue,
      );
    }
    if (
      !deferredActsHydrated &&
      runtime.heroReady &&
      runtime.entered &&
      (route.currentP >= 0.06 || route.targetP >= 0.06)
    ) {
      triggerDeferredActsHydration();
    }
    if (
      !sunriseHdriRequested &&
      runtime.heroReady &&
      runtime.entered &&
      (route.currentP >= 0.38 || route.targetP >= 0.38 || route.atmoP >= 0.38)
    ) {
      sunriseHdriRequested = true;
      ibl?.ensureSunriseHdri();
    }
    if (runtime.entered && (route.currentP >= 0.58 || route.targetP >= 0.58)) {
      journey.ensureEpilogueLoaded();
    }

    const envStep = ibl
      ? ibl.syncEnvironmentForSlot(dawn.envSlot, dawn.envSlot === 'sunrise' ? 2.38 : 0.0, {
          dt,
          reducedMotion: prefersReduced,
        })
      : { swapTo: null, swapMul: 1.0 };
    scene.environmentIntensity =
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.22, 0.78, morningMix),
        prefersReduced ? 1.15 : 1.28,
        warmLightMix,
      ) *
      (1.0 - 0.14 * mistGateMix) *
      (1.0 - 0.78 * dawn.envSwapDip) *
      envStep.swapMul;

    for (const am of materials.archMats) {
      am.uniforms.uFogColor.value.copy(curFog);
      am.uniforms.uFogDensity.value = finalDensity;
      am.uniforms.uMorningMix.value = morningMix;
      am.uniforms.uDawnMix.value = warmLightMix;
      am.uniforms.uSunDir.value.copy(materials.curSunDir);
      am.uniforms.uSunColor.value.copy(materials.curSunColor);
      am.uniforms.uCloudTime.value = animT;
    }
    const inAct1Range = camera.position.z > -82.0;
    archSystem.updateVisibility(camera.position.z, inspecting?.kind ?? null);
    if (inAct1Range) {
      archSystem.cascadeMat.uniforms.uTime.value = animT;
      archSystem.underCloudMat.uniforms.uTime.value = animT;
      archSystem.skylightCloudMat.uniforms.uTime.value = animT;
      archSystem.skylightCloudMat.uniforms.uMorningMix.value = morningMix;
      archSystem.sunbeamMat.uniforms.uTime.value = animT;
      archSystem.sunbeamMat.uniforms.uMorningMix.value = Math.max(morningMix, warmLightMix);
    }
    if (camera.position.z > -122.0) {
      envSystem.moteMat.uniforms.uTime.value = animT;
      envSystem.moteMat.uniforms.uMorningMix.value = Math.max(morningMix, warmLightMix);
      envSystem.moteMat.uniforms.uPixelRatio.value = curDpr;
    }

    for (const mm of envSystem.mountainMats) {
      mm.uniforms.uTime.value = animT;
      mm.uniforms.uFogColor.value.copy(curFog);
      mm.uniforms.uMorningMix.value = morningMix;
      if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = warmLightMix;
      if (mm.uniforms.uColdMist) mm.uniforms.uColdMist.value = mistGateMix;
    }

    const skyU = materials.skyDomeMat.uniforms;
    skyU.uTime.value = animT;
    skyU.uMorningMix.value = morningMix;
    skyU.uDawnMix.value = warmLightMix * (prefersReduced ? 0.55 : 1.0);
    skyU.uRimWarm.value = dawn.cloudRimMix * (prefersReduced ? 0.45 : 1.0);
    skyU.uColdMist.value = mistGateMix * 0.25;
    skyU.uFogColor.value.copy(curFog);

    const isSkyDark = camera.position.z < -182.0;
    if (isSkyDark !== lastSkyDark && typeof document !== 'undefined') {
      lastSkyDark = isSkyDark;
      document.body.classList.toggle('sky-dark', isSkyDark);
    }

    for (const cs of envSystem.cloudSheets) {
      if (!cs.mesh.visible) continue;
      cs.mat.uniforms.uTime.value = animT;
      cs.mat.uniforms.uMorningMix.value = morningMix;
      cs.mesh.position.x = cs.baseX + (prefersReduced ? 0.0 : Math.sin(t * 0.14 + cs.ph) * 2.0);
    }

    if (acts34) {
      if (runtime.entered) {
        acts34.ensureAssetsForProgress(Math.max(route.atmoP, route.currentP, route.targetP));
      }
      const inspKind = inspecting?.kind;
      if (
        !acts34Primed ||
        acts34.group.visible ||
        camera.position.z < -34.0 ||
        inspKind === 'dragon' ||
        inspKind === 'golden_hall'
      ) {
        acts34Primed = true;
        acts34.update(t, dt, camera.position, {
          nanyanMix,
          mistGateMix,
          summitMix,
          currentP: route.atmoP,
          inspectKind: inspKind ?? null,
          dawn,
          routeBodyLit: routeDawn.hallBodyMix,
          lowTier,
          reducedMotion: prefersReduced,
        });
        acts34.setFog(curFog, finalDensity);
      }
    }

    if (zixiaoDiorama) {
      zixiaoDiorama.update({
        t,
        dt,
        camera,
        curFog,
        curFogDensity: finalDensity,
        state: ports.zixiaoState,
      });
    }

    cloudIp.update({
      t,
      dt,
      gateActive: Boolean(
        runtime.entered && !runtime.interludeActive && !route.portalZooming && !runtime.inEpilogue,
      ),
      camera,
      raycaster,
      mouseNdc: interaction.mouseNdc,
      currentP: route.atmoP,
      routeP: route.currentP,
      summitMix,
      dawn: routeDawn,
      reducedMotion: prefersReduced,
      lowTier,
      programmaticJump: isProgrammaticJump,
      curFog,
      inspectKind: inspecting ? inspecting.kind : null,
    });

    envSystem.updateFloatingLeaves({
      t,
      dt,
      activeTIdx,
      cursorWorld: interaction.cursorWorld,
      camera,
      vel,
    });

    if (inAct1Range) {
      for (const fs of archSystem.floatingSteps) {
        fs.grp.position.y =
          fs.baseY + (prefersReduced ? 0.0 : Math.sin(t * 1.05 + fs.phase) * 0.028);
      }
    }

    mirrorWater.updateWaterClickRings(t, camera, curDpr);

    focusMixGlobal = THREE.MathUtils.damp(focusMixGlobal, inspecting ? 1.0 : 0.0, 4.5, dt);
    winBeams.updateWindowsAndBeams({
      t,
      dt,
      camera,
      raycaster,
      curFog,
      curFogDensity: finalDensity,
      state: ports.winBeamsState,
    });

    recall.update(t);
    hud.trackDwell(dt, vel);
    journey.syncSummitTriggerVisibility();

    const audioRouteP = isProgrammaticJump ? jumpTargetNow : route.currentP;
    const routeAudio = computeRouteAudioState(
      audioRouteP,
      audioRouteP === route.currentP ? routeDawn : null,
    );
    const chimeRes = resolveTerraceChimeTransition(lastChimeTerrace, {
      routeP: route.currentP,
      prevRouteP,
      morningMix: THREE.MathUtils.smoothstep(route.currentP, 0.34, 0.48),
      ridgeGlintMix: routeDawn.ridgeGlintMix,
      audioOn: runtime.audioOn,
      inEpilogue: runtime.inEpilogue,
      inspecting: Boolean(inspecting),
      programmaticJump: isProgrammaticJump,
    });
    lastChimeTerrace = chimeRes.nextTier;

    if (runtime.audioOn && !runtime.inEpilogue) {
      try {
        const hallIn =
          THREE.MathUtils.smoothstep(-camera.position.z, 93.8, 95.8) *
          (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 102.6, 104.6));
        wudangAudio.updateScene3DMix({
          ...routeAudio,
          preloadP: isProgrammaticJump
            ? jumpTargetNow
            : Math.max(route.currentP || 0, route.targetP || 0),
          altitudeM: sample.alt,
          hallInteriorMix: hallIn,
          elapsedSec: t,
        });
      } catch {
        // Ignore transient audio context errors while unlocking.
      }
      if (chimeRes.cue === 'zixiao') {
        wudangAudio.playZixiaoRevealChord();
      } else if (chimeRes.cue === 'summit') {
        recall.chord();
        wudangAudio.playSummitCloudBreakClimax();
      }
    }

    const cinePass = postFx?.cinePass ?? null;
    if (cinePass) {
      const gateMist = prefersReduced
        ? 0.0
        : Math.exp(-Math.pow((route.atmoP - 0.09) / 0.045, 2)) * 0.45;
      const stairMist = prefersReduced
        ? 0.0
        : Math.exp(-Math.pow((route.atmoP - 0.35) / 0.05, 2)) * 0.3;
      const heavenMist = dawn.portalMistCap;
      const focusBreath = prefersReduced
        ? 0.0
        : Math.sin(Math.PI * THREE.MathUtils.clamp(focusMixGlobal, 0, 1)) * 0.24;
      cinePass.uniforms.uTime.value = animT;
      cinePass.uniforms.uPortalMist.value = Math.max(
        gateMist,
        stairMist,
        heavenMist,
        focusBreath,
        prefersReduced ? 0.0 : interaction.sealChargeCur * 0.44,
      );
      cinePass.uniforms.uInspectVig.value = Math.max(
        focusMixGlobal,
        interaction.sealChargeCur * 0.36,
      );
    }

    renderOne3DFrame();
  }

  function handoffToMainLoop(): void {
    if (mainLoopStarted || store.state.runtime.pageDisposed || !renderer) return;
    mainLoopStarted = true;
    stopPreloaderRaf();
    timer.reset();
    renderer.setAnimationLoop(mainAnimationTick);
  }

  const onResize = (): void => {
    if (!renderer || !camera) return;
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    camera.aspect = winW / Math.max(1, winH);
    const inspecting = store.state.interaction.inspecting;
    const rP =
      inspecting && typeof inspecting.viewP === 'number'
        ? inspecting.viewP
        : store.state.route.currentP;
    camera.fov = computeSummitCameraFov(rP, {
      aspect: camera.aspect,
      inspecting: Boolean(inspecting),
      sealChargeCur: store.state.interaction.sealChargeCur,
      vel: 0,
      reducedMotion: prefersReduced,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(winW, winH);
    postFx?.resize(winW, winH);
    if (
      store.state.runtime.entered &&
      !store.state.runtime.inEpilogue &&
      !store.state.runtime.interludeActive &&
      journey
    ) {
      journey.syncWindowScroll(store.state.route.targetP * journey.getTrackMaxScroll(), 360);
    }
    ScrollTrigger.refresh();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  async function bootScene(): Promise<void> {
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 1: Lightweight WebGL2 renderer, scene, camera & loaders
    preloader.setPhase('build', 0.14, '山岚渐起，正在启幕玄岳云台……');
    try {
      // Desktop renders into 4x MSAA HalfFloat EffectComposer and blits a fullscreen quad, so MSAA on default swapchain is redundant
      renderer = new THREE.WebGLRenderer({
        antialias: isMobile,
        powerPreference: 'high-performance',
      });
    } catch {
      stopPreloaderRaf();
      stopHeroBellVideo();
      noWebglFallback = activateNoWebGLEpilogueFallback({
        store,
        audioState: ports.audioState,
        wudangAudio,
      });
      return;
    }

    const isSoftwareWebGL = detectSoftwareWebGL(renderer);
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
    if (isSoftwareWebGL) curDpr = Math.min(curDpr, 0.75);
    renderer.setPixelRatio(curDpr);
    renderer.setSize(winW, winH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareWebGL;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    stageRoot.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = FOG_ACT1.clone();
    scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);
    scene.environmentIntensity = 0.78;

    camera = new THREE.PerspectiveCamera(44.5, winW / Math.max(1, winH), 0.15, 420);
    camera.layers.enable(REFLECTION_EXCLUDE_LAYER);
    camera.position.set(0, 1.42, 5.4);
    camera.lookAt(0.0, 1.72, -26.0);

    const hdrLoader = new HDRLoader();
    ibl = createIblManager({
      renderer,
      scene,
      isPageDisposed: () => store.state.runtime.pageDisposed,
      isSoftwareWebGL,
      hdrLoader,
    });
    recoveryHandle = bindWebGLContextRecovery({
      canvas: renderer.domElement,
      store,
      eventBus,
      iblManager: ibl,
      onContextLost: () => {
        mirrorWater?.ancientMirror?.resetPointerState();
        if (typeof document !== 'undefined') {
          document.body?.classList?.add('webgl-context-lost');
          document.body?.classList?.remove('bagua-on');
        }
        hud?.clear3DHoverChrome();
      },
      onContextRestored: () => {
        if (typeof document !== 'undefined') {
          document.body?.classList?.remove('webgl-context-lost');
        }
        shadowDirty = true;
        artifactShadowDirty = true;
        mirrorWater?.invalidateReflection();
        if (!store.state.runtime.interludeActive) {
          store.state.runtime.glPaused = false;
        }
      },
    });

    const loadMgr = new THREE.LoadingManager(
      () => {
        rawLoadProgress = 1.0;
        store.state.runtime.assetsReady = true;
        preloader.setPhase('assets', 1.0);
      },
      (_u, l, total) => {
        if (total > 0) rawLoadProgress = Math.max(rawLoadProgress, l / total);
        preloader.setPhase(
          'assets',
          rawLoadProgress,
          `正在铺展武当古图与云台实景（${l} / ${total}）……`,
        );
      },
    );
    const texLoader = new THREE.TextureLoader(loadMgr);
    const deferredTexLoader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const texCache = new Map<string, THREE.Texture>();
    const loadTex = (url: string, srgb = true, rx = 1, ry = 1): THREE.Texture => {
      const key = `${url}|${srgb ? 1 : 0}|${rx}|${ry}`;
      const cached = texCache.get(key);
      if (cached) return cached;
      const t = (store.state.runtime.heroReady ? deferredTexLoader : texLoader).load(
        url,
        (loaded) => {
          if (store.state.runtime.heroReady && backgroundWarmupHandle) {
            backgroundWarmupHandle.enqueueTexture?.(loaded);
          }
        },
      );
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      if (rx !== 1 || ry !== 1) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
      }
      texCache.set(key, t);
      return t;
    };

    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 2: Materials & procedural bluestone / Ming glazed tile maps
    preloader.setPhase('build', 0.3, '正在凝塑青石丹墙与琉璃瓦韵……');
    materials = createOpeningMaterials({ scene, loadTex, fogAct1: FOG_ACT1, maxAniso, isMobile });
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 3: Mirror water system & Terrace 1-2 architecture
    preloader.setPhase('build', 0.46, '正在铺展玄岳门叠水天镜……');
    mirrorWater = createMirrorWaterSystem({
      scene,
      loadTex,
      isMobile,
      isSoftwareWebGL,
      prefersReduced,
      fogAct1: FOG_ACT1,
      curDpr,
      taijiArrayTex: materials.taijiArrayTex,
      state: ports.waterState,
      getFloatingLeaves: () => (envSystem ? envSystem.floatingLeaves : []),
      playWaterDropChime: (wx, wz) => audioAdapter?.playWaterDropChime(wx, wz),
      getCameraZ: () => (camera ? camera.position.z : 5.4),
    });
    archSystem = buildTerrace12Architecture({ scene, fogAct1: FOG_ACT1, materials });
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 4: Mountain environment & Act 1 gallery windows / Twelve Beams
    preloader.setPhase('build', 0.62, '正在铺开群峰云岚与古建画窗……');
    envSystem = buildMountainEnvironment({
      scene,
      fogAct1: FOG_ACT1,
      cloudPuffTexs: materials.cloudPuffTexs,
      maxAniso,
      isMobile,
      curDpr,
      loadTex,
    });
    winBeams = buildWindowsAndBeams({
      scene,
      loadTex,
      loadMgr,
      fogAct1: FOG_ACT1,
      materials,
      deferBeams: true,
    });
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 5: Act 2 Zixiao Royal Plaza diorama
    preloader.setPhase('build', 0.76, '正在筑起紫霄宫重檐崇台……');
    zixiaoDiorama = buildZixiaoRoyalPlaza({
      scene,
      loadTex,
      fogAct1: FOG_ACT1,
      materials,
      interactables: winBeams.interactables,
    });
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 6: Acts 3-4 sanctuaries & cloud-sea IP apparitions
    preloader.setPhase('build', 0.9, '正在勾勒南岩绝壁与天柱金顶……');
    acts34 = buildActs3And4({
      scene,
      materials: {
        redWallMat: materials.redWallMat,
        slateWallMat: materials.slateWallMat,
        basaltWallMat: materials.basaltWallMat,
        stoneMat: materials.stoneMat,
        copingMat: materials.copingMat,
        bronzeMat: materials.bronzeMat,
        timberMat: materials.timberMat,
        glazedTileMat: materials.glazedTileMat,
        glazedEaveMats: materials.glazedEaveMats,
        bluestoneMaps: materials.bluestoneMaps,
        fogColor: FOG_ACT1,
        pointLightPool: materials.pointLightPool,
      },
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      loadTex,
      skyAssets: {
        cloudPuffTexs: materials.cloudPuffTexs,
        cloudSeaRealTex: materials.cloudSeaRealTex,
      },
      TERRACE2_Y,
      TERRACE3_Y,
      TERRACE4_Y,
      interactables: winBeams.interactables,
      windowMeta: WINDOWS,
      onPlayFoley: (type, opts = {}) => {
        if (
          !store.state.runtime.audioOn ||
          store.state.runtime.inEpilogue ||
          (typeof store.state.route.jumpTargetP === 'number' && !store.state.interaction.inspecting)
        ) {
          return;
        }
        eventBus.emit('foley:play', { type });
        if (type === 'crane_call') wudangAudio.playCraneCall(opts);
      },
    });

    cloudIp = buildCloudIpApparitions({
      scene,
      archPortalMat: archSystem.archPortalMat,
      archPortalMesh: archSystem.archPortalMesh,
      interactables: winBeams.interactables,
      fogAct1: FOG_ACT1,
      loadMgr,
      maxAniso,
      isMobile,
      onUnlockWonder: (id: CloudWonderId) => {
        if (store.state.runtime.interludeActive) return;
        if (store.unlockWonder(id)) {
          eventBus.emit('wonder:unlocked', { id });
          hud?.showWonderToast(id);
          if (
            store.state.runtime.audioOn &&
            !store.state.interaction.inspecting &&
            !store.state.runtime.inEpilogue
          ) {
            wudangAudio.playDaoistQing({
              gain: 0.24,
              rate: id === 'feishu_nanyan' ? PENTATONIC_RATES.QING_C5 : PENTATONIC_RATES.QING_G4,
              pan: 0,
            });
            if (id === 'taiji_cloud' || id === 'feishu_nanyan') {
              wudangAudio.playSilkWindSwish({ pan: 0, intensity: 0.55 });
            }
          }
        }
      },
      onPlayFoley: (type, opts = {}) => {
        if (
          !store.state.runtime.audioOn ||
          store.state.runtime.inEpilogue ||
          (typeof store.state.route.jumpTargetP === 'number' && !store.state.interaction.inspecting)
        ) {
          return;
        }
        eventBus.emit('foley:play', { type });
        if (type === 'silk_wind' || type === 'feishu_whoosh') {
          wudangAudio.playSilkWindSwish(opts);
        } else if (type === 'feishu_chirp') {
          wudangAudio.playFeishuChirp(opts);
        } else if (type === 'xuanwu_breath') {
          wudangAudio.playCelestialSubBreath(opts);
        }
      },
    });
    await yieldToPaint(1);
    if (store.state.runtime.pageDisposed) return;

    // Step 7: PostFX, audio adapter, HUD, journey/portal controller & summit recall
    preloader.setPhase('build', 1.0);
    postFx = createSanctuaryPostFx({ renderer, scene, camera, isMobile, isSoftwareWebGL, curDpr });
    adaptiveQuality.attachTargets({ renderer, postFx, mirrorWater, isSoftwareWebGL });
    curDpr = adaptiveQuality.getCurDpr();

    audioAdapter = createOpeningAudioAdapter({
      wudangAudio,
      state: ports.audioState,
      camera,
      getInterlude: () => journey?.interlude,
    });

    hud = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34,
      zixiaoDiorama,
      cloudIp,
      artifactGroup: winBeams.artifactGroup,
      windowEntries: winBeams.windowEntries,
      interactables: winBeams.interactables,
      raycaster,
      mirrorWater,
      wudangAudio,
    });

    cinema3D = createCinema3DCutRenderer({
      renderer,
      scene,
      camera,
      isSoftwareWebGL,
      liveCutPort: createCinemaLiveCutPort({
        renderer,
        scene,
        camera,
        materials,
        mirrorWater,
        archSystem,
        winBeams,
        winBeamsState: ports.winBeamsState,
        zixiaoDiorama,
        zixiaoState: ports.zixiaoState,
        acts34,
        cloudIp,
        envSystem,
        ibl,
        getSimTime: () => store.state.camera.simTime,
      }),
    });

    journey = createJourneyController({
      store,
      eventBus,
      camera,
      renderer,
      stageEl: stageRoot,
      prefersReduced,
      hud,
      mirrorWater,
      wudangAudio,
      audioAdapter,
      cinema3D,
      matchPostFx: Boolean(postFx?.cinePass),
      renderOne3DFrame,
      completeHeroPreloader: () => preloader.completeNow(),
    });

    recall = createSummitRecall({
      scene,
      state: ports.recallState,
      camera,
      scrollCtrl: journey,
      cloudIp,
      mirrorWater: {
        mirrorTerrace4: mirrorWater.mirrorTerrace4,
        triggerRipple: (targetMirror, wx, wz, strength, nowSec) => {
          mirrorWater?.triggerRipple(targetMirror, wx, wz, strength, nowSec);
        },
      },
      adaptiveQuality,
      prefersReduced,
      playWaterDropChime: (wx, wz) => audioAdapter?.playWaterDropChime(wx, wz),
      wudangAudio,
    });

    // Immediately cull Acts 2-4 distant subtrees so Tier-1 warmup compiles only visible Act 1
    mirrorWater.setActiveTerrace(1, camera.position.z);
    acts34.update(0, 0.016, camera.position, { nanyanMix: 0, mistGateMix: 0, summitMix: 0 });
    zixiaoDiorama.update({
      t: 0,
      dt: 0.016,
      camera,
      curFog: FOG_ACT1,
      curFogDensity: 0.0046,
      state: ports.zixiaoState,
    });
    materials.pointLightPool.update(camera.position, null);
    acts34Primed = true;

    // Step 8: Wait ONLY for Core Entry Ready (Act 1 base textures + Prologue Pass-1 head plates)
    const isInterludeHeadReady = (): boolean => {
      const st = journey?.interlude.getState();
      if (!st) return false;
      return typeof st.headReady === 'boolean' ? st.headReady : st.loadedFrames >= 48;
    };
    const getInterludeHeadRatio = (): number => {
      const st = journey?.interlude.getState();
      if (!st) return 0.0;
      return st.headReady ? 1.0 : Math.min(1.0, st.loadedFrames / 48.0);
    };

    assetsFallbackTimer = window.setTimeout(() => {
      assetsFallbackTimer = 0;
      if (!store.state.runtime.assetsReady) {
        rawLoadProgress = 1.0;
        store.state.runtime.assetsReady = true;
        preloader.setPhase('assets', 1.0);
      }
    }, 3000);

    preloadTimeoutTimer = window.setTimeout(() => {
      preloadTimeoutTimer = 0;
      if (!store.state.runtime.heroReady) preloadTimedOut = true;
    }, 3500);

    while (
      !store.state.runtime.pageDisposed &&
      !preloader.isCompleted() &&
      !((store.state.runtime.assetsReady && isInterludeHeadReady()) || preloadTimedOut)
    ) {
      preloader.setPhase('assets', rawLoadProgress);
      preloader.setPhase('interlude', getInterludeHeadRatio());
      await yieldToPaint(1);
    }

    if (assetsFallbackTimer) clearTimeout(assetsFallbackTimer);
    if (preloadTimeoutTimer) clearTimeout(preloadTimeoutTimer);
    assetsFallbackTimer = 0;
    preloadTimeoutTimer = 0;

    if (store.state.runtime.pageDisposed) return;
    preloader.setPhase('assets', 1.0);
    preloader.setPhase('interlude', 1.0);

    // Step 9: Tier-1 Core Warmup (visible Act 1 textures + hardware-only visible Act 1 shaders + 1 frame)
    if (!preloader.isCompleted()) {
      await warmUpCoreEntry({
        renderer,
        scene,
        camera,
        targetRenderTarget: postFx?.composerTarget ?? null,
        beforeCompile: () => {
          ibl?.ensureFallbackIbl();
        },
        renderOneFrame: renderOne3DFrame,
        getPageDisposed: () => store.state.runtime.pageDisposed || preloader.isCompleted(),
        isMobile,
        onProgress: (f) => preloader.setPhase('warmup', f),
        onNote: (n) => preloader.setNote(n),
      });
    }
    if (store.state.runtime.pageDisposed) return;
    // Record textures already uploaded by Tier-1 warmup so prologue texture pacing only uploads late-arriving Act 1 assets.
    for (const tx of collectVisibleWarmupTargets(scene).textures) {
      warmedPrologueTexVersions.set(tx, tx.version);
    }

    // Step 10: Reveal Hero immediately (no forced 3.4s wait) and hand off to main loop
    preloader.markReadyForReveal();
    while (!store.state.runtime.pageDisposed && !preloader.isCompleted()) {
      await yieldToPaint(1);
    }
    if (store.state.runtime.pageDisposed) return;
    handoffToMainLoop();
  }

  void bootScene();

  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', (e) => {
      if (!store.state.runtime.entered && !store.state.runtime.inEpilogue) {
        window.scrollTo(0, 0);
      }
      if (e.persisted && !store.state.runtime.pageDisposed) {
        if (!store.state.runtime.interludeActive) store.state.runtime.glPaused = false;
        if (store.state.runtime.audioOn) void wudangAudio.setSoundEnabled(true, 0.25);
      }
    });

    window.addEventListener('pagehide', (e) => {
      if (e.persisted) {
        store.state.runtime.glPaused = true;
        if (store.state.runtime.audioOn) void wudangAudio.setSoundEnabled(false, 0.08);
        return;
      }
      store.state.runtime.pageDisposed = true;
      stopPreloaderRaf();
      stopHeroBellVideo();
      window.removeEventListener('resize', onResize);
      unbindFullscreen();
      backgroundWarmupHandle?.cancel();
      backgroundWarmupHandle = null;
      setSanctuaryWarmupSink(null);
      pendingWarmupObjects.length = 0;
      pendingWarmupTextures.length = 0;
      if (sunriseHdriTimer) clearTimeout(sunriseHdriTimer);
      if (backgroundHydrateTimer) clearTimeout(backgroundHydrateTimer);
      if (prologueAct1CompileTimerA) clearTimeout(prologueAct1CompileTimerA);
      if (prologueAct1CompileTimerB) clearTimeout(prologueAct1CompileTimerB);
      if (prologueTexTimer) clearTimeout(prologueTexTimer);
      if (assetsFallbackTimer) clearTimeout(assetsFallbackTimer);
      if (preloadTimeoutTimer) clearTimeout(preloadTimeoutTimer);
      sunriseHdriTimer = 0;
      backgroundHydrateTimer = 0;
      prologueAct1CompileTimerA = 0;
      prologueAct1CompileTimerB = 0;
      prologueTexTimer = 0;
      prologueTexQueue.length = 0;
      assetsFallbackTimer = 0;
      preloadTimeoutTimer = 0;

      try {
        renderer?.setAnimationLoop(null);
        recoveryHandle?.dispose();
        hud?.dispose();
        journey?.dispose();
        noWebglFallback?.dispose();
        noWebglFallback = null;
        disposeSceneGpuResources({
          scene,
          renderer,
          disposables: [
            timer,
            cinema3D,
            recall,
            ibl,
            postFx,
            audioAdapter,
            mirrorWater,
            zixiaoDiorama,
            acts34?.summitGoldenHall,
            cloudIp,
            wudangAudio,
            materials?.pointLightPool,
            { dispose: disposeMingArchKit },
            { dispose: disposeSanctuaryAssetCache },
          ],
          extraTextures: [
            materials?.bluestoneMaps.diff,
            materials?.bluestoneMaps.nor,
            materials?.bluestoneMaps.rough,
            materials?.tileMaps.diff,
            materials?.tileMaps.nor,
            materials?.tileMaps.rough,
            materials?.taijiArrayTex,
          ],
        });
      } catch {
        // Ignore teardown errors during page unload.
      }
    });
  }
}

bootWudangApp();
