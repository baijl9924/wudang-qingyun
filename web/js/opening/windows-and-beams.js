import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TERRACE4_Y, WINDOWS } from './scene-data.js?v=2';

export function buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1, materials }) {
  const {
    slateWallMat, stoneMat, bronzeMat, timberMat, lampGlowMat, MAX_SPOTS, spotLiftArr,
    stoneDiff, stoneNor, stoneRough, woodDiff, woodNor, woodRough
  } = materials;

/* ============================================================================
   7. REAL PALACE WINDOW VIEWS (GLSL LIVING CLOUD-LIGHT & HOVER INK-REVEAL!)
   ============================================================================ */
const interactables = [];
const windowEntries = [];
const lampHardwareMat = new THREE.MeshStandardMaterial({
  color: 0x4f4030,
  roughness: 0.44,
  metalness: 0.78,
  envMapIntensity: 0.95
});

WINDOWS.forEach((win, winIdx) => {
  const grp = new THREE.Group();
  grp.position.set(win.pos[0], win.pos[1], win.pos[2]);
  grp.rotation.y = win.rotY;

  // Hollow 4-rail bronze museum frame (own cloned material so focused painting frame softly glows!)
  const frameMat = bronzeMat.clone();
  const border = 0.075;
  const fDepth = 0.09;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  topRail.position.set(0, (win.h + border) * 0.5, 0.02);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2, border, fDepth), frameMat);
  botRail.position.set(0, -(win.h + border) * 0.5, 0.02);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  leftRail.position.set(-(win.w + border) * 0.5, 0, 0.02);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(border, win.h, fDepth), frameMat);
  rightRail.position.set((win.w + border) * 0.5, 0, 0.02);
  for (const r of [topRail, botRail, leftRail, rightRail]) {
    r.castShadow = true;
    r.receiveShadow = true;
  }
  grp.add(topRail, botRail, leftRail, rightRail);

  // Wall-anchored static mount group for cantilevered museum picture-lamp, arms & spotlight cone
  // (stays firmly bolted to the wall when the painting glides forward +0.36m during close inspection!)
  const mountGrp = new THREE.Group();
  mountGrp.position.set(win.pos[0], win.pos[1], win.pos[2]);
  mountGrp.rotation.y = win.rotY;

  const lampW = win.w * 0.46;
  const lampY = win.h * 0.5 + 0.30;
  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.032, 0.056), lampHardwareMat);
  lampBar.position.set(0, lampY, 0.30);
  lampBar.castShadow = true;
  const lampFilament = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.86, 0.012, 0.028), lampGlowMat);
  lampFilament.position.set(0, lampY - 0.018, 0.30);
  for (const ax of [-lampW * 0.34, lampW * 0.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.30), lampHardwareMat);
    arm.position.set(ax, lampY + 0.006, 0.15);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.020, 10), lampHardwareMat);
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(ax, lampY + 0.006, 0.01);
    mountGrp.add(arm, rosette);
  }
  // Soft overhead warm-gold gallery spotlight wash cone (signals clickable artwork from afar!)
  const spotConeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.25 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float y = 1.0 - vUv.y; // 0 at lamp -> 1 at bottom of frame
        float halfW = mix(0.20, 0.50, y);
        float x = abs(vUv.x - 0.5);
        float cone = (1.0 - smoothstep(halfW * 0.35, halfW, x)) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.28, 1.0, y));
        float pulse = 0.88 + 0.12 * sin(uTime * 1.6);
        float a = cone * uIntensity * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.48), a);
      }
    `
  });
  const spotCone = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 1.38, win.h * 1.32), spotConeMat);
  spotCone.position.set(0, 0.14, 0.14);
  spotCone.renderOrder = 4;
  mountGrp.add(lampBar, lampFilament, spotCone);
  scene.add(mountGrp);

  const tex = loadTex(win.img, true);
  // LIVING PALACE PAINTING SHADER:
  // Corridor: subtle living cloud/foliage breath + overhead museum spotlight
  // Focused Click: Song Xuan-paper ink-line blueprint (白描) -> mineral brushwork bloom (丹青) -> sunlit photo + cursor loupe!
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uLit: { value: 0.45 },
      uInspect: { value: 0 },
      uAnim: { value: 1.0 },
      uCurUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
      uAspect: { value: win.w / win.h },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0085 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uHover;
      uniform float uLit;
      uniform float uInspect;
      uniform float uAnim;
      uniform vec3 uCurUv;
      uniform float uAspect;
      uniform vec2 uParallax;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vW;

      float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x),
                   mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return pn(p) * 0.56 + pn(p * 2.1 + 3.1) * 0.30 + pn(p * 4.2 + 7.4) * 0.14; }

      void main() {
        float t = uTime;
        float live = 0.42 + 0.58 * max(max(uHover, uInspect), uLit * 0.72);
        vec2 q = vUv * vec2(uAspect, 1.0);

        // 1. Organic flowing brushwork motion + subtle museum-loupe magnification right under Bagua cursor!
        vec2 fl = vec2(
          fbm(q * 2.4 + vec2(t * 0.085, 0.0)) - 0.5,
          fbm(q * 2.4 + vec2(5.2, 1.7) - vec2(0.0, t * 0.065)) - 0.5
        );
        float skyWeight = smoothstep(0.12, 0.88, vUv.y) * 0.85 + 0.15;
        float breath = 1.0 - 0.016 * (0.5 + 0.5 * sin(t * 0.55 + vW.z * 0.25)) * live;
        vec2 pUv = (vUv - 0.5) * breath + 0.5
                 + uParallax * (0.011 * skyWeight * (1.0 - uInspect * 0.5))
                 + fl * (0.009 * live * skyWeight);

        // Subtle tactile 1.06x optical loupe zoom + sunlit gallery spot under Bagua cursor during inspection!
        vec2 cd = (vUv - uCurUv.xy) * vec2(uAspect, 1.0);
        float cr2 = dot(cd, cd);
        float loupe = exp(-cr2 * 16.0) * uCurUv.z * uInspect;
        pUv -= (cd / vec2(uAspect, 1.0)) * loupe * 0.042;
        pUv = clamp(pUv, vec2(0.006), vec2(0.994));

        vec3 img = texture2D(uMap, pUv).rgb;
        vec3 paintDab = texture2D(uMap, clamp(pUv + fl * 0.007, vec2(0.006), vec2(0.994))).rgb;
        vec3 col = mix(img, paintDab, 0.22 * live * (1.0 - uInspect * 0.55));

        // 2. LIVE SONG-DYNASTY WET-INK XUAN-PAPER DIFFUSION (界画白描墨稿 -> 宣纸水墨晕染 -> 丹青实景武当!)
        if (uInspect > 0.005 && uAnim < 0.998) {
          // 4-neighbor architectural fine-line ink drawing (界画白描) on warm woven Xuan paper
          vec2 px = vec2(0.0020, 0.0020 * uAspect);
          float lL = dot(texture2D(uMap, clamp(pUv - vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lR = dot(texture2D(uMap, clamp(pUv + vec2(px.x, 0.0), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lD = dot(texture2D(uMap, clamp(pUv - vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float lU = dot(texture2D(uMap, clamp(pUv + vec2(0.0, px.y), 0.004, 0.996)).rgb, vec3(0.299, 0.587, 0.114));
          float edgeInk = smoothstep(0.032, 0.18, abs(lR - lL) + abs(lU - lD));
          float lum = dot(img, vec3(0.299, 0.587, 0.114));
          float paperFiber = 0.935 + 0.065 * (pn(vUv * vec2(380.0, 280.0)) * 0.65 + pn(vUv * vec2(90.0, 70.0)) * 0.35);

          // Authentic Song monochrome Xuan-paper sketch (warm cream paper + fine pine-soot ink + light ink wash)
          vec3 xuanPaper = vec3(0.86, 0.82, 0.74) * paperFiber;
          vec3 inkWash = mix(xuanPaper, vec3(0.11, 0.15, 0.19), clamp((1.0 - lum) * 0.42 + edgeInk * 0.78, 0.0, 0.92));

          // Domain-warped organic wet-on-wet ink diffusion (水墨晕染 — ZERO grid/dots, pure flowing Xuan wash!)
          vec2 warp = vec2(
            fbm(q * 2.1 + vec2(1.4, 3.2)),
            fbm(q * 2.1 + vec2(5.8, 2.7))
          ) - 0.5;
          float cloudWash = fbm((q + warp * 0.58) * 2.35 + vec2(0.8, -0.4));
          float fineBleed = fbm((q + warp * 0.35) * 6.8 + vec2(3.1, 7.4));

          // Blooms organically from center plaque/architecture outward along curved Xuan paper grain
          float rad = length((vUv - vec2(0.5, 0.50)) * vec2(0.88, 1.05));
          float field = rad * 0.54 + cloudWash * 0.38 + fineBleed * 0.14;
          float front = uAnim * 1.24 - 0.06;

          // Smooth wet-paper pigment saturation + subtle wet-water absorption halo ahead of color
          float colorMask = smoothstep(field - 0.08, field + 0.06, front);
          float wetRim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
          float fadeEnd = 1.0 - smoothstep(0.84, 1.0, uAnim);

          // Slightly desaturated mineral-celadon intermediate wash that blooms into full crisp color
          vec3 mineralTone = mix(vec3(lum) * vec3(0.76, 0.86, 0.85), col, smoothstep(0.28, 0.88, colorMask));
          vec3 revealCol = mix(inkWash, mineralTone, colorMask);
          // Subtle wet-paper ink edge + whisper-fine sunlit gold leaf glint right at the blooming boundary
          revealCol = mix(revealCol, revealCol * vec3(0.84, 0.82, 0.78) + vec3(0.56, 0.40, 0.14) * 0.42, wetRim * fadeEnd * 0.85);
          col = mix(col, revealCol, uInspect);
        }

        // 3. Drifting sunlight, silky periodic diagonal gallery-glass highlight sweep (高光扫掠 -> invites click!) & cursor beam
        float sunWave = fbm(q * 1.6 + vec2(-t * 0.11, t * 0.04));
        float mistRibbon = smoothstep(0.46, 0.84, sunWave) * smoothstep(0.28, 0.96, vUv.y);
        col += vec3(0.96, 0.94, 0.88) * mistRibbon * (0.08 + 0.04 * live) * (1.0 - uInspect * 0.45);

        // Periodic aristocratic warm-gold sheen gliding diagonally across nearby clickable paintings!
        float sweepCycle = mod(t * 0.22 + vW.z * 0.07, 1.35);
        float diagCoord = vUv.x * 0.72 + vUv.y * 0.52;
        float sheenBand = exp(-pow((diagCoord - (sweepCycle - 0.12)) / 0.095, 2.0));
        float sheenAmt = sheenBand * smoothstep(0.25, 0.85, uLit) * (1.0 - uInspect) * (0.16 + 0.14 * uHover);
        // Subtle warm golden inner border shimmer when approaching or hovering
        float borderDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float goldEdgeGlint = (1.0 - smoothstep(0.0, 0.055, borderDist)) * (0.14 * smoothstep(0.35, 0.9, uLit) + 0.28 * uHover) * (1.0 - uInspect);
        col += vec3(1.0, 0.91, 0.68) * (sheenAmt + goldEdgeGlint);
        col *= 1.0 + loupe * 0.14 + uHover * (1.0 - uInspect) * 0.10;

        // 4. Fine archival silk-canvas weave grain + real overhead gallery spotlight ellipse!
        float weave = 0.97 + 0.045 * ph(floor(vUv * vec2(780.0, 560.0)));
        vec2 sq = vUv - vec2(0.5, 1.04);
        float spot = exp(-dot(sq * vec2(1.15, 0.92), sq * vec2(1.15, 0.92)) * 1.45);
        vec3 lampTint = mix(vec3(0.84, 0.88, 0.92), vec3(1.07, 1.03, 0.96), mix(0.35 + 0.65 * spot, 0.95, max(uHover, uInspect)));
        col *= lampTint * weave * mix(0.82, 1.04, max(uLit, uInspect));

        // Soft recessed museum inner-bevel edge shadow
        float edge = smoothstep(0.0, 0.04, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        col *= mix(0.78, 1.0, edge);
        col = min(col, vec3(0.98));

        // Clear atmospheric fog away completely when inspecting close up!
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * (1.0 - uInspect * 0.92);
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.72));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), mat);
  plane.position.z = 0.05;
  plane.userData = { kind: 'window', win, group: grp };
  grp.add(plane);

  // Sculptural Ming stele backing & slender bronze plinth supports for open-air Act 4 summit gallery monoliths
  if (win.freestanding) {
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(win.w + border * 2.4, win.h + border * 2.4, 0.14), slateWallMat);
    backSlab.position.set(0, 0, -0.09);
    grp.add(backSlab);
    const legH = Math.max(0.5, (win.pos[1] - win.h * 0.5) - TERRACE4_Y + 0.08);
    for (const lx of [-win.w * 0.34, win.w * 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, legH, 8), bronzeMat);
      leg.position.set(lx, -(win.h * 0.5 + legH * 0.5), -0.05);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8), stoneMat);
      foot.position.set(lx, -(win.h * 0.5 + legH) + 0.06, -0.05);
      grp.add(leg, foot);
    }
  }

  scene.add(grp);
  interactables.push(plane);
  const basePos = grp.position.clone();
  const baseQuat = grp.quaternion.clone();
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(baseQuat).normalize();
  windowEntries.push({
    win,
    winIdx,
    group: grp,
    mountGrp,
    plane,
    mat,
    frameMat,
    spotConeMat,
    basePos,
    baseQuat,
    normal,
    hoverVal: 0,
    litVal: 0.45,
    inspectMix: 0,
    animVal: 1.0,
    tiltX: 0,
    tiltY: 0
  });
});

/* ============================================================================
   8. INTERACTIVE 3D 「一柱十二梁」 PURE-TIMBER TRUE-CHAMFERED GLB ARTIFACT
      True 45° chamfered multi-node glTF 2.0 (/twelve_beams_baked.glb?v=4,
      8,192 tris + split static/movable AO + real HDRI IBL + soft shadows!)
   ============================================================================ */
const artifactGroup = new THREE.Group();
artifactGroup.position.set(-2.35, 1.55, -43.2);
scene.add(artifactGroup);

// Dark stone museum plinth rising out of the mirror pool
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 1.25, 24), stoneMat);
plinth.position.y = -1.0;
plinth.castShadow = true;
plinth.receiveShadow = true;
artifactGroup.add(plinth);
const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.026, 12, 36), bronzeMat);
plinthRing.rotation.x = Math.PI / 2;
plinthRing.position.y = -0.37;
artifactGroup.add(plinthRing);

const beamsCore = new THREE.Group();
beamsCore.position.y = -0.37;
artifactGroup.add(beamsCore);

// Lightweight fallback silhouette (hidden the instant /twelve_beams_baked.glb loads)
const fallbackBeamsGroup = new THREE.Group();
fallbackBeamsGroup.position.y = 1.02;
beamsCore.add(fallbackBeamsGroup);
const masterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 1.95, 8), timberMat);
fallbackBeamsGroup.add(masterCol);

const twelveBeams = [];
const tierHeights = [-0.42, 0.06, 0.54];
for (let tier = 0; tier < 3; tier++) {
  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI) / 2 + tier * (Math.PI / 6);
    const len = 1.15 - tier * 0.10;
    const beam = new THREE.Group();
    const woodBar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.105, len), timberMat);
    const tenonCap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.115, 0.08), timberMat);
    tenonCap.position.z = len * 0.45;
    beam.add(woodBar, tenonCap);
    beam.rotation.y = ang;
    beam.position.y = tierHeights[tier];
    fallbackBeamsGroup.add(beam);
    twelveBeams.push({
      mesh: beam,
      baseY: tierHeights[tier],
      dirX: Math.sin(ang),
      dirZ: Math.cos(ang),
      tier
    });
  }
}

// Conceptual True-Chamfered glTF 2.0 「一柱十二梁」 Mortise-and-Tenon Model (纯木梁枋 + 硬木楔榫 + 展示托座，无金属箍钉)
const glbMovables = [];
let beamsGlbLoaded = false;
const beamsGltfLoader = new GLTFLoader(loadMgr);
beamsGltfLoader.load('/twelve_beams_baked.glb?v=4', (gltf) => {
  const glbRoot = gltf.scene;
  glbRoot.scale.setScalar(0.68);
  // Share 5 calibrated PBR material archetypes across all 30 GLB meshes and dispose overwritten GLTF materials
  const glbMatStone = new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: stoneRough,
    color: 0x76828e,
    roughness: 0.72,
    metalness: 0.06,
    envMapIntensity: 0.95,
    vertexColors: true
  });
  const glbMatHardwood = new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: woodRough,
    color: 0x5c341d,
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.30,
    clearcoatRoughness: 0.34,
    envMapIntensity: 1.0,
    vertexColors: true
  });
  const glbMatMortise = new THREE.MeshStandardMaterial({
    color: 0x100a07,
    roughness: 0.94,
    metalness: 0.0,
    vertexColors: true
  });
  const glbMatVermilion = new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: woodRough,
    color: 0x8a2a20,
    roughness: 0.38,
    metalness: 0.03,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.96,
    vertexColors: true
  });
  const glbMatNanmu = new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: woodRough,
    color: 0xb17144,
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.26,
    clearcoatRoughness: 0.36,
    envMapIntensity: 1.05,
    vertexColors: true
  });
  const oldMats = new Set();
  glbRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.material) oldMats.add(obj.material);
    const mName = obj.material?.name || '';
    if (mName.includes('Stone')) obj.material = glbMatStone;
    else if (mName.includes('Hardwood') || mName.includes('Wedge') || mName.includes('Bronze')) obj.material = glbMatHardwood;
    else if (mName.includes('Mortise')) obj.material = glbMatMortise;
    else if (mName.includes('Vermilion')) obj.material = glbMatVermilion;
    else obj.material = glbMatNanmu;

    const ex = obj.userData || {};
    if (ex.kind === 'beam' && Array.isArray(ex.dir)) {
      glbMovables.push({
        obj,
        kind: 'beam',
        tier: ex.tier || 0,
        dirX: ex.dir[0],
        dirZ: ex.dir[1],
        basePos: obj.position.clone()
      });
    } else if (ex.kind === 'crown') {
      glbMovables.push({
        obj,
        kind: 'crown',
        basePos: obj.position.clone()
      });
    }
  });
  for (const om of oldMats) {
    if (om && typeof om.dispose === 'function') om.dispose();
  }
  beamsCore.add(glbRoot);
  fallbackBeamsGroup.visible = false;
  beamsGlbLoaded = true;
}, undefined, () => {
  // Fallback geometry remains visible if GLB fails to load
});

// Clickable invisible bounding cylinder for effortless Raycaster selection
const artifactHit = new THREE.Mesh(
  new THREE.CylinderGeometry(0.95, 0.95, 2.45, 12),
  new THREE.MeshBasicMaterial({ visible: false })
);
artifactHit.position.y = 0.72;
artifactHit.userData = { kind: 'artifact' };
artifactGroup.add(artifactHit);
interactables.push(artifactHit);

const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpTargetQuat = new THREE.Quaternion();

function updateWindowsAndBeams({ t, dt, camera, raycaster, curFog, state }) {
  if (state.inspecting && state.inspecting.kind === 'window') {
    raycaster.setFromCamera(state.mouseNdc, camera);
  }
  for (const we of windowEntries) {
    const isFocused = Boolean(state.inspecting && state.inspecting.kind === 'window' && state.inspecting.win === we.win);
    const targetH = (state.hoveredObj === we.plane || isFocused) ? 1.0 : 0.0;
    we.hoverVal += (targetH - we.hoverVal) * Math.min(1, dt * 5.0);
    we.inspectMix = THREE.MathUtils.damp(we.inspectMix, isFocused ? 1.0 : 0.0, 5.2, dt);

    if (isFocused) {
      we.animVal = Math.min(1.0, we.animVal + dt / 2.85);
    } else if (we.inspectMix < 0.02) {
      we.animVal = 1.0;
    }

    const lift = we.inspectMix * 0.36;
    if (typeof we.winIdx === 'number' && we.winIdx < MAX_SPOTS) {
      spotLiftArr[we.winIdx] = we.inspectMix;
    }
    we.group.position.copy(we.basePos).addScaledVector(we.normal, lift);
    const targetTX = isFocused ? state.mouseSmooth.x * 0.062 : 0.0;
    const targetTY = isFocused ? -state.mouseSmooth.y * 0.042 : 0.0;
    we.tiltX = THREE.MathUtils.damp(we.tiltX, targetTX, 5.5, dt);
    we.tiltY = THREE.MathUtils.damp(we.tiltY, targetTY, 5.5, dt);
    tmpEuler.set(we.tiltY, we.tiltX, 0);
    tmpQuat.setFromEuler(tmpEuler);
    tmpTargetQuat.copy(we.baseQuat).multiply(tmpQuat);
    we.group.quaternion.slerp(tmpTargetQuat, 1.0 - Math.exp(-8.0 * dt));

    const distW = Math.hypot(camera.position.x - we.win.pos[0], camera.position.z - we.win.pos[2]);
    const nearBeacon = (1.0 - THREE.MathUtils.smoothstep(distW, 12.0, 25.0)) * (1.0 - we.inspectMix);
    const frameBreath = 0.5 + 0.5 * Math.sin(t * 2.1 + we.win.pos[2] * 0.4);
    const glowAmt = Math.max(nearBeacon * (0.36 + 0.34 * frameBreath), we.hoverVal * 0.95, we.inspectMix * 0.72);
    we.frameMat.emissive.setHex(0xe2b155);
    we.frameMat.emissiveIntensity = glowAmt * 0.56;
    we.spotConeMat.uniforms.uTime.value = t;
    we.spotConeMat.uniforms.uIntensity.value = (nearBeacon * 0.24 + we.hoverVal * 0.16) * (1.0 - we.inspectMix);

    const cv = we.mat.uniforms.uCurUv.value;
    if (isFocused) {
      const pHit = raycaster.intersectObject(we.plane, false)[0];
      if (pHit && pHit.uv) {
        cv.x = THREE.MathUtils.damp(cv.x, pHit.uv.x, 8.5, dt);
        cv.y = THREE.MathUtils.damp(cv.y, pHit.uv.y, 8.5, dt);
        cv.z = THREE.MathUtils.damp(cv.z, 1.0, 5.0, dt);
      } else {
        cv.z = THREE.MathUtils.damp(cv.z, 0.0, 3.5, dt);
      }
    } else {
      cv.z = THREE.MathUtils.damp(cv.z, 0.0, 5.0, dt);
    }

    const otherDim = (state.inspecting && !isFocused) ? 0.35 : 1.0;
    const targetLit = (1.0 - THREE.MathUtils.smoothstep(distW, 8.0, 26.0)) * otherDim;
    we.litVal += (targetLit - we.litVal) * Math.min(1, dt * 3.5);
    we.mat.uniforms.uTime.value = t;
    we.mat.uniforms.uHover.value = we.hoverVal;
    we.mat.uniforms.uLit.value = isFocused ? 1.0 : Math.max(we.litVal, we.hoverVal);
    we.mat.uniforms.uInspect.value = we.inspectMix;
    we.mat.uniforms.uAnim.value = we.animVal;
    we.mat.uniforms.uParallax.value.set(state.mouseSmooth.x, state.mouseSmooth.y);
    we.mat.uniforms.uFogColor.value.copy(curFog);
  }

  beamsCore.rotation.y = t * 0.24;
  state.beamsExplodeVal += ((state.beamsExploded ? 1.0 : 0.0) - state.beamsExplodeVal) * Math.min(1, dt * 4.5);
  if (beamsGlbLoaded && glbMovables.length > 0) {
    const beamE = THREE.MathUtils.smoothstep(state.beamsExplodeVal, 0.08, 1.0);
    for (const m of glbMovables) {
      if (m.kind === 'beam') {
        m.obj.position.x = m.basePos.x + m.dirX * beamE * 0.44;
        m.obj.position.z = m.basePos.z + m.dirZ * beamE * 0.44;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * beamE * 0.14;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + beamE * 0.36;
      }
    }
  } else {
    for (const b of twelveBeams) {
      b.mesh.position.x = b.dirX * state.beamsExplodeVal * 0.42;
      b.mesh.position.z = b.dirZ * state.beamsExplodeVal * 0.42;
      b.mesh.position.y = b.baseY + (b.tier - 1) * state.beamsExplodeVal * 0.26;
    }
  }
}

  return {
    interactables,
    windowEntries,
    artifactGroup,
    plinthRing,
    beamsCore,
    fallbackBeamsGroup,
    twelveBeams,
    glbMovables,
    isBeamsGlbLoaded: () => beamsGlbLoaded,
    artifactHit,
    updateWindowsAndBeams
  };
}
