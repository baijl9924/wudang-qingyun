import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWudangInterlude, bindFullscreen } from './v7-interlude.js?v=29';
import { buildActs3And4 } from './v7-acts34.js?v=46';
import { wudangAudio, PENTATONIC_RATES } from './v7-audio-engine.js?v=7';

import {
  TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z0, WINDOWS,
  sampleRoute as sampleRoutePure
} from './opening/scene-data.js?v=11';
import { createOpeningMaterials } from './opening/materials.js?v=14';
import { createMirrorWaterSystem } from './opening/mirror-water.js?v=15';
import { buildMountainEnvironment } from './opening/environment.js?v=20';
import { buildTerrace12Architecture } from './opening/terrace-architecture.js?v=17';
import { buildZixiaoRoyalPlaza } from './opening/zixiao-diorama.js?v=32';
import { buildWindowsAndBeams } from './opening/windows-and-beams.js?v=16';
import { buildCloudIpApparitions } from './opening/cloud-ip-apparitions.js?v=29';
import { createOpeningHudAndInspect } from './opening/hud-and-inspect.js?v=33';
import { createScrollAndPortalController } from './opening/scroll-and-portal.js?v=22';
import { createOpeningPostFx, createOpeningAudioAdapter } from './opening/postfx-and-audio.js?v=3';
import { createStagedPreloader, warmUpSceneIncrementally, yieldToPaint, disposeSceneGpuResources } from './opening/staged-preloader.js?v=3';
import { createAdaptiveQualityController } from './opening/adaptive-quality.js?v=2';

let epilogueModPromise = null;
const loadEpilogueMod = () => (epilogueModPromise || (epilogueModPromise = import('./v7-epilogue.js?v=25')));
function initLazyV7Epilogue(opts) {
  let real = null, pendTrig = false, pendScroll = false;
  const ensure = () => loadEpilogueMod().then((m) => {
    if (!real) {
      real = m.initV7Epilogue(opts);
      if (pendTrig) real.setSummitTriggerVisible(true);
      if (pendScroll) real.scrollToEpilogue?.();
    }
    return real;
  }).catch((err) => { console.error('[epilogue lazy load]', err); return null; });
  return {
    ensureLoaded: ensure,
    getState: () => (real ? real.getState() : { modalOpen: false, shopOpen: false }),
    setSummitTriggerVisible: (v) => { pendTrig = !!v; if (v) ensure(); real?.setSummitTriggerVisible(v); },
    scrollToEpilogue: () => { if (real) real.scrollToEpilogue?.(); else { pendScroll = true; ensure(); } },
    openShichenModal: (...a) => ensure().then((r) => r?.openShichenModal?.(...a))
  };
}

gsap.registerPlugin(ScrollTrigger);
bindFullscreen();

/* ============================================================================
   1. IMMEDIATE 60FPS PRELOADER SHELL & TIME-SLICED 3D BOOT PIPELINE
   ============================================================================ */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.getElementById('gl-stage');
const enterBtn = document.getElementById('enterBtn');
const enterMutedBtn = document.getElementById('enterMutedBtn');
const heroVeilEl = document.getElementById('heroVeil');
const entryMistVeilEl = document.getElementById('entryMistVeil');
const portalFlashVeilEl = document.getElementById('portalFlashVeil');
const odoNumEl = document.getElementById('odoNum');
const odoFillEl = document.getElementById('odoFill');
const odoTagEl = document.getElementById('odoTag');
const loadNote = document.getElementById('loadNote');
const replayIntroBtn = document.getElementById('replayIntroBtn');
const earlyRouteBtn = document.getElementById('routeBtn');

const FOG_ACT1 = new THREE.Color(0xc4d4e0);      // 卯时晓雾 · 微暖天青岚
const FOG_ACT2 = new THREE.Color(0xcadbe7);      // 辰时晴岚 · 宣纸清天光
const FOG_ACT3 = new THREE.Color(0xa6bccd);      // 巳时南岩 · 深邃青黛崖岚
const FOG_MIST_GATE = new THREE.Color(0xe6d4ba); // 三天门暖金流云微曦
const FOG_ACT4 = new THREE.Color(0xe4cca8);      // 金顶破晓晨霞（克制不过曝）

const state = {
  entered: false,
  targetP: 0.0,
  currentP: 0.0,
  prevP: 0.0,
  inspecting: null,
  beamsExploded: false,
  beamsExplodeVal: 0.0,
  portalZooming: false,
  portalProgress: 0.0,
  interludeActive: false,
  glPaused: false,
  epiloguePaused: false,
  inEpilogue: false,
  preferredSound: true,
  revealed3DForRun: false,
  audioOn: false,
  hoveredObj: null,
  bgVisible: false,
  lastKnownAlt: 180,
  wheelExitGuard: 0, sealCharge: 0, sealChargeCur: 0,
  simTime: 0,
  dwellByWindow: Object.create(null),
  dwellByStage: Object.create(null),
  unlockedWonders: [],
  mouseNdc: new THREE.Vector2(0, 0),
  mouseSmooth: new THREE.Vector2(0, 0),
  cursorWorld: new THREE.Vector3(999, 0, 999),
  camCurPos: new THREE.Vector3(0, 1.42, 5.4),
  camCurLook: new THREE.Vector3(0.0, 1.72, -26.0)
};

let pageDisposed = false;
let assetsReady = false;
let preloadTimedOut = false;
let rawLoadProgress = 0.0;
let heroReady = false;
let pass1Preloaded = false;
let interlude = null;
let pendingRouteJump = false;
let mainLoopStarted = false;
let preloaderRafId = 0;
let preloaderLastTs = 0;

if (earlyRouteBtn) {
  earlyRouteBtn.addEventListener('click', () => {
    if (!scrollCtrl) pendingRouteJump = true;
  });
}

const isSummitHeroReady = () => Boolean(acts34?.summitGoldenHall?.has3D?.());

function triggerSilentPreloadAndCompile() {
  if (!pass1Preloaded && interlude) { pass1Preloaded = true; interlude.preloadPass1(); }
  if (!postHeroPreloaded && heroReady && renderer && scene && !pageDisposed && !sunriseHdriTimer) {
    postHeroPreloaded = true;
    sunriseHdriTimer = setTimeout(() => {
      sunriseHdriTimer = 0;
      if (pageDisposed) return;
      ensureDawnHdri(); envSystem?.ensureDistantPeakPhotos?.(2); zixiaoDiorama?.ensurePreloaded?.();
      if (!isMobile && (!state.entered || state.interludeActive)) { ensureSunriseHdri(); acts34?.ensureAssetsForProgress?.(0.35); }
    }, 600);
  }
}

