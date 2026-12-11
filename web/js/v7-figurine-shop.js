/**
 * Wudang Craft Atelier — Pure 3D Cultural-Creative Concept Exhibit Vitrine
 * 《青云问道 · 武当》终章 · 「武当造物 · 文创衍生展藏馆」
 *
 * 100% Zero AI Images · Zero Form Inputs · Zero E-Commerce Chrome:
 *   01. 南岩小飞鼠 · 红白鼯鼠潮玩手办 (/models/wudang_feishu.glb)
 *   02. 云深见势 · 宋墨太极宗师雕像   (/models/wudang_taiji_master.glb)
 *   03. 天柱玄武 · 水火既济镇山铜塑   (/models/wudang_xuanwu.glb)
 *   04. 一柱十二梁 · 纯木榫卯文创模型 (/twelve_beams_baked.glb?v=5)
 *   05. 武当云海时辰笺 · 鎏金明信片   (Live 3D double-sided gilded-edge card on easel)
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { wudangAudio } from './v7-audio-engine.js?v=1';
import {
  V7_MOTIFS,
  computeDaoistTimestamp,
  renderPostcardFront,
  renderPostcardBack
} from './v7-shichen-card.js?v=13';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isReducedMotion() {
  return typeof window !== 'undefined'
    && Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function createPlinthTopTexture() {
  if (typeof document === 'undefined') return null;
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const cx = S * 0.5;
  const cy = S * 0.5;

  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, S * 0.5);
  bg.addColorStop(0, '#1e242e');
  bg.addColorStop(0.68, '#131821');
  bg.addColorStop(1, '#0c1017');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = 'rgba(212, 175, 106, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 106, 0.20)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.37, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = major ? S * 0.385 : S * 0.405;
    const r1 = S * 0.432;
    ctx.strokeStyle = major ? 'rgba(212, 175, 106, 0.52)' : 'rgba(246, 241, 231, 0.16)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(212, 175, 106, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - S * 0.08, S * 0.08, -Math.PI / 2, Math.PI / 2);
  ctx.arc(cx, cy + S * 0.08, S * 0.08, -Math.PI / 2, Math.PI / 2, true);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildFigurineMaterials(itemId, finishId) {
  const mkPhys = (opts) => new THREE.MeshPhysicalMaterial(opts);
  const mkStd = (opts) => new THREE.MeshStandardMaterial(opts);

  if (itemId === 'feishu_plush') {
    const eyeMat = mkPhys({ vertexColors: true, roughness: 0.04, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.03 });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xfffdf6 });
    const noseMat = mkStd({ vertexColors: true, roughness: 0.36, metalness: 0.0 });
    const goldMat = mkStd({ color: 0xe6be68, roughness: 0.22, metalness: 0.90, emissive: 0x3b2709, emissiveIntensity: 0.22 });
    const cordMat = mkStd({ color: finishId === 'celadon_glaze' ? 0xc2984b : 0x9e2d22, roughness: 0.56, metalness: 0.06 });

    let furMat;
    if (finishId === 'cinnabar_blessing') {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xe67c68,
        roughness: 0.84,
        metalness: 0.0,
        sheen: 0.9,
        sheenRoughness: 0.52,
        sheenColor: new THREE.Color(0xffcbb8)
      });
    } else if (finishId === 'celadon_glaze') {
      furMat = mkPhys({
        vertexColors: false,
        color: 0x3f8490,
        roughness: 0.14,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07
      });
    } else {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.0,
        sheen: 0.85,
        sheenRoughness: 0.58,
        sheenColor: new THREE.Color(0xffe1c0)
      });
    }
    return (name) => {
      if (name === 'Eyes_Obsidian') return eyeMat;
      if (name === 'Eye_Catchlights') return catchMat;
      if (name === 'Nose_And_Whiskers') return noseMat;
      if (name === 'Wudang_Charm_Cord') return cordMat;
      if (name === 'Wudang_Charm_Gold') return goldMat;
      return furMat;
    };
  }

  if (itemId === 'taiji_master') {
    if (finishId === 'ming_gilded_bronze') {
      const figMat = mkPhys({ color: 0xc99c4e, roughness: 0.28, metalness: 0.86, clearcoat: 0.25, emissive: 0x2a1b06, emissiveIntensity: 0.16 });
      const sashMat = mkPhys({ color: 0xe2b969, roughness: 0.24, metalness: 0.90, emissive: 0x382408, emissiveIntensity: 0.20 });
      const cliffMat = mkStd({ color: 0x3b352e, roughness: 0.58, metalness: 0.58 });
      const qiMat = mkPhys({ color: 0xf6d586, roughness: 0.16, metalness: 0.72, emissive: 0x8f641c, emissiveIntensity: 0.45, transparent: true, opacity: 0.90, side: THREE.DoubleSide });
      return (name) => (name === 'Taiji_Qi_Ribbons' ? qiMat : name === 'Cliff_And_Pine' ? cliffMat : name === 'Master_Sashes' ? sashMat : figMat);
    }
    if (finishId === 'ru_porcelain') {
      const porc = mkPhys({ color: 0x8eb2b8, roughness: 0.14, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.06 });
      const cliffPorc = mkPhys({ color: 0x5c7c85, roughness: 0.20, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.10 });
      const qiMat = mkPhys({ color: 0xf4dfb0, roughness: 0.20, metalness: 0.45, emissive: 0x6b5220, emissiveIntensity: 0.32, transparent: true, opacity: 0.84, side: THREE.DoubleSide });
      return (name) => (name === 'Taiji_Qi_Ribbons' ? qiMat : name === 'Cliff_And_Pine' ? cliffPorc : porc);
    }
    const figMat = mkPhys({ vertexColors: true, color: 0xdce6ee, roughness: 0.56, metalness: 0.08, sheen: 0.45, sheenColor: new THREE.Color(0x98b4c4) });
    const sashMat = mkPhys({ vertexColors: true, color: 0xeaf0f5, roughness: 0.48, metalness: 0.10, side: THREE.DoubleSide });
    const cliffMat = mkStd({ vertexColors: true, color: 0xaab8c4, roughness: 0.78, metalness: 0.06 });
    const qiMat = mkPhys({ color: 0xebd08c, roughness: 0.22, metalness: 0.42, emissive: 0x7a581c, emissiveIntensity: 0.48, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
    return (name) => (name === 'Taiji_Qi_Ribbons' ? qiMat : name === 'Cliff_And_Pine' ? cliffMat : name === 'Master_Sashes' ? sashMat : figMat);
  }

  if (itemId === 'xuanwu_bronze') {
    if (finishId === 'yongle_gilt') {
      const goldShell = mkPhys({ color: 0xdfba66, roughness: 0.24, metalness: 0.90, clearcoat: 0.35, emissive: 0x3b2708, emissiveIntensity: 0.18 });
      const goldBody = mkPhys({ color: 0xc99c4a, roughness: 0.30, metalness: 0.86, emissive: 0x2b1b05, emissiveIntensity: 0.14 });
      const goldSerp = mkPhys({ color: 0xecc978, roughness: 0.20, metalness: 0.92, clearcoat: 0.45, emissive: 0x422d0a, emissiveIntensity: 0.22 });
      const ironCloud = mkStd({ color: 0x2a303a, roughness: 0.62, metalness: 0.58 });
      return (name) => (name === 'Cloud_Throne' ? ironCloud : name === 'Serpent_Coil' ? goldSerp : name === 'Tortoise_Body_Head' ? goldBody : goldShell);
    }
    if (finishId === 'qinglv_mineral') {
      const jadeShell = mkPhys({ vertexColors: true, color: 0x3b9aa0, roughness: 0.24, metalness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.12 });
      const jadeBody = mkPhys({ vertexColors: true, color: 0x4e8b82, roughness: 0.34, metalness: 0.18, clearcoat: 0.55 });
      const jadeSerp = mkPhys({ color: 0x5fb096, roughness: 0.20, metalness: 0.35, clearcoat: 0.90, emissive: 0x163830, emissiveIntensity: 0.20 });
      const stoneCloud = mkStd({ vertexColors: true, color: 0x8ea4b0, roughness: 0.58, metalness: 0.12 });
      return (name) => (name === 'Cloud_Throne' ? stoneCloud : name === 'Serpent_Coil' ? jadeSerp : name === 'Tortoise_Body_Head' ? jadeBody : jadeShell);
    }
    const bronzeShell = mkPhys({ vertexColors: true, color: 0x6f7c92, roughness: 0.28, metalness: 0.78, clearcoat: 0.35, emissive: 0x181c24, emissiveIntensity: 0.18 });
    const bronzeBody = mkPhys({ vertexColors: true, color: 0x8a8278, roughness: 0.34, metalness: 0.72, emissive: 0x1d1914, emissiveIntensity: 0.14 });
    const serpMat = mkPhys({ vertexColors: true, color: 0x7eb8a2, roughness: 0.24, metalness: 0.66, clearcoat: 0.55, emissive: 0x162a24, emissiveIntensity: 0.18 });
    const cloudMat = mkStd({ vertexColors: true, color: 0x667488, roughness: 0.68, metalness: 0.24 });
    return (name) => (name === 'Cloud_Throne' ? cloudMat : name === 'Serpent_Coil' ? serpMat : name === 'Tortoise_Body_Head' ? bronzeBody : bronzeShell);
  }

  const palettes = {
    aged_nanmu: { timber: 0xc88a58, wedge: 0x65381f, stone: 0x7a8794, crown: 0x9f3024, crownCoat: 0.45 },
    dark_walnut: { timber: 0x664430, wedge: 0xc9a056, stone: 0x454e58, crown: 0x825536, crownCoat: 0.35 },
    imperial_vermilion: { timber: 0xa43025, wedge: 0xd4aa58, stone: 0x85939f, crown: 0x206c7b, crownCoat: 0.85 }
  };
  const pal = palettes[finishId] || palettes.aged_nanmu;
  const timberMat = mkPhys({ vertexColors: true, color: pal.timber, roughness: 0.44, metalness: 0.04, clearcoat: 0.26, clearcoatRoughness: 0.34 });
  const wedgeMat = mkPhys({ vertexColors: true, color: pal.wedge, roughness: 0.40, metalness: 0.06, clearcoat: 0.30 });
  const stoneMat = mkStd({ vertexColors: true, color: pal.stone, roughness: 0.78, metalness: 0.06 });
  const mortiseMat = mkStd({ vertexColors: true, color: 0x140d09, roughness: 0.94, metalness: 0.0 });
  const crownMat = mkPhys({ vertexColors: true, color: pal.crown, roughness: 0.32, metalness: 0.06, clearcoat: pal.crownCoat, clearcoatRoughness: 0.20 });

  return (name, origMatName = '') => {
    const k = `${name} ${origMatName}`;
    if (k.includes('Stone') || k.includes('Pedestal')) return stoneMat;
    if (k.includes('Mortise')) return mortiseMat;
    if (k.includes('Wedge') || k.includes('Collar') || k.includes('Hardwood')) return wedgeMat;
    if (k.includes('Dougong') || k.includes('Vermilion')) return crownMat;
    return timberMat;
  };
}

function disposeObjectResources(root, { disposeGeometry = false } = {}) {
  const seenMat = new Set();
  const seenTex = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (disposeGeometry && obj.geometry && typeof obj.geometry.dispose === 'function') {
      try { obj.geometry.dispose(); } catch (_) {}
    }
    if (!obj.material) return;
    const arr = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of arr) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      if (m.map && m.map.isTexture && !seenTex.has(m.map)) {
        seenTex.add(m.map);
        try { m.map.dispose(); } catch (_) {}
      }
      try { m.dispose(); } catch (_) {}
    }
  });
}

function buildPostcardConfig(motifId, unlockedWonders) {
  const motif = V7_MOTIFS.find((m) => m.id === motifId) || V7_MOTIFS[3];
  const daoist = computeDaoistTimestamp(new Date(), motif.hexChar);
  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: motif.alt || 1612,
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine: `武当造物 · 《${motif.fullTitle}》实体鎏金展品，承明代百刻时辰与四境云岚。`,
    sealChar: motif.hexChar,
    unlockedWonders: Array.isArray(unlockedWonders) ? unlockedWonders : [],
    daoist,
    postmarkTilt: -0.17
  };
}

function create3DPostcardExhibit(motifId, unlockedWonders) {
  const group = new THREE.Group();
  group.userData = { isPostcardExhibit: true };

  // Sculpted dark-walnut wooden slotted table easel resting cleanly on the turntable plinth
  const walnutMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b2518,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28
  });
  const brassInlayMat = new THREE.MeshStandardMaterial({
    color: 0xd9b366,
    roughness: 0.22,
    metalness: 0.90
  });

  const easelBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.56), walnutMat);
  easelBase.position.set(0, 0.07, 0);
  easelBase.castShadow = true;
  easelBase.receiveShadow = true;

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.16), walnutMat);
  frontLip.position.set(0, 0.17, 0.20);
  const backLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.18), walnutMat);
  backLip.position.set(0, 0.185, -0.19);
  const frontBrassBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.016, 0.016), brassInlayMat);
  frontBrassBar.position.set(0, 0.07, 0.284);
  group.add(easelBase, frontLip, backLip, frontBrassBar);

  // Offscreen high-res front & back canvases driven by v7-shichen-card.js (zero AI, real photography!)
  const frontCv = document.createElement('canvas');
  frontCv.width = 1440;
  frontCv.height = 960;
  const backCv = document.createElement('canvas');
  backCv.width = 1440;
  backCv.height = 960;

  const frontTex = new THREE.CanvasTexture(frontCv);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 8;
  const backTex = new THREE.CanvasTexture(backCv);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 8;

  const paintBoth = (mId) => {
    const cfg = buildPostcardConfig(mId, unlockedWonders);
    renderPostcardFront(frontCv, cfg, () => {
      renderPostcardFront(frontCv, cfg);
      frontTex.needsUpdate = true;
    });
    renderPostcardBack(backCv, cfg, () => {
      renderPostcardBack(backCv, cfg);
      backTex.needsUpdate = true;
    });
    frontTex.needsUpdate = true;
    backTex.needsUpdate = true;
  };
  paintBoth(motifId);

  const edgeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xdfb96a,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x3b2608,
    emissiveIntensity: 0.16
  });
  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24
  });
  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    roughness: 0.56,
    metalness: 0.03,
    clearcoat: 0.14,
    clearcoatRoughness: 0.44
  });

  // BoxGeometry material order: +X, -X, +Y, -Y, +Z (front), -Z (back)
  const cardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 1.58, 0.052),
    [edgeGoldMat, edgeGoldMat, edgeGoldMat, edgeGoldMat, frontMat, backMat]
  );
  cardMesh.position.set(0, 0.94, 0.01);
  cardMesh.rotation.x = -0.11;
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  group.add(cardMesh);

  group.userData.updateMotif = paintBoth;
  return group;
}

export function initWudangFigurineShop({
  mountEl,
  getUnlockedWonders = () => [],
  onOpenShichenModal = null
} = {}) {
  if (!mountEl) {
    return {
      scrollToShop: () => {},
      refreshWonders: () => {},
      getState: () => ({ loaded: false, activeId: null, exploded: false })
    };
  }

  const state = {
    loaded: false,
    catalog: null,
    activeIdx: 0,
    selectedFinishByItem: Object.create(null),
    selectedEditionByItem: Object.create(null),
    autoRotate: !isReducedMotion(),
    lightMode: 'warm',
    exploded: false,
    explodeVal: 0,
    inView: false,
    disposed: false
  };

  let renderer = null;
  let scene = null;
  let camera = null;
  let pmremGen = null;
  let envTex = null;
  let keyLight = null;
  let rimLight = null;
  let fillLight = null;
  let hemiLight = null;
  let plinthGroup = null;
  let flightStandGroup = null;
  let modelStage = null;
  let gltfLoader = null;
  let rafId = 0;
  let lastFrameTs = 0;
  const glbCache = new Map();
  let activeModelWrap = null;
  let activeMovables = [];
  let activeGuideLines = null;
  let activeGuideMat = null;
  let loadSeq = 0;

  const orbit = {
    rotY: 0.56,
    targetRotY: 0.56,
    velY: 0,
    pitch: 0.24,
    targetPitch: 0.24,
    zoom: 1.0,
    targetZoom: 1.0,
    dragging: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    lastTs: 0
  };

  const dom = {};

  function getActiveItem() {
    if (!state.catalog || !state.catalog.items.length) return null;
    return state.catalog.items[state.activeIdx] || state.catalog.items[0];
  }

  function getSelectedFinish(item) {
    const fid = state.selectedFinishByItem[item.id] || item.finishes[0]?.id;
    return item.finishes.find((f) => f.id === fid) || item.finishes[0];
  }

  function getSelectedEdition(item) {
    const eid = state.selectedEditionByItem[item.id] || item.editions[0]?.id;
    return item.editions.find((e) => e.id === eid) || item.editions[0];
  }

  function playUiFoley(kind = 'qing') {
    if (!wudangAudio || !wudangAudio.isSoundEnabled || !wudangAudio.isSoundEnabled()) return;
    try {
      if (kind === 'wood') wudangAudio.playWoodMortise({ exploded: state.exploded, gain: 0.44, pan: 0 });
      else if (kind === 'seal') wudangAudio.playSealStamp({ gain: 0.48, pan: 0 });
      else wudangAudio.playDaoistQing({ gain: 0.24, rate: 1.04, pan: 0 });
    } catch (_) {}
  }

  function clearActiveModel() {
    if (!modelStage) return;
    if (activeModelWrap) {
      const isCard = Boolean(activeModelWrap.userData?.isPostcardExhibit);
      modelStage.remove(activeModelWrap);
      disposeObjectResources(activeModelWrap, { disposeGeometry: isCard });
      activeModelWrap = null;
    }
    if (activeGuideLines) {
      activeGuideLines.geometry.dispose();
      activeGuideLines = null;
    }
    if (activeGuideMat) {
      activeGuideMat.dispose();
      activeGuideMat = null;
    }
    activeMovables = [];
  }

  function initThreeStage(canvasWrap) {
    if (renderer || typeof WebGLRenderingContext === 'undefined') return;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      if (dom.loaderText) dom.loaderText.textContent = '当前环境未启用 WebGL，可浏览右侧展品工艺参数';
      return;
    }

    const w = Math.max(260, canvasWrap.clientWidth || 640);
    const h = Math.max(260, canvasWrap.clientHeight || 480);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvasWrap.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 1.35, 5.25);
    camera.lookAt(0, 0.72, 0);

    pmremGen = new THREE.PMREMGenerator(renderer);
    envTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.88;

    hemiLight = new THREE.HemisphereLight(0xf5e8d2, 0x1d2634, 0.95);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    keyLight.position.set(3.6, 5.2, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 0.045;
    scene.add(keyLight);

    rimLight = new THREE.DirectionalLight(0xd4af6a, 1.35);
    rimLight.position.set(-4.2, 3.0, -3.5);
    scene.add(rimLight);

    fillLight = new THREE.DirectionalLight(0x8cb3cc, 0.75);
    fillLight.position.set(-2.8, 1.6, 3.4);
    scene.add(fillLight);

    plinthGroup = new THREE.Group();
    const plinthTopTex = createPlinthTopTexture();
    const lacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0x141922,
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.24
    });
    const topDiskMat = new THREE.MeshPhysicalMaterial({
      map: plinthTopTex,
      roughness: 0.34,
      metalness: 0.22,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af6a,
      roughness: 0.26,
      metalness: 0.88
    });

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.31, 0.14, 48),
      [lacquerMat, topDiskMat, lacquerMat]
    );
    upperDeck.position.y = -0.07;
    upperDeck.receiveShadow = true;

    const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.44, 0.14, 48), lacquerMat);
    lowerBase.position.y = -0.21;
    lowerBase.receiveShadow = true;

    const brassRim = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.015, 12, 64), brassMat);
    brassRim.rotation.x = Math.PI / 2;
    brassRim.position.y = -0.003;

    const brassBaseRim = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.012, 10, 64), brassMat);
    brassBaseRim.rotation.x = Math.PI / 2;
    brassBaseRim.position.y = -0.14;

    plinthGroup.add(upperDeck, lowerBase, brassRim, brassBaseRim);
    scene.add(plinthGroup);

    flightStandGroup = new THREE.Group();
    const standCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.16),
      new THREE.Vector3(0, 0.34, -0.22),
      new THREE.Vector3(0, 0.62, -0.07),
      new THREE.Vector3(0, 0.78, 0.02)
    ]);
    const rodMesh = new THREE.Mesh(new THREE.TubeGeometry(standCurve, 24, 0.020, 10, false), brassMat);
    const socketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.04, 24), brassMat);
    socketMesh.position.set(0, 0.02, -0.16);
    flightStandGroup.add(rodMesh, socketMesh);
    flightStandGroup.visible = false;
    plinthGroup.add(flightStandGroup);

    modelStage = new THREE.Group();
    plinthGroup.add(modelStage);

    gltfLoader = new GLTFLoader();

    canvasWrap.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      orbit.dragging = true;
      orbit.pointerId = e.pointerId;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = performance.now();
      orbit.velY = 0;
      canvasWrap.classList.add('is-dragging');
      try { canvasWrap.setPointerCapture(e.pointerId); } catch (_) {}
    });

    canvasWrap.addEventListener('pointermove', (e) => {
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      const now = performance.now();
      const dt = Math.max(0.008, Math.min(0.06, (now - orbit.lastTs) / 1000));
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = now;

      const dRot = dx * 0.011;
      orbit.targetRotY += dRot;
      orbit.rotY = orbit.targetRotY;
      orbit.velY = orbit.velY * 0.5 + (dRot / dt) * 0.5;
      orbit.targetPitch = THREE.MathUtils.clamp(orbit.targetPitch + dy * 0.0055, -0.22, 0.72);
    });

    const endDrag = (e) => {
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      orbit.dragging = false;
      orbit.pointerId = null;
      canvasWrap.classList.remove('is-dragging');
      try {
        if (canvasWrap.hasPointerCapture(e.pointerId)) canvasWrap.releasePointerCapture(e.pointerId);
      } catch (_) {}
      const stale = performance.now() - orbit.lastTs > 90;
      if (!stale) {
        orbit.targetRotY += THREE.MathUtils.clamp(orbit.velY * 0.16, -0.9, 0.9);
      }
    };
    canvasWrap.addEventListener('pointerup', endDrag);
    canvasWrap.addEventListener('pointercancel', endDrag);

    canvasWrap.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + (e.deltaY > 0 ? 0.12 : -0.12), 0.72, 1.38);
    }, { passive: false });

    const onResize = () => {
      if (!renderer || !camera || !canvasWrap) return;
      const rw = Math.max(240, canvasWrap.clientWidth || 640);
      const rh = Math.max(240, canvasWrap.clientHeight || 480);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
      renderOneFrame();
    };
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(onResize);
      ro.observe(canvasWrap);
    } else {
      window.addEventListener('resize', onResize);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.inView && !state.disposed) {
        startLoop();
      }
    });

    window.addEventListener('pagehide', () => {
      state.disposed = true;
      stopLoop();
      try {
        clearActiveModel();
        if (envTex) envTex.dispose();
        if (pmremGen) pmremGen.dispose();
        if (plinthTopTex) plinthTopTex.dispose();
        if (renderer) renderer.dispose();
      } catch (_) {}
    });
  }

  let stageInitialized = false;
  function ensureStageReady() {
    if (stageInitialized || state.disposed || !dom.canvasWrap) return;
    stageInitialized = true;
    initThreeStage(dom.canvasWrap);
    applyStudioLighting();
    loadModelForActiveItem();
  }

  function applyStudioLighting() {
    if (!keyLight || !rimLight || !fillLight || !hemiLight) return;
    const cool = state.lightMode === 'cool';
    keyLight.color.setHex(cool ? 0xeaf4ff : 0xfff1d6);
    keyLight.intensity = cool ? 2.15 : 2.38;
    rimLight.color.setHex(cool ? 0x8cc0d8 : 0xd4af6a);
    rimLight.intensity = cool ? 1.45 : 1.38;
    fillLight.color.setHex(cool ? 0xc2dce8 : 0x8cb3cc);
    hemiLight.color.setHex(cool ? 0xdcebf5 : 0xf5e8d2);
    if (dom.stageCol) dom.stageCol.classList.toggle('light-cool', cool);
    if (dom.lightBtn) dom.lightBtn.textContent = cool ? '布光 · 清岚天光' : '布光 · 暖金射灯';
  }

  function applyFinishToActiveModel(item, finishId) {
    if (!activeModelWrap) return;
    if (item.kind === 'postcard' && typeof activeModelWrap.userData?.updateMotif === 'function') {
      activeModelWrap.userData.updateMotif(finishId);
      return;
    }
    disposeObjectResources(activeModelWrap, { disposeGeometry: false });
    const matPicker = buildFigurineMaterials(item.id, finishId);
    activeModelWrap.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.material = matPicker(obj.name, obj.userData?.origMatName || '');
    });
  }

  function syncContextualStageButtons(item) {
    if (dom.explodeBtn) {
      dom.explodeBtn.style.display = item.camera?.explodable ? 'inline-flex' : 'none';
      dom.explodeBtn.classList.remove('is-explode');
      dom.explodeBtn.textContent = '拆解十二梁榫卯';
    }
    if (dom.flipCardBtn) {
      dom.flipCardBtn.style.display = item.kind === 'postcard' ? 'inline-flex' : 'none';
    }
    if (dom.openShichenBtn) {
      dom.openShichenBtn.style.display = (item.kind === 'postcard' && typeof onOpenShichenModal === 'function')
        ? 'inline-flex'
        : 'none';
    }
  }

  function mountPostcardExhibit(item) {
    if (!modelStage) return;
    clearActiveModel();
    const fin = getSelectedFinish(item);
    const cardGroup = create3DPostcardExhibit(fin.id, getUnlockedWonders());
    activeModelWrap = cardGroup;
    modelStage.add(cardGroup);

    if (flightStandGroup) flightStandGroup.visible = false;
    state.exploded = false;
    state.explodeVal = 0;
    orbit.targetRotY = item.camera?.initRotY ?? 0.34;
    orbit.rotY = orbit.targetRotY - 0.32;
    orbit.targetPitch = item.camera?.initPitch ?? 0.16;
    orbit.targetZoom = 1.0;

    syncContextualStageButtons(item);
    if (dom.loaderVeil) dom.loaderVeil.classList.add('is-hidden');
    renderOneFrame();
  }

  function mountParsedModel(item, parsedScene) {
    if (!modelStage) return;
    clearActiveModel();

    const clone = parsedScene.clone(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData = { ...(obj.userData || {}), origMatName: obj.material?.name || '' };
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetScale = (item.camera?.scaleTarget || 2.3) / maxDim;

    const wrap = new THREE.Group();
    clone.scale.setScalar(targetScale);
    clone.position.set(
      -center.x * targetScale,
      -box.min.y * targetScale + (item.camera?.elevY || 0.02),
      -center.z * targetScale
    );
    if (item.camera?.flightStand) {
      clone.rotation.set(-0.15, 0, -0.08);
    }
    wrap.add(clone);

    if (item.camera?.explodable) {
      const guideVerts = [];
      const seenKeys = new Set();
      clone.traverse((obj) => {
        if (!obj.isMesh) return;
        const ex = obj.userData || {};
        if (ex.kind === 'beam' && Array.isArray(ex.dir)) {
          const tier = ex.tier || 0;
          activeMovables.push({
            obj,
            kind: 'beam',
            tier,
            dirX: ex.dir[0],
            dirZ: ex.dir[1],
            basePos: obj.position.clone()
          });
          const yRef = typeof ex.y === 'number' ? ex.y : (0.84 + tier * 0.54);
          const gKey = `${tier}:${ex.dir[0].toFixed(2)}:${ex.dir[1].toFixed(2)}`;
          if (!seenKeys.has(gKey)) {
            seenKeys.add(gKey);
            guideVerts.push(
              ex.dir[0] * 0.14, yRef, ex.dir[1] * 0.14,
              ex.dir[0] * 0.72, yRef + (tier - 1) * 0.14, ex.dir[1] * 0.72
            );
          }
        } else if (ex.kind === 'crown') {
          activeMovables.push({ obj, kind: 'crown', basePos: obj.position.clone() });
        }
      });

      if (guideVerts.length > 0) {
        activeGuideMat = new THREE.LineDashedMaterial({
          color: 0xf2cf82,
          dashSize: 0.055,
          gapSize: 0.036,
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const gGeo = new THREE.BufferGeometry();
        gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
        activeGuideLines = new THREE.LineSegments(gGeo, activeGuideMat);
        activeGuideLines.computeLineDistances();
        activeGuideLines.visible = false;
        clone.add(activeGuideLines);
      }
    }

    activeModelWrap = wrap;
    modelStage.add(wrap);

    if (flightStandGroup) {
      flightStandGroup.visible = Boolean(item.camera?.flightStand);
    }

    const fin = getSelectedFinish(item);
    applyFinishToActiveModel(item, fin.id);

    state.exploded = false;
    state.explodeVal = 0;
    orbit.targetRotY = item.camera?.initRotY ?? 0.35;
    orbit.rotY = orbit.targetRotY - 0.32;
    orbit.targetPitch = item.camera?.initPitch ?? 0.22;
    orbit.targetZoom = 1.0;

    syncContextualStageButtons(item);
    if (dom.loaderVeil) dom.loaderVeil.classList.add('is-hidden');
    renderOneFrame();
  }

  function loadModelForActiveItem() {
    const item = getActiveItem();
    if (!item || !modelStage) return;
    const seq = ++loadSeq;

    if (item.kind === 'postcard') {
      mountPostcardExhibit(item);
      return;
    }

    if (!gltfLoader) return;
    const url = item.glbUrl;
    if (glbCache.has(url)) {
      mountParsedModel(item, glbCache.get(url));
      return;
    }

    if (dom.loaderVeil) dom.loaderVeil.classList.remove('is-hidden');
    if (dom.loaderText) dom.loaderText.textContent = `正在入柜《${item.title.split('·')[0].trim()}》3D 雕塑原模…`;

    gltfLoader.load(
      url,
      (gltf) => {
        if (state.disposed || !gltf || !gltf.scene) return;
        glbCache.set(url, gltf.scene);
        if (seq !== loadSeq) return;
        mountParsedModel(item, gltf.scene);
      },
      undefined,
      () => {
        if (seq === loadSeq && dom.loaderText) {
          dom.loaderText.textContent = '3D 展品加载失败，请刷新重试';
        }
      }
    );
  }

  function renderOneFrame() {
    if (state.disposed || !renderer || !scene || !camera) return;
    const item = getActiveItem();
    if (plinthGroup) plinthGroup.rotation.y = orbit.rotY;
    const aspect = camera.aspect || 1;
    const portraitPull = aspect < 1.02 ? Math.min(1.52, 1.02 / Math.max(0.66, aspect)) : 1.0;
    const explodePull = state.explodeVal * 0.85;
    const explodeLift = state.explodeVal * 0.16;
    const baseDist = item?.camera?.dist ?? 5.30;
    const baseLookY = item?.camera?.lookY ?? 0.80;
    const radius = (baseDist + explodePull) * orbit.zoom * portraitPull;
    const lookY = baseLookY + explodeLift;
    camera.position.set(
      0,
      lookY + Math.sin(orbit.pitch) * radius,
      Math.cos(orbit.pitch) * radius
    );
    camera.lookAt(0, lookY, 0);
    renderer.render(scene, camera);
  }

  function stepLoop(now) {
    if (state.disposed || !state.inView || document.hidden || !renderer || !scene || !camera) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(stepLoop);
    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = now;

    if (!orbit.dragging && state.autoRotate) {
      orbit.targetRotY += dt * 0.32;
    }
    orbit.rotY += (orbit.targetRotY - orbit.rotY) * (1 - Math.exp(-7.5 * dt));
    orbit.pitch += (orbit.targetPitch - orbit.pitch) * (1 - Math.exp(-7.5 * dt));
    orbit.zoom += (orbit.targetZoom - orbit.zoom) * (1 - Math.exp(-8.0 * dt));

    if (plinthGroup) {
      plinthGroup.rotation.y = orbit.rotY;
    }

    const item = getActiveItem();
    if (activeModelWrap && item?.camera?.flightStand && !isReducedMotion()) {
      activeModelWrap.position.y = Math.sin(now * 0.0022) * 0.032;
    } else if (activeModelWrap) {
      activeModelWrap.position.y = 0;
    }

    if (activeMovables.length > 0) {
      const targetEv = state.exploded ? 1.0 : 0.0;
      state.explodeVal += (targetEv - state.explodeVal) * (1 - Math.exp(-4.6 * dt));
      const ev = state.explodeVal;
      const tierEase = [
        THREE.MathUtils.smoothstep(ev, 0.00, 0.70),
        THREE.MathUtils.smoothstep(ev, 0.14, 0.84),
        THREE.MathUtils.smoothstep(ev, 0.26, 0.96)
      ];
      const crownE = THREE.MathUtils.smoothstep(ev, 0.34, 1.00);
      for (const m of activeMovables) {
        if (m.kind === 'beam') {
          const te = tierEase[Math.min(2, Math.max(0, m.tier))] || tierEase[0];
          m.obj.position.x = m.basePos.x + m.dirX * te * 0.48;
          m.obj.position.z = m.basePos.z + m.dirZ * te * 0.48;
          m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.14;
        } else if (m.kind === 'crown') {
          m.obj.position.y = m.basePos.y + crownE * 0.34;
        }
      }
      if (activeGuideLines && activeGuideMat) {
        const op = THREE.MathUtils.smoothstep(ev, 0.08, 0.55) * 0.88;
        activeGuideMat.opacity = op;
        activeGuideLines.visible = op > 0.01;
      }
    }

    const aspect = camera.aspect || 1;
    const portraitPull = aspect < 1.02 ? Math.min(1.52, 1.02 / Math.max(0.66, aspect)) : 1.0;
    const explodePull = state.explodeVal * 0.85;
    const explodeLift = state.explodeVal * 0.16;
    const baseDist = item?.camera?.dist ?? 5.30;
    const baseLookY = item?.camera?.lookY ?? 0.80;
    const radius = (baseDist + explodePull) * orbit.zoom * portraitPull;
    const lookY = baseLookY + explodeLift;
    camera.position.set(
      0,
      lookY + Math.sin(orbit.pitch) * radius,
      Math.cos(orbit.pitch) * radius
    );
    camera.lookAt(0, lookY, 0);
    renderer.render(scene, camera);
  }

  function startLoop() {
    if (rafId || state.disposed || !renderer) return;
    lastFrameTs = 0;
    rafId = requestAnimationFrame(stepLoop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function renderActiveItemUI() {
    const item = getActiveItem();
    if (!item) return;
    const finish = getSelectedFinish(item);
    const edition = getSelectedEdition(item);
    const unlockedList = getUnlockedWonders() || [];
    const wonderUnlocked = Boolean(item.wonderId && unlockedList.includes(item.wonderId));

    dom.sealBadge.textContent = item.sealChar;
    dom.stageRealm.textContent = `${item.realm} · ALT ${item.altitudeM}M`;
    dom.stageNo.textContent = `EXHIBIT NO. ${item.no} / ${String(state.catalog.items.length).padStart(2, '0')}`;

    dom.wonderBadge.classList.toggle('is-unlocked', wonderUnlocked);
    if (wonderUnlocked) {
      dom.wonderText.textContent = item.wonderGift;
    }

    dom.badgeTag.textContent = item.badge;
    dom.altTag.textContent = `ALT ${item.altitudeM}M`;
    dom.title.textContent = item.title;
    dom.subtitle.textContent = item.subtitle;
    dom.statusPillText.textContent = item.releaseStatus || '武当文旅官方发行展品';
    dom.statusNote.textContent = `${edition.name} · ${finish.name}`;
    dom.quote.textContent = item.quote;

    dom.finishGroupLabel.textContent = item.kind === 'postcard' ? '实时切换四境漆金版式' : '实时切换 3D 涂装方案';
    dom.finishName.textContent = finish.name;
    dom.finishDesc.textContent = finish.desc;
    dom.finishGrid.innerHTML = item.finishes.map((f) => `
      <button type="button" class="fig-finish-btn${f.id === finish.id ? ' is-selected' : ''}" data-finish="${escapeHtml(f.id)}" aria-pressed="${f.id === finish.id}">
        <span class="fig-swatch" style="background:linear-gradient(135deg, ${escapeHtml(f.swatch)} 55%, ${escapeHtml(f.accent)} 100%);"></span>
        <span>${escapeHtml(f.name)}</span>
      </button>
    `).join('');

    dom.editionName.textContent = edition.name;
    dom.editionGrid.innerHTML = item.editions.map((ed) => `
      <button type="button" class="fig-edition-btn${ed.id === edition.id ? ' is-selected' : ''}" data-edition="${escapeHtml(ed.id)}" aria-pressed="${ed.id === edition.id}">
        <span class="fig-ed-head">
          <span class="fig-ed-name">${escapeHtml(ed.name)}</span>
          <span class="fig-ed-tag">${escapeHtml(ed.tag || '展藏版')}</span>
        </span>
        <span class="fig-ed-desc">${escapeHtml(ed.desc)}</span>
      </button>
    `).join('');

    dom.specsList.innerHTML = `
      <div class="fig-spec-cell"><dt>尺寸规制</dt><dd>${escapeHtml(item.specs.size)}</dd></div>
      <div class="fig-spec-cell"><dt>主体材质</dt><dd>${escapeHtml(item.specs.material)}</dd></div>
      <div class="fig-spec-cell"><dt>展陈底座</dt><dd>${escapeHtml(item.specs.plinth)}</dd></div>
      <div class="fig-spec-cell"><dt>工艺说明</dt><dd>${escapeHtml(item.specs.craft)}</dd></div>
    `;

    // Pure contextual interactive actions only (Zero cart / wishlist chrome)
    if (item.kind === 'postcard') {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-primary" data-ctx="shichen">落印定制此刻《武当云海时辰笺》 ↗</button>
        <button type="button" class="fig-cta-secondary" data-ctx="flip">翻转展台细赏花笺背面 ↻</button>
      `;
    } else if (item.camera?.explodable) {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-secondary" data-ctx="explode">${state.exploded ? '复位十二梁榫卯模型' : '一键拆解十二梁榫卯结构'}</button>
      `;
    } else {
      dom.contextActions.innerHTML = '';
    }

    if (dom.colophonWonder) {
      dom.colophonWonder.classList.toggle('is-visible', Boolean(wonderUnlocked && item.wonderGift));
      dom.colophonWonder.textContent = wonderUnlocked && item.wonderGift ? `✦ ${item.wonderGift}` : '';
    }

    dom.shelfTabs.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === state.activeIdx);
      btn.setAttribute('aria-selected', idx === state.activeIdx ? 'true' : 'false');
    });
  }

  function toggleTwelveBeamsExplode() {
    state.exploded = !state.exploded;
    if (dom.explodeBtn) {
      dom.explodeBtn.classList.toggle('is-explode', state.exploded);
      dom.explodeBtn.textContent = state.exploded ? '复位十二梁榫卯' : '拆解十二梁榫卯';
    }
    const ctxBtn = dom.contextActions?.querySelector('button[data-ctx="explode"]');
    if (ctxBtn) {
      ctxBtn.textContent = state.exploded ? '复位十二梁榫卯模型' : '一键拆解十二梁榫卯结构';
    }
    playUiFoley('wood');
  }

  function buildShellDOM(catalog) {
    mountEl.innerHTML = `
      <div class="fig-shop-head">
        <div>
          <p class="fig-shop-kicker sans">武当造物 · 官方衍生概念展柜</p>
          <h3>${escapeHtml(catalog.atelierTitle)}</h3>
          <p class="fig-shop-sub sans">${escapeHtml(catalog.atelierSubtitle)}</p>
        </div>
        <div class="fig-head-colophon sans">
          <strong>CURATORIAL EDITION · 05 EXHIBITS</strong>
          <span>实体量产与发售由武当山文旅官方及武当博物馆统筹</span>
        </div>
      </div>

      <div class="fig-vitrine-grid">
        <div class="fig-stage-col" id="figStageCol">
          <div class="fig-stage-top">
            <div class="fig-stage-stamp">
              <span class="fig-seal-badge" id="figSealBadge">福</span>
              <div class="fig-stage-meta sans">
                <span class="fig-stage-realm" id="figStageRealm">第三境 · 南岩绝壁 · ALT 1050M</span>
                <span class="fig-stage-no" id="figStageNo">EXHIBIT NO. 01 / 05</span>
              </div>
            </div>
            <div class="fig-stage-top-right">
              <div class="fig-wonder-badge sans" id="figWonderBadge">
                <span class="fig-wonder-dot" aria-hidden="true"></span>
                <span id="figWonderText"></span>
              </div>
              <span class="fig-stage-hint sans">左右拖拽 360° 细赏 · Ctrl+滚轮缩放</span>
            </div>
          </div>

          <div class="fig-canvas-wrap" id="figCanvasWrap">
            <div class="fig-loader-veil sans" id="figLoaderVeil">
              <div class="fig-loader-ring" aria-hidden="true"></div>
              <span id="figLoaderText">正在点亮武当造物展台…</span>
            </div>
          </div>

          <div class="fig-stage-bar">
            <div class="fig-stage-controls">
              <button type="button" class="fig-ctrl-btn is-active" id="figAutoRotBtn">自动缓转 · 开</button>
              <button type="button" class="fig-ctrl-btn" id="figLightBtn">布光 · 暖金射灯</button>
              <button type="button" class="fig-ctrl-btn" id="figZoomInBtn" aria-label="拉近视角">近赏 +</button>
              <button type="button" class="fig-ctrl-btn" id="figZoomOutBtn" aria-label="拉远视角">远观 −</button>
              <button type="button" class="fig-ctrl-btn" id="figResetBtn">复位视角</button>
              <button type="button" class="fig-ctrl-btn" id="figExplodeBtn" style="display:none;">拆解十二梁榫卯</button>
              <button type="button" class="fig-ctrl-btn is-active" id="figFlipCardBtn" style="display:none;">翻看花笺背面 ↻</button>
              <button type="button" class="fig-ctrl-btn" id="figOpenShichenBtn" style="display:none;">落印导出高清版 ↗</button>
            </div>
          </div>
        </div>

        <div class="fig-info-col">
          <div>
            <div class="fig-info-header">
              <div class="fig-badge-row sans">
                <span class="fig-badge-tag" id="figBadgeTag"></span>
                <span class="fig-alt-tag" id="figAltTag"></span>
              </div>
              <h4 class="fig-title" id="figTitle"></h4>
              <p class="fig-subtitle sans" id="figSubtitle"></p>
              <div class="fig-status-row sans">
                <span class="fig-status-pill"><span class="fig-status-dot" aria-hidden="true"></span><span id="figStatusPillText"></span></span>
                <span class="fig-status-note" id="figStatusNote"></span>
              </div>
            </div>

            <p class="fig-quote" id="figQuote" style="margin-top:16px;"></p>

            <div class="fig-group" style="margin-top:18px;">
              <div class="fig-group-label sans">
                <span id="figFinishGroupLabel">实时切换 3D 涂装方案</span>
                <em id="figFinishName"></em>
              </div>
              <div class="fig-finish-grid" id="figFinishGrid"></div>
              <p class="fig-finish-desc sans" id="figFinishDesc"></p>
            </div>

            <div class="fig-group" style="margin-top:16px;">
              <div class="fig-group-label sans">
                <span>展藏形制设想</span>
                <em id="figEditionName"></em>
              </div>
              <div class="fig-edition-grid" id="figEditionGrid"></div>
            </div>

            <dl class="fig-specs-list sans" id="figSpecsList" style="margin-top:16px;"></dl>
          </div>

          <div class="fig-curatorial-foot">
            <div class="fig-context-actions" id="figContextActions"></div>
            <div class="fig-colophon-note sans">
              <div class="fig-colophon-wonder" id="figColophonWonder"></div>
              <p class="fig-colophon-official">${escapeHtml(catalog.officialChannelNote)}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="fig-shelf-rail" role="tablist" aria-label="切换五件武当文创 3D 展品">
        ${catalog.items.map((it, idx) => `
          <button type="button" class="fig-shelf-tab${idx === 0 ? ' is-active' : ''}" role="tab" aria-selected="${idx === 0}" data-item-idx="${idx}">
            <span class="fig-shelf-top sans">
              <span>NO. ${escapeHtml(it.no)}</span>
              <span class="fig-shelf-seal">${escapeHtml(it.sealChar)}</span>
            </span>
            <span class="fig-shelf-name">${escapeHtml(it.title.split('·')[0].trim())}</span>
            <span class="fig-shelf-meta sans">
              <span>${escapeHtml(it.badge.split('·')[0].trim())}</span>
              <span class="fig-shelf-tag">${escapeHtml(it.kind === 'postcard' ? '3D 双面实拍' : '3D 实模')}</span>
            </span>
          </button>
        `).join('')}
      </div>
    `;

    dom.stageCol = mountEl.querySelector('#figStageCol');
    dom.canvasWrap = mountEl.querySelector('#figCanvasWrap');
    dom.loaderVeil = mountEl.querySelector('#figLoaderVeil');
    dom.loaderText = mountEl.querySelector('#figLoaderText');
    dom.sealBadge = mountEl.querySelector('#figSealBadge');
    dom.stageRealm = mountEl.querySelector('#figStageRealm');
    dom.stageNo = mountEl.querySelector('#figStageNo');
    dom.wonderBadge = mountEl.querySelector('#figWonderBadge');
    dom.wonderText = mountEl.querySelector('#figWonderText');
    dom.autoRotBtn = mountEl.querySelector('#figAutoRotBtn');
    dom.lightBtn = mountEl.querySelector('#figLightBtn');
    dom.zoomInBtn = mountEl.querySelector('#figZoomInBtn');
    dom.zoomOutBtn = mountEl.querySelector('#figZoomOutBtn');
    dom.resetBtn = mountEl.querySelector('#figResetBtn');
    dom.explodeBtn = mountEl.querySelector('#figExplodeBtn');
    dom.flipCardBtn = mountEl.querySelector('#figFlipCardBtn');
    dom.openShichenBtn = mountEl.querySelector('#figOpenShichenBtn');
    dom.badgeTag = mountEl.querySelector('#figBadgeTag');
    dom.altTag = mountEl.querySelector('#figAltTag');
    dom.title = mountEl.querySelector('#figTitle');
    dom.subtitle = mountEl.querySelector('#figSubtitle');
    dom.statusPillText = mountEl.querySelector('#figStatusPillText');
    dom.statusNote = mountEl.querySelector('#figStatusNote');
    dom.quote = mountEl.querySelector('#figQuote');
    dom.finishGroupLabel = mountEl.querySelector('#figFinishGroupLabel');
    dom.finishName = mountEl.querySelector('#figFinishName');
    dom.finishGrid = mountEl.querySelector('#figFinishGrid');
    dom.finishDesc = mountEl.querySelector('#figFinishDesc');
    dom.editionName = mountEl.querySelector('#figEditionName');
    dom.editionGrid = mountEl.querySelector('#figEditionGrid');
    dom.specsList = mountEl.querySelector('#figSpecsList');
    dom.contextActions = mountEl.querySelector('#figContextActions');
    dom.colophonWonder = mountEl.querySelector('#figColophonWonder');
    dom.shelfTabs = Array.from(mountEl.querySelectorAll('.fig-shelf-tab'));

    dom.shelfTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const idx = Number(tab.dataset.itemIdx);
        if (!Number.isFinite(idx) || idx === state.activeIdx) return;
        state.activeIdx = idx;
        playUiFoley('qing');
        renderActiveItemUI();
        if (!stageInitialized) ensureStageReady();
        else loadModelForActiveItem();
      });
    });

    dom.finishGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-finish]');
      if (!btn) return;
      const item = getActiveItem();
      if (!item) return;
      const fid = btn.dataset.finish;
      state.selectedFinishByItem[item.id] = fid;
      playUiFoley('qing');
      renderActiveItemUI();
      applyFinishToActiveModel(item, fid);
    });

    dom.editionGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-edition]');
      if (!btn) return;
      const item = getActiveItem();
      if (!item) return;
      state.selectedEditionByItem[item.id] = btn.dataset.edition;
      renderActiveItemUI();
    });

    dom.autoRotBtn.addEventListener('click', () => {
      state.autoRotate = !state.autoRotate;
      dom.autoRotBtn.classList.toggle('is-active', state.autoRotate);
      dom.autoRotBtn.textContent = state.autoRotate ? '自动缓转 · 开' : '自动缓转 · 停';
    });

    dom.lightBtn.addEventListener('click', () => {
      state.lightMode = state.lightMode === 'warm' ? 'cool' : 'warm';
      applyStudioLighting();
    });

    dom.zoomInBtn.addEventListener('click', () => {
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom - 0.14, 0.72, 1.38);
    });
    dom.zoomOutBtn.addEventListener('click', () => {
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + 0.14, 0.72, 1.38);
    });
    dom.resetBtn.addEventListener('click', () => {
      const item = getActiveItem();
      orbit.targetRotY = item?.camera?.initRotY ?? 0.35;
      orbit.targetPitch = item?.camera?.initPitch ?? 0.22;
      orbit.targetZoom = 1.0;
    });

    dom.explodeBtn.addEventListener('click', toggleTwelveBeamsExplode);

    dom.flipCardBtn.addEventListener('click', () => {
      orbit.targetRotY += Math.PI;
      playUiFoley('qing');
    });

    dom.openShichenBtn.addEventListener('click', () => {
      if (typeof onOpenShichenModal === 'function') onOpenShichenModal();
    });

    dom.contextActions.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ctx]');
      if (!btn) return;
      if (btn.dataset.ctx === 'shichen' && typeof onOpenShichenModal === 'function') {
        onOpenShichenModal();
      } else if (btn.dataset.ctx === 'flip') {
        orbit.targetRotY += Math.PI;
        playUiFoley('qing');
      } else if (btn.dataset.ctx === 'explode') {
        toggleTwelveBeamsExplode();
      }
    });

    renderActiveItemUI();

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        const nextInView = Boolean(entries[0] && entries[0].isIntersecting);
        const entered = nextInView && !state.inView;
        state.inView = nextInView;
        if (state.inView) {
          ensureStageReady();
          if (entered && state.loaded) renderActiveItemUI();
          startLoop();
        } else {
          stopLoop();
        }
      }, { rootMargin: '260px 0px', threshold: 0.01 });
      io.observe(mountEl);
    } else {
      state.inView = true;
      ensureStageReady();
      startLoop();
    }
  }

  async function bootCatalog() {
    try {
      const res = await fetch('/data/wudang-figurines.json?v=1');
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !Array.isArray(data.items) || !data.items.length) return;
      state.catalog = data;
      state.loaded = true;
      buildShellDOM(data);
    } catch (_) {
      state.loaded = false;
    }
  }

  bootCatalog();

  function scrollToShop() {
    ensureStageReady();
    mountEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return {
    scrollToShop,
    refreshWonders: () => { if (state.loaded) renderActiveItemUI(); },
    getState: () => ({
      loaded: state.loaded,
      activeId: getActiveItem()?.id || null,
      exploded: state.exploded
    })
  };
}
