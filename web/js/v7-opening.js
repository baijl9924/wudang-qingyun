import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createWudangInterlude } from './v7-interlude.js?v=12';
import { buildActs3And4 } from './v7-acts34.js?v=18';
import { initV7Epilogue } from './v7-epilogue.js?v=12';
import { wudangAudio } from './v7-audio-engine.js?v=1';

import {
  TERRACE1_Y, TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z0, STAIR_Z1,
  redWallCenterX, redWallInnerX, redWallRotY,
  WINDOWS, DRAGON_INFO, GOLDEN_HALL_INFO, TWELVE_BEAMS_INFO,
  CAMERA_ROUTE, STAGES, sampleRoute as sampleRoutePure
} from './opening/scene-data.js?v=1';
import { createOpeningMaterials } from './opening/materials.js?v=1';
import { createMirrorWaterSystem } from './opening/mirror-water.js?v=1';
import { buildMountainEnvironment } from './opening/environment.js?v=1';
import { buildTerrace12Architecture } from './opening/terrace-architecture.js?v=1';
import { buildWindowsAndBeams } from './opening/windows-and-beams.js?v=1';
gsap.registerPlugin(ScrollTrigger);

/* ============================================================================
   3. RENDERER, SCENE, COMPOSER (Strict #141920 墨黛 Palette & Mobile Tiering)
   ============================================================================ */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.getElementById('gl-stage');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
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

const scene = new THREE.Scene();
const FOG_ACT1 = new THREE.Color(0xc2d5e4);      // 晓雾天青 · 清透山岚
const FOG_ACT2 = new THREE.Color(0xcfdde8);      // 巳时晴岚 · 宣纸天光
const FOG_ACT3 = new THREE.Color(0xb2c6d6);      // 南岩青岚 · 崖谷云带
const FOG_MIST_GATE = new THREE.Color(0xe8d9c2); // 三天门暖金流云微曦
const FOG_ACT4 = new THREE.Color(0xedd9bc);      // 金顶破晓晨霞
scene.background = FOG_ACT1.clone();
scene.fog = new THREE.FogExp2(FOG_ACT1.getHex(), 0.0046);

// True Physically-Based IBL: Instant PMREM RoomEnvironment -> Dual Poly Haven 1K HDRI (Dawn Acts 1-3 & Sunrise Act 4)
const pmremGen = new THREE.PMREMGenerator(renderer);
pmremGen.compileEquirectangularShader();
let envFallbackTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
let envDawnTex = null;
let envSunriseTex = null;
let activeEnvKey = 'fallback';
scene.environment = envFallbackTex;
scene.environmentIntensity = 0.78;

const hdrLoader = new HDRLoader();
hdrLoader.load('/pbr/kiara_1_dawn_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  envDawnTex = pmremGen.fromEquirectangular(hdr).texture;
  hdr.dispose();
  if (activeEnvKey === 'fallback') {
    scene.environment = envDawnTex;
    activeEnvKey = 'dawn';
  }
}, undefined, () => {});
hdrLoader.load('/pbr/spruit_sunrise_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  envSunriseTex = pmremGen.fromEquirectangular(hdr).texture;
  hdr.dispose();
}, undefined, () => {});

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
  if (!compiledOnce && assetsReady && renderer.compileAsync) {
    compiledOnce = true;
    renderer.compileAsync(scene, camera).catch(() => {});
  }
  if (!pass1Preloaded && interlude) {
    pass1Preloaded = true;
    interlude.preloadPass1();
  }
}

function isInterludeHeadReady() {
  if (!interlude) return false;
  const st = interlude.getState();
  if (typeof st.headReady === 'boolean') return st.headReady;
  return (st.loadedFrames || 0) >= 48;
}

function completeHeroPreloader() {
  if (heroReady) return;
  heroReady = true;
  assetsReady = true;
  rawLoadProgress = 1.0;
  odoPct = 100.0;
  if (odoNumEl) odoNumEl.textContent = '100';
  if (odoFillEl) odoFillEl.style.width = '100%';
  if (odoTagEl) odoTagEl.textContent = '云台已备';
  if (loadNote) loadNote.textContent = '武当古图实拍序幕与四重水镜云台已就绪';
  if (enterBtn) enterBtn.disabled = false;
  if (enterMutedBtn) enterMutedBtn.disabled = false;
  if (heroVeilEl) heroVeilEl.classList.add('ready');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  triggerSilentPreloadAndCompile();
}

function updatePreloader(dt) {
  if (heroReady) return;
  if (preloadTimedOut) {
    completeHeroPreloader();
    return;
  }
  const ist = interlude ? interlude.getState() : null;
  const headRatio = ist ? Math.min(1.0, (ist.loadedFrames || 0) / 48.0) : 0.0;
  const headDone = isInterludeHeadReady();
  const readyNow = (assetsReady && headDone) || preloadTimedOut;

  if (prefersReduced && readyNow) {
    completeHeroPreloader();
    return;
  }
  const combined = rawLoadProgress * 0.45 + headRatio * 0.55;
  const targetPct = readyNow ? 100.0 : Math.min(96.0, Math.max(12.0, combined * 95.0));
  const step = Math.max(42.0, (targetPct - odoPct) * 6.4) * dt;
  odoPct = Math.min(targetPct, odoPct + step);
  const shown = Math.min(100, Math.floor(odoPct));
  if (odoNumEl) odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
  if (odoFillEl) odoFillEl.style.width = `${odoPct.toFixed(1)}%`;
  if (readyNow && odoPct >= 99.6) {
    completeHeroPreloader();
  }
}

const loadMgr = new THREE.LoadingManager(
  () => {
    rawLoadProgress = 1.0;
    assetsReady = true;
    triggerSilentPreloadAndCompile();
  },
  (_u, l, t) => {
    if (t > 0) rawLoadProgress = Math.max(rawLoadProgress, l / t);
    if (loadNote && !heroReady) {
      loadNote.textContent = `正在铺展武当实拍与序幕帧序（${l} / ${t}）...`;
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
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function loadTex(url, srgb = true, rx = 1, ry = 1) {
  const t = texLoader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (rx !== 1 || ry !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}

let envSystem = null;
const mirrorWater = createMirrorWaterSystem({
  scene, loadTex, isMobile, fogAct1: FOG_ACT1,
  getFloatingLeaves: () => (envSystem ? envSystem.floatingLeaves : []),
  playWaterDropChime: (wx, wz) => playWaterDropChime(wx, wz)
});
const {
  mirrorTerrace1, mirrorTerrace2, mirrorTerrace3, mirrorTerrace4, mirrorTerraces,
  hitPlanes, getActiveTerraceIdx, getActiveMirrorByIdx, setActiveTerrace,
  triggerRipple, WATER_RING_DUR, waterClickRings, waterSplashMat, spawnWaterClickFX
} = mirrorWater;

const materials = createOpeningMaterials({ scene, loadTex, fogAct1: FOG_ACT1, maxAniso, isMobile });
const {
  bluestoneMaps, tileMaps, MAX_SPOTS, spotPosArr, spotSizeArr, spotLiftArr,
  curSunDir, curSunColor, redWallMat, slateWallMat, basaltWallMat, stoneMat, archMats,
  copingMat, glazedTileMat, eaveSoffitMat, glazedEaveMats,
  bronzeMat, timberMat, redPillarMat, lampGlowMat,
  hemiLight, dirLight, artifactSpot, cloudPuffTexs, cloudSeaRealTex,
  skyDomeMat, skyDome, makeMingCurvedEaveGeo, addCurvedArchRoof
} = materials;

const archSystem = buildTerrace12Architecture({ scene, fogAct1: FOG_ACT1, materials });
const {
  floatingSteps, underCloudMat, underClouds, taijiArrayMat, taijiBridgeArray,
  archHaloMesh, cascadeMat, archPortalMat, archPortalMesh,
  skylightCloudMat, zixiaoCloudCanopy, sunbeamMat, beamConfigs
} = archSystem;
envSystem = buildMountainEnvironment({ scene, fogAct1: FOG_ACT1, cloudPuffTexs, maxAniso, isMobile });
const {
  curtainEntries, mountainRingEntries, mountainMats, nearCliffMat,
  floatingLeaves, moteMat, mistMotes, cloudSheets,
  update3DLightCurtains: update3DLightCurtainsInner
} = envSystem;
function update3DLightCurtains(t, dt) {
  update3DLightCurtainsInner({
    t, dt,
    gateActive: Boolean(entered && !interludeActive && !portalZooming && !inspecting),
    camera, raycaster, mouseNdc, mouseSmooth, archPortalMat, archPortalMesh
  });
}

const winBeams = buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1: FOG_ACT1, materials });
const {
  interactables, windowEntries, artifactGroup, plinthRing, beamsCore,
  fallbackBeamsGroup, twelveBeams, glbMovables, isBeamsGlbLoaded, artifactHit
} = winBeams;

let beamsExploded = false;
let beamsExplodeVal = 0.0;

/* ============================================================================
   8B. SCULPTURAL ACTS 3 & 4 (紫霄出云门 -> 南岩绝壁龙头香 -> 三天门 -> 天柱金顶)
   ============================================================================ */
const acts34 = buildActs3And4({
  THREE,
  scene,
  materials: {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedTileMat,
    glazedEaveMats,
    bluestoneMaps,
    fogColor: FOG_ACT1
  },
  helpers: {
    makeMingCurvedEaveGeo,
    addCurvedArchRoof
  },
  loadTex,
  skyAssets: {
    cloudPuffTexs,
    cloudSeaRealTex
  },
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  interactables,
  windowMeta: WINDOWS
});

/* ============================================================================
   9. SUBTLE CINEMATIC POST-PROCESSING (4x MSAA HalfFloat RT + OutputPass BEFORE cinePass!)
      Ensures razor-sharp desktop MSAA edges & sRGB-space perceptual mist/vignette/grain!
   ============================================================================ */
let composer = null;
let composerTarget = null;
let cinePass = null;
if (!isMobile) {
  composerTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * curDpr)),
    Math.max(1, Math.floor(window.innerHeight * curDpr)),
    {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0
    }
  );
  composer = new EffectComposer(renderer, composerTarget);
  composer.setPixelRatio(curDpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  // OutputPass runs FIRST (ACES Filmic tone mapping + linear -> sRGB encoding)
  composer.addPass(new OutputPass());
  // cinePass runs AFTER OutputPass in perceptual sRGB space (zero gamma-amplified dark noise or washed-out linear mist!)
  cinePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uPortalMist: { value: 0 },
      uInspectVig: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uPortalMist;
      uniform float uInspectVig;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        vec2 c = vUv - 0.5;
        float r2 = dot(c, c);

        // Soft perceptual sRGB cloud-parting mist luminescence when passing gates or ascending stairs
        if (uPortalMist > 0.005) {
          float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.06, 0.45, r2));
          col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.28));
        }

        // Ultra-airy Song-painting daylight edge vignette (in perceptual sRGB!)
        float vigAmt = 0.055 + 0.14 * uInspectVig;
        float vig = 1.0 - smoothstep(0.32, 0.86, r2) * vigAmt;
        col *= vig;

        // Ultra-fine perceptual sRGB Xuan-paper micro-grain (18 fps locked, zero shadow banding!)
        float gt = floor(uTime * 18.0);
        float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.0055;
        col += vec3(gr);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  });
  composer.addPass(cinePass);
}

