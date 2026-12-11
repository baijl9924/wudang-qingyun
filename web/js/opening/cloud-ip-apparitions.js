import * as THREE from 'three';
import { TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=2';

/**
 * V2 Cloud-Sea Wudang IP Apparitions Module (100% Zero-AI · Pure Procedural GLSL & Vector Canvas):
 *   1. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门：张三丰太极拨云手)
 *   2. Nanyan Red-and-White Giant Flying Squirrel (南岩绝壁：武当小飞鼠 · 近景栖枝 + 惊鸿滑翔入云海)
 *   3. Tianzhu Summit Sky-Mirror Xuanwu Apparition (天柱金顶：玄武龟蛇 · 云穹天镜水火既济 + 北方七宿)
 */
export function buildCloudIpApparitions({
  scene, archPortalMat, archPortalMesh, interactables, fogAct1,
  maxAniso = 4, isMobile = false, onUnlockWonder = () => {}
}) {
  const root = new THREE.Group();
  root.name = 'WudangCloudIpApparitions';
  scene.add(root);

  const unlocked = new Set();
  function markUnlocked(id) {
    if (unlocked.has(id)) return false;
    unlocked.add(id);
    try { onUnlockWonder(id); } catch (_) {}
    return true;
  }

  /* 1. ARCHWAY TAIJI CLOUD-PARTING VORTEX (张三丰 · 紫霄拱门太极拨云手) */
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

  /* 2. NANYAN CLIFF RED-AND-WHITE GIANT FLYING SQUIRREL (武当小飞鼠 · 红白鼯鼠) */
  const FEISHU_PERCH_POS = new THREE.Vector3(-4.52, TERRACE3_Y + 1.66, -133.0);
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuSanctuary';
  root.add(feishuRoot);

  function makePineNeedleTex() {
    const S = 256, cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    ctx.translate(S * 0.5, S * 0.55);
    for (let ring = 0; ring < 3; ring++) {
      const needles = 24 + ring * 6, rad = 52 + ring * 26, yOff = -ring * 12;
      ctx.strokeStyle = ring === 0 ? 'rgba(14, 34, 28, 0.96)' : (ring === 1 ? 'rgba(24, 54, 44, 0.90)' : 'rgba(42, 74, 58, 0.78)');
      ctx.lineWidth = 2.4 - ring * 0.45;
      ctx.lineCap = 'round';
      for (let i = 0; i < needles; i++) {
        const a = -Math.PI * 0.95 + (i / (needles - 1)) * Math.PI * 0.90;
        const jitter = Math.sin(i * 5.3 + ring * 2.1) * 10;
        ctx.beginPath();
        ctx.moveTo(0, yOff + 8);
        ctx.lineTo(Math.cos(a) * (rad + jitter), yOff + Math.sin(a) * (rad * 0.62 + jitter * 0.5));
        ctx.stroke();
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }

  const pineBarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.88, metalness: 0.02 });
  const pineBronzeCollarMat = new THREE.MeshStandardMaterial({ color: 0xcfa85d, roughness: 0.34, metalness: 0.82 });
  const pineNeedleMat = new THREE.MeshStandardMaterial({
    map: makePineNeedleTex(), transparent: true, alphaTest: 0.14, side: THREE.DoubleSide, roughness: 0.82, metalness: 0.02
  });

  const perchCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 12), pineBronzeCollarMat);
  perchCollar.position.set(-5.50, TERRACE3_Y + 1.07, -133.0);
  feishuRoot.add(perchCollar);

  const mainBough = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.50, TERRACE3_Y + 1.04, -133.0),
    new THREE.Vector3(-5.34, TERRACE3_Y + 1.34, -133.14),
    new THREE.Vector3(-4.95, TERRACE3_Y + 1.54, -133.06),
    new THREE.Vector3(-4.52, TERRACE3_Y + 1.53, -133.00),
    new THREE.Vector3(-4.22, TERRACE3_Y + 1.62, -132.92)
  ]), 18, 0.056, 8, false), pineBarkMat);
  mainBough.castShadow = true;
  const sideTwig = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.18, TERRACE3_Y + 1.44, -133.12),
    new THREE.Vector3(-5.58, TERRACE3_Y + 1.82, -133.42),
    new THREE.Vector3(-5.96, TERRACE3_Y + 1.98, -133.58)
  ]), 10, 0.032, 6, false), pineBarkMat);
  feishuRoot.add(mainBough, sideTwig);

  for (const [px, py, pz, s, rx, ry] of [
    [-5.96, TERRACE3_Y + 2.02, -133.58, 0.92, -0.35, 0.42],
    [-5.62, TERRACE3_Y + 1.88, -133.42, 0.78, -0.25, -0.35],
    [-5.25, TERRACE3_Y + 1.62, -133.24, 0.72, -0.20, 0.75],
    [-4.18, TERRACE3_Y + 1.67, -132.90, 0.64, -0.18, -0.28]
  ]) {
    const fan = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.76), pineNeedleMat);
    fan.position.set(px, py, pz);
    fan.rotation.set(rx, ry, 0);
    feishuRoot.add(fan);
  }

  const feishuGroup = new THREE.Group();
  feishuGroup.name = 'WudangFlyingSquirrel';
  feishuGroup.position.copy(FEISHU_PERCH_POS);
  feishuGroup.rotation.y = 1.05;
  feishuRoot.add(feishuGroup);

  const furChestnutMat = new THREE.MeshStandardMaterial({ color: 0x8e2e20, emissive: 0x2c0d08, emissiveIntensity: 0.12, roughness: 0.80, metalness: 0.02 });
  const furCreamMat = new THREE.MeshStandardMaterial({ color: 0xf6efe1, emissive: 0x4a3e2c, emissiveIntensity: 0.10, roughness: 0.84, metalness: 0.02 });
  const furInkMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.28, metalness: 0.12 });
  const eyeGlintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bodyPivot = new THREE.Group();
  feishuGroup.add(bodyPivot);

  const torsoGeo = new THREE.SphereGeometry(0.145, 16, 12);
  torsoGeo.scale(0.95, 0.86, 1.85);
  const torso = new THREE.Mesh(torsoGeo, furChestnutMat);
  torso.position.set(0, 0.08, 0.0);
  torso.castShadow = true;

  const bellyGeo = new THREE.SphereGeometry(0.128, 14, 10);
  bellyGeo.scale(0.88, 0.62, 1.65);
  const belly = new THREE.Mesh(bellyGeo, furCreamMat);
  belly.position.set(0, 0.025, 0.03);
  const ruffGeo = new THREE.SphereGeometry(0.102, 12, 10);
  ruffGeo.scale(1.04, 0.82, 0.95);
  const ruff = new THREE.Mesh(ruffGeo, furCreamMat);
  ruff.position.set(0, 0.125, 0.175);
  bodyPivot.add(torso, belly, ruff);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.175, 0.235);
  bodyPivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.105, 14, 12);
  headGeo.scale(1.06, 0.94, 1.12);
  const crownPatchGeo = new THREE.SphereGeometry(0.088, 12, 10);
  crownPatchGeo.scale(0.92, 0.62, 0.96);
  const crownPatch = new THREE.Mesh(crownPatchGeo, furChestnutMat);
  crownPatch.position.set(0, 0.048, -0.02);
  headPivot.add(new THREE.Mesh(headGeo, furCreamMat), crownPatch);

  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), furChestnutMat);
    ear.scale.set(0.72, 1.38, 0.56);
    ear.position.set(sd * 0.068, 0.092, -0.015);
    ear.rotation.set(-0.14, 0, sd * -0.26);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), furCreamMat);
    earIn.scale.set(0.68, 1.25, 0.45);
    earIn.position.set(sd * 0.068, 0.088, 0.002);
    earIn.rotation.copy(ear.rotation);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), furInkMat);
    eye.position.set(sd * 0.056, 0.016, 0.086);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), eyeGlintMat);
    glint.position.set(sd * 0.059, 0.024, 0.102);
    headPivot.add(ear, earIn, eye, glint);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), furInkMat);
  nose.position.set(0, -0.008, 0.116);
  headPivot.add(nose);

  for (const [px, py, pz] of [[-0.075, -0.015, 0.16], [0.075, -0.015, 0.16], [-0.085, -0.025, -0.14], [0.085, -0.025, -0.14]]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), furChestnutMat);
    paw.scale.set(0.9, 0.65, 1.3);
    paw.position.set(px, py, pz);
    bodyPivot.add(paw);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.06, -0.23);
  bodyPivot.add(tailPivot);

  const tailPlume = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0), new THREE.Vector3(0, 0.06, -0.18),
    new THREE.Vector3(0, 0.16, -0.36), new THREE.Vector3(0, 0.22, -0.52)
  ]), 12, 0.058, 8, false), furChestnutMat);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.060, 10, 8), furCreamMat);
  tailTip.scale.set(0.95, 0.95, 1.45);
  tailTip.position.set(0, 0.22, -0.53);
  tailPivot.add(tailPlume, tailTip);

  // Morphing Patagium Gliding Wing Membrane (tucked snug when perched, unfurls cleanly to 0.86m kite in glide!)
  function buildPatagiumGeometry() {
    const spanSegs = 8;
    const chordSegs = 6;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (const side of [-1, 1]) {
      const base = positions.length / 3;
      for (let i = 0; i <= spanSegs; i++) {
        const s = i / spanSegs; // 0 = body flank -> 1 = wingtip edge
        const x = side * (0.095 + s * 0.34);
        const leadZ = 0.22 - s * 0.05 + Math.sin(s * Math.PI) * 0.06;
        const trailZ = -0.23 + s * 0.06 - Math.sin(s * Math.PI) * 0.05;
        for (let j = 0; j <= chordSegs; j++) {
          const c = j / chordSegs; // 0 = front -> 1 = rear
          const z = leadZ + (trailZ - leadZ) * c;
          const arch = Math.sin(s * Math.PI) * 0.025 + Math.sin(c * Math.PI) * 0.018;
          positions.push(x, 0.055 + arch, z);
          uvs.push(s, c);
        }
      }
      const stride = chordSegs + 1;
      for (let i = 0; i < spanSegs; i++) {
        for (let j = 0; j < chordSegs; j++) {
          const a = base + i * stride + j;
          const b = a + stride;
          const c = a + 1;
          const d = b + 1;
          if (side > 0) indices.push(a, c, b, c, d, b);
          else indices.push(a, b, c, c, b, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const patagiumMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uGlideMix: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0044 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlideMix;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec3 p = position;
        float s = uv.x;
        // Tuck membrane cleanly along flanks when perched; unfurl with live aerodynamic camber when gliding!
        float sx = mix(0.24, 1.08, uGlideMix);
        p.x *= sx;
        float flutter = sin(uTime * 10.5 - uv.y * 5.2 + s * 2.4) * 0.024 * s * uGlideMix;
        float camber = sin(s * 3.14159) * 0.048 * uGlideMix;
        p.y += camber + flutter - (1.0 - uGlideMix) * 0.032 * s;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlideMix;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        float s = vUv.x;
        float c = vUv.y;
        // Chestnut-vermilion coat fading into iconic cream-white backlit fringe along wing edges!
        vec3 chestnut = vec3(0.46, 0.11, 0.07);
        vec3 creamEdge = vec3(0.95, 0.89, 0.78);
        float rimBand = smoothstep(0.68, 0.98, s) * 0.75 + smoothstep(0.84, 1.0, c) * 0.35;
        vec3 col = mix(chestnut, creamEdge, clamp(rimBand, 0.0, 0.92));
        // Warm golden sunlit translucency glowing through the outstretched wing membrane during glide!
        col += vec3(0.42, 0.22, 0.08) * sin(s * 3.14159) * uGlideMix * 0.65;
        float edgeMask = 1.0 - smoothstep(0.92, 1.0, s) * 0.35;
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * 0.55;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.45));
        gl_FragColor = vec4(col, clamp(edgeMask, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const patagiumMesh = new THREE.Mesh(buildPatagiumGeometry(), patagiumMat);
  bodyPivot.add(patagiumMesh);

  // Generous invisible raycast hit sphere on the perched squirrel (effortless click on desktop & touch!)
  const feishuHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  feishuHit.position.set(0, 0.18, 0);
  feishuHit.userData = { kind: 'feishu' };
  feishuGroup.add(feishuHit);
  interactables.push(feishuHit);

  // 2C. Dynamic Cloud-Mist Slipstream Ribbon Trail behind the gliding squirrel
  const TRAIL_SEGS = 28;
  const trailPos = new Float32Array((TRAIL_SEGS + 1) * 2 * 3);
  const trailUvs = new Float32Array((TRAIL_SEGS + 1) * 2 * 2);
  const trailIdx = [];
  for (let i = 0; i <= TRAIL_SEGS; i++) {
    const u = i / TRAIL_SEGS;
    trailUvs[i * 4 + 0] = u; trailUvs[i * 4 + 1] = 0;
    trailUvs[i * 4 + 2] = u; trailUvs[i * 4 + 3] = 1;
    if (i < TRAIL_SEGS) {
      const a = i * 2;
      trailIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
  trailGeo.setIndex(trailIdx);

  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float across = sin(vUv.y * 3.14159);
        float along = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.28, 1.0, vUv.x));
        float wisp = 0.72 + 0.28 * sin(vUv.x * 22.0 - uTime * 4.0);
        float a = across * across * along * wisp * uOpacity * 0.84;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.94, 0.96, 0.98), vec3(1.06, 0.88, 0.56), smoothstep(0.0, 0.55, 1.0 - vUv.x));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.visible = false;
  feishuRoot.add(trailMesh);

  // Sweeping 3D Catmull-Rom Cloud-Gorge Glide Path (frames dramatically in front of cliff & skims Nanyan Cloud Sea!)
  const feishuGlideCurve = new THREE.CatmullRomCurve3([
    FEISHU_PERCH_POS.clone(),
    new THREE.Vector3(-3.35, TERRACE3_Y + 2.32, -135.4),
    new THREE.Vector3(-6.20, TERRACE3_Y + 1.92, -140.2),
    new THREE.Vector3(-11.80, TERRACE3_Y + 0.65, -144.8),
    new THREE.Vector3(-12.60, TERRACE3_Y + 0.28, -138.6),
    new THREE.Vector3(-8.20, TERRACE3_Y + 1.68, -133.4),
    FEISHU_PERCH_POS.clone()
  ]);

  let feishuState = 'perched'; // 'perched' | 'gliding'
  let feishuGlideT = 0;
  let feishuGlideMix = 0;
  const FEISHU_GLIDE_DUR = 5.4;
  const trailHistory = Array.from({ length: TRAIL_SEGS + 1 }, () => FEISHU_PERCH_POS.clone());
  const _fPos = new THREE.Vector3();
  const _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3();
  const _fSide = new THREE.Vector3();
  const _fUp = new THREE.Vector3(0, 1, 0);

  function triggerFeishuGlide() {
    markUnlocked('feishu_nanyan');
    feishuState = 'gliding';
    feishuGlideT = 0;
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      trailHistory[i].copy(FEISHU_PERCH_POS);
    }
    trailMesh.visible = true;
  }

  function updateFeishu(t, dt, camera) {
    const inNanyan = camera.position.z < -105.0 && camera.position.z > -176.0;
    feishuRoot.visible = inNanyan;
    if (!inNanyan) return;

    patagiumMat.uniforms.uTime.value = t;
    trailMat.uniforms.uTime.value = t;

    if (feishuState === 'gliding') {
      feishuGlideT += dt / FEISHU_GLIDE_DUR;
      if (feishuGlideT >= 1.0) {
        feishuState = 'perched';
        feishuGlideT = 0;
        feishuGroup.position.copy(FEISHU_PERCH_POS);
        feishuGroup.rotation.set(0, 1.05, 0);
      } else {
        // Smooth ease-in-out acceleration with natural swoop momentum
        const u = feishuGlideT;
        const easeU = u < 0.12
          ? (u / 0.12) * (u / 0.12) * 0.12
          : (u > 0.86 ? 1.0 - Math.pow((1.0 - u) / 0.14, 2) * 0.14 : u);
        feishuGlideCurve.getPoint(THREE.MathUtils.clamp(easeU, 0, 1), _fPos);
        feishuGlideCurve.getPoint(THREE.MathUtils.clamp(easeU + 0.015, 0, 1), _fNext);
        feishuGroup.position.copy(_fPos);
        feishuGroup.lookAt(_fNext);

        // Authentic inward bank angle during the sweeping chasm turn
        const bank = Math.sin(u * Math.PI) * 0.44;
        feishuGroup.rotateZ(bank);

        // Unfurl gliding membrane swiftly on launch, fold smoothly on landing flare
        const targetGlide = THREE.MathUtils.smoothstep(u, 0.02, 0.14) * (1.0 - THREE.MathUtils.smoothstep(u, 0.84, 0.98));
        feishuGlideMix = THREE.MathUtils.damp(feishuGlideMix, targetGlide, 9.0, dt);

        // Stream tail straight behind as an aerodynamic stabilizer
        tailPivot.rotation.x = THREE.MathUtils.damp(tailPivot.rotation.x, -0.32, 7.0, dt);
        headPivot.rotation.set(0.08, 0, 0);

        // Shift slipstream trail ring buffer & write ribbon vertices
        for (let i = TRAIL_SEGS; i > 0; i--) {
          trailHistory[i].copy(trailHistory[i - 1]);
        }
        trailHistory[0].copy(_fPos);

        const posArr = trailGeo.attributes.position.array;
        for (let i = 0; i <= TRAIL_SEGS; i++) {
          const cur = trailHistory[i];
          const prev = trailHistory[Math.max(0, i - 1)];
          const next = trailHistory[Math.min(TRAIL_SEGS, i + 1)];
          _fTan.subVectors(prev, next);
          if (_fTan.lengthSq() < 1e-6) _fTan.set(0, 0, -1);
          _fTan.normalize();
          _fSide.crossVectors(_fTan, _fUp).normalize();
          const halfW = (0.28 + (i / TRAIL_SEGS) * 0.24) * feishuGlideMix;
          const pIdx = i * 6;
          posArr[pIdx + 0] = cur.x - _fSide.x * halfW;
          posArr[pIdx + 1] = cur.y + 0.05;
          posArr[pIdx + 2] = cur.z - _fSide.z * halfW;
          posArr[pIdx + 3] = cur.x + _fSide.x * halfW;
          posArr[pIdx + 4] = cur.y + 0.05;
          posArr[pIdx + 5] = cur.z + _fSide.z * halfW;
        }
        trailGeo.attributes.position.needsUpdate = true;
        trailMat.uniforms.uOpacity.value = Math.sin(u * Math.PI) * 0.95;
      }
    } else {
      // Perched: gentle breathing, playful curious head look toward viewer, subtle tail sway
      feishuGlideMix = THREE.MathUtils.damp(feishuGlideMix, 0.0, 7.0, dt);
      feishuGroup.position.set(
        FEISHU_PERCH_POS.x,
        FEISHU_PERCH_POS.y + Math.sin(t * 2.4) * 0.012,
        FEISHU_PERCH_POS.z
      );
      feishuGroup.rotation.set(0, 1.05 + Math.sin(t * 0.65) * 0.06, 0);
      headPivot.rotation.y = Math.sin(t * 1.15) * 0.24;
      headPivot.rotation.z = Math.sin(t * 0.85 + 0.8) * 0.09;
      tailPivot.rotation.x = THREE.MathUtils.damp(tailPivot.rotation.x, 0.22 + Math.sin(t * 1.8) * 0.08, 6.0, dt);
      trailMat.uniforms.uOpacity.value = THREE.MathUtils.damp(trailMat.uniforms.uOpacity.value, 0.0, 5.0, dt);
      if (trailMat.uniforms.uOpacity.value < 0.01) trailMesh.visible = false;
    }
    patagiumMat.uniforms.uGlideMix.value = feishuGlideMix;
  }

  /* ==========================================================================
     3. TIANZHU SUMMIT SKY-MIRROR XUANWU APPARITION (玄武龟蛇 · 云穹天镜水火既济)
        Soars cleanly above the 1612M Golden Hall eaves & reflects in mirrorTerrace4!
        100% Pure Algorithmic Vector Engraving CanvasTexture + FBM Dawn Cloud Shader!
     ========================================================================== */
  function makeXuanwuCloudMaskTex() {
    const W = 1024;
    const H = 512;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    // Opaque black canvas ensures WebGL UNPACK_PREMULTIPLY_ALPHA=false preserves exact soft R/G/B gradients!
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // Channel convention:
    //   R = sculpted cloud volume mass (tortoise + coiling serpent + auspicious clouds)
    //   G = crisp Han/Ming woodblock golden line-art engraving details
    //   B = Northern Seven Mansions Constellation (北方玄武七宿：斗牛女虚危室壁)
    const drawCloudSoft = (drawFn, blurAlpha = 0.36) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [lw, a] of [[44, blurAlpha * 0.36], [24, blurAlpha * 0.58], [10, blurAlpha * 0.92]]) {
        ctx.strokeStyle = `rgba(255, 0, 0, ${a.toFixed(3)})`;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawFn();
        ctx.stroke();
      }
      ctx.restore();
    };

    // 1. Auspicious curling cloud sea scrolls cradling the Xuanwu base (祥云托座)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const baseScrolls = [
      [250, 392, 130, 34], [410, 412, 165, 42], [590, 412, 165, 42], [758, 390, 128, 34]
    ];
    for (const [cx, cy, rx, ry] of baseScrolls) {
      const g = ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx);
      g.addColorStop(0, 'rgba(235, 0, 0, 0.58)');
      g.addColorStop(0.65, 'rgba(180, 0, 0, 0.22)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Mythical Xuanwu Tortoise Shell & Noble Dragon-Tortoise Silhouette (玄武灵龟)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Domed carapace volume (soft R glow)
    const shellGrad = ctx.createRadialGradient(508, 305, 18, 508, 326, 178);
    shellGrad.addColorStop(0, 'rgba(255, 0, 0, 0.85)');
    shellGrad.addColorStop(0.62, 'rgba(215, 0, 0, 0.52)');
    shellGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.moveTo(356, 366);
    ctx.bezierCurveTo(372, 232, 646, 232, 662, 366);
    ctx.quadraticCurveTo(508, 392, 356, 366);
    ctx.closePath();
    ctx.fill();

    // Tortoise neck & noble raised head facing left-upward (龙首龟身仰望腾蛇)
    const drawTortoiseHead = () => {
      ctx.beginPath();
      ctx.moveTo(392, 340);
      ctx.bezierCurveTo(340, 324, 306, 276, 292, 240);
      ctx.bezierCurveTo(282, 214, 302, 198, 336, 206);
      ctx.bezierCurveTo(354, 210, 364, 224, 348, 244);
      ctx.bezierCurveTo(334, 260, 348, 286, 396, 314);
    };
    drawCloudSoft(drawTortoiseHead, 0.42);

    // 3. Coiling Celestial Serpent (腾蛇盘绕龟背，首向灵龟，构成经典汉明“龟蛇合体”S形太极势！)
    const drawSerpentSpine = () => {
      ctx.beginPath();
      ctx.moveTo(668, 356);
      ctx.bezierCurveTo(732, 332, 742, 258, 676, 234);
      ctx.bezierCurveTo(614, 212, 578, 276, 514, 278);
      ctx.bezierCurveTo(446, 280, 422, 204, 476, 162);
      ctx.bezierCurveTo(524, 124, 594, 136, 616, 174);
      ctx.bezierCurveTo(632, 202, 598, 228, 560, 214);
      // Graceful arched neck curving back left to gaze at the tortoise head!
      ctx.bezierCurveTo(526, 200, 492, 184, 446, 196);
    };
    drawCloudSoft(drawSerpentSpine, 0.50);

    // Flowing celestial cloud ribbons streaming left & right from the Xuanwu emblem
    const drawCloudStreamL = () => {
      ctx.beginPath();
      ctx.moveTo(270, 344);
      ctx.bezierCurveTo(212, 348, 178, 312, 124, 322);
      ctx.bezierCurveTo(86, 328, 72, 356, 114, 368);
    };
    const drawCloudStreamR = () => {
      ctx.beginPath();
      ctx.moveTo(736, 336);
      ctx.bezierCurveTo(796, 338, 836, 304, 892, 316);
      ctx.bezierCurveTo(932, 324, 944, 352, 898, 366);
    };
    drawCloudSoft(drawCloudStreamL, 0.34);
    drawCloudSoft(drawCloudStreamR, 0.34);

    // 4. Crisp Ming Woodblock Golden Line-Art Engraving (G channel — gives instant unmistakable silhouette!)
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.92)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Carapace arch & Luoshu hexagonal plates (八卦洛书龟甲纹)
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(356, 364);
    ctx.bezierCurveTo(372, 232, 646, 232, 662, 364);
    ctx.quadraticCurveTo(508, 388, 356, 364);
    ctx.stroke();

    ctx.lineWidth = 3.2;
    const drawHex = (hx, hy, hr) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 6;
        const px = hx + Math.cos(a) * hr;
        const py = hy + Math.sin(a) * hr * 0.78;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    };
    drawHex(508, 314, 42);
    drawHex(438, 332, 34);
    drawHex(578, 332, 34);
    drawHex(468, 274, 28);
    drawHex(548, 274, 28);

    // Tortoise head & sweeping dragon whiskers
    ctx.lineWidth = 3.8;
    drawTortoiseHead();
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(298, 224);
    ctx.bezierCurveTo(260, 214, 236, 232, 210, 222);
    ctx.moveTo(304, 236);
    ctx.bezierCurveTo(268, 246, 248, 266, 222, 262);
    ctx.stroke();
    // Tortoise eye highlight
    ctx.fillStyle = 'rgba(0, 255, 0, 0.95)';
    ctx.beginPath(); ctx.arc(316, 222, 4.5, 0, Math.PI * 2); ctx.fill();

    // Coiling serpent twin-contour woodblock lines & subtle crest head
    ctx.lineWidth = 5.6;
    drawSerpentSpine();
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(446, 196);
    ctx.bezierCurveTo(426, 188, 408, 194, 398, 204);
    ctx.bezierCurveTo(410, 212, 428, 214, 446, 206);
    ctx.stroke();
    // Serpent eye & delicate crown wisp
    ctx.beginPath(); ctx.arc(424, 198, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(436, 190);
    ctx.quadraticCurveTo(454, 168, 480, 172);
    ctx.stroke();

    // Flowing ruyi cloud-scroll lines flanking base
    ctx.lineWidth = 2.4;
    drawCloudStreamL(); ctx.stroke();
    drawCloudStreamR(); ctx.stroke();

    // Subtle sacred Taiji energy halo uniting the gaze between tortoise (316,222) and serpent (424,198)
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = 'rgba(0, 220, 0, 0.65)';
    ctx.beginPath();
    ctx.arc(374, 212, 24, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Northern Seven Mansions Constellation (北方玄武七宿：斗、牛、女、虚、危、室、壁 — B channel!)
    const mansions = [
      // Left sky arc (斗、牛、女)
      [[128, 152], [164, 126], [208, 118], [244, 140], [282, 112], [326, 98]],
      // Right sky arc (虚、危、室、壁)
      [[664, 96], [712, 110], [758, 92], [804, 118], [848, 108], [892, 142]]
    ];
    ctx.strokeStyle = 'rgba(0, 0, 255, 0.58)';
    ctx.lineWidth = 1.8;
    for (const chain of mansions) {
      ctx.beginPath();
      chain.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      for (const [sx, sy] of chain) {
        const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, 14);
        sg.addColorStop(0, 'rgba(0, 0, 255, 1.0)');
        sg.addColorStop(0.35, 'rgba(0, 0, 255, 0.55)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = maxAniso;
    return tex;
  }

  const xuanwuMaskTex = makeXuanwuCloudMaskTex();
  const SUMMIT_CENTER_Z = -206.0;
  const XUANWU_ARC_R = 25.8;

  const xuanwuMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    uniforms: {
      uMask: { value: xuanwuMaskTex }, uTime: { value: 0 },
      uReveal: { value: 0 }, uStrength: { value: 0 }, uFogColor: { value: fogAct1.clone() }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMask;
      uniform float uTime;
      uniform float uReveal;
      uniform float uStrength;
      uniform vec3 uFogColor;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.04 + vec2(1.9, 4.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uStrength < 0.004 || uReveal < 0.004) discard;
        // BackSide CylinderGeometry needs flipped X so tortoise faces left cleanly!
        vec2 uv = vec2(1.0 - vUv.x, vUv.y);
        // Gentle living sky-cloud breath undulation
        vec2 drift = vec2(
          sin(uv.y * 10.0 + uTime * 0.48) * 0.004,
          cos(uv.x * 12.0 - uTime * 0.36) * 0.004
        );
        vec3 mask = texture2D(uMask, clamp(uv + drift, 0.002, 0.998)).rgb;
        float cloudVol = mask.r;
        float lineArt  = mask.g;
        float stars    = mask.b;

        // Multi-octave sunrise cloud turbulence sculpting the Xuanwu out of real mist!
        float n1 = fbm(uv * vec2(7.5, 4.2) + vec2(uTime * 0.045, -uTime * 0.022));
        float n2 = fbm(uv * vec2(15.0, 8.0) - vec2(uTime * 0.032, uTime * 0.026));
        float cloudTex = n1 * 0.65 + n2 * 0.35;

        // Organic radial + FBM condensation reveal (云聚成形!) with warm golden rim frontier
        float rad = length((uv - vec2(0.50, 0.44)) * vec2(1.15, 1.35));
        float field = rad * 0.52 + cloudTex * 0.48;
        float front = uReveal * 1.28 - 0.08;
        float keep = smoothstep(field - 0.10, field + 0.08, front);
        float rimFront = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.10, front)) * (1.0 - smoothstep(0.88, 1.0, uReveal));

        // Soft feathered arc edges so ZERO rectangular boundary ever shows against the sky
        float edgeFade = smoothstep(0.0, 0.14, uv.x) * smoothstep(0.0, 0.14, 1.0 - uv.x)
                       * smoothstep(0.0, 0.18, uv.y) * smoothstep(0.0, 0.16, 1.0 - uv.y);

        // Water-Fire Harmony Palette (水火既济): deep Xuan-indigo storm-cloud mass + burnished antique gold engraving!
        // High contrast against the bright warm pearl summit sky so both sky apparition & mirror reflection read unmistakably.
        vec3 deepXuan    = vec3(0.08, 0.14, 0.24);
        vec3 midSlate    = vec3(0.18, 0.28, 0.42);
        vec3 antiqueGold = vec3(0.84, 0.58, 0.20);
        vec3 sunlitGold  = vec3(1.16, 0.84, 0.34);

        float sculptedCloud = cloudVol * (0.56 + 0.68 * cloudTex);
        float engravedGold  = lineArt * (0.72 + 0.28 * sin(uv.x * 8.0 - uTime * 0.85 + uv.y * 5.0));
        float starTwinkle   = stars * (0.68 + 0.32 * sin(uTime * 2.4 + uv.x * 40.0 + uv.y * 24.0));

        vec3 col = mix(deepXuan, midSlate, smoothstep(0.24, 0.82, cloudTex * 0.72 + uv.y * 0.28));
        // Subtle warm bronze underside highlight along sunlit cloud curls
        col = mix(col, antiqueGold, smoothstep(0.58, 0.94, cloudTex) * cloudVol * 0.48);
        // Crisp burnished antique gold woodblock linework popping over the dark Xuan-indigo cloud relief
        col = mix(col, sunlitGold, clamp(engravedGold * 0.94 + rimFront * 0.85, 0.0, 1.0));
        col = mix(col, vec3(0.92, 0.70, 0.28), clamp(starTwinkle * 0.85, 0.0, 0.92));

        float alpha = (sculptedCloud * 0.68 + engravedGold * 0.92 + starTwinkle * 0.88 + rimFront * cloudVol * 0.55)
                    * keep * edgeFade * uStrength;
        alpha = clamp(alpha, 0.0, 0.90);
        if (alpha < 0.006) discard;

        col = mix(col, uFogColor, 0.08);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const xuanwuMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(XUANWU_ARC_R, XUANWU_ARC_R, 10.6, isMobile ? 36 : 56, 1, true, Math.PI - 0.58, 1.16),
    xuanwuMat
  );
  xuanwuMesh.position.set(0, TERRACE4_Y + 11.3, SUMMIT_CENTER_Z);
  xuanwuMesh.renderOrder = 3;
  xuanwuMesh.visible = false;
  root.add(xuanwuMesh);

  const xuanwuHit = new THREE.Mesh(
    new THREE.CylinderGeometry(XUANWU_ARC_R - 0.3, XUANWU_ARC_R - 0.3, 9.4, 16, 1, true, Math.PI - 0.42, 0.84),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  xuanwuHit.position.set(0, TERRACE4_Y + 11.3, SUMMIT_CENTER_Z);
  xuanwuHit.userData = { kind: 'xuanwu' };
  xuanwuHit.visible = false;
  root.add(xuanwuHit);
  interactables.push(xuanwuHit);

  let xuanwuTriggered = false, xuanwuReveal = 0, xuanwuHoldClock = 0, xuanwuStrength = 0;

  function replayXuanwuApparition() {
    xuanwuTriggered = true;
    xuanwuReveal = 0.05;
    xuanwuHoldClock = 0;
    markUnlocked('xuanwu_summit');
  }

  function updateXuanwu(t, dt, camera, currentP, summitMix, curFog) {
    const inSummitView = camera.position.z < -168.0 && summitMix > 0.04;
    xuanwuMat.uniforms.uTime.value = t;
    if (curFog) xuanwuMat.uniforms.uFogColor.value.copy(curFog);

    if (currentP >= 0.82 && !xuanwuTriggered) {
      xuanwuTriggered = true;
      xuanwuHoldClock = 0;
    }

    if (inSummitView && xuanwuTriggered) {
      xuanwuReveal = Math.min(1.0, xuanwuReveal + dt / 2.35);
      if (xuanwuReveal >= 0.65) markUnlocked('xuanwu_summit');
      if (xuanwuReveal >= 0.98) xuanwuHoldClock += dt;
      const holdPhase = xuanwuHoldClock < 5.5
        ? 0.94
        : THREE.MathUtils.lerp(0.94, 0.72, THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.2, 0, 1));
      const targetStr = holdPhase * THREE.MathUtils.smoothstep(summitMix, 0.08, 0.58);
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, targetStr, 3.6, dt);
    } else {
      xuanwuStrength = THREE.MathUtils.damp(xuanwuStrength, 0.0, 4.5, dt);
    }

    xuanwuMat.uniforms.uReveal.value = xuanwuReveal;
    xuanwuMat.uniforms.uStrength.value = xuanwuStrength;
    const vis = xuanwuStrength > 0.01;
    xuanwuMesh.visible = vis;
    xuanwuHit.visible = vis;
  }

  function update({ t, dt, gateActive, camera, raycaster, mouseNdc, currentP, summitMix, curFog }) {
    updateArchPortalTaiji({ dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, camera);
    updateXuanwu(t, dt, camera, currentP, summitMix, curFog);
  }

  return {
    root, feishuGroup, feishuHit, FEISHU_PERCH_POS, xuanwuMesh, xuanwuHit,
    triggerTaijiCloudPulse, triggerFeishuGlide, replayXuanwuApparition,
    getUnlockedWonders: () => Array.from(unlocked),
    update
  };
}
