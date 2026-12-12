/**
 * Wudang Craft Atelier — 3D Gilded-Edge Shichen Postcard Exhibit on Walnut Easel
 */

import * as THREE from 'three';
import {
  V7_MOTIFS,
  computeDaoistTimestamp,
  renderPostcardFront,
  renderPostcardBack
} from '../v7-shichen-card.js?v=18';
import { markOwned } from './vitrine-materials.js?v=1';

export function buildPostcardConfig(motifId, unlockedWonders, timestampMs, sealCharOverride = null) {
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
    sealChar: sealCharOverride || motif.hexChar,
    unlockedWonders: Array.isArray(unlockedWonders) ? unlockedWonders : [],
    daoist,
    sealTimestampMs: timestampMs,
    postmarkTilt: -0.17
  };
}

export function create3DPostcardExhibit(motifId, getUnlockedWonders, onTextureRedrawn, getLiveShichenState = null) {
  const group = new THREE.Group();
  let disposed = false;
  let paintSeq = 0;
  let currentMotifId = motifId;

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
    const liveSt = typeof getLiveShichenState === 'function' ? getLiveShichenState() : null;
    const sealOverride = liveSt && liveSt.sealChar && (!liveSt.motifId || liveSt.motifId === mId) ? liveSt.sealChar : null;
    const cfg = buildPostcardConfig(mId, wonders, Date.now(), sealOverride);

    renderPostcardFront(frontCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
      renderPostcardFront(frontCv, cfg);
      frontTex.needsUpdate = true;
      notifyRedrawn();
    });
    renderPostcardBack(backCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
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