/* ============================================================================
   10. UNIFIED SPATIAL WEB AUDIO 5-ACT ENGINE (v7-audio-engine.js)
       Single AudioContext · 3.2s Altitude-Adaptive Mountain/Hall Convolver IR
       Master Soft Limiter · Equal-Power Crossfades · Diatonic C/Am/Dm Mastering
       Act 1 (600m Red Wall)    : Ripples (-16 LUFS, C/Am) + Stereo Brook
       Act 2-3 (780m->1050m)    : Meditation Impromptu 02 (-16 LUFS, C/Am) + Pine Wind
       Act 4 (1612m Summit)     : Water Lily (-16 LUFS, Dm) + Ming Bronze Bell (C3)
       Act 5 (Epilogue Gallery) : Museum Underscore + Stone Seal & Xuan-Paper Foley
   ============================================================================ */
let audioOn = false;
let scene3DAudioStarted = false;
let lastChimeTerrace = 0;
let midDeferTimer = 0;
let summitDeferTimer = 0;
let lastEpilogueAudioFrac = 0;

function updateEpilogueAudio(frac) {
  lastEpilogueAudioFrac = frac;
  if (!audioOn) return;
  wudangAudio.updateEpilogueMix(frac);
}

async function initAudio({ fadeSec = 1.6, playEntryBell = true } = {}) {
  audioOn = true;
  scene3DAudioStarted = true;
  syncAudioUI();
  await wudangAudio.startScene3D({
    fadeSec,
    playEntryBell,
    currentP,
    inEpilogue
  });
  if (inEpilogue) {
    updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
  }

  // Staged deferred preloading for Acts 2-4 (zero network contention on Act 1 reveal)
  if (currentP >= 0.24) {
    wudangAudio.ensureMidTracks({ inEpilogue, epilogueFrac: lastEpilogueAudioFrac });
  } else if (!midDeferTimer) {
    midDeferTimer = setTimeout(() => {
      midDeferTimer = 0;
      wudangAudio.ensureMidTracks({ inEpilogue, epilogueFrac: lastEpilogueAudioFrac });
    }, 1500);
  }
  if (currentP >= 0.56) {
    wudangAudio.ensureSummitTrack();
  } else if (!summitDeferTimer) {
    summitDeferTimer = setTimeout(() => {
      summitDeferTimer = 0;
      wudangAudio.ensureSummitTrack();
    }, 3200);
  }
}

function playWaterDropChime(wx, wz) {
  if (!audioOn) return;
  wudangAudio.playWaterDropChime(wx, wz, camera);
}

const audioBtn = document.getElementById('audioBtn');
const audioTxt = document.getElementById('audioTxt');
function syncAudioUI() {
  audioBtn.classList.toggle('on', audioOn);
  audioTxt.textContent = audioOn ? '海拔声景已开' : '开启山涧声景';
  const epiAudioBtn = document.getElementById('epiAudioBtn');
  if (epiAudioBtn) {
    epiAudioBtn.textContent = audioOn ? '声景 · 开' : '声景 · 静';
    epiAudioBtn.classList.toggle('is-on', audioOn);
  }
}
audioBtn.addEventListener('click', () => {
  if (interludeActive && interlude) {
    preferredSound = !preferredSound;
    interlude.setSound(preferredSound);
    return;
  }
  if (!wudangAudio.hasContext() || !scene3DAudioStarted) {
    preferredSound = true;
    initAudio({ fadeSec: 0.9, playEntryBell: false });
    return;
  }
  audioOn = !audioOn;
  preferredSound = audioOn;
  wudangAudio.setSoundEnabled(audioOn, 0.35);
  syncAudioUI();
});

/* ============================================================================
   11. GSAP SCROLLTRIGGER + SLOW-DAMPED MOTION ENGINE (DAMP 4.6, ZERO BOUNCE!)
   ============================================================================ */
let entered = false;
let targetP = 0.0;
let currentP = 0.0;
let prevP = 0.0;
let inspecting = null; // { camPos, lookPos, kind, win }
let portalZooming = false;
let portalTween = null;
let portalProgress = 0.0;
let entryGlideTween = null;
let entryRippleTimer = 0;
let interludeActive = false;
let glPaused = false;
let epiloguePaused = false;
let inEpilogue = false;
let preferredSound = true;
let revealed3DForRun = false;

// Silent per-window & per-stage dwell tracker for 「武当云海时辰帖」 personal behavior memory
const dwellByWindow = Object.create(null);
const dwellByStage = Object.create(null);
let lastKnownAlt = 180;

const SHICHEN_STOPS = [
  ...WINDOWS.map((w) => ({
    id: w.id,
    title: w.title,
    altitudeM: w.altitudeM,
    actId: w.actId,
    motifId: w.motifId
  })),
  { id: 'twelve_beams', title: TWELVE_BEAMS_INFO.title, altitudeM: 600, actId: 'act1', motifId: 'taizipo_redwall' },
  { id: DRAGON_INFO.id, title: DRAGON_INFO.title, altitudeM: 1050, actId: 'act3', motifId: 'nanyan_cliff' },
  { id: GOLDEN_HALL_INFO.id, title: GOLDEN_HALL_INFO.title, altitudeM: 1612, actId: 'act4', motifId: 'jinding_dawn' }
];

function getBehaviorStats() {
  let topArtworkId = null;
  let topSec = 0;
  for (const [wid, sec] of Object.entries(dwellByWindow)) {
    if (sec > topSec) {
      topSec = sec;
      topArtworkId = wid;
    }
  }
  return {
    topArtworkId: topSec > 0.6 ? topArtworkId : null,
    topStopId: topSec > 0.6 ? topArtworkId : null,
    dwellByWindow: { ...dwellByWindow },
    dwellByStage: { ...dwellByStage },
    currentAlt: lastKnownAlt,
    stops: SHICHEN_STOPS
  };
}
const mouseNdc = new THREE.Vector2(0, 0);
const mouseSmooth = new THREE.Vector2(0, 0);
const cursorWorld = new THREE.Vector3(999, 0, 999);
let pointerDown = { x: 0, y: 0 };
let hoveredObj = null;
let lastRippleTs = -10;
let lastWakeTs = -10;

const camCurPos = new THREE.Vector3(0, 1.42, 5.4);
const camCurLook = new THREE.Vector3(0.0, 1.72, -26.0);
const raycaster = new THREE.Raycaster();

const sampleRoute = (p) => sampleRoutePure(p, THREE);

const trackEl = document.getElementById('openingTrack');
const epilogueSectionEl = document.getElementById('epilogueSection');
let isVirtualScrollSync = false;
let virtualSyncUntil = 0;
let lastSyncedScrollY = -9999;
let activeScrollTween = null;

function cancelScrollTween() {
  if (activeScrollTween) {
    activeScrollTween.kill();
    activeScrollTween = null;
  }
}

function syncWindowScroll(y, guardMs = 360) {
  isVirtualScrollSync = true;
  lastSyncedScrollY = Math.round(y);
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + guardMs);
  window.scrollTo(0, y);
  requestAnimationFrame(() => { isVirtualScrollSync = false; });
}

function getTrackMaxScroll() {
  return Math.max(1, trackEl.offsetHeight - window.innerHeight);
}

function clear3DHoverChrome() {
  hoveredObj = null;
  const pill = document.getElementById('hoverPill');
  if (pill) pill.classList.remove('show');
  if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'default';
  const cur = document.getElementById('baguaCursor');
  if (cur) cur.classList.remove('is-hot', 'visible');
}

function syncEpilogueScrollState() {
  if (!entered || interludeActive || portalZooming) return;
  const maxS = getTrackMaxScroll();
  const sy = window.scrollY || window.pageYOffset || 0;
  const over = sy - maxS;
  if (over > 4) {
    const frac = THREE.MathUtils.clamp(over / Math.max(1, window.innerHeight * 0.64), 0, 1);
    const nextInEpi = frac > 0.08;
    inEpilogue = nextInEpi;
    epiloguePaused = frac >= 0.94;
    if (nextInEpi) {
      document.body.classList.add('in-epilogue');
      clear3DHoverChrome();
      bgVisible = false;
    } else {
      document.body.classList.remove('in-epilogue');
    }
    stageEl.style.opacity = (1.0 - frac).toFixed(3);
    stageEl.style.pointerEvents = frac > 0.08 ? 'none' : '';
    const hideHud = frac > 0.08;
    if (altRulerEl) altRulerEl.style.opacity = hideHud ? '0' : '';
    if (stageCaption) stageCaption.style.opacity = hideHud ? '0' : '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = hideHud ? '0' : '';
    if (scrollCue && hideHud) scrollCue.classList.remove('show');
    if (epilogue) epilogue.setSummitTriggerVisible(false);
    updateEpilogueAudio(frac);
  } else if (inEpilogue || epiloguePaused || stageEl.style.opacity !== '' || document.body.classList.contains('in-epilogue')) {
    inEpilogue = false;
    epiloguePaused = false;
    updateEpilogueAudio(0);
    document.body.classList.remove('in-epilogue');
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
  }
}

window.addEventListener('scroll', syncEpilogueScrollState, { passive: true });

ScrollTrigger.create({
  trigger: trackEl,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    const sy = window.scrollY || window.pageYOffset || 0;
    if (!entered || isVirtualScrollSync || performance.now() < virtualSyncUntil) return;
    if (Math.abs(sy - lastSyncedScrollY) <= 10) return;
    cancelEntryGlide();
    cancelScrollTween();
    targetP = self.progress;
    wakeAltRuler();
    syncEpilogueScrollState();
  }
});

function cancelEntryGlide() {
  if (entryGlideTween) {
    entryGlideTween.kill();
    entryGlideTween = null;
  }
  if (entryRippleTimer) {
    clearTimeout(entryRippleTimer);
    entryRippleTimer = 0;
  }
}

