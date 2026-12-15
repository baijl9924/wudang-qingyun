import * as THREE from 'three';
import {
  STAIR_Z0,
  TERRACE1_WATER_BOUNDS,
  TERRACE1_Y,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  getActiveTerraceIdx as getRouteTerraceIdx,
} from '../../topography';
import {
  ANCIENT_REVEAL_SLOTS,
  createAncientWaterMirrorController,
  resolveAncientMirrorModeForTier,
} from './ancient-water-mirror';
import { REFLECTION_EXCLUDE_LAYER, SkyMirrorReflector } from './sky-mirror-reflector';
import {
  WATER_CLICK_RING_FRAGMENT_SHADER,
  WATER_CLICK_RING_VERTEX_SHADER,
  WATER_SPIRE_FRAGMENT_SHADER,
  WATER_SPIRE_VERTEX_SHADER,
  WATER_SPLASH_FRAGMENT_SHADER,
  WATER_SPLASH_VERTEX_SHADER,
  buildMirrorWaterShaderConfig,
} from './shaders';
import type {
  AncientMirrorMode,
  AncientMirrorUniforms,
  CreateMirrorWaterOptions,
  MirrorWaterSystem,
  MirrorWaterUniforms,
  SpawnWaterClickFXOptions,
  SummitMirrorUniforms,
  TerraceMirrorPool,
  TerraceNumber,
  TerraceReflector,
  TerraceShaderMaterial,
  WaterClickRingEntry,
  WaterClickRingUniforms,
  WaterFrameUniforms,
  WaterMirrorRuntimeState,
  WaterQualityParams,
  WaterSpireUniforms,
  WaterSplashUniforms,
} from './types';

export const MAX_RIPPLES = 12;
export const WATER_RING_POOL = 6;
export const WATER_RING_DUR = 2.15;

const SPLASH_BURSTS = 6;
const SPLASH_PER_BURST = 14;
const SPLASH_TOTAL = SPLASH_BURSTS * SPLASH_PER_BURST;
const SUMMIT_POOL_CENTER_Z = -206.2;
const SUMMIT_LANDING_X = 0.0;
const SUMMIT_LANDING_Z = -218.8;

/**
 * Create the 4-terrace single-active Sky-Mirror Reflector water system with dual-scroll
 * FFT normals, Golden-Angle Vogel disk softening, click rings, dewdrop sparks,
 * floating leaf impulse physics, #32 Summit Star-Abyss uniforms, and #33 Terrace 1
 * Ancient Water Mirror reflection portal.
 */
