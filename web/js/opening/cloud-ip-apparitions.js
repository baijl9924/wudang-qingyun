import * as THREE from 'three';
import { createWudangGltfLoader } from './gltf-loader.js?v=1';
import { TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=11';
import {
  createSongInkCloudMaterial,
  createTaijiQiRibbonMaterial,
  createXuanwuMonumentMaterial,
  createXuanwuMistVeilMaterial
} from './ip-shaders.js?v=11';
import { buildNanyanFeishuEcosystem } from './feishu-ecosystem.js?v=5';

/**
 * Sculpted 3D Wudang Cultural Figures & Celestial Apparitions Module
 * (Procedural Python/NumPy SDF Sculpted GLBs + Bespoke GLSL Shaders):
 *   1A. Act 1 Left Cloud-Sea 3D Song-Ink Taiji Grandmaster Sculpture (云深见势 · 武当宗师一招半式)
 *   1B. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门内：张三丰太极拨云手)
 *   2.  Act 3 Nanyan Trio of Sculpted 3D Red-and-White Flying Squirrels (南岩三鼯掠云 · 武当萌宠IP)
 *       with close-up buoyant Hero Inspection showcase & velvet peach-fuzz fur shader.
 *   3.  Act 4 Tianzhu 1612m Climax Monumental 3D Xuanwu Tortoise & Serpent Sculpture
 *       (天柱金顶 · 明代鎏金铜塑意象玄墨龟蛇 · 水火既济 · 北方玄武七宿).
 */
export function buildCloudIpApparitions({
  scene, archPortalMat, archPortalMesh, interactables, fogAct1,
  loadMgr = null, maxAniso = 4, isMobile = false, onUnlockWonder = () => {}, onPlayFoley = null
}) {
  const root = new THREE.Group();
  root.name = 'WudangCloudIpApparitions';
  scene.add(root);

  let isDisposed = false;
  const gltfLoader = createWudangGltfLoader(loadMgr || undefined);
  // Non-blocking demand-driven loader for Act 3/4 GLBs (zero eager cold-start bandwidth!)
  const deferredGltfLoader = createWudangGltfLoader();

  function disposeObjectTree(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) { if (m && typeof m.dispose === 'function') m.dispose(); }
      }
    });
  }

  const unlocked = new Set();
  function markUnlocked(id) {
    if (unlocked.has(id)) return false;
    unlocked.add(id);
    try { onUnlockWonder(id); } catch (_) {}
    return true;
  }

  /* ==========================================================================
     1A. ACT 1 LEFT CLOUD-SEA 3D SONG-INK TAIJI MASTER SCULPTURE
     Positioned squarely along the sightline through the open 6.8m colonnade
     bay (z = -26.2 .. -33.0) for unobstructed Song-garden '框景 / 借景' framing.
     ========================================================================== */
  const MASTER_POS = new THREE.Vector3(-15.2, 2.35, -41.5);
  const masterVignette = new THREE.Group();
  masterVignette.name = 'CloudSeaTaijiMaster';
  masterVignette.position.copy(MASTER_POS);
  masterVignette.rotation.y = 0.62;
  masterVignette.scale.setScalar(1.05);
  masterVignette.visible = false;
  root.add(masterVignette);

  const masterMaterials = {
    figure: createSongInkCloudMaterial({ isSash: false, isCliff: false, fogColor: fogAct1 }),
    sash: createSongInkCloudMaterial({ isSash: true, isCliff: false, fogColor: fogAct1 }),
    cliff: createSongInkCloudMaterial({ isSash: false, isCliff: true, fogColor: fogAct1 }),
    qi: createTaijiQiRibbonMaterial({ fogColor: fogAct1 })
  };

  let masterLoadStarted = false;
  function ensureMasterLoaded() {
    if (masterLoadStarted || isDisposed) return;
    masterLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_taiji_master.glb?v=2', (gltf) => {
      if (!gltf || !gltf.scene) return;
      if (isDisposed) { disposeObjectTree(gltf.scene); return; }
      const model = gltf.scene;
      let matchedAny = false;
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
        if (obj.name === 'Master_Figure' && hasBaked) {
          obj.material = masterMaterials.figure;
          obj.renderOrder = 2;
          matchedAny = true;
        } else if (obj.name === 'Master_Sashes' && hasBaked) {
          obj.material = masterMaterials.sash;
          obj.renderOrder = 3;
          matchedAny = true;
        } else if (obj.name === 'Cliff_And_Pine' && hasBaked) {
          obj.material = masterMaterials.cliff;
          obj.renderOrder = 1;
          matchedAny = true;
        } else if (obj.name === 'Taiji_Qi_Ribbons' && obj.geometry.attributes.uv1) {
          obj.material = masterMaterials.qi;
          obj.renderOrder = 4;
          matchedAny = true;
        }
      });
      if (matchedAny) {
        masterVignette.add(model);
      }
    }, undefined, () => {});
  }

  const masterHit = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 7.6, 4.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  masterHit.position.set(MASTER_POS.x + 0.3, MASTER_POS.y + 2.4, MASTER_POS.z);
  masterHit.rotation.y = 0.62;
  masterHit.userData = { kind: 'taiji_master' };
  root.add(masterHit);
  interactables.push(masterHit);

  let masterPulse = 0;
  let masterOpacity = 0;
  let masterSashPhase = 0;
  let masterQiPhase = 0;

  function triggerTaijiMasterPulse() {
    ensureMasterLoaded();
    masterPulse = 1.0;
    markUnlocked('taiji_cloud');
  }

  const masterMatList = Object.values(masterMaterials);
  let xuanwuMatList = null;
  let xuanwuWasVis = true;

  function updateMasterVignette(t, dt, gateActive, camera, curFog, inspectKind) {
    const inAct1View = camera.position.z > -44.0 && camera.position.z < 12.0;
    const isInspecting = inspectKind === 'taiji_master';
    if ((gateActive && inAct1View) || isInspecting) ensureMasterLoaded();
    if (!inAct1View && !isInspecting && masterOpacity < 0.005) {
      masterVignette.visible = false;
      masterHit.visible = false;
      return;
    }
    masterPulse = Math.max(0, masterPulse - dt * 0.38);
    // Monotonic phase integration prevents wave reversal on pulse decay!
    masterSashPhase += dt * (0.95 + masterPulse * 0.55);
    masterQiPhase += dt * (0.85 + masterPulse * 0.65);

    const distFade = inAct1View
      ? THREE.MathUtils.smoothstep(-camera.position.z, 1.5, 9.0) * (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 35.0, 44.0))
      : 0.0;
    const breath = 0.88 + 0.12 * Math.sin(t * 0.48);
    const targetOp = isInspecting ? 1.0 : Math.min(1.0, distFade * breath + masterPulse * 0.25);
    masterOpacity = THREE.MathUtils.damp(masterOpacity, targetOp, 3.4, dt);

    for (const m of masterMatList) {
      m.uniforms.uTime.value = t;
      m.uniforms.uPulse.value = masterPulse + (isInspecting ? 0.22 : 0.0);
      m.uniforms.uOpacity.value = masterOpacity;
      if (m.uniforms.uSashPhase) m.uniforms.uSashPhase.value = masterSashPhase;
      if (m.uniforms.uQiPhase) m.uniforms.uQiPhase.value = masterQiPhase;
      if (curFog) m.uniforms.uFogColor.value.copy(curFog);
    }
    // Subtle meditative floating sway of the entire cloud crag
    masterVignette.position.y = MASTER_POS.y + Math.sin(t * 0.55) * 0.08;
    const vis = masterOpacity > 0.015;
    masterVignette.visible = vis;
    masterHit.visible = vis;
  }

  /* ==========================================================================
     1B. ARCHWAY TAIJI CLOUD-PARTING VORTEX (张三丰 · 紫霄拱门太极拨云手)
     ========================================================================== */
  let taijiLastUvX = -1, taijiLastUvY = -1, taijiVortexVel = 0, taijiSwipeAccum = 0, taijiPulseBoost = 0;
  let archTaijiPhase = 0, lastSilkSwishTs = -10;

  function triggerTaijiCloudPulse({ silent = false } = {}) {
    taijiPulseBoost = 1.0;
    markUnlocked('taiji_cloud');
    if (!silent && typeof onPlayFoley === 'function') onPlayFoley('silk_wind', { pan: 0, intensity: 0.72 });
  }

  function updateArchPortalTaiji({ t, dt, gateActive, camera, raycaster, mouseNdc }) {
    if (!archPortalMat || !archPortalMat.uniforms || !archPortalMat.uniforms.uCursorUv) return;
    const uCur = archPortalMat.uniforms.uCursorUv.value;
    const inPortalRange = Boolean(
      gateActive && archPortalMesh && archPortalMesh.visible &&
      camera.position.z < -42.0 && camera.position.z > (STAIR_Z1 - 1.5)
    );

    let hitActive = false;
    if (inPortalRange) {
      raycaster.setFromCamera(mouseNdc, camera);
      const hit = raycaster.intersectObject(archPortalMesh, false)[0];
      if (hit && hit.uv) {
        hitActive = true;
        if (taijiLastUvX >= 0) {
          const moveDist = Math.hypot(hit.uv.x - taijiLastUvX, hit.uv.y - taijiLastUvY);
          if (moveDist > 0.002 && moveDist < 0.35) {
            taijiVortexVel = Math.min(1.6, taijiVortexVel + moveDist * 5.2);
            taijiSwipeAccum += moveDist;
            const justUnlocked = taijiSwipeAccum > 0.24 && !unlocked.has('taiji_cloud');
            if (justUnlocked) {
              lastSilkSwishTs = t;
              markUnlocked('taiji_cloud');
            } else if (moveDist > 0.028 && t - lastSilkSwishTs > 0.95 && typeof onPlayFoley === 'function') {
              lastSilkSwishTs = t;
              onPlayFoley('silk_wind', { pan: (hit.uv.x - 0.5) * 1.1, intensity: Math.min(1.0, 0.35 + moveDist * 4.2) });
            }
          }
        }
        taijiLastUvX = hit.uv.x;
        taijiLastUvY = hit.uv.y;
        uCur.x = THREE.MathUtils.damp(uCur.x, hit.uv.x, 9.0, dt);
        uCur.y = THREE.MathUtils.damp(uCur.y, hit.uv.y, 9.0, dt);
        uCur.z = THREE.MathUtils.damp(uCur.z, 1.0, 6.5, dt);
      }
    }

    if (!hitActive) {
      taijiLastUvX = -1;
      taijiLastUvY = -1;
      uCur.z = THREE.MathUtils.damp(uCur.z, 0.0, 3.8, dt);
    }

    taijiVortexVel = Math.max(0, taijiVortexVel - dt * 1.15);
    taijiPulseBoost = Math.max(0, taijiPulseBoost - dt * 0.55);
    const totalVel = Math.min(1.8, taijiVortexVel + taijiPulseBoost * 1.15);
    if (archPortalMat.uniforms.uVortexVel) {
      archPortalMat.uniforms.uVortexVel.value = totalVel;
    }
    // Monotonically integrated Taiji spin phase — accelerates on swipe, gently slows on release, NEVER spins backward!
    archTaijiPhase += dt * (0.14 + Math.min(totalVel, 1.4) * 0.55);
    if (archPortalMat.uniforms.uTaijiPhase) {
      archPortalMat.uniforms.uTaijiPhase.value = archTaijiPhase;
    }
  }

  /* ==========================================================================
     2. ACT 3 NANYAN DYNAMIC FLYING SQUIRREL ECOSYSTEM (南岩小飞鼠 · 灵鼯掠云)
        Delegated to cohesive 5-state feishu-ecosystem.js with unified GPU rigging.
     ========================================================================== */
  const feishuSys = buildNanyanFeishuEcosystem({
    root,
    interactables,
    fogAct1,
    deferredGltfLoader,
    isDisposedFn: () => isDisposed,
    markUnlocked,
    onPlayFoley
  });
  const {
    feishuGroup, feishuFlock, feishuHit, FEISHU_PERCH_POS,
    triggerFeishuGlide, updateFeishu
  } = feishuSys;

  /* ==========================================================================
     3. ACT 4 TIANZHU 1612M CLIMAX ETHEREAL 3D XUANWU CLOUD-MIRAGE
        Half-submerged in rolling 1612m sunrise clouds behind the Golden Hall
        ('云深半藏 · 若隐若现 · 水火既济') + Northern Seven Mansions (玄武七宿).
     ========================================================================== */
  const XUANWU_POS = new THREE.Vector3(0.0, TERRACE4_Y + 10.95, -246.5);
  const xuanwuMesh = new THREE.Group();
  xuanwuMesh.name = 'TianzhuMonumentalXuanwu';
  xuanwuMesh.position.copy(XUANWU_POS);
  xuanwuMesh.rotation.x = 0.13;
  xuanwuMesh.scale.setScalar(2.08);
  xuanwuMesh.visible = false;
  root.add(xuanwuMesh);

  const xuanwuMats = {
    carapace: createXuanwuMonumentMaterial({ partKind: 0, fogColor: fogAct1 }),
    body: createXuanwuMonumentMaterial({ partKind: 1, fogColor: fogAct1 }),
    serpent: createXuanwuMonumentMaterial({ partKind: 2, fogColor: fogAct1 }),
    cloud: createXuanwuMonumentMaterial({ partKind: 3, fogColor: fogAct1 })
  };
  const xuanwuDepthMats = {
    carapace: createXuanwuMonumentMaterial({ partKind: 0, fogColor: fogAct1, depthPrePass: true }),
    body: createXuanwuMonumentMaterial({ partKind: 1, fogColor: fogAct1, depthPrePass: true }),
    serpent: createXuanwuMonumentMaterial({ partKind: 2, fogColor: fogAct1, depthPrePass: true })
  };

  // Single ultra-soft cloud-throne mist veil cradling Xuanwu's base (leaving carapace, head & serpent 100% crisp, ZERO plane edge line!)
  const mistVeilSpecs = [
    // [lx, ly, lz, w, h, baseOp, seed, driftAmp]
    [0.0, -0.45, 2.20, 17.5, 3.4, 0.16, 0.4, 0.55]
  ];
  const xuanwuVeils = mistVeilSpecs.map(([lx, ly, lz, w, h, baseOp, seed, driftAmp], i) => {
    const mat = createXuanwuMistVeilMaterial({ fogColor: fogAct1, seed });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(lx, ly, lz);
    mesh.renderOrder = 7;
    xuanwuMesh.add(mesh);
    return { mesh, mat, baseX: lx, baseOp, seed, driftAmp, idx: i };
  });

  let xuanwuLoadStarted = false;
  function ensureXuanwuLoaded() {
    if (xuanwuLoadStarted || isDisposed) return;
    xuanwuLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_xuanwu.glb?v=2', (gltf) => {
      if (!gltf || !gltf.scene) return;
      if (isDisposed) { disposeObjectTree(gltf.scene); return; }
      const model = gltf.scene;
      let matchedAny = false;
      const depthMeshes = [];
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
        const attachDepthPass = (key) => {
          const dm = new THREE.Mesh(obj.geometry, xuanwuDepthMats[key]);
          dm.position.copy(obj.position);
          dm.quaternion.copy(obj.quaternion);
          dm.scale.copy(obj.scale);
          dm.renderOrder = 3;
          depthMeshes.push({ parent: obj.parent || model, mesh: dm });
        };
        if (obj.name === 'Tortoise_Carapace' && hasBaked) {
          obj.material = xuanwuMats.carapace;
          obj.renderOrder = 4;
          attachDepthPass('carapace');
          matchedAny = true;
        } else if (obj.name === 'Tortoise_Body_Head' && hasBaked) {
          obj.material = xuanwuMats.body;
          obj.renderOrder = 5;
          attachDepthPass('body');
          matchedAny = true;
        } else if (obj.name === 'Serpent_Coil' && hasBaked) {
          obj.material = xuanwuMats.serpent;
          obj.renderOrder = 6;
          attachDepthPass('serpent');
          matchedAny = true;
        } else if (obj.name === 'Cloud_Throne' && hasBaked) {
          obj.material = xuanwuMats.cloud;
          obj.renderOrder = 1;
          matchedAny = true;
        }
      });
      for (const d of depthMeshes) d.parent.add(d.mesh);
      if (matchedAny) {
        xuanwuMesh.add(model);
      }
    }, undefined, () => {});
  }

  // Delicate 3D Northern Seven Mansions Constellation Arc (北方玄武七宿：斗、牛、女、虚、危、室、壁) arching above Xuanwu
  const constellationPts = [
    [-5.4, 3.15, -0.75], // 斗宿
    [-3.6, 3.93, -0.45], // 牛宿
    [-1.8, 4.31, -0.20], // 女宿
    [ 0.0, 4.49, -0.08], // 虚宿
    [ 1.8, 4.27, -0.22], // 危宿
    [ 3.6, 3.87, -0.48], // 室宿
    [ 5.3, 3.10, -0.78]  // 壁宿
  ];
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(constellationPts.flat(), 3));
  const starPhases = new Float32Array(constellationPts.map((_, i) => i * 1.13));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPixelRatio: { value: isMobile ? 1.25 : 1.8 } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.68 + 0.32 * sin(uTime * 2.1 + aPhase * 2.7);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((245.0 / max(-mv.z, 1.0)) * uPixelRatio * (0.86 + 0.24 * vTwinkle), 5.0, 32.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 12.0) * 1.25;
        float halo = exp(-d * d * 3.0) * 0.55;
        float crossRays = exp(-abs(c.x) * 28.0) * exp(-abs(c.y) * 4.4) * 0.72
                        + exp(-abs(c.y) * 28.0) * exp(-abs(c.x) * 4.4) * 0.72;
        vec3 col = mix(vec3(0.76, 0.93, 1.0), vec3(1.0, 0.96, 0.86), clamp(core * 0.85, 0.0, 1.0));
        float a = (core + halo + crossRays) * vTwinkle * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }
    `
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = 9;
  xuanwuMesh.add(starPoints);

  const lineMat = new THREE.LineBasicMaterial({ color: 0xe2be78, transparent: true, opacity: 0, depthWrite: false });
  const starLine = new THREE.Line(starGeo, lineMat);
  starLine.renderOrder = 8;
  xuanwuMesh.add(starLine);

  const xuanwuHit = new THREE.Mesh(
    new THREE.BoxGeometry(22.0, 10.5, 9.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  xuanwuHit.position.set(XUANWU_POS.x, XUANWU_POS.y + 3.2, XUANWU_POS.z);
  xuanwuHit.userData = { kind: 'xuanwu' };
  xuanwuHit.visible = false;
  root.add(xuanwuHit);
  interactables.push(xuanwuHit);

  let xuanwuBreathPlayed = false, xuanwuReveal = 0, xuanwuHoldClock = 0, xuanwuStrength = 0, xuanwuCondensedVis = 0, xuanwuInspectMix = 0, xuanwuIsReplay = false;
  let lastXuanwuBreathTs = -99, xuanwuClock = 0;

  function playXuanwuBreathCooled(force = false) {
    if (typeof onPlayFoley !== 'function') return;
    if (!force && (xuanwuClock - lastXuanwuBreathTs) < 14.0) return;
    lastXuanwuBreathTs = xuanwuClock;
    onPlayFoley('xuanwu_breath', {});
  }

  function replayXuanwuApparition({ forceReset = true } = {}) {
    ensureXuanwuLoaded();
    xuanwuBreathPlayed = true;
    markUnlocked('xuanwu_summit');
    if (forceReset || xuanwuReveal < 0.70) {
      xuanwuIsReplay = true;
      xuanwuReveal = forceReset ? 0.06 : Math.max(0.06, xuanwuReveal);
      xuanwuHoldClock = 0;
      playXuanwuBreathCooled(forceReset);
    }
  }

  function updateXuanwu(t, dt, gateActive, camera, currentP, summitMix, curFog, inspectKind, { routeP = currentP, dawn = null, reducedMotion = false, lowTier = false, programmaticJump = false } = {}) {
    xuanwuClock = t;
    const isInspecting = inspectKind === 'xuanwu';
    const progressP = isInspecting ? currentP : routeP;
    const dawnSilhouette = dawn && Number.isFinite(dawn.xuanwuSilhouetteMix)
      ? dawn.xuanwuSilhouetteMix
      : THREE.MathUtils.smoothstep(progressP, 0.820, 0.856);
    const dawnXuanwu = dawn ? dawn.xuanwuMix : THREE.MathUtils.smoothstep(progressP, 0.834, 0.902);
    const dawnQuiet = dawn ? dawn.quietSummitMix : THREE.MathUtils.smoothstep(progressP, 0.896, 0.920);
    // Strict demand-driven load: only fetched after user reaches mid-ascent (p >= 0.62) or inspects!
    if ((gateActive && progressP >= 0.62) || isInspecting) ensureXuanwuLoaded();

    // Smooth distance gate (~65m -> 58m from Xuanwu) so misty silhouette renders visibly right after Three Heaven Gates reveal Golden Hall
    const distGate = isInspecting ? 1.0 : THREE.MathUtils.smoothstep(-camera.position.z, 181.0, 188.0);
    const scrollSilhouette = isInspecting ? 1.0 : (dawnSilhouette * distGate);
    const scrollCondense = isInspecting ? 1.0 : (dawnXuanwu * distGate);
    const targetReveal = isInspecting
      ? 1.0
      : THREE.MathUtils.clamp(scrollSilhouette * 0.30 + scrollCondense * 0.70, 0.0, 1.0);

    xuanwuInspectMix = reducedMotion
      ? (isInspecting ? 1.0 : 0.0)
      : THREE.MathUtils.damp(xuanwuInspectMix, isInspecting ? 1.0 : 0.0, 4.0, dt);

    if (!isInspecting && progressP < 0.818) {
      xuanwuBreathPlayed = false;
      xuanwuIsReplay = false;
    }

    const activeDrive = targetReveal > 0.002 || xuanwuIsReplay || isInspecting;
    if (!activeDrive && xuanwuStrength < 0.006 && xuanwuReveal < 0.006) {
      xuanwuReveal = 0.0;
      xuanwuStrength = 0.0;
      xuanwuCondensedVis = 0.0;
      xuanwuHoldClock = 0.0;
      if (xuanwuWasVis) {
        xuanwuWasVis = false;
        xuanwuMesh.visible = false;
        xuanwuHit.visible = false;
        for (const v of xuanwuVeils) v.mesh.visible = false;
      }
      return;
    }
    xuanwuWasVis = true;

    // Continuous scroll-led reveal (never jumps or auto-runs ahead of scroll; rate-limits fast flicks to condense gracefully in place)
    if (xuanwuIsReplay) {
      const replayDur = reducedMotion ? 0.35 : 3.0;
      xuanwuReveal = Math.min(1.0, xuanwuReveal + dt / replayDur);
      if (xuanwuReveal >= 0.98) xuanwuIsReplay = false;
    } else if (reducedMotion) {
      xuanwuReveal = targetReveal;
    } else if (targetReveal > xuanwuReveal) {
      const damped = THREE.MathUtils.damp(xuanwuReveal, targetReveal, 2.2, dt);
      xuanwuReveal = Math.min(targetReveal, Math.min(damped, xuanwuReveal + dt / 2.6));
    } else {
      xuanwuReveal = THREE.MathUtils.damp(xuanwuReveal, targetReveal, 3.2, dt);
    }

    if (xuanwuReveal >= 0.96 && (isInspecting || scrollCondense >= 0.85)) {
      xuanwuHoldClock += dt;
    } else if (!isInspecting && targetReveal < 0.25) {
      xuanwuHoldClock = 0.0;
    }

    const breath = reducedMotion ? 0.96 : (0.94 + 0.06 * Math.sin(t * 0.45));
    const holdPhase = isInspecting
      ? 0.96 + (reducedMotion ? 0.0 : 0.03 * Math.sin(t * 0.45))
      : (xuanwuHoldClock < 5.5
        ? 0.92 * breath
        : THREE.MathUtils.lerp(0.92, 0.88, THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.5, 0, 1)) * breath);
    // Pure zero-floor presence ramp: lets shader's own silWave render a visible misty silhouette right after Golden Hall,
    // then condenses smoothly from vapor into solid bronze monument without double-crushing early silhouette alpha!
    const silLift = scrollSilhouette > 0.0 ? Math.pow(scrollSilhouette, 0.55) : 0.0;
    const scrollPresence = isInspecting
      ? 1.0
      : THREE.MathUtils.clamp(silLift * 0.58 + scrollCondense * 0.42, 0.0, 1.0);
    const revealPresence = isInspecting
      ? Math.max(0.25, THREE.MathUtils.smoothstep(xuanwuReveal, 0.0, 0.35))
      : 1.0;
    const targetStr = holdPhase * scrollPresence * revealPresence;
    xuanwuStrength = reducedMotion
      ? targetStr
      : THREE.MathUtils.damp(xuanwuStrength, targetStr, isInspecting ? 3.2 : 2.6, dt);
    xuanwuCondensedVis = xuanwuStrength * THREE.MathUtils.smoothstep(xuanwuReveal, 0.12, 0.72);

    // Fire sub-harmonic breath ONCE only after Xuanwu visibly condenses (never on distant mist silhouette or programmatic jump!)
    if (!xuanwuBreathPlayed && scrollCondense >= 0.24 && (programmaticJump || xuanwuCondensedVis >= 0.32)) {
      xuanwuBreathPlayed = true;
      if (!programmaticJump) playXuanwuBreathCooled(false);
    }
    if (xuanwuReveal >= 0.68 && xuanwuCondensedVis >= 0.45) markUnlocked('xuanwu_summit');

    const animT = reducedMotion ? 0.0 : t;
    if (!xuanwuMatList) xuanwuMatList = [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)];
    for (const m of xuanwuMatList) {
      m.uniforms.uTime.value = animT;
      m.uniforms.uReveal.value = xuanwuReveal;
      m.uniforms.uStrength.value = xuanwuStrength;
      m.uniforms.uInspectMix.value = xuanwuInspectMix;
      if (curFog) m.uniforms.uFogColor.value.copy(curFog);
    }

    const veilVis = lowTier ? 0.0 : (THREE.MathUtils.smoothstep(summitMix, 0.24, 0.78) * Math.max(xuanwuStrength, 0.12 * scrollSilhouette));
    const showVeils = veilVis > 0.008;
    for (const v of xuanwuVeils) {
      v.mesh.visible = showVeils;
      if (showVeils) {
        v.mat.uniforms.uTime.value = animT;
        v.mat.uniforms.uOpacity.value = v.baseOp * veilVis * (1.0 - xuanwuInspectMix * 0.72);
        if (curFog) v.mat.uniforms.uFogColor.value.copy(curFog);
        v.mesh.position.x = v.baseX + (reducedMotion ? 0.0 : Math.sin(t * 0.18 + v.seed) * v.driftAmp);
      }
    }

    // Northern Seven Stars: light up EARLY & BRIGHT above Xuanwu's misty silhouette in cool twilight (82.6%->85.8%)
    // so they gather luminous frost-gold starlight right before detaching the falling star!
    const starCharge = dawn && Number.isFinite(dawn.starChargeMix)
      ? dawn.starChargeMix
      : THREE.MathUtils.smoothstep(progressP, 0.826, 0.858);
    const starGate = isInspecting ? 1.0 : Math.max(starCharge * distGate, THREE.MathUtils.lerp(0.55, 1.0, dawnQuiet) * THREE.MathUtils.smoothstep(xuanwuReveal, 0.52, 1.0));
    const starOp = Math.max(starCharge * distGate * 0.92, THREE.MathUtils.smoothstep(xuanwuReveal, 0.52, 1.0) * xuanwuStrength * starGate * 0.78);
    starMat.uniforms.uTime.value = animT;
    starMat.uniforms.uOpacity.value = starOp;
    lineMat.opacity = starOp * 0.34;

    xuanwuMesh.position.y = XUANWU_POS.y + (reducedMotion ? 0.0 : Math.sin(t * 0.38) * 0.18);
    xuanwuMesh.rotation.y = reducedMotion ? 0.0 : Math.sin(t * 0.20) * 0.04;

    const vis = (xuanwuStrength > 0.006 && xuanwuReveal > 0.006) || starOp > 0.01;
    xuanwuMesh.visible = vis;
    xuanwuHit.visible = vis && (isInspecting || xuanwuCondensedVis >= 0.32);
  }

  function update({ t, dt, gateActive, camera, raycaster, mouseNdc, currentP, routeP = currentP, summitMix, dawn = null, reducedMotion = false, lowTier = false, programmaticJump = false, curFog, inspectKind = null }) {
    if (isDisposed) return;
    updateMasterVignette(t, dt, gateActive, camera, curFog, inspectKind);
    updateArchPortalTaiji({ t, dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, gateActive, currentP, camera, curFog, inspectKind);
    updateXuanwu(t, dt, gateActive, camera, currentP, summitMix, curFog, inspectKind, { routeP, dawn, reducedMotion, lowTier, programmaticJump });
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    disposeObjectTree(root);
    for (const m of Object.values(masterMaterials)) m.dispose?.();
    feishuSys.dispose();
    for (const m of [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)]) m.dispose?.();
    for (const v of xuanwuVeils) v.mat?.dispose?.();
    starGeo.dispose();
    starMat.dispose();
    lineMat.dispose();
  }

  return {
    root, masterVignette, masterHit, MASTER_POS,
    feishuGroup, feishuFlock, feishuHit, FEISHU_PERCH_POS,
    xuanwuMesh, xuanwuHit, XUANWU_POS, starPoints,
    getXuanwuVisibility: () => xuanwuCondensedVis,
    getXuanwuSilhouetteStrength: () => xuanwuStrength,
    ensureAct1Loaded: () => ensureMasterLoaded(),
    triggerTaijiMasterPulse, triggerTaijiCloudPulse, triggerFeishuGlide, replayXuanwuApparition,
    getUnlockedWonders: () => Array.from(unlocked),
    update,
    dispose
  };
}