// Single-source-of-truth wheel & native-touch scroll engine (syncs window.scrollY to targetP only, yields cleanly to 2D Epilogue & Modals!)
let wheelExitGuard = 0;
window.addEventListener('wheel', (e) => {
  if (!entered || interludeActive || portalZooming) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  const maxS = getTrackMaxScroll();
  const sy = window.scrollY || window.pageYOffset || 0;
  if (sy > maxS + 4) return;
  cancelEntryGlide();
  cancelScrollTween();
  if (inspecting) {
    e.preventDefault();
    if (performance.now() - wheelExitGuard > 450 && Math.abs(e.deltaY) > 12) {
      closeDrawer();
    }
    return;
  }
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 34;
  else if (e.deltaMode === 2) dy *= 480;
  // Seamlessly hand off to native scroll into Act 5 2D Epilogue when at the summit end!
  if (targetP >= 0.996 && dy > 0 && epilogueSectionEl) return;
  e.preventDefault();
  dy = THREE.MathUtils.clamp(dy, -360, 360);
  targetP = THREE.MathUtils.clamp(targetP + dy * 0.00046, 0, 1);
  syncWindowScroll(targetP * maxS, 140);
  wakeAltRuler();
}, { passive: false });

// Let native touch scrolling drive ScrollTrigger -> targetP smoothly without fighting!
window.addEventListener('touchstart', (e) => {
  if (!entered || interludeActive || portalZooming || inspecting || e.touches.length !== 1) return;
  if (e.target && e.target.closest && e.target.closest('.paper-drawer, #epilogueSection, #shichenModal, #epiLightbox')) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if ((window.scrollY || window.pageYOffset || 0) > getTrackMaxScroll() + 4) return;
  cancelEntryGlide();
  cancelScrollTween();
}, { passive: true });

function restore3DFromEpilogue(p = 0.88) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  cancelScrollTween();
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  inEpilogue = false;
  epiloguePaused = false;
  document.body.classList.remove('in-epilogue');
  clear3DHoverChrome();
  stageEl.style.opacity = '';
  stageEl.style.pointerEvents = '';
  if (altRulerEl) altRulerEl.style.opacity = '';
  if (stageCaption) stageCaption.style.opacity = '';
  if (floatLabelsEl) floatLabelsEl.style.opacity = '';
  const maxS = getTrackMaxScroll();
  isVirtualScrollSync = true;
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + 720);
  window.scrollTo({ top: clamped * maxS, behavior: prefersReduced ? 'auto' : 'smooth' });
  setTimeout(() => { isVirtualScrollSync = false; }, 680);
  targetP = clamped;
  currentP = clamped;
  const s = sampleRoute(clamped);
  camCurPos.copy(s.pos);
  camCurLook.copy(s.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);
  setActiveTerrace(getActiveTerraceIdx(camera.position.z), camera.position.z);
  updateStageUI(clamped, s.alt);
  wakeAltRuler();
}

function skipInterludeImmediate() {
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
    portalZooming = false;
  }
  if (interludeActive) {
    interlude.skip();
  } else {
    reveal3DTerrace1({ glide: false });
    document.body.classList.remove('interlude-active');
    document.getElementById('altRuler').classList.add('visible');
    document.getElementById('stageCaption').classList.add('visible');
    document.getElementById('scrollCue').classList.add('show');
    if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
  }
}

function scrollToEpilogue(instant = false) {
  if (portalZooming || interludeActive) {
    skipInterludeImmediate();
  }
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  cancelScrollTween();
  closeDrawer();
  clear3DHoverChrome();
  bgVisible = false;
  targetP = 1.0;
  currentP = 1.0;
  ScrollTrigger.refresh();
  const maxS = getTrackMaxScroll();
  if (epilogueSectionEl) {
    const destY = epilogueSectionEl.offsetTop;
    if (instant || prefersReduced) {
      syncWindowScroll(destY, 220);
      syncEpilogueScrollState();
    } else {
      // Pre-position right at the bottom border of the 1120vh track if far above so smooth glide lands briskly!
      if ((window.scrollY || 0) < maxS - 180) {
        syncWindowScroll(maxS, 220);
      }
      if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
        epilogue.scrollToEpilogue();
      } else {
        epilogueSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  } else if (epilogue && typeof epilogue.scrollToEpilogue === 'function') {
    epilogue.scrollToEpilogue();
  }
}

function captureLive3DSnapshot() {
  try {
    renderOne3DFrame();
    const glCanvas = renderer.domElement;
    if (!glCanvas || !glCanvas.width || !glCanvas.height) return null;
    const snap = document.createElement('canvas');
    snap.width = glCanvas.width;
    snap.height = glCanvas.height;
    const sctx = snap.getContext('2d');
    sctx.drawImage(glCanvas, 0, 0);
    return snap;
  } catch (_) {
    return null;
  }
}

const epilogue = initV7Epilogue({
  onReturnTo3D: () => restore3DFromEpilogue(0.88),
  onReturnToGate: () => restore3DFromEpilogue(0.13),
  onToggleAudio: () => { audioBtn.click(); return audioOn; },
  onPlayBell: () => wudangAudio.playTempleBell({ gain: 0.54, rate: 0.96, pan: 0, duckDb: -3.0 }),
  getBehaviorStats,
  captureLive3DSnapshot
});

function scrollToProgress(p, dur = 1.45) {
  if (!entered) enterExperience(false);
  cancelEntryGlide();
  cancelScrollTween();
  if (inEpilogue || epiloguePaused || (window.scrollY || 0) > getTrackMaxScroll() + 4 || document.body.classList.contains('in-epilogue')) {
    inEpilogue = false;
    epiloguePaused = false;
    document.body.classList.remove('in-epilogue');
    clear3DHoverChrome();
    stageEl.style.opacity = '';
    stageEl.style.pointerEvents = '';
    if (altRulerEl) altRulerEl.style.opacity = '';
    if (stageCaption) stageCaption.style.opacity = '';
    if (floatLabelsEl) floatLabelsEl.style.opacity = '';
    syncWindowScroll(THREE.MathUtils.clamp(p, 0, 1) * getTrackMaxScroll(), 260);
  }
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  wakeAltRuler();
  if (prefersReduced) {
    targetP = clamped;
    currentP = clamped;
    syncWindowScroll(clamped * getTrackMaxScroll(), 260);
    return;
  }
  virtualSyncUntil = Math.max(virtualSyncUntil, performance.now() + dur * 1000 + 280);
  const obj = { v: targetP };
  activeScrollTween = gsap.to(obj, {
    v: clamped,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => {
      targetP = obj.v;
      syncWindowScroll(targetP * getTrackMaxScroll(), 180);
    },
    onComplete: () => {
      activeScrollTween = null;
      targetP = clamped;
      syncWindowScroll(clamped * getTrackMaxScroll(), 240);
    }
  });
}

function renderOne3DFrame() {
  if (cinePass) composer.render();
  else renderer.render(scene, camera);
}

function reveal3DTerrace1({ glide = true } = {}) {
  if (revealed3DForRun) return;
  revealed3DForRun = true;
  cancelEntryGlide();
  cancelScrollTween();
  glPaused = false;
  entered = true;
  document.body.classList.remove('locked');
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
  gateLayer.style.opacity = '0';

  ScrollTrigger.refresh();
  const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight);
  const useGlide = glide && !prefersReduced;
  const pStart = useGlide ? 0.09 : 0.13;
  const pEnd = 0.13;

  syncWindowScroll(pStart * maxScroll, 240);

  targetP = pStart;
  currentP = pStart;
  prevP = pStart;

  const s0 = sampleRoute(pStart);
  camCurPos.copy(s0.pos);
  camCurLook.copy(s0.look);
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);

  // Ensure Terrace 1 Nine-Bend Red Wall mirror pool is active underneath the dissolve!
  setActiveTerrace(1, camera.position.z);

  // Drop first gentle welcome water ripple on Terrace 1 mirror pool as the celadon mist parts!
  const nowSec = timer.getElapsed();
  triggerRipple(mirrorTerrace1, 0.0, -9.5, 0.72, nowSec);

  updateStageUI(pStart, s0.alt);
  renderOne3DFrame();

  // Monet-100-style 2.6s silky forward water-glide arrival (p = 0.14 -> 0.25; yields instantly on user scroll/touch!)
  if (useGlide) {
    const glideObj = { p: pStart };
    entryGlideTween = gsap.to(glideObj, {
      p: pEnd,
      duration: 2.6,
      ease: 'power2.out',
      onUpdate: () => {
        targetP = glideObj.p;
        syncWindowScroll(targetP * getTrackMaxScroll(), 180);
      },
      onComplete: () => {
        entryGlideTween = null;
        targetP = pEnd;
        syncWindowScroll(pEnd * getTrackMaxScroll(), 220);
      }
    });
    entryRippleTimer = setTimeout(() => {
      entryRippleTimer = 0;
      if (!interludeActive && !glPaused) {
        triggerRipple(mirrorTerrace1, -0.35, -13.2, 0.54, timer.getElapsed());
      }
    }, 680);
  }
}

interlude = createWudangInterlude({
  frameCount: 360,
  frameUrl: (idx) => `/real_v7/prologue_mix/f${String(idx).padStart(3, '0')}.webp?v=4`,
  onReveal3D: () => {
    reveal3DTerrace1({ glide: true });
    // Advance 3D soundscape fade-in by 1.6s right as the interlude starts its 1.8s celadon dissolve (seamless audio crossfade!)
    if (preferredSound) {
      initAudio({ fadeSec: 1.6, playEntryBell: false });
    }
  },
  onComplete: () => {
    reveal3DTerrace1({ glide: false });
    interludeActive = false;
    portalZooming = false;
    glPaused = false;
    document.body.classList.remove('interlude-active');
    document.getElementById('altRuler').classList.add('visible');
    document.getElementById('stageCaption').classList.add('visible');
    document.getElementById('scrollCue').classList.add('show');
    if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
    // Ensure audio state stays synced cleanly (no jarring re-chime if already crossfading from onReveal3D!)
    if (preferredSound) {
      initAudio({ fadeSec: 1.2, playEntryBell: false });
    } else {
      audioOn = false;
      wudangAudio.setSoundEnabled(false, 0.30);
      syncAudioUI();
    }
  },
  onSoundChange: (on) => {
    preferredSound = !!on;
    audioOn = !!on;
    syncAudioUI();
  }
});

// Immediately start head-first continuous preload (f000..f047 + pre-decoded bitmaps) at startup!
pass1Preloaded = true;
interlude.preloadPass1();
if (assetsReady) {
  triggerSilentPreloadAndCompile();
}

