import { createWudangGltfLoader } from './gltf-loader.js?v=1';
import {
  createFeishuSharedAnimUniforms,
  createFeishuVelvetMaterial,
  patchFeishuDetailMaterial
} from './ip-shaders.js?v=11';

/**
 * Summit Real 3D Gliding Flying Squirrel Spirit (`wudang_feishu.glb`, 红白鼯鼠 · 灵鼯掠镜)
 *
 * Replaces any abstract white light-beam ribbon with the genuine 3D articulated Wudang
 * Red-and-White Flying Squirrel (plush velvet fur, Daoist robe, gold charm, blinking obsidian
 * eyes, living wing membrane flex & swaying tail plume) gliding gracefully across the open
 * 44m Tianzhu Sky-Mirror — automatically reflected upside-down in the 44m water pool!
 * Lazy-loaded ONLY when the visitor unlocked Feishu in Act 3 (already in browser HTTP cache!).
 */
export function createSummitFeishuSpirit({ THREE, scene }) {
  const root = new THREE.Group();
  root.name = 'SummitFeishu3DSpirit';
  root.visible = false;
  scene.add(root);

  const gliderGrp = new THREE.Group();
  const modelSlot = new THREE.Group();
  gliderGrp.add(modelSlot);
  root.add(gliderGrp);

  const smooth = THREE.MathUtils.smoothstep;
  const lerp = THREE.MathUtils.lerp;

  const animUniforms = createFeishuSharedAnimUniforms(0.42);
  const fogTwilight = new THREE.Color(0x9fb5c8);
  const furMats = [0, 1, 2].map((pk) => createFeishuVelvetMaterial({
    partKind: pk,
    phaseOffset: 0.42,
    fogColor: fogTwilight,
    sharedUniforms: animUniforms
  }));

  const detailMats = {
    eye: patchFeishuDetailMaterial(new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.04, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 0.72
    }), animUniforms, 3.5),
    catchlight: patchFeishuDetailMaterial(new THREE.MeshBasicMaterial({
      color: 0xfffcf5, transparent: true, opacity: 1.0, depthWrite: true, fog: true
    }), animUniforms, 3.5),
    nose: patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true, roughness: 0.34, metalness: 0.0
    }), animUniforms, 3.25),
    cord: patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true, roughness: 0.56, metalness: 0.04
    }), animUniforms, 3.0),
    robe: patchFeishuDetailMaterial(new THREE.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.52, metalness: 0.04, sheen: 0.78, sheenRoughness: 0.40, sheenColor: new THREE.Color(0xd2ebff)
    }), animUniforms, 3.0),
    gold: patchFeishuDetailMaterial(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 1.0, depthWrite: true,
      roughness: 0.16, metalness: 0.90, emissive: new THREE.Color(0x6e4a14), emissiveIntensity: 0.46
    }), animUniforms, 3.0)
  };
  const allDetailMats = Object.values(detailMats);

  // Subtle 20-pearl floating stardust sparkles trailing behind the 3D Feishu's wingtips (NEVER a fat white beam!)
  const SPARK_COUNT = 20;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkAlpha = new Float32Array(SPARK_COUNT);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sparkAlpha, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.8) } },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((18.0 * (0.4 + 0.6 * aAlpha) * uPixelRatio) / max(-mv.z, 1.0), 2.0, 14.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float g = exp(-r * r * 26.0);
        vec3 col = mix(vec3(0.98, 0.86, 0.56), vec3(0.84, 0.96, 1.0), vAlpha);
        float a = g * vAlpha * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 10;
  root.add(sparkPoints);

  let loadStarted = false;
  let loaded = false;
  let loadFailed = false;
  let disposed = false;
  let glbScene = null;

  function ensureLoaded() {
    if (loadStarted || disposed) return;
    loadStarted = true;
    const loader = createWudangGltfLoader();
    loader.load('./models/wudang_feishu.glb?v=6', (gltf) => {
      if (disposed || !gltf?.scene) return;
      glbScene = gltf.scene;
      const origMats = new Set();
      const detailMap = {
        Eyes_Obsidian: detailMats.eye,
        Eye_Catchlights: detailMats.catchlight,
        Nose_And_Whiskers: detailMats.nose,
        Daoist_Robe: detailMats.robe,
        Wudang_Charm_Cord: detailMats.cord,
        Wudang_Charm_Gold: detailMats.gold
      };
      glbScene.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of ms) if (m) origMats.add(m);
        const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
        if (hasBaked && obj.name === 'Body_Plush') { obj.material = furMats[0]; obj.renderOrder = 9; }
        else if (hasBaked && (obj.name === 'Wing_Patagium_L' || obj.name === 'Wing_Patagium_R')) { obj.material = furMats[1]; obj.renderOrder = 9; }
        else if (hasBaked && obj.name === 'Tail_Plume') { obj.material = furMats[2]; obj.renderOrder = 9; }
        else if (detailMap[obj.name]) { obj.material = detailMap[obj.name]; obj.renderOrder = 10; }
      });
      for (const m of origMats) {
        try { m.dispose?.(); } catch (_) {}
      }
      modelSlot.add(glbScene);
      loaded = true;
    }, undefined, () => {
      loadFailed = true;
    });
  }

  const posCur = new THREE.Vector3();
  const posNext = new THREE.Vector3();
  const posTmp = new THREE.Vector3();

  // Graceful foreground-midground glide across the 44m Sky-Mirror (clear of Golden Hall, 3D Beams & Veils!)
  function evalFlight(u, t, portrait, out) {
    const spanX = portrait ? 5.0 : 10.4;
    const x = lerp(-spanX, spanX, u);
    const arcY = Math.sin(u * Math.PI) * (portrait ? 0.85 : 0.95);
    const bob = Math.sin(t * 2.2 + u * 6.0) * 0.11;
    const zBase = portrait ? -213.8 : -211.8;
    const zCurve = Math.sin(u * Math.PI) * (portrait ? -1.4 : -2.4);
    out.set(x, (portrait ? 17.35 : 16.95) + arcY + bob, zBase + zCurve);
    return out;
  }

  function update({ t, p, aspect, show, hasFeishu, saver, reduced }) {
    if (!show || !hasFeishu || saver || loadFailed || p < 0.878 || p > 0.928) {
      root.visible = false;
      return;
    }
    ensureLoaded();
    if (!loaded) {
      root.visible = false;
      return;
    }

    const op = smooth(p, 0.884, 0.892) * (1 - smooth(p, 0.916, 0.925));
    root.visible = op > 0.008;
    if (!root.visible) return;

    const portrait = aspect < 0.95;
    const baseU = smooth(p, 0.884, 0.924);
    // Gentle alive forward/looping hover sway so even when paused at RECALL (0.904) Feishu glides naturally!
    const liveU = reduced ? baseU : THREE.MathUtils.clamp(baseU + Math.sin(t * 0.55) * 0.045, 0.02, 0.98);
    evalFlight(liveU, t, portrait, posCur);
    evalFlight(Math.min(1.0, liveU + 0.024), t, portrait, posNext);

    gliderGrp.position.copy(posCur);
    gliderGrp.lookAt(posNext);
    const bank = reduced ? 0.0 : (Math.cos(liveU * Math.PI) * 0.24 + Math.sin(t * 1.8) * 0.08);
    gliderGrp.rotateZ(bank);
    modelSlot.scale.setScalar(portrait ? 0.86 : 1.04);

    const flap = reduced ? 0.0 : (Math.sin(t * 5.8) * 0.34 + 0.14);
    animUniforms.uTime.value = reduced ? 0.0 : t;
    animUniforms.uBank.value = bank;
    animUniforms.uPerch.value = 0.0;
    animUniforms.uFlap.value = flap;
    animUniforms.uCrouch.value = 0.0;
    animUniforms.uHeadYaw.value = reduced ? 0.0 : Math.sin(t * 1.5) * 0.22;
    animUniforms.uHeadPitch.value = 0.08;
    animUniforms.uLift.value = 0.25;
    animUniforms.uSpeed.value = 0.28;

    const solid = op >= 0.96;
    const depthW = op > 0.32 || solid;
    for (const fm of furMats) {
      fm.uniforms.uInspectMix.value = 0.28; // Gentle rim clarity in cool twilight!
      fm.uniforms.uOpacity.value = solid ? 1.0 : op;
      fm.transparent = !solid;
      fm.depthWrite = depthW;
    }
    for (const dm of allDetailMats) {
      dm.opacity = solid ? 1.0 : op;
      dm.depthWrite = depthW;
    }

    // Update delicate trailing stardust sparkles behind the real 3D glider
    const sp = sparkGeo.attributes.position;
    const sa = sparkGeo.attributes.aAlpha;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const seed = (i * 0.6180339) % 1;
      const age = reduced ? (i / SPARK_COUNT) : ((t * 0.62 + seed) % 1);
      const uBack = Math.max(0.0, liveU - age * 0.16);
      evalFlight(uBack, t - age * 0.4, portrait, posTmp);
      sp.setXYZ(
        i,
        posTmp.x + Math.sin(i * 5.1 + t * 2.4) * 0.28 * age,
        posTmp.y - 0.08 + Math.cos(i * 3.7 + t * 2.1) * 0.16 * age,
        posTmp.z + Math.cos(i * 4.3 + t * 1.9) * 0.22 * age
      );
      sa.setX(i, (1.0 - age) * (1.0 - age) * smooth(age, 0.0, 0.14));
    }
    sp.needsUpdate = true;
    sa.needsUpdate = true;
    sparkMat.uniforms.uOpacity.value = op * 0.68;
  }

  function dispose() {
    disposed = true;
    scene.remove(root);
    if (glbScene) {
      glbScene.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    }
    sparkGeo.dispose();
    sparkMat.dispose();
    for (const fm of furMats) fm.dispose();
    for (const dm of allDetailMats) dm.dispose();
  }

  return { root, update, dispose };
}
