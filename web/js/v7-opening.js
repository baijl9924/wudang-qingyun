import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWudangInterlude } from './v7-interlude.js?v=21';
import { buildActs3And4 } from './v7-acts34.js?v=43';
import { wudangAudio, PENTATONIC_RATES } from './v7-audio-engine.js?v=6';

import {
  TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z0, WINDOWS,
  sampleRoute as sampleRoutePure
} from './opening/scene-data.js?v=10';
import { createOpeningMaterials } from './opening/materials.js?v=11';
import { createMirrorWaterSystem } from './opening/mirror-water.js?v=12';
import { buildMountainEnvironment } from './opening/environment.js?v=17';
import { buildTerrace12Architecture } from './opening/terrace-architecture.js?v=15';
import { buildZixiaoRoyalPlaza } from './opening/zixiao-diorama.js?v=26';
import { buildWindowsAndBeams } from './opening/windows-and-beams.js?v=12';
import { buildCloudIpApparitions } from './opening/cloud-ip-apparitions.js?v=25';
import { createOpeningHudAndInspect } from './opening/hud-and-inspect.js?v=29';
import { createScrollAndPortalController } from './opening/scroll-and-portal.js?v=17';
import { createOpeningPostFx, createOpeningAudioAdapter } from './opening/postfx-and-audio.js?v=1';

let epilogueModPromise = null;
const loadEpilogueMod = () => (epilogueModPromise || (epilogueModPromise = import('./v7-epilogue.js?v=23')));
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

/* ============================================================================
   1. RENDERER, SCENE, DUAL HDRI IBL & PRELOADER
   ============================================================================ */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.getElementById('gl-stage');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (_) {
  document.body.classList.remove('locked');
  document.body.classList.add('in-epilogue');
  ['heroVeil', 'entryMistVeil', 'gateLayer', 'openingTrack'].forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  loadEpilogueMod().then((m) => m.initV7Epilogue({ onReturnTo3D: () => {}, onReturnToGate: () => {} })).catch(() => {});
  throw new Error('WebGL unavailable: degraded gracefully to Act 5 Epilogue');
}
const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
let curDpr = maxDpr;
renderer.setPixelRatio(curDpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stageEl.appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state.glPaused = true; }, false);
renderer.domElement.addEventListener('webglcontextrestored', () => { state.glPaused = false; }, false);

const scene = new THREE.Scene();
const FOG_ACT1 = new THREE.Color(0xc4d4e0);      // 卯时晓雾 · 微暖天青岚
const FOG_ACT2 = new THREE.Color(0xcadbe7);      // 辰时晴岚 · 宣纸清天光
const FOG_ACT3 = new THREE.Color(0xa6bccd);      // 巳时南岩 · 深邃青黛崖岚
const FOG_MIST_GATE = new THREE.Color(0xe6d4ba); // 三天门暖金流云微曦
const FOG_ACT4 = new THREE.Color(0xe4cca8);      // 金顶破晓晨霞（克制不过曝）
scene.background = FOG_ACT1.clone();
scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);

// True Physically-Based IBL: Instant PMREM RoomEnvironment -> Dual Poly Haven 1K HDRI
const pmremGen = new THREE.PMREMGenerator(renderer);
pmremGen.compileEquirectangularShader();
const envFallbackTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
let envDawnTex = null;
let envSunriseTex = null;
let activeEnvKey = 'fallback';
scene.environment = envFallbackTex;
scene.environmentIntensity = 0.78;

let pageDisposed = false;
let dawnHdriRequested = false;
let sunriseHdriRequested = false;
let sunriseHdriTimer = 0;
const hdrLoader = new HDRLoader();
function ensureDawnHdri() {
  if (dawnHdriRequested || pageDisposed) return;
  dawnHdriRequested = true;
  hdrLoader.load('/pbr/kiara_1_dawn_1k.hdr', (hdr) => {
    if (pageDisposed) { hdr.dispose(); return; }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    envDawnTex = pmremGen.fromEquirectangular(hdr).texture;
    hdr.dispose();
    if (activeEnvKey === 'fallback') { scene.environment = envDawnTex; activeEnvKey = 'dawn'; }
  }, undefined, () => {});
}
function ensureSunriseHdri() {
  if (sunriseHdriTimer) { clearTimeout(sunriseHdriTimer); sunriseHdriTimer = 0; }
  if (sunriseHdriRequested || pageDisposed) return;
  sunriseHdriRequested = true;
  hdrLoader.load('/pbr/spruit_sunrise_1k.hdr', (hdr) => {
    if (pageDisposed) { hdr.dispose(); return; }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    envSunriseTex = pmremGen.fromEquirectangular(hdr).texture;
    hdr.dispose();
  }, undefined, () => {});
}

