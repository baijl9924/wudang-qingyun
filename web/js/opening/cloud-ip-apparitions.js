import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TERRACE3_Y, TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=4';
import {
  createFeishuVelvetMaterial,
  createSongInkCloudMaterial,
  createTaijiQiRibbonMaterial,
  createXuanwuMonumentMaterial,
  createXuanwuMistVeilMaterial
} from './ip-shaders.js?v=3';

/**
 * V4 Sculpted 3D Wudang IP & Celestial Apparitions Module
 * (100% Zero-AI · Pure Procedural Python/NumPy SDF Sculpted GLBs + Bespoke GLSL Shaders):
 *   1A. Act 1 Left Cloud-Sea 3D Song-Ink Taiji Grandmaster Sculpture (云深见势 · 武当宗师一招半式)
 *   1B. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门内：张三丰太极拨云手)
 *   2.  Act 3 Nanyan Trio of Sculpted 3D Red-and-White Flying Squirrels (南岩三蝠掠云 · 武当萌宠IP)
 *       with close-up buoyant Hero Inspection showcase & velvet peach-fuzz fur shader.
 *   3.  Act 4 Tianzhu 1612m Climax Monumental 3D Xuanwu Tortoise & Serpent Sculpture
 *       (天柱金顶 · 明代鎏金铜塑意象玄墨龟蛇 · 水火既济 · 北方玄武七宿).
 */