function startPortalToInterlude({ withSound = true, instant = false } = {}) {
  if (interludeActive) return;
  if (portalZooming && !instant) return;
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
  }
  cancelEntryGlide();
  if (!heroReady) completeHeroPreloader();
  closeDrawer();

  preferredSound = !!withSound;
  // Synchronously unlock the single shared AudioContext while browser user-gesture token is active!
  wudangAudio.unlockFromGesture();
  revealed3DForRun = false;
  // Immediately pause 3D WebGL BEFORE portal zoom so the 1.45s CSS zoom & interlude launch have 100% GPU headroom!
  glPaused = true;
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');

  if (instant) {
    portalZooming = false;
    portalProgress = 1.0;
    gateLayer.style.opacity = '0';
    if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
    interludeActive = true;
    document.body.classList.add('interlude-active');
    interlude.play({ withSound: preferredSound });
    return;
  }

  // Stage 2: Butter-smooth 1.45s Ming 「治世玄岳」 Portal Zoom (scale 1.0 -> 2.35) -> launches WudangInterlude at 55%!
  portalZooming = true;
  portalProgress = 0.0;
  let kickedInterlude = false;
  const dur = prefersReduced ? 0.20 : 1.45;
  const zoomState = { t: 0 };
  gateArchWrap.style.transformOrigin = '50% 62%';

  portalTween = gsap.to(zoomState, {
    t: 1,
    duration: dur,
    ease: 'power2.inOut',
    onUpdate: () => {
      const u = zoomState.t;
      portalProgress = u;
      const archScale = 1.0 + u * 1.35; // 1.0 -> 2.35 straight through the Ming stone archway!
      const archY = u * 44;
      gateArchWrap.style.transform = `translate3d(0px, ${archY.toFixed(1)}px, 0) scale(${archScale.toFixed(4)})`;
      gatePeaks.style.transform = `translate3d(0px, ${(u * 12).toFixed(1)}px, 0) scale(${(1.0 + u * 0.42).toFixed(4)})`;
      gateCloudBand.style.transform = `translate3d(0px, ${(u * 68).toFixed(1)}px, 0) scale(${(1.0 + u * 0.28).toFixed(4)})`;
      gateLayer.style.opacity = (1.0 - THREE.MathUtils.smoothstep(u, 0.46, 0.92)).toFixed(3);

      // Soft warm mist veil swelling cleanly across the 55% interlude handoff
      if (portalFlashVeilEl) {
        const swell = THREE.MathUtils.smoothstep(u, 0.24, 0.60) * (1.0 - THREE.MathUtils.smoothstep(u, 0.72, 1.0));
        portalFlashVeilEl.style.opacity = (swell * 0.86).toFixed(3);
      }

      // Launch WudangInterlude smoothly at 55% of the 1.45s portal zoom
      if (!kickedInterlude && u >= 0.55) {
        kickedInterlude = true;
        interludeActive = true;
        document.body.classList.add('interlude-active');
        interlude.play({ withSound: preferredSound });
      }
    },
    onComplete: () => {
      portalZooming = false;
      portalTween = null;
      gateLayer.style.opacity = '0';
      if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
      if (!kickedInterlude) {
        interludeActive = true;
        document.body.classList.add('interlude-active');
        interlude.play({ withSound: preferredSound });
      }
      if (interludeActive) glPaused = true;
    }
  });
}

function replayInterlude() {
  if (interludeActive || portalZooming) return;
  closeDrawer();
  revealed3DForRun = false;
  // WudangInterlude shares the unified AudioContext and smoothly crossfades 3D stems out
  interludeActive = true;
  glPaused = true;
  document.body.classList.add('interlude-active');
  interlude.play({ withSound: preferredSound });
}

function enterExperience(autoGlide = true) {
  if (!heroReady) completeHeroPreloader();
  if (portalTween) {
    portalTween.kill();
    portalTween = null;
  }
  cancelEntryGlide();
  portalZooming = false;
  if (interludeActive) {
    interlude.skip();
    return;
  }
  if (entered) return;
  entered = true;
  glPaused = false;
  document.body.classList.remove('locked');
  document.body.classList.remove('interlude-active');
  if (heroVeilEl) heroVeilEl.classList.add('entered');
  if (entryMistVeilEl) entryMistVeilEl.classList.add('cleared');
  if (portalFlashVeilEl) portalFlashVeilEl.style.opacity = '0';
  document.getElementById('altRuler').classList.add('visible');
  document.getElementById('stageCaption').classList.add('visible');
  document.getElementById('scrollCue').classList.add('show');
  if (replayIntroBtn) replayIntroBtn.style.display = 'inline-flex';
  if (preferredSound) initAudio();
  ScrollTrigger.refresh();
  if (autoGlide) {
    scrollToProgress(0.16, 2.2);
  }
}

enterBtn.addEventListener('click', () => startPortalToInterlude({ withSound: true }));
if (enterMutedBtn) {
  enterMutedBtn.addEventListener('click', () => startPortalToInterlude({ withSound: false }));
}
if (replayIntroBtn) {
  replayIntroBtn.addEventListener('click', () => replayInterlude());
}

// Right-side Altitude Ruler direct jumps (all 7 stops: 0.00 -> 1.00 Act 5 Epilogue!)
document.querySelectorAll('.alt-stop[data-p]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (inspecting) closeDrawer();
    const p = parseFloat(btn.dataset.p || '0');
    if (p >= 0.995 && epilogueSectionEl) {
      scrollToEpilogue(false);
    } else {
      scrollToProgress(p, 1.8);
    }
  });
});

/* ============================================================================
   12. INTERACTION: RAYCASTER HOVER & MONET-GRADE MUSEUM-CINEMA INSPECTION STAGE
   ============================================================================ */
const hoverPill = document.getElementById('hoverPill');
const hoverTitle = document.getElementById('hoverTitle');
const hoverSub = document.getElementById('hoverSub');
const inspectStage = document.getElementById('inspectStage');
const insPrevBtn = document.getElementById('insPrevBtn');
const insNextBtn = document.getElementById('insNextBtn');
const insRepaintBtn = document.getElementById('insRepaintBtn');
const insExplodeBtn = document.getElementById('insExplodeBtn');
let focusMixGlobal = 0.0;
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpTargetQuat = new THREE.Quaternion();

function populateInspectStage(info, { kind, winIdx = -1 }) {
  const parts = info.title.split('·').map(s => s.trim());
  const sealMap = { artifact: '构', dragon: '香', golden_hall: '鼎', window: '赏' };
  const idxLabelMap = {
    artifact: '榫卯力学原理示意',
    dragon: '元代绝壁石雕圣迹',
    golden_hall: '大岳太和宫金殿',
    window: '武当实景鉴赏'
  };
  const idxNumMap = {
    artifact: '3D · 全木榫卯',
    dragon: '实景 · 龙头香',
    golden_hall: '环幕 · 天柱金殿',
    window: `${String(winIdx + 1).padStart(2, '0')} / ${String(WINDOWS.length).padStart(2, '0')}`
  };
  const hintMap = {
    artifact: '点击下方可动态拆解十二道全木交错梁枋<br />轻滚滚轮或按 ESC 返回云道',
    dragon: '已为你引燃绝壁青烟，近赏元代悬崖雕龙石梁<br />轻滚滚轮或按 ESC 返回云道',
    golden_hall: '近观永乐铜铸鎏金重檐庑殿金殿与金顶云海<br />轻滚滚轮或按 ESC 返回云道',
    window: '移动八卦光标可微倾画框并流光细察<br />左右键切换画窗 · 轻滚或 ESC 返回'
  };

  document.getElementById('insSeal').textContent = sealMap[kind] || '赏';
  document.getElementById('insTag').textContent = info.tag;
  document.getElementById('insTitle').textContent = parts.length > 1 ? `${parts[0]}\n${parts[1]}` : info.title;
  document.getElementById('insSub').textContent = info.sub;
  document.getElementById('insQuote').textContent = `“${info.quote}”`;
  document.getElementById('insMeta').textContent = info.meta;
  document.getElementById('insIndexLabel').textContent = idxLabelMap[kind] || '武当实景鉴赏';
  document.getElementById('insIndexNum').textContent = idxNumMap[kind] || `${String(winIdx + 1).padStart(2, '0')} / ${String(WINDOWS.length).padStart(2, '0')}`;
  document.getElementById('insHint').innerHTML = hintMap[kind] || hintMap.window;

  insPrevBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insNextBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insRepaintBtn.style.display = kind === 'window' ? 'inline-flex' : 'none';
  insExplodeBtn.style.display = kind === 'artifact' ? 'inline-flex' : 'none';

  document.body.classList.add('inspecting');
  inspectStage.classList.add('open');
  inspectStage.setAttribute('aria-hidden', 'false');
}

function inspectWindow(win, { replayInk = true } = {}) {
  const winIdx = windowEntries.findIndex(e => e.win.id === win.id);
  if (winIdx === -1) return;
  const entry = windowEntries[winIdx];

  // Golden-ratio museum framing (painting occupies ~42% center width -> generous margin from both left title & right notes!)
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(38.0 * 0.5));
  const isWide = window.innerWidth > 820;
  const wFrac = isWide ? 0.39 : 0.78;
  const hFrac = isWide ? 0.54 : 0.42;
  const maxCorridorDist = Math.abs(entry.normal.z) > 0.7 ? 9.4 : 7.35;
  const dist = Math.min(
    maxCorridorDist,
    Math.max(win.h / (2 * tanHalf * hFrac), win.w / (2 * tanHalf * camera.aspect * wFrac))
  );
  // Subtle forward lift of the painting off the wall (+0.36m) is accounted for in look/camera!
  const focusCenter = entry.basePos.clone().addScaledVector(entry.normal, 0.36);

  // Keep corridor scroll synced cleanly if switching across paintings/terraces
  if (typeof win.stopP === 'number') {
    cancelEntryGlide();
    cancelScrollTween();
    targetP = win.stopP;
    currentP = win.stopP;
    syncWindowScroll(targetP * getTrackMaxScroll(), 200);
  }
  if (replayInk) {
    entry.animVal = 0.0; // Triggers live 「白描墨稿 -> 青绿丹青 -> 真实武当」 2.8s reveal!
  }
  wheelExitGuard = performance.now();
  inspecting = {
    kind: 'window',
    win,
    entry,
    winIdx,
    camPos: focusCenter.clone().addScaledVector(entry.normal, dist),
    lookPos: focusCenter.clone()
  };
  populateInspectStage(win, { kind: 'window', winIdx });
  hoverPill.classList.remove('show');
  wudangAudio.playDaoistQing({
    gain: 0.28,
    rate: 1.02,
    pan: wudangAudio.computePanFrom3D(entry.basePos.x, entry.basePos.z, camera)
  });
}

function inspectArtifact() {
  const c = artifactGroup.position.clone();
  wheelExitGuard = performance.now();
  inspecting = {
    kind: 'artifact',
    camPos: new THREE.Vector3(c.x + 2.55, c.y + 1.05, c.z + 2.95),
    lookPos: new THREE.Vector3(c.x, c.y + 0.72, c.z)
  };
  populateInspectStage(TWELVE_BEAMS_INFO, { kind: 'artifact' });
  hoverPill.classList.remove('show');
  wudangAudio.playWoodMortise({
    exploded: false,
    gain: 0.50,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera)
  });
}