const camera = new THREE.PerspectiveCamera(44.5, window.innerWidth / window.innerHeight, 0.15, 420);
camera.position.set(0, 1.42, 5.4);
camera.lookAt(0.0, 1.72, -26.0);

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

let assetsReady = false;
let preloadTimedOut = false;
let rawLoadProgress = 0.0;
let odoPct = 0.0;
let heroReady = false;
let compiledOnce = false;
let pass1Preloaded = false;
let interlude = null;

function triggerSilentPreloadAndCompile() {
  if (!pass1Preloaded && interlude) {
    pass1Preloaded = true;
    interlude.preloadPass1();
  }
  if (!compiledOnce && heroReady && assetsReady && renderer.compileAsync) {
    compiledOnce = true;
    requestAnimationFrame(() => setTimeout(() => {
      if (!pageDisposed) renderer.compileAsync(scene, camera).catch(() => {});
    }, 120));
  }
}

function isInterludeHeadReady() {
  if (!interlude) return false;
  const st = interlude.getState();
  if (typeof st.headReady === 'boolean') return st.headReady;
  return (st.loadedFrames || 0) >= 48;
}

function syncOdoDom(pct) {
  const shown = Math.min(100, Math.floor(pct));
  if (odoNumEl) odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
  if (odoFillEl) odoFillEl.style.width = `${pct.toFixed(1)}%`;
}

function getPreloaderTarget(readyNow) {
  const ist = interlude ? interlude.getState() : null;
  const headRatio = ist ? Math.min(1.0, (ist.loadedFrames || 0) / 48.0) : 0.0;
  const combined = rawLoadProgress * 0.45 + headRatio * 0.55;
  return readyNow ? 100.0 : Math.min(96.0, 10.0 + combined * 86.0);
}

function completeHeroPreloader() {
  if (heroReady) return;
  heroReady = true;
  assetsReady = true;
  rawLoadProgress = 1.0;
  odoPct = 100.0;
  syncOdoDom(100.0);
  if (odoTagEl) odoTagEl.textContent = '云台已备';
  if (loadNote) loadNote.textContent = '云开雾散，山门已启';
  if (enterBtn) enterBtn.disabled = false;
  if (enterMutedBtn) enterMutedBtn.disabled = false;
  if (heroVeilEl) heroVeilEl.classList.add('ready');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  triggerSilentPreloadAndCompile();
}

function updatePreloader(dt) {
  if (heroReady) return;
  const readyNow = (assetsReady && isInterludeHeadReady()) || preloadTimedOut;
  if (preloadTimedOut || (prefersReduced && readyNow)) { completeHeroPreloader(); return; }
  const targetPct = getPreloaderTarget(readyNow);
  odoPct = Math.min(targetPct, odoPct + Math.max(42.0, (targetPct - odoPct) * 6.4) * dt);
  syncOdoDom(odoPct);
  if (readyNow && odoPct >= 99.6) completeHeroPreloader();
}

const loadMgr = new THREE.LoadingManager(
  () => {
    rawLoadProgress = 1.0;
    assetsReady = true;
    if (!heroReady) { odoPct = Math.max(odoPct, getPreloaderTarget(false)); syncOdoDom(odoPct); }
    triggerSilentPreloadAndCompile();
  },
  (_u, l, t) => {
    if (t > 0) rawLoadProgress = Math.max(rawLoadProgress, l / t);
    if (!heroReady) {
      odoPct = Math.max(odoPct, getPreloaderTarget(false));
      syncOdoDom(odoPct);
      if (loadNote) loadNote.textContent = `正在铺展武当古图与云台实景（${l} / ${t}）……`;
    }
  }
);
setTimeout(() => {
  if (!assetsReady) {
    rawLoadProgress = 1.0;
    assetsReady = true;
    triggerSilentPreloadAndCompile();
  }
}, 4000);
setTimeout(() => {
  if (!heroReady) {
    preloadTimedOut = true;
  }
}, 6500);

