/**
 * v7-acts34.js — Minimalist Song-Ink Architectural Sanctuaries Orchestrator for Acts 3 & 4
 * 《青云问道 · 武当》五幕完整典藏版
 *
 * Modular architecture under ./acts34/:
 * - shared-craft.js      : Shared materials, karst cliff shader, panoramic/cloud shaders & deferred tex hydration
 * - act3-nanyan.js       : Zixiao Rear Courtyard, Stairway 2, Act 3 Nanyan Cliff Gallery & Dragon-Head Incense
 * - three-heaven-gates.js: Grounded waterfront quay, wing-walls, 24-step climb & 一二三天门 parting cloud veils
 * - act4-jinding.js      : Act 4 Tianzhu Golden Summit 360° Sanctuary, cloud-sea, Taiji canopy & 7 Song-ink cranes
 *
 * Performance Slimming:
 * - ZERO cold-start downloads for Act 3/4 heavy assets (GLBs, PBR maps, panoramic photos)
 * - Act 3 assets hydrate lazily when camZ < -56 (or progress >= 0.30)
 * - Act 4 assets hydrate lazily when camZ < -122 (or progress >= 0.60)
 * - Per-frame Act 3/4 update math skips cleanly when camZ > -72 while keeping Act 2->3 rear courtyard
 *   visible seamlessly as soon as camZ <= -62 (full Zixiao Plaza & Danbi doorway sightline!)
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

import { createActs34SharedCraft } from './acts34/shared-craft.js?v=3';
import { buildAct3Nanyan } from './acts34/act3-nanyan.js?v=3';
import { buildThreeHeavenGates } from './acts34/three-heaven-gates.js?v=4';
import { buildAct4Jinding } from './acts34/act4-jinding.js?v=8';

export function buildActs3And4({
  THREE,
  scene,
  materials = {},
  helpers = {},
  loadTex, // eslint-disable-line no-unused-vars
  skyAssets = {},
  TERRACE2_Y = 3.6,
  TERRACE3_Y = 9.2,
  TERRACE4_Y = 16.0,
  interactables = [],
  onPlayFoley = null,
  windowMeta // eslint-disable-line no-unused-vars
}) {
  const root = new THREE.Group();
  root.name = 'WudangActs3And4';
  scene.add(root);

  const shared = createActs34SharedCraft({
    THREE,
    root,
    materials,
    skyAssets
  });

  const act3 = buildAct3Nanyan({
    THREE,
    root,
    shared,
    helpers,
    TERRACE2_Y,
    TERRACE3_Y,
    interactables
  });

  const gates = buildThreeHeavenGates({
    THREE,
    root,
    shared,
    helpers,
    TERRACE3_Y,
    TERRACE4_Y
  });

  const act4 = buildAct4Jinding({
    THREE,
    root,
    shared,
    TERRACE4_Y,
    STAIR3_Z1: gates.STAIR3_Z1,
    interactables,
    onPlayFoley
  });

  /* ==========================================================================
     DEFERRED ASSET HYDRATION & FOG / PER-FRAME ORCHESTRATION
     ========================================================================== */
  function ensureAct3AssetsLoaded() {
    act3.ensureAct3AssetsLoaded();
  }

  function ensureAct4AssetsLoaded() {
    act4.ensureAct4AssetsLoaded();
  }

  function ensureAssetsForProgress(p) {
    if (typeof p !== 'number' || Number.isNaN(p)) return;
    if (p >= 0.40) act3.ensureAct3AssetsLoaded();
    if (p >= 0.48) act4.summitGoldenHall?.ensureLoaded?.();
    if (p >= 0.60) act4.ensureAct4AssetsLoaded();
  }

  const lastFogColor = shared.baseFogColor.clone();
  let lastFogDensity = 0.0085;
  let fogDirty = false;

  function setFog(color, density, progress) {
    if (typeof progress === 'number') {
      ensureAssetsForProgress(progress);
    }
    if (color && color.isColor) {
      lastFogColor.copy(color);
    } else if (color !== undefined && color !== null) {
      lastFogColor.set(color);
    }
    if (typeof density === 'number') {
      lastFogDensity = density;
    }
    if (root.visible) {
      shared.syncFog(lastFogColor, lastFogDensity);
      act4.setFog(lastFogColor);
      fogDirty = false;
    } else {
      fogDirty = true;
    }
  }

  let farCulled = false;

  function update(t, dt, camPos, { nanyanMix = 0, mistGateMix = 0, summitMix = 0, currentP = 0, inspectKind = null, dawn = null, routeBodyLit = null, lowTier = false, reducedMotion = false } = {}) {
    const camZ = camPos ? camPos.z : 0;

    // 1. Progressive deferred asset hydration well ahead of player arrival (avoid firing GLB bursts while crossing Zixiao Archway!)
    if (camZ < -74.0) act3.ensureAct3AssetsLoaded();
    if (camZ < -122.0) act4.ensureAct4AssetsLoaded();

    // 2. Keep Act 2->3 rear courtyard & Stairway 2 visible across the entire Zixiao Plaza / Danbi sightline (camZ <= -68)
    const hasAct34Mix = nanyanMix > 0.005 || mistGateMix > 0.005 || summitMix > 0.005;
    const showRoot = camZ <= -68.0 || hasAct34Mix;
    root.visible = showRoot;
    if (showRoot && fogDirty) {
      shared.syncFog(lastFogColor, lastFogDensity);
      act4.setFog(lastFogColor);
      fogDirty = false;
    }

    // 3. Skip heavy Act 3/4 per-frame math cleanly when far away in Act 0/1/Taiji Bridge (camZ > -72)
    if (camZ > -72.0 && !hasAct34Mix) {
      if (!farCulled) {
        act3.setFarHidden();
        gates.setFarHidden();
        act4.setFarHidden();
        farCulled = true;
      }
      return;
    }

    farCulled = false;

    // 4. Shared lantern breathing + sculpted karst cliff rolling mist
    const animT = reducedMotion ? 0.0 : t;
    const warmMix = dawn ? (dawn.ridgeGlintMix * 0.38 + dawn.hallBodyMix * 0.62) : summitMix;
    shared.amberLanternMat.emissiveIntensity = reducedMotion ? 0.86 : (0.84 + 0.10 * Math.sin(t * 1.8));
    shared.karstCliffMat.uniforms.uTime.value = animT;
    shared.karstCliffMat.uniforms.uDawnMix.value = warmMix;

    // 5. Submodule per-frame updates
    act3.update(t, dt, camPos, camZ, { nanyanMix, mistGateMix });
    gates.update(t, camZ, { mistGateMix, summitMix, dawn, reducedMotion, lowTier });
    act4.update(t, dt, camZ, { summitMix, currentP, inspectKind, dawn, routeBodyLit, lowTier, reducedMotion });
  }

  return {
    group: root,
    update,
    dragonArtifactGroup: act3.dragonArtifactGroup,
    goldenHallGroup: act4.goldenHallGroup,
    goldenHallAnchor: act4.goldenHallAnchor,
    summitGoldenHall: act4.summitGoldenHall,
    SUMMIT_CENTER_Z: act4.SUMMIT_CENTER_Z,
    RIM_RADIUS: act4.RIM_RADIUS,
    triggerDragonIncense: act3.triggerDragonIncense,
    setFog,
    ensureAct3AssetsLoaded,
    ensureAct4AssetsLoaded,
    ensureAssetsForProgress
  };
}
