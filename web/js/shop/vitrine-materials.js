/**
 * Wudang Craft Atelier — Procedural PBR Maps, Figurine Materials & Resource Disposal
 * Pure 3D Vitrine Material Library for `v7-figurine-shop.js`
 */

import * as THREE from 'three';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHex(val, fallback = '#D4AF6A') {
  return typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.trim()) ? val.trim() : fallback;
}

export function sanitizeGlbUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^\/(models\/[a-z0-9_.-]+\.glb|twelve_beams_baked\.glb)(\?v=\d+)?$/i.test(trimmed) ? trimmed : null;
}

export function isReducedMotion() {
  return typeof window !== 'undefined'
    && Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function markOwned(mat) {
  mat.userData = { ...(mat.userData || {}), shopOwned: true };
  return mat;
}

export function createPlinthTopTexture() {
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

export function createVitrinePbrMaps() {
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

export function buildFigurineMaterials(itemId, finishId, pbrMaps = {}) {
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

export function disposeObjectResources(root, { disposeGeometry = false, onlyShopOwned = true } = {}) {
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