const preloader = createStagedPreloader({
  odoNumEl,
  odoFillEl,
  odoTagEl,
  loadNoteEl: loadNote,
  enterBtn,
  enterMutedBtn,
  heroVeilEl,
  entryMistVeilEl,
  prefersReduced,
  onComplete: () => {
    heroReady = true;
    assetsReady = true;
    rawLoadProgress = 1.0;
    triggerSilentPreloadAndCompile();
  }
});

function completeHeroPreloader() { preloader.completeNow(); }
function stopPreloaderRaf() { if (preloaderRafId) { cancelAnimationFrame(preloaderRafId); preloaderRafId = 0; } }

function preloaderRafTick(now) {
  if (pageDisposed || mainLoopStarted) {
    preloaderRafId = 0;
    return;
  }
  const dt = preloaderLastTs > 0 ? Math.min(0.05, Math.max(0.001, (now - preloaderLastTs) * 0.001)) : 0.016;
  preloaderLastTs = now;
  if (!document.hidden) {
    state.simTime += dt;
    preloader.tick(dt);
    if (hud) hud.updateBaguaCursor(dt);
  }
  preloaderRafId = requestAnimationFrame(preloaderRafTick);
}
if (typeof requestAnimationFrame === 'function') {
  preloaderRafId = requestAnimationFrame(preloaderRafTick);
}

const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
const adaptiveQuality = createAdaptiveQualityController({ isMobile, maxDpr });
let curDpr = maxDpr, renderer = null, scene = null, camera = null, pmremGen = null;
let envFallbackRt = null, envDawnRt = null, envSunriseRt = null;
let envFallbackTex = null, envDawnTex = null, envSunriseTex = null, activeEnvKey = 'fallback';
let dawnHdriRequested = false, dawnHdriReady = false, sunriseHdriRequested = false, sunriseHdriReady = false, postHeroPreloaded = false, iblGen = 0;
let sunriseHdriTimer = 0, assetsFallbackTimer = 0, preloadTimeoutTimer = 0;
let hdrLoader = null, loadMgr = null, texLoader = null, deferredTexLoader = null, maxAniso = 4;

const raycaster = new THREE.Raycaster();
const timer = new THREE.Timer();
timer.connect(document);
const samplePosTmp = new THREE.Vector3();
const sampleLookTmp = new THREE.Vector3();
const sampleRoute = (p) => sampleRoutePure(p, THREE, samplePosTmp, sampleLookTmp);

let materials = null;
let bluestoneMaps = null, tileMaps = null, taijiArrayTex = null;
let curSunDir = null, curSunColor = null, archMats = null;
let hemiLight = null, dirLight = null, artifactSpot = null, skyDomeMat = null, skyDome = null;
let mirrorWater = null, mirrorTerrace1 = null, mirrorTerraces = null;
let getActiveTerraceIdx = null, getActiveMirrorByIdx = null, setActiveTerrace = null, triggerRipple = null, updateWaterClickRings = null;
let archSystem = null, floatingSteps = null, underCloudMat = null, cascadeMat = null, archPortalMat = null, archPortalMesh = null, skylightCloudMat = null, sunbeamMat = null;
let envSystem = null, mountainRingEntries = null, mountainMats = null, moteMat = null, cloudSheets = null, update3DLightCurtainsInner = null, updateFloatingLeaves = null;
let winBeams = null, interactables = null, windowEntries = null, artifactGroup = null, updateWindowsAndBeams = null;
let zixiaoDiorama = null;
let acts34 = null;
let cloudIp = null;
let postFx = null, cinePass = null, renderOne3DFrame = () => {};
let audioAdapter = null, updateEpilogueAudio = () => {}, syncAudioStemsForProgress = () => {}, initAudio = () => {}, playWaterDropChime = () => {}, syncAudioUI = () => {}, toggleAudio = () => {};
let hudRef = null, hud = null;
let gateLayer = null, gateArchWrap = null, gatePeaks = null, gateCloudBand = null;
let updateStageUI = null, updateFloatingArtworkLabels = null, updateBaguaCursor = null, trackDwell = null;
let scrollCtrl = null, epilogue = null, syncEpilogueScrollState = null;