const texLoader = new THREE.TextureLoader(loadMgr);
const deferredTexLoader = new THREE.TextureLoader();
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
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

/* ============================================================================
   2. SHARED MUTABLE STATE & SCENE SUBSYSTEM ASSEMBLY
   ============================================================================ */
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

const raycaster = new THREE.Raycaster();
const timer = new THREE.Timer();
timer.connect(document);
const samplePosTmp = new THREE.Vector3();
const sampleLookTmp = new THREE.Vector3();
const sampleRoute = (p) => sampleRoutePure(p, THREE, samplePosTmp, sampleLookTmp);

const materials = createOpeningMaterials({ scene, loadTex, fogAct1: FOG_ACT1, maxAniso, isMobile });
const {
  bluestoneMaps, tileMaps, taijiArrayTex,
  curSunDir, curSunColor, redWallMat, slateWallMat, basaltWallMat, stoneMat, archMats,
  copingMat, glazedTileMat, glazedEaveMats, bronzeMat, timberMat,
  hemiLight, dirLight, artifactSpot, cloudPuffTexs, cloudSeaRealTex,
  skyDomeMat, skyDome, makeMingCurvedEaveGeo, addCurvedArchRoof
} = materials;

let envSystem = null;
const mirrorWater = createMirrorWaterSystem({
  scene, loadTex, isMobile, fogAct1: FOG_ACT1, curDpr, taijiArrayTex, state,
  getFloatingLeaves: () => (envSystem ? envSystem.floatingLeaves : []),
  playWaterDropChime: (wx, wz) => playWaterDropChime(wx, wz)
});
const {
  mirrorTerrace1, mirrorTerraces,
  getActiveTerraceIdx, getActiveMirrorByIdx, setActiveTerrace,
  triggerRipple, updateWaterClickRings
} = mirrorWater;

const archSystem = buildTerrace12Architecture({ scene, fogAct1: FOG_ACT1, materials });
const {
  floatingSteps, underCloudMat,
  cascadeMat, archPortalMat, archPortalMesh,
  skylightCloudMat, sunbeamMat
} = archSystem;

envSystem = buildMountainEnvironment({ scene, fogAct1: FOG_ACT1, cloudPuffTexs, maxAniso, isMobile, curDpr, loadTex });
const {
  mountainRingEntries, mountainMats, moteMat, cloudSheets,
  update3DLightCurtains: update3DLightCurtainsInner,
  updateFloatingLeaves
} = envSystem;

function update3DLightCurtains(t, dt) {
  update3DLightCurtainsInner({
    t, dt,
    gateActive: Boolean(state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting),
    camera, raycaster,
    mouseNdc: state.mouseNdc,
    mouseSmooth: state.mouseSmooth,
    archPortalMat, archPortalMesh, state
  });
}

const winBeams = buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1: FOG_ACT1, materials, deferBeams: true });
const {
  interactables, windowEntries, artifactGroup, updateWindowsAndBeams
} = winBeams;

const zixiaoDiorama = buildZixiaoRoyalPlaza({
  scene, loadTex, fogAct1: FOG_ACT1, materials, interactables
});

const acts34 = buildActs3And4({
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

let hudRef = null;
const cloudIp = buildCloudIpApparitions({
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
      if (hudRef && typeof hudRef.showWonderToast === 'function') {
        hudRef.showWonderToast(id);
      }
      if (state.audioOn && !state.inspecting) {
        wudangAudio.playDaoistQing({ gain: 0.24, rate: id === 'feishu_nanyan' ? PENTATONIC_RATES.QING_C5 : PENTATONIC_RATES.QING_G4, pan: 0 });
        if (id === 'taiji_cloud' || id === 'feishu_nanyan') wudangAudio.playSilkWindSwish?.({ pan: 0, intensity: 0.55 });
      }
    }
  },
  onPlayFoley: (type, opts = {}) => {
    if (!state.audioOn) return;
    if (type === 'silk_wind' || type === 'feishu_whoosh') {
      wudangAudio.playSilkWindSwish(opts);
    } else if (type === 'feishu_chirp') {
      wudangAudio.playFeishuChirp?.(opts);
    } else if (type === 'xuanwu_breath') {
      wudangAudio.playCelestialSubBreath(opts);
    }
  }
});

