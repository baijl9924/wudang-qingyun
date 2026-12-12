import * as THREE from 'three';
import { TERRACE3_Y } from './scene-data.js?v=11';
import {
  createFeishuSharedAnimUniforms,
  createFeishuVelvetMaterial,
  patchFeishuDetailMaterial
} from './ip-shaders.js?v=11';

/**
 * Act 3 Nanyan Dynamic Flying Squirrel Ecosystem (南岩小飞鼠 · 红白鼯鼠 · 灵鼯掠云)
 * 4-slot 5-state ecological state machine:
 *   CLIFF_PERCH -> LEAP_LAUNCH -> THERMAL_GLIDE -> CLOUD_DIVE -> HIDDEN_REST
 *   + HERO_INSPECT_GREET (center-framed close-up pine-bough perch & wide-winged buoyant hover)
 * All body/wing/tail/robe/charm/eye meshes share one unified GPU articulation field.
 */
export function buildNanyanFeishuEcosystem({
  root, interactables, fogAct1, deferredGltfLoader, isDisposedFn, markUnlocked, onPlayFoley
}) {
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuFlock';
  root.add(feishuRoot);

  // World-space perch right atop the Blender-sculpted NanyanFeishuPinePerch saddle in v7-acts34.js!
  const FEISHU_PERCH_POS = new THREE.Vector3(-7.65, TERRACE3_Y + 2.02, -135.75);
  const FEISHU_PERCH_LOOK = new THREE.Vector3(-4.20, TERRACE3_Y + 2.08, -131.60);

  function createFeishuDetailMats(sharedU) {
    // Keep transparent: true permanently with dynamic depthWrite so mid-flight fades NEVER trigger WebGL shader re-init!
    const eye = patchFeishuDetailMaterial(new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.04, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 0.65
    }), sharedU, 3.5);
    const catchlight = patchFeishuDetailMaterial(new THREE.MeshBasicMaterial({
      color: 0xfffcf5, transparent: true, opacity: 1.0, depthWrite: true, fog: true
    }), sharedU, 3.5);
    // detailKind = 3.25 so Nose_And_Whiskers tracks head yaw/pitch while Daoist_Robe & Charm (3.0) stay locked to torso!
    const nose = patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true, roughness: 0.34, metalness: 0.0
    }), sharedU, 3.25);
    const cord = patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true, roughness: 0.56, metalness: 0.04
    }), sharedU, 3.0);
    const robe = patchFeishuDetailMaterial(new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.52, metalness: 0.04, sheen: 0.76, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xc8def4)
    }), sharedU, 3.0);
    const gold = patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.18, metalness: 0.90, emissive: new THREE.Color(0x4a320c), emissiveIntensity: 0.34
    }), sharedU, 3.0);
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
          float a = across * across * along * uOpacity * 0.44;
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
  const FEISHU_ROUTE_TEMPLATES = [
    // 0: Hero launch from Cliff Pine Perch -> chasm thermal arc -> cloud dive
    { speedBase: 0.092, crossPool: false, points: [
      [-8.3,  TERRACE3_Y + 2.75, -135.2], [-11.4, TERRACE3_Y + 3.85, -129.8],
      [-15.2, TERRACE3_Y + 4.30, -122.5], [-21.0, TERRACE3_Y + 3.15, -115.5], [-27.5, TERRACE3_Y + 1.80, -109.0]
    ] },
    // 1: Graceful S-curve canyon soar South -> North (strictly outside Dragon Shrine!)
    { speedBase: 0.088, crossPool: false, points: [
      [-24.5, TERRACE3_Y + 6.6, -110.5], [-13.4, TERRACE3_Y + 4.2, -124.2],
      [-10.6, TERRACE3_Y + 3.55, -135.5], [-13.6, TERRACE3_Y + 4.6, -150.5], [-27.8, TERRACE3_Y + 3.4, -167.5]
    ] },
    // 2: Low chasm skim & joyful upward thermal pull-up
    { speedBase: 0.100, crossPool: false, points: [
      [-26.5, TERRACE3_Y + 5.8, -159.5], [-15.0, TERRACE3_Y + 3.35, -148.8],
      [-10.4, TERRACE3_Y + 2.65, -134.8], [-12.8, TERRACE3_Y + 3.65, -124.2], [-25.5, TERRACE3_Y + 1.9, -112.0]
    ] },
    // 3: Signature Cross-Pool Mirror Skim (elevated clearance >= +4.35m so glider soars poetically over pool, never upside-down in camera lens!)
    { speedBase: 0.106, crossPool: true, points: [
      [-21.5, TERRACE3_Y + 6.4, -138.2], [-9.2,  TERRACE3_Y + 4.95, -135.6],
      [ 1.0,  TERRACE3_Y + 4.45, -131.6], [-7.8,  TERRACE3_Y + 4.80, -126.2], [-22.0, TERRACE3_Y + 3.2, -116.8]
    ] },
    // 4: High upper-ridge updraft figure-soar
    { speedBase: 0.084, crossPool: false, points: [
      [-24.0, TERRACE3_Y + 8.2, -115.0], [-14.2, TERRACE3_Y + 6.3, -129.0],
      [-11.2, TERRACE3_Y + 5.6, -142.5], [-16.0, TERRACE3_Y + 6.5, -155.0], [-28.5, TERRACE3_Y + 4.9, -168.0]
    ] },
    // 5: North Open-Bay Mirror Arc (strictly north of Dragon Shrine z=-150..-157, clears lanterns & 一天门!)
    { speedBase: 0.098, crossPool: true, points: [
      [-22.0, TERRACE3_Y + 6.8, -156.8], [-9.6,  TERRACE3_Y + 5.10, -154.0],
      [ 0.8,  TERRACE3_Y + 4.55, -151.6], [-9.8,  TERRACE3_Y + 5.15, -149.2], [-24.0, TERRACE3_Y + 3.6, -138.5]
    ] }
  ];

  // Strict 3D obstacle clearance: clears Dragon Shrine, Parapet posts, Lanterns, Cinnabar Wall & Heaven Gate!
  function enforceNanyanClearance(v, isCrossPool = false) {
    if (v.x > 2.3) v.x = 2.3;
    if ((v.z > -122.5 || v.z < -158.0) && v.x > -9.2) v.x = -9.2;
    if (v.z > -150.0 && v.z < -139.2 && v.x > -9.4) {
      const zIn = THREE.MathUtils.smoothstep(v.z, -150.0, -148.4) * (1.0 - THREE.MathUtils.smoothstep(v.z, -140.8, -139.2));
      if (isCrossPool && v.y >= TERRACE3_Y + 5.2) v.y = Math.max(v.y, TERRACE3_Y + 5.6);
      else v.x = Math.min(v.x, THREE.MathUtils.lerp(v.x, -9.4, zIn));
    }
    // Companion post-clearance: stay cleanly chasm-side (x <= -7.5) whenever below +4.35m!
    if (v.y < TERRACE3_Y + 4.35 && v.x > -7.5) {
      if (isCrossPool) v.y = TERRACE3_Y + 4.38;
      else v.x = -7.5;
    }
    v.y = Math.max(v.y, TERRACE3_Y + 1.65);
    return v;
  }

  function buildPerturbedCurve(routeIdx) {
    const tpl = FEISHU_ROUTE_TEMPLATES[routeIdx % FEISHU_ROUTE_TEMPLATES.length];
    const pts = tpl.points.map(([x, y, z], i) => {
      const s = (routeIdx === 0 && i === 0) ? 0.15 : 1.0;
      const jxy = tpl.crossPool ? 0.65 : 1.45;
      return enforceNanyanClearance(new THREE.Vector3(
        x + (Math.random() - 0.5) * jxy * s,
        y + (Math.random() - 0.5) * 0.72 * s,
        z + (Math.random() - 0.5) * jxy * s
      ), tpl.crossPool);
    });
    return { curve: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), tpl };
  }

  function assignFeishuFlight(entry, { forceRoute = null, startU = 0.0 } = {}) {
    let rIdx = forceRoute;
    if (rIdx === null) {
      const busy = new Set(feishuFlock.filter((o) => o !== entry && o.state !== 'HIDDEN_REST').map((o) => o.routeIdx));
      const pool = (Math.random() < 0.36 ? [3, 5] : [1, 2, 4]).filter((r) => !busy.has(r));
      const fallback = [1, 2, 3, 4, 5].filter((r) => !busy.has(r));
      const choices = pool.length ? pool : (fallback.length ? fallback : [1, 2, 4]);
      rIdx = choices[Math.floor(Math.random() * choices.length)];
    }
    const { curve, tpl } = buildPerturbedCurve(rIdx);
    Object.assign(entry, {
      curve, tpl, routeIdx: rIdx,
      scale: entry.idx === 0 ? 1.12 : (0.86 + Math.random() * 0.24),
      speed: tpl.speedBase * (0.92 + Math.random() * 0.18),
      u: startU, state: 'THERMAL_GLIDE',
      initialized: false, nearPassSfxPlayed: false, chirpPlayed: false
    });
    entry.sepOffset.set(0, 0, 0);
  }

  const FEISHU_POOL_SIZE = 4;
  const feishuFlock = Array.from({ length: FEISHU_POOL_SIZE }, (_, idx) => {
    const grp = new THREE.Group();
    grp.name = `NanyanFeishuGlider_${idx + 1}`;
    const modelSlot = new THREE.Group();
    grp.add(modelSlot);
    const animUniforms = createFeishuSharedAnimUniforms(idx * 1.95);
    const furMats = [0, 1, 2].map((pk) => createFeishuVelvetMaterial({
      partKind: pk, phaseOffset: idx * 1.95, fogColor: fogAct1, sharedUniforms: animUniforms
    }));
    const detailMats = createFeishuDetailMats(animUniforms);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.75, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { kind: 'feishu' };
    grp.add(hit);
    interactables.push(hit);
    feishuRoot.add(grp);

    const trail = createGliderTrail();
    const initRoute = [0, 3, 1, 4][idx % 4];
    const { curve, tpl } = buildPerturbedCurve(initRoute);
    const startU = [0.0, 0.42, 0.12, 0.0][idx];
    const startPt = idx === 0 ? FEISHU_PERCH_POS.clone() : curve.getPoint(startU);
    const history = Array.from({ length: TRAIL_SEGS + 1 }, () => startPt.clone());

    const entry = {
      idx, curve, tpl, routeIdx: initRoute, grp, modelSlot, animUniforms, furMats, detailMats, hit, trail, history,
      scale: idx === 0 ? 1.12 : (0.88 + idx * 0.05),
      speed: tpl.speedBase, u: startU,
      state: idx === 0 ? 'CLIFF_PERCH' : (idx < 3 ? 'THERMAL_GLIDE' : 'HIDDEN_REST'),
      timer: idx === 0 ? 5.2 : (idx === 3 ? 2.2 : 0.0),
      launchT: 0,
      curBank: 0, curLift: 0, curSpeedBias: 0, curPitchOffset: 0,
      curPerch: idx === 0 ? 1.0 : 0.0, curFlap: 0, curCrouch: 0, curHeadYaw: 0, curHeadPitch: 0, curBlink: 0,
      curPos: startPt.clone(), nextPos: idx === 0 ? FEISHU_PERCH_LOOK.clone() : startPt.clone(),
      sepOffset: new THREE.Vector3(),
      initialized: false, nearPassSfxPlayed: false, chirpPlayed: false
    };
    modelSlot.scale.setScalar(entry.scale);
    return entry;
  });

  let feishuLoadStarted = false;
  function disposeGltfTree(obj, disposeGeo = true) {
    if (!obj) return;
    obj.traverse((o) => {
      if (disposeGeo && o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) m?.dispose?.();
    });
  }
  function ensureFeishuLoaded() {
    if (feishuLoadStarted || isDisposedFn()) return;
    feishuLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_feishu.glb?v=6', (gltf) => {
      if (!gltf || !gltf.scene) return;
      if (isDisposedFn()) { disposeGltfTree(gltf.scene, true); return; }
      let hasBody = false;
      gltf.scene.traverse((o) => { if (o.isMesh && o.name === 'Body_Plush' && o.geometry?.attributes?.color) hasBody = true; });
      if (!hasBody) { disposeGltfTree(gltf.scene, true); return; }
      const origMats = new Set();
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m) origMats.add(m);
      });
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
      for (const m of origMats) m.dispose?.();
    }, undefined, () => {});
  }

  let feishuSwoopBoost = 0;
  let feishuInspectMix = 0;
  let feishuAppear = 0;
  let inspectClock = 0;
  let wasInspecting = false;
  let inspectChirpFired = false;
  const activeGliders = [];
  const _launchEnd = new THREE.Vector3(), _launchNext = new THREE.Vector3();
  const _fPos = new THREE.Vector3(), _fPrev = new THREE.Vector3(), _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3(), _fTanPrev = new THREE.Vector3(), _fSide = new THREE.Vector3(), _fUp = new THREE.Vector3(0, 1, 0);

  function computeBlink(t, seed) {
    const cyc = (t + seed * 1.73) % 3.4;
    if (cyc < 0.08) return cyc / 0.08;
    if (cyc < 0.17) return 1.0 - (cyc - 0.08) / 0.09;
    return 0.0;
  }

  function triggerFeishuGlide() {
    ensureFeishuLoaded();
    markUnlocked('feishu_nanyan');
    feishuSwoopBoost = 0.55;
    inspectClock = 0.25;
    inspectChirpFired = false;
    // Wake companion gliders on scenic far-chasm lanes
    if (feishuFlock[1].state === 'HIDDEN_REST') {
      assignFeishuFlight(feishuFlock[1], { forceRoute: Math.random() < 0.6 ? 3 : 5, startU: 0.10 });
    }
    if (feishuFlock[2].state === 'HIDDEN_REST') {
      assignFeishuFlight(feishuFlock[2], { forceRoute: 1, startU: 0.06 });
    }
  }

  function updateHeroInspectGreet(f, t, dt, camera) {
    inspectClock = (inspectClock + dt) % 9.0;
    const c = inspectClock;
    f._op = feishuAppear;
    let targetPerch = 0.96, targetCrouch = 0.0, targetFlap = 0.0, targetBank = 0.0, targetLift = 0.0, targetSpeed = 0.0;
    let targetHeadYaw = Math.sin(t * 1.45) * 0.24, targetHeadPitch = 0.02 + Math.sin(t * 0.85) * 0.08;
    let targetPitchOff = 0.0;

    if (c < 1.10) {
      // Phase A (0–1.10s): Perched upright on sculpted Song pine bough, warmly greeting viewer!
      f._showTrail = false;
      f.initialized = false;
      f.curPos.copy(FEISHU_PERCH_POS);
      f.curPos.y += Math.sin(t * 2.2) * 0.014;
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      inspectChirpFired = false;
    } else if (c < 1.55) {
      // Phase B (1.10–1.55s): Adorable crouch anticipation + chirp right before leaping!
      const u = (c - 1.10) / 0.45;
      f._showTrail = false;
      targetPerch = THREE.MathUtils.lerp(0.96, 0.20, u);
      targetCrouch = Math.sin(u * Math.PI);
      targetHeadPitch = -0.14 * targetCrouch;
      targetFlap = Math.max(0, (u - 0.40) / 0.60) * 0.78;
      f.curPos.copy(FEISHU_PERCH_POS);
      f.curPos.y += Math.max(0, u - 0.50) * 0.36;
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      if (!inspectChirpFired && u > 0.35 && typeof onPlayFoley === 'function') {
        inspectChirpFired = true;
        onPlayFoley('feishu_chirp', { pan: -0.22, intensity: 0.72 });
      }
    } else if (c < 7.60) {
      // Phase C (1.55–7.60s): Wide-winged close-up thermal hover & banking figure-8 strictly centered in open sky (zero HUD/nav clip!)
      const u = (c - 1.55) / 6.05;
      const a = u * Math.PI * 2.0;
      const env = Math.sin(Math.min(1, u * 4.5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - u) * 4.5) * Math.PI * 0.5);
      const ox = Math.sin(a) * 0.30 * env;
      const oy = 0.24 + Math.sin(a * 2.0) * 0.11 * env + Math.sin(t * 3.1) * 0.035;
      const oz = -Math.sin(a) * 0.22 * env + (1.0 - Math.cos(a)) * 0.14 * env;
      f.curPos.set(FEISHU_PERCH_POS.x + ox, FEISHU_PERCH_POS.y + oy, FEISHU_PERCH_POS.z + oz);
      f.nextPos.set(
        camera.position.x + Math.cos(a) * 1.15,
        f.curPos.y + Math.cos(a * 2.0) * 0.18 + 0.02,
        camera.position.z - Math.cos(a) * 0.85
      );
      f._showTrail = env > 0.22;
      targetPerch = 0.0;
      targetFlap = Math.sin(t * 7.2) * 0.65 + 0.16;
      targetBank = THREE.MathUtils.clamp(-Math.cos(a) * 0.36, -0.40, 0.40);
      targetLift = 0.42 + Math.cos(a * 2.0) * 0.34;
      targetSpeed = 0.20;
      targetHeadYaw = Math.sin(a) * 0.24;
      targetHeadPitch = 0.02;
      targetPitchOff = 0.12 + Math.cos(a * 2.0) * 0.06;
    } else {
      // Phase D (7.60–9.00s): Buoyant flare-up soft landing back onto the pine bough!
      const u = (c - 7.60) / 1.40;
      const s = u * u * (3 - 2 * u);
      f._showTrail = false;
      f.curPos.set(FEISHU_PERCH_POS.x, FEISHU_PERCH_POS.y + (1.0 - s) * 0.26, FEISHU_PERCH_POS.z);
      f.nextPos.copy(FEISHU_PERCH_LOOK);
      targetPerch = s * 0.96;
      targetLift = (1.0 - s) * 0.85;
      targetFlap = (1.0 - s) * Math.sin(u * Math.PI * 3.0) * 0.55;
      targetPitchOff = (1.0 - s) * 0.22;
    }

    f.curPerch = THREE.MathUtils.damp(f.curPerch, targetPerch, 6.5, dt);
    f.curCrouch = THREE.MathUtils.damp(f.curCrouch, targetCrouch, 8.0, dt);
    f.curFlap = THREE.MathUtils.damp(f.curFlap, targetFlap, 9.0, dt);
    f.curBank = THREE.MathUtils.damp(f.curBank, targetBank, 6.0, dt);
    f.curLift = THREE.MathUtils.damp(f.curLift, targetLift, 6.0, dt);
    f.curSpeedBias = THREE.MathUtils.damp(f.curSpeedBias, targetSpeed, 6.0, dt);
    f.curPitchOffset = THREE.MathUtils.damp(f.curPitchOffset, targetPitchOff, 6.0, dt);
    f.curHeadYaw = THREE.MathUtils.damp(f.curHeadYaw, targetHeadYaw, 6.5, dt);
    f.curHeadPitch = THREE.MathUtils.damp(f.curHeadPitch, targetHeadPitch, 6.5, dt);
    f.curBlink = computeBlink(t, 0.3);
  }

  function updateFeishu(t, dt, gateActive, currentP, camera, curFog, inspectKind) {
    const isInspecting = inspectKind === 'feishu';
    if ((gateActive && currentP >= 0.42) || isInspecting) ensureFeishuLoaded();

    if (isInspecting && !wasInspecting) {
      inspectClock = 0.45;
      inspectChirpFired = false;
    } else if (!isInspecting && wasInspecting) {
      // Return hero smoothly to pine perch upon exiting inspect
      feishuFlock[0].state = 'CLIFF_PERCH';
      feishuFlock[0].timer = 4.6;
      feishuFlock[0].initialized = false;
    }
    wasInspecting = isInspecting;

    const approach = THREE.MathUtils.smoothstep(-camera.position.z, 76.0, 112.0);
    const depart = 1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 162.0, 180.0);
    const targetAppear = isInspecting ? 1.0 : approach * depart;
    // Snap solid opaque immediately upon entering Hero Inspect (ZERO half-transparent ghost/X-ray frames!)
    feishuAppear = isInspecting ? 1.0 : THREE.MathUtils.damp(feishuAppear, targetAppear, 3.0, dt);

    const vis = feishuAppear > 0.015;
    feishuRoot.visible = vis;
    if (!vis) {
      feishuFlock.forEach((f) => { f.initialized = false; });
      return;
    }

    feishuInspectMix = THREE.MathUtils.damp(feishuInspectMix, isInspecting ? 1.0 : 0.0, 4.2, dt);
    feishuSwoopBoost = Math.max(0, feishuSwoopBoost - dt * 0.22);
    const speedMul = (1.0 + feishuSwoopBoost * 0.42) * THREE.MathUtils.lerp(1.0, 0.78, feishuInspectMix);

    // Pass 1: advance 5-state ecological state machine for each glider
    activeGliders.length = 0;
    feishuFlock.forEach((f, idx) => {
      f._op = 0.0;
      f._showTrail = false;

      if (isInspecting && idx === 0) {
        updateHeroInspectGreet(f, t, dt, camera);
        return;
      }

      if (f.state === 'CLIFF_PERCH') {
        f.timer -= dt;
        f._op = feishuAppear;
        f.curPos.copy(FEISHU_PERCH_POS);
        f.curPos.y += Math.sin(t * 2.1) * 0.014;
        f.nextPos.copy(FEISHU_PERCH_LOOK);
        f.curPerch = THREE.MathUtils.damp(f.curPerch, 1.0, 5.5, dt);
        f.curCrouch = THREE.MathUtils.damp(f.curCrouch, 0.0, 6.0, dt);
        f.curFlap = THREE.MathUtils.damp(f.curFlap, 0.0, 6.0, dt);
        f.curBank = THREE.MathUtils.damp(f.curBank, 0.0, 5.0, dt);
        f.curLift = THREE.MathUtils.damp(f.curLift, 0.0, 5.0, dt);
        f.curSpeedBias = THREE.MathUtils.damp(f.curSpeedBias, 0.0, 5.0, dt);
        f.curPitchOffset = THREE.MathUtils.damp(f.curPitchOffset, 0.0, 5.0, dt);
        f.curHeadYaw = THREE.MathUtils.damp(f.curHeadYaw, Math.sin(t * 1.15) * 0.34 + Math.sin(t * 0.48) * 0.14, 5.0, dt);
        f.curHeadPitch = THREE.MathUtils.damp(f.curHeadPitch, Math.sin(t * 0.76) * 0.12 + 0.05, 5.0, dt);
        f.curBlink = computeBlink(t, idx * 1.3);
        if (f.timer <= 0) {
          f.state = 'LEAP_LAUNCH';
          f.launchT = 0.0;
          f.chirpPlayed = false;
          const { curve, tpl } = buildPerturbedCurve(0);
          f.curve = curve;
          f.tpl = tpl;
          f.routeIdx = 0;
        }
        return;
      }

      if (f.state === 'LEAP_LAUNCH') {
        f.launchT += dt;
        const u = Math.min(1.0, f.launchT / 1.08);
        f._op = feishuAppear;
        const launchEnd = f.curve.getPoint(0.02, _launchEnd);
        const launchNext = f.curve.getPoint(0.08, _launchNext);
        if (u < 0.46) {
          const cu = u / 0.46;
          f.curPos.copy(FEISHU_PERCH_POS);
          f.nextPos.copy(launchEnd);
          f.curPerch = THREE.MathUtils.damp(f.curPerch, THREE.MathUtils.lerp(1.0, 0.42, cu), 8.0, dt);
          f.curCrouch = THREE.MathUtils.damp(f.curCrouch, Math.sin(cu * Math.PI * 0.5), 9.0, dt);
          f.curHeadPitch = THREE.MathUtils.damp(f.curHeadPitch, -0.22 * cu, 7.0, dt);
          f.curFlap = THREE.MathUtils.damp(f.curFlap, 0.0, 7.0, dt);
        } else {
          const su = (u - 0.46) / 0.54;
          const ease = 1.0 - Math.pow(1.0 - su, 2.2);
          f.curPos.lerpVectors(FEISHU_PERCH_POS, launchEnd, ease);
          f.curPos.y += Math.sin(su * Math.PI) * 0.45;
          f.nextPos.copy(launchNext);
          f._showTrail = su > 0.35;
          f.curPerch = THREE.MathUtils.damp(f.curPerch, 0.0, 9.0, dt);
          f.curCrouch = THREE.MathUtils.damp(f.curCrouch, 0.0, 9.0, dt);
          f.curFlap = THREE.MathUtils.damp(f.curFlap, Math.sin(su * Math.PI * 3.2) * 0.92, 12.0, dt);
          f.curLift = THREE.MathUtils.damp(f.curLift, 0.65, 7.0, dt);
          f.curHeadPitch = THREE.MathUtils.damp(f.curHeadPitch, 0.10, 7.0, dt);
          if (!f.chirpPlayed && typeof onPlayFoley === 'function') {
            f.chirpPlayed = true;
            const dCam = f.curPos.distanceTo(camera.position);
            if (dCam < 28.0) {
              onPlayFoley('feishu_chirp', { pan: THREE.MathUtils.clamp((f.curPos.x - camera.position.x) * 0.08, -0.6, 0.6), intensity: 0.68 });
            }
          }
        }
        f.curBlink = computeBlink(t, idx * 1.3);
        if (u >= 1.0) {
          f.state = 'THERMAL_GLIDE';
          f.u = 0.02;
          f.initialized = false;
          f.nearPassSfxPlayed = false;
        }
        return;
      }

      if (f.state === 'HIDDEN_REST') {
        f.timer -= dt;
        if (f.timer <= 0) {
          if (idx === 0) {
            f.state = 'CLIFF_PERCH';
            f.timer = 4.6 + Math.random() * 2.2;
            f.curPerch = 0.85;
            f.initialized = false;
          } else {
            assignFeishuFlight(f, { forceRoute: null, startU: 0.0 });
          }
        }
        return;
      }

      // THERMAL_GLIDE & CLOUD_DIVE along 3D Catmull-Rom aerodynamics spline
      const uNow = THREE.MathUtils.clamp(f.u, 0.015, 0.985);
      f.curve.getPoint(uNow, _fPos);
      f.curve.getPoint(Math.max(0.0, uNow - 0.022), _fPrev);
      f.curve.getPoint(Math.min(1.0, uNow + 0.022), _fNext);

      _fTanPrev.subVectors(_fPos, _fPrev).normalize();
      _fTan.subVectors(_fNext, _fPos).normalize();

      if (f.u > 0.78 && f.state === 'THERMAL_GLIDE') f.state = 'CLOUD_DIVE';
      const isDiving = f.state === 'CLOUD_DIVE';
      const slope = THREE.MathUtils.clamp(_fTan.y, -0.45, 0.45);
      const energyMul = THREE.MathUtils.clamp((isDiving ? 1.18 : 1.0) - slope * 0.78, 0.76, 1.38);
      f.u += dt * f.speed * speedMul * energyMul;

      if (f.u >= 1.0) {
        f.initialized = false;
        f.state = 'HIDDEN_REST';
        f.timer = idx === 0 ? (1.4 + Math.random() * 1.0) : (1.5 + Math.random() * 2.2);
        return;
      }

      const edgeIn = (idx === 0 && f.routeIdx === 0) ? 1.0 : THREE.MathUtils.smoothstep(f.u, 0.0, 0.14);
      const edgeOut = 1.0 - THREE.MathUtils.smoothstep(f.u, 0.84, 1.0);
      f._op = feishuAppear * edgeIn * edgeOut;
      f._showTrail = true;

      const uClamped = THREE.MathUtils.clamp(f.u, 0.0, 0.985);
      f.curve.getPoint(uClamped, _fPos);
      f.curve.getPoint(Math.min(1.0, uClamped + 0.018), _fNext);
      const bobY = Math.sin(t * 2.4 + idx * 1.7) * 0.14 + Math.cos(t * 1.3 + idx * 2.3) * 0.08;
      _fPos.y += bobY;
      _fNext.y += bobY;
      enforceNanyanClearance(_fPos, f.tpl.crossPool);

      const turnY = _fTanPrev.x * _fTan.z - _fTanPrev.z * _fTan.x;
      const targetBank = THREE.MathUtils.clamp(turnY * (isDiving ? 4.4 : 3.6) + Math.sin(t * 1.9 + idx * 2.1) * 0.09, -0.62, 0.62);
      // Intermittent wingbeats on climb / thermal lift, tucked steady sweep on cloud dive
      const beatBurst = Math.pow(Math.max(0.0, Math.sin(t * 0.85 + idx * 1.9)), 4.0);
      const targetFlap = isDiving ? -0.22 : (beatBurst * Math.sin(t * 9.5 + idx) * 0.62 + Math.max(0, slope) * 0.35);

      f.curPerch = THREE.MathUtils.damp(f.curPerch, 0.0, 7.0, dt);
      f.curCrouch = THREE.MathUtils.damp(f.curCrouch, 0.0, 7.0, dt);
      f.curFlap = THREE.MathUtils.damp(f.curFlap, targetFlap, 8.5, dt);
      f.curBank = THREE.MathUtils.damp(f.curBank, targetBank, 5.5, dt);
      f.curLift = THREE.MathUtils.damp(f.curLift, THREE.MathUtils.clamp(slope * 2.2, -0.5, 1.0), 5.0, dt);
      f.curSpeedBias = THREE.MathUtils.damp(f.curSpeedBias, THREE.MathUtils.clamp((isDiving ? 0.55 : 0.0) - slope * 1.8, -0.4, 0.72), 5.0, dt);
      f.curPitchOffset = THREE.MathUtils.damp(f.curPitchOffset, THREE.MathUtils.clamp(slope * 0.32 + Math.sin(t * 2.4 + idx) * 0.055, -0.22, 0.26), 5.5, dt);
      f.curHeadYaw = THREE.MathUtils.damp(f.curHeadYaw, THREE.MathUtils.clamp(-targetBank * 0.42 + Math.sin(t * 1.6 + idx) * 0.10, -0.32, 0.32), 6.0, dt);
      f.curHeadPitch = THREE.MathUtils.damp(f.curHeadPitch, isDiving ? -0.14 : 0.06, 6.0, dt);
      f.curBlink = computeBlink(t, idx * 1.7);

      f.curPos.copy(_fPos);
      f.nextPos.copy(_fNext);
      activeGliders.push(f);
    });

    // Pass 2: soft pairwise separation so no two airborne gliders ever intersect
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

    // Pass 3: apply final transforms, unified shared shader uniforms & banked cloud-wake trails
    feishuFlock.forEach((f, idx) => {
      const gliderOp = f._op || 0.0;
      const gVis = gliderOp > 0.015;
      f.grp.visible = gVis;
      f.trail.mesh.visible = gVis && f._showTrail;
      if (!gVis) return;

      const isHeroPinned = (idx === 0 && (isInspecting || f.state === 'CLIFF_PERCH' || f.state === 'LEAP_LAUNCH'));
      f.sepOffset.multiplyScalar(Math.exp(-dt * 2.5));
      if (isHeroPinned) {
        _fPos.copy(f.curPos);
        _fNext.copy(f.nextPos);
      } else {
        _fPos.copy(f.curPos).add(f.sepOffset);
        enforceNanyanClearance(_fPos, f.tpl.crossPool);
        // Keep companion gliders cleanly out of Hero Inspect close-up frame (no micro-clone photobombing fingertips!)
        if (feishuInspectMix > 0.08 && _fPos.x > -17.5) {
          _fPos.x = THREE.MathUtils.lerp(_fPos.x, -18.8, feishuInspectMix);
        }
        _fNext.copy(f.nextPos).add(f.sepOffset);
      }

      f.grp.position.copy(_fPos);
      f.grp.lookAt(_fNext);
      f.grp.rotateZ(f.curBank);
      f.modelSlot.rotation.x = -f.curPitchOffset;
      f.modelSlot.rotation.y = isHeroPinned ? 0.0 : THREE.MathUtils.clamp(-f.curBank * 0.18, -0.18, 0.18);

      if (!isHeroPinned && !f.nearPassSfxPlayed && f.u > 0.25 && f.u < 0.72 && typeof onPlayFoley === 'function') {
        const dCam = _fPos.distanceTo(camera.position);
        if (dCam < 16.0) {
          f.nearPassSfxPlayed = true;
          onPlayFoley('feishu_whoosh', {
            pan: THREE.MathUtils.clamp((_fPos.x - camera.position.x) * 0.08, -0.65, 0.65),
            intensity: THREE.MathUtils.clamp(1.0 - dCam / 17.5, 0.30, 0.76)
          });
        }
      }

      f.modelSlot.scale.setScalar(f.scale * THREE.MathUtils.lerp(1.0, idx === 0 ? 1.16 : 0.92, feishuInspectMix));
      const isOpaqueSolid = gliderOp >= 0.96 || (idx === 0 && isInspecting);
      const solidDepth = gliderOp > 0.35 || isOpaqueSolid;

      // Single unified update drives Body_Plush, Wings, Tail AND Robe/Charm/Eyes/Nose in 100% lockstep!
      const au = f.animUniforms;
      au.uTime.value = t;
      au.uBank.value = f.curBank;
      au.uPerch.value = f.curPerch;
      au.uFlap.value = f.curFlap;
      au.uCrouch.value = f.curCrouch;
      au.uHeadYaw.value = f.curHeadYaw;
      au.uHeadPitch.value = f.curHeadPitch;
      au.uBlink.value = f.curBlink;
      au.uLift.value = f.curLift;
      au.uSpeed.value = f.curSpeedBias;

      for (const fm of f.furMats) {
        fm.uniforms.uInspectMix.value = idx === 0 ? feishuInspectMix : feishuInspectMix * 0.45;
        fm.uniforms.uOpacity.value = isOpaqueSolid ? 1.0 : gliderOp;
        fm.transparent = !isOpaqueSolid;
        fm.depthWrite = solidDepth;
        if (curFog) fm.uniforms.uFogColor.value.copy(curFog);
      }
      for (const dm of f.detailMats.all) {
        dm.opacity = isOpaqueSolid ? 1.0 : gliderOp;
        dm.depthWrite = solidDepth;
      }

      if (!f._showTrail) return;
      f.trail.mat.uniforms.uTime.value = t;
      f.trail.mat.uniforms.uOpacity.value = (0.34 + feishuSwoopBoost * 0.32) * gliderOp;

      const curPos = f.grp.position;
      if (!f.initialized) {
        for (let i = 0; i <= TRAIL_SEGS; i++) f.history[i].copy(curPos);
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
        const halfW = (0.14 + (i / TRAIL_SEGS) * 0.20) * f.scale;
        const sx = _fSide.x * cosB * halfW, sy = sinB * halfW * 0.72, sz = _fSide.z * cosB * halfW;
        const pIdx = i * 6;
        posArr[pIdx + 0] = cur.x - sx; posArr[pIdx + 1] = cur.y - sy; posArr[pIdx + 2] = cur.z - sz;
        posArr[pIdx + 3] = cur.x + sx; posArr[pIdx + 4] = cur.y + sy; posArr[pIdx + 5] = cur.z + sz;
      }
      f.trail.geo.attributes.position.needsUpdate = true;
    });
  }

  function dispose() {
    for (const f of feishuFlock) {
      for (const fm of f.furMats) fm.dispose?.();
      for (const dm of f.detailMats.all) dm.dispose?.();
      f.trail.geo?.dispose?.();
      f.trail.mat?.dispose?.();
    }
  }

  return {
    feishuGroup: feishuFlock[0].grp,
    feishuFlock,
    feishuHit: feishuFlock[0].hit,
    FEISHU_PERCH_POS,
    triggerFeishuGlide,
    updateFeishu,
    dispose
  };
}