export function createMirrorWaterSystem({
  scene,
  loadTex,
  isMobile = false,
  isSoftwareWebGL = false,
  prefersReduced = false,
  fogAct1,
  curDpr = 1,
  taijiArrayTex = null,
  state: providedState,
  getFloatingLeaves = () => [],
  playWaterDropChime = () => {},
  getCameraZ = () => 5.4,
  ancientTextureLoaderFactory = null,
}: CreateMirrorWaterOptions): MirrorWaterSystem {
  const state: WaterMirrorRuntimeState = providedState ?? {
    entered: false,
    interludeActive: false,
    inEpilogue: false,
    glPaused: false,
    portalZooming: false,
    inspecting: null,
    simTime: 0,
  };
  const baseFogColor = fogAct1 ?? new THREE.Color(0xc4d4e0);

  // Dual-scroll periodic FFT water normal texture
  const waterNormalTex = loadTex('/real_v3/water_normal_wudang.png', false, 1, 1);
  waterNormalTex.wrapS = THREE.RepeatWrapping;
  waterNormalTex.wrapT = THREE.RepeatWrapping;

  let rippleCursor = 0;
  const blankAncientTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blankAncientTex.needsUpdate = true;

  const initialReflSize = isSoftwareWebGL ? 256 : isMobile ? 512 : 1024;
  // Single shared Half-Float planar reflection target across all 4 terraces:
  // eliminates terrace-handoff RT dispose/reallocate stalls, saves 75% VRAM, and skips useless MSAA depth resolve.
  const sharedReflectorTarget = new THREE.WebGLRenderTarget(initialReflSize, initialReflSize, {
    type: THREE.HalfFloatType,
    samples: isMobile || isSoftwareWebGL ? 0 : 2,
    stencilBuffer: false,
    resolveDepthBuffer: false,
    resolveStencilBuffer: false,
    storeMultisampledDepthBuffer: false,
  });

  function makeMirrorWater<U extends MirrorWaterUniforms>(
    width: number,
    length: number,
    yPos: number,
    zCenter: number,
    xCenter = 0,
    circleRadius = 0,
    enableAncientMap = false,
  ): TerraceMirrorPool<U> {
    const hasSummitAbyss = circleRadius > 0;
    const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
    const revealWaves = enableAncientMap
      ? Array.from({ length: ANCIENT_REVEAL_SLOTS }, () => new THREE.Vector4(0, 0, -99, 0))
      : null;

    const shader = buildMirrorWaterShaderConfig({
      yPos,
      fogAct1: baseFogColor,
      isMobile,
      isSoftwareWebGL,
      prefersReduced,
      hasSummitAbyss,
      enableAncientMap,
      ripples,
      revealWaves,
    });

    const geo: THREE.BufferGeometry =
      circleRadius > 0
        ? new THREE.CircleGeometry(circleRadius, 64)
        : new THREE.PlaneGeometry(width, length);
    const refl = new SkyMirrorReflector(geo, {
      clipBias: 0.004,
      color: 0xeef5fa,
      shader,
      sharedRenderTarget: sharedReflectorTarget,
      disableLiveRender: isSoftwareWebGL,
    }) as TerraceReflector<U>;

    // Assign shared waterNormalTex AFTER UniformsUtils.clone inside Reflector (prevents cloning unloaded Texture!)
    refl.material.uniforms.uNormalMap.value = waterNormalTex;
    if (hasSummitAbyss) {
      Object.assign(refl.material.uniforms, {
        uInk: { value: null },
        uMemory: { value: new THREE.Vector4(-1, 0, 0, 1) },
        uLanding: { value: new THREE.Vector2(SUMMIT_LANDING_X, SUMMIT_LANDING_Z) },
      });
    }
    if (enableAncientMap) {
      const ancientUniforms = refl.material.uniforms as unknown as AncientMirrorUniforms;
      ancientUniforms.uAncientMap.value = blankAncientTex;
    }
    refl.rotation.x = -Math.PI / 2;
    refl.position.set(xCenter, yPos, zCenter);
    refl.updateMatrix();
    refl.matrixAutoUpdate = false;
    scene.add(refl);

    // Lightweight HDRI-reflecting celadon water plane shown ONLY when far away from this terrace
    const dormantGeo: THREE.BufferGeometry =
      circleRadius > 0
        ? new THREE.CircleGeometry(circleRadius, 64)
        : new THREE.PlaneGeometry(width, length);
    const dormant = new THREE.Mesh(
      dormantGeo,
      new THREE.MeshStandardMaterial({
        color: 0x3b586c,
        roughness: 0.1,
        metalness: 0.36,
        envMapIntensity: 1.45,
      }),
    );
    dormant.rotation.x = -Math.PI / 2;
    dormant.position.set(xCenter, yPos - 0.015, zCenter);
    dormant.updateMatrix();
    dormant.matrixAutoUpdate = false;
    dormant.visible = false;
    scene.add(dormant);

    return { refl, dormant, yPos };
  }

  // Strict non-bleeding water bounds:
  //   - mirrorTerrace1: x ∈ [-4.40, +5.44] (stays strictly inside Nine-Bend Red Wall outer face >= 5.82!)
  //   - mirrorTerrace3: z ∈ [-161.75, -121.55] (zero coplanar Z-fighting with Stairway 2 Step 13 & clean dry landing aprons!)
  const mirrorTerrace1 = makeMirrorWater<AncientMirrorUniforms>(
    9.84,
    56.4,
    TERRACE1_Y,
    -21.8,
    0.52,
    0,
    true,
  );
  const mirrorTerrace2 = makeMirrorWater<MirrorWaterUniforms>(14.2, 17.6, TERRACE2_Y, -76.2, 0.0);
  const mirrorTerrace3 = makeMirrorWater<MirrorWaterUniforms>(10.6, 40.2, TERRACE3_Y, -141.65, 0.0);
  const mirrorTerrace4 = makeMirrorWater<SummitMirrorUniforms>(
    44.0,
    44.0,
    TERRACE4_Y,
    SUMMIT_POOL_CENTER_Z,
    0.0,
    21.95,
  );
  const mirrorTerraces: readonly [
    TerraceMirrorPool<AncientMirrorUniforms>,
    TerraceMirrorPool<MirrorWaterUniforms>,
    TerraceMirrorPool<MirrorWaterUniforms>,
    TerraceMirrorPool<SummitMirrorUniforms>,
  ] = [mirrorTerrace1, mirrorTerrace2, mirrorTerrace3, mirrorTerrace4];

  function getActiveTerraceIdx(z: number): TerraceNumber {
    if (Number.isNaN(z)) return 1;
    return z > -58.5 ? 1 : z > -112.0 ? 2 : z > -173.0 ? 3 : 4;
  }

  function getActiveMirrorByIdx(idx: number): TerraceMirrorPool<MirrorWaterUniforms> {
    const safeIdx = Number.isFinite(idx) ? Math.trunc(idx) : 1;
    const clamped = Math.max(0, Math.min(3, safeIdx - 1));
    return mirrorTerraces[clamped] ?? mirrorTerrace1;
  }

  function triggerRipple(
    targetMirror: TerraceMirrorPool<MirrorWaterUniforms>,
    wx: number,
    wz: number,
    strength: number,
    nowSec: number,
  ): void {
    const u = targetMirror.refl.material.uniforms;
    const slot = u.uRipples.value[rippleCursor];
    if (slot) slot.set(wx, wz, nowSec, strength);
    u.uLastRippleTime.value = nowSec;
    rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
  }

  const ancientMirror = createAncientWaterMirrorController({
    mirrorTerrace1,
    isMobile,
    prefersReduced,
    state,
    triggerRipple,
    getActiveTerraceIdx,
    getCameraZ,
    textureLoaderFactory: ancientTextureLoaderFactory,
  });

  let wasOnTerrace1 = true;
  let wasLiveTerrace1 = false;
  let prevActiveZeroIdx = -1;

  function setActiveTerrace(idx: number, camZ: number | null = null): void {
    // Strict single-Reflector handoff at mid-bridge/doorway cutoffs (NEVER run 2x 1024^2 MSAA Reflectors simultaneously!)
    const activeZeroIdx =
      typeof camZ === 'number'
        ? getRouteTerraceIdx(camZ)
        : Math.max(0, Math.min(3, (Number.isFinite(idx) ? Math.trunc(idx) : 1) - 1));

    const onTerrace1 = activeZeroIdx === 0;
    const liveTerrace1 = Boolean(
      onTerrace1 && state.entered && !state.interludeActive && !state.inEpilogue,
    );
    if (activeZeroIdx === prevActiveZeroIdx && liveTerrace1 === wasLiveTerrace1) {
      return;
    }

    if (prevActiveZeroIdx !== activeZeroIdx) {
      mirrorTerraces[activeZeroIdx]?.refl.invalidate();
    }
    prevActiveZeroIdx = activeZeroIdx;

    if (wasOnTerrace1 && !onTerrace1) ancientMirror.onLeaveTerrace1();
    else if (liveTerrace1 && !wasLiveTerrace1) ancientMirror.onTerrace1Prepare();
    wasOnTerrace1 = onTerrace1;
    wasLiveTerrace1 = liveTerrace1;

    for (let i = 0; i < mirrorTerraces.length; i++) {
      const m = mirrorTerraces[i];
      if (!m) continue;
      const isActive = i === activeZeroIdx;
      m.refl.visible = isActive;
      m.dormant.visible = !isActive;
    }
  }
  setActiveTerrace(1, 5.4);

  // Invisible hit planes for raycasting cursor ripples on active terrace (Terraces 1..4)
  const hitPlane1 = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 60),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitPlane1.rotation.x = -Math.PI / 2;
  hitPlane1.position.set(0.5, TERRACE1_Y + 0.01, -22);
  scene.add(hitPlane1);

  const hitPlane2 = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 20),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitPlane2.rotation.x = -Math.PI / 2;
  hitPlane2.position.set(0, TERRACE2_Y + 0.01, -76.4);
  scene.add(hitPlane2);

  const hitPlane3 = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 46),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitPlane3.rotation.x = -Math.PI / 2;
  hitPlane3.position.set(0, TERRACE3_Y + 0.01, -141.6);
  scene.add(hitPlane3);

  const hitPlane4 = new THREE.Mesh(
    new THREE.CircleGeometry(22.0, 48),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitPlane4.rotation.x = -Math.PI / 2;
  hitPlane4.position.set(0, TERRACE4_Y + 0.01, SUMMIT_POOL_CENTER_Z);
  scene.add(hitPlane4);

  const hitPlanes: readonly [
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>,
  ] = [hitPlane1, hitPlane2, hitPlane3, hitPlane4];

  /* ============================================================================
     5B. RESTRAINED ZEN WATER-CLICK CEREMONY (清逸点水 · 宋画微澜 + 晨露轻珠!)
     ============================================================================ */
  const waterRingGeo = new THREE.PlaneGeometry(4.6, 4.6);
  const waterSpireGeo = new THREE.PlaneGeometry(1.15, 0.72);

  const waterClickRings: WaterClickRingEntry[] = Array.from({ length: WATER_RING_POOL }, () => {
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTaiji: { value: taijiArrayTex },
        uAge: { value: 9.0 },
        uTime: { value: 0.0 },
        uAlphaScale: { value: 1.0 },
        uPoolBounds: {
          value: new THREE.Vector4(
            TERRACE1_WATER_BOUNDS.minX + 0.1,
            TERRACE1_WATER_BOUNDS.maxX - 0.1,
            TERRACE1_WATER_BOUNDS.minZ,
            TERRACE1_WATER_BOUNDS.maxZ - 0.1,
          ),
        },
        uPoolCircle: { value: new THREE.Vector3(0.0, SUMMIT_POOL_CENTER_Z, 0.0) },
      },
      vertexShader: WATER_CLICK_RING_VERTEX_SHADER,
      fragmentShader: WATER_CLICK_RING_FRAGMENT_SHADER,
    }) as TerraceShaderMaterial<WaterClickRingUniforms>;

    const mesh = new THREE.Mesh(waterRingGeo, ringMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 5;
    mesh.layers.set(REFLECTION_EXCLUDE_LAYER);
    mesh.visible = false;
    scene.add(mesh);

    const spireMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uAge: { value: 9.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: WATER_SPIRE_VERTEX_SHADER,
      fragmentShader: WATER_SPIRE_FRAGMENT_SHADER,
    }) as TerraceShaderMaterial<WaterSpireUniforms>;

    const spire = new THREE.Mesh(waterSpireGeo, spireMat);
    spire.renderOrder = 6;
    spire.layers.set(REFLECTION_EXCLUDE_LAYER);
    spire.visible = false;
    scene.add(spire);

    return { mesh, mat: ringMat, spire, spireMat, startTime: -99 };
  });
  let waterRingCursor = 0;

  // GPU Restrained Morning Dewdrop Pearls (6 bursts x 14 fine water dewdrops)
  const splashGeo = new THREE.BufferGeometry();
  const spPos = new Float32Array(SPLASH_TOTAL * 3);
  const spVel = new Float32Array(SPLASH_TOTAL * 3);
  const spStart = new Float32Array(SPLASH_TOTAL);
  const spSeed = new Float32Array(SPLASH_TOTAL);
  spStart.fill(-99);
  for (let i = 0; i < SPLASH_TOTAL; i++) {
    spSeed[i] = Math.random();
  }
  const posAttr = new THREE.BufferAttribute(spPos, 3);
  const velAttr = new THREE.BufferAttribute(spVel, 3);
  const startAttr = new THREE.BufferAttribute(spStart, 1);
  const seedAttr = new THREE.BufferAttribute(spSeed, 1);
  splashGeo.setAttribute('position', posAttr);
  splashGeo.setAttribute('aVel', velAttr);
  splashGeo.setAttribute('aStart', startAttr);
  splashGeo.setAttribute('aSeed', seedAttr);

  const waterSplashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: curDpr },
    },
    vertexShader: WATER_SPLASH_VERTEX_SHADER,
    fragmentShader: WATER_SPLASH_FRAGMENT_SHADER,
  }) as TerraceShaderMaterial<WaterSplashUniforms>;

  const waterSplashPoints = new THREE.Points(splashGeo, waterSplashMat);
  waterSplashPoints.frustumCulled = false;
  waterSplashPoints.renderOrder = 7;
  waterSplashPoints.layers.set(REFLECTION_EXCLUDE_LAYER);
  waterSplashPoints.visible = false;
  scene.add(waterSplashPoints);

  let splashBurstCursor = 0;
  let lastSplashTs = -99.0;
  let waterDisposed = false;
  const echoTimers = new Set<ReturnType<typeof setTimeout>>();

  function spawnWaterClickFX(
    wx: number,
    wy: number,
    wz: number,
    targetMirror: TerraceMirrorPool<MirrorWaterUniforms>,
    nowSec: number,
    opts: SpawnWaterClickFXOptions = {},
  ): void {
    if (waterDisposed) return;

    // 1. Clean natural mirror-water refraction ripple + tracked delayed harmonic (echo NEVER re-reveals ancient map!)
    triggerRipple(targetMirror, wx, wz, 1.35, nowSec);
    const revealed = Boolean(
      targetMirror === mirrorTerrace1 &&
      opts.revealAncient &&
      ancientMirror.triggerClickReveal(wx, wz, nowSec),
    );
    const echoId = setTimeout(() => {
      echoTimers.delete(echoId);
      if (!waterDisposed && !state.glPaused && !state.inEpilogue && targetMirror.refl.visible) {
        triggerRipple(targetMirror, wx, wz, 0.75, state.simTime ?? nowSec);
      }
    }, 210);
    echoTimers.add(echoId);

    // 2. Restrained 4.6m Ink-Ivory Concentric Ripple (coalesce nearby rapid clicks so 10x taps never stack milky white!)
    let ring: WaterClickRingEntry | null = null;
    let coalesced = false;
    for (let i = 0; i < WATER_RING_POOL; i++) {
      const cand = waterClickRings[i];
      if (
        cand &&
        cand.mesh.visible &&
        nowSec - cand.startTime < 0.38 &&
        Math.hypot(cand.mesh.position.x - wx, cand.mesh.position.z - wz) < 1.25
      ) {
        ring = cand;
        coalesced = true;
        break;
      }
    }
    if (!ring) {
      ring = waterClickRings[waterRingCursor] ?? null;
      waterRingCursor = (waterRingCursor + 1) % WATER_RING_POOL;
    }
    if (ring) {
      ring.mesh.position.set(wx, wy + 0.024, wz);
      ring.spire.position.set(wx, wy + 0.36, wz);
      ring.startTime = nowSec;
      ring.mat.uniforms.uAlphaScale.value = revealed ? 0.24 : 1.0;
      if (wy < TERRACE1_Y + 1.5) {
        ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
        ring.mat.uniforms.uPoolBounds.value.set(
          TERRACE1_WATER_BOUNDS.minX + 0.15,
          TERRACE1_WATER_BOUNDS.maxX - 0.15,
          STAIR_Z0 + 0.4,
          TERRACE1_WATER_BOUNDS.maxZ - 0.1,
        );
      } else if (wy < TERRACE2_Y + 2.4) {
        ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
        ring.mat.uniforms.uPoolBounds.value.set(-6.95, 6.95, -85.2, -67.6);
      } else if (wy < TERRACE3_Y + 2.8) {
        ring.mat.uniforms.uPoolCircle.value.set(0, 0, 0);
        ring.mat.uniforms.uPoolBounds.value.set(-4.12, 4.28, -161.5, -121.6);
      } else {
        ring.mat.uniforms.uPoolCircle.value.set(0.0, SUMMIT_POOL_CENTER_Z, 21.6);
      }
      ring.mat.uniforms.uAge.value = 0.01;
      ring.spireMat.uniforms.uAge.value = 0.01;
      ring.mesh.visible = true;
      ring.spire.visible = true;
    }

    // 3. 14 Fine Morning Dewdrop Pearls arcing gently ~0.5m above the water (rate-limited when coalesced)
    if (!coalesced || nowSec - lastSplashTs >= 0.22) {
      lastSplashTs = nowSec;
      const baseIdx = splashBurstCursor * SPLASH_PER_BURST;
      splashBurstCursor = (splashBurstCursor + 1) % SPLASH_BURSTS;
      for (let i = 0; i < SPLASH_PER_BURST; i++) {
        const idx = baseIdx + i;
        const ang = (i / SPLASH_PER_BURST) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const spd = 0.18 + Math.random() * 0.68;
        const isMist = (spSeed[idx] ?? 0) >= 0.76;
        spPos[idx * 3 + 0] = wx + Math.cos(ang) * 0.07;
        spPos[idx * 3 + 1] = wy + 0.03;
        spPos[idx * 3 + 2] = wz + Math.sin(ang) * 0.07;
        spVel[idx * 3 + 0] = Math.cos(ang) * spd;
        spVel[idx * 3 + 1] = isMist ? 0.36 + Math.random() * 0.36 : 0.68 + Math.random() * 0.68;
        spVel[idx * 3 + 2] = Math.sin(ang) * spd;
        spStart[idx] = nowSec + Math.random() * 0.03;
      }
      posAttr.needsUpdate = true;
      velAttr.needsUpdate = true;
      startAttr.needsUpdate = true;
      waterSplashPoints.visible = true;
    }

    // 4. Gentle radial ripple push on nearby floating golden ginkgo leaves
    const isUpperClick = wy > 1.5;
    for (const lf of getFloatingLeaves()) {
      if (lf.isUpper !== isUpperClick) continue;
      const dx = lf.mesh.position.x - wx;
      const dz = lf.mesh.position.z - wz;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05 && dist < 3.8) {
        const imp = (1.0 - dist / 3.8) * 1.85;
        lf.vx += (dx / dist) * imp;
        lf.vz += (dz / dist) * imp;
        lf.angV += (Math.random() - 0.5) * imp * 1.1;
      }
    }

    // 5. Spatial Pentatonic Daoist Water-Drop & Guqin Silk-String Harmonic (水镜抚琴)
    if (opts.playAudio !== false) {
      playWaterDropChime(wx, wz);
    }
  }

  function updateWaterClickRings(t: number, camera: THREE.Camera, nextDpr?: number): void {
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
        wr.spire.rotation.y = Math.atan2(
          camera.position.x - wr.spire.position.x,
          camera.position.z - wr.spire.position.z,
        );
      }
    }
    waterSplashMat.uniforms.uTime.value = t;
    if (typeof nextDpr === 'number' && Number.isFinite(nextDpr)) {
      waterSplashMat.uniforms.uPixelRatio.value = nextDpr;
    }
    waterSplashPoints.visible = t >= lastSplashTs && t - lastSplashTs < 1.85;
  }

  function setAncientMirrorMode(mode: AncientMirrorMode | string): void {
    ancientMirror.setMode(mode);
  }

  function setVogelTaps(taps: number): void {
    const num = Number(taps);
    const clamped = THREE.MathUtils.clamp(Number.isFinite(num) && num > 0 ? num : 8, 4, 8);
    for (const m of mirrorTerraces) {
      m.refl.material.uniforms.uVogelTaps.value = clamped;
    }
  }

  let curReflSize = initialReflSize;
  function setReflectionResolution(size: number): void {
    const num = Number(size);
    const sz = Math.max(
      256,
      Math.min(
        isSoftwareWebGL ? 256 : 1024,
        Math.round(Number.isFinite(num) && num > 0 ? num : curReflSize),
      ),
    );
    if (sz === curReflSize) return;
    curReflSize = sz;
    sharedReflectorTarget.setSize(sz, sz);
    invalidateReflection();
  }

  function invalidateReflection(): void {
    for (const m of mirrorTerraces) {
      m.refl.invalidate();
    }
  }

  function setQualityParams(params: WaterQualityParams): void {
    let targetTaps = params.vogelTaps;
    let targetRes = params.reflectionResolution ?? params.reflSize;
    let targetMode = params.ancientMirrorMode;

    if (params.tier !== undefined) {
      if (targetTaps === undefined) {
        targetTaps = params.tier === 'high' ? 8 : params.tier === 'balanced' ? 5 : 4;
      }
      if (targetRes === undefined) {
        targetRes =
          params.tier === 'high'
            ? isMobile
              ? 512
              : 1024
            : params.tier === 'balanced'
              ? isMobile
                ? 512
                : 768
              : isMobile
                ? 384
                : 512;
      }
      if (targetMode === undefined) {
        targetMode = resolveAncientMirrorModeForTier(params.tier, isMobile);
      }
    }

    if (targetTaps !== undefined) setVogelTaps(targetTaps);
    if (targetRes !== undefined) setReflectionResolution(targetRes);
    if (targetMode !== undefined) setAncientMirrorMode(targetMode);
  }

  function setTimeUniform(t: number): void {
    for (const m of mirrorTerraces) {
      if (m.refl.visible) {
        m.refl.material.uniforms.uTime.value = t;
      }
    }
  }

  function setFrameUniforms(frame: WaterFrameUniforms): void {
    for (const m of mirrorTerraces) {
      if (!m.refl.visible) continue;
      const u = m.refl.material.uniforms;
      u.uTime.value = frame.time;
      if (frame.fogColor) u.uFogColor.value.copy(frame.fogColor);
      if (frame.fogDensity !== undefined) u.uFogDensity.value = frame.fogDensity;
      if (frame.waterTint) u.uWaterTint.value.copy(frame.waterTint);
      if (frame.cursorWorld) u.uCursorWorld.value.copy(frame.cursorWorld);
      if (frame.morningMix !== undefined) u.uMorningMix.value = frame.morningMix;
    }
  }

  function dispose(): void {
    waterDisposed = true;
    for (const tid of echoTimers) clearTimeout(tid);
    echoTimers.clear();
    try {
      sharedReflectorTarget.dispose();
    } catch {
      // Ignore cleanup failures
    }
    for (const m of mirrorTerraces) {
      m.refl.parent?.remove(m.refl);
      m.dormant.parent?.remove(m.dormant);
      try {
        m.refl.dispose?.();
      } catch {
        // Ignore cleanup failures
      }
      try {
        m.refl.geometry?.dispose();
      } catch {
        // Ignore cleanup failures
      }
      try {
        m.dormant.geometry?.dispose();
      } catch {
        // Ignore cleanup failures
      }
      try {
        m.dormant.material?.dispose();
      } catch {
        // Ignore cleanup failures
      }
    }
    waterSplashPoints.parent?.remove(waterSplashPoints);
    try {
      waterRingGeo.dispose();
    } catch {
      // Ignore cleanup failures
    }
    try {
      waterSpireGeo.dispose();
    } catch {
      // Ignore cleanup failures
    }
    try {
      splashGeo.dispose();
    } catch {
      // Ignore cleanup failures
    }
    try {
      waterSplashMat.dispose();
    } catch {
      // Ignore cleanup failures
    }
    for (const wr of waterClickRings) {
      wr.mesh.parent?.remove(wr.mesh);
      wr.spire.parent?.remove(wr.spire);
      try {
        wr.mat.dispose();
      } catch {
        // Ignore cleanup failures
      }
      try {
        wr.spireMat.dispose();
      } catch {
        // Ignore cleanup failures
      }
    }
    for (const hp of hitPlanes) {
      hp.parent?.remove(hp);
      try {
        hp.geometry?.dispose();
      } catch {
        // Ignore cleanup failures
      }
      try {
        hp.material?.dispose();
      } catch {
        // Ignore cleanup failures
      }
    }
    try {
      ancientMirror.dispose();
    } catch {
      // Ignore cleanup failures
    }
    try {
      blankAncientTex.dispose();
    } catch {
      // Ignore cleanup failures
    }
    try {
      waterNormalTex?.dispose?.();
    } catch {
      // Ignore cleanup failures
    }
  }

  return {
    waterNormalTex,
    MAX_RIPPLES,
    mirrorTerrace1,
    mirrorTerrace2,
    mirrorTerrace3,
    mirrorTerrace4,
    mirrorTerraces,
    hitPlanes,
    getActiveTerraceIdx,
    getActiveMirrorByIdx,
    setActiveTerrace,
    setVogelTaps,
    setReflectionResolution,
    setAncientMirrorMode,
    setQualityParams,
    setTimeUniform,
    setFrameUniforms,
    invalidateReflection,
    ancientMirror,
    triggerRipple,
    WATER_RING_DUR,
    waterClickRings,
    waterSplashMat,
    spawnWaterClickFX,
    updateWaterClickRings,
    dispose,
  };
}