/* ============================================================================
   3. 4x MSAA HALF-FLOAT COMPOSER & SPATIAL WEB AUDIO 5-ACT ENGINE ADAPTER
   ============================================================================ */
const postFx = createOpeningPostFx({ renderer, scene, camera, isMobile, curDpr });
const { cinePass, renderOne3DFrame } = postFx;

let lastChimeTerrace = 0;
let acts34Primed = false;
const audioAdapter = createOpeningAudioAdapter({
  wudangAudio, state, camera, getInterlude: () => interlude
});
const {
  updateEpilogueAudio, initAudio, playWaterDropChime, syncAudioUI, toggleAudio
} = audioAdapter;

/* ============================================================================
   5. HUD/INSPECT & SCROLL/PORTAL CONTROLLERS (Acyclic Wiring via Getter)
   ============================================================================ */
let scrollCtrl = null;
const hud = createOpeningHudAndInspect({
  THREE, camera, renderer, acts34, zixiaoDiorama, cloudIp, artifactGroup, windowEntries,
  interactables, raycaster, mirrorWater, wudangAudio, state,
  getScrollCtrl: () => scrollCtrl
});
hudRef = hud;
const {
  gateLayer, gateArchWrap, gatePeaks, gateCloudBand,
  updateStageUI, updateFloatingArtworkLabels, updateBaguaCursor, trackDwell
} = hud;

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
const { epilogue, syncEpilogueScrollState } = scrollCtrl;

/* ============================================================================
   6. MAIN ANIMATION LOOP & GPU RESOURCE DISPOSAL
   ============================================================================ */
let emaMs = 16.6;
let lowCount = 0;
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

let heroInitialRendered = false;
let lastHeroRenderTs = 0;
let lastHeroMouseX = 0;
let lastHeroMouseY = 0;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postFx.resize(window.innerWidth, window.innerHeight);
  if (!state.entered) heroInitialRendered = false;
  ScrollTrigger.refresh();
});