function loadTex(url, srgb = true, rx = 1, ry = 1) {
  const t = (heroReady ? deferredTexLoader : texLoader).load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (rx !== 1 || ry !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}

function ensureEnvironmentIbl() {
  if (pageDisposed || !renderer || !scene || envFallbackTex) return;
  pmremGen = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  envFallbackRt = pmremGen.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  envFallbackTex = envFallbackRt.texture;
  if (activeEnvKey === 'fallback') scene.environment = envFallbackTex;
}

function ensureDawnHdri() {
  if (dawnHdriRequested || pageDisposed || !hdrLoader || !renderer) return;
  ensureEnvironmentIbl();
  if (!pmremGen) return;
  dawnHdriRequested = true;
  pmremGen.compileEquirectangularShader(); const g = iblGen;
  hdrLoader.load('/pbr/kiara_1_dawn_1k.hdr', (hdr) => {
    dawnHdriReady = true;
    if (pageDisposed || !pmremGen || g !== iblGen) { hdr.dispose(); return; }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    envDawnRt = pmremGen.fromEquirectangular(hdr);
    envDawnTex = envDawnRt.texture;
    hdr.dispose();
    if (activeEnvKey === 'fallback' && scene) { scene.environment = envDawnTex; scene.environmentRotation.y = 0.0; activeEnvKey = 'dawn'; }
  }, undefined, () => { dawnHdriReady = true; });
}

function ensureSunriseHdri() {
  if (sunriseHdriRequested || pageDisposed || !hdrLoader || !renderer) return;
  ensureEnvironmentIbl();
  if (!pmremGen) return;
  sunriseHdriRequested = true;
  pmremGen.compileEquirectangularShader(); const g = iblGen;
  hdrLoader.load('/pbr/spruit_sunrise_1k.hdr', (hdr) => {
    sunriseHdriReady = true;
    if (pageDisposed || !pmremGen || g !== iblGen) { hdr.dispose(); return; }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    envSunriseRt = pmremGen.fromEquirectangular(hdr);
    envSunriseTex = envSunriseRt.texture;
    hdr.dispose();
  }, undefined, () => { sunriseHdriReady = true; });
}

function rebuildIblAfterContextRestore() {
  iblGen += 1; const wantDawn = dawnHdriRequested, wantSunrise = sunriseHdriRequested;
  envFallbackRt?.dispose?.(); envDawnRt?.dispose?.(); envSunriseRt?.dispose?.(); pmremGen?.dispose?.();
  pmremGen = envFallbackRt = envDawnRt = envSunriseRt = envFallbackTex = envDawnTex = envSunriseTex = null;
  dawnHdriRequested = dawnHdriReady = sunriseHdriRequested = sunriseHdriReady = false; activeEnvKey = 'fallback'; if (scene) scene.environmentRotation.y = 0.0;
  ensureEnvironmentIbl();
  if (wantDawn) ensureDawnHdri();
  if (wantSunrise) ensureSunriseHdri();
}

function update3DLightCurtains(t, dt) {
  if (!update3DLightCurtainsInner) return;
  update3DLightCurtainsInner({
    t, dt,
    gateActive: Boolean(state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting),
    camera, raycaster,
    mouseNdc: state.mouseNdc,
    mouseSmooth: state.mouseSmooth,
    archPortalMat, archPortalMesh, state
  });
}

let lastChimeTerrace = 0;
let acts34Primed = false;

/* ============================================================================
   6. MAIN ANIMATION LOOP & STAGED BOOT ORCHESTRATION
   ============================================================================ */
let lastWakeTs = -10;
let lastCascadeRipple = 0;
let focusMixGlobal = 0.0;
const curFog = new THREE.Color();
const curWaterTint = new THREE.Color();
const desiredPosTmp = new THREE.Vector3();
const desiredLookTmp = new THREE.Vector3();
const tintAct1 = new THREE.Color(0x5c798c);
const tintAct2 = new THREE.Color(0x6e8fa3);
const tintAct3 = new THREE.Color(0x4b6374);
const tintAct4 = new THREE.Color(0x988164);

window.addEventListener('resize', () => {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postFx?.resize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});

function mainAnimationTick() {
  if (document.hidden || pageDisposed) return;
  timer.update();
  const rawDt = Math.min(0.5, timer.getDelta());
  const dt = Math.min(0.05, rawDt);
  state.simTime += dt;
  const t = state.simTime;

  if (!heroReady) preloader.tick(dt);
  updateBaguaCursor?.(dt);
  if (!heroReady) return;
  syncEpilogueScrollState?.();

  if (state.glPaused || state.epiloguePaused || (epilogue && epilogue.getState().modalOpen)) return;

  state.mouseSmooth.lerp(state.mouseNdc, prefersReduced ? 1 : Math.min(1, dt * 4.5));
  if (gateLayer && !gateLayer.classList.contains('is-revealed')) gateLayer.classList.add('is-revealed');
  if (gateLayer && (state.entered || state.interludeActive) && !gateLayer.hidden) gateLayer.hidden = true;
  if (state.entered || state.interludeActive) curDpr = adaptiveQuality.sampleFrame(rawDt);

  const aerial = (!state.entered || state.interludeActive)
    ? interlude?.sample3D?.({ t, dt, active: state.interludeActive, preEntry: !state.entered && !state.interludeActive, aspect: camera.aspect, mouse: state.mouseSmooth, prefersReduced })
    : null;
  let vel = 0;
  let curAlt = aerial ? aerial.alt : 180;

  if (aerial) {
    camera.position.copy(aerial.pos);
    camera.lookAt(aerial.look);
    if (aerial.roll) camera.rotateZ(aerial.roll);
    camera.updateMatrixWorld();
    if (Math.abs(camera.fov - aerial.fov) > 0.02) {
      camera.fov = prefersReduced ? aerial.fov : camera.fov + (aerial.fov - camera.fov) * Math.min(1, dt * 5.0);
      camera.updateProjectionMatrix();
    }
    if (aerial.landingRipple) triggerRipple(mirrorTerrace1, 0.0, -3.5, 0.72, t);
  } else {
    // 1. Measured temple-stroll scroll inertia across terraces & all 3 stairways
    if (prefersReduced) {
      state.currentP = state.targetP;
    } else {
      const onStair1 = THREE.MathUtils.smoothstep(state.currentP, 0.29, 0.34) * (1.0 - THREE.MathUtils.smoothstep(state.currentP, 0.37, 0.41));
      const onStair2 = THREE.MathUtils.smoothstep(state.currentP, 0.53, 0.57) * (1.0 - THREE.MathUtils.smoothstep(state.currentP, 0.60, 0.63));
      const onStair3 = THREE.MathUtils.smoothstep(state.currentP, 0.72, 0.76) * (1.0 - THREE.MathUtils.smoothstep(state.currentP, 0.80, 0.83));
      const dampRate = THREE.MathUtils.lerp(2.8, 2.1, Math.max(onStair1, onStair2, onStair3));
      state.currentP += (state.targetP - state.currentP) * (1.0 - Math.exp(-dampRate * dt));
    }
    vel = prefersReduced ? 0 : Math.abs(state.currentP - state.prevP) / Math.max(dt, 0.001);
    state.prevP = state.currentP;

    // 3. Camera spline pose & FOV bloom
    const sample = sampleRoute(state.currentP);
    curAlt = sample.alt;
    updateStageUI(state.currentP, sample.alt);

    const desiredPos = state.inspecting ? desiredPosTmp.copy(state.inspecting.camPos) : desiredPosTmp.copy(sample.pos);
    const desiredLook = state.inspecting ? desiredLookTmp.copy(state.inspecting.lookPos) : desiredLookTmp.copy(sample.look);
    if (state.inspecting?.orbitCenter && !prefersReduced) {
      const oa = Math.sin((t - (state.inspecting.orbitT0 || 0)) * 0.24) * (state.inspecting.orbitAmp || 0.28);
      desiredPos.set(state.inspecting.orbitCenter.x + Math.sin(oa) * state.inspecting.orbitRadius, state.inspecting.orbitY, state.inspecting.orbitCenter.z + Math.cos(oa) * state.inspecting.orbitRadius);
    }
    if (!state.inspecting && !prefersReduced) {
      desiredPos.x += state.mouseSmooth.x * 0.14;
      desiredPos.y += state.mouseSmooth.y * 0.10 + Math.sin(t * 0.9) * 0.016;
      desiredLook.x += state.mouseSmooth.x * 0.36;
      desiredLook.y += state.mouseSmooth.y * 0.28;
    }
    if (prefersReduced) {
      state.camCurPos.copy(desiredPos);
      state.camCurLook.copy(desiredLook);
    } else {
      const camTight = state.inspecting ? 5.0 : 5.6;
      state.camCurPos.lerp(desiredPos, 1.0 - Math.exp(-camTight * dt));
      state.camCurLook.lerp(desiredLook, 1.0 - Math.exp(-camTight * dt));
    }
    camera.position.copy(state.camCurPos);
    camera.lookAt(state.camCurLook);
    camera.updateMatrixWorld();

    state.sealChargeCur = prefersReduced ? (state.sealCharge || 0) : THREE.MathUtils.damp(state.sealChargeCur, state.sealCharge || 0, 7.5, dt);
    const cliffFovBoost = THREE.MathUtils.smoothstep(state.currentP, 0.54, 0.64) * (1.0 - THREE.MathUtils.smoothstep(state.currentP, 0.73, 0.80)) * 2.4;
    const summitFovBoost = THREE.MathUtils.smoothstep(state.currentP, 0.80, 0.92) * 5.8 - state.sealChargeCur * 2.6;
    const targetFov = state.inspecting ? 38.0 : (44.5 + cliffFovBoost + summitFovBoost + Math.min(vel * 6.5, 2.0));
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = prefersReduced ? targetFov : camera.fov + (targetFov - camera.fov) * Math.min(1, dt * 4.2);
      camera.updateProjectionMatrix();
    }
  }

  update3DLightCurtains(t, dt);
  if (!aerial) updateFloatingArtworkLabels();

  // 4. Multi-Reflector handoff, mountain rings & water wake ripples
  const activeTIdx = getActiveTerraceIdx(camera.position.z);
  setActiveTerrace(activeTIdx, camera.position.z);
  const activeMirrorNow = getActiveMirrorByIdx(activeTIdx);

  skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.88);
  for (const mr of mountainRingEntries) {
    mr.mesh.position.z = mr.baseZ + camera.position.z * mr.parallaxZ;
    mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
  }

  const onMirrorPool =
    (activeTIdx === 1 && camera.position.z > -49) ||
    (activeTIdx === 2 && camera.position.z < -67.5 && camera.position.z > -81.1) ||
    (activeTIdx === 3 && camera.position.z < -122 && camera.position.z > -161.5) ||
    (activeTIdx === 4 && camera.position.z < -185);
  if (vel > 0.010 && t - lastWakeTs > 0.42 && onMirrorPool) {
    triggerRipple(activeMirrorNow, camera.position.x, camera.position.z - 2.4, 0.42, t);
    lastWakeTs = t;
  }
  if (activeTIdx === 1 && t - lastCascadeRipple > 0.65) {
    triggerRipple(mirrorTerrace1, -3.9, STAIR_Z0 + 0.6, 0.46, t);
    triggerRipple(mirrorTerrace1, 3.9, STAIR_Z0 + 0.6, 0.46, t);
    lastCascadeRipple = t;
  }

  // 5. 5-Act Atmospheric Progression, Sun, Dynamic Shadow Frustum & Dual HDRI Swap
  const targetAtmoP = aerial ? aerial.atmoP : ((state.inspecting && typeof state.inspecting.viewP === 'number') ? state.inspecting.viewP : state.currentP);
  state.atmoP = typeof state.atmoP === 'number' ? state.atmoP + (targetAtmoP - state.atmoP) * (1.0 - Math.exp(-(aerial ? 7.5 : 5.5) * dt)) : targetAtmoP;
  const morningMix = THREE.MathUtils.smoothstep(state.atmoP, 0.34, 0.48);
  const nanyanEnter = THREE.MathUtils.smoothstep(state.atmoP, 0.54, 0.64);
  const summitMix = THREE.MathUtils.smoothstep(state.atmoP, 0.735, 0.875);
  const nanyanMix = nanyanEnter * (1.0 - summitMix);
  const mistGateMix = Math.exp(-Math.pow((state.atmoP - 0.768) / 0.046, 2));

  curFog.copy(FOG_ACT1).lerp(FOG_ACT2, morningMix);
  curFog.lerp(FOG_ACT3, nanyanEnter);
  curFog.lerp(FOG_ACT4, summitMix);
  curFog.lerp(FOG_MIST_GATE, mistGateMix * 0.72);

  let baseDensity = THREE.MathUtils.lerp(0.0044, 0.0036, morningMix);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0042, nanyanEnter);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0024, summitMix);
  const finalDensity = THREE.MathUtils.lerp(baseDensity, 0.0112, mistGateMix);

  scene.background.copy(curFog);
  scene.fog.color.copy(curFog);
  scene.fog.density = finalDensity;

  curWaterTint.copy(tintAct1).lerp(tintAct2, morningMix);
  curWaterTint.lerp(tintAct3, nanyanEnter);
  curWaterTint.lerp(tintAct4, summitMix);

  for (const m of mirrorTerraces) {
    if (!m.refl.visible) continue;
    const u = m.refl.material.uniforms;
    u.uTime.value = t;
    u.uFogColor.value.copy(curFog);
    u.uFogDensity.value = finalDensity;
    u.uWaterTint.value.copy(curWaterTint);
    u.uCursorWorld.value.copy(state.cursorWorld);
    u.uMorningMix.value = Math.max(morningMix, summitMix);
  }

  const sunX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.64, -0.44, morningMix), -0.32, summitMix);
  const sunY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.50, 0.74, morningMix), 0.44, summitMix);
  const sunZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.36, 0.28, morningMix), -0.82, summitMix);
  curSunDir.set(sunX, sunY, sunZ).normalize();
  curSunColor.setRGB(
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.12, 1.04, morningMix), 1.20, summitMix),
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.95, 0.98, morningMix), 0.94, summitMix),
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.76, 0.88, morningMix), 0.64, summitMix)
  );
  dirLight.color.setRGB(
    THREE.MathUtils.lerp(1.0, 1.0, summitMix),
    THREE.MathUtils.lerp(0.94, 0.85, summitMix),
    THREE.MathUtils.lerp(0.82, 0.62, summitMix)
  );
  dirLight.intensity = THREE.MathUtils.lerp(2.22, 2.42, Math.max(morningMix * 0.45, summitMix));
  hemiLight.intensity = THREE.MathUtils.lerp(1.06, 1.28, Math.max(morningMix * 0.55, summitMix));
  if (artifactSpot) artifactSpot.intensity = camera.position.z > -64.0 ? 24.0 : 0.0;
  envSystem.setTaijiInspectFade?.((state.inspecting?.kind || state.inspecting) === 'taiji_master' ? 1 : 0, dt);

  const sSnap = 0.25;
  const stx = Math.round(camera.position.x / sSnap) * sSnap;
  const sty = Math.round(camera.position.y / sSnap) * sSnap;
  const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
  dirLight.target.position.set(stx, sty, stz);
  dirLight.position.set(stx + curSunDir.x * 36.0, sty + curSunDir.y * 36.0, stz + curSunDir.z * 36.0);

  if (!dawnHdriRequested && heroReady) {
    ensureDawnHdri();
    envSystem.ensureDistantPeakPhotos?.(1);
    winBeams.ensureAct1Ready?.();
  }
  if (heroReady && (state.currentP >= 0.14 || state.targetP >= 0.14 || state.atmoP >= 0.14)) {
    envSystem.ensureDistantPeakPhotos?.(2);
  }
  if (!aerial && state.entered && state.audioOn) {
    syncAudioStemsForProgress(Math.max(state.currentP || 0, state.targetP || 0, state.atmoP || 0), state.inEpilogue);
  }
  if (!sunriseHdriRequested && heroReady && (state.currentP >= 0.38 || state.targetP >= 0.38 || state.atmoP >= 0.38)) ensureSunriseHdri();
  if (state.entered && (state.currentP >= 0.58 || state.targetP >= 0.58)) epilogue?.ensureLoaded?.();
  if (summitMix >= 0.16 && envSunriseTex && activeEnvKey !== 'sunrise') {
    scene.environment = envSunriseTex; scene.environmentRotation.y = 2.38; activeEnvKey = 'sunrise';
  } else if (summitMix < 0.11 && envDawnTex && activeEnvKey !== 'dawn') {
    scene.environment = envDawnTex; scene.environmentRotation.y = 0.0; activeEnvKey = 'dawn';
  }
  scene.environmentIntensity = THREE.MathUtils.lerp(0.84, 1.18, summitMix) * (1.0 - 0.18 * mistGateMix);

  for (const am of archMats) {
    am.uniforms.uFogColor.value.copy(curFog);
    am.uniforms.uFogDensity.value = finalDensity;
    am.uniforms.uMorningMix.value = morningMix;
    am.uniforms.uDawnMix.value = summitMix;
    am.uniforms.uSunDir.value.copy(curSunDir);
    am.uniforms.uSunColor.value.copy(curSunColor);
    if (am.uniforms.uCloudTime) am.uniforms.uCloudTime.value = t;
  }
  cascadeMat.uniforms.uTime.value = t;
  underCloudMat.uniforms.uTime.value = t;
  for (const mm of mountainMats) {
    mm.uniforms.uTime.value = t;
    mm.uniforms.uFogColor.value.copy(curFog);
    mm.uniforms.uMorningMix.value = morningMix;
    if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = summitMix;
  }
  skylightCloudMat.uniforms.uTime.value = t;
  skylightCloudMat.uniforms.uMorningMix.value = morningMix;
  sunbeamMat.uniforms.uTime.value = t;
  sunbeamMat.uniforms.uMorningMix.value = Math.max(morningMix, summitMix);
  moteMat.uniforms.uTime.value = t;
  moteMat.uniforms.uMorningMix.value = Math.max(morningMix, summitMix);
  moteMat.uniforms.uPixelRatio.value = curDpr;
  skyDomeMat.uniforms.uTime.value = t;
  skyDomeMat.uniforms.uMorningMix.value = morningMix;
  skyDomeMat.uniforms.uDawnMix.value = summitMix;
  for (const cs of cloudSheets) {
    cs.mat.uniforms.uTime.value = t;
    cs.mat.uniforms.uMorningMix.value = morningMix;
    cs.mesh.position.x = cs.baseX + Math.sin(t * 0.14 + cs.ph) * 2.0;
  }

  if (acts34) {
    acts34.ensureAssetsForProgress?.(state.atmoP);
    const inspKind = state.inspecting?.kind;
    if (!acts34Primed || acts34.group.visible || camera.position.z < -56.0 || inspKind === 'dragon' || inspKind === 'golden_hall') {
      acts34Primed = true;
      acts34.update(t, dt, camera.position, { nanyanMix, mistGateMix, summitMix, currentP: state.atmoP, inspectKind: inspKind || null });
      acts34.setFog?.(curFog, finalDensity);
    }
  }
  if (zixiaoDiorama) {
    zixiaoDiorama.update({
      t, dt, camera, curFog, curFogDensity: finalDensity, state
    });
  }
  cloudIp.update({
    t, dt,
    gateActive: Boolean(state.entered && !state.interludeActive && !state.portalZooming && !state.inEpilogue),
    camera, raycaster,
    mouseNdc: state.mouseNdc,
    currentP: state.atmoP,
    summitMix,
    curFog,
    inspectKind: state.inspecting ? state.inspecting.kind : null
  });

  updateFloatingLeaves({ t, dt, activeTIdx, cursorWorld: state.cursorWorld, camera, vel });

  for (const fs of floatingSteps) {
    fs.grp.position.y = fs.baseY + Math.sin(t * 1.05 + fs.phase) * 0.028;
  }

  updateWaterClickRings(t, camera, curDpr);

  focusMixGlobal = THREE.MathUtils.damp(focusMixGlobal, state.inspecting ? 1.0 : 0.0, 4.5, dt);
  updateWindowsAndBeams({ t, dt, camera, raycaster, curFog, curFogDensity: finalDensity, state });

  // Silent personal dwell tracker across all windows + 6 3D architectural/IP landmarks
  if (!aerial) trackDwell(dt, vel);

  if (epilogue) {
    const over = (window.scrollY || window.pageYOffset || 0) - scrollCtrl.getTrackMaxScroll();
    epilogue.setSummitTriggerVisible(
      over <= 0 && state.entered && state.currentP >= 0.84 && state.currentP < 0.992 && !state.inspecting && !state.interludeActive && !state.inEpilogue
    );
  }

  if (!aerial && state.audioOn && !state.inEpilogue) {
    try {
      const hallIn = THREE.MathUtils.smoothstep(-camera.position.z, 93.8, 95.8) * (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 102.6, 104.6));
      wudangAudio.updateScene3DMix({
        currentP: state.atmoP,
        altitudeM: curAlt,
        morningMix,
        nanyanEnter,
        nanyanMix,
        mistGateMix,
        summitMix,
        hallInteriorMix: hallIn,
        elapsedSec: t
      });
    } catch (_) {}

    if (morningMix > 0.52 && lastChimeTerrace < 1) {
      lastChimeTerrace = 1;
      wudangAudio.playZixiaoRevealChord?.();
    } else if (summitMix > 0.46 && lastChimeTerrace < 2) {
      lastChimeTerrace = 2;
      wudangAudio.playSummitCloudBreakClimax?.();
    } else if (state.atmoP < 0.20) {
      lastChimeTerrace = 0;
    } else if (state.atmoP < 0.62 && lastChimeTerrace >= 2) {
      lastChimeTerrace = 1;
    }
  }

  if (cinePass) {
    const gateMist = Math.exp(-Math.pow((state.atmoP - 0.09) / 0.045, 2)) * 0.45;
    const stairMist = Math.exp(-Math.pow((state.atmoP - 0.35) / 0.05, 2)) * 0.30;
    const heavenMist = mistGateMix * 0.24;
    const focusBreath = Math.sin(Math.PI * THREE.MathUtils.clamp(focusMixGlobal, 0, 1)) * 0.24;
    cinePass.uniforms.uTime.value = t;
    cinePass.uniforms.uPortalMist.value = Math.max(gateMist, stairMist, heavenMist, focusBreath, state.sealChargeCur * 0.44, aerial ? (aerial.mistBoost || 0) : 0);
    cinePass.uniforms.uInspectVig.value = Math.max(focusMixGlobal, state.sealChargeCur * 0.36);
  }
  renderOne3DFrame();
}

