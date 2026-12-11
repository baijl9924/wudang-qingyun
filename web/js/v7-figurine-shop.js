/**
 * Wudang Craft Atelier — Pure 3D Cultural-Creative Concept Exhibit Vitrine
 * 《青云问道 · 武当》终章 · 「武当造物 · 文创概念展馆」
 *
 * 100% Zero AI Images · Zero Form Inputs · Zero E-Commerce Chrome:
 *   01. 天柱玄武 · 水火既济镇山塑     (/models/wudang_xuanwu.glb)
 *   02. 云深见势 · 武当太极宗师       (/models/wudang_taiji_master.glb)
 *   03. 一柱十二梁 · 纯木榫卯文创模型 (/twelve_beams_baked.glb?v=5)
 *   04. 南岩小飞鼠 · 福临云崖         (/models/wudang_feishu.glb)
 *   05. 武当云海时辰笺 · 宫墙鎏金明信片 (Live 3D double-sided gilded-edge card on easel)
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { wudangAudio, PENTATONIC_RATES } from './v7-audio-engine.js?v=3';
import {
  V7_MOTIFS,
  computeDaoistTimestamp,
  renderPostcardFront,
  renderPostcardBack
} from './v7-shichen-card.js?v=14';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHex(val, fallback = '#D4AF6A') {
  return typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.trim()) ? val.trim() : fallback;
}

function sanitizeGlbUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^\/(models\/[a-z0-9_.-]+\.glb|twelve_beams_baked\.glb)(\?v=\d+)?$/i.test(trimmed) ? trimmed : null;
}

function isReducedMotion() {
  return typeof window !== 'undefined'
    && Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function markOwned(mat) {
  mat.userData = { ...(mat.userData || {}), shopOwned: true };
  return mat;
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

function createVitrinePbrMaps() {
  if (typeof document === 'undefined') return {};
  const makeMap = (size, repeatX, repeatY, paintFn) => {
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    paintFn(ctx, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.userData = { sharedVitrineMap: true };
    return tex;
  };

  // 1. Lost-wax cast bronze micro-pitting & subtle brushed patina
  const bronzeBump = makeMap(256, 4, 4, (ctx, S) => {
    const img = ctx.createImageData(S, S);
    let seed = 1337;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const brush = Math.sin(x * 0.22 + Math.sin(y * 0.14) * 2.2) * 14;
        const pit = (rnd() - 0.5) * 44;
        const v = Math.max(0, Math.min(255, 128 + brush + pit));
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // 2. Silky aged Nanmu / Walnut directional wood fiber grain
  const woodGrainBump = makeMap(256, 3, 3, (ctx, S) => {
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const u = x / S, v = y / S;
        const ring = Math.sin((u * 14.0 + Math.sin(v * Math.PI * 2.0) * 0.65) * Math.PI * 2.0);
        const fiber = Math.sin(u * 96.0 + Math.cos(v * 24.0) * 2.0) * 0.35;
        const val = Math.max(0, Math.min(255, 128 + ring * 34 + fiber * 24));
        img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // 3. Hammered Song bluestone & basalt chiseled mineral grain
  const stoneChiselBump = makeMap(256, 4, 4, (ctx, S) => {
    const img = ctx.createImageData(S, S);
    let seed = 4242;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return (seed - 1) / 2147483646; };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const wave = Math.sin(x * 0.16 + y * 0.11) * 18 + Math.cos(x * 0.08 - y * 0.19) * 16;
        const grit = (rnd() - 0.5) * 58;
        const v = Math.max(0, Math.min(255, 128 + wave + grit));
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // 4. Song Ru-ware celadon ice-crackle hairline glaze (`开片冰裂纹`)
  const celadonCrackleBump = makeMap(256, 3, 3, (ctx, S) => {
    ctx.fillStyle = '#848484';
    ctx.fillRect(0, 0, S, S);
    let seed = 9001;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    ctx.strokeStyle = 'rgba(42,42,42,0.72)';
    ctx.lineWidth = 1.0;
    for (let k = 0; k < 44; k++) {
      let x = rnd() * S, y = rnd() * S;
      let a = rnd() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        a += (rnd() - 0.5) * 1.15;
        x += Math.cos(a) * (14 + rnd() * 22);
        y += Math.sin(a) * (14 + rnd() * 22);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });

  return { bronzeBump, woodGrainBump, stoneChiselBump, celadonCrackleBump };
}

function buildFigurineMaterials(itemId, finishId, pbrMaps = {}) {
  const mkPhys = (opts) => markOwned(new THREE.MeshPhysicalMaterial(opts));
  const mkStd = (opts) => markOwned(new THREE.MeshStandardMaterial(opts));
  const { bronzeBump, woodGrainBump, stoneChiselBump, celadonCrackleBump } = pbrMaps;

  if (itemId === 'feishu_plush') {
    const eyeMat = mkPhys({ vertexColors: true, roughness: 0.04, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.35 });
    const catchMat = markOwned(new THREE.MeshBasicMaterial({ color: 0xfffdf6 }));
    const noseMat = mkStd({ vertexColors: true, roughness: 0.34, metalness: 0.0 });
    const goldMat = mkPhys({
      color: 0xf2cb70, roughness: 0.18, metalness: 0.94, clearcoat: 0.30,
      emissive: 0x3b2709, emissiveIntensity: 0.18, bumpMap: bronzeBump, bumpScale: 0.004, envMapIntensity: 1.45
    });
    const cordMat = mkStd({ vertexColors: true, color: finishId === 'celadon_glaze' ? 0xdcc27c : 0xffffff, roughness: 0.52, metalness: 0.06 });
    const robeMat = finishId === 'celadon_glaze'
      ? mkPhys({ vertexColors: true, color: 0x9ad0d8, roughness: 0.14, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.06, bumpMap: celadonCrackleBump, bumpScale: 0.005 })
      : mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.50, metalness: 0.04, sheen: 0.78, sheenRoughness: 0.40, sheenColor: new THREE.Color(0xd2e6fa), envMapIntensity: 1.15 });

    let furMat;
    if (finishId === 'cinnabar_blessing') {
      furMat = mkPhys({
        vertexColors: true, color: 0xffffff, roughness: 0.82, metalness: 0.0,
        sheen: 0.92, sheenRoughness: 0.48, sheenColor: new THREE.Color(0xffe0c4)
      });
      // Shift ONLY russet dorsal fur toward imperial Ming cinnabar while preserving pure ivory-jade cream belly!
      furMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float _isRusset = smoothstep(0.08, 0.32, diffuseColor.r - diffuseColor.b);
           vec3 _cinnabar = vec3(diffuseColor.r * 0.92, diffuseColor.g * 0.36, diffuseColor.b * 0.30);
           vec3 _warmIvory = mix(diffuseColor.rgb, vec3(0.96, 0.92, 0.84), 0.24);
           diffuseColor.rgb = mix(_warmIvory, _cinnabar, _isRusset);`
        );
      };
      furMat.customProgramCacheKey = () => 'feishu_cinnabar_blessing_v2';
    } else if (finishId === 'celadon_glaze') {
      furMat = mkPhys({
        vertexColors: false, color: 0x3f8490, roughness: 0.12, metalness: 0.05,
        clearcoat: 1.0, clearcoatRoughness: 0.06, bumpMap: celadonCrackleBump, bumpScale: 0.006, envMapIntensity: 1.35
      });
    } else {
      furMat = mkPhys({
        vertexColors: true, color: 0xffffff, roughness: 0.88, metalness: 0.0,
        sheen: 0.48, sheenRoughness: 0.68, sheenColor: new THREE.Color(0xffe0bc)
      });
    }
    return (name) => {
      if (name === 'Eyes_Obsidian') return eyeMat;
      if (name === 'Eye_Catchlights') return catchMat;
      if (name === 'Nose_And_Whiskers') return noseMat;
      if (name === 'Daoist_Robe') return robeMat;
      if (name === 'Wudang_Charm_Cord') return cordMat;
      if (name === 'Wudang_Charm_Gold') return goldMat;
      return furMat;
    };
  }

  if (itemId === 'taiji_master') {
    const plinthMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.20, metalness: 0.16, clearcoat: 0.92, clearcoatRoughness: 0.14, envMapIntensity: 1.30 });
    const giltMat = mkPhys({ color: 0xf4ce74, roughness: 0.17, metalness: 0.95, clearcoat: 0.30, emissive: 0x3a2507, emissiveIntensity: 0.18, bumpMap: bronzeBump, bumpScale: 0.004, envMapIntensity: 1.50 });
    if (finishId === 'ming_gilded_bronze') {
      const figMat = mkPhys({ vertexColors: true, color: 0xdcb46c, roughness: 0.26, metalness: 0.88, clearcoat: 0.28, emissive: 0x261705, emissiveIntensity: 0.14, bumpMap: bronzeBump, bumpScale: 0.009, envMapIntensity: 1.42 });
      const sashMat = mkPhys({ vertexColors: true, color: 0xe8c474, roughness: 0.22, metalness: 0.92, emissive: 0x301e06, emissiveIntensity: 0.18, bumpMap: bronzeBump, bumpScale: 0.006, envMapIntensity: 1.45 });
      const cliffMat = mkPhys({ vertexColors: true, color: 0x625a4e, roughness: 0.52, metalness: 0.62, bumpMap: stoneChiselBump, bumpScale: 0.014, envMapIntensity: 1.25 });
      const trunkMat = mkPhys({ vertexColors: true, color: 0x7a6244, roughness: 0.44, metalness: 0.72, bumpMap: woodGrainBump, bumpScale: 0.012, envMapIntensity: 1.25 });
      const canopyMat = mkPhys({ vertexColors: true, color: 0x8ea478, roughness: 0.36, metalness: 0.64, clearcoat: 0.28, bumpMap: bronzeBump, bumpScale: 0.010, envMapIntensity: 1.30 });
      const qiMat = mkPhys({ color: 0xf8d988, roughness: 0.16, metalness: 0.92, clearcoat: 0.40, emissive: 0x7c5412, emissiveIntensity: 0.36, side: THREE.DoubleSide, envMapIntensity: 1.55 });
      return (name) => {
        if (name === 'Plinth_Base') return plinthMat;
        if (name === 'Gilt_Accents') return giltMat;
        if (name === 'Taiji_Qi_Ribbons') return qiMat;
        if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffMat;
        if (name === 'Pine_Trunk') return trunkMat;
        if (name === 'Pine_Canopy') return canopyMat;
        if (name === 'Master_Sashes') return sashMat;
        return figMat;
      };
    }
    if (finishId === 'ru_porcelain') {
      const porc = mkPhys({ vertexColors: false, color: 0x8eb6bc, roughness: 0.11, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.05, bumpMap: celadonCrackleBump, bumpScale: 0.008, envMapIntensity: 1.42 });
      const cliffPorc = mkPhys({ vertexColors: false, color: 0x5c7f88, roughness: 0.16, metalness: 0.05, clearcoat: 0.92, clearcoatRoughness: 0.08, bumpMap: celadonCrackleBump, bumpScale: 0.010, envMapIntensity: 1.35 });
      const pinePorc = mkPhys({ vertexColors: false, color: 0x457378, roughness: 0.15, metalness: 0.05, clearcoat: 0.95, clearcoatRoughness: 0.07, bumpMap: celadonCrackleBump, bumpScale: 0.007, envMapIntensity: 1.35 });
      const qiMat = mkPhys({ color: 0xf4dca4, roughness: 0.18, metalness: 0.84, clearcoat: 0.35, emissive: 0x5a4214, emissiveIntensity: 0.28, side: THREE.DoubleSide, envMapIntensity: 1.45 });
      return (name) => {
        if (name === 'Plinth_Base') return plinthMat;
        if (name === 'Gilt_Accents') return giltMat;
        if (name === 'Taiji_Qi_Ribbons') return qiMat;
        if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffPorc;
        if (name === 'Pine_Trunk' || name === 'Pine_Canopy') return pinePorc;
        return porc;
      };
    }
    // Default: Song Ink-Wash & Celadon Silk Gallery Edition (preserve exact baked vertex colors!)
    const figMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.44, metalness: 0.06, sheen: 0.72, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xc2d8e8), clearcoat: 0.14, envMapIntensity: 1.22 });
    const sashMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.38, metalness: 0.06, sheen: 0.82, sheenColor: new THREE.Color(0xeef4fa), side: THREE.DoubleSide, envMapIntensity: 1.20 });
    const cliffMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.72, metalness: 0.08, bumpMap: stoneChiselBump, bumpScale: 0.018, envMapIntensity: 1.15 });
    const trunkMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.78, metalness: 0.04, bumpMap: woodGrainBump, bumpScale: 0.018, envMapIntensity: 1.05 });
    const canopyMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.62, metalness: 0.04, sheen: 0.48, sheenColor: new THREE.Color(0x88b4a0), envMapIntensity: 1.12 });
    const qiMat = mkPhys({ color: 0xf2cf78, roughness: 0.18, metalness: 0.90, clearcoat: 0.35, emissive: 0x6e4d14, emissiveIntensity: 0.32, side: THREE.DoubleSide, envMapIntensity: 1.50 });
    return (name) => {
      if (name === 'Plinth_Base') return plinthMat;
      if (name === 'Gilt_Accents') return giltMat;
      if (name === 'Taiji_Qi_Ribbons') return qiMat;
      if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffMat;
      if (name === 'Pine_Trunk') return trunkMat;
      if (name === 'Pine_Canopy') return canopyMat;
      if (name === 'Master_Sashes') return sashMat;
      return figMat;
    };
  }

  if (itemId === 'xuanwu_bronze') {
    const plinthMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.20, metalness: 0.16, clearcoat: 0.92, clearcoatRoughness: 0.14, envMapIntensity: 1.32 });
    const giltMat = mkPhys({ color: 0xf4ce72, roughness: 0.16, metalness: 0.96, clearcoat: 0.34, emissive: 0x3b2606, emissiveIntensity: 0.18, bumpMap: bronzeBump, bumpScale: 0.005, envMapIntensity: 1.55 });
    if (finishId === 'yongle_gilt') {
      const goldShell = mkPhys({ vertexColors: true, color: 0xffe296, roughness: 0.20, metalness: 0.92, clearcoat: 0.38, emissive: 0x3b2708, emissiveIntensity: 0.16, bumpMap: bronzeBump, bumpScale: 0.012, envMapIntensity: 1.52 });
      const goldBody = mkPhys({ vertexColors: true, color: 0xf2ca74, roughness: 0.26, metalness: 0.88, emissive: 0x2b1b05, emissiveIntensity: 0.14, bumpMap: bronzeBump, bumpScale: 0.010, envMapIntensity: 1.45 });
      const goldSerp = mkPhys({ vertexColors: true, color: 0xffe8a6, roughness: 0.18, metalness: 0.94, clearcoat: 0.45, emissive: 0x422d0a, emissiveIntensity: 0.20, bumpMap: bronzeBump, bumpScale: 0.011, envMapIntensity: 1.55 });
      const ironCloud = mkPhys({ vertexColors: true, color: 0x5c6472, roughness: 0.48, metalness: 0.66, bumpMap: bronzeBump, bumpScale: 0.012, envMapIntensity: 1.25 });
      return (name) => (name === 'Plinth_Base' ? plinthMat : name === 'Gilt_Accents' ? giltMat : name === 'Cloud_Throne' ? ironCloud : name === 'Serpent_Coil' ? goldSerp : name === 'Tortoise_Body_Head' ? goldBody : goldShell);
    }
    if (finishId === 'qinglv_mineral') {
      const jadeShell = mkPhys({ vertexColors: true, color: 0x5ec8c8, roughness: 0.16, metalness: 0.20, clearcoat: 0.94, clearcoatRoughness: 0.08, bumpMap: celadonCrackleBump, bumpScale: 0.009, envMapIntensity: 1.40 });
      const jadeBody = mkPhys({ vertexColors: true, color: 0x6cb8a6, roughness: 0.24, metalness: 0.22, clearcoat: 0.72, bumpMap: celadonCrackleBump, bumpScale: 0.008, envMapIntensity: 1.32 });
      const jadeSerp = mkPhys({ vertexColors: true, color: 0x7ae0be, roughness: 0.15, metalness: 0.30, clearcoat: 0.96, emissive: 0x12362c, emissiveIntensity: 0.18, bumpMap: celadonCrackleBump, bumpScale: 0.008, envMapIntensity: 1.42 });
      const stoneCloud = mkPhys({ vertexColors: true, color: 0xaac0cc, roughness: 0.46, metalness: 0.16, clearcoat: 0.35, bumpMap: stoneChiselBump, bumpScale: 0.012, envMapIntensity: 1.20 });
      return (name) => (name === 'Plinth_Base' ? plinthMat : name === 'Gilt_Accents' ? giltMat : name === 'Cloud_Throne' ? stoneCloud : name === 'Serpent_Coil' ? jadeSerp : name === 'Tortoise_Body_Head' ? jadeBody : jadeShell);
    }
    // Default: Palace Museum Antique Xuan-Bronze & Verdigris Patina (color: 0xffffff so baked patina & gold bevel wear shine purely!)
    const bronzeShell = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.26, metalness: 0.86, clearcoat: 0.28, clearcoatRoughness: 0.24, emissive: 0x16120c, emissiveIntensity: 0.12, bumpMap: bronzeBump, bumpScale: 0.013, envMapIntensity: 1.45 });
    const bronzeBody = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.30, metalness: 0.84, clearcoat: 0.20, emissive: 0x18130c, emissiveIntensity: 0.10, bumpMap: bronzeBump, bumpScale: 0.011, envMapIntensity: 1.38 });
    const serpMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.22, metalness: 0.82, clearcoat: 0.42, clearcoatRoughness: 0.18, emissive: 0x10201a, emissiveIntensity: 0.14, bumpMap: bronzeBump, bumpScale: 0.012, envMapIntensity: 1.48 });
    const cloudMat = mkPhys({ vertexColors: true, color: 0xffffff, roughness: 0.46, metalness: 0.48, clearcoat: 0.18, bumpMap: bronzeBump, bumpScale: 0.010, envMapIntensity: 1.22 });
    return (name) => (name === 'Plinth_Base' ? plinthMat : name === 'Gilt_Accents' ? giltMat : name === 'Cloud_Throne' ? cloudMat : name === 'Serpent_Coil' ? serpMat : name === 'Tortoise_Body_Head' ? bronzeBody : bronzeShell);
  }

  // Exhibit 03: Palace Museum Twelve Beams Carpentry
  const palettes = {
    aged_nanmu: { timber: 0xf4e4d0, wedge: 0xdcc0a8, stone: 0xffffff, crown: 0xffffff, crownCoat: 0.68, crownRough: 0.24, crownBump: woodGrainBump },
    dark_walnut: { timber: 0x76543e, wedge: 0xf0c972, stone: 0x7a8490, crown: 0x8c6444, crownCoat: 0.46, crownRough: 0.30, crownBump: woodGrainBump },
    imperial_vermilion: { timber: 0xd44636, wedge: 0xf2ca6e, stone: 0xffffff, crown: 0x2a8898, crownCoat: 0.96, crownRough: 0.14, crownBump: celadonCrackleBump }
  };
  const pal = palettes[finishId] || palettes.aged_nanmu;
  const timberMat = mkPhys({ vertexColors: true, color: pal.timber, roughness: 0.36, metalness: 0.04, clearcoat: 0.36, clearcoatRoughness: 0.26, bumpMap: woodGrainBump, bumpScale: 0.014, envMapIntensity: 1.22 });
  const wedgeMat = mkPhys({ vertexColors: true, color: pal.wedge, roughness: 0.32, metalness: finishId === 'aged_nanmu' ? 0.06 : 0.72, clearcoat: 0.40, bumpMap: woodGrainBump, bumpScale: 0.010, envMapIntensity: 1.28 });
  const stoneMat = mkPhys({ vertexColors: true, color: pal.stone, roughness: 0.66, metalness: 0.08, clearcoat: 0.16, bumpMap: stoneChiselBump, bumpScale: 0.015, envMapIntensity: 1.15 });
  const brassMat = mkPhys({ color: 0xf2cb70, roughness: 0.18, metalness: 0.95, clearcoat: 0.30, emissive: 0x382406, emissiveIntensity: 0.16, bumpMap: bronzeBump, bumpScale: 0.004, envMapIntensity: 1.50 });
  const mortiseMat = mkStd({ vertexColors: true, color: 0x120c08, roughness: 0.94, metalness: 0.0 });
  const crownMat = mkPhys({ vertexColors: finishId === 'aged_nanmu', color: pal.crown, roughness: pal.crownRough, metalness: 0.06, clearcoat: pal.crownCoat, clearcoatRoughness: 0.14, bumpMap: pal.crownBump, bumpScale: 0.008, envMapIntensity: 1.32 });

  return (name, origMatName = '') => {
    const k = `${name} ${origMatName}`;
    if (k.includes('Brass')) return brassMat;
    if (k.includes('Stone') || k.includes('Pedestal')) return stoneMat;
    if (k.includes('Mortise')) return mortiseMat;
    if (k.includes('Wedge') || k.includes('Collar') || k.includes('Hardwood')) return wedgeMat;
    if (k.includes('Dougong') || k.includes('Vermilion')) return crownMat;
    return timberMat;
  };
}

function disposeObjectResources(root, { disposeGeometry = false, onlyShopOwned = true } = {}) {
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
      if (onlyShopOwned && !m.userData?.shopOwned) continue;
      seenMat.add(m);
      for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'bumpMap']) {
        const tx = m[texKey];
        if (tx && tx.isTexture && !tx.userData?.sharedVitrineMap && !seenTex.has(tx)) {
          seenTex.add(tx);
          try { tx.dispose(); } catch (_) {}
        }
      }
      try { m.dispose(); } catch (_) {}
    }
  });
}

function buildPostcardConfig(motifId, unlockedWonders, timestampMs) {
  const motif = V7_MOTIFS.find((m) => m.id === motifId) || V7_MOTIFS[3];
  const nowDate = new Date(timestampMs);
  const daoist = computeDaoistTimestamp(nowDate, motif.hexChar);
  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: motif.alt || 1612,
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine: `武当造物 · 《${motif.fullTitle}》鎏金花笺概念展品，承《黄帝内经》昼夜百刻时辰与四境云岚。`,
    sealChar: motif.hexChar,
    unlockedWonders: Array.isArray(unlockedWonders) ? unlockedWonders : [],
    daoist,
    sealTimestampMs: timestampMs,
    postmarkTilt: -0.17
  };
}

function create3DPostcardExhibit(motifId, getUnlockedWonders, onTextureRedrawn) {
  const group = new THREE.Group();
  let disposed = false;
  let paintSeq = 0;
  let currentMotifId = motifId;
  const pinnedTs = Date.now();

  const walnutMat = markOwned(new THREE.MeshPhysicalMaterial({
    color: 0x3b2518,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28
  }));
  const brassInlayMat = markOwned(new THREE.MeshStandardMaterial({
    color: 0xd9b366,
    roughness: 0.22,
    metalness: 0.90
  }));

  const easelBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.56), walnutMat);
  easelBase.position.set(0, 0.07, 0);
  easelBase.castShadow = true;
  easelBase.receiveShadow = true;

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.16), walnutMat);
  frontLip.position.set(0, 0.17, 0.20);
  const backLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.16), walnutMat);
  backLip.position.set(0, 0.17, -0.20);
  const frontBrassBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.016, 0.016), brassInlayMat);
  frontBrassBar.position.set(0, 0.07, 0.284);
  group.add(easelBase, frontLip, backLip, frontBrassBar);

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

  const notifyRedrawn = () => {
    if (!disposed && typeof onTextureRedrawn === 'function') onTextureRedrawn();
  };

  const paintBoth = (mId) => {
    if (disposed) return;
    const seq = ++paintSeq;
    currentMotifId = mId;
    const wonders = typeof getUnlockedWonders === 'function' ? getUnlockedWonders() : [];
    const cfg = buildPostcardConfig(mId, wonders, pinnedTs);

    renderPostcardFront(frontCv, cfg, () => {
      if (disposed || seq !== paintSeq) return;
      renderPostcardFront(frontCv, cfg);
      frontTex.needsUpdate = true;
      notifyRedrawn();
    });
    renderPostcardBack(backCv, cfg, () => {
      if (disposed || seq !== paintSeq) return;
      renderPostcardBack(backCv, cfg);
      backTex.needsUpdate = true;
      notifyRedrawn();
    });
    frontTex.needsUpdate = true;
    backTex.needsUpdate = true;
    notifyRedrawn();
  };

  paintBoth(motifId);

  if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
    Promise.allSettled([
      document.fonts.load('400 32px "WudangSerif"'),
      document.fonts.load('600 32px "WudangSerif"'),
      document.fonts.load('400 32px "WudangKai"')
    ]).then(() => {
      if (!disposed) paintBoth(currentMotifId);
    });
  }

  const edgeGoldMat = markOwned(new THREE.MeshStandardMaterial({
    color: 0xdfb96a,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x3b2608,
    emissiveIntensity: 0.16
  }));
  const frontMat = markOwned(new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24
  }));
  const backMat = markOwned(new THREE.MeshPhysicalMaterial({
    map: backTex,
    color: 0xd6d0c4,
    roughness: 0.82,
    metalness: 0.0,
    clearcoat: 0.0
  }));

  const cardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 1.58, 0.052),
    [edgeGoldMat, edgeGoldMat, edgeGoldMat, edgeGoldMat, frontMat, backMat]
  );
  cardMesh.position.set(0, 0.94, 0.01);
  cardMesh.rotation.x = -0.055;
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  group.add(cardMesh);

  group.userData = {
    isPostcardExhibit: true,
    updateMotif: paintBoth,
    repaint: () => { if (!disposed) paintBoth(currentMotifId); },
    markDisposed: () => {
      disposed = true;
      paintSeq += 1;
    }
  };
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
      wakeLoop: () => {},
      getState: () => ({ loaded: false, activeId: null, exploded: false })
    };
  }

  const state = {
    loaded: false,
    catalog: null,
    activeIdx: 0,
    selectedFinishByItem: Object.create(null),
    autoRotate: !isReducedMotion(),
    lightMode: 'warm',
    exploded: false,
    explodeVal: 0,
    postcardBack: false,
    inView: false,
    contextLost: false,
    disposed: false
  };

  let renderer = null;
  let scene = null;
  let camera = null;
  let pmremRT = null;
  let plinthTopTex = null;
  let pbrMaps = {};
  let keyLight = null;
  let rimLight = null;
  let fillLight = null;
  let hemiLight = null;
  let plinthGroup = null;
  let flightStandGroup = null;
  let modelStage = null;
  let gltfLoader = null;
  let resizeObserver = null;
  let resizeListener = null;
  let intersectionObserver = null;
  let rafId = 0;
  let lastFrameTs = 0;
  const glbCache = new Map();
  const glbPending = new Map();
  let activeModelWrap = null;
  let activeModelItem = null;
  let activeMovables = [];
  let activeGuideLines = null;
  let activeGuideMat = null;
  let loadSeq = 0;
  let stageInitialized = false;
  let lastRenderedItemId = null;
  let pendingScrollToShop = false;

  const flipAnim = {
    active: false,
    startMs: 0,
    durationMs: 420,
    fromY: 0,
    toY: 0,
    fromPitch: 0.13,
    toPitch: 0.13
  };

  const orbit = {
    rotY: -0.22,
    targetRotY: -0.22,
    velY: 0,
    pitch: 0.22,
    targetPitch: 0.22,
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

  function playUiFoley(kind = 'qing') {
    if (!wudangAudio || typeof wudangAudio.isSoundOn !== 'function' || !wudangAudio.isSoundOn()) return;
    try {
      if (kind === 'wood') wudangAudio.playWoodMortise({ exploded: state.exploded, gain: 0.44, pan: 0 });
      else if (kind === 'paper') wudangAudio.playPaperFlip?.({ gain: 0.45 });
      else if (kind === 'finish') wudangAudio.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
      else wudangAudio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
    } catch (_) {}
  }

  function isOccluded() {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.hidden
      || document.body.classList.contains('shichen-open')
      || document.body.classList.contains('lightbox-open')
    );
  }

  function setLoaderState(text, { spinner = true, retry = false } = {}) {
    if (dom.loaderText) dom.loaderText.textContent = text;
    if (dom.loaderRing) dom.loaderRing.classList.toggle('is-stopped', !spinner);
    if (dom.retryBtn) dom.retryBtn.classList.toggle('is-visible', retry);
    if (dom.loaderVeil) dom.loaderVeil.classList.remove('is-hidden');
  }

  function hideLoader() {
    if (dom.loaderVeil) dom.loaderVeil.classList.add('is-hidden');
    if (dom.retryBtn) dom.retryBtn.classList.remove('is-visible');
  }

  function syncAutoRotateUI() {
    if (!dom.autoRotBtn) return;
    dom.autoRotBtn.classList.toggle('is-active', state.autoRotate);
    dom.autoRotBtn.setAttribute('aria-pressed', state.autoRotate ? 'true' : 'false');
    dom.autoRotBtn.textContent = state.autoRotate ? '缓转 · 开' : '缓转 · 停';
  }

  function clearActiveModel() {
    if (!modelStage) return;
    if (activeModelWrap) {
      if (typeof activeModelWrap.userData?.markDisposed === 'function') {
        activeModelWrap.userData.markDisposed();
      }
      const isCard = Boolean(activeModelWrap.userData?.isPostcardExhibit);
      modelStage.remove(activeModelWrap);
      disposeObjectResources(activeModelWrap, { disposeGeometry: isCard, onlyShopOwned: true });
      activeModelWrap = null;
    }
    activeModelItem = null;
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

  function handleVisibilityChange() {
    if (!document.hidden && state.inView && !state.disposed) {
      wakeLoop();
    }
  }

  function handlePageShow(e) {
    if (e && e.persisted && !state.disposed && state.inView) {
      renderOneFrame();
      wakeLoop();
    }
  }

  function rebuildEnvironment() {
    if (!renderer || !scene) return;
    if (pmremRT) {
      try { pmremRT.dispose(); } catch (_) {}
      pmremRT = null;
    }
    // Custom Dark-Museum Luxury Softbox Studio PMREM (replaces flat white RoomEnvironment!)
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const studioScene = new THREE.Scene();
    studioScene.background = new THREE.Color(0x0b0e15);
    const addStrip = (w, h, colorHex, intensity, pos, lookAt) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      studioScene.add(m);
    };
    // Key tall warm champagne softbox strip (creates sleek gallery specular ribbons on bronze/gold/porcelain)
    addStrip(3.8, 9.5, 0xfff2da, 5.8, [7.2, 4.6, 5.6], [0, 0.8, 0]);
    // Overhead soft pearl gallery ceiling diffuser
    addStrip(8.0, 5.5, 0xedf4ff, 3.0, [0.0, 8.6, 1.0], [0, 0.5, 0]);
    // Dramatic warm champagne-gold back-left rim light strip
    addStrip(2.8, 8.5, 0xffd07a, 6.4, [-6.4, 3.8, -5.8], [0, 0.8, 0]);
    // Cool Song-mist celadon counter-fill strip
    addStrip(4.6, 6.0, 0x8fc0d8, 2.2, [-6.8, 2.2, 4.6], [0, 0.7, 0]);
    // Subtle dark slate floor bounce
    addStrip(14.0, 14.0, 0x1e2530, 0.7, [0, -5.2, 0], [0, 0, 0]);

    pmremRT = pmremGen.fromScene(studioScene, 0.032);
    studioScene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    pmremGen.dispose();
    scene.environment = pmremRT.texture;
    scene.environmentIntensity = 1.06;
  }

  function handlePageHide(e) {
    // Preserve full WebGL state when browser stores page in bfcache
    if (e && e.persisted) {
      stopLoop();
      return;
    }
    state.disposed = true;
    stopLoop();
    try {
      if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
      if (resizeListener) { window.removeEventListener('resize', resizeListener); resizeListener = null; }
      if (intersectionObserver) { intersectionObserver.disconnect(); intersectionObserver = null; }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('pagehide', handlePageHide);
      clearActiveModel();
      glbPending.clear();
      for (const cachedScene of glbCache.values()) {
        disposeObjectResources(cachedScene, { disposeGeometry: true, onlyShopOwned: false });
      }
      glbCache.clear();
      if (plinthGroup) {
        disposeObjectResources(plinthGroup, { disposeGeometry: true, onlyShopOwned: false });
      }
      if (pmremRT) { pmremRT.dispose(); pmremRT = null; }
      if (plinthTopTex) { plinthTopTex.dispose(); plinthTopTex = null; }
      for (const tx of Object.values(pbrMaps || {})) {
        if (tx && typeof tx.dispose === 'function') tx.dispose();
      }
      pbrMaps = {};
      if (renderer) { renderer.dispose(); renderer = null; }
    } catch (_) {}
  }

  function initThreeStage(canvasWrap) {
    if (renderer || state.disposed) return;
    if (typeof WebGLRenderingContext === 'undefined') {
      setLoaderState('当前浏览器未启用 WebGL，可浏览右侧展品工艺规制', { spinner: false, retry: false });
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      setLoaderState('当前设备暂无法创建三维展台，可浏览右侧展品工艺规制', { spinner: false, retry: false });
      return;
    }

    const w = Math.max(240, canvasWrap.clientWidth || 640);
    const h = Math.max(240, canvasWrap.clientHeight || 440);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasWrap.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      state.contextLost = true;
      stopLoop();
      setLoaderState('三维画布上下文已暂停，稍候自动恢复', { spinner: false, retry: false });
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      if (state.disposed) return;
      state.contextLost = false;
      rebuildEnvironment();
      if (plinthTopTex) plinthTopTex.needsUpdate = true;
      if (activeModelWrap?.userData?.isPostcardExhibit && typeof activeModelWrap.userData.repaint === 'function') {
        activeModelWrap.userData.repaint();
      }
      if (activeModelWrap) hideLoader();
      else loadModelForActiveItem();
      renderOneFrame();
      wakeLoop();
    });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 1.35, 5.65);
    camera.lookAt(0, 0.56, 0);

    rebuildEnvironment();
    pbrMaps = createVitrinePbrMaps();

    hemiLight = new THREE.HemisphereLight(0xf5e8d2, 0x161d28, 0.52);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff1d6, 2.45);
    keyLight.position.set(3.6, 5.4, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.00018;
    keyLight.shadow.normalBias = 0.036;
    scene.add(keyLight);

    rimLight = new THREE.DirectionalLight(0xe4bc6c, 1.85);
    rimLight.position.set(-4.2, 3.2, -3.8);
    scene.add(rimLight);

    fillLight = new THREE.DirectionalLight(0x8cb8d4, 0.68);
    fillLight.position.set(-3.0, 1.7, 3.6);
    scene.add(fillLight);

    plinthGroup = new THREE.Group();
    plinthTopTex = createPlinthTopTexture();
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
      new THREE.CylinderGeometry(1.12, 1.18, 0.13, 48),
      [lacquerMat, topDiskMat, lacquerMat]
    );
    upperDeck.position.y = -0.065;
    upperDeck.receiveShadow = true;

    const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, 0.13, 48), lacquerMat);
    lowerBase.position.y = -0.195;
    lowerBase.receiveShadow = true;

    const brassRim = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.014, 12, 64), brassMat);
    brassRim.rotation.x = Math.PI / 2;
    brassRim.position.y = -0.002;

    const brassBaseRim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.011, 10, 64), brassMat);
    brassBaseRim.rotation.x = Math.PI / 2;
    brassBaseRim.position.y = -0.13;

    plinthGroup.add(upperDeck, lowerBase, brassRim, brassBaseRim);
    scene.add(plinthGroup);

    flightStandGroup = new THREE.Group();
    // Flush magnetic brass flight stand cupping Feishu's belly cleanly at Y=0.568 (ZERO chest impalement!)
    const standCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.18),
      new THREE.Vector3(0, 0.24, -0.22),
      new THREE.Vector3(0, 0.45, -0.10),
      new THREE.Vector3(0, 0.565, 0.00)
    ]);
    const rodMesh = new THREE.Mesh(new THREE.TubeGeometry(standCurve, 24, 0.017, 10, false), brassMat);
    const socketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.04, 24), brassMat);
    socketMesh.position.set(0, 0.02, -0.18);
    const cradleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.026, 0.022, 16), brassMat);
    cradleCap.position.set(0, 0.568, 0.00);
    flightStandGroup.add(rodMesh, socketMesh, cradleCap);
    flightStandGroup.visible = false;
    plinthGroup.add(flightStandGroup);

    modelStage = new THREE.Group();
    plinthGroup.add(modelStage);

    gltfLoader = new GLTFLoader();

    canvasWrap.addEventListener('pointerdown', (e) => {
      if (orbit.dragging || !e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      flipAnim.active = false;
      orbit.dragging = true;
      orbit.pointerId = e.pointerId;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = performance.now();
      orbit.velY = 0;
      canvasWrap.classList.add('is-dragging');
      try { canvasWrap.setPointerCapture(e.pointerId); } catch (_) {}
      wakeLoop();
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
      wakeLoop();
    });

    const endDrag = (e) => {
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      orbit.dragging = false;
      orbit.pointerId = null;
      canvasWrap.classList.remove('is-dragging');
      try {
        if (canvasWrap.hasPointerCapture(e.pointerId)) canvasWrap.releasePointerCapture(e.pointerId);
      } catch (_) {}
      // Do not inject rotational flick inertia when browser cancels pointer for vertical touch scrolling
      if (e.type !== 'pointercancel') {
        const stale = performance.now() - orbit.lastTs > 90;
        if (!stale) {
          orbit.targetRotY += THREE.MathUtils.clamp(orbit.velY * 0.16, -0.9, 0.9);
        }
      }
      wakeLoop();
    };
    canvasWrap.addEventListener('pointerup', endDrag);
    canvasWrap.addEventListener('pointercancel', endDrag);

    canvasWrap.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + (e.deltaY > 0 ? 0.12 : -0.12), 0.72, 1.38);
      wakeLoop();
    }, { passive: false });

    const onResize = () => {
      if (state.disposed || state.contextLost || !renderer || !camera || !canvasWrap) return;
      const rw = Math.max(240, canvasWrap.clientWidth || 640);
      const rh = Math.max(240, canvasWrap.clientHeight || 440);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
      renderOneFrame();
    };
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(canvasWrap);
    } else {
      resizeListener = onResize;
      window.addEventListener('resize', resizeListener);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('pagehide', handlePageHide);
  }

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
    keyLight.intensity = cool ? 2.28 : 2.52;
    rimLight.color.setHex(cool ? 0x92c8e0 : 0xe4bc6c);
    rimLight.intensity = cool ? 1.80 : 1.88;
    fillLight.color.setHex(cool ? 0xc2dce8 : 0x8cb8d4);
    hemiLight.color.setHex(cool ? 0xdcebf5 : 0xf5e8d2);
    if (dom.stageCol) dom.stageCol.classList.toggle('light-cool', cool);
    if (dom.lightBtn) {
      dom.lightBtn.textContent = cool ? '清岚光' : '暖金光';
      dom.lightBtn.setAttribute('aria-pressed', cool ? 'true' : 'false');
    }
    renderOneFrame();
  }

  function applyFinishToActiveModel(item, finishId) {
    if (!activeModelWrap || !activeModelItem || activeModelItem.id !== item.id) return;
    if (item.kind === 'postcard' && typeof activeModelWrap.userData?.updateMotif === 'function') {
      activeModelWrap.userData.updateMotif(finishId);
      wakeLoop();
      return;
    }
    disposeObjectResources(activeModelWrap, { disposeGeometry: false, onlyShopOwned: true });
    const matPicker = buildFigurineMaterials(item.id, finishId, pbrMaps);
    activeModelWrap.traverse((obj) => {
      if (!obj.isMesh) return;
      if (!obj.userData.origMatName) {
        const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        obj.userData.origMatName = m?.name || '';
      }
      obj.material = matPicker(obj.name || '', obj.userData.origMatName);
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
    renderOneFrame();
  }

  function mountPostcardExhibit(item) {
    clearActiveModel();
    const fin = getSelectedFinish(item);
    const wrap = create3DPostcardExhibit(fin.id, getUnlockedWonders, () => {
      renderOneFrame();
    });
    activeModelWrap = wrap;
    activeModelItem = item;
    modelStage.add(wrap);
    if (flightStandGroup) flightStandGroup.visible = false;

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.28;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.14;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
  }

  function mountParsedModel(item, parsedScene) {
    clearActiveModel();
    const clone = parsedScene.clone(true);
    clone.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const targetSpan = item.camera?.scaleTarget || 2.15;
    const s = targetSpan / maxDim;

    const cradleY = item.camera?.flightStand ? 0.578 : 0.0;
    const zOff = Number(item.camera?.zOffset || 0);
    clone.scale.setScalar(s);
    clone.position.set(
      -rawCenter.x * s,
      -rawBox.min.y * s + (item.camera?.elevY || 0) - cradleY,
      -rawCenter.z * s + zOff
    );

    const wrap = new THREE.Group();
    wrap.position.set(0, cradleY, 0);
    wrap.userData.baseY = cradleY;
    wrap.add(clone);

    activeMovables = [];
    if (item.camera?.explodable) {
      const guideVerts = [];
      clone.traverse((obj) => {
        if (!obj.isMesh) return;
        const ex = obj.userData || {};
        if (ex.kind === 'beam') {
          const dir = Array.isArray(ex.dir) ? ex.dir : [1, 0];
          const basePos = obj.position.clone();
          const tier = Number(ex.tier || 0);
          const yCoord = Number(ex.y ?? basePos.y);
          activeMovables.push({ obj, kind: 'beam', tier, dirX: dir[0], dirZ: dir[1], basePos });
          // Emit one dashed guide line per beam (skip wedge child duplicates)
          if (!String(obj.name || '').includes('Wedge')) {
            guideVerts.push(
              0, yCoord, 0,
              dir[0] * 0.52, yCoord + (tier - 1) * 0.14, dir[1] * 0.52
            );
          }
        } else if (ex.kind === 'crown') {
          activeMovables.push({ obj, kind: 'crown', basePos: obj.position.clone() });
        }
      });

      if (guideVerts.length) {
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
    activeModelItem = item;
    modelStage.add(wrap);

    if (flightStandGroup) {
      flightStandGroup.visible = Boolean(item.camera?.flightStand);
    }

    const fin = getSelectedFinish(item);
    applyFinishToActiveModel(item, fin.id);

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.35;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.22;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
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
    const url = sanitizeGlbUrl(item.glbUrl);
    if (!url) {
      setLoaderState('展品模型路径校验未通过', { spinner: false, retry: false });
      return;
    }
    if (glbCache.has(url)) {
      mountParsedModel(item, glbCache.get(url));
      return;
    }

    // Clear previous exhibit cleanly before async load so stale meshes cannot be mutated mid-flight
    flipAnim.active = false;
    clearActiveModel();
    if (flightStandGroup) flightStandGroup.visible = false;
    renderOneFrame();
    setLoaderState(`正在入柜《${item.title.split('·')[0].trim()}》3D 原模…`, { spinner: true, retry: false });

    let pendingPromise = glbPending.get(url);
    if (!pendingPromise) {
      pendingPromise = new Promise((resolve, reject) => {
        gltfLoader.load(
          url,
          (gltf) => {
            glbPending.delete(url);
            if (!gltf || !gltf.scene) {
              reject(new Error('Empty GLTF scene'));
              return;
            }
            if (state.disposed) {
              disposeObjectResources(gltf.scene, { disposeGeometry: true, onlyShopOwned: false });
              reject(new Error('Disposed'));
              return;
            }
            glbCache.set(url, gltf.scene);
            resolve(gltf.scene);
          },
          undefined,
          (err) => {
            glbPending.delete(url);
            reject(err || new Error('GLB load failed'));
          }
        );
      });
      glbPending.set(url, pendingPromise);
    }

    pendingPromise.then(
      (sceneObj) => {
        if (state.disposed || seq !== loadSeq) return;
        mountParsedModel(item, sceneObj);
      },
      () => {
        if (!state.disposed && seq === loadSeq) {
          setLoaderState('三维展品加载受阻，可点击重试或先浏览右侧工艺说明', { spinner: false, retry: true });
        }
      }
    );
  }

  function renderOneFrame() {
    if (state.disposed || state.contextLost || !renderer || !scene || !camera) return;
    const item = activeModelItem || getActiveItem();
    if (plinthGroup) plinthGroup.rotation.y = orbit.rotY;
    const aspect = camera.aspect || 1;
    const portraitPull = aspect < 1.0 ? Math.min(1.36, 1.0 / Math.max(0.72, aspect)) : 1.0;
    const explodePull = state.explodeVal * 0.85;
    const explodeLift = state.explodeVal * 0.16;
    const baseDist = item?.camera?.dist ?? 5.15;
    const baseLookY = item?.camera?.lookY ?? 0.78;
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
    if (state.disposed || state.contextLost || !state.inView || isOccluded() || !renderer || !scene || !camera) {
      rafId = 0;
      return;
    }

    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = now;

    if (flipAnim.active) {
      const u = Math.min(1, Math.max(0, (now - flipAnim.startMs) / flipAnim.durationMs));
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      orbit.rotY = flipAnim.fromY + (flipAnim.toY - flipAnim.fromY) * ease;
      orbit.targetRotY = orbit.rotY;
      orbit.pitch = flipAnim.fromPitch + (flipAnim.toPitch - flipAnim.fromPitch) * ease;
      orbit.targetPitch = orbit.pitch;
      if (u >= 1) {
        orbit.rotY = orbit.targetRotY = flipAnim.toY;
        orbit.pitch = orbit.targetPitch = flipAnim.toPitch;
        flipAnim.active = false;
      }
    } else {
      if (!orbit.dragging && state.autoRotate) {
        orbit.targetRotY += dt * 0.30;
      }
      orbit.rotY += (orbit.targetRotY - orbit.rotY) * (1 - Math.exp(-7.5 * dt));
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * (1 - Math.exp(-7.5 * dt));
    }
    orbit.zoom += (orbit.targetZoom - orbit.zoom) * (1 - Math.exp(-8.0 * dt));

    const mounted = activeModelItem || getActiveItem();
    if (mounted?.kind === 'postcard' && !flipAnim.active) {
      const facingBack = Math.cos(orbit.rotY) < 0;
      if (facingBack !== state.postcardBack) {
        state.postcardBack = facingBack;
        syncFlipButtonInPlace();
      }
    }
    const bobbing = Boolean(activeModelWrap && mounted?.camera?.flightStand && !isReducedMotion());
    const baseY = activeModelWrap?.userData?.baseY || 0;
    if (bobbing) {
      // Pivot gracefully right around the brass cradle cup at Y=0.578 (ZERO underside sliding or air gap!)
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = Math.sin(now * 0.0020) * 0.036;
      activeModelWrap.rotation.z = Math.cos(now * 0.0015) * 0.032;
    } else if (activeModelWrap) {
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = 0;
      activeModelWrap.rotation.z = 0;
    }

    const targetEv = state.exploded ? 1.0 : 0.0;
    if (activeMovables.length > 0) {
      state.explodeVal += (targetEv - state.explodeVal) * (1 - Math.exp(-4.6 * dt));
      applyExplodePositions(state.explodeVal);
    }

    renderOneFrame();

    // Sleep when settled & idle (saves battery/GPU when autoRotate is paused or reduced-motion is enabled)
    const settled = !flipAnim.active
      && !state.autoRotate
      && !orbit.dragging
      && !bobbing
      && Math.abs(orbit.targetRotY - orbit.rotY) < 0.0005
      && Math.abs(orbit.targetPitch - orbit.pitch) < 0.0005
      && Math.abs(orbit.targetZoom - orbit.zoom) < 0.0005
      && Math.abs(targetEv - state.explodeVal) < 0.0005;

    if (settled) {
      orbit.rotY = orbit.targetRotY;
      orbit.pitch = orbit.targetPitch;
      orbit.zoom = orbit.targetZoom;
      state.explodeVal = targetEv;
      renderOneFrame();
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(stepLoop);
  }

  function wakeLoop() {
    if (rafId || state.disposed || state.contextLost || !state.inView || isOccluded() || !renderer) return;
    lastFrameTs = 0;
    rafId = requestAnimationFrame(stepLoop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function syncExplodeButtonInPlace() {
    const btn = dom.contextActions?.querySelector('button[data-ctx="explode"]');
    if (!btn) return;
    btn.classList.toggle('is-explode', state.exploded);
    btn.setAttribute('aria-pressed', state.exploded ? 'true' : 'false');
    btn.textContent = state.exploded ? '复位十二梁榫卯' : '拆解十二梁榫卯结构';
  }

  function syncFlipButtonInPlace() {
    const btn = dom.contextActions?.querySelector('button[data-ctx="flip"]');
    if (!btn) return;
    btn.setAttribute('aria-pressed', state.postcardBack ? 'true' : 'false');
    btn.textContent = state.postcardBack ? '翻回花笺正面 ↻' : '翻看花笺背面 ↻';
  }

  function renderContextualActions(item) {
    if (!dom.contextActions) return;
    if (item.kind === 'postcard') {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-primary" data-ctx="shichen">落印定制此刻《武当云海时辰笺》 ↗</button>
        <button type="button" class="fig-cta-secondary" data-ctx="flip" aria-pressed="${state.postcardBack ? 'true' : 'false'}">${state.postcardBack ? '翻回花笺正面 ↻' : '翻看花笺背面 ↻'}</button>
      `;
    } else if (item.camera?.explodable) {
      dom.contextActions.innerHTML = `
        <button type="button" class="fig-cta-secondary${state.exploded ? ' is-explode' : ''}" data-ctx="explode" aria-pressed="${state.exploded ? 'true' : 'false'}">${state.exploded ? '复位十二梁榫卯' : '拆解十二梁榫卯结构'}</button>
      `;
    } else {
      dom.contextActions.innerHTML = `
        <span class="fig-context-cue sans">拖拽左侧展台 360° 细赏肌理 · 切换上方涂装实时映照</span>
      `;
    }
  }

  function resolveItemAltitude(item, finish) {
    if (item.kind === 'postcard' && finish?.id) {
      const m = V7_MOTIFS.find((it) => it.id === finish.id);
      if (m?.alt) return m.alt;
    }
    return item.altitudeM;
  }

  function renderActiveItemUI({ finishOnly = false } = {}) {
    const item = getActiveItem();
    if (!item) return;
    const finish = getSelectedFinish(item);
    const activeAltM = resolveItemAltitude(item, finish);
    const unlockedList = getUnlockedWonders() || [];
    const wonderUnlocked = Boolean(item.wonderId && unlockedList.includes(item.wonderId));

    // In-place update when only changing finish on the same exhibit (preserves keyboard focus!)
    if (finishOnly && lastRenderedItemId === item.id) {
      dom.finishName.textContent = finish.name;
      dom.finishDesc.textContent = finish.desc;
      dom.stageRealm.textContent = `${item.realm} · ALT ${activeAltM}M`;
      dom.altTag.textContent = `ALT ${activeAltM}M`;
      dom.finishGrid.querySelectorAll('button[data-finish]').forEach((btn) => {
        const selected = btn.dataset.finish === finish.id;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });
      return;
    }

    lastRenderedItemId = item.id;
    dom.sealBadge.textContent = item.sealChar;
    dom.stageRealm.textContent = `${item.realm} · ALT ${activeAltM}M`;
    dom.stageNo.textContent = `EXHIBIT NO. ${item.no} / ${String(state.catalog.items.length).padStart(2, '0')}`;

    dom.wonderBadge.classList.toggle('is-unlocked', Boolean(wonderUnlocked && item.wonderGift));
    if (wonderUnlocked && item.wonderGift) {
      dom.wonderText.textContent = item.wonderGift;
    }

    dom.badgeTag.textContent = item.badge;
    dom.altTag.textContent = `ALT ${activeAltM}M`;
    dom.title.textContent = item.title;
    dom.subtitle.textContent = item.subtitle;
    dom.quote.textContent = item.quote;

    dom.finishGroupLabel.textContent = item.kind === 'postcard' ? '实时切换四境漆金版式' : '实时切换 3D 涂装方案';
    dom.finishName.textContent = finish.name;
    dom.finishDesc.textContent = finish.desc;
    dom.finishGrid.classList.toggle('is-four', item.finishes.length >= 4);
    dom.finishGrid.innerHTML = item.finishes.map((f) => {
      const sw = sanitizeHex(f.swatch, '#444444');
      const ac = sanitizeHex(f.accent, '#D4AF6A');
      return `
        <button type="button" class="fig-finish-btn${f.id === finish.id ? ' is-selected' : ''}" data-finish="${escapeHtml(f.id)}" aria-pressed="${f.id === finish.id}">
          <span class="fig-swatch" style="background:linear-gradient(135deg, ${sw} 55%, ${ac} 100%);"></span>
          <span>${escapeHtml(f.name)}</span>
        </button>
      `;
    }).join('');

    dom.editionLedger.innerHTML = (item.editions || []).map((ed) => `
      <div class="fig-ed-entry">
        <div class="fig-ed-head">
          <span class="fig-ed-name">${escapeHtml(ed.name)}</span>
          <span class="fig-ed-tag sans">${escapeHtml(ed.tag || '企划版')}</span>
        </div>
        <span class="fig-ed-desc sans">${escapeHtml(ed.desc)}</span>
      </div>
    `).join('');

    dom.specsList.innerHTML = `
      <div class="fig-spec-cell"><dt>尺寸规制</dt><dd>${escapeHtml(item.specs.size)}</dd></div>
      <div class="fig-spec-cell"><dt>主体材质</dt><dd>${escapeHtml(item.specs.material)}</dd></div>
      <div class="fig-spec-cell"><dt>展陈底座</dt><dd>${escapeHtml(item.specs.plinth)}</dd></div>
      <div class="fig-spec-cell"><dt>工艺说明</dt><dd>${escapeHtml(item.specs.craft)}</dd></div>
    `;

    renderContextualActions(item);

    dom.shelfTabs.forEach((btn, idx) => {
      const active = idx === state.activeIdx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    if (dom.vitrinePanel) {
      dom.vitrinePanel.setAttribute('aria-labelledby', `figTab-${state.activeIdx}`);
    }
  }

  function selectExhibit(idx, { focusTab = false } = {}) {
    if (!state.catalog || !Number.isFinite(idx)) return;
    const total = state.catalog.items.length;
    const nextIdx = ((idx % total) + total) % total;
    if (nextIdx === state.activeIdx) {
      if (focusTab && dom.shelfTabs[nextIdx]) dom.shelfTabs[nextIdx].focus();
      return;
    }
    state.activeIdx = nextIdx;
    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    flipAnim.active = false;
    playUiFoley('qing');
    renderActiveItemUI();
    const tabEl = dom.shelfTabs[nextIdx];
    if (tabEl) {
      if (focusTab) tabEl.focus();
      try {
        tabEl.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' });
      } catch (_) {}
    }
    if (!stageInitialized) ensureStageReady();
    else loadModelForActiveItem();
  }

  function applyExplodePositions(ev) {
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

  function toggleTwelveBeamsExplode() {
    const item = getActiveItem();
    if (!item?.camera?.explodable) return;
    state.exploded = !state.exploded;
    syncExplodeButtonInPlace();
    playUiFoley('wood');
    if (isReducedMotion()) {
      state.explodeVal = state.exploded ? 1.0 : 0.0;
      applyExplodePositions(state.explodeVal);
      renderOneFrame();
      return;
    }
    wakeLoop();
  }

  function togglePostcardFlip() {
    const item = getActiveItem();
    if (item?.kind !== 'postcard') return;
    // Pause auto-rotation when inspecting front/back face so the card stays readable
    if (state.autoRotate) {
      state.autoRotate = false;
      syncAutoRotateUI();
    }
    const currentlyBack = Math.cos(orbit.rotY) < 0;
    const nextBack = !currentlyBack;
    state.postcardBack = nextBack;
    syncFlipButtonInPlace();

    const baseFront = item.camera?.initRotY ?? 0.26;
    const targetBase = nextBack ? (Math.PI - 0.16) : baseFront;
    let delta = ((targetBase - orbit.rotY) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (delta > Math.PI * 1.5) delta -= Math.PI * 2;
    if (Math.abs(delta) < 0.2) delta = Math.PI;
    const toY = orbit.rotY + delta;
    const toPitch = nextBack ? 0.08 : (item.camera?.initPitch ?? 0.13);

    playUiFoley('paper');
    if (isReducedMotion()) {
      flipAnim.active = false;
      orbit.rotY = orbit.targetRotY = toY;
      orbit.pitch = orbit.targetPitch = toPitch;
      renderOneFrame();
      return;
    }

    flipAnim.active = true;
    flipAnim.startMs = performance.now();
    flipAnim.durationMs = 420;
    flipAnim.fromY = orbit.rotY;
    flipAnim.toY = toY;
    flipAnim.fromPitch = orbit.pitch;
    flipAnim.toPitch = toPitch;
    wakeLoop();
  }

  function buildShellDOM(catalog) {
    mountEl.innerHTML = `
      <div class="fig-shop-head">
        <div>
          <p class="fig-shop-kicker sans">衍生展藏 · 把武当带回案头</p>
          <h3>${escapeHtml(catalog.atelierTitle)}</h3>
          <p class="fig-shop-sub sans">${escapeHtml(catalog.atelierSubtitle)}</p>
        </div>
        <div class="fig-head-colophon sans">
          <strong>馆藏衍生 · 05 器</strong>
          <span>实体量产由武当文旅官方统筹</span>
        </div>
      </div>

      <div class="fig-shelf-rail" id="figShelfRail" role="tablist" aria-label="切换五件武当文创 3D 展品">
        ${catalog.items.map((it, idx) => `
          <button type="button" class="fig-shelf-tab${idx === 0 ? ' is-active' : ''}" id="figTab-${idx}" role="tab" aria-selected="${idx === 0}" aria-controls="figVitrinePanel" tabindex="${idx === 0 ? '0' : '-1'}" data-item-idx="${idx}">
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

      <div class="fig-vitrine-grid" id="figVitrinePanel" role="tabpanel" aria-labelledby="figTab-0">
        <div class="fig-stage-col" id="figStageCol">
          <div class="fig-stage-viewport">
            <div class="fig-stage-top">
              <div class="fig-stage-stamp">
                <span class="fig-seal-badge" id="figSealBadge">玄</span>
                <div class="fig-stage-meta sans">
                  <span class="fig-stage-realm" id="figStageRealm">第四境 · 天柱峰金顶 · ALT 1612M</span>
                  <span class="fig-stage-no" id="figStageNo">EXHIBIT NO. 01 / 05</span>
                </div>
              </div>
              <div class="fig-stage-top-right">
                <div class="fig-wonder-badge sans" id="figWonderBadge">
                  <span class="fig-wonder-dot" aria-hidden="true"></span>
                  <span id="figWonderText"></span>
                </div>
                <span class="fig-stage-hint sans">左右拖拽 360° 细赏 · Ctrl / ⌘ + 滚轮缩放</span>
              </div>
            </div>

            <div class="fig-canvas-wrap" id="figCanvasWrap">
              <div class="fig-loader-veil sans" id="figLoaderVeil">
                <div class="fig-loader-ring" id="figLoaderRing" aria-hidden="true"></div>
                <span id="figLoaderText">正在点亮武当造物展台…</span>
                <button type="button" class="fig-retry-btn" id="figRetryBtn">重试加载</button>
              </div>
            </div>
          </div>

          <div class="fig-stage-bar">
            <div class="fig-stage-controls">
              <button type="button" class="fig-ctrl-btn" id="figAutoRotBtn" aria-pressed="true">缓转 · 开</button>
              <button type="button" class="fig-ctrl-btn" id="figLightBtn" aria-pressed="false">暖金光</button>
              <button type="button" class="fig-ctrl-btn fig-ctrl-icon" id="figZoomInBtn" aria-label="拉近视角">+</button>
              <button type="button" class="fig-ctrl-btn fig-ctrl-icon" id="figZoomOutBtn" aria-label="拉远视角">−</button>
              <button type="button" class="fig-ctrl-btn" id="figResetBtn">复位</button>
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
            </div>

            <p class="fig-quote" id="figQuote"></p>

            <div class="fig-group">
              <div class="fig-group-label sans">
                <span id="figFinishGroupLabel">实时切换 3D 涂装方案</span>
                <em id="figFinishName"></em>
              </div>
              <div class="fig-finish-grid" id="figFinishGrid"></div>
              <p class="fig-finish-desc sans" id="figFinishDesc"></p>
            </div>

            <div class="fig-group">
              <div class="fig-group-label sans">
                <span>策展形制规划</span>
                <em>概念设想</em>
              </div>
              <div class="fig-edition-ledger" id="figEditionLedger"></div>
            </div>

            <dl class="fig-specs-list sans" id="figSpecsList"></dl>
          </div>

          <div class="fig-curatorial-foot">
            <div class="fig-context-actions" id="figContextActions"></div>
            <p class="fig-colophon-official sans">${escapeHtml(catalog.officialChannelNote)}</p>
          </div>
        </div>
      </div>
    `;

    dom.shelfRail = mountEl.querySelector('#figShelfRail');
    dom.vitrinePanel = mountEl.querySelector('#figVitrinePanel');
    dom.stageCol = mountEl.querySelector('#figStageCol');
    dom.canvasWrap = mountEl.querySelector('#figCanvasWrap');
    dom.loaderVeil = mountEl.querySelector('#figLoaderVeil');
    dom.loaderRing = mountEl.querySelector('#figLoaderRing');
    dom.loaderText = mountEl.querySelector('#figLoaderText');
    dom.retryBtn = mountEl.querySelector('#figRetryBtn');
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
    dom.badgeTag = mountEl.querySelector('#figBadgeTag');
    dom.altTag = mountEl.querySelector('#figAltTag');
    dom.title = mountEl.querySelector('#figTitle');
    dom.subtitle = mountEl.querySelector('#figSubtitle');
    dom.quote = mountEl.querySelector('#figQuote');
    dom.finishGroupLabel = mountEl.querySelector('#figFinishGroupLabel');
    dom.finishName = mountEl.querySelector('#figFinishName');
    dom.finishGrid = mountEl.querySelector('#figFinishGrid');
    dom.finishDesc = mountEl.querySelector('#figFinishDesc');
    dom.editionLedger = mountEl.querySelector('#figEditionLedger');
    dom.specsList = mountEl.querySelector('#figSpecsList');
    dom.contextActions = mountEl.querySelector('#figContextActions');
    dom.shelfTabs = Array.from(mountEl.querySelectorAll('.fig-shelf-tab'));

    syncAutoRotateUI();

    dom.shelfTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        selectExhibit(Number(tab.dataset.itemIdx));
      });
    });

    // Full WAI-ARIA Tabs keyboard navigation
    dom.shelfRail.addEventListener('keydown', (e) => {
      const total = dom.shelfTabs.length;
      if (!total) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(state.activeIdx + 1, { focusTab: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(state.activeIdx - 1, { focusTab: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(0, { focusTab: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        selectExhibit(total - 1, { focusTab: true });
      }
    });

    dom.finishGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-finish]');
      if (!btn) return;
      const item = getActiveItem();
      if (!item) return;
      const fid = btn.dataset.finish;
      state.selectedFinishByItem[item.id] = fid;
      playUiFoley('finish');
      renderActiveItemUI({ finishOnly: true });
      applyFinishToActiveModel(item, fid);
    });

    dom.autoRotBtn.addEventListener('click', () => {
      state.autoRotate = !state.autoRotate;
      syncAutoRotateUI();
      wakeLoop();
    });

    dom.lightBtn.addEventListener('click', () => {
      state.lightMode = state.lightMode === 'warm' ? 'cool' : 'warm';
      applyStudioLighting();
    });

    dom.zoomInBtn.addEventListener('click', () => {
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom - 0.14, 0.72, 1.38);
      wakeLoop();
    });
    dom.zoomOutBtn.addEventListener('click', () => {
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + 0.14, 0.72, 1.38);
      wakeLoop();
    });
    dom.resetBtn.addEventListener('click', () => {
      const item = getActiveItem();
      flipAnim.active = false;
      const baseRot = item?.camera?.initRotY ?? 0.35;
      const normalizedTarget = baseRot + Math.round((orbit.rotY - baseRot) / (Math.PI * 2)) * Math.PI * 2;
      orbit.targetRotY = normalizedTarget;
      orbit.targetPitch = item?.camera?.initPitch ?? 0.20;
      orbit.targetZoom = 1.0;
      if (state.postcardBack) {
        state.postcardBack = false;
        syncFlipButtonInPlace();
      }
      if (isReducedMotion()) {
        orbit.rotY = orbit.targetRotY;
        orbit.pitch = orbit.targetPitch;
        orbit.zoom = orbit.targetZoom;
        renderOneFrame();
        return;
      }
      wakeLoop();
    });

    dom.retryBtn.addEventListener('click', () => {
      loadModelForActiveItem();
    });

    dom.contextActions.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ctx]');
      if (!btn) return;
      const item = getActiveItem();
      if (btn.dataset.ctx === 'shichen' && typeof onOpenShichenModal === 'function') {
        const selectedMotifId = item?.kind === 'postcard' ? getSelectedFinish(item)?.id : undefined;
        onOpenShichenModal({ motifId: selectedMotifId });
      } else if (btn.dataset.ctx === 'flip') {
        togglePostcardFlip();
      } else if (btn.dataset.ctx === 'explode') {
        toggleTwelveBeamsExplode();
      }
    });

    renderActiveItemUI();

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver((entries) => {
        const nextInView = Boolean(entries[0] && entries[0].isIntersecting);
        const entered = nextInView && !state.inView;
        state.inView = nextInView;
        if (state.inView) {
          ensureStageReady();
          if (entered && state.loaded) refreshWonders();
          wakeLoop();
        } else {
          stopLoop();
        }
      }, { rootMargin: '240px 0px', threshold: 0.01 });
      intersectionObserver.observe(mountEl);
    } else {
      state.inView = true;
      ensureStageReady();
      wakeLoop();
    }
  }

  function renderCatalogFallback() {
    mountEl.innerHTML = `
      <div class="fig-catalog-fallback sans">
        <span>武当造物 3D 文创展馆目录暂未载入，请检查网络后重试。</span>
        <button type="button" class="fig-cta-secondary" id="figCatalogRetryBtn">重新载入展馆</button>
      </div>
    `;
    const btn = mountEl.querySelector('#figCatalogRetryBtn');
    if (btn) btn.addEventListener('click', bootCatalog, { once: true });
  }

  async function bootCatalog() {
    try {
      const res = await fetch('/data/wudang-figurines.json?v=4');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.items) || !data.items.length) {
        throw new Error('Empty catalog');
      }
      state.catalog = data;
      state.loaded = true;
      buildShellDOM(data);
      if (pendingScrollToShop) {
        pendingScrollToShop = false;
        scrollToShop();
      }
    } catch (_) {
      state.loaded = false;
      renderCatalogFallback();
    }
  }

  bootCatalog();

  function refreshWonders() {
    if (!state.loaded) return;
    const item = getActiveItem();
    if (!item) return;
    const unlockedList = getUnlockedWonders() || [];
    const wonderUnlocked = Boolean(item.wonderId && unlockedList.includes(item.wonderId));
    if (dom.wonderBadge) {
      dom.wonderBadge.classList.toggle('is-unlocked', Boolean(wonderUnlocked && item.wonderGift));
      if (wonderUnlocked && item.wonderGift && dom.wonderText) {
        dom.wonderText.textContent = item.wonderGift;
      }
    }
    if (activeModelWrap?.userData?.isPostcardExhibit && typeof activeModelWrap.userData.repaint === 'function') {
      activeModelWrap.userData.repaint();
    }
  }

  function scrollToShop() {
    if (!state.loaded) {
      pendingScrollToShop = true;
      return;
    }
    ensureStageReady();
    mountEl.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  return {
    scrollToShop,
    refreshWonders,
    wakeLoop,
    getState: () => ({
      loaded: state.loaded,
      activeId: getActiveItem()?.id || null,
      exploded: state.exploded,
      postcardBack: state.postcardBack
    })
  };
}