renderer.setAnimationLoop(() => {
  if (document.hidden) return;
  timer.update();
  const rawDt = Math.min(0.5, timer.getDelta());
  const dt = Math.min(0.05, rawDt);
  state.simTime += dt;
  const t = state.simTime;

  if (!heroReady) updatePreloader(rawDt);
  updateBaguaCursor(dt);
  if (!heroReady) return;
  syncEpilogueScrollState();

  if (state.glPaused || state.epiloguePaused || (epilogue && epilogue.getState().modalOpen)) return;

  state.mouseSmooth.lerp(state.mouseNdc, prefersReduced ? 1 : Math.min(1, dt * 4.5));

  // 2. Hero paifang parallax before entry & idle ~12fps pre-entry 3D render throttle
  if (!state.portalZooming) {
    if (state.entered || state.revealed3DForRun || state.interludeActive) {
      gateLayer.style.opacity = '0';
    } else {
      const px = -state.mouseSmooth.x * 16;
      const py = state.mouseSmooth.y * 10;
      gateArchWrap.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(1.0000)`;
      gatePeaks.style.transform = `translate3d(${(px * 0.4).toFixed(1)}px, ${(py * 0.4).toFixed(1)}px, 0) scale(1.0000)`;
      gateCloudBand.style.transform = `translate3d(${(-px * 1.3 + Math.sin(t * 0.35) * 20).toFixed(1)}px, 0.0px, 0)`;
      gateLayer.style.opacity = '1.000';
    }
  }
  const isPreEntryIdle = heroReady && !state.entered && !state.portalZooming && !state.interludeActive;
  if (isPreEntryIdle) {
    const nowMs = performance.now();
    const moved = Math.abs(state.mouseNdc.x - lastHeroMouseX) > 0.004 || Math.abs(state.mouseNdc.y - lastHeroMouseY) > 0.004;
    if (heroInitialRendered && nowMs - lastHeroRenderTs < (moved ? 33 : 83)) return;
    heroInitialRendered = true;
    lastHeroRenderTs = nowMs;
    lastHeroMouseX = state.mouseNdc.x;
    lastHeroMouseY = state.mouseNdc.y;
  }

  if (state.entered) {
    emaMs = emaMs * 0.94 + (dt * 1000) * 0.06;
    if (isMobile && emaMs > 34.0) {
      lowCount++;
      if (lowCount > 60 && curDpr > 1.15) {
        curDpr = Math.max(1.15, curDpr - 0.12);
        renderer.setPixelRatio(curDpr);
        lowCount = 0;
      }
    } else {
      lowCount = 0;
    }
  }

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
  const vel = prefersReduced ? 0 : Math.abs(state.currentP - state.prevP) / Math.max(dt, 0.001);
  state.prevP = state.currentP;

  // 3. Camera spline pose & FOV bloom
  const sample = sampleRoute(state.currentP);
  updateStageUI(state.currentP, sample.alt);

  const desiredPos = state.inspecting ? desiredPosTmp.copy(state.inspecting.camPos) : desiredPosTmp.copy(sample.pos);
  const desiredLook = state.inspecting ? desiredLookTmp.copy(state.inspecting.lookPos) : desiredLookTmp.copy(sample.look);
  if (state.inspecting?.orbitCenter && !prefersReduced) {
    const oa = Math.sin((t - (state.inspecting.orbitT0 || 0)) * 0.24) * (state.inspecting.orbitAmp || 0.28);
    desiredPos.set(state.inspecting.orbitCenter.x + Math.sin(oa) * state.inspecting.orbitRadius, state.inspecting.orbitY, state.inspecting.orbitCenter.z + Math.cos(oa) * state.inspecting.orbitRadius);
  }
  if (state.portalZooming) {
    desiredPos.set(0, 1.42 + state.portalProgress * 0.06, 5.4 - state.portalProgress * 7.2);
    desiredLook.set(0.0, 1.74, -26.0);
  } else if (!state.inspecting && !prefersReduced) {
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

  update3DLightCurtains(t, dt);
  updateFloatingArtworkLabels();

  state.sealChargeCur = prefersReduced ? (state.sealCharge || 0) : THREE.MathUtils.damp(state.sealChargeCur, state.sealCharge || 0, 7.5, dt);
  const cliffFovBoost = THREE.MathUtils.smoothstep(state.currentP, 0.54, 0.64) * (1.0 - THREE.MathUtils.smoothstep(state.currentP, 0.73, 0.80)) * 2.4;
  const summitFovBoost = THREE.MathUtils.smoothstep(state.currentP, 0.80, 0.92) * 5.8 - state.sealChargeCur * 2.6;
  const targetFov = state.inspecting ? 38.0 : (44.5 + cliffFovBoost + summitFovBoost + Math.min(vel * 6.5, 2.0));
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = prefersReduced ? targetFov : camera.fov + (targetFov - camera.fov) * Math.min(1, dt * 4.2);
    camera.updateProjectionMatrix();
  }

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
  const targetAtmoP = (state.inspecting && typeof state.inspecting.viewP === 'number') ? state.inspecting.viewP : state.currentP;
  state.atmoP = typeof state.atmoP === 'number' ? state.atmoP + (targetAtmoP - state.atmoP) * (1.0 - Math.exp(-5.5 * dt)) : targetAtmoP;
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
  if (artifactSpot) artifactSpot.visible = camera.position.z > -64.0;
  envSystem.setTaijiInspectFade?.((state.inspecting?.kind || state.inspecting) === 'taiji_master' ? 1 : 0, dt);

  const sSnap = 0.25;
  const stx = Math.round(camera.position.x / sSnap) * sSnap;
  const sty = Math.round(camera.position.y / sSnap) * sSnap;
  const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
  dirLight.target.position.set(stx, sty, stz);
  dirLight.position.set(stx + curSunDir.x * 36.0, sty + curSunDir.y * 36.0, stz + curSunDir.z * 36.0);

  if (!dawnHdriRequested && (state.entered || state.portalZooming)) {
    ensureDawnHdri();
    envSystem.ensureDistantPeakPhotos?.();
    winBeams.ensureAct1Ready?.();
  }
  if (!sunriseHdriRequested && heroReady && state.entered && (state.currentP >= 0.38 || state.targetP >= 0.38 || state.atmoP >= 0.38)) ensureSunriseHdri();
  if (state.entered && (state.currentP >= 0.28 || state.targetP >= 0.28)) epilogue?.ensureLoaded?.();
  if (summitMix >= 0.06 && envSunriseTex && activeEnvKey !== 'sunrise') {
    scene.environment = envSunriseTex; scene.environmentRotation.y = 2.38; activeEnvKey = 'sunrise';
  } else if (summitMix < 0.03 && envDawnTex && activeEnvKey !== 'dawn') {
    scene.environment = envDawnTex; scene.environmentRotation.y = 0.0; activeEnvKey = 'dawn';
  }
  scene.environmentIntensity = THREE.MathUtils.lerp(0.84, 1.18, summitMix);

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
    if (state.entered) acts34.ensureAssetsForProgress?.(state.atmoP);
    const inspKind = state.inspecting?.kind;
    if (!acts34Primed || camera.position.z < -78.0 || inspKind === 'dragon' || inspKind === 'golden_hall') {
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
  trackDwell(dt, vel);

  if (epilogue) {
    const over = (window.scrollY || window.pageYOffset || 0) - scrollCtrl.getTrackMaxScroll();
    epilogue.setSummitTriggerVisible(
      over <= 0 && state.entered && state.currentP >= 0.84 && state.currentP < 0.992 && !state.inspecting && !state.interludeActive && !state.inEpilogue
    );
  }

  if (state.audioOn && !state.inEpilogue) {
    try {
      const hallIn = THREE.MathUtils.smoothstep(-camera.position.z, 93.8, 95.8) * (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 102.6, 104.6));
      wudangAudio.updateScene3DMix({
        currentP: state.atmoP,
        altitudeM: sample.alt,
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
    cinePass.uniforms.uPortalMist.value = Math.max(gateMist, stairMist, heavenMist, focusBreath, state.sealChargeCur * 0.44);
    cinePass.uniforms.uInspectVig.value = Math.max(focusMixGlobal, state.sealChargeCur * 0.36);
  }
  renderOne3DFrame();
});

// Clean GPU resource disposal on true unload (bfcache-safe: pause instead of destroying when e.persisted!)
window.addEventListener('pageshow', (e) => {
  if (e?.persisted && !pageDisposed) { if (!state.interludeActive) state.glPaused = false; if (state.audioOn) wudangAudio.setSoundEnabled(true, 0.25); }
});
window.addEventListener('pagehide', (e) => {
  if (e?.persisted) { state.glPaused = true; if (state.audioOn) wudangAudio.setSoundEnabled(false, 0.08); return; }
  pageDisposed = true;
  try {
    renderer.setAnimationLoop(null);
    if (sunriseHdriTimer) { clearTimeout(sunriseHdriTimer); sunriseHdriTimer = 0; }
    for (const d of [timer, pmremGen, envFallbackTex, envDawnTex, envSunriseTex, postFx, audioAdapter, mirrorWater, zixiaoDiorama, acts34?.summitGoldenHall, cloudIp, wudangAudio]) d?.dispose?.();
    const disposedTex = new Set();
    const disposeTex = (tx) => { if (tx?.isTexture && !disposedTex.has(tx)) { disposedTex.add(tx); tx.dispose(); } };
    if (bluestoneMaps) { disposeTex(bluestoneMaps.diff); disposeTex(bluestoneMaps.nor); disposeTex(bluestoneMaps.rough); }
    if (tileMaps) { disposeTex(tileMaps.diff); disposeTex(tileMaps.nor); disposeTex(tileMaps.rough); }
    disposeTex(taijiArrayTex);
    scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      if (!obj.material) return;
      for (const m of (Array.isArray(obj.material) ? obj.material : [obj.material])) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) disposeTex(m[k]);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value) disposeTex(u.value);
        m.dispose?.();
      }
    });
    renderer.dispose();
  } catch (_) {}
});