export function buildCloudIpApparitions({
  scene, archPortalMat, archPortalMesh, interactables, fogAct1,
  loadMgr = null, maxAniso = 4, isMobile = false, onUnlockWonder = () => {}
}) {
  const root = new THREE.Group();
  root.name = 'WudangCloudIpApparitions';
  scene.add(root);

  const gltfLoader = loadMgr ? new GLTFLoader(loadMgr) : new GLTFLoader();
  // Non-blocking loader for heavy Act 3/4 GLBs (trims 4.09 MB off the blocking Hero preloader critical path)
  const deferredGltfLoader = new GLTFLoader();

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

  function triggerTaijiMasterPulse() {
    masterPulse = 1.0;
    markUnlocked('taiji_cloud');
  }

  function updateMasterVignette(t, dt, camera, curFog, inspectKind) {
    const inAct1View = camera.position.z > -44.0 && camera.position.z < 12.0;
    const isInspecting = inspectKind === 'taiji_master';
    masterPulse = Math.max(0, masterPulse - dt * 0.38);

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

  function triggerTaijiCloudPulse() {
    taijiPulseBoost = 1.0;
    markUnlocked('taiji_cloud');
  }

  function updateArchPortalTaiji({ dt, gateActive, camera, raycaster, mouseNdc }) {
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
    if (archPortalMat.uniforms.uVortexVel) {
      archPortalMat.uniforms.uVortexVel.value = Math.min(1.8, taijiVortexVel + taijiPulseBoost * 1.15);
    }
  }

  /* ==========================================================================
     2. ACT 3 NANYAN SCULPTED 3D FLYING SQUIRREL MASCOT TRIO (南岩小飞鼠 · 三蝠掠云)
     ========================================================================== */
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuFlock';
  root.add(feishuRoot);

  // Shared high-craft detail materials for Feishu eyes, catchlights, cinnabar cord & gilded Wudang Taiji charm
  const feishuEyeMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.42
  });
  const feishuCatchMat = new THREE.MeshBasicMaterial({ color: 0xfffcf5 });
  const feishuNoseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.0 });
  const feishuCordMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.04 });
  const feishuGoldMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.20,
    metalness: 0.88,
    emissive: new THREE.Color(0x4a320c),
    emissiveIntensity: 0.30
  });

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

  const FEISHU_FLOCK_SPECS = [
    { scale: 1.06, speed: 0.072, phase: 0.24, bankBase: 0.48, bankAmp: 0.22, points: [
      [-10.4, TERRACE3_Y + 4.1, -129.0], [-6.6, TERRACE3_Y + 3.15, -134.0], [-5.6, TERRACE3_Y + 2.45, -139.6],
      [-8.4, TERRACE3_Y + 2.85, -145.4], [-13.2, TERRACE3_Y + 3.85, -144.8], [-13.6, TERRACE3_Y + 4.45, -135.8]
    ] },
    { scale: 0.90, speed: 0.066, phase: 0.42, bankBase: 0.46, bankAmp: 0.20, points: [
      [-13.8, TERRACE3_Y + 4.9, -133.2], [-9.2, TERRACE3_Y + 3.8, -137.2], [-8.4, TERRACE3_Y + 3.25, -143.2],
      [-12.0, TERRACE3_Y + 3.9, -149.2], [-16.2, TERRACE3_Y + 5.0, -146.5], [-16.4, TERRACE3_Y + 5.4, -138.8]
    ] },
    { scale: 0.84, speed: 0.082, phase: 0.72, bankBase: 0.56, bankAmp: 0.24, points: [
      [-10.2, TERRACE3_Y + 3.2, -128.5], [-6.8, TERRACE3_Y + 2.25, -133.2], [-6.8, TERRACE3_Y + 1.95, -140.0],
      [-10.8, TERRACE3_Y + 2.55, -144.2], [-13.8, TERRACE3_Y + 3.45, -139.8], [-12.8, TERRACE3_Y + 3.7, -132.5]
    ] }
  ];

  const feishuFlock = FEISHU_FLOCK_SPECS.map((spec, idx) => {
    const curve = new THREE.CatmullRomCurve3(spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.5);
    const grp = new THREE.Group();
    grp.name = `NanyanFeishuGlider_${idx + 1}`;
    const modelSlot = new THREE.Group();
    modelSlot.scale.setScalar(spec.scale);
    grp.add(modelSlot);

    const furMats = [
      createFeishuVelvetMaterial({ partKind: 0, phaseOffset: idx * 2.15, fogColor: fogAct1 }),
      createFeishuVelvetMaterial({ partKind: 1, phaseOffset: idx * 2.15, fogColor: fogAct1 }),
      createFeishuVelvetMaterial({ partKind: 2, phaseOffset: idx * 2.15, fogColor: fogAct1 })
    ];

    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.55, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { kind: 'feishu' };
    grp.add(hit);
    interactables.push(hit);
    feishuRoot.add(grp);

    const trail = createGliderTrail();
    const startPt = curve.getPoint(spec.phase);
    const history = Array.from({ length: TRAIL_SEGS + 1 }, () => startPt.clone());
    return {
      spec, curve, grp, modelSlot, furMats, hit, trail, history,
      u: spec.phase, initialized: false, tailNode: null
    };
  });

  let feishuLoadStarted = false;
  function ensureFeishuLoaded() {
    if (feishuLoadStarted) return;
    feishuLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_feishu.glb', (gltf) => {
      if (!gltf || !gltf.scene) return;
      let hasBody = false;
      gltf.scene.traverse((obj) => {
        if (obj.isMesh && obj.name === 'Body_Plush' && obj.geometry && obj.geometry.attributes.color) {
          hasBody = true;
        }
      });
      if (!hasBody) return;

      feishuFlock.forEach((entry) => {
        const clone = gltf.scene.clone(true);
        clone.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
          if (obj.name === 'Body_Plush' && hasBaked) {
            obj.material = entry.furMats[0];
          } else if ((obj.name === 'Wing_Patagium_L' || obj.name === 'Wing_Patagium_R') && hasBaked) {
            obj.material = entry.furMats[1];
          } else if (obj.name === 'Tail_Plume' && hasBaked) {
            obj.material = entry.furMats[2];
            entry.tailNode = obj;
          } else if (obj.name === 'Eyes_Obsidian') {
            obj.material = feishuEyeMat;
          } else if (obj.name === 'Eye_Catchlights') {
            obj.material = feishuCatchMat;
          } else if (obj.name === 'Nose_And_Whiskers') {
            obj.material = feishuNoseMat;
          } else if (obj.name === 'Wudang_Charm_Cord') {
            obj.material = feishuCordMat;
          } else if (obj.name === 'Wudang_Charm_Gold') {
            obj.material = feishuGoldMat;
          }
        });
        entry.modelSlot.add(clone);
      });
    }, undefined, () => {});
  }

  const feishuGroup = feishuFlock[0].grp;
  const feishuHit = feishuFlock[0].hit;
  const FEISHU_PERCH_POS = new THREE.Vector3(-8.4, TERRACE3_Y + 2.65, -136.5);
  const FEISHU_HERO_ANCHOR = new THREE.Vector3(-5.65, TERRACE3_Y + 2.75, -135.4);

  let feishuSwoopBoost = 0;
  let feishuInspectMix = 0;
  const _fPos = new THREE.Vector3(), _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3(), _fSide = new THREE.Vector3(), _fUp = new THREE.Vector3(0, 1, 0);
  const _fQuatOrbit = new THREE.Quaternion(), _fQuatHero = new THREE.Quaternion();
  const _fMat4 = new THREE.Matrix4(), _fHeroPos = new THREE.Vector3(), _fHeroLook = new THREE.Vector3();

  function triggerFeishuGlide() {
    ensureFeishuLoaded();
    markUnlocked('feishu_nanyan');
    feishuSwoopBoost = 1.0;
    feishuFlock.forEach((f, i) => {
      f.u = (0.14 + i * 0.12) % 1.0;
      f.initialized = false;
    });
  }

  function updateFeishu(t, dt, camera, curFog, inspectKind) {
    const isInspecting = inspectKind === 'feishu';
    if (camera.position.z < -55.0 || isInspecting) ensureFeishuLoaded();
    const inNanyan = camera.position.z < -102.0 && camera.position.z > -176.0;
    feishuRoot.visible = inNanyan;
    if (!inNanyan) return;

    feishuInspectMix = THREE.MathUtils.damp(feishuInspectMix, isInspecting ? 1.0 : 0.0, 4.2, dt);
    feishuSwoopBoost = Math.max(0, feishuSwoopBoost - dt * 0.24);
    const speedMul = 1.0 + feishuSwoopBoost * 0.85;

    feishuFlock.forEach((f, idx) => {
      f.u = (f.u + dt * f.spec.speed * speedMul) % 1.0;
      f.curve.getPoint(f.u, _fPos);
      f.curve.getPoint((f.u + 0.014) % 1.0, _fNext);

      if (idx === 0 && feishuInspectMix > 0.005) {
        // Hero Close-Up Showcase Mode: smoothly glide Lead Feishu into a buoyant 3/4 portrait hover
        // right outside the Nanyan balustrade so its sparkling eyes, plush coat & Wudang Taiji charm shine!
        _fHeroPos.set(
          FEISHU_HERO_ANCHOR.x + Math.sin(t * 0.85) * 0.24,
          FEISHU_HERO_ANCHOR.y + Math.sin(t * 1.45) * 0.13,
          FEISHU_HERO_ANCHOR.z + Math.cos(t * 0.72) * 0.18
        );
        // Compute orbit quaternion
        _fMat4.lookAt(_fNext, _fPos, _fUp);
        _fQuatOrbit.setFromRotationMatrix(_fMat4);
        // Compute charming heroic 3/4 gliding portrait quaternion showing adorable face, russet back, cinnabar silk ribbons, golden charm & plume tail!
        _fHeroLook.set(
          _fHeroPos.x + 2.85 + Math.sin(t * 0.65) * 0.42,
          _fHeroPos.y - 0.14 + Math.cos(t * 1.1) * 0.14,
          _fHeroPos.z + 2.25
        );
        _fMat4.lookAt(_fHeroLook, _fHeroPos, _fUp);
        _fQuatHero.setFromRotationMatrix(_fMat4);

        f.grp.position.lerpVectors(_fPos, _fHeroPos, feishuInspectMix);
        f.grp.quaternion.slerpQuaternions(_fQuatOrbit, _fQuatHero, feishuInspectMix);
        // Playful banking showcase tilt revealing BOTH adorable glowing eyes + russet cloak + cinnabar collar & golden Taiji charm!
        const heroBank = -0.34 + Math.sin(t * 1.15) * 0.11;
        const orbitBank = (f.spec.bankBase || 0.48) + Math.sin(f.u * Math.PI * 2.0 + 0.4) * f.spec.bankAmp;
        f.grp.rotateZ(THREE.MathUtils.lerp(orbitBank, heroBank, feishuInspectMix));
        f.grp.rotateX(THREE.MathUtils.lerp(0.0, 0.08 + Math.sin(t * 0.9) * 0.05, feishuInspectMix));
        f.modelSlot.scale.setScalar(THREE.MathUtils.lerp(f.spec.scale, 1.20, feishuInspectMix));
      } else {
        f.grp.position.copy(_fPos);
        f.grp.lookAt(_fNext);
        const bank = (f.spec.bankBase || 0.56) + Math.sin(f.u * Math.PI * 2.0 + 0.4) * f.spec.bankAmp;
        f.grp.rotateZ(bank);
        f.modelSlot.scale.setScalar(f.spec.scale);
      }

      if (f.tailNode) {
        f.tailNode.rotation.y = Math.sin(t * 3.2 + idx * 1.8) * 0.14;
        f.tailNode.rotation.x = Math.cos(t * 2.4 + idx * 1.5) * 0.08;
      }

      for (const fm of f.furMats) {
        fm.uniforms.uTime.value = t;
        fm.uniforms.uInspectMix.value = idx === 0 ? feishuInspectMix : feishuInspectMix * 0.45;
        if (curFog) fm.uniforms.uFogColor.value.copy(curFog);
      }

      f.trail.mat.uniforms.uTime.value = t;
      f.trail.mat.uniforms.uOpacity.value = (idx === 0 ? (1.0 - feishuInspectMix * 0.88) : 1.0) * (0.36 + feishuSwoopBoost * 0.38);

      const curPos = f.grp.position;
      if (!f.initialized) {
        for (let i = 0; i <= TRAIL_SEGS; i++) f.history[i].copy(curPos);
        f.initialized = true;
      } else {
        for (let i = TRAIL_SEGS; i > 0; i--) f.history[i].copy(f.history[i - 1]);
        f.history[0].copy(curPos);
      }

      const posArr = f.trail.geo.attributes.position.array;
      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const cur = f.history[i];
        const prev = f.history[Math.max(0, i - 1)];
        const next = f.history[Math.min(TRAIL_SEGS, i + 1)];
        _fTan.subVectors(prev, next);
        if (_fTan.lengthSq() < 1e-6) _fTan.set(0, 0, -1);
        _fTan.normalize();
        _fSide.crossVectors(_fTan, _fUp).normalize();
        const halfW = (0.15 + (i / TRAIL_SEGS) * 0.22) * f.spec.scale;
        const pIdx = i * 6;
        posArr[pIdx + 0] = cur.x - _fSide.x * halfW;
        posArr[pIdx + 1] = cur.y;
        posArr[pIdx + 2] = cur.z - _fSide.z * halfW;
        posArr[pIdx + 3] = cur.x + _fSide.x * halfW;
        posArr[pIdx + 4] = cur.y;
        posArr[pIdx + 5] = cur.z + _fSide.z * halfW;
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

  // Two restrained lower-horizon dawn mist veils cradling the cloud throne without obscuring the sculpted carapace or facing heads
  const mistVeilSpecs = [
    // [lx, ly, lz, w, h, baseOp, seed, driftAmp]
    [0.0, 0.15, 2.35, 16.0, 3.0, 0.42, 0.4, 0.55], // Low horizon dawn-mist bank softly cradling base & roof join
    [1.2, 0.65, 2.55, 13.0, 2.4, 0.28, 2.3, 0.72]  // Restrained lower-flank drift keeping carapace & heads crystal-clear
  ];
  const xuanwuVeils = mistVeilSpecs.map(([lx, ly, lz, w, h, baseOp, seed, driftAmp], i) => {
    const mat = createXuanwuMistVeilMaterial({ fogColor: fogAct1, seed });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(lx, ly, lz);
    mesh.renderOrder = 6;
    xuanwuMesh.add(mesh);
    return { mesh, mat, baseX: lx, baseOp, seed, driftAmp, idx: i };
  });

  let xuanwuLoadStarted = false;
  function ensureXuanwuLoaded() {
    if (xuanwuLoadStarted) return;
    xuanwuLoadStarted = true;
    deferredGltfLoader.load('./models/wudang_xuanwu.glb', (gltf) => {
      if (!gltf || !gltf.scene) return;
      const model = gltf.scene;
      let matchedAny = false;
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
        if (obj.name === 'Tortoise_Carapace' && hasBaked) {
          obj.material = xuanwuMats.carapace;
          obj.renderOrder = 3;
          matchedAny = true;
        } else if (obj.name === 'Tortoise_Body_Head' && hasBaked) {
          obj.material = xuanwuMats.body;
          obj.renderOrder = 4;
          matchedAny = true;
        } else if (obj.name === 'Serpent_Coil' && hasBaked) {
          obj.material = xuanwuMats.serpent;
          obj.renderOrder = 5;
          matchedAny = true;
        } else if (obj.name === 'Cloud_Throne' && hasBaked) {
          obj.material = xuanwuMats.cloud;
          obj.renderOrder = 2;
          matchedAny = true;
        }
      });
      if (matchedAny) {
        xuanwuMesh.add(model);
      }
    }, undefined, () => {});
  }

  // Safe background fallback so Act 3/4 GLBs warm up off the Hero critical path even before scrolling
  setTimeout(() => {
    ensureFeishuLoaded();
    ensureXuanwuLoaded();
  }, 3000);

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
  starPoints.renderOrder = 8;
  xuanwuMesh.add(starPoints);

  const lineMat = new THREE.LineBasicMaterial({ color: 0xe2be78, transparent: true, opacity: 0, depthWrite: false });
  const starLine = new THREE.Line(starGeo, lineMat);
  starLine.renderOrder = 7;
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
  }

  function updateXuanwu(t, dt, camera, currentP, summitMix, curFog, inspectKind) {
    const isInspecting = inspectKind === 'xuanwu';
    if (camera.position.z < -125.0 || isInspecting) ensureXuanwuLoaded();
    const inSummitView = camera.position.z < -164.0 && (summitMix > 0.03 || isInspecting);
    xuanwuInspectMix = THREE.MathUtils.damp(xuanwuInspectMix, isInspecting ? 1.0 : 0.0, 4.0, dt);

    if ((currentP >= 0.75 || isInspecting) && !xuanwuTriggered) {
      xuanwuTriggered = true;
      xuanwuHoldClock = 0;
    }

    if (inSummitView && xuanwuTriggered) {
      xuanwuReveal = Math.min(1.0, xuanwuReveal + dt / 1.15);
      if (xuanwuReveal >= 0.65) markUnlocked('xuanwu_summit');
      if (xuanwuReveal >= 0.98) xuanwuHoldClock += dt;
      // Monumental cloud-born presence: unmistakably legible on vista, crystal-clear sculptural bronze on inspect
      const breath = 0.95 + 0.05 * Math.sin(t * 0.45);
      const holdPhase = isInspecting
        ? 0.97 + 0.03 * Math.sin(t * 0.45)
        : (xuanwuHoldClock < 5.5
          ? 0.94 * breath
          : THREE.MathUtils.lerp(0.94, 0.88, THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.5, 0, 1)) * breath);
      const summitRamp = isInspecting ? 1.0 : THREE.MathUtils.smoothstep(summitMix, 0.04, 0.38);
      const targetStr = holdPhase * summitRamp;
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, targetStr, 4.8, dt);
    } else {
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, 0.0, 4.5, dt);
    }

    for (const m of Object.values(xuanwuMats)) {
      m.uniforms.uTime.value = t;
      m.uniforms.uReveal.value = xuanwuReveal;
      m.uniforms.uStrength.value = xuanwuStrength;
      m.uniforms.uInspectMix.value = xuanwuInspectMix;
      if (curFog) m.uniforms.uFogColor.value.copy(curFog);
    }

    // Animate the 2 restrained lower-horizon dawn mist veils, fading strongly on close-up inspection
    const veilVis = THREE.MathUtils.smoothstep(summitMix, 0.06, 0.42) * Math.max(xuanwuStrength, 0.22 * summitMix);
    for (const v of xuanwuVeils) {
      v.mat.uniforms.uTime.value = t;
      v.mat.uniforms.uOpacity.value = v.baseOp * veilVis * (1.0 - xuanwuInspectMix * 0.68);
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
    updateMasterVignette(t, dt, camera, curFog, inspectKind);
    updateArchPortalTaiji({ dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, camera, curFog, inspectKind);
    updateXuanwu(t, dt, camera, currentP, summitMix, curFog, inspectKind);
  }

  return {
    root, masterVignette, masterHit, MASTER_POS,
    feishuGroup, feishuFlock, feishuHit, FEISHU_PERCH_POS,
    xuanwuMesh, xuanwuHit,
    triggerTaijiMasterPulse, triggerTaijiCloudPulse, triggerFeishuGlide, replayXuanwuApparition,
    getUnlockedWonders: () => Array.from(unlocked),
    update
  };
}