function handoffToMainLoop() {
  if (mainLoopStarted || pageDisposed || !renderer) return;
  mainLoopStarted = true;
  stopPreloaderRaf();
  timer.reset?.();
  renderer.setAnimationLoop(mainAnimationTick);
}

async function bootOpeningExperience() {
  // Yield first so browser commits 00% ceremonial preloader frame before WebGL2 init
  await yieldToPaint(1);
  if (pageDisposed) return;

  // Step 1: Lightweight WebGL2 renderer, scene, camera & loaders (defer heavy PMREM bake until entry!)
  preloader.setPhase('build', 0.14, '山岚渐起，正在启幕玄岳云台……');
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (_) {
    stopPreloaderRaf();
    document.body.classList.remove('locked');
    document.body.classList.add('in-epilogue');
    const epiEl = document.getElementById('epilogueSection'); if (epiEl) epiEl.inert = false;
    ['heroVeil', 'entryMistVeil', 'gateLayer', 'openingTrack'].forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    loadEpilogueMod().then((m) => m.initV7Epilogue({ onReturnTo3D: () => {}, onReturnToGate: () => {} })).catch(() => {});
    return;
  }
  renderer.setPixelRatio(curDpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  stageEl.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state.glPaused = true; }, false);
  renderer.domElement.addEventListener('webglcontextrestored', () => { rebuildIblAfterContextRestore(); if (!state.interludeActive) state.glPaused = false; }, false);

  scene = new THREE.Scene();
  scene.background = FOG_ACT1.clone();
  scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);
  scene.environmentIntensity = 0.78;

  camera = new THREE.PerspectiveCamera(44.5, window.innerWidth / window.innerHeight, 0.15, 420);
  camera.position.set(0, 1.42, 5.4);
  camera.lookAt(0.0, 1.72, -26.0);
  hdrLoader = new HDRLoader();

  loadMgr = new THREE.LoadingManager(
    () => {
      rawLoadProgress = 1.0;
      assetsReady = true;
      preloader.setPhase('assets', 1.0);
      triggerSilentPreloadAndCompile();
    },
    (_u, l, t) => {
      if (t > 0) rawLoadProgress = Math.max(rawLoadProgress, l / t);
      preloader.setPhase('assets', rawLoadProgress, `正在铺展武当古图与云台实景（${l} / ${t}）……`);
    }
  );
  texLoader = new THREE.TextureLoader(loadMgr);
  deferredTexLoader = new THREE.TextureLoader();
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await yieldToPaint(1);
  if (pageDisposed) return;

  // Step 2: Materials & procedural bluestone / Ming glazed tile maps
  preloader.setPhase('build', 0.30, '正在凝塑青石丹墙与琉璃瓦韵……');
  materials = createOpeningMaterials({ scene, loadTex, fogAct1: FOG_ACT1, maxAniso, isMobile });
  ({
    bluestoneMaps, tileMaps, taijiArrayTex,
    curSunDir, curSunColor, archMats,
    hemiLight, dirLight, artifactSpot, skyDomeMat, skyDome
  } = materials);
  const {
    redWallMat, slateWallMat, basaltWallMat, stoneMat,
    copingMat, glazedTileMat, glazedEaveMats, bronzeMat, timberMat,
    cloudPuffTexs, cloudSeaRealTex, makeMingCurvedEaveGeo, addCurvedArchRoof
  } = materials;
  await yieldToPaint(2);
  if (pageDisposed) return;

  // Step 3: Mirror water system & Terrace 1-2 architecture
  preloader.setPhase('build', 0.46, '正在铺展玄岳门叠水天镜……');
  mirrorWater = createMirrorWaterSystem({
    scene, loadTex, isMobile, fogAct1: FOG_ACT1, curDpr, taijiArrayTex, state,
    getFloatingLeaves: () => (envSystem ? envSystem.floatingLeaves : []),
    playWaterDropChime: (wx, wz) => playWaterDropChime(wx, wz)
  });
  ({
    mirrorTerrace1, mirrorTerraces,
    getActiveTerraceIdx, getActiveMirrorByIdx, setActiveTerrace,
    triggerRipple, updateWaterClickRings
  } = mirrorWater);
  archSystem = buildTerrace12Architecture({ scene, fogAct1: FOG_ACT1, materials });
  ({
    floatingSteps, underCloudMat,
    cascadeMat, archPortalMat, archPortalMesh,
    skylightCloudMat, sunbeamMat
  } = archSystem);
  await yieldToPaint(2);
  if (pageDisposed) return;

  // Step 4: Mountain environment & Act 1 gallery windows / Twelve Beams
  preloader.setPhase('build', 0.62, '正在铺开群峰云岚与古建画窗……');
  envSystem = buildMountainEnvironment({ scene, fogAct1: FOG_ACT1, cloudPuffTexs, maxAniso, isMobile, curDpr, loadTex });
  ({
    mountainRingEntries, mountainMats, moteMat, cloudSheets,
    update3DLightCurtains: update3DLightCurtainsInner,
    updateFloatingLeaves
  } = envSystem);
  winBeams = buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1: FOG_ACT1, materials, deferBeams: true });
  ({ interactables, windowEntries, artifactGroup, updateWindowsAndBeams } = winBeams);
  await yieldToPaint(2);
  if (pageDisposed) return;

  // Step 5: Act 2 Zixiao Royal Plaza diorama
  preloader.setPhase('build', 0.76, '正在筑起紫霄宫重檐崇台……');
  zixiaoDiorama = buildZixiaoRoyalPlaza({ scene, loadTex, fogAct1: FOG_ACT1, materials, interactables });
  await yieldToPaint(2);
  if (pageDisposed) return;

  // Step 6: Acts 3-4 sanctuaries & cloud-sea IP apparitions
  preloader.setPhase('build', 0.90, '正在勾勒南岩绝壁与天柱金顶……');
  acts34 = buildActs3And4({
    THREE,
    scene,
    materials: {
      redWallMat, slateWallMat, basaltWallMat, stoneMat, copingMat,
      bronzeMat, timberMat, glazedTileMat, glazedEaveMats, bluestoneMaps,
      fogColor: FOG_ACT1
    },
    helpers: { makeMingCurvedEaveGeo, addCurvedArchRoof },
    loadTex,
    skyAssets: { cloudPuffTexs, cloudSeaRealTex },
    TERRACE2_Y, TERRACE3_Y, TERRACE4_Y,
    interactables,
    windowMeta: WINDOWS,
    onPlayFoley: (type, opts = {}) => {
      if (!state.audioOn) return;
      if (type === 'crane_call') wudangAudio.playCraneCall?.(opts);
    }
  });
  cloudIp = buildCloudIpApparitions({
    scene,
    archPortalMat,
    archPortalMesh,
    interactables,
    fogAct1: FOG_ACT1,
    loadMgr,
    maxAniso,
    isMobile,
    onUnlockWonder: (id) => {
      if (!state.unlockedWonders.includes(id)) {
        state.unlockedWonders.push(id);
        if (hudRef && typeof hudRef.showWonderToast === 'function') hudRef.showWonderToast(id);
        if (state.audioOn && !state.inspecting) {
          wudangAudio.playDaoistQing({ gain: 0.24, rate: id === 'feishu_nanyan' ? PENTATONIC_RATES.QING_C5 : PENTATONIC_RATES.QING_G4, pan: 0 });
          if (id === 'taiji_cloud' || id === 'feishu_nanyan') wudangAudio.playSilkWindSwish?.({ pan: 0, intensity: 0.55 });
        }
      }
    },
    onPlayFoley: (type, opts = {}) => {
      if (!state.audioOn) return;
      if (type === 'silk_wind' || type === 'feishu_whoosh') wudangAudio.playSilkWindSwish(opts);
      else if (type === 'feishu_chirp') wudangAudio.playFeishuChirp?.(opts);
      else if (type === 'xuanwu_breath') wudangAudio.playCelestialSubBreath(opts);
    }
  });
  await yieldToPaint(1);
  if (pageDisposed) return;

  // Step 7: PostFX, audio adapter, HUD & scroll/portal controller (kicks off Ch1 interlude preload)
  preloader.setPhase('build', 1.0);
  postFx = createOpeningPostFx({ renderer, scene, camera, isMobile, curDpr });
  adaptiveQuality.attachTargets({ renderer, postFx, mirrorWater });
  curDpr = adaptiveQuality.getCurDpr();
  cinePass = postFx.cinePass;
  renderOne3DFrame = () => {
    ensureEnvironmentIbl();
    postFx.renderOne3DFrame();
  };
  audioAdapter = createOpeningAudioAdapter({ wudangAudio, state, camera, getInterlude: () => interlude });
  ({ updateEpilogueAudio, syncAudioStemsForProgress, initAudio, playWaterDropChime, syncAudioUI, toggleAudio } = audioAdapter);
  hud = createOpeningHudAndInspect({
    THREE, camera, renderer, acts34, zixiaoDiorama, cloudIp, artifactGroup, windowEntries,
    interactables, raycaster, mirrorWater, wudangAudio, state,
    getScrollCtrl: () => scrollCtrl
  });
  hudRef = hud;
  ({
    gateLayer, gateArchWrap, gatePeaks, gateCloudBand,
    updateStageUI, updateFloatingArtworkLabels, updateBaguaCursor, trackDwell
  } = hud);
  scrollCtrl = createScrollAndPortalController({
    THREE, gsap, ScrollTrigger, camera, renderer, stageEl, prefersReduced,
    heroVeilEl, entryMistVeilEl, portalFlashVeilEl, enterBtn, enterMutedBtn, replayIntroBtn,
    hud, mirrorWater, wudangAudio,
    audioHooks: { updateEpilogueAudio, initAudio, syncAudioUI, toggleAudio },
    renderOne3DFrame, completeHeroPreloader, triggerSilentPreloadAndCompile,
    getHeroReady: () => heroReady,
    getAssetsReady: () => assetsReady,
    setPass1Preloaded: (v) => { pass1Preloaded = v; },
    setPreloaderInterlude: (inst) => { interlude = inst; },
    createWudangInterlude, initV7Epilogue: initLazyV7Epilogue, state,
    getTimerElapsed: () => timer.getElapsed()
  });
  ({ epilogue, syncEpilogueScrollState } = scrollCtrl);

  // Immediately cull Acts 2-4 distant subtrees so GPU warmup compiles only visible Act 1
  setActiveTerrace(1, camera.position.z);
  acts34.update(0, 0.016, camera.position, { nanyanMix: 0, mistGateMix: 0, summitMix: 0 });
  zixiaoDiorama.update({ t: 0, dt: 0.016, camera, curFog: FOG_ACT1, curFogDensity: 0.0046, state });
  acts34Primed = true;

  if (pendingRouteJump) {
    pendingRouteJump = false;
    scrollCtrl.scrollToEpilogue(false);
    handoffToMainLoop();
    return;
  }

  // Step 8: Pre-hydrate Live 3D Golden Summit Hero + Zixiao + Sunrise/Dawn HDRIs during ceremonial preloader
  ensureEnvironmentIbl(); ensureDawnHdri(); ensureSunriseHdri();
  acts34.ensureAssetsForProgress?.(1.0);
  envSystem.ensureDistantPeakPhotos?.(2); winBeams.ensureAct1Ready?.(); cloudIp.ensureAct1Loaded?.(); zixiaoDiorama.ensurePreloaded?.();
  assetsFallbackTimer = setTimeout(() => {
    assetsFallbackTimer = 0;
    if (!assetsReady) { rawLoadProgress = 1.0; assetsReady = true; preloader.setPhase('assets', 1.0); }
  }, 5500);
  preloadTimeoutTimer = setTimeout(() => {
    preloadTimeoutTimer = 0;
    if (!heroReady) preloadTimedOut = true;
  }, 9500);

  while (!pageDisposed && !preloader.isCompleted() && !((assetsReady && isSummitHeroReady() && (sunriseHdriReady || isMobile)) || preloadTimedOut)) {
    preloader.setPhase('assets', rawLoadProgress);
    preloader.setPhase('interlude', isSummitHeroReady() ? 1.0 : 0.45);
    await yieldToPaint(1);
  }
  for (const tid of [assetsFallbackTimer, preloadTimeoutTimer]) if (tid) clearTimeout(tid);
  assetsFallbackTimer = preloadTimeoutTimer = 0;
  if (pageDisposed) return;
  preloader.setPhase('assets', 1.0);
  preloader.setPhase('interlude', 1.0);

  // Prime camera & golden summit dawn atmosphere BEFORE warmup so Frame 1 unveiled at 100% is the live 3D Golden Hall
  const heroInit = interlude?.sample3D?.({ t: 0, dt: 0.016, preEntry: true, aspect: camera.aspect, prefersReduced });
  if (heroInit) {
    camera.position.copy(heroInit.pos); camera.lookAt(heroInit.look);
    camera.fov = heroInit.fov; camera.updateProjectionMatrix();
    state.atmoP = heroInit.atmoP;
    scene.background.copy(FOG_ACT4); scene.fog.color.copy(FOG_ACT4); scene.fog.density = 0.0024;
    if (envSunriseTex) { scene.environment = envSunriseTex; scene.environmentRotation.y = 2.38; activeEnvKey = 'sunrise'; }
    setActiveTerrace(4, camera.position.z);
    acts34.update(0, 0.016, camera.position, { nanyanMix: 0, mistGateMix: 0, summitMix: 1.0, currentP: 0.94 });
    acts34.setFog?.(FOG_ACT4, 0.0024);
    zixiaoDiorama.update({ t: 0, dt: 0.016, camera, curFog: FOG_ACT4, curFogDensity: 0.0024, state });
  }

  // Step 9: Full time-sliced GPU warmup (IBL + textures + ALL Acts 1-4 shaders + 1 hidden render frame)
  if (!preloader.isCompleted()) {
    await warmUpSceneIncrementally({
      renderer, scene, camera, renderOne3DFrame,
      beforeCompile: () => { ensureEnvironmentIbl(); },
      compileShaders: true, includeHiddenMaterials: true,
      getPageDisposed: () => pageDisposed || preloader.isCompleted(),
      onProgress: (f) => preloader.setPhase('warmup', f),
      onNote: (n) => preloader.setNote(n),
      texturesPerFrame: isMobile ? 3 : 4, materialsPerBatch: isMobile ? 2 : 4
    });
  }
  if (pageDisposed) return;

  // Step 10: Smooth ceremonial glide to 100%, then hand off to main loop (Hero stays 60fps idle)
  preloader.markReadyForReveal();
  while (!pageDisposed && !preloader.isCompleted()) {
    await yieldToPaint(1);
  }
  if (pageDisposed) return;
  handoffToMainLoop();
}

