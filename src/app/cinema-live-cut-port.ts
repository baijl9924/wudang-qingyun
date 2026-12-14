import * as THREE from 'three';
import type { CinemaLiveCutMode, LiveCutFrameArgs, LiveCutPort } from '../packages/prologue';
import type {
  Acts3And4Controller,
  CloudIpApparitionsController,
  MountainEnvironment,
  SanctuaryMaterials,
  Terrace12Architecture,
  WindowsAndBeamsState,
  WindowsAndBeamsSystem,
  ZixiaoDioramaState,
  ZixiaoRoyalPlaza,
} from '../packages/sanctuary';
import type { MirrorWaterSystem } from '../packages/water';
import type { IblManager } from './ibl-and-recovery';

const FOG_ACT1 = new THREE.Color(0xe5decb);
const TINT_ACT1 = new THREE.Color(0x161f21);
const TINT_ACT2 = new THREE.Color(0x202e28);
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

export interface CinemaLiveCutPortOptions {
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
}

/**
 * Bridges the Prologue `Cinema3DCutRenderer` to the live 3D Sanctuary scene,
 * saving and restoring atmosphere, lighting, sky dome, water tint, and visibility
 * around every offscreen live-cut render pass.
 */
export function createCinemaLiveCutPort({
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
}: CinemaLiveCutPortOptions): LiveCutPort {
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
        archSystem.updateFloatingSteps(sceneTime, false);
        winBeams.updateWindowsAndBeams({
          t: sceneTime,
          dt,
          camera,
          raycaster: dummyRay,
          curFog: FOG_ACT1,
          curFogDensity: xuanyueFogDensity,
          state: winBeamsState,
        });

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
