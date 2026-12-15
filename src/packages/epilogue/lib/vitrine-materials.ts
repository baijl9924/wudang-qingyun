/**
 * Wudang Craft Atelier — Figurine & Stand Material Pickers + Resource Disposal
 * Re-exports engraved Bagua dial (`vitrine-plinth-dial.ts`) and lazy procedural PBR maps
 * (`vitrine-pbr-maps.ts`).
 */

import * as THREE from 'three';
import type { VitrineMaterialPicker, VitrinePbrMaps } from './types';
export { createPlinthTopMaps, type PlinthTopMaps } from './vitrine-plinth-dial';
export { createVitrinePbrMaps, disposeVitrinePbrMaps } from './vitrine-pbr-maps';

type TexturePropKey =
  'map' | 'normalMap' | 'roughnessMap' | 'metalnessMap' | 'emissiveMap' | 'alphaMap' | 'bumpMap';

interface OwnedMaterialUserData {
  shopOwned?: boolean;
}

interface SharedTextureUserData {
  sharedVitrineMap?: boolean;
}

export function markOwned<T extends THREE.Material>(mat: T): T {
  const prev = (mat.userData ?? {}) as Record<string, unknown>;
  mat.userData = { ...prev, shopOwned: true };
  return mat;
}

function roughScale(
  withMap: number,
  fallback: number,
  map: THREE.CanvasTexture | null | undefined,
): number {
  return map ? withMap : fallback;
}

/**
 * Dedicated museum PBR material set for `/models/vitrine_feishu_stand.glb`
 * (Stand_Cliff_Rock, Stand_Cloud_Stem, Stand_Pine_Accent, Stand_Brass_Crest),
 * harmonizing with Feishu's selected finish.
 */