function inspectDragon() {
  const grp = acts34 && acts34.dragonArtifactGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(-3.35, TERRACE3_Y + 2.22, -144.5);
  const fwd = grp
    ? new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion).normalize()
    : new THREE.Vector3(0.53, 0, 0.85);
  wheelExitGuard = performance.now();
  cancelEntryGlide();
  cancelScrollTween();
  targetP = 0.685;
  currentP = 0.685;
  syncWindowScroll(targetP * getTrackMaxScroll(), 200);
  inspecting = {
    kind: 'dragon',
    camPos: c.clone().addScaledVector(fwd, 4.6).add(new THREE.Vector3(0, 0.12, 0)),
    lookPos: c.clone()
  };
  if (acts34 && typeof acts34.triggerDragonIncense === 'function') {
    acts34.triggerDragonIncense();
  }
  populateInspectStage(DRAGON_INFO, { kind: 'dragon' });
  hoverPill.classList.remove('show');
  wudangAudio.playTempleBell({
    gain: 0.44,
    rate: 0.94,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
    duckDb: -2.6
  });
}

function inspectGoldenHall() {
  const grp = acts34 && acts34.goldenHallGroup;
  const c = grp ? grp.position.clone() : new THREE.Vector3(0, TERRACE4_Y, -229.2);
  wheelExitGuard = performance.now();
  cancelEntryGlide();
  cancelScrollTween();
  targetP = 0.90;
  currentP = 0.90;
  syncWindowScroll(targetP * getTrackMaxScroll(), 200);
  inspecting = {
    kind: 'golden_hall',
    camPos: new THREE.Vector3(c.x, c.y + 4.55, c.z + 19.5),
    lookPos: new THREE.Vector3(c.x, c.y + 4.65, c.z)
  };
  populateInspectStage(GOLDEN_HALL_INFO, { kind: 'golden_hall' });
  hoverPill.classList.remove('show');
  wudangAudio.playTempleBell({
    gain: 0.62,
    rate: 0.88,
    pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
    duckDb: -3.4
  });
}

function closeDrawer() {
  inspecting = null;
  beamsExploded = false;
  document.body.classList.remove('inspecting');
  inspectStage.classList.remove('open');
  inspectStage.setAttribute('aria-hidden', 'true');
}

document.getElementById('insCloseBtn').addEventListener('click', closeDrawer);
insPrevBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window') return;
  const nextIdx = (inspecting.winIdx - 1 + WINDOWS.length) % WINDOWS.length;
  inspectWindow(WINDOWS[nextIdx], { replayInk: true });
});
insNextBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window') return;
  const nextIdx = (inspecting.winIdx + 1) % WINDOWS.length;
  inspectWindow(WINDOWS[nextIdx], { replayInk: true });
});
insRepaintBtn.addEventListener('click', () => {
  if (!inspecting || inspecting.kind !== 'window' || !inspecting.entry) return;
  inspecting.entry.animVal = 0.0;
  wudangAudio.playDaoistQing({ gain: 0.24, rate: 1.12, pan: 0 });
});
insExplodeBtn.addEventListener('click', () => {
  beamsExploded = !beamsExploded;
  wudangAudio.playWoodMortise({ exploded: beamsExploded, gain: 0.52, pan: 0 });
});
document.getElementById('routeBtn').addEventListener('click', () => {
  if (epilogueSectionEl) scrollToEpilogue(false);
});

window.addEventListener('keydown', (e) => {
  if (interludeActive) return;
  if (e.key === 'Escape') {
    closeDrawer();
    if (epilogue && typeof epilogue.closeShichenModal === 'function') epilogue.closeShichenModal();
    return;
  }
  if (epilogue && epilogue.getState().modalOpen) return;
  if (inspecting && inspecting.kind === 'window') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      inspectWindow(WINDOWS[(inspecting.winIdx + 1) % WINDOWS.length], { replayInk: true });
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      inspectWindow(WINDOWS[(inspecting.winIdx - 1 + WINDOWS.length) % WINDOWS.length], { replayInk: true });
      return;
    }
  }
  if (!entered || portalZooming || inspecting || inEpilogue) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    cancelEntryGlide();
    cancelScrollTween();
    targetP = THREE.MathUtils.clamp(targetP + (e.key === 'PageDown' ? 0.08 : 0.035), 0, 1);
    syncWindowScroll(targetP * getTrackMaxScroll(), 160);
    wakeAltRuler();
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    cancelEntryGlide();
    cancelScrollTween();
    targetP = THREE.MathUtils.clamp(targetP - (e.key === 'PageUp' ? 0.08 : 0.035), 0, 1);
    syncWindowScroll(targetP * getTrackMaxScroll(), 160);
    wakeAltRuler();
  }
});

window.addEventListener('pointermove', (e) => {
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (!entered || interludeActive || portalZooming || inEpilogue) return;
  if (epilogue && epilogue.getState().modalOpen) return;

  raycaster.setFromCamera(mouseNdc, camera);
  const tIdx = getActiveTerraceIdx(camera.position.z);
  const activeMirror = getActiveMirrorByIdx(tIdx);
  const activeHit = hitPlanes[tIdx - 1];
  const wh = raycaster.intersectObject(activeHit);
  if (wh.length > 0) {
    cursorWorld.copy(wh[0].point);
    if (simTime - lastRippleTs > 0.18) {
      triggerRipple(activeMirror, cursorWorld.x, cursorWorld.z, 0.55, simTime);
      lastRippleTs = simTime;
    }
  }

  if (inspecting) {
    hoverPill.classList.remove('show');
    return;
  }
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0 && hits[0].distance < 48) {
    hoveredObj = hits[0].object;
    renderer.domElement.style.cursor = 'pointer';
    const k = hoveredObj.userData.kind;
    if (k === 'artifact') {
      hoverTitle.textContent = '一柱十二梁 · 榫卯原理示意';
      hoverSub.textContent = '点击近观并拆解十二道全木榫卯梁枋';
    } else if (k === 'dragon') {
      hoverTitle.textContent = '南岩绝壁 · 天下第一龙头香';
      hoverSub.textContent = '点击引香细赏元代实景画境';
    } else if (k === 'golden_hall') {
      hoverTitle.textContent = '天柱金顶 · 永乐铜铸金殿';
      hoverSub.textContent = '点击细赏 360° 曲面实景环幕';
    } else if (hoveredObj.userData.win) {
      hoverTitle.textContent = hoveredObj.userData.win.title;
      hoverSub.textContent = '点击水墨细赏实拍与建筑解读';
    }
    hoverPill.style.left = `${e.clientX}px`;
    hoverPill.style.top = `${e.clientY}px`;
    hoverPill.classList.add('show');
  } else {
    hoveredObj = null;
    renderer.domElement.style.cursor = 'default';
    hoverPill.classList.remove('show');
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!entered || interludeActive || portalZooming || inEpilogue) return;
  if (epilogue && epilogue.getState().modalOpen) return;
  if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) return;
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNdc, camera);

  // Check painting / 3D artifact click first (only when not already inspecting!)
  if (!inspecting) {
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0 && hits[0].distance < 52) {
      const obj = hits[0].object;
      const k = obj.userData.kind;
      if (k === 'artifact') inspectArtifact();
      else if (k === 'dragon') inspectDragon();
      else if (k === 'golden_hall') inspectGoldenHall();
      else if (obj.userData.win) inspectWindow(obj.userData.win);
      return;
    }

    // Clicked open mirror water -> Trigger full 3D Taiji Ink-Gold Ripple + Rising Pearls + Pentatonic Chime!
    const tIdx = getActiveTerraceIdx(camera.position.z);
    const activeMirror = getActiveMirrorByIdx(tIdx);
    const activeHit = hitPlanes[tIdx - 1];
    const wh = raycaster.intersectObject(activeHit);
    if (wh.length > 0 && wh[0].distance < 65) {
      const pt = wh[0].point;
      let inWater = false;
      if (tIdx === 1) inWater = (pt.x > -4.2 && pt.x < 5.4 && pt.z < 5.5 && pt.z > -50.0);
      else if (tIdx === 2) inWater = (pt.x > -4.2 && pt.x < 4.2 && pt.z < -66.5 && pt.z > -100.8);
      else if (tIdx === 3) inWater = (pt.x > -4.6 && pt.x < 4.8 && pt.z < -121.2 && pt.z > -162.0);
      else inWater = (pt.x > -12.4 && pt.x < 12.4 && pt.z < -184.5 && pt.z > -237.0);
      if (inWater) {
        spawnWaterClickFX(pt.x, activeMirror.yPos, pt.z, activeMirror, simTime);
      }
    }
  } else {
    closeDrawer();
  }
});

/* ============================================================================
   13. UI SYNC, AUTO-FADE EDGE RULER, DAOIST BAGUA CURSOR, POETIC LIGHT-CURTAINS
   ============================================================================ */
const gateLayer = document.getElementById('gateLayer');
const gateArchWrap = document.getElementById('gateArchWrap');
const gatePeaks = document.getElementById('gatePeaks');
const gateCloudBand = document.getElementById('gateCloudBand');
const altRulerEl = document.getElementById('altRuler');
const altReadoutNum = document.getElementById('altReadoutNum');
const altReadoutPlace = document.getElementById('altReadoutPlace');
const altFill = document.getElementById('altFill');
const altStops = Array.from(document.querySelectorAll('.alt-stop[data-p]'));
const stageCaption = document.getElementById('stageCaption');
const scrollCue = document.getElementById('scrollCue');

// Auto-fade right Altitude Ruler (labels gracefully retract to thin hairline 1.9s after scrolling stops!)
let altWakeTimer = 0;
function wakeAltRuler() {
  if (!altRulerEl) return;
  altRulerEl.classList.add('awake');
  clearTimeout(altWakeTimer);
  altWakeTimer = setTimeout(() => {
    if (altRulerEl) altRulerEl.classList.remove('awake');
  }, 1900);
}

// Auto-fade bottom-left caption description after 4.2s so mirror water stays 100% unobstructed!
let capRestTimer = 0;
function wakeStageCaption() {
  if (!stageCaption) return;
  stageCaption.classList.remove('resting');
  clearTimeout(capRestTimer);
  capRestTimer = setTimeout(() => {
    if (stageCaption) stageCaption.classList.add('resting');
  }, 4200);
}

// Update 3D World-Space Calligraphic Light-Curtains (Monet-100 spatial reveal/dissolve + cursor UV lens + water reflection!)

