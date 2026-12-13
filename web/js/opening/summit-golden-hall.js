/**
 * summit-golden-hall.js — Pure Standalone 3D Tianzhu Golden Hall (第四境 · 永乐铜殿 1612M)
 *
 * Mounts ONLY the sculpted Ming Yongle 14th-Year (1416) Double-Eave Wudian Bronze-Gilded
 * Golden Hall + Weathered White-Marble Sumeru Terrace & Danbi Steps (ZERO flanking brick walls),
 * physically shrouded behind real photographic parting summit cloud banks until you step off
 * Three Heaven Gates onto the 1612m Sky-Mirror, then fusing seamlessly into the twin dawn scrolls
 * via matched 1612m warm aerial haze, pedestal mist wisps, and gradual HDRI radiance bloom.
 */
import { createWudangGltfLoader } from './gltf-loader.js?v=1';

export const GOLDEN_HALL_WORLD_Z = -232.8;
export const GOLDEN_HALL_SCALE = 0.80;

export function attachTianzhuGoldenHall3D({
  THREE,
  root,
  centerHeroPanel,
  centerHeroHit = null,
  interactables = [],
  puffTexs = [],
  registerPuffUniform = null,
  TERRACE4_Y = 16.0,
  fogColor = null,
  onFallbackNeeded = null
}) {
  const hallAnchor = new THREE.Vector3(0.0, TERRACE4_Y, GOLDEN_HALL_WORLD_Z);
  const hall3DRoot = new THREE.Group();
  hall3DRoot.name = 'TianzhuGoldenHallBlender3D';
  hall3DRoot.position.copy(hallAnchor);
  hall3DRoot.scale.setScalar(GOLDEN_HALL_SCALE);
  hall3DRoot.visible = false;
  root.add(hall3DRoot);

  const hitMesh3D = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 11.4, 11.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh3D.position.set(0.0, 5.7, 0.2);
  hitMesh3D.userData = { kind: 'golden_hall' };
  hitMesh3D.visible = false;
  hall3DRoot.add(hitMesh3D);
  interactables.push(hitMesh3D);

  // Soft elevated front morning skylight fill (hoisted to top scene, visible=true permanently -> ZERO NUM_DIR_LIGHTS recompile!)
  const lightHost = root.parent || root;
  const bounceTarget = new THREE.Object3D();
  bounceTarget.position.set(0.0, TERRACE4_Y + 4.2, GOLDEN_HALL_WORLD_Z);
  lightHost.add(bounceTarget);

  const summitBounceLight = new THREE.DirectionalLight(0xffcb8c, 0.0);
  summitBounceLight.position.set(0.0, TERRACE4_Y + 9.6, -206.0);
  summitBounceLight.castShadow = false;
  summitBounceLight.target = bounceTarget;
  summitBounceLight.visible = true;
  lightHost.add(summitBounceLight);

  // Focused warm burnt-amber 600-year Eternal Lamp glow inside the ajar central bronze lattice doors
  const lampHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.44)) * vec2(2.05, 1.85);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.88 + 0.12 * sin(uTime * 2.9) * cos(uTime * 1.65 + 0.6);
        float a = exp(-r2 * 5.2) * (1.0 - smoothstep(0.28, 1.0, r2)) * flick * uStrength * 0.38;
        if (!(a >= 0.004)) discard;
        gl_FragColor = vec4(0.98, 0.48, 0.12, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const lampHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.3), lampHaloMat);
  lampHaloMesh.position.set(0.0, 3.10, 2.55);
  lampHaloMesh.renderOrder = 3;
  hall3DRoot.add(lampHaloMesh);

  // Shared uniforms driving continuous Three-Heaven-Gates mist veil + staggered ridge->body dawn light!
  const veilUniforms = {
    uHallTime: { value: 0 },
    uTerraceY: { value: TERRACE4_Y },
    uHallMistCol: { value: fogColor && fogColor.isColor ? fogColor.clone() : new THREE.Color(0xd7c7b7) },
    uHallInspect: { value: 0.0 },
    uRidgeLight: { value: 1.0 },
    uBodyLight: { value: 1.0 }
  };

  // =========================================================================
  // PHYSICAL PHOTOGRAPHIC CLOUD-VEIL CURTAINS IN FRONT OF THE 3D GOLDEN HALL
  // Keeps the 3D Golden Hall truly hidden inside living billowing clouds while
  // climbing 三天门, then parts smoothly left/right & upward upon stepping onto
  // the 1612m Sky-Mirror — plus 2 soft pedestal mist wisps stitching the base!
  // =========================================================================
  function makeHallCloudMat(tex, { warmTint = 0.35, maxAlpha = 0.94 } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpacity: { value: 0.0 },
        uFogColor: { value: veilUniforms.uHallMistCol.value.clone() },
        uWarmTint: { value: warmTint },
        uMaxAlpha: { value: maxAlpha }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uWarmTint;
        uniform float uMaxAlpha;
        varying vec2 vUv;
        void main() {
          if (!(uOpacity >= 0.004)) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c * vec2(1.02, 1.16), c * vec2(1.02, 1.16));
          float ovalBase = max(1.0 - smoothstep(0.08, 0.96, r2), 0.0);
          if (ovalBase <= 0.001) discard;
          float oval = pow(ovalBase, 1.45);
          if (!(oval >= 0.006)) discard;
          vec2 uv1 = vUv * vec2(1.08, 1.04) + vec2(uTime * 0.008, -uTime * 0.003);
          vec2 uv2 = vUv * vec2(1.42, 1.24) - vec2(uTime * 0.005, uTime * 0.002);
          float p1 = texture2D(uMap, fract(uv1)).r;
          float p2 = texture2D(uMap, fract(uv2)).r;
          float billow = smoothstep(0.14, 0.78, p1 * 0.65 + p2 * 0.35);
          // Linear-space calibration matched to FOG_MIST_GATE (0.36, 0.47, 0.58): cool slate belly, warm gold rim
          vec3 bellyCol = mix(uFogColor * 0.84, vec3(0.24, 0.33, 0.43), 0.38 * (1.0 - uWarmTint));
          vec3 rimCol = mix(uFogColor * 1.06, vec3(0.96, 0.64, 0.28), uWarmTint);
          vec3 col = mix(bellyCol, rimCol, smoothstep(0.26, 0.90, vUv.y));
          float a = clamp(oval * (0.36 + 0.64 * billow) * uOpacity, 0.0, uMaxAlpha);
          if (!(a >= 0.006)) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  const hallCloudCurtains = [];
  const pedestalMistWisps = [];
  if (Array.isArray(puffTexs) && puffTexs.length > 0) {
    // 3 Wide Translucent Silk-Mist Cloud Banks: softly veil the Golden Hall while climbing stairs,
    // letting a poetic silhouette & reflection breathe through by ALT 1492M, then parting cleanly BEFORE Xuanwu condenses!
    const curtainSpecs = [
      // Lower flank curtains strictly top out at y=21.3 (below RoofPeak projection y=21.98 at z=-216.5) so lifting upper truly unveils ridge first!
      { bx: -6.0, by: TERRACE4_Y + 1.6, bz: -216.5, w: 30.0, h: 7.4, side: -1, spread: 13.5, lift: 0.9, op: 0.76, texIdx: 0, tier: 'lower' },
      { bx:  6.0, by: TERRACE4_Y + 1.7, bz: -217.5, w: 30.0, h: 7.4, side:  1, spread: 13.5, lift: 0.9, op: 0.76, texIdx: 1, tier: 'lower' },
      { bx:  0.0, by: TERRACE4_Y + 6.4, bz: -220.2, w: 38.0, h: 10.6, side:  0, spread:  0.0, lift: 6.4, op: 0.78, texIdx: 2, tier: 'upper' }
    ];
    for (const cs of curtainSpecs) {
      const mat = makeHallCloudMat(puffTexs[cs.texIdx % puffTexs.length], { warmTint: 0.26, maxAlpha: 0.95 });
      if (typeof registerPuffUniform === 'function') registerPuffUniform(cs.texIdx, mat.uniforms.uMap);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h), mat);
      mesh.position.set(cs.bx, cs.by, cs.bz);
      mesh.renderOrder = 4;
      mesh.visible = false;
      root.add(mesh);
      hallCloudCurtains.push({ mesh, mat, ...cs });
    }

    // 2 Whisper-Soft Low Sunrise Mist Wisps hugging left/right base corners of the marble terrace (stitches 3D hall into cloud sea!)
    const wispSpecs = [
      { bx: -6.4, by: TERRACE4_Y + 1.15, bz: -228.8, w: 12.0, h: 3.4, phase: 0.4, texIdx: 3 },
      { bx:  6.4, by: TERRACE4_Y + 1.20, bz: -229.0, w: 12.0, h: 3.4, phase: 2.3, texIdx: 0 }
    ];
    for (const ws of wispSpecs) {
      const mat = makeHallCloudMat(puffTexs[ws.texIdx % puffTexs.length], { warmTint: 0.48, maxAlpha: 0.42 });
      if (typeof registerPuffUniform === 'function') registerPuffUniform(ws.texIdx, mat.uniforms.uMap);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), mat);
      mesh.position.set(ws.bx, ws.by, ws.bz);
      mesh.renderOrder = 3;
      mesh.visible = false;
      root.add(mesh);
      pedestalMistWisps.push({ mesh, mat, ...ws });
    }
  }

  const state = {
    loadStarted: false,
    isDisposed: false,
    has3D: false,
    model: null,
    lampMat: null,
    pbrMats: []
  };

  function disposeObjectTree(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          m[k]?.dispose?.();
        }
        m.dispose?.();
      }
    });
  }

  function applyCloudVeilHook(m, { isRock = false, isRoof = false, keySuffix = 'std' } = {}) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uHallTime = veilUniforms.uHallTime;
      shader.uniforms.uTerraceY = veilUniforms.uTerraceY;
      shader.uniforms.uHallMistCol = veilUniforms.uHallMistCol;
      shader.uniforms.uHallInspect = veilUniforms.uHallInspect;
      shader.uniforms.uRidgeLight = veilUniforms.uRidgeLight;
      shader.uniforms.uBodyLight = veilUniforms.uBodyLight;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHallWorldPos;')
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vHallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uHallTime;
           uniform float uTerraceY;
           uniform vec3 uHallMistCol;
           uniform float uHallInspect;
           uniform float uRidgeLight;
           uniform float uBodyLight;
           varying vec3 vHallWorldPos;`
        )
        .replace(
          '#include <tonemapping_fragment>',
          `float hRel = vHallWorldPos.y - uTerraceY;
           float ridgeBand = ${isRoof ? 'smoothstep(4.15, 7.2, hRel)' : '0.0'};
           float eastGraze = 0.52 + 0.48 * (1.0 - smoothstep(-5.2, 4.2, vHallWorldPos.x));
           float dawnReveal = clamp(max(uHallInspect, max(uBodyLight, uRidgeLight * ridgeBand * eastGraze)), 0.0, 1.0);
           // Linear-space shadow cool-slate tint until warm dawn descends ridge -> bronze hall body
           vec3 coolShadow = gl_FragColor.rgb * vec3(0.46, 0.56, 0.70);
           gl_FragColor.rgb = mix(coolShadow, gl_FragColor.rgb, dawnReveal);
           ${isRoof ? `
           float firstGlint = ridgeBand * eastGraze * uRidgeLight * (1.0 - uBodyLight * 0.65) * (1.0 - uHallInspect);
           gl_FragColor.rgb += gl_FragColor.rgb * vec3(0.36, 0.22, 0.07) * firstGlint;` : ''}
           // 1. Subtle 1612m linear aerial perspective fusion on Sky-Mirror vista (drops to 0 on 3D Inspect)
           float hallDist = length(cameraPosition - vHallWorldPos);
           float mistWisp = 0.5 + 0.5 * sin(vHallWorldPos.x * 0.28 - uHallTime * 0.34 + vHallWorldPos.y * 0.36);
           float aerialHaze = (0.12 + 0.04 * (1.0 - smoothstep(uTerraceY + 0.5, uTerraceY + 5.5, vHallWorldPos.y))) * (1.0 - uHallInspect);
           // 2. Staggered mist shroud: upper ridge clears before lower bronze body so outline precedes full illumination
           float bodyVeilBoost = (1.0 - dawnReveal) * 0.56 * (1.0 - uHallInspect);
           float farVeil = smoothstep(34.0, 62.0, hallDist) * (1.0 - uHallInspect * 0.96);
           float totalMist = clamp(max(aerialHaze, max(farVeil * (0.62 + 0.08 * mistWisp), bodyVeilBoost)), 0.0, 0.80);
           vec3 dawnMistTone = mix(uHallMistCol * 0.92, vec3(0.42, 0.32, 0.22), 0.16 * uBodyLight);
           ${isRock ? `
           float cloudSink = 1.0 - smoothstep(uTerraceY - 7.4, uTerraceY - 1.2, vHallWorldPos.y);
           totalMist = max(totalMist, cloudSink * 0.88);` : ''}
           gl_FragColor.rgb = mix(gl_FragColor.rgb, dawnMistTone * (0.96 + 0.06 * mistWisp), totalMist);
           #include <tonemapping_fragment>`
        );
    };
    m.customProgramCacheKey = () => `tianzhu_golden_hall_veil_v7_${keySuffix}`;
  }

  function configureGoldenHallModel(model) {
    let validHall = false;
    state.pbrMats.length = 0;
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === 'GoldenHall_GildedRoof') validHall = true;
      const isHeroStruct =
        obj.name === 'GoldenHall_GildedRoof' ||
        obj.name === 'GoldenHall_GildedBeasts' ||
        obj.name === 'GoldenHall_DarkBronze' ||
        obj.name === 'GoldenHall_MarblePedestal';
      obj.castShadow = isHeroStruct;
      obj.receiveShadow = obj.name !== 'GoldenHall_EternalLamp';

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        if (m.map) m.map.anisotropy = 4;
        let baseEnv = 0.28;
        let role = 'body';
        if (mn.includes('GildedBeasts')) {
          baseEnv = 1.62;
          role = 'ridge';
          m.metalness = 0.90;
          m.roughness = 0.28;
          applyCloudVeilHook(m, { isRoof: true, keySuffix: 'beasts' });
        } else if (mn.includes('GildedTiles')) {
          baseEnv = 1.48;
          role = 'ridge';
          m.metalness = 0.86;
          m.roughness = 0.31;
          applyCloudVeilHook(m, { isRoof: true, keySuffix: 'tiles' });
        } else if (mn.includes('EaveSoffit')) {
          // Deep velvety matte shadowed bronze underside — ZERO bright white HDRI cutout!
          baseEnv = 0.08;
          role = 'soffit';
          m.metalness = 0.12;
          m.roughness = 0.92;
          applyCloudVeilHook(m, { keySuffix: 'soffit' });
        } else if (mn.includes('DarkBronze')) {
          baseEnv = 0.48;
          m.metalness = 0.70;
          m.roughness = 0.56;
          applyCloudVeilHook(m, { keySuffix: 'bronze' });
        } else if (mn.includes('Marble')) {
          baseEnv = 0.24;
          m.roughness = 0.84;
          applyCloudVeilHook(m, { keySuffix: 'marble' });
        } else if (mn.includes('EternalLamp')) {
          baseEnv = 0.05;
          m.emissiveIntensity = 1.9;
          state.lampMat = m;
          applyCloudVeilHook(m, { keySuffix: 'lamp' });
        } else if (mn.includes('SummitRock')) {
          baseEnv = 0.18;
          m.roughness = 0.94;
          applyCloudVeilHook(m, { isRock: true, keySuffix: 'rock' });
        } else {
          applyCloudVeilHook(m, { keySuffix: 'other' });
        }
        // Custom linear mist hook owns distance/aerial haze cleanly -> disable Three.js sRGB double-fogging
        m.fog = false;
        m.envMapIntensity = baseEnv;
        state.pbrMats.push({ mat: m, baseEnv, role });
        m.needsUpdate = true;
      }
    });
    return validHall;
  }

  function ensureLoaded() {
    if (state.loadStarted || state.isDisposed) return;
    state.loadStarted = true;
    const loader = createWudangGltfLoader();
    loader.load(
      '/models/tianzhu_golden_hall.glb?v=5',
      (gltf) => {
        if (!gltf || !gltf.scene) { onFallbackNeeded?.(); return; }
        if (state.isDisposed) { disposeObjectTree(gltf.scene); return; }
        if (!configureGoldenHallModel(gltf.scene)) { disposeObjectTree(gltf.scene); onFallbackNeeded?.(); return; }
        hall3DRoot.add(gltf.scene);
        state.model = gltf.scene;
        state.has3D = true;
        hitMesh3D.visible = true;
        if (centerHeroHit) centerHeroHit.visible = false;
        if (centerHeroPanel && centerHeroPanel.mesh) centerHeroPanel.mesh.visible = false;
      },
      undefined,
      () => { onFallbackNeeded?.(); }
    );
  }

  function setFog(color) {
    if (!color || !color.isColor) return;
    veilUniforms.uHallMistCol.value.copy(color);
    for (const c of hallCloudCurtains) c.mat.uniforms.uFogColor.value.copy(color);
    for (const w of pedestalMistWisps) w.mat.uniforms.uFogColor.value.copy(color);
  }

  function setFarHidden() {
    hall3DRoot.visible = false;
    summitBounceLight.intensity = 0.0;
    for (const c of hallCloudCurtains) c.mesh.visible = false;
    for (const w of pedestalMistWisps) w.mesh.visible = false;
  }

  function update({ t, dt, camZ, summitMix = 0, currentP = 0, inspectKind = null, dawn = null, lowTier = false, reducedMotion = false }) {
    const isInspecting = inspectKind === 'golden_hall';
    // Pre-fetch silently starting in Act 2 (p >= 0.36) so the 3D hall is 100% compiled BEFORE Act 4 (zero mid-walk swap!)
    if (!state.loadStarted && (currentP >= 0.36 || camZ < -72.0 || isInspecting)) {
      ensureLoaded();
    }
    // Weak-network safeguard: if climber reaches summit while 3D GLB is still downloading, arm 2D fallback until GLB arrives
    if (!state.has3D && state.loadStarted && (currentP >= 0.80 || camZ < -182.0 || isInspecting)) {
      onFallbackNeeded?.();
    }

    const driftScale = reducedMotion ? 0.0 : 1.0;
    veilUniforms.uHallTime.value = reducedMotion ? 0.0 : t;
    veilUniforms.uHallInspect.value = reducedMotion
      ? (isInspecting ? 1.0 : 0.0)
      : THREE.MathUtils.damp(veilUniforms.uHallInspect.value, isInspecting ? 1.0 : 0.0, 5.0, dt);
    const insp = veilUniforms.uHallInspect.value;
    const rimWarm = dawn ? dawn.cloudRimMix : THREE.MathUtils.smoothstep(summitMix, 0.10, 0.55);
    const baseUpper = dawn ? dawn.curtainUpperOpen : THREE.MathUtils.smoothstep(-camZ, 174.0, 192.0);
    const baseLower = dawn ? dawn.curtainLowerOpen : THREE.MathUtils.smoothstep(-camZ, 178.0, 196.0);
    const baseRidge = dawn ? dawn.ridgeGlintMix : THREE.MathUtils.smoothstep(summitMix, 0.22, 0.72);
    const baseBody = dawn ? dawn.hallBodyMix : THREE.MathUtils.smoothstep(summitMix, 0.35, 0.88);
    const upperOpen = THREE.MathUtils.lerp(baseUpper, 1.0, insp);
    const lowerOpen = THREE.MathUtils.lerp(baseLower, 1.0, insp);
    const ridgeLight = THREE.MathUtils.lerp(baseRidge, 1.0, insp);
    const bodyLight = THREE.MathUtils.lerp(baseBody, 1.0, insp);
    veilUniforms.uRidgeLight.value = ridgeLight;
    veilUniforms.uBodyLight.value = bodyLight;

    // Staggered parting cloud curtains: upper crown lifts first (82%–86% ridge reveal),
    // lower flanks part next (84%–89% bronze walls & terrace), warming only their upper rims first (78%–82%)!
    const approachFade = THREE.MathUtils.smoothstep(-camZ, 152.0, 168.0);
    for (const c of hallCloudCurtains) {
      const openVal = c.tier === 'upper' ? upperOpen : lowerOpen;
      const curtainAlpha = (1.0 - openVal) * approachFade;
      c.mat.uniforms.uTime.value = reducedMotion ? 0.0 : t;
      c.mat.uniforms.uOpacity.value = c.op * curtainAlpha;
      c.mat.uniforms.uWarmTint.value = 0.04 + 0.56 * rimWarm;
      c.mesh.position.x = c.bx + c.side * openVal * c.spread + Math.sin(t * 0.22 + c.bz) * 0.55 * driftScale;
      c.mesh.position.y = c.by + openVal * c.lift + Math.cos(t * 0.18 + c.bz) * 0.16 * driftScale;
      c.mesh.visible = curtainAlpha > 0.008 && camZ < -148.0;
    }

    // Whisper-soft low sunrise mist wisps cradling marble pedestal corners (skipped on saver tier)
    const wispVis = lowTier ? 0.0 : (THREE.MathUtils.smoothstep(bodyLight, 0.15, 0.82) * (1.0 - veilUniforms.uHallInspect.value * 0.65));
    for (const w of pedestalMistWisps) {
      w.mat.uniforms.uTime.value = reducedMotion ? 0.0 : t;
      w.mat.uniforms.uOpacity.value = 0.36 * wispVis;
      w.mat.uniforms.uWarmTint.value = 0.18 + 0.38 * bodyLight;
      w.mesh.position.x = w.bx + Math.sin(t * 0.16 + w.phase) * 0.95 * driftScale;
      w.mesh.visible = wispVis > 0.01 && camZ < -160.0;
    }

    if (state.has3D) {
      const inRange = camZ < -115.0 || isInspecting;
      hall3DRoot.visible = inRange;
      hitMesh3D.visible = inRange && (camZ < -186.0 || isInspecting);

      // Role-separated radiance bloom: roof tiles & beasts catch first dawn glint (82%–86%),
      // while bronze walls, marble pedestal & bounce fill follow as light descends (86%–90%), zero flash!
      const ridgeEnvRamp = THREE.MathUtils.lerp(0.24 + 0.52 * ridgeLight + 0.24 * bodyLight, 1.0, insp);
      const bodyEnvRamp = THREE.MathUtils.lerp(0.22 + 0.16 * ridgeLight + 0.62 * bodyLight, 1.0, insp);
      for (const entry of state.pbrMats) {
        const ramp = entry.role === 'ridge' ? ridgeEnvRamp : (entry.role === 'soffit' ? (0.45 + 0.55 * bodyLight) : bodyEnvRamp);
        entry.mat.envMapIntensity = entry.baseEnv * ramp;
      }

      const lampFlick = reducedMotion ? 1.0 : (1.0 + 0.16 * Math.sin(t * 2.8) * Math.cos(t * 1.7 + 0.4));
      if (state.lampMat) {
        state.lampMat.emissiveIntensity = (1.95 + (isInspecting ? 0.45 : 0.0)) * lampFlick * (0.14 + 0.86 * bodyLight);
      }
      lampHaloMat.uniforms.uTime.value = reducedMotion ? 0.0 : t;
      lampHaloMat.uniforms.uStrength.value = bodyLight * (isInspecting ? 1.05 : 0.78);

      const bounceStr = Math.max(bodyLight * 0.88 + ridgeLight * 0.12, isInspecting ? 1.0 : 0.0);
      summitBounceLight.intensity = inRange ? bounceStr * (isInspecting ? 0.78 : 0.62) : 0.0;
    } else if (centerHeroPanel && centerHeroPanel.mat && centerHeroPanel.mat.uniforms && centerHeroPanel.mat.uniforms.uOpacity) {
      const fbVis = centerHeroPanel.loaded ? THREE.MathUtils.smoothstep(Math.max(ridgeLight, bodyLight), 0.04, 0.85) * 0.96 : 0.0;
      centerHeroPanel.mat.uniforms.uOpacity.value = fbVis;
      if (centerHeroHit) centerHeroHit.visible = Boolean(centerHeroPanel.mesh?.visible && fbVis > 0.25 && (camZ < -186.0 || isInspecting));
    }
  }

  function dispose() {
    if (state.isDisposed) return;
    state.isDisposed = true;
    disposeObjectTree(state.model);
    state.model = null;
    state.pbrMats.length = 0;
    lampHaloMat.dispose();
    for (const c of hallCloudCurtains) { c.mesh.geometry?.dispose?.(); c.mat.dispose(); }
    for (const w of pedestalMistWisps) { w.mesh.geometry?.dispose?.(); w.mat.dispose(); }
  }

  return {
    hall3DRoot,
    hallAnchor,
    hitMesh3D,
    summitBounceLight,
    has3D: () => state.has3D,
    ensureLoaded,
    setFarHidden,
    setFog,
    update,
    dispose
  };
}
