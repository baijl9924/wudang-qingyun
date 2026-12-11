import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TERRACE3_Y, TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=8';
import {
  createFeishuVelvetMaterial,
  createSongInkCloudMaterial,
  createTaijiQiRibbonMaterial,
  createXuanwuMonumentMaterial,
  createXuanwuMistVeilMaterial
} from './ip-shaders.js?v=9';

/**
 * Sculpted 3D Wudang Cultural Figures & Celestial Apparitions Module
 * (Procedural Python/NumPy SDF Sculpted GLBs + Bespoke GLSL Shaders):
 *   1A. Act 1 Left Cloud-Sea 3D Song-Ink Taiji Grandmaster Sculpture (云深见势 · 武当宗师一招半式)
 *   1B. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门内：张三丰太极拨云手)
 *   2.  Act 3 Nanyan Trio of Sculpted 3D Red-and-White Flying Squirrels (南岩三蝠掠云 · 武当萌宠IP)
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
  const gltfLoader = loadMgr ? new GLTFLoader(loadMgr) : new GLTFLoader();
  // Non-blocking demand-driven loader for Act 3/4 GLBs (zero eager cold-start bandwidth!)
  const deferredGltfLoader = new GLTFLoader();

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

  gltfLoader.load('./models/wudang_taiji_master.glb', (gltf) => {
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
    masterPulse = 1.0;
    markUnlocked('taiji_cloud');
  }

  function updateMasterVignette(t, dt, camera, curFog, inspectKind) {
    const inAct1View = camera.position.z > -44.0 && camera.position.z < 12.0;
    const isInspecting = inspectKind === 'taiji_master';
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

    for (const m of Object.values(masterMaterials)) {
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

  function triggerTaijiCloudPulse() {
    taijiPulseBoost = 1.0;
    markUnlocked('taiji_cloud');
    if (typeof onPlayFoley === 'function') onPlayFoley('silk_wind', { pan: 0, intensity: 0.72 });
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
            if (moveDist > 0.028 && t - lastSilkSwishTs > 0.95 && typeof onPlayFoley === 'function') {
              lastSilkSwishTs = t;
              onPlayFoley('silk_wind', { pan: (hit.uv.x - 0.5) * 1.1, intensity: Math.min(1.0, 0.35 + moveDist * 4.2) });
            }
            if (taijiSwipeAccum > 0.24) markUnlocked('taiji_cloud');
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
     2. ACT 3 NANYAN DYNAMIC FLYING SQUIRREL ECOSYSTEM (南岩小飞鼠 · 灵蝠掠云)
        4-slot ecological state machine (HIDDEN_REST / CLIFF_PERCH / LEAP_LAUNCH /
        THERMAL_GLIDE / CLOUD_DIVE), 6 varied randomized trajectories (including
        low cross-pool mirror skim!), smooth GPU aerodynamics & clean depthWrite.
     ========================================================================== */
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuFlock';
  root.add(feishuRoot);

  function createFeishuDetailMats() {
    const eye = new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false,
      roughness: 0.04, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 0.42
    });
    const catchlight = new THREE.MeshBasicMaterial({ color: 0xfffcf5, transparent: true, opacity: 0.0, depthWrite: false, fog: true });
    const nose = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false, roughness: 0.34, metalness: 0.0 });
    const cord = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false, roughness: 0.56, metalness: 0.04 });
    const robe = new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false,
      roughness: 0.54, metalness: 0.04, sheen: 0.72, sheenRoughness: 0.44, sheenColor: new THREE.Color(0xc8def4)
    });
    const gold = new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false,
      roughness: 0.20, metalness: 0.88, emissive: new THREE.Color(0x4a320c), emissiveIntensity: 0.30
    });
    return { eye, catchlight, nose, cord, robe, gold, all: [eye, catchlight, nose, cord, robe, gold] };
  }

  const TRAIL_SEGS = 22;
  function createGliderTrail() {
    const pos = new Float32Array((TRAIL_SEGS + 1) * 6);
    const uvs = new Float32Array((TRAIL_SEGS + 1) * 4);
    const idx = [];
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      const u = i / TRAIL_SEGS;
      uvs[i * 4] = u; uvs[i * 4 + 1] = 0; uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
      if (i < TRAIL_SEGS) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0.42 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; uniform float uTime; varying vec2 vUv;
        void main() {
          float across = sin(vUv.y * 3.14159);
          float along = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.22, 1.0, vUv.x));
          float a = across * across * along * uOpacity * 0.46;
          if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.88, 0.92, 0.96), vec3(0.98, 0.90, 0.74), 1.0 - vUv.x), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    feishuRoot.add(mesh);
    return { mesh, geo, mat };
  }

  // 6 Collision-Proof Aerodynamic Flight Routes across Nanyan Chasm & Open Mirror Pool Bays
  // Strictly clears Dragon Shrine (x>-8.8, z in [-149,-140.5]), Left Parapet (x=-5.5, y<+2.4),
  // Right Cinnabar Wall (x=+5.76), Stairway 2 (z>-122), and 一天门 (z<-158).
  const FEISHU_ROUTE_TEMPLATES = [
    // 0: Hero showcase chasm dive & buoyant flare North -> South (frames cleanly in inspectFeishu!)
    { speedBase: 0.096, crossPool: false, points: [
      [-26.0, TERRACE3_Y + 7.4, -165.0], [-14.2, TERRACE3_Y + 4.6, -151.0],
      [-9.4,  TERRACE3_Y + 3.05, -136.5], [-12.2, TERRACE3_Y + 3.65, -125.0], [-26.5, TERRACE3_Y + 2.0, -110.5]
    ] },
    // 1: Graceful S-curve canyon soar South -> North (strictly outside Dragon Shrine!)
    { speedBase: 0.090, crossPool: false, points: [
      [-24.5, TERRACE3_Y + 6.6, -110.5], [-13.2, TERRACE3_Y + 4.1, -124.2],
      [-10.2, TERRACE3_Y + 3.35, -135.5], [-13.4, TERRACE3_Y + 4.6, -150.5], [-27.8, TERRACE3_Y + 3.4, -167.5]
    ] },
    // 2: Low chasm skim & joyful upward thermal pull-up
    { speedBase: 0.104, crossPool: false, points: [
      [-26.5, TERRACE3_Y + 5.8, -159.5], [-15.0, TERRACE3_Y + 3.25, -148.8],
      [-9.8,  TERRACE3_Y + 2.35, -134.8], [-12.6, TERRACE3_Y + 3.55, -124.2], [-25.5, TERRACE3_Y + 1.9, -112.0]
    ] },
    // 3: Signature Cross-Pool Mirror Skim (South Open Bay z=-126..-138, >10m south of Dragon Shrine!)
    { speedBase: 0.110, crossPool: true, points: [
      [-21.5, TERRACE3_Y + 5.8, -138.2], [-8.8,  TERRACE3_Y + 3.95, -135.8],
      [ 1.2,  TERRACE3_Y + 2.95, -131.8], [-6.8,  TERRACE3_Y + 3.75, -126.2], [-22.0, TERRACE3_Y + 2.6, -116.8]
    ] },
    // 4: High upper-ridge updraft figure-soar
    { speedBase: 0.084, crossPool: false, points: [
      [-24.0, TERRACE3_Y + 8.2, -115.0], [-14.0, TERRACE3_Y + 6.3, -129.0],
      [-10.6, TERRACE3_Y + 5.6, -142.5], [-16.0, TERRACE3_Y + 6.5, -155.0], [-28.5, TERRACE3_Y + 4.9, -168.0]
    ] },
    // 5: North Open-Bay Mirror Arc (strictly north of Dragon Shrine z=-150..-157, clears lanterns & 一天门!)
    { speedBase: 0.102, crossPool: true, points: [
      [-22.0, TERRACE3_Y + 6.4, -156.8], [-9.2,  TERRACE3_Y + 4.45, -154.0],
      [ 0.9,  TERRACE3_Y + 3.65, -151.6], [-9.5,  TERRACE3_Y + 4.55, -149.2], [-24.0, TERRACE3_Y + 3.2, -138.5]
    ] }
  ];

  // Smooth 3D obstacle-clearance projection so random perturbations NEVER clip shrine, parapet, wall, or gates!
  function enforceNanyanClearance(v, isCrossPool = false) {
    if (v.x > 2.4) v.x = 2.4;
    if ((v.z > -122.5 || v.z < -158.0) && v.x > -9.0) v.x = -9.0;
    // Smoothly avoid Dragon-Head Incense 3D Shrine & balcony (x in [-7.6..-3.5], z in [-148.8..-140.5])
    if (v.z > -150.0 && v.z < -139.2 && v.x > -9.2) {
      const zIn = THREE.MathUtils.smoothstep(v.z, -150.0, -148.4) * (1.0 - THREE.MathUtils.smoothstep(v.z, -140.8, -139.2));
      if (isCrossPool && v.y >= TERRACE3_Y + 5.2) v.y = Math.max(v.y, TERRACE3_Y + 5.6);
      else v.x = Math.min(v.x, THREE.MathUtils.lerp(v.x, -9.2, zIn));
    }
    if (v.x > -7.8) v.y = Math.max(v.y, TERRACE3_Y + 2.75);
    v.y = Math.max(v.y, TERRACE3_Y + 1.55);
    return v;
  }

  function buildPerturbedCurve(routeIdx) {
    const tpl = FEISHU_ROUTE_TEMPLATES[routeIdx % FEISHU_ROUTE_TEMPLATES.length];
    const pts = tpl.points.map(([x, y, z], i) => {
      const s = (routeIdx === 0 && i === 2) ? 0.35 : 1.0;
      const jxy = tpl.crossPool ? 0.8 : 1.7;
      return enforceNanyanClearance(new THREE.Vector3(
        x + (Math.random() - 0.5) * jxy * s,
        y + (Math.random() - 0.5) * 0.85 * s,
        z + (Math.random() - 0.5) * jxy * s
      ), tpl.crossPool);
    });
    return { curve: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), tpl };
  }

  function assignFeishuFlight(entry, { forceRoute = null, startU = 0.0 } = {}) {
    let rIdx = forceRoute;
    if (rIdx === null) {
      const busy = new Set(feishuFlock.filter((o) => o !== entry && o.state !== 'HIDDEN_REST').map((o) => o.routeIdx));
      const pool = (Math.random() < 0.36 ? [3, 5] : [0, 1, 2, 4]).filter((r) => !busy.has(r));
      const fallback = [0, 1, 2, 3, 4, 5].filter((r) => !busy.has(r));
      const choices = pool.length ? pool : (fallback.length ? fallback : [0, 1, 2, 4]);
      rIdx = choices[Math.floor(Math.random() * choices.length)];
    }
    const { curve, tpl } = buildPerturbedCurve(rIdx);
    Object.assign(entry, {
      curve, tpl, routeIdx: rIdx,
      scale: 0.86 + Math.random() * 0.28,
      speed: tpl.speedBase * (0.90 + Math.random() * 0.22),
      u: startU, state: 'THERMAL_GLIDE',
      curBank: 0, curLift: 0, curSpeedBias: 0, curPitchOffset: 0,
      initialized: false, nearPassSfxPlayed: false
    });
    entry.sepOffset.set(0, 0, 0);
  }

  const FEISHU_POOL_SIZE = 4;
  const feishuFlock = Array.from({ length: FEISHU_POOL_SIZE }, (_, idx) => {
    const grp = new THREE.Group();
    grp.name = `NanyanFeishuGlider_${idx + 1}`;
    const modelSlot = new THREE.Group();
    grp.add(modelSlot);
    const furMats = [0, 1, 2].map((pk) => createFeishuVelvetMaterial({ partKind: pk, phaseOffset: idx * 1.95, fogColor: fogAct1 }));
    const detailMats = createFeishuDetailMats();
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.65, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { kind: 'feishu' };
    grp.add(hit);
    interactables.push(hit);
    feishuRoot.add(grp);

    const trail = createGliderTrail();
    const initRoute = [0, 3, 1, 4][idx % 4];
    const { curve, tpl } = buildPerturbedCurve(initRoute);
    const startU = [0.24, 0.56, 0.0, 0.0][idx];
    const startPt = curve.getPoint(startU);
    const history = Array.from({ length: TRAIL_SEGS + 1 }, () => startPt.clone());

    const entry = {
      idx, curve, tpl, routeIdx: initRoute, grp, modelSlot, furMats, detailMats, hit, trail, history,
      scale: idx === 0 ? 1.08 : (0.88 + idx * 0.06),
      speed: tpl.speedBase, u: startU,
      state: idx < 2 ? 'THERMAL_GLIDE' : 'HIDDEN_REST',
      timer: idx === 2 ? 0.9 : 2.6,
      curBank: 0, curLift: 0, curSpeedBias: 0, curPitchOffset: 0,
      curPos: startPt.clone(), nextPos: startPt.clone(), sepOffset: new THREE.Vector3(),
      initialized: false, nearPassSfxPlayed: false
    };
    modelSlot.scale.setScalar(entry.scale);
    return entry;
  });

  let feishuLoadStarted = false;
  function ensureFeishuLoaded() {
    if (feishuLoadStarted || isDisposed) return;
    feishuLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_feishu.glb', (gltf) => {
      if (!gltf || !gltf.scene) return;
      if (isDisposed) { disposeObjectTree(gltf.scene); return; }
      let hasBody = false;
      gltf.scene.traverse((o) => { if (o.isMesh && o.name === 'Body_Plush' && o.geometry?.attributes?.color) hasBody = true; });
      if (!hasBody) return;
      feishuFlock.forEach((entry) => {
        const clone = gltf.scene.clone(true);
        const detailMap = {
          Eyes_Obsidian: entry.detailMats.eye, Eye_Catchlights: entry.detailMats.catchlight,
          Nose_And_Whiskers: entry.detailMats.nose, Daoist_Robe: entry.detailMats.robe,
          Wudang_Charm_Cord: entry.detailMats.cord, Wudang_Charm_Gold: entry.detailMats.gold
        };
        clone.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
          if (hasBaked && obj.name === 'Body_Plush') { obj.material = entry.furMats[0]; obj.renderOrder = 2; }
          else if (hasBaked && (obj.name === 'Wing_Patagium_L' || obj.name === 'Wing_Patagium_R')) { obj.material = entry.furMats[1]; obj.renderOrder = 2; }
          else if (hasBaked && obj.name === 'Tail_Plume') { obj.material = entry.furMats[2]; obj.renderOrder = 2; }
          else if (detailMap[obj.name]) { obj.material = detailMap[obj.name]; obj.renderOrder = 3; }
        });
        entry.modelSlot.add(clone);
      });
    }, undefined, () => {});
  }

  const feishuGroup = feishuFlock[0].grp;
  const feishuHit = feishuFlock[0].hit;
  const FEISHU_PERCH_POS = new THREE.Vector3(-9.4, TERRACE3_Y + 3.10, -136.5);

  let feishuSwoopBoost = 0;
  let feishuInspectMix = 0;
  let feishuAppear = 0;
  const _fPos = new THREE.Vector3(), _fPrev = new THREE.Vector3(), _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3(), _fTanPrev = new THREE.Vector3(), _fSide = new THREE.Vector3(), _fUp = new THREE.Vector3(0, 1, 0);

  function triggerFeishuGlide() {
    ensureFeishuLoaded();
    markUnlocked('feishu_nanyan');
    feishuSwoopBoost = 0.55;
    // Dynamically wake 2-3 varied gliders on non-overlapping lanes (hero chasm + cross-pool skim)
    assignFeishuFlight(feishuFlock[0], { forceRoute: 0, startU: 0.24 });
    feishuFlock[0].scale = 1.08;
    if (feishuFlock[1].state === 'HIDDEN_REST') {
      assignFeishuFlight(feishuFlock[1], { forceRoute: Math.random() < 0.65 ? 3 : 5, startU: 0.08 });
    }
    if (feishuFlock[2].state === 'HIDDEN_REST') {
      assignFeishuFlight(feishuFlock[2], { forceRoute: 1, startU: 0.02 });
    }
  }

  function updateFeishu(t, dt, gateActive, currentP, camera, curFog, inspectKind) {
    const isInspecting = inspectKind === 'feishu';
    // Strict demand-driven load: NEVER loads on Hero landing or Act 1!
    if ((gateActive && currentP >= 0.42) || isInspecting) ensureFeishuLoaded();

    const approach = THREE.MathUtils.smoothstep(-camera.position.z, 76.0, 112.0);
    const depart = 1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 162.0, 180.0);
    const targetAppear = isInspecting ? 1.0 : approach * depart;
    feishuAppear = THREE.MathUtils.damp(feishuAppear, targetAppear, 3.0, dt);

    const vis = feishuAppear > 0.015;
    feishuRoot.visible = vis;
    if (!vis) {
      feishuFlock.forEach((f) => { f.initialized = false; });
      return;
    }

    feishuInspectMix = THREE.MathUtils.damp(feishuInspectMix, isInspecting ? 1.0 : 0.0, 4.2, dt);
    feishuSwoopBoost = Math.max(0, feishuSwoopBoost - dt * 0.22);
    const speedMul = (1.0 + feishuSwoopBoost * 0.45) * THREE.MathUtils.lerp(1.0, 0.72, feishuInspectMix);

    // Pass 1: advance physics-driven glide position & compute natural slope/curvature aerodynamics
    const activeGliders = [];
    feishuFlock.forEach((f, idx) => {
      f._op = 0.0;
      f._showTrail = false;

      if (f.state === 'HIDDEN_REST') {
        f.timer -= dt;
        if (f.timer <= 0) {
          assignFeishuFlight(f, { forceRoute: isInspecting && idx === 0 ? 0 : null, startU: 0.0 });
        }
        return;
      }

      const uNow = THREE.MathUtils.clamp(f.u, 0.015, 0.985);
      f.curve.getPoint(uNow, _fPos);
      f.curve.getPoint(Math.max(0.0, uNow - 0.022), _fPrev);
      f.curve.getPoint(Math.min(1.0, uNow + 0.022), _fNext);

      _fTanPrev.subVectors(_fPos, _fPrev).normalize();
      _fTan.subVectors(_fNext, _fPos).normalize();

      // Gravity energy exchange: accelerate smoothly on dives, flare buoyantly on climbs!
      const slope = THREE.MathUtils.clamp(_fTan.y, -0.45, 0.45);
      const energyMul = THREE.MathUtils.clamp(1.0 - slope * 0.78, 0.74, 1.34);
      f.u += dt * f.speed * speedMul * energyMul;

      if (f.u >= 1.0) {
        f.initialized = false;
        if (isInspecting && idx === 0) {
          assignFeishuFlight(f, { forceRoute: 0, startU: 0.04 });
          f.scale = 1.08;
        } else {
          f.state = 'HIDDEN_REST';
          f.timer = idx === 0 ? (0.8 + Math.random() * 1.1) : (1.6 + Math.random() * 2.4);
        }
        return;
      }

      const edgeIn = THREE.MathUtils.smoothstep(f.u, 0.0, 0.14);
      const edgeOut = 1.0 - THREE.MathUtils.smoothstep(f.u, 0.86, 1.0);
      f._op = feishuAppear * edgeIn * edgeOut;
      f._showTrail = true;

      // Living buoyant thermal bobbing (organic lift on updrafts, never flat rail motion)
      const uClamped = THREE.MathUtils.clamp(f.u, 0.0, 0.985);
      f.curve.getPoint(uClamped, _fPos);
      f.curve.getPoint(Math.min(1.0, uClamped + 0.018), _fNext);
      const bobY = Math.sin(t * 2.4 + idx * 1.7) * 0.14 + Math.cos(t * 1.3 + idx * 2.3) * 0.08;
      _fPos.y += bobY;
      _fNext.y += bobY;
      enforceNanyanClearance(_fPos, f.tpl.crossPool);

      // True curvature-driven aerodynamic banking (leans INTO every turn + subtle living wing-rock)
      const turnY = _fTanPrev.x * _fTan.z - _fTanPrev.z * _fTan.x;
      const targetBank = THREE.MathUtils.clamp(
        turnY * 3.8 + Math.sin(t * 1.9 + idx * 2.1) * 0.09,
        -0.58,
        0.58
      );
      f.curBank = THREE.MathUtils.damp(f.curBank, targetBank, 5.5, dt);
      f.curLift = THREE.MathUtils.damp(f.curLift, THREE.MathUtils.clamp(slope * 2.2, -0.5, 1.0), 5.0, dt);
      f.curSpeedBias = THREE.MathUtils.damp(f.curSpeedBias, THREE.MathUtils.clamp(-slope * 1.8, -0.4, 0.7), 5.0, dt);
      f.curPitchOffset = THREE.MathUtils.damp(
        f.curPitchOffset,
        THREE.MathUtils.clamp(slope * 0.32 + Math.sin(t * 2.4 + idx) * 0.055, -0.22, 0.26),
        5.5,
        dt
      );

      f.curPos.copy(_fPos);
      f.nextPos.copy(_fNext);
      activeGliders.push(f);
    });

    // Pass 2: soft pairwise separation so two gliders NEVER clip through each other!
    const MIN_SEP = 3.8;
    for (let i = 0; i < activeGliders.length; i++) {
      for (let j = i + 1; j < activeGliders.length; j++) {
        const a = activeGliders[i], b = activeGliders[j];
        const dx = a.curPos.x - b.curPos.x, dy = a.curPos.y - b.curPos.y, dz = a.curPos.z - b.curPos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > 0.001 && d < MIN_SEP) {
          const push = (MIN_SEP - d) * 0.68, nx = dx / d, ny = dy / d, nz = dz / d;
          a.sepOffset.x = THREE.MathUtils.damp(a.sepOffset.x, nx * push, 11.0, dt);
          a.sepOffset.y = THREE.MathUtils.damp(a.sepOffset.y, ny * push + 0.55, 11.0, dt);
          a.sepOffset.z = THREE.MathUtils.damp(a.sepOffset.z, nz * push * 0.6, 11.0, dt);
          b.sepOffset.x = THREE.MathUtils.damp(b.sepOffset.x, -nx * push, 11.0, dt);
          b.sepOffset.y = THREE.MathUtils.damp(b.sepOffset.y, -ny * push - 0.35, 11.0, dt);
          b.sepOffset.z = THREE.MathUtils.damp(b.sepOffset.z, -nz * push * 0.6, 11.0, dt);
        }
      }
    }

    // Pass 3: apply final obstacle-clamped transforms, shader uniforms & banked cloud-wake trails
    feishuFlock.forEach((f, idx) => {
      const gliderOp = f._op || 0.0;
      const gVis = gliderOp > 0.015;
      f.grp.visible = gVis;
      f.trail.mesh.visible = gVis && f._showTrail;
      if (!gVis) return;

      f.sepOffset.multiplyScalar(Math.exp(-dt * 2.5));
      _fPos.copy(f.curPos).add(f.sepOffset);
      enforceNanyanClearance(_fPos, f.tpl.crossPool);
      _fNext.copy(f.nextPos).add(f.sepOffset);

      f.grp.position.copy(_fPos);
      f.grp.lookAt(_fNext);
      f.grp.rotateZ(f.curBank);

      // Expressive subtle whole-body flare pitch & curious peek into turns (moves body+eyes+nose together!)
      f.modelSlot.rotation.x = -f.curPitchOffset;
      f.modelSlot.rotation.y = THREE.MathUtils.clamp(-f.curBank * 0.24 + Math.sin(t * 1.45 + idx * 1.8) * 0.07, -0.22, 0.22);

      // Trigger soft stereo silk-wind whoosh when a glider skims near camera!
      if (!f.nearPassSfxPlayed && f.u > 0.30 && f.u < 0.70 && typeof onPlayFoley === 'function') {
        const dCam = _fPos.distanceTo(camera.position);
        if (dCam < 15.5) {
          f.nearPassSfxPlayed = true;
          onPlayFoley('feishu_whoosh', {
            pan: THREE.MathUtils.clamp((_fPos.x - camera.position.x) * 0.08, -0.65, 0.65),
            intensity: THREE.MathUtils.clamp(1.0 - dCam / 17.0, 0.30, 0.76)
          });
        }
      }

      f.modelSlot.scale.setScalar(f.scale * THREE.MathUtils.lerp(1.0, 1.14, feishuInspectMix * (idx === 0 ? 1.0 : 0.35)));
      // Solid depthWrite across all visible flight distances prevents internal back-face self-clipping!
      const solidDepth = gliderOp > 0.12;
      for (const fm of f.furMats) {
        fm.uniforms.uTime.value = t;
        fm.uniforms.uBank.value = f.curBank;
        fm.uniforms.uPerch.value = 0.0;
        fm.uniforms.uLift.value = f.curLift;
        fm.uniforms.uSpeed.value = f.curSpeedBias;
        fm.uniforms.uInspectMix.value = idx === 0 ? feishuInspectMix : feishuInspectMix * 0.55;
        fm.uniforms.uOpacity.value = gliderOp;
        fm.depthWrite = solidDepth;
        if (curFog) fm.uniforms.uFogColor.value.copy(curFog);
      }
      for (const dm of f.detailMats.all) {
        dm.opacity = gliderOp;
        dm.depthWrite = solidDepth;
      }

      if (!f._showTrail) return;
      f.trail.mat.uniforms.uTime.value = t;
      f.trail.mat.uniforms.uOpacity.value = (0.34 + feishuSwoopBoost * 0.32) * gliderOp;

      const curPos = f.grp.position;
      const uClamped = THREE.MathUtils.clamp(f.u, 0.0, 0.985);
      if (!f.initialized) {
        for (let i = 0; i <= TRAIL_SEGS; i++) {
          f.curve.getPoint(Math.max(0.0, uClamped - i * 0.0032), f.history[i]);
        }
        f.history[0].copy(curPos);
        f.initialized = true;
      } else {
        for (let i = TRAIL_SEGS; i > 0; i--) f.history[i].copy(f.history[i - 1]);
        f.history[0].copy(curPos);
      }

      const cosB = Math.cos(f.curBank), sinB = Math.sin(f.curBank);
      const posArr = f.trail.geo.attributes.position.array;
      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const cur = f.history[i];
        const prev = f.history[Math.max(0, i - 1)];
        const next = f.history[Math.min(TRAIL_SEGS, i + 1)];
        _fTan.subVectors(prev, next);
        if (_fTan.lengthSq() < 1e-6) _fTan.set(0, 0, -1);
        _fTan.normalize();
        _fSide.crossVectors(_fTan, _fUp).normalize();
        const halfW = (0.16 + (i / TRAIL_SEGS) * 0.22) * f.scale;
        const sx = _fSide.x * cosB * halfW;
        const sy = sinB * halfW * 0.72;
        const sz = _fSide.z * cosB * halfW;
        const pIdx = i * 6;
        posArr[pIdx + 0] = cur.x - sx;
        posArr[pIdx + 1] = cur.y - sy;
        posArr[pIdx + 2] = cur.z - sz;
        posArr[pIdx + 3] = cur.x + sx;
        posArr[pIdx + 4] = cur.y + sy;
        posArr[pIdx + 5] = cur.z + sz;
      }
      f.trail.geo.attributes.position.needsUpdate = true;
    });
  }

  /* ==========================================================================
     3. ACT 4 TIANZHU 1612M CLIMAX ETHEREAL 3D XUANWU CLOUD-MIRAGE
        Half-submerged in rolling 1612m sunrise clouds behind the Golden Hall
        ('云深半藏 · 若隐若现 · 水火既济') + Northern Seven Mansions (玄武七宿).
     ========================================================================== */
  const XUANWU_POS = new THREE.Vector3(0.0, TERRACE4_Y + 8.95, -241.0);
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

  // Single low cloud-throne mist veil cradling Xuanwu's base (leaving carapace, head & serpent 100% crisp!)
  const mistVeilSpecs = [
    // [lx, ly, lz, w, h, baseOp, seed, driftAmp]
    [0.0, -0.35, 2.20, 15.5, 2.8, 0.28, 0.4, 0.55]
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
    deferredGltfLoader.load('./models/wudang_xuanwu.glb', (gltf) => {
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
    [-5.4, 3.80, -0.75], // 斗宿
    [-3.6, 4.58, -0.45], // 牛宿
    [-1.8, 4.96, -0.20], // 女宿
    [ 0.0, 5.14, -0.08], // 虚宿
    [ 1.8, 4.92, -0.22], // 危宿
    [ 3.6, 4.52, -0.48], // 室宿
    [ 5.3, 3.75, -0.78]  // 壁宿
  ];
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(constellationPts.flat(), 3));
  const starPhases = new Float32Array(constellationPts.map((_, i) => i * 1.13));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPixelRatio: { value: isMobile ? 1.2 : 1.8 } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase * 2.7);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((135.0 / max(-mv.z, 1.0)) * uPixelRatio * (0.85 + 0.25 * vTwinkle), 3.0, 26.0);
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
        float core = exp(-d * d * 8.5);
        float halo = exp(-d * d * 2.6) * 0.45;
        float crossRays = exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 5.0) * 0.45
                        + exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 5.0) * 0.45;
        float a = (core + halo + crossRays) * vTwinkle * uOpacity;
        gl_FragColor = vec4(vec3(0.96, 0.84, 0.54), clamp(a, 0.0, 0.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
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

  let xuanwuTriggered = false, xuanwuReveal = 0, xuanwuHoldClock = 0, xuanwuStrength = 0, xuanwuInspectMix = 0;

  function replayXuanwuApparition() {
    ensureXuanwuLoaded();
    xuanwuTriggered = true;
    xuanwuReveal = 0.18;
    xuanwuHoldClock = 0;
    markUnlocked('xuanwu_summit');
    if (typeof onPlayFoley === 'function') onPlayFoley('xuanwu_breath', {});
  }

  function updateXuanwu(t, dt, gateActive, camera, currentP, summitMix, curFog, inspectKind) {
    const isInspecting = inspectKind === 'xuanwu';
    // Strict demand-driven load: only fetched after user reaches mid-ascent (p >= 0.62) or inspects!
    if ((gateActive && currentP >= 0.62) || isInspecting) ensureXuanwuLoaded();
    const inSummitView = camera.position.z < -164.0 && (summitMix > 0.03 || isInspecting);
    xuanwuInspectMix = THREE.MathUtils.damp(xuanwuInspectMix, isInspecting ? 1.0 : 0.0, 4.0, dt);

    if ((currentP >= 0.75 || isInspecting) && !xuanwuTriggered) {
      xuanwuTriggered = true;
      xuanwuHoldClock = 0;
      if (typeof onPlayFoley === 'function') onPlayFoley('xuanwu_breath', {});
    }

    if (inSummitView && xuanwuTriggered) {
      xuanwuReveal = Math.min(1.0, xuanwuReveal + dt / 1.15);
      if (xuanwuReveal >= 0.65) markUnlocked('xuanwu_summit');
      if (xuanwuReveal >= 0.98) xuanwuHoldClock += dt;
      const breath = 0.94 + 0.06 * Math.sin(t * 0.45);
      const holdPhase = isInspecting
        ? 0.96 + 0.03 * Math.sin(t * 0.45)
        : (xuanwuHoldClock < 5.5
          ? 0.92 * breath
          : THREE.MathUtils.lerp(0.92, 0.86, THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.5, 0, 1)) * breath);
      const summitRamp = isInspecting ? 1.0 : THREE.MathUtils.smoothstep(summitMix, 0.04, 0.38);
      const targetStr = holdPhase * summitRamp;
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, targetStr, 4.8, dt);
    } else {
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, 0.0, 4.5, dt);
    }

    for (const m of [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uReveal.value = xuanwuReveal;
      m.uniforms.uStrength.value = xuanwuStrength;
      m.uniforms.uInspectMix.value = xuanwuInspectMix;
      if (curFog) m.uniforms.uFogColor.value.copy(curFog);
    }

    const veilVis = THREE.MathUtils.smoothstep(summitMix, 0.06, 0.42) * Math.max(xuanwuStrength, 0.22 * summitMix);
    for (const v of xuanwuVeils) {
      v.mat.uniforms.uTime.value = t;
      v.mat.uniforms.uOpacity.value = v.baseOp * veilVis * (1.0 - xuanwuInspectMix * 0.72);
      if (curFog) v.mat.uniforms.uFogColor.value.copy(curFog);
      v.mesh.position.x = v.baseX + Math.sin(t * 0.18 + v.seed) * v.driftAmp;
    }

    const starOp = THREE.MathUtils.smoothstep(xuanwuReveal, 0.38, 1.0) * xuanwuStrength * 0.84;
    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uOpacity.value = starOp;
    lineMat.opacity = starOp * 0.30;

    xuanwuMesh.position.y = XUANWU_POS.y + Math.sin(t * 0.38) * 0.18;
    xuanwuMesh.rotation.y = Math.sin(t * 0.20) * 0.04;

    const vis = xuanwuStrength > 0.012;
    xuanwuMesh.visible = vis;
    xuanwuHit.visible = vis;
  }

  function update({ t, dt, gateActive, camera, raycaster, mouseNdc, currentP, summitMix, curFog, inspectKind = null }) {
    if (isDisposed) return;
    updateMasterVignette(t, dt, camera, curFog, inspectKind);
    updateArchPortalTaiji({ t, dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, gateActive, currentP, camera, curFog, inspectKind);
    updateXuanwu(t, dt, gateActive, camera, currentP, summitMix, curFog, inspectKind);
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    disposeObjectTree(root);
    for (const m of Object.values(masterMaterials)) m.dispose?.();
    for (const f of feishuFlock) {
      for (const fm of f.furMats) fm.dispose?.();
      for (const dm of f.detailMats.all) dm.dispose?.();
      f.trail.geo?.dispose?.();
      f.trail.mat?.dispose?.();
    }
    for (const m of [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)]) m.dispose?.();
    for (const v of xuanwuVeils) v.mat?.dispose?.();
    starGeo.dispose();
    starMat.dispose();
    lineMat.dispose();
  }

  return {
    root, masterVignette, masterHit, MASTER_POS,
    feishuGroup, feishuFlock, feishuHit, FEISHU_PERCH_POS,
    xuanwuMesh, xuanwuHit, XUANWU_POS,
    triggerTaijiMasterPulse, triggerTaijiCloudPulse, triggerFeishuGlide, replayXuanwuApparition,
    getUnlockedWonders: () => Array.from(unlocked),
    update,
    dispose
  };
}