// 3D-Projected Clickable Floating Artwork Cues (Monet-100 style · pulsing beacon · ZERO boxes!)
const floatLabelsEl = document.getElementById('floatLabels');
const floatLabelNodes = windowEntries.map((we) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'fl-tag';
  const shortTitle = we.win.title.split('·')[0].trim();
  const altMatch = we.win.tag.match(/(\d+M)/);
  const altStr = altMatch ? altMatch[1] : `${we.win.altitudeM || 720}M`;
  el.innerHTML = `<em>${shortTitle}</em><small><i class="fl-dot"></i>点击入画细赏 · ${altStr}</small>`;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectWindow(we.win);
    }
  });
  if (floatLabelsEl) floatLabelsEl.appendChild(el);
  return { el, kind: 'window', we };
});
// Also add clickable beacon cues for the 3D 「一柱十二梁」, 「南岩龙头香」, and 「天柱金殿」!
if (floatLabelsEl) {
  const artEl = document.createElement('button');
  artEl.type = 'button';
  artEl.className = 'fl-tag';
  artEl.innerHTML = `<em>一柱十二梁</em><small><i class="fl-dot"></i>点击拆解 3D 榫卯</small>`;
  artEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectArtifact();
    }
  });
  floatLabelsEl.appendChild(artEl);
  floatLabelNodes.push({ el: artEl, kind: 'artifact' });

  const dragonEl = document.createElement('button');
  dragonEl.type = 'button';
  dragonEl.className = 'fl-tag';
  dragonEl.innerHTML = `<em>南岩龙头香</em><small><i class="fl-dot"></i>点击细赏元代绝壁实景 · 1050M</small>`;
  dragonEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectDragon();
    }
  });
  floatLabelsEl.appendChild(dragonEl);
  floatLabelNodes.push({ el: dragonEl, kind: 'dragon' });

  const hallEl = document.createElement('button');
  hallEl.type = 'button';
  hallEl.className = 'fl-tag';
  hallEl.innerHTML = `<em>天柱金殿</em><small><i class="fl-dot"></i>点击细赏曲面实景环幕 · 1612M</small>`;
  hallEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue) {
      inspectGoldenHall();
    }
  });
  floatLabelsEl.appendChild(hallEl);
  floatLabelNodes.push({ el: hallEl, kind: 'golden_hall' });
}
const projVec = new THREE.Vector3();