bootOpeningExperience();

// Clean GPU resource disposal on true unload (bfcache-safe: pause instead of destroying when e.persisted!)
window.addEventListener('pageshow', (e) => {
  if (e?.persisted && !pageDisposed) { if (!state.interludeActive) state.glPaused = false; if (state.audioOn) wudangAudio.setSoundEnabled(true, 0.25); }
});
window.addEventListener('pagehide', (e) => {
  if (e?.persisted) { state.glPaused = true; if (state.audioOn) wudangAudio.setSoundEnabled(false, 0.08); return; }
  pageDisposed = true;
  stopPreloaderRaf();
  try {
    renderer?.setAnimationLoop(null);
    for (const tid of [sunriseHdriTimer, assetsFallbackTimer, preloadTimeoutTimer]) if (tid) clearTimeout(tid);
    sunriseHdriTimer = assetsFallbackTimer = preloadTimeoutTimer = 0;
    disposeSceneGpuResources({
      scene,
      renderer,
      disposables: [timer, interlude, pmremGen, envFallbackRt, envDawnRt, envSunriseRt, postFx, audioAdapter, mirrorWater, zixiaoDiorama, acts34?.summitGoldenHall, cloudIp, wudangAudio],
      extraTextures: [bluestoneMaps?.diff, bluestoneMaps?.nor, bluestoneMaps?.rough, tileMaps?.diff, tileMaps?.nor, tileMaps?.rough, taijiArrayTex]
    });
  } catch (_) {}
});