export function buildFeishuStandMaterials(
  finishId: string,
  pbrMaps: VitrinePbrMaps = {},
): VitrineMaterialPicker {
  const mkPhys = (opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    markOwned(new THREE.MeshPhysicalMaterial(opts));
  const mkStd = (opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    markOwned(new THREE.MeshStandardMaterial(opts));

  const bronzeBump = pbrMaps.bronzeBump ?? null;
  const bronzeRough = pbrMaps.bronzeRough ?? null;
  const isCeladon = finishId === 'celadon_glaze';
  const isCinnabar = finishId === 'cinnabar_blessing';

  const cliffMat = isCeladon
    ? (() => {
        const celadonRough = pbrMaps.celadonCrackleRough ?? null;
        const celadonBump = pbrMaps.celadonCrackleBump ?? pbrMaps.stoneChiselBump ?? null;
        return mkPhys({
          vertexColors: true,
          color: 0xb6ccd0,
          roughness: roughScale(1.0, 0.24, celadonRough),
          roughnessMap: celadonRough,
          metalness: 0.06,
          clearcoat: 0.78,
          clearcoatRoughness: 0.12,
          bumpMap: celadonBump,
          bumpScale: 0.012,
          envMapIntensity: 1.24,
        });
      })()
    : (() => {
        const stoneRough = pbrMaps.stoneChiselRough ?? null;
        const stoneBump = pbrMaps.stoneChiselBump ?? null;
        return mkStd({
          vertexColors: true,
          color: isCinnabar ? 0xbcb6ae : 0xc0c7ce,
          roughness: roughScale(1.12, 0.84, stoneRough),
          roughnessMap: stoneRough,
          metalness: 0.04,
          bumpMap: stoneBump,
          bumpScale: 0.026,
          envMapIntensity: 0.9,
        });
      })();

  const stemMat = mkPhys({
    vertexColors: true,
    color: isCeladon ? 0xd8cab0 : isCinnabar ? 0xf2d49a : 0xf6e6c6,
    roughness: roughScale(0.9, 0.36, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.86,
    clearcoat: 0.14,
    clearcoatRoughness: 0.3,
    emissive: 0x1c1205,
    emissiveIntensity: 0.06,
    bumpMap: bronzeBump,
    bumpScale: 0.009,
    envMapIntensity: 1.28,
  });

  const pineMat = isCeladon
    ? (() => {
        const celadonRough = pbrMaps.celadonCrackleRough ?? null;
        const celadonBump = pbrMaps.celadonCrackleBump ?? null;
        return mkPhys({
          vertexColors: false,
          color: 0x4b8085,
          roughness: roughScale(1.0, 0.16, celadonRough),
          roughnessMap: celadonRough,
          metalness: 0.05,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
          bumpMap: celadonBump,
          bumpScale: 0.007,
          envMapIntensity: 1.28,
        });
      })()
    : (() => {
        const woodRough = pbrMaps.woodGrainRough ?? null;
        const woodBump = pbrMaps.woodGrainBump ?? null;
        return mkPhys({
          vertexColors: true,
          color: 0xffffff,
          roughness: roughScale(1.18, 0.74, woodRough),
          roughnessMap: woodRough,
          metalness: 0.03,
          sheen: 0.36,
          sheenRoughness: 0.72,
          sheenColor: new THREE.Color(0x7fa68e),
          bumpMap: woodBump,
          bumpScale: 0.014,
          envMapIntensity: 1.02,
        });
      })();

  const crestMat = mkPhys({
    vertexColors: true,
    color: isCeladon ? 0xefe3c2 : 0xffffff,
    roughness: roughScale(0.72, 0.28, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.84,
    clearcoat: 0.16,
    clearcoatRoughness: 0.26,
    emissive: 0x1e1405,
    emissiveIntensity: 0.06,
    bumpMap: bronzeBump,
    bumpScale: 0.005,
    envMapIntensity: 1.32,
  });

  return (name: string) => {
    if (name.includes('Cliff') || name.includes('Rock')) return cliffMat;
    if (name.includes('Pine')) return pineMat;
    if (name.includes('Crest') || name.includes('Brass') || name.includes('Cradle')) {
      return crestMat;
    }
    return stemMat;
  };
}

export function buildFigurineMaterials(
  itemId: string,
  finishId: string,
  pbrMaps: VitrinePbrMaps = {},
): VitrineMaterialPicker {
  const mkPhys = (opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    markOwned(new THREE.MeshPhysicalMaterial(opts));
  const mkStd = (opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    markOwned(new THREE.MeshStandardMaterial(opts));

  if (itemId === 'feishu_plush') {
    const bronzeBump = pbrMaps.bronzeBump ?? null;
    const bronzeRough = pbrMaps.bronzeRough ?? null;
    const silkWeaveBump = pbrMaps.silkWeaveBump ?? null;
    const eyeMat = mkPhys({
      vertexColors: true,
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.42,
    });
    const catchMat = markOwned(new THREE.MeshBasicMaterial({ color: 0xfffdf6 }));
    const noseMat = mkStd({ vertexColors: true, roughness: 0.36, metalness: 0.0 });
    const goldMat = mkPhys({
      color: 0xf0c96c,
      roughness: roughScale(0.58, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.24,
      clearcoatRoughness: 0.22,
      emissive: 0x382408,
      emissiveIntensity: 0.16,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.42,
    });
    const cordMat = mkStd({
      vertexColors: true,
      color: finishId === 'celadon_glaze' ? 0xdcc27c : 0xffffff,
      roughness: 0.58,
      metalness: 0.04,
      bumpMap: silkWeaveBump,
      bumpScale: 0.004,
    });
    const robeMat =
      finishId === 'celadon_glaze'
        ? (() => {
            const celadonRough = pbrMaps.celadonCrackleRough ?? null;
            const celadonBump = pbrMaps.celadonCrackleBump ?? null;
            return mkPhys({
              vertexColors: true,
              color: 0x9ad0d8,
              roughness: roughScale(1.0, 0.13, celadonRough),
              roughnessMap: celadonRough,
              metalness: 0.05,
              clearcoat: 1.0,
              clearcoatRoughness: 0.05,
              bumpMap: celadonBump,
              bumpScale: 0.006,
              envMapIntensity: 1.32,
            });
          })()
        : (() => {
            const silkWeaveRough = pbrMaps.silkWeaveRough ?? null;
            return mkPhys({
              vertexColors: true,
              color: 0xffffff,
              roughness: roughScale(0.98, 0.5, silkWeaveRough),
              roughnessMap: silkWeaveRough,
              metalness: 0.03,
              sheen: 0.86,
              sheenRoughness: 0.38,
              sheenColor: new THREE.Color(0xd6e8fb),
              bumpMap: silkWeaveBump,
              bumpScale: 0.006,
              envMapIntensity: 1.12,
            });
          })();

    let furMat: THREE.MeshPhysicalMaterial;
    if (finishId === 'cinnabar_blessing') {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        sheen: 0.92,
        sheenRoughness: 0.56,
        sheenColor: new THREE.Color(0xffe0c4),
        bumpMap: silkWeaveBump,
        bumpScale: 0.0035,
      });
      // Shift ONLY russet dorsal fur toward imperial Ming cinnabar while preserving pure ivory-jade cream belly!
      furMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float _isRusset = smoothstep(0.08, 0.32, diffuseColor.r - diffuseColor.b);
           vec3 _cinnabar = vec3(diffuseColor.r * 0.92, diffuseColor.g * 0.36, diffuseColor.b * 0.30);
           vec3 _warmIvory = mix(diffuseColor.rgb, vec3(0.96, 0.92, 0.84), 0.24);
           diffuseColor.rgb = mix(_warmIvory, _cinnabar, _isRusset);`,
        );
      };
      furMat.customProgramCacheKey = () => 'feishu_cinnabar_blessing_v3';
    } else if (finishId === 'celadon_glaze') {
      const celadonRough = pbrMaps.celadonCrackleRough ?? null;
      const celadonBump = pbrMaps.celadonCrackleBump ?? null;
      furMat = mkPhys({
        vertexColors: false,
        color: 0x3f8490,
        roughness: roughScale(1.0, 0.12, celadonRough),
        roughnessMap: celadonRough,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        bumpMap: celadonBump,
        bumpScale: 0.007,
        envMapIntensity: 1.36,
      });
    } else {
      furMat = mkPhys({
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        sheen: 0.62,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffe2be),
        bumpMap: silkWeaveBump,
        bumpScale: 0.0035,
      });
    }

    return (name: string) => {
      if (name === 'Eyes_Obsidian' || name.includes('Eye_Obsidian')) return eyeMat;
      if (name === 'Eye_Catchlights' || name.includes('Catchlight')) return catchMat;
      if (name === 'Nose_And_Whiskers' || name.includes('Whisker')) return noseMat;
      if (name === 'Daoist_Robe' || name.includes('Robe')) return robeMat;
      if (name === 'Wudang_Charm_Cord' || name.includes('Charm_Cord')) return cordMat;
      if (name === 'Wudang_Charm_Gold' || name.includes('Charm_Gold')) return goldMat;
      return furMat;
    };
  }

  if (itemId === 'taiji_master') {
    const bronzeBump = pbrMaps.bronzeBump ?? null;
    const bronzeRough = pbrMaps.bronzeRough ?? null;
    const lacquerGrainBump = pbrMaps.lacquerGrainBump ?? null;
    const plinthMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.1,
      clearcoat: 0.54,
      clearcoatRoughness: 0.24,
      bumpMap: lacquerGrainBump,
      bumpScale: 0.0035,
      envMapIntensity: 1.05,
    });
    const giltMat = mkPhys({
      color: 0xf0c96d,
      roughness: roughScale(0.56, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      emissive: 0x352207,
      emissiveIntensity: 0.15,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.4,
    });

    if (finishId === 'ming_gilded_bronze') {
      const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
      const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
      const woodGrainBump = pbrMaps.woodGrainBump ?? null;
      const woodGrainRough = pbrMaps.woodGrainRough ?? null;
      const figMat = mkPhys({
        vertexColors: true,
        color: 0xd8ae64,
        roughness: roughScale(0.92, 0.36, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.86,
        clearcoat: 0.14,
        clearcoatRoughness: 0.32,
        emissive: 0x201304,
        emissiveIntensity: 0.1,
        bumpMap: bronzeBump,
        bumpScale: 0.011,
        envMapIntensity: 1.28,
      });
      const sashMat = mkPhys({
        vertexColors: true,
        color: 0xe4be6c,
        roughness: roughScale(0.76, 0.3, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.9,
        clearcoat: 0.16,
        clearcoatRoughness: 0.28,
        emissive: 0x281905,
        emissiveIntensity: 0.14,
        bumpMap: bronzeBump,
        bumpScale: 0.007,
        envMapIntensity: 1.34,
      });
      const cliffMat = mkStd({
        vertexColors: true,
        color: 0x625a4e,
        roughness: roughScale(0.96, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.54,
        bumpMap: stoneChiselBump,
        bumpScale: 0.018,
        envMapIntensity: 1.15,
      });
      const trunkMat = mkStd({
        vertexColors: true,
        color: 0x765e42,
        roughness: roughScale(0.98, 0.48, woodGrainRough),
        roughnessMap: woodGrainRough,
        metalness: 0.66,
        bumpMap: woodGrainBump,
        bumpScale: 0.015,
        envMapIntensity: 1.16,
      });
      const canopyMat = mkPhys({
        vertexColors: true,
        color: 0x869e74,
        roughness: roughScale(0.98, 0.44, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.56,
        clearcoat: 0.14,
        bumpMap: bronzeBump,
        bumpScale: 0.01,
        envMapIntensity: 1.18,
      });
      const qiMat = mkPhys({
        color: 0xf6d582,
        roughness: roughScale(0.56, 0.2, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.92,
        clearcoat: 0.32,
        emissive: 0x744f10,
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide,
        envMapIntensity: 1.46,
      });
      return (name: string) => {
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
      const celadonCrackleBump = pbrMaps.celadonCrackleBump ?? null;
      const celadonCrackleRough = pbrMaps.celadonCrackleRough ?? null;
      const porc = mkPhys({
        vertexColors: false,
        color: 0x8eb6bc,
        roughness: roughScale(1.0, 0.12, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.04,
        clearcoat: 0.98,
        clearcoatRoughness: 0.06,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.36,
      });
      const cliffPorc = mkPhys({
        vertexColors: false,
        color: 0x5c7f88,
        roughness: roughScale(1.08, 0.17, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.011,
        envMapIntensity: 1.28,
      });
      const pinePorc = mkPhys({
        vertexColors: false,
        color: 0x457378,
        roughness: roughScale(1.04, 0.15, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.05,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.28,
      });
      const qiMat = mkPhys({
        color: 0xf4dca4,
        roughness: roughScale(0.58, 0.2, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.84,
        clearcoat: 0.28,
        emissive: 0x543d12,
        emissiveIntensity: 0.26,
        side: THREE.DoubleSide,
        envMapIntensity: 1.38,
      });
      return (name: string) => {
        if (name === 'Plinth_Base') return plinthMat;
        if (name === 'Gilt_Accents') return giltMat;
        if (name === 'Taiji_Qi_Ribbons') return qiMat;
        if (name === 'Cliff_Rock' || name === 'Cliff_And_Pine') return cliffPorc;
        if (name === 'Pine_Trunk' || name === 'Pine_Canopy') return pinePorc;
        return porc;
      };
    }

    // Default: Song Ink-Wash & Celadon Silk Gallery Edition (velvety mineral pigment + twill robe!)
    const silkWeaveBump = pbrMaps.silkWeaveBump ?? null;
    const silkWeaveRough = pbrMaps.silkWeaveRough ?? null;
    const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
    const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
    const woodGrainBump = pbrMaps.woodGrainBump ?? null;
    const woodGrainRough = pbrMaps.woodGrainRough ?? null;
    const figMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.96, 0.48, silkWeaveRough),
      roughnessMap: silkWeaveRough,
      metalness: 0.03,
      sheen: 0.82,
      sheenRoughness: 0.46,
      sheenColor: new THREE.Color(0xc8dce8),
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      bumpMap: silkWeaveBump,
      bumpScale: 0.007,
      envMapIntensity: 1.1,
    });
    const sashMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.88, 0.42, silkWeaveRough),
      roughnessMap: silkWeaveRough,
      metalness: 0.04,
      sheen: 0.9,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(0xeef5fb),
      bumpMap: silkWeaveBump,
      bumpScale: 0.005,
      side: THREE.DoubleSide,
      envMapIntensity: 1.12,
    });
    const cliffMat = mkStd({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.06, 0.78, stoneChiselRough),
      roughnessMap: stoneChiselRough,
      metalness: 0.05,
      bumpMap: stoneChiselBump,
      bumpScale: 0.022,
      envMapIntensity: 1.02,
    });
    const trunkMat = mkStd({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.22, 0.8, woodGrainRough),
      roughnessMap: woodGrainRough,
      metalness: 0.02,
      bumpMap: woodGrainBump,
      bumpScale: 0.022,
      envMapIntensity: 0.98,
    });
    const canopyMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.02,
      sheen: 0.42,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x7ca692),
      bumpMap: stoneChiselBump,
      bumpScale: 0.008,
      envMapIntensity: 1.0,
    });
    const qiMat = mkPhys({
      color: 0xf2cf78,
      roughness: roughScale(0.56, 0.2, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.88,
      clearcoat: 0.3,
      emissive: 0x6a4a12,
      emissiveIntensity: 0.3,
      side: THREE.DoubleSide,
      envMapIntensity: 1.44,
    });
    return (name: string) => {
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
    const bronzeBump = pbrMaps.bronzeBump ?? null;
    const bronzeRough = pbrMaps.bronzeRough ?? null;
    const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
    const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
    const lacquerGrainBump = pbrMaps.lacquerGrainBump ?? null;
    const plinthMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.24,
      clearcoatRoughness: 0.36,
      bumpMap: lacquerGrainBump,
      bumpScale: 0.004,
      envMapIntensity: 0.94,
    });
    const giltMat = mkPhys({
      color: 0xeec66b,
      roughness: roughScale(0.56, 0.22, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.95,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      emissive: 0x352206,
      emissiveIntensity: 0.15,
      bumpMap: bronzeBump,
      bumpScale: 0.005,
      envMapIntensity: 1.42,
    });

    if (finishId === 'yongle_gilt') {
      const goldShell = mkPhys({
        vertexColors: true,
        color: 0xfad886,
        roughness: roughScale(0.68, 0.26, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.91,
        clearcoat: 0.2,
        clearcoatRoughness: 0.26,
        emissive: 0x322106,
        emissiveIntensity: 0.12,
        bumpMap: bronzeBump,
        bumpScale: 0.013,
        envMapIntensity: 1.38,
      });
      const goldBody = mkPhys({
        vertexColors: true,
        color: 0xebc26c,
        roughness: roughScale(0.8, 0.31, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.87,
        clearcoat: 0.14,
        clearcoatRoughness: 0.3,
        emissive: 0x261805,
        emissiveIntensity: 0.11,
        bumpMap: bronzeBump,
        bumpScale: 0.011,
        envMapIntensity: 1.34,
      });
      const goldSerp = mkPhys({
        vertexColors: true,
        color: 0xfce096,
        roughness: roughScale(0.62, 0.24, bronzeRough),
        roughnessMap: bronzeRough,
        metalness: 0.93,
        clearcoat: 0.24,
        clearcoatRoughness: 0.22,
        emissive: 0x382508,
        emissiveIntensity: 0.16,
        bumpMap: bronzeBump,
        bumpScale: 0.012,
        envMapIntensity: 1.42,
      });
      const ironCloud = mkStd({
        vertexColors: true,
        color: 0x58606d,
        roughness: roughScale(1.04, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.58,
        bumpMap: stoneChiselBump,
        bumpScale: 0.014,
        envMapIntensity: 1.15,
      });
      return (name: string) =>
        name === 'Plinth_Base'
          ? plinthMat
          : name === 'Gilt_Accents'
            ? giltMat
            : name === 'Cloud_Throne'
              ? ironCloud
              : name === 'Serpent_Coil'
                ? goldSerp
                : name === 'Tortoise_Body_Head'
                  ? goldBody
                  : goldShell;
    }

    if (finishId === 'qinglv_mineral') {
      const celadonCrackleBump = pbrMaps.celadonCrackleBump ?? null;
      const celadonCrackleRough = pbrMaps.celadonCrackleRough ?? null;
      const jadeShell = mkPhys({
        vertexColors: true,
        color: 0x5cc4c4,
        roughness: roughScale(1.05, 0.16, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.16,
        clearcoat: 0.9,
        clearcoatRoughness: 0.09,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.009,
        envMapIntensity: 1.32,
      });
      const jadeBody = mkPhys({
        vertexColors: true,
        color: 0x6ab4a2,
        roughness: roughScale(1.24, 0.24, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.18,
        clearcoat: 0.68,
        clearcoatRoughness: 0.14,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.24,
      });
      const jadeSerp = mkPhys({
        vertexColors: true,
        color: 0x76dcb8,
        roughness: roughScale(1.0, 0.15, celadonCrackleRough),
        roughnessMap: celadonCrackleRough,
        metalness: 0.24,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        emissive: 0x103026,
        emissiveIntensity: 0.15,
        bumpMap: celadonCrackleBump,
        bumpScale: 0.008,
        envMapIntensity: 1.36,
      });
      const stoneCloud = mkPhys({
        vertexColors: true,
        color: 0xa4bac6,
        roughness: roughScale(0.9, 0.56, stoneChiselRough),
        roughnessMap: stoneChiselRough,
        metalness: 0.12,
        clearcoat: 0.24,
        clearcoatRoughness: 0.28,
        bumpMap: stoneChiselBump,
        bumpScale: 0.015,
        envMapIntensity: 1.12,
      });
      return (name: string) =>
        name === 'Plinth_Base'
          ? plinthMat
          : name === 'Gilt_Accents'
            ? giltMat
            : name === 'Cloud_Throne'
              ? stoneCloud
              : name === 'Serpent_Coil'
                ? jadeSerp
                : name === 'Tortoise_Body_Head'
                  ? jadeBody
                  : jadeShell;
    }

    // Default: Palace Museum Matte-Satin Antique Verdigris-Bronze
    const bronzeShell = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.12, 0.44, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.8,
      clearcoat: 0.08,
      clearcoatRoughness: 0.42,
      emissive: 0x0f0c08,
      emissiveIntensity: 0.06,
      bumpMap: bronzeBump,
      bumpScale: 0.017,
      envMapIntensity: 1.18,
    });
    const bronzeBody = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.16, 0.46, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.78,
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      emissive: 0x100d09,
      emissiveIntensity: 0.05,
      bumpMap: bronzeBump,
      bumpScale: 0.015,
      envMapIntensity: 1.15,
    });
    const serpMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(1.06, 0.42, bronzeRough),
      roughnessMap: bronzeRough,
      metalness: 0.76,
      clearcoat: 0.09,
      clearcoatRoughness: 0.38,
      emissive: 0x0a1814,
      emissiveIntensity: 0.07,
      bumpMap: bronzeBump,
      bumpScale: 0.016,
      envMapIntensity: 1.2,
    });
    const cloudMat = mkPhys({
      vertexColors: true,
      color: 0xffffff,
      roughness: roughScale(0.84, 0.54, stoneChiselRough),
      roughnessMap: stoneChiselRough,
      metalness: 0.56,
      clearcoat: 0.06,
      clearcoatRoughness: 0.44,
      bumpMap: stoneChiselBump,
      bumpScale: 0.017,
      envMapIntensity: 1.1,
    });
    return (name: string) =>
      name === 'Plinth_Base'
        ? plinthMat
        : name === 'Gilt_Accents'
          ? giltMat
          : name === 'Cloud_Throne'
            ? cloudMat
            : name === 'Serpent_Coil'
              ? serpMat
              : name === 'Tortoise_Body_Head'
                ? bronzeBody
                : bronzeShell;
  }

  // Exhibit 03: Palace Museum Twelve Beams Carpentry
  const bronzeBump = pbrMaps.bronzeBump ?? null;
  const bronzeRough = pbrMaps.bronzeRough ?? null;
  const woodGrainBump = pbrMaps.woodGrainBump ?? null;
  const woodGrainRough = pbrMaps.woodGrainRough ?? null;
  const stoneChiselBump = pbrMaps.stoneChiselBump ?? null;
  const stoneChiselRough = pbrMaps.stoneChiselRough ?? null;
  const lacquerGrainBump = finishId !== 'dark_walnut' ? (pbrMaps.lacquerGrainBump ?? null) : null;
  const celadonCrackleBump =
    finishId === 'imperial_vermilion' ? (pbrMaps.celadonCrackleBump ?? null) : null;
  const celadonCrackleRough =
    finishId === 'imperial_vermilion' ? (pbrMaps.celadonCrackleRough ?? null) : null;

  interface BeamsPaletteSpec {
    readonly timber: number;
    readonly timberCoat: number;
    readonly timberCoatRough: number;
    readonly timberBump: THREE.CanvasTexture | null;
    readonly timberRough: THREE.CanvasTexture | null;
    readonly timberRoughScale: number;
    readonly timberRoughFallback: number;
    readonly wedge: number;
    readonly stone: number;
    readonly crown: number;
    readonly crownCoat: number;
    readonly crownCoatRough: number;
    readonly crownRoughScale: number;
    readonly crownRoughFallback: number;
    readonly crownBump: THREE.CanvasTexture | null;
    readonly crownRough: THREE.CanvasTexture | null;
  }

  const pal: BeamsPaletteSpec =
    finishId === 'dark_walnut'
      ? {
          timber: 0x76543e,
          timberCoat: 0.32,
          timberCoatRough: 0.3,
          timberBump: woodGrainBump,
          timberRough: woodGrainRough,
          timberRoughScale: 0.88,
          timberRoughFallback: 0.4,
          wedge: 0xedc66e,
          stone: 0x7a8490,
          crown: 0x8c6444,
          crownCoat: 0.38,
          crownCoatRough: 0.28,
          crownRoughScale: 0.84,
          crownRoughFallback: 0.34,
          crownBump: woodGrainBump,
          crownRough: woodGrainRough,
        }
      : finishId === 'imperial_vermilion'
        ? {
            timber: 0xd04232,
            timberCoat: 0.62,
            timberCoatRough: 0.22,
            timberBump: lacquerGrainBump ?? woodGrainBump,
            timberRough: woodGrainRough,
            timberRoughScale: 0.68,
            timberRoughFallback: 0.3,
            wedge: 0xf0c76a,
            stone: 0xffffff,
            crown: 0x268292,
            crownCoat: 0.94,
            crownCoatRough: 0.08,
            crownRoughScale: 1.0,
            crownRoughFallback: 0.14,
            crownBump: celadonCrackleBump,
            crownRough: celadonCrackleRough,
          }
        : {
            timber: 0xf4e4d0,
            timberCoat: 0.26,
            timberCoatRough: 0.34,
            timberBump: woodGrainBump,
            timberRough: woodGrainRough,
            timberRoughScale: 0.94,
            timberRoughFallback: 0.44,
            wedge: 0xdcc0a8,
            stone: 0xffffff,
            crown: 0xffffff,
            crownCoat: 0.56,
            crownCoatRough: 0.2,
            crownRoughScale: 0.72,
            crownRoughFallback: 0.28,
            crownBump: lacquerGrainBump ?? woodGrainBump,
            crownRough: woodGrainRough,
          };

  const timberMat = mkPhys({
    vertexColors: true,
    color: pal.timber,
    roughness: roughScale(pal.timberRoughScale, pal.timberRoughFallback, pal.timberRough),
    roughnessMap: pal.timberRough,
    metalness: 0.02,
    clearcoat: pal.timberCoat,
    clearcoatRoughness: pal.timberCoatRough,
    bumpMap: pal.timberBump,
    bumpScale: 0.016,
    envMapIntensity: 1.14,
  });
  const isMetallicWedge = finishId !== 'aged_nanmu';
  const wedgeMat = mkPhys({
    vertexColors: true,
    color: pal.wedge,
    roughness: isMetallicWedge
      ? roughScale(0.76, 0.28, bronzeRough)
      : roughScale(0.84, 0.38, woodGrainRough),
    roughnessMap: isMetallicWedge ? bronzeRough : woodGrainRough,
    metalness: isMetallicWedge ? 0.78 : 0.04,
    clearcoat: isMetallicWedge ? 0.22 : 0.34,
    clearcoatRoughness: 0.26,
    bumpMap: isMetallicWedge ? bronzeBump : woodGrainBump,
    bumpScale: 0.011,
    envMapIntensity: 1.24,
  });
  const stoneMat = mkPhys({
    vertexColors: true,
    color: pal.stone,
    roughness: roughScale(1.02, 0.72, stoneChiselRough),
    roughnessMap: stoneChiselRough,
    metalness: 0.05,
    clearcoat: 0.08,
    clearcoatRoughness: 0.42,
    bumpMap: stoneChiselBump,
    bumpScale: 0.018,
    envMapIntensity: 1.04,
  });
  const brassMat = mkPhys({
    color: 0xf0c96d,
    roughness: roughScale(0.58, 0.2, bronzeRough),
    roughnessMap: bronzeRough,
    metalness: 0.95,
    clearcoat: 0.24,
    clearcoatRoughness: 0.22,
    emissive: 0x342106,
    emissiveIntensity: 0.14,
    bumpMap: bronzeBump,
    bumpScale: 0.005,
    envMapIntensity: 1.42,
  });
  const mortiseMat = mkStd({
    vertexColors: true,
    color: 0x120c08,
    roughness: 0.94,
    metalness: 0.0,
  });
  const crownMat = mkPhys({
    vertexColors: finishId === 'aged_nanmu',
    color: pal.crown,
    roughness: roughScale(pal.crownRoughScale, pal.crownRoughFallback, pal.crownRough),
    roughnessMap: pal.crownRough,
    metalness: 0.05,
    clearcoat: pal.crownCoat,
    clearcoatRoughness: pal.crownCoatRough,
    bumpMap: pal.crownBump,
    bumpScale: 0.009,
    envMapIntensity: 1.24,
  });

  return (name: string, origMatName = '') => {
    const k = `${name} ${origMatName}`;
    if (k.includes('Brass')) return brassMat;
    if (k.includes('Stone') || k.includes('Pedestal')) return stoneMat;
    if (k.includes('Mortise')) return mortiseMat;
    if (k.includes('Wedge') || k.includes('Collar') || k.includes('Hardwood')) return wedgeMat;
    if (k.includes('Dougong') || k.includes('Vermilion')) return crownMat;
    return timberMat;
  };
}

const DISPOSE_TEXTURE_KEYS: readonly TexturePropKey[] = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
];

export function disposeObjectResources(
  root: THREE.Object3D,
  {
    disposeGeometry = false,
    onlyShopOwned = true,
  }: { readonly disposeGeometry?: boolean; readonly onlyShopOwned?: boolean } = {},
): void {
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (disposeGeometry && mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      try {
        mesh.geometry.dispose();
      } catch {
        // Ignore geometry disposal errors.
      }
    }
    if (!mesh.material) return;
    const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of arr) {
      if (!mat || seenMat.has(mat)) continue;
      const matUserData = mat.userData as OwnedMaterialUserData | undefined;
      if (onlyShopOwned && !matUserData?.shopOwned) continue;
      seenMat.add(mat);
      const texHolder = mat as unknown as Partial<Record<TexturePropKey, THREE.Texture | null>>;
      for (const texKey of DISPOSE_TEXTURE_KEYS) {
        const tx = texHolder[texKey];
        const txData = tx?.userData as SharedTextureUserData | undefined;
        if (tx && tx.isTexture && !txData?.sharedVitrineMap && !seenTex.has(tx)) {
          seenTex.add(tx);
          try {
            tx.dispose();
          } catch {
            // Ignore texture disposal errors.
          }
        }
      }
      try {
        mat.dispose();
      } catch {
        // Ignore material disposal errors.
      }
    }
  });
}