function updateFloatingArtworkLabels() {
  if (!floatLabelsEl) return;
  const modalOpen = Boolean(epilogue && epilogue.getState().modalOpen);
  const show = entered && !interludeActive && !portalZooming && !inspecting && !inEpilogue && !modalOpen;
  for (const item of floatLabelNodes) {
    if (!show) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    let maxDist = 23.5;
    if (item.kind === 'artifact') {
      projVec.set(artifactGroup.position.x, artifactGroup.position.y + 1.82, artifactGroup.position.z);
    } else if (item.kind === 'dragon') {
      const dp = acts34 && acts34.dragonArtifactGroup ? acts34.dragonArtifactGroup.position : new THREE.Vector3(-3.52, TERRACE3_Y + 2.02, -144.8);
      projVec.set(dp.x, dp.y + 1.82, dp.z);
      maxDist = 24.5;
    } else if (item.kind === 'golden_hall') {
      const hp = acts34 && acts34.goldenHallGroup ? acts34.goldenHallGroup.position : new THREE.Vector3(0, TERRACE4_Y, -229.2);
      projVec.set(hp.x, hp.y + 7.15, hp.z);
      maxDist = 38.0;
    } else {
      const w = item.we.win;
      projVec.set(w.pos[0], w.pos[1] + w.h * 0.5 + 0.56, w.pos[2]);
    }
    const dist = projVec.distanceTo(camera.position);
    projVec.project(camera);
    if (projVec.z >= 1 || dist > maxDist || dist < 4.2) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
    if (sx < 60 || sx > window.innerWidth - 110 || sy < 65 || sy > window.innerHeight - 95) {
      item.el.style.opacity = '0';
      item.el.classList.remove('is-live');
      continue;
    }
    const fadeStart = maxDist - 6.0;
    const op = THREE.MathUtils.smoothstep(dist, 4.2, 7.6) * (1.0 - THREE.MathUtils.smoothstep(dist, fadeStart, maxDist)) * 0.94;
    const sc = THREE.MathUtils.clamp(1.06 - dist * 0.014, 0.80, 1.0);
    item.el.style.opacity = op.toFixed(3);
    item.el.classList.toggle('is-live', op > 0.25);
    item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${sc.toFixed(3)})`;
  }
}

// Custom Daoist Taiji-Bagua SVG Cursor Controller (太极八卦悬墨光标!)
const baguaCursorEl = document.getElementById('baguaCursor');
const bgCoreEl = document.getElementById('bgCore');
const bgRingEl = document.getElementById('bgRing');
const bgPulseEl = document.getElementById('bgPulse');
const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
let bgX = -100, bgY = -100, bgRingX = -100, bgRingY = -100, bgVisible = false;
if (finePointer && baguaCursorEl) {
  document.body.classList.add('bagua-on');
  window.addEventListener('pointermove', (e) => {
    if (inEpilogue) {
      if (bgVisible) {
        bgVisible = false;
        baguaCursorEl.classList.remove('visible', 'is-hot');
      }
      return;
    }
    bgX = e.clientX;
    bgY = e.clientY;
    if (!bgVisible) {
      bgVisible = true;
      bgRingX = bgX;
      bgRingY = bgY;
      baguaCursorEl.classList.add('visible');
    }
    const hotEl = e.target && e.target.closest && e.target.closest('button, a, .alt-stop');
    const shichenOpen = Boolean(epilogue && epilogue.getState().modalOpen);
    baguaCursorEl.classList.toggle('is-hot', Boolean(hoveredObj || hotEl));
    baguaCursorEl.classList.toggle('is-dark-bg', Boolean(interludeActive || !entered || inspecting || shichenOpen));
  }, { passive: true });
  document.addEventListener('mouseleave', () => {
    bgVisible = false;
    baguaCursorEl.classList.remove('visible');
  });
  window.addEventListener('pointerdown', (e) => {
    if (!bgPulseEl || inEpilogue) return;
    bgPulseEl.style.setProperty('--px', `${e.clientX}px`);
    bgPulseEl.style.setProperty('--py', `${e.clientY}px`);
    bgPulseEl.classList.remove('fire');
    void bgPulseEl.offsetWidth;
    bgPulseEl.classList.add('fire');
  }, { passive: true });
}

let activeStageIdx = -1;
function updateStageUI(p, alt) {
  lastKnownAlt = alt;
  altReadoutNum.textContent = `ALT ${alt}M`;
  altFill.style.height = `${Math.round(THREE.MathUtils.clamp(p, 0, 1) * 100)}%`;
  if (p > 0.16 && scrollCue) scrollCue.classList.remove('show');

  const st = STAGES.find(s => p <= s.maxP) || STAGES[STAGES.length - 1];
  if (st.idx !== activeStageIdx) {
    activeStageIdx = st.idx;
    altReadoutPlace.textContent = st.place;
    altStops.forEach((b, i) => b.classList.toggle('active', i === st.idx));
    wakeAltRuler();
    wakeStageCaption();
    stageCaption.classList.add('morphing');
    setTimeout(() => {
      document.getElementById('capKicker').textContent = st.kicker;
      document.getElementById('capTitle').textContent = st.title;
      document.getElementById('capDesc').textContent = st.desc;
      stageCaption.classList.remove('morphing');
    }, 220);
  }
}

// EMA adaptive DPR guard (Monet 100 technique)
let emaMs = 16.6;
let lowCount = 0;

const timer = new THREE.Timer();
timer.connect(document);
let simTime = 0;
const curFog = new THREE.Color();
const curWaterTint = new THREE.Color();
const tintAct1 = new THREE.Color(0x5c798c);
const tintAct2 = new THREE.Color(0x6e8fa3);
const tintAct3 = new THREE.Color(0x4b6374);
const tintAct4 = new THREE.Color(0x988164);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});

let lastCascadeRipple = 0;
renderer.setAnimationLoop(() => {
  if (document.hidden) return;
  timer.update();
  const rawDt = Math.min(0.5, timer.getDelta());
  const dt = Math.min(0.05, rawDt);
  simTime += dt;
  const t = simTime;

  // Always drive smooth 00 -> 100 preloader odometer until ready (wall-clock dt so low-FPS GPUs never stall!)
  if (!heroReady) updatePreloader(rawDt);

  // Update custom Daoist Taiji-Bagua cursor even while interlude plays!
  if (bgVisible && bgCoreEl && bgRingEl) {
    bgCoreEl.style.transform = `translate3d(${bgX}px, ${bgY}px, 0)`;
    bgRingX += (bgX - bgRingX) * Math.min(1, dt * 11.5);
    bgRingY += (bgY - bgRingY) * Math.min(1, dt * 11.5);
    bgRingEl.style.transform = `translate3d(${bgRingX.toFixed(1)}px, ${bgRingY.toFixed(1)}px, 0)`;
  }

  // Sync 3D -> 2D Epilogue fade & pause state before skipping WebGL work
  syncEpilogueScrollState();

  // Pause 3D WebGL loop while fullscreen WudangInterlude plays, Shichen postcard modal is open, OR reading 2D Epilogue (100% GPU savings!)
  if (glPaused || epiloguePaused || (epilogue && epilogue.getState().modalOpen)) return;

  // Keep full native DPR on desktop for crisp MSAA visual perfection (only gently throttle on severe mobile lag)
  emaMs = emaMs * 0.94 + (dt * 1000) * 0.06;
  if (isMobile && emaMs > 34.0) {
    lowCount++;
    if (lowCount > 60 && curDpr > 1.15) {
      curDpr = Math.max(1.15, curDpr - 0.12);
      renderer.setPixelRatio(curDpr);
      lowCount = 0;
    }
  } else lowCount = 0;

  // 1. Brisk, fluid single-stage virtual scroll inertia across all 3 stairways (immediate wheel response, velvety deceleration!)
  const onStair1 = THREE.MathUtils.smoothstep(currentP, 0.29, 0.34) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.37, 0.41));
  const onStair2 = THREE.MathUtils.smoothstep(currentP, 0.53, 0.57) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.60, 0.63));
  const onStair3 = THREE.MathUtils.smoothstep(currentP, 0.72, 0.76) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.80, 0.83));
  const onStairs = Math.max(onStair1, onStair2, onStair3);
  const dampRate = THREE.MathUtils.lerp(7.2, 4.8, onStairs);
  currentP += (targetP - currentP) * (1.0 - Math.exp(-dampRate * dt));
  const vel = Math.abs(currentP - prevP) / Math.max(dt, 0.001);
  prevP = currentP;

  // Smooth mouse parallax
  mouseSmooth.lerp(mouseNdc, Math.min(1, dt * 4.5));

  // 2. Drive the 4-layer real 「治世玄岳」 stone paifang hero parallax before entry; stay cleanly hidden once entered!
  if (!portalZooming) {
    if (entered || revealed3DForRun || interludeActive) {
      gateLayer.style.opacity = '0';
    } else {
      const px = -mouseSmooth.x * 16;
      const py = mouseSmooth.y * 10;
      gateArchWrap.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(1.0000)`;
      gatePeaks.style.transform = `translate3d(${(px * 0.4).toFixed(1)}px, ${(py * 0.4).toFixed(1)}px, 0) scale(1.0000)`;
      gateCloudBand.style.transform = `translate3d(${(-px * 1.3 + Math.sin(t * 0.35) * 20).toFixed(1)}px, 0.0px, 0)`;
      gateLayer.style.opacity = '1.000';
    }
  }

  // 3. Camera spline pose (low water skim -> focus weave -> physical climb -> elevated mirror!)
  const sample = sampleRoute(currentP);
  updateStageUI(currentP, sample.alt);

  const desiredPos = inspecting ? inspecting.camPos : sample.pos.clone();
  const desiredLook = inspecting ? inspecting.lookPos : sample.look.clone();
  if (portalZooming) {
    // Subtle 3D forward glide straight down the imperial axis during the 1.7s portal zoom
    desiredPos.set(0, 1.42 + portalProgress * 0.06, 5.4 - portalProgress * 7.2);
    desiredLook.set(0.0, 1.74, -26.0);
  } else if (!inspecting) {
    // Restrained central-axis breathing parallax (keeps Zixiao Archway & corridor rock-steady on axis!)
    desiredPos.x += mouseSmooth.x * 0.14;
    desiredPos.y += mouseSmooth.y * 0.10 + Math.sin(t * 0.9) * 0.016;
    desiredLook.x += mouseSmooth.x * 0.36;
    desiredLook.y += mouseSmooth.y * 0.28;
  }
  const camTight = inspecting ? 5.0 : 12.0;
  camCurPos.lerp(desiredPos, 1.0 - Math.exp(-camTight * dt));
  camCurLook.lerp(desiredLook, 1.0 - Math.exp(-camTight * dt));
  camera.position.copy(camCurPos);
  camera.lookAt(camCurLook);

  // Update 3D world-space calligraphic light-curtains & archway portal veil + 3D artwork labels!
  update3DLightCurtains(t, dt);
  updateFloatingArtworkLabels();

  // Dynamic cinematic FOV bloom: opens gently on Nanyan cliffside overlook & expands majestically at 1612M Golden Summit!
  const cliffFovBoost = THREE.MathUtils.smoothstep(currentP, 0.54, 0.64) * (1.0 - THREE.MathUtils.smoothstep(currentP, 0.73, 0.80)) * 2.4;
  const summitFovBoost = THREE.MathUtils.smoothstep(currentP, 0.80, 0.92) * 5.8;
  const targetFov = inspecting ? 38.0 : (44.5 + cliffFovBoost + summitFovBoost + Math.min(vel * 6.5, 2.0));
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4.2);
    camera.updateProjectionMatrix();
  }

  // 4. Seamless Overlapping Multi-Reflector Handoff across ALL 4 Elevated Mirror Terraces (ZERO snap-switch!)
  const activeTIdx = getActiveTerraceIdx(camera.position.z);
  setActiveTerrace(activeTIdx, camera.position.z);
  const activeMirrorNow = getActiveMirrorByIdx(activeTIdx);

  // Gently track skyDome & outer 72-peaks mountain rings with true depth-ordered parallax (far slower than mid!)
  skyDome.position.set(0, 6 + camera.position.y * 0.55, -45 + camera.position.z * 0.88);
  for (const mr of mountainRingEntries) {
    mr.mesh.position.z = mr.baseZ + camera.position.z * mr.parallaxZ;
    mr.mesh.position.y = mr.baseY + camera.position.y * 0.42;
  }

  // Periodic subtle walking wake ripples + cascade splash ripples at foot of Terrace 1 stairs!
  const onMirrorPool =
    (activeTIdx === 1 && camera.position.z > -49) ||
    (activeTIdx === 2 && camera.position.z < -67 && camera.position.z > -100.5) ||
    (activeTIdx === 3 && camera.position.z < -122 && camera.position.z > -161.5) ||
    (activeTIdx === 4 && camera.position.z < -185);
  if (vel > 0.010 && t - lastWakeTs > 0.42 && onMirrorPool) {
    triggerRipple(activeMirrorNow, camera.position.x, camera.position.z - 2.4, 0.42, t);
    lastWakeTs = t;
  }
  if (activeTIdx === 1 && t - lastCascadeRipple > 0.65) {
    triggerRipple(mirrorTerrace1, -4.4, STAIR_Z0 + 0.6, 0.46, t);
    triggerRipple(mirrorTerrace1, 4.4, STAIR_Z0 + 0.6, 0.46, t);
    lastCascadeRipple = t;
  }

  // 5. Full 5-Act Atmospheric Progression:
  //    Act 1 (晓雾天青) -> Act 2 (巳时晴岚) -> Act 3 (苍茫崖雾) -> Three-Heaven-Gates (浓雾 0.028) -> Act 4 (金顶破晓 0.0058)!
  const morningMix = THREE.MathUtils.smoothstep(currentP, 0.34, 0.48);
  const nanyanEnter = THREE.MathUtils.smoothstep(currentP, 0.54, 0.64);
  const summitMix = THREE.MathUtils.smoothstep(currentP, 0.78, 0.86);
  const nanyanMix = nanyanEnter * (1.0 - summitMix);
  const mistGateMix = Math.exp(-Math.pow((currentP - 0.765) / 0.042, 2));

  curFog.copy(FOG_ACT1).lerp(FOG_ACT2, morningMix);
  curFog.lerp(FOG_ACT3, nanyanEnter);
  curFog.lerp(FOG_ACT4, summitMix);
  curFog.lerp(FOG_MIST_GATE, mistGateMix * 0.68);

  let baseDensity = THREE.MathUtils.lerp(0.0044, 0.0036, morningMix);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0042, nanyanEnter);
  baseDensity = THREE.MathUtils.lerp(baseDensity, 0.0024, summitMix);
  const finalDensity = THREE.MathUtils.lerp(baseDensity, 0.0068, mistGateMix);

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
    u.uCursorWorld.value.copy(cursorWorld);
    u.uMorningMix.value = Math.max(morningMix, summitMix);
  }
  // Sync 5-Act Sun Direction, Color, Dynamic Camera-Following Soft Shadow Frustum & Dual Poly Haven HDRI IBL!
  const sunX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.56, -0.40, morningMix), -0.32, summitMix);
  const sunY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.58, 0.78, morningMix), 0.44, summitMix);
  const sunZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.34, 0.28, morningMix), -0.82, summitMix);
  curSunDir.set(sunX, sunY, sunZ).normalize();
  curSunColor.setRGB(
    THREE.MathUtils.lerp(1.04, 1.24, summitMix),
    THREE.MathUtils.lerp(0.95, 0.96, summitMix),
    THREE.MathUtils.lerp(0.80, 0.66, summitMix)
  );
  dirLight.color.setRGB(
    THREE.MathUtils.lerp(1.0, 1.0, summitMix),
    THREE.MathUtils.lerp(0.95, 0.86, summitMix),
    THREE.MathUtils.lerp(0.85, 0.64, summitMix)
  );
  dirLight.intensity = THREE.MathUtils.lerp(1.95, 2.35, Math.max(morningMix * 0.5, summitMix));
  hemiLight.intensity = THREE.MathUtils.lerp(1.22, 1.45, Math.max(morningMix * 0.6, summitMix));

  // Texel-snapped dynamic shadow frustum tracking the camera cleanly across all 240m of Wudang!
  const sSnap = 0.25;
  const stx = Math.round(camera.position.x / sSnap) * sSnap;
  const sty = Math.round(camera.position.y / sSnap) * sSnap;
  const stz = Math.round((camera.position.z - 12.0) / sSnap) * sSnap;
  dirLight.target.position.set(stx, sty, stz);
  dirLight.position.set(stx + curSunDir.x * 36.0, sty + curSunDir.y * 36.0, stz + curSunDir.z * 36.0);

  // Swap Poly Haven 1K HDRI cleanly inside Three-Heaven-Gates clouds (Dawn Acts 1-3 <-> Sunrise Act 4)
  if (summitMix >= 0.48 && envSunriseTex && activeEnvKey !== 'sunrise') {
    scene.environment = envSunriseTex;
    activeEnvKey = 'sunrise';
  } else if (summitMix < 0.42 && envDawnTex && activeEnvKey !== 'dawn') {
    scene.environment = envDawnTex;
    activeEnvKey = 'dawn';
  }
  scene.environmentIntensity = THREE.MathUtils.lerp(0.84, 1.18, summitMix);

  for (const am of archMats) {
    am.uniforms.uFogColor.value.copy(curFog);
    am.uniforms.uFogDensity.value = finalDensity;
    am.uniforms.uMorningMix.value = morningMix;
    am.uniforms.uDawnMix.value = summitMix;
    am.uniforms.uSunDir.value.copy(curSunDir);
    am.uniforms.uSunColor.value.copy(curSunColor);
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

  // Update Sculptural Acts 3 & 4 (Dragon incense smoke, parting Three-Heaven-Gates mist, Golden Summit cloud-sea & dawn rays!)
  if (acts34) {
    acts34.update(t, dt, camera.position, { nanyanMix, mistGateMix, summitMix });
    if (typeof acts34.setFog === 'function') {
      acts34.setFog(curFog, finalDensity);
    }
  }

  // Interactive 2D water physics for floating Wudang ginkgo leaves (cursor push + gentle breeze return!)
  for (const lf of floatingLeaves) {
    const p = lf.mesh.position;
    if ((lf.isUpper && activeTIdx === 2) || (!lf.isUpper && activeTIdx === 1)) {
      const dx = p.x - cursorWorld.x;
      const dz = p.z - cursorWorld.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.02 && d < 2.3) {
        const push = (1.0 - d / 2.3) * 1.65 * dt;
        lf.vx += (dx / d) * push;
        lf.vz += (dz / d) * push;
      }
      // Subtle camera wake push when gliding through the mirror pool
      const cdx = p.x - camera.position.x;
      const cdz = p.z - (camera.position.z - 2.0);
      const cd = Math.hypot(cdx, cdz);
      if (vel > 0.01 && cd > 0.05 && cd < 2.2) {
        const wp = (1.0 - cd / 2.2) * vel * 3.8 * dt;
        lf.vx += (cdx / cd) * wp;
        lf.vz += (cdz / cd) * wp;
      }
    }
    const tx = lf.homeX + Math.sin(t * 0.28 + lf.ph) * 0.24;
    const tz = lf.homeZ + Math.cos(t * 0.22 + lf.ph) * 0.20;
    lf.vx += (tx - p.x) * 0.35 * dt;
    lf.vz += (tz - p.z) * 0.35 * dt;
    lf.vx *= Math.exp(-dt * 2.4);
    lf.vz *= Math.exp(-dt * 2.4);
    p.x += lf.vx * dt;
    p.z += lf.vz * dt;
    lf.mesh.rotation.z += lf.angV * dt + (lf.vx - lf.vz) * 0.35 * dt;
  }

  // Ethereal levitating cloud stepping stones & slowly rotating Taiji-Bagua cloud array + archway halo!
  for (const fs of floatingSteps) {
    fs.grp.position.y = fs.baseY + Math.sin(t * 1.05 + fs.phase) * 0.028;
  }
  taijiBridgeArray.rotation.z = t * 0.14;
  archHaloMesh.rotation.z = -t * 0.10;

  // Animate 3D Water-Click Ceremony (Taiji-Bagua Water Mandalas, Rising Mist-Lotus Crowns & Bokeh Pearls!)
  for (const wr of waterClickRings) {
    if (!wr.mesh.visible) continue;
    const age = (t - wr.startTime) / WATER_RING_DUR;
    if (age >= 1.0) {
      wr.mesh.visible = false;
      wr.spire.visible = false;
    } else {
      wr.mat.uniforms.uAge.value = age;
      wr.mat.uniforms.uTime.value = t;
      wr.spireMat.uniforms.uAge.value = age;
      wr.spireMat.uniforms.uTime.value = t;
      wr.spire.rotation.y = Math.atan2(camera.position.x - wr.spire.position.x, camera.position.z - wr.spire.position.z);
    }
  }
  waterSplashMat.uniforms.uTime.value = t;
  waterSplashMat.uniforms.uPixelRatio.value = curDpr;

  // Living breathing palace paintings + Monet-grade 3D detach/tilt, live Xuan-paper ink-wash bloom & cursor loupe!
  focusMixGlobal = THREE.MathUtils.damp(focusMixGlobal, inspecting ? 1.0 : 0.0, 4.5, dt);
  if (inspecting && inspecting.kind === 'window') {
    raycaster.setFromCamera(mouseNdc, camera);
  }
  for (const we of windowEntries) {
    const isFocused = Boolean(inspecting && inspecting.kind === 'window' && inspecting.win === we.win);
    const targetH = (hoveredObj === we.plane || isFocused) ? 1.0 : 0.0;
    we.hoverVal += (targetH - we.hoverVal) * Math.min(1, dt * 5.0);
    we.inspectMix = THREE.MathUtils.damp(we.inspectMix, isFocused ? 1.0 : 0.0, 5.2, dt);

    // Advance live Song-painting Xuan-paper ink-line -> mineral brushwork -> real photo reveal over 2.8s!
    if (isFocused) {
      we.animVal = Math.min(1.0, we.animVal + dt / 2.85);
    } else if (we.inspectMix < 0.02) {
      we.animVal = 1.0;
    }

    // Physical 3D detachment (+0.36m off wall) + sculptural Bagua-cursor 3D tilt during inspection!
    // Wall-mounted picture lamp stays anchored in mountGrp, and wall SDF contact shadow softens via spotLiftArr!
    const lift = we.inspectMix * 0.36;
    if (typeof we.winIdx === 'number' && we.winIdx < MAX_SPOTS) {
      spotLiftArr[we.winIdx] = we.inspectMix;
    }
    we.group.position.copy(we.basePos).addScaledVector(we.normal, lift);
    const targetTX = isFocused ? mouseSmooth.x * 0.062 : 0.0;
    const targetTY = isFocused ? -mouseSmooth.y * 0.042 : 0.0;
    we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
    we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
    tmpEuler.set(we.tiltY, we.tiltX, 0);
    tmpQuat.setFromEuler(tmpEuler);
    tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
    we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));

    // Breathing antique-gold museum frame highlight + overhead gallery spotlight cone (signals clickability!)
    const distW = Math.hypot(camera.position.x - we.win.pos[0], camera.position.z - we.win.pos[2]);
    const nearBeacon = (1.0 - THREE.MathUtils.smoothstep(distW, 12.0, 25.0)) * (1.0 - we.inspectMix);
    const frameBreath = 0.5 + 0.5 * Math.sin(t * 2.1 + we.win.pos[2] * 0.4);
    const glowAmt = Math.max(nearBeacon * (0.36 + 0.34 * frameBreath), we.hoverVal * 0.95, we.inspectMix * 0.72);
    we.frameMat.emissive.setHex(0xe2b155);
    we.frameMat.emissiveIntensity = glowAmt * 0.56;
    we.spotConeMat.uniforms.uTime.value = t;
    we.spotConeMat.uniforms.uIntensity.value = (nearBeacon * 0.24 + we.hoverVal * 0.16) * (1.0 - we.inspectMix);

    // Cursor UV optical loupe & warm gallery beam on focused painting
    const cv = we.mat.uniforms.uCurUv.value;
    if (isFocused) {
      const pHit = raycaster.intersectObject(we.plane, false)[0];
      if (pHit && pHit.uv) {
        cv.x = THREE.MathUtils.damp(cv.x, pHit.uv.x, 8.5, dt);
        cv.y = THREE.MathUtils.damp(cv.y, pHit.uv.y, 8.5, dt);
        cv.z = THREE.MathUtils.damp(cv.z, 1.0, 5.0, dt);
      } else {
        cv.z = THREE.MathUtils.damp(cv.z, 0.0, 3.5, dt);
      }
    } else {
      cv.z = THREE.MathUtils.damp(cv.z, 0.0, 5.0, dt);
    }

    const otherDim = (inspecting && !isFocused) ? 0.35 : 1.0;
    const targetLit = (1.0 - THREE.MathUtils.smoothstep(distW, 8.0, 26.0)) * otherDim;
    we.litVal += (targetLit - we.litVal) * Math.min(1, dt * 3.5);
    we.mat.uniforms.uTime.value = t;
    we.mat.uniforms.uHover.value = we.hoverVal;
    we.mat.uniforms.uLit.value = isFocused ? 1.0 : Math.max(we.litVal, we.hoverVal);
    we.mat.uniforms.uInspect.value = we.inspectMix;
    we.mat.uniforms.uAnim.value = we.animVal;
    we.mat.uniforms.uParallax.value.set(mouseSmooth.x, mouseSmooth.y);
    we.mat.uniforms.uFogColor.value.copy(curFog);
  }

  // Rotating & explodable high-detail baked-AO 3D 「一柱十二梁」 mortise-and-tenon model!
  beamsCore.rotation.y = t * 0.24;
  beamsExplodeVal += ((beamsExploded ? 1.0 : 0.0) - beamsExplodeVal) * Math.min(1, dt * 4.5);
  if (isBeamsGlbLoaded() && glbMovables.length > 0) {
    const beamE = THREE.MathUtils.smoothstep(beamsExplodeVal, 0.08, 1.0);
    for (const m of glbMovables) {
      if (m.kind === 'beam') {
        m.obj.position.x = m.basePos.x + m.dirX * beamE * 0.44;
        m.obj.position.z = m.basePos.z + m.dirZ * beamE * 0.44;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * beamE * 0.14;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + beamE * 0.36;
      }
    }
  } else {
    for (const b of twelveBeams) {
      b.mesh.position.x = b.dirX * beamsExplodeVal * 0.42;
      b.mesh.position.z = b.dirZ * beamsExplodeVal * 0.42;
      b.mesh.position.y = b.baseY + (b.tier - 1) * beamsExplodeVal * 0.26;
    }
  }

  // Silent personal dwell tracker for 「武当云海时辰帖」 behavior memory
  if (entered && !interludeActive && !portalZooming && !inEpilogue) {
    if (activeStageIdx >= 0) {
      dwellByStage[activeStageIdx] = (dwellByStage[activeStageIdx] || 0) + dt;
    }
    if (inspecting) {
      const k = inspecting.kind === 'window' && inspecting.win
        ? inspecting.win.id
        : (inspecting.kind === 'dragon' ? DRAGON_INFO.id : (inspecting.kind === 'golden_hall' ? GOLDEN_HALL_INFO.id : 'twelve_beams'));
      dwellByWindow[k] = (dwellByWindow[k] || 0) + dt * 3.0;
    } else if (vel < 0.045) {
      let nearestId = null;
      let nearestD = 11.5;
      for (const we of windowEntries) {
        const d = Math.hypot(camera.position.x - we.win.pos[0], camera.position.z - we.win.pos[2]);
        if (d < nearestD) {
          nearestD = d;
          nearestId = we.win.id;
        }
      }
      if (nearestId) dwellByWindow[nearestId] = (dwellByWindow[nearestId] || 0) + dt;
    }
  }

  // Show Act 4 Floating 1-Second Press-and-Hold Taiji Shichen Talisman Trigger cleanly on Golden Summit!
  if (epilogue) {
    epilogue.setSummitTriggerVisible(
      entered && currentP >= 0.84 && currentP <= 0.96 && !inspecting && !interludeActive && !inEpilogue
    );
  }

  // Unified Spatial Equal-Power 5-Act Crossfade (throttled ~20Hz AudioParam updates, zero 60fps spam)
  if (audioOn && !inEpilogue) {
    wudangAudio.updateScene3DMix({
      currentP,
      altitudeM: sample.alt,
      morningMix,
      nanyanEnter,
      nanyanMix,
      mistGateMix,
      summitMix,
      elapsedSec: t
    });

    // Crisp Daoist qing accent upon arriving at Act 2 Zixiao Palace
    if (morningMix > 0.65 && lastChimeTerrace < 1) {
      lastChimeTerrace = 1;
      wudangAudio.playDaoistQing({ gain: 0.26, rate: 0.98, pan: 0.12 });
    } else if (currentP < 0.20) {
      lastChimeTerrace = 0;
    }
  }

  // Post-processing subtle cloud-parting mist at Gate (p~0.09), Taiji Bridge (p~0.35), Three-Heaven-Gates (p~0.765) & focus!
  if (cinePass) {
    const gateMist = Math.exp(-Math.pow((currentP - 0.09) / 0.045, 2)) * 0.45;
    const stairMist = Math.exp(-Math.pow((currentP - 0.35) / 0.05, 2)) * 0.30;
    const heavenMist = mistGateMix * 0.16;
    const focusBreath = Math.sin(Math.PI * THREE.MathUtils.clamp(focusMixGlobal, 0, 1)) * 0.24;
    cinePass.uniforms.uTime.value = t;
    cinePass.uniforms.uPortalMist.value = Math.max(gateMist, stairMist, heavenMist, focusBreath);
    cinePass.uniforms.uInspectVig.value = focusMixGlobal;
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
});

// Clean GPU resource disposal on page unload to prevent WebGL context & render-target leaks
window.addEventListener('pagehide', () => {
  try {
    renderer.setAnimationLoop(null);
    if (pmremGen) pmremGen.dispose();
    if (envFallbackTex) envFallbackTex.dispose();
    if (envDawnTex) envDawnTex.dispose();
    if (envSunriseTex) envSunriseTex.dispose();
    if (tileMaps) {
      if (tileMaps.diff) tileMaps.diff.dispose();
      if (tileMaps.nor) tileMaps.nor.dispose();
      if (tileMaps.rough) tileMaps.rough.dispose();
    }
    if (composerTarget) composerTarget.dispose();
    if (composer) composer.dispose();
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') m.dispose();
        }
      }
    });
    renderer.dispose();
  } catch (_) {}
});
