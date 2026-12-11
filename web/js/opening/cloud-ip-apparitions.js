import * as THREE from 'three';
import { TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z1 } from './scene-data.js?v=3';

/**
 * V3 Cloud-Sea Wudang IP Apparitions Module (100% Zero-AI · Pure Procedural GLSL & Vector Ink Canvas):
 *   1A. Left Cloud-Sea Song-Ink Master Vignette (第一境游廊左窗借景：云深见势 · 武当宗师一招半式)
 *   1B. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门内：张三丰太极拨云手)
 *   2.  Nanyan Trio of 3 Sleek Distant Aerodynamic Gliding Flying Squirrels (第三境南岩云壑：三蝠掠云 · 红白鼯鼠)
 *   3.  Tianzhu Summit Song-Ink Storm-Cloud Xuanwu Apparition (第四境天柱金顶：玄墨厚云龟蛇 · 暗金脊光 · 云深半藏)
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

  /* 1A. ACT 1 LEFT CLOUD-SEA SONG-INK MASTER VIGNETTE (云深见势 · 宗师一招半式) */
  function makeMasterVignetteTex() {
    const W = 1024, H = 768, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const cliffGrad = ctx.createLinearGradient(280, 490, 520, 740);
    cliffGrad.addColorStop(0, 'rgba(235, 0, 0, 0.92)');
    cliffGrad.addColorStop(0.55, 'rgba(175, 0, 0, 0.65)');
    cliffGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(190, 710); ctx.lineTo(246, 590); ctx.lineTo(312, 548); ctx.lineTo(368, 532);
    ctx.lineTo(448, 538); ctx.lineTo(506, 560); ctx.lineTo(568, 636); ctx.lineTo(610, 720);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 0, 0, 0.45)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of [[310, 558, 275, 650], [362, 544, 336, 658], [428, 548, 412, 646], [486, 566, 514, 656]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(225, 0, 0, 0.90)'; ctx.lineJoin = 'round'; ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(298, 554); ctx.bezierCurveTo(266, 482, 232, 412, 258, 338); ctx.bezierCurveTo(276, 286, 332, 258, 412, 254);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(256, 414); ctx.bezierCurveTo(212, 396, 174, 392, 134, 410);
    ctx.moveTo(314, 286); ctx.bezierCurveTo(366, 266, 418, 236, 472, 244);
    ctx.stroke();

    const drawPinePad = (px, py, rx, ry) => {
      const pg = ctx.createRadialGradient(px, py - ry * 0.2, 4, px, py, rx);
      pg.addColorStop(0, 'rgba(220, 0, 0, 0.88)'); pg.addColorStop(0.68, 'rgba(170, 0, 0, 0.52)'); pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(px, py, rx, ry, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.65)'; ctx.lineWidth = 2.0;
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * 0.92 + (i / 15) * Math.PI * 0.84;
        ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * rx * 0.25, py + ry * 0.25); ctx.lineTo(px + Math.cos(a) * rx * 1.08, py + Math.sin(a) * ry * 1.15); ctx.stroke();
      }
    };
    drawPinePad(426, 246, 74, 24); drawPinePad(352, 252, 62, 22); drawPinePad(282, 286, 56, 20); drawPinePad(164, 400, 58, 20);

    // Taoist Master Silhouette in Taiji "云手 / 白鹤亮翅" stance (道髻大袖道袍, NO cartoon face!)
    ctx.fillStyle = 'rgba(245, 0, 0, 0.96)';
    ctx.beginPath();
    ctx.moveTo(418, 538); ctx.bezierCurveTo(404, 496, 408, 452, 424, 408); ctx.lineTo(448, 396);
    ctx.bezierCurveTo(464, 434, 480, 482, 498, 534); ctx.quadraticCurveTo(458, 544, 418, 538); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(438, 392, 22, 32, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(441, 344, 15.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(437, 326, 7.5, 9.5, -0.2, 0, Math.PI * 2); ctx.fill();

    ctx.beginPath();
    ctx.moveTo(448, 378); ctx.bezierCurveTo(486, 368, 524, 348, 558, 336);
    ctx.bezierCurveTo(564, 344, 552, 362, 534, 386); ctx.bezierCurveTo(506, 418, 474, 422, 446, 404); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(426, 382); ctx.bezierCurveTo(392, 392, 366, 412, 348, 424);
    ctx.bezierCurveTo(356, 440, 382, 448, 414, 426); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(225, 0, 0, 0.84)'; ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(422, 434);
    ctx.bezierCurveTo(382, 446, 344, 466, 294, 456);
    ctx.moveTo(424, 442);
    ctx.bezierCurveTo(388, 462, 356, 488, 316, 486);
    ctx.stroke();

    // 4. "一招半式" Flowing Calligraphic Taiji Cloud-Hand Qi Arcs (G channel — animated flow in GLSL!)
    const drawQiRibbon = (drawFn, peakW) => {
      for (const [lw, a] of [[peakW * 3.0, 0.22], [peakW * 1.6, 0.44], [peakW * 0.72, 0.88]]) {
        ctx.strokeStyle = `rgba(0, 255, 0, ${a.toFixed(3)})`;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        drawFn();
        ctx.stroke();
      }
    };
    // Primary sweeping Taiji S-curve arc unfurling from the master's right/left cloud-hand sleeves
    drawQiRibbon(() => {
      ctx.beginPath();
      ctx.moveTo(348, 424);
      ctx.bezierCurveTo(386, 486, 496, 482, 558, 336);
      ctx.bezierCurveTo(604, 232, 742, 236, 788, 326);
      ctx.bezierCurveTo(826, 400, 746, 486, 636, 464);
    }, 8.5);
    // Secondary whisper sword-qi / cloud-echo outer arc
    drawQiRibbon(() => {
      ctx.beginPath();
      ctx.moveTo(564, 332);
      ctx.bezierCurveTo(638, 286, 728, 298, 760, 368);
      ctx.bezierCurveTo(786, 424, 720, 496, 588, 514);
    }, 4.8);

    // 5. Delicate Silver-Pearl Backlit Contour Edge (B channel)
    ctx.strokeStyle = 'rgba(0, 0, 255, 0.76)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(446, 330);
    ctx.bezierCurveTo(466, 344, 486, 362, 558, 336);
    ctx.moveTo(454, 404);
    ctx.bezierCurveTo(472, 444, 486, 488, 498, 532);
    ctx.moveTo(312, 548);
    ctx.lineTo(368, 532);
    ctx.lineTo(448, 538);
    ctx.stroke();

    ctx.restore();
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = maxAniso;
    return tex;
  }

  const masterTex = makeMasterVignetteTex();
  const masterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: masterTex }, uTime: { value: 0 },
      uPulse: { value: 0 }, uOpacity: { value: 0 }, uFogColor: { value: fogAct1.clone() }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      uniform vec3 uFogColor;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(1.9, 3.7); a *= 0.5; }
        return v;
      }

      void main() {
        if (uOpacity < 0.006) discard;
        // Subtle living wind sway on sleeves, sash & pine needles
        vec2 sway = vec2(
          sin(uTime * 0.95 + vUv.y * 6.5) * 0.0032 * smoothstep(0.25, 0.85, vUv.y),
          cos(uTime * 0.72 + vUv.x * 5.0) * 0.0022 * smoothstep(0.30, 0.80, vUv.x)
        );
        vec3 m = texture2D(uMap, clamp(vUv + sway, 0.002, 0.998)).rgb;
        float inkMass = m.r;
        float qiArc   = m.g;
        float rimEdge = m.b;

        // Traveling Taiji cloud-hand stroke wave ("起势 -> 云手划弧 -> 收势")
        float flowWave = 0.5 + 0.5 * sin(vUv.x * 11.5 - vUv.y * 4.5 - uTime * 1.55);
        float flowWave2 = 0.5 + 0.5 * sin(vUv.x * 18.0 + vUv.y * 8.0 - uTime * 2.2);
        float qiFlow = qiArc * (0.28 + 0.72 * smoothstep(0.18, 0.86, flowWave * 0.7 + flowWave2 * 0.3) + uPulse * 0.55);

        // Foreground rolling valley clouds gently veiling the lower robes & intermittently drifting past!
        float mist1 = fbm(vUv * vec2(5.2, 3.4) + vec2(-uTime * 0.075, uTime * 0.014));
        float mist2 = fbm(vUv * vec2(9.6, 5.8) - vec2(uTime * 0.048, uTime * 0.022));
        float lowVeil = smoothstep(0.46, 0.06, vUv.y) * (0.55 + 0.45 * mist1);
        float passVeil = smoothstep(0.42, 0.84, mist1 * 0.65 + mist2 * 0.35) * (0.34 - uPulse * 0.16);
        float edgeFade = smoothstep(0.0, 0.10, vUv.x) * smoothstep(0.0, 0.10, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.12, vUv.y) * smoothstep(0.0, 0.10, 1.0 - vUv.y);

        // Song pine-soot Xuan-indigo ink silhouette + luminous silver-mist Taiji Qi ribbon (ZERO neon!)
        vec3 inkCol   = mix(vec3(0.08, 0.13, 0.20), vec3(0.19, 0.28, 0.38), smoothstep(0.18, 0.78, mist2) * 0.55);
        vec3 qiCol    = mix(vec3(0.76, 0.84, 0.90), vec3(0.92, 0.86, 0.72), smoothstep(0.35, 0.92, flowWave + uPulse * 0.3));
        vec3 cloudCol = mix(uFogColor * 0.98, vec3(0.92, 0.95, 0.96), 0.45);

        vec3 col = inkCol;
        col = mix(col, vec3(0.78, 0.83, 0.86), clamp(rimEdge * 0.55, 0.0, 0.6));
        col = mix(col, qiCol, clamp(qiFlow * 0.92, 0.0, 0.92));
        col = mix(col, cloudCol, clamp(lowVeil * 0.84 + passVeil * 0.62, 0.0, 0.88));

        float baseA = max(inkMass * 0.82 * (1.0 - lowVeil * 0.52), qiFlow * 0.74);
        // Add subtle swirling valley cloud halo carried by the Taiji sleeve arc
        float haloCloud = qiArc * mist1 * 0.32;
        float alpha = (baseA + haloCloud) * (1.0 - passVeil * 0.45) * edgeFade * uOpacity;
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const MASTER_POS = new THREE.Vector3(-13.8, 3.85, -45.5);
  const masterVignette = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 8.7), masterMat);
  masterVignette.name = 'CloudSeaTaijiMaster';
  masterVignette.position.copy(MASTER_POS);
  masterVignette.rotation.y = 0.36;
  masterVignette.renderOrder = 2;
  root.add(masterVignette);

  const masterHit = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 6.6),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  masterHit.position.copy(MASTER_POS);
  masterHit.rotation.y = 0.36;
  masterHit.userData = { kind: 'taiji_master' };
  root.add(masterHit);
  interactables.push(masterHit);

  let masterPulse = 0;
  function triggerTaijiMasterPulse() {
    masterPulse = 1.0;
    markUnlocked('taiji_cloud');
  }

  function updateMasterVignette(t, dt, camera, curFog) {
    const inAct1View = camera.position.z > -44.0 && camera.position.z < 12.0;
    masterMat.uniforms.uTime.value = t;
    if (curFog) masterMat.uniforms.uFogColor.value.copy(curFog);
    masterPulse = Math.max(0, masterPulse - dt * 0.42);
    masterMat.uniforms.uPulse.value = masterPulse;
    const distFade = inAct1View ? THREE.MathUtils.smoothstep(-camera.position.z, 2.0, 10.0) * (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 34.0, 44.0)) : 0.0;
    // Gentle atmospheric presence breathing ("云深半隐、忽见一招半式")
    const breath = 0.82 + 0.18 * Math.sin(t * 0.45);
    const targetOp = Math.min(1.0, distFade * breath + masterPulse * 0.25);
    masterMat.uniforms.uOpacity.value = THREE.MathUtils.damp(masterMat.uniforms.uOpacity.value, targetOp, 3.2, dt);
    const vis = masterMat.uniforms.uOpacity.value > 0.015;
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

  /* 2. NANYAN TRIO OF 3 SLEEK DISTANT GLIDING FLYING SQUIRRELS (南岩三蝠掠云) */
  const feishuRoot = new THREE.Group();
  feishuRoot.name = 'NanyanFeishuFlock';
  root.add(feishuRoot);

  function buildGlidingFeishuGeometry() {
    const positions = [], uvs = [], indices = [];
    const spanSegs = 14, chordSegs = 8;
    for (const side of [-1, 1]) {
      const base = positions.length / 3;
      for (let i = 0; i <= spanSegs; i++) {
        const s = i / spanSegs, x = side * (s * 0.62);
        // Classic star-kite flying-squirrel silhouette: stretched fore-wrist spur + sweeping flank + hind-leg flare
        const foreSpur = Math.exp(-Math.pow((s - 0.88) * 5.2, 2.0)) * 0.14;
        const hindSpur = Math.exp(-Math.pow((s - 0.72) * 5.0, 2.0)) * 0.10;
        const leadZ = 0.42 * (1.0 - s * 0.34) + Math.sin(s * Math.PI) * 0.08 + foreSpur;
        const trailZ = -0.38 * (1.0 - s * 0.24) - Math.sin(s * Math.PI) * 0.06 - hindSpur;
        for (let j = 0; j <= chordSegs; j++) {
          const c = j / chordSegs, z = leadZ + (trailZ - leadZ) * c;
          const spineH = Math.exp(-s * s * 11.0) * Math.sin(c * Math.PI) * 0.095;
          const headCrest = Math.exp(-s * s * 22.0) * Math.exp(-Math.pow((c - 0.12) * 4.8, 2.0)) * 0.068;
          const wingCamber = Math.sin(s * Math.PI) * Math.sin(c * Math.PI) * 0.065;
          positions.push(x, spineH + headCrest + wingCamber, z);
          uvs.push(s, c);
        }
      }
      const stride = chordSegs + 1;
      for (let i = 0; i < spanSegs; i++) {
        for (let j = 0; j < chordSegs; j++) {
          const a = base + i * stride + j, b = a + stride, c = a + 1, d = b + 1;
          if (side > 0) indices.push(a, c, b, c, d, b);
          else indices.push(a, b, c, c, b, d);
        }
      }
    }
    const tailSegs = 10, tBase = positions.length / 3;
    for (let i = 0; i <= tailSegs; i++) {
      const u = i / tailSegs, z = -0.34 - u * 0.96;
      const halfW = 0.095 * (0.58 + 0.56 * Math.sin(u * Math.PI)) * (1.0 - u * 0.22);
      const y = 0.025 + Math.sin(u * Math.PI) * 0.032;
      positions.push(-halfW, y, z, halfW, y, z);
      uvs.push(0.12, 1.05 + u * 0.95, 0.12, 1.05 + u * 0.95);
      if (i < tailSegs) { const a = tBase + i * 2; indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const feishuGeo = buildGlidingFeishuGeometry();

  function makeFeishuGliderMat(phaseOffset) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uPhase: { value: phaseOffset },
        uOpacity: { value: 1.0 }, uFogColor: { value: fogAct1.clone() }, uFogDensity: { value: 0.0044 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uPhase; varying vec2 vUv; varying vec3 vW;
        void main() {
          vUv = uv; vec3 p = position;
          if (uv.y > 1.02) {
            float tu = uv.y - 1.05;
            p.x += sin(uTime * 5.2 + uPhase - tu * 5.0) * 0.048 * tu;
            p.y += cos(uTime * 4.0 + uPhase - tu * 4.0) * 0.032 * tu;
          } else {
            float s = uv.x;
            p.y += sin(uTime * 2.6 + uPhase) * 0.06 * s * s + sin(uTime * 9.5 + uPhase - uv.y * 4.5 + s * 3.0) * 0.018 * s;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying vec3 vW;
        void main() {
          float s = vUv.x, c = vUv.y;
          vec3 deepChestnut = vec3(0.36, 0.085, 0.055), warmRusset = vec3(0.56, 0.17, 0.10), xuanCream = vec3(0.93, 0.88, 0.78);
          vec3 col = deepChestnut;
          if (c > 1.02) {
            col = mix(deepChestnut, xuanCream, smoothstep(0.68, 0.96, clamp((c - 1.05) / 0.95, 0.0, 1.0)));
          } else {
            float creamFace = smoothstep(0.24, 0.04, s) * smoothstep(0.28, 0.06, c);
            float creamRim  = smoothstep(0.66, 0.96, s) * 0.82 + smoothstep(0.84, 1.0, c) * 0.35;
            col = mix(deepChestnut, warmRusset, sin(s * 3.14159) * sin(c * 3.14159) * 0.75);
            col = mix(col, xuanCream, clamp(max(creamFace, creamRim), 0.0, 0.92));
            if (!gl_FrontFacing) col = mix(xuanCream * 0.92, vec3(0.82, 0.42, 0.20), smoothstep(0.35, 0.88, s) * 0.65);
          }
          float fd = uFogDensity * length(cameraPosition - vW) * 0.62;
          col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.56));
          gl_FragColor = vec4(col, uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  const TRAIL_SEGS = 22;
  function createGliderTrail() {
    const pos = new Float32Array((TRAIL_SEGS + 1) * 6), uvs = new Float32Array((TRAIL_SEGS + 1) * 4), idx = [];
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
          float a = across * across * along * uOpacity * 0.48;
          if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.86, 0.91, 0.95), vec3(0.96, 0.90, 0.78), 1.0 - vUv.x), a);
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
    { scale: 1.32, speed: 0.082, phase: 0.16, bankBase: 0.72, bankAmp: 0.28, points: [
      [-13.8, TERRACE3_Y + 4.3, -130.5], [-8.8, TERRACE3_Y + 2.7, -134.8], [-6.6, TERRACE3_Y + 1.85, -140.2],
      [-9.2, TERRACE3_Y + 2.4, -146.5], [-15.2, TERRACE3_Y + 3.8, -146.8], [-16.6, TERRACE3_Y + 4.7, -137.5]
    ] },
    { scale: 1.12, speed: 0.072, phase: 0.44, bankBase: 0.66, bankAmp: 0.24, points: [
      [-16.4, TERRACE3_Y + 5.2, -134.0], [-11.0, TERRACE3_Y + 3.9, -138.2], [-9.2, TERRACE3_Y + 3.2, -144.4],
      [-13.2, TERRACE3_Y + 3.9, -151.0], [-18.2, TERRACE3_Y + 5.3, -148.2], [-18.8, TERRACE3_Y + 5.8, -140.0]
    ] },
    { scale: 1.04, speed: 0.090, phase: 0.74, bankBase: 0.76, bankAmp: 0.30, points: [
      [-12.2, TERRACE3_Y + 3.1, -129.0], [-7.8, TERRACE3_Y + 1.8, -133.5], [-7.4, TERRACE3_Y + 1.45, -140.8],
      [-11.8, TERRACE3_Y + 2.2, -145.2], [-15.4, TERRACE3_Y + 3.3, -141.0], [-14.8, TERRACE3_Y + 3.6, -133.5]
    ] }
  ];

  const feishuFlock = FEISHU_FLOCK_SPECS.map((spec, idx) => {
    const curve = new THREE.CatmullRomCurve3(spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.5);
    const grp = new THREE.Group(); grp.name = `NanyanFeishuGlider_${idx + 1}`;
    const mat = makeFeishuGliderMat(idx * 2.15);
    const mesh = new THREE.Mesh(feishuGeo, mat); mesh.scale.setScalar(spec.scale); grp.add(mesh);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.55, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { kind: 'feishu' }; grp.add(hit); interactables.push(hit); feishuRoot.add(grp);
    const trail = createGliderTrail();
    const startPt = curve.getPoint(spec.phase);
    const history = Array.from({ length: TRAIL_SEGS + 1 }, () => startPt.clone());
    return { spec, curve, grp, mat, hit, trail, history, u: spec.phase, initialized: false };
  });

  // Reference lead group & anchor for HUD floating cue
  const feishuGroup = feishuFlock[0].grp;
  const feishuHit = feishuFlock[0].hit;
  const FEISHU_PERCH_POS = new THREE.Vector3(-9.4, TERRACE3_Y + 2.5, -138.0);

  let feishuSwoopBoost = 0;
  const _fPos = new THREE.Vector3(), _fNext = new THREE.Vector3();
  const _fTan = new THREE.Vector3(), _fSide = new THREE.Vector3(), _fUp = new THREE.Vector3(0, 1, 0);

  function triggerFeishuGlide() {
    markUnlocked('feishu_nanyan');
    feishuSwoopBoost = 1.0;
    // Synchronize the 3 gliders into a dramatic staggered swoop right past the Nanyan mirror edge!
    feishuFlock.forEach((f, i) => {
      f.u = (0.14 + i * 0.08) % 1.0;
      f.initialized = false;
    });
  }

  function updateFeishu(t, dt, camera, curFog) {
    const inNanyan = camera.position.z < -102.0 && camera.position.z > -176.0;
    feishuRoot.visible = inNanyan;
    if (!inNanyan) return;

    feishuSwoopBoost = Math.max(0, feishuSwoopBoost - dt * 0.24);
    const speedMul = 1.0 + feishuSwoopBoost * 0.85;

    for (const f of feishuFlock) {
      f.u = (f.u + dt * f.spec.speed * speedMul) % 1.0;
      f.curve.getPoint(f.u, _fPos);
      f.curve.getPoint((f.u + 0.014) % 1.0, _fNext);
      f.grp.position.copy(_fPos);
      f.grp.lookAt(_fNext);
      // Expressive inward canyon bank (~40 deg tilted toward viewer so full kite wingspan & red-white silhouette read clearly!)
      const bank = (f.spec.bankBase || 0.68) + Math.sin(f.u * Math.PI * 2.0 + 0.4) * f.spec.bankAmp;
      f.grp.rotateZ(bank);

      f.mat.uniforms.uTime.value = t;
      if (curFog) f.mat.uniforms.uFogColor.value.copy(curFog);
      f.trail.mat.uniforms.uTime.value = t;
      f.trail.mat.uniforms.uOpacity.value = 0.36 + feishuSwoopBoost * 0.38;

      if (!f.initialized) {
        for (let i = 0; i <= TRAIL_SEGS; i++) f.history[i].copy(_fPos);
        f.initialized = true;
      } else {
        for (let i = TRAIL_SEGS; i > 0; i--) f.history[i].copy(f.history[i - 1]);
        f.history[0].copy(_fPos);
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
        const halfW = (0.18 + (i / TRAIL_SEGS) * 0.24) * f.spec.scale;
        const pIdx = i * 6;
        posArr[pIdx + 0] = cur.x - _fSide.x * halfW;
        posArr[pIdx + 1] = cur.y;
        posArr[pIdx + 2] = cur.z - _fSide.z * halfW;
        posArr[pIdx + 3] = cur.x + _fSide.x * halfW;
        posArr[pIdx + 4] = cur.y;
        posArr[pIdx + 5] = cur.z + _fSide.z * halfW;
      }
      f.trail.geo.attributes.position.needsUpdate = true;
    }
  }

  /* ==========================================================================
     3. TIANZHU SUMMIT SONG-INK CLOUD XUANWU (玄墨厚云龟蛇 · 暗金脊光 · 云深半藏)
        Sculpted by deep Xuan-indigo thundercloud mass & restrained antique-gold
        backlit dawn ridges (ZERO blinding neon HDR wireframes!).
     ========================================================================== */
  function makeXuanwuCloudMaskTex() {
    const W = 1024, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // Channel convention:
    //   R = monumental dense storm-cloud silhouette mass (tortoise + thick coiling serpent + cloud base)
    //   G = dark carved ink-wash relief + subtle upper sunlit cloud-ridge rim
    //   B = muted Northern Seven Mansions stars (北方玄武七宿)
    const drawCloudMass = (drawFn, widths, alphaScale = 0.55) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [lw, a] of widths) {
        ctx.strokeStyle = `rgba(255, 0, 0, ${(a * alphaScale).toFixed(3)})`;
        ctx.lineWidth = lw;
        drawFn();
        ctx.stroke();
      }
      ctx.restore();
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Thick swirling storm-cloud bank cradling the Xuanwu (浓墨云座)
    for (const [cx, cy, rx, ry] of [
      [252, 396, 152, 44], [414, 412, 185, 52], [596, 412, 185, 52], [762, 394, 148, 44]
    ]) {
      const g = ctx.createRadialGradient(cx, cy, ry * 0.12, cx, cy, rx);
      g.addColorStop(0, 'rgba(245, 0, 0, 0.72)');
      g.addColorStop(0.60, 'rgba(180, 0, 0, 0.34)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Monumental Domed Xuanwu Tortoise Carapace (solid cloud-volume silhouette, NOT hollow wire!)
    const shellGrad = ctx.createRadialGradient(508, 304, 24, 508, 326, 192);
    shellGrad.addColorStop(0, 'rgba(255, 0, 0, 0.96)');
    shellGrad.addColorStop(0.68, 'rgba(225, 0, 0, 0.74)');
    shellGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shellGrad;
    ctx.beginPath();
    ctx.moveTo(346, 372);
    ctx.bezierCurveTo(366, 224, 652, 224, 672, 372);
    ctx.quadraticCurveTo(508, 402, 346, 372);
    ctx.closePath();
    ctx.fill();

    // Raised dragon-tortoise neck & noble head facing serpent (thick sculpted cloud body!)
    const drawTortoiseHead = () => {
      ctx.beginPath();
      ctx.moveTo(392, 344);
      ctx.bezierCurveTo(336, 326, 302, 278, 288, 238);
      ctx.bezierCurveTo(278, 210, 302, 194, 338, 204);
      ctx.bezierCurveTo(356, 210, 366, 226, 348, 246);
      ctx.bezierCurveTo(336, 262, 352, 288, 398, 316);
    };
    drawCloudMass(drawTortoiseHead, [[64, 0.32], [38, 0.56], [20, 0.85]], 0.72);

    // 3. Organic Variable-Width Coiling Celestial Serpent (腾蛇盘云 — natural taper from thick body to slender neck & tail!)
    const drawSerpentSpine = () => {
      ctx.beginPath();
      ctx.moveTo(672, 360);
      ctx.bezierCurveTo(742, 334, 750, 254, 680, 228);
      ctx.bezierCurveTo(614, 204, 578, 272, 514, 274);
      ctx.bezierCurveTo(444, 276, 418, 198, 474, 154);
      ctx.bezierCurveTo(524, 114, 598, 128, 620, 168);
      ctx.bezierCurveTo(638, 200, 600, 226, 560, 212);
      ctx.bezierCurveTo(524, 198, 488, 182, 442, 194);
    };
    // Soft feathered cloud puffs along serpent coils instead of uniform hard pipe edges!
    drawCloudMass(drawSerpentSpine, [[96, 0.16], [62, 0.28], [34, 0.48], [16, 0.72]], 0.72);
    for (const [cx, cy, rx, ry] of [
      [702, 266, 62, 42], [588, 240, 68, 44], [472, 184, 66, 46], [568, 148, 64, 38], [580, 210, 52, 34]
    ]) {
      const sg = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
      sg.addColorStop(0, 'rgba(235, 0, 0, 0.52)'); sg.addColorStop(0.62, 'rgba(160, 0, 0, 0.22)'); sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2); ctx.fill();
    }

    const drawCloudStreamL = () => {
      ctx.beginPath();
      ctx.moveTo(268, 346);
      ctx.bezierCurveTo(210, 350, 174, 312, 120, 324);
      ctx.bezierCurveTo(82, 332, 70, 360, 112, 372);
    };
    const drawCloudStreamR = () => {
      ctx.beginPath();
      ctx.moveTo(740, 338);
      ctx.bezierCurveTo(800, 340, 838, 304, 896, 318);
      ctx.bezierCurveTo(936, 326, 946, 354, 900, 368);
    };
    drawCloudMass(drawCloudStreamL, [[46, 0.28], [22, 0.54]], 0.60);
    drawCloudMass(drawCloudStreamR, [[46, 0.28], [22, 0.54]], 0.60);

    // 4. Restrained Backlit Upper Dawn Ridges & Ink-Carved Luoshu Relief (G channel — strictly non-neon!)
    ctx.strokeStyle = 'rgba(0, 220, 0, 0.78)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(352, 362);
    ctx.bezierCurveTo(370, 228, 648, 228, 666, 362);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 185, 0, 0.58)';
    ctx.lineWidth = 2.6;
    const drawHex = (hx, hy, hr) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 6;
        const px = hx + Math.cos(a) * hr, py = hy + Math.sin(a) * hr * 0.78;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    };
    drawHex(508, 314, 42); drawHex(438, 332, 34); drawHex(578, 332, 34);
    drawHex(468, 274, 28); drawHex(548, 274, 28);

    // Subtle upper-ridge rim highlight along tortoise neck/head & serpent back
    ctx.strokeStyle = 'rgba(0, 235, 0, 0.82)';
    ctx.lineWidth = 3.6;
    drawTortoiseHead(); ctx.stroke();
    ctx.lineWidth = 4.0;
    drawSerpentSpine(); ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(296, 224); ctx.bezierCurveTo(258, 214, 234, 232, 208, 222);
    ctx.moveTo(442, 194); ctx.bezierCurveTo(422, 186, 404, 192, 394, 202);
    ctx.bezierCurveTo(408, 210, 426, 212, 442, 204);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 255, 0, 0.90)';
    ctx.beginPath(); ctx.arc(315, 222, 4.0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(420, 197, 3.4, 0, Math.PI * 2); ctx.fill();

    // 5. Muted Dawn-Fading Northern Seven Mansions Constellation (北方玄武七宿 — B channel)
    const mansions = [
      [[136, 148], [174, 122], [218, 114], [254, 136], [292, 108], [336, 94]],
      [[664, 92], [712, 106], [758, 88], [804, 114], [848, 104], [890, 138]]
    ];
    ctx.strokeStyle = 'rgba(0, 0, 255, 0.42)';
    ctx.lineWidth = 1.4;
    for (const chain of mansions) {
      ctx.beginPath();
      chain.forEach(([sx, sy], i) => { if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
      ctx.stroke();
      for (const [sx, sy] of chain) {
        const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, 11);
        sg.addColorStop(0, 'rgba(0, 0, 255, 0.92)');
        sg.addColorStop(0.38, 'rgba(0, 0, 255, 0.36)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill();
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
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.04 + vec2(1.9, 4.3); a *= 0.5; }
        return v;
      }

      void main() {
        if (uStrength < 0.004 || uReveal < 0.004) discard;
        vec2 uv = vec2(1.0 - vUv.x, vUv.y);
        // Strong domain-warped FBM cloud turbulence dissolves uniform vector edges into authentic churning thunderclouds!
        float wx = fbm(uv * vec2(8.5, 5.2) + vec2(uTime * 0.052, -uTime * 0.022)) - 0.5;
        float wy = fbm(uv * vec2(9.2, 5.8) + vec2(3.1 - uTime * 0.038, uTime * 0.026)) - 0.5;
        vec2 warpUv = clamp(uv + vec2(wx, wy) * 0.042, 0.002, 0.998);
        vec3 mask = texture2D(uMask, warpUv).rgb;
        float cloudVol = mask.r;
        float relief   = mask.g;
        float stars    = texture2D(uMask, clamp(uv, 0.002, 0.998)).b;

        // Multi-octave storm-cloud density & foreground drifting dawn cloud wisps ("云深藏形 · 半露龟蛇")
        float n1 = fbm(uv * vec2(7.0, 4.0) + vec2(uTime * 0.042, -uTime * 0.018));
        float n2 = fbm(uv * vec2(14.5, 7.6) - vec2(uTime * 0.030, uTime * 0.022));
        float cloudTex = n1 * 0.62 + n2 * 0.38;
        float occludeMist = smoothstep(0.42, 0.80, fbm(uv * vec2(5.2, 3.0) - vec2(uTime * 0.055, 0.012)));

        // Organic radial condensation reveal
        float rad = length((uv - vec2(0.50, 0.44)) * vec2(1.15, 1.35));
        float field = rad * 0.50 + cloudTex * 0.50;
        float front = uReveal * 1.28 - 0.08;
        float keep = smoothstep(field - 0.11, field + 0.08, front);

        float edgeFade = smoothstep(0.0, 0.14, uv.x) * smoothstep(0.0, 0.14, 1.0 - uv.x)
                       * smoothstep(0.0, 0.18, uv.y) * smoothstep(0.0, 0.16, 1.0 - uv.y);

        // Song-Ink Storm-Cloud Palette (浓淡玄墨云塑 + 破晓暗金脊边 — ZERO neon glow, all channels <= 0.84!)
        vec3 deepInkCloud  = vec3(0.06, 0.10, 0.17); // 焦玄墨云腹
        vec3 slateInkCloud = vec3(0.16, 0.24, 0.35); // 黛青云体
        vec3 bronzeRim     = vec3(0.66, 0.48, 0.24); // 破晓暗古金逆光脊线 (克制不刺眼!)
        vec3 dawnMistVeil  = vec3(0.76, 0.72, 0.66); // 前景穿行晨岚

        float volDensity = smoothstep(0.08, 0.88, cloudVol * (0.62 + 0.64 * cloudTex));
        float ridgeKiss  = relief * (0.45 + 0.55 * smoothstep(0.28, 0.82, uv.y * 0.6 + n2 * 0.4));
        float starFade   = stars * (0.52 + 0.48 * sin(uTime * 2.1 + uv.x * 38.0 + uv.y * 22.0));

        // Build monumental dark ink-cloud sculpture first, then kiss ONLY sunlit ridges with muted antique bronze
        vec3 col = mix(deepInkCloud, slateInkCloud, smoothstep(0.20, 0.84, cloudTex * 0.65 + uv.y * 0.35));
        col = mix(col, bronzeRim, clamp(ridgeKiss * 0.68, 0.0, 0.72));
        // Soft foreground dawn mist drifts across the Xuanwu shell & serpent coils (藏露相生!)
        col = mix(col, dawnMistVeil, occludeMist * 0.36);
        col = mix(col, vec3(0.76, 0.64, 0.42), clamp(starFade * 0.72, 0.0, 0.75));

        float alpha = (volDensity * 0.74 + ridgeKiss * 0.46 + starFade * 0.58)
                    * (1.0 - occludeMist * 0.28) * keep * edgeFade * uStrength;
        alpha = clamp(alpha, 0.0, 0.84);
        if (alpha < 0.006) discard;

        col = mix(col, uFogColor, 0.10);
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
        ? 0.92
        : THREE.MathUtils.lerp(0.92, 0.72, THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.2, 0, 1));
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
    updateMasterVignette(t, dt, camera, curFog);
    updateArchPortalTaiji({ dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, camera, curFog);
    updateXuanwu(t, dt, camera, currentP, summitMix, curFog);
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
