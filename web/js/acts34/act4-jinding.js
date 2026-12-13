/**
 * acts34/act4-jinding.js — Act 4 Tianzhu Golden Summit 360° Panoramic Sanctuary (1612M),
 * Swirling 3D Vertex-Displaced Dawn Cloud-Sea, 360° Song-Dynasty Horizon,
 * Celestial Taiji Light-Canopy, 136° Curved Real-Photo Sanctuary Arc,
 * and 7 Gliding Song-Ink Auspicious Cloud Cranes (金顶瑞鹤).
 *
 * All heavy Act 4 textures (/real_v3/rotunda_ancient_scroll_360.jpg,
 * /gallery_real/jindian_2025_b.jpg, /real_v7/photos/sunrise_wudang.jpg,
 * /real_v7/photos/sunset_wudang_a.jpg) are strictly deferred behind
 * idempotent ensureAct4AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

import { attachTianzhuGoldenHall3D } from '../opening/summit-golden-hall.js?v=17';

export function buildAct4Jinding({
  THREE, root, shared, TERRACE4_Y = 16.0, STAIR3_Z1 = -184.0, interactables = [], onPlayFoley = null
}) {
  const {
    slateWallMat, stoneMat, baseFogColor, gildedHairlineMat, nanyanBasaltMat,
    fogAwareMats, photoFallbackTex, puffTexs, realCloudSeaTex,
    loadDeferredTex, registerPuffUniform, registerCloudSeaUniform,
    ensureCloudFallbacksLoaded, ensureKarstTexturesLoaded,
    addSculptedKarstCrag, addBox, buildMinimalLantern, makePanoramicPhotoMat, makeRealCloudPuffMat
  } = shared;

  const PASS_UV_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;

  const SUMMIT_CENTER_Z = -206.2;
  const RIM_RADIUS = 22.0;

  /* --------------------------------------------------------------------------
     4A. MINIMALIST CIRCULAR STONE SANCTUARY RIM + ENTRY WINGS + TIANZHU KARST
     -------------------------------------------------------------------------- */
  const summitRimGroup = new THREE.Group();
  summitRimGroup.name = 'SummitCircularRim';
  summitRimGroup.visible = false;
  root.add(summitRimGroup);

  const rimSegs = 40;
  const rimAngles = [];
  for (let i = 0; i < rimSegs; i++) {
    const aMid = ((i + 0.5) / rimSegs) * Math.PI * 2;
    // Leave clean 7.6m entry opening on south side (+Z) connecting from Three-Heaven-Gates steps
    if (Math.cos(aMid) > 0.945 && Math.abs(Math.sin(aMid)) < 0.24) continue;
    // Leave clean northern arrival opening (-Z) where the 3D Golden Hall marble Danbi stairs dock flush!
    if (Math.cos(aMid) < -0.985 && Math.abs(Math.sin(aMid)) < 0.14) continue;
    rimAngles.push(aMid);
  }
  // Exact non-overlapping chord length + InstancedMesh batching (114 boxes -> 3 draw calls, ZERO seam Z-fighting!)
  const rimSegLen = 2 * RIM_RADIUS * Math.sin(Math.PI / rimSegs) - 0.006;
  const instRimBlock = new THREE.InstancedMesh(new THREE.BoxGeometry(rimSegLen, 0.56, 0.36), slateWallMat, rimAngles.length);
  const instRimSkirt = new THREE.InstancedMesh(new THREE.BoxGeometry(rimSegLen - 0.004, 0.78, 0.46), nanyanBasaltMat, rimAngles.length);
  const instRimGold = new THREE.InstancedMesh(new THREE.BoxGeometry(rimSegLen, 0.035, 0.40), gildedHairlineMat, rimAngles.length);
  const _rimDummy = new THREE.Object3D();
  rimAngles.forEach((aMid, idx) => {
    const px = Math.sin(aMid) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * RIM_RADIUS;
    _rimDummy.rotation.set(0, aMid, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y + 0.26, pz); _rimDummy.updateMatrix(); instRimBlock.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y - 0.38, pz); _rimDummy.updateMatrix(); instRimSkirt.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.56, pz); _rimDummy.updateMatrix(); instRimGold.setMatrixAt(idx, _rimDummy.matrix);
  });
  instRimBlock.instanceMatrix.needsUpdate = true;
  instRimSkirt.instanceMatrix.needsUpdate = true;
  instRimGold.instanceMatrix.needsUpdate = true;
  summitRimGroup.add(instRimBlock, instRimSkirt, instRimGold);

  // Ceremonial Flared Summit Entry Wings connecting Stairway 3 top newels into the circular Golden Summit rim
  addBox(summitRimGroup, 6.32, 0.24, 0.92, stoneMat, 0.0, TERRACE4_Y - 0.105, STAIR3_Z1 - 0.42);
  addBox(summitRimGroup, 5.84, 0.028, 0.04, gildedHairlineMat, 0.0, TERRACE4_Y + 0.022, STAIR3_Z1 - 0.87);

  const rimGapAngle = (2.0 / rimSegs) * Math.PI * 2; // exact south cut edge of segment i=2 & i=37 (18 deg)
  const rimEndX = Math.sin(rimGapAngle) * RIM_RADIUS;
  const rimEndZ = SUMMIT_CENTER_Z + Math.cos(rimGapAngle) * RIM_RADIUS;
  for (const sd of [-1, 1]) {
    const x0 = sd * 2.92;
    const z0 = STAIR3_Z1 - 0.04;
    const x1 = sd * rimEndX;
    const z1 = rimEndZ;
    const wingLen = Math.hypot(x1 - x0, z1 - z0) + 0.28;
    const wingMidX = (x0 + x1) * 0.5;
    const wingMidZ = (z0 + z1) * 0.5;
    const wingRotY = Math.atan2(x1 - x0, z1 - z0);

    // Solid bluestone triangular deck slab starting strictly outside summitEntryApron (|x| >= 3.16)
    const fillShape = new THREE.Shape();
    fillShape.moveTo(sd * 3.16, -STAIR3_Z1 + 0.04);
    fillShape.lineTo(sd * (rimEndX + 0.12), -rimEndZ);
    const arcSteps = 5;
    for (let ai = 0; ai <= arcSteps; ai++) {
      const xArc = THREE.MathUtils.lerp(rimEndX + 0.04, 3.16, ai / arcSteps);
      const zArc = SUMMIT_CENTER_Z + Math.sqrt(Math.max(1.0, (RIM_RADIUS - 0.12) * (RIM_RADIUS - 0.12) - xArc * xArc));
      fillShape.lineTo(sd * xArc, -zArc);
    }
    fillShape.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(fillShape, { depth: 0.24, bevelEnabled: false });
    fillGeo.rotateX(-Math.PI / 2);
    const fillDeck = new THREE.Mesh(fillGeo, stoneMat);
    fillDeck.position.set(0, TERRACE4_Y - 0.232, 0);
    summitRimGroup.add(fillDeck);

    addBox(summitRimGroup, 0.36, 0.58, wingLen, slateWallMat, wingMidX, TERRACE4_Y + 0.27, wingMidZ, { rotY: wingRotY });
    addBox(summitRimGroup, 0.46, 0.78, wingLen + 0.04, nanyanBasaltMat, wingMidX, TERRACE4_Y - 0.38, wingMidZ, { rotY: wingRotY });
    addBox(summitRimGroup, 0.40, 0.036, wingLen, gildedHairlineMat, wingMidX, TERRACE4_Y + 0.58, wingMidZ, { rotY: wingRotY });
    // Corner terminal post cleanly anchoring where the flared entry wing meets the circular rim
    addBox(summitRimGroup, 0.52, 0.84, 0.52, slateWallMat, x1, TERRACE4_Y + 0.40, z1);
    addBox(summitRimGroup, 0.58, 0.06, 0.58, nanyanBasaltMat, x1, TERRACE4_Y + 0.84, z1);
    addBox(summitRimGroup, 0.60, 0.032, 0.60, gildedHairlineMat, x1, TERRACE4_Y + 0.79, z1);
  }

  // Sculpted Tianzhu Peak Rocky Cliff Massif cradling Terrace 4's circular summit rim
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    if (Math.cos(a) > 0.82 && Math.abs(Math.sin(a)) < 0.56) continue;
    const radSpan = Math.cos(a) > 0.45 ? 3.1 : 4.2;
    addSculptedKarstCrag(summitRimGroup, {
      cx: Math.sin(a) * (RIM_RADIUS - 2.2), cz: SUMMIT_CENTER_Z + Math.cos(a) * (RIM_RADIUS - 2.2),
      rx: radSpan, rz: radSpan, yTop: TERRACE4_Y - 0.82, yBot: TERRACE4_Y - 8.6,
      segs: 24, tiers: 10, seed: 90.0 + k * 2.3, taperPow: 1.24, rectPow: 1.65
    });
  }

  // Subtle low architectural bollard lanterns spacing gently around the southern rim
  for (const deg of [45, 135, 225, 315]) {
    const rad = (deg * Math.PI) / 180;
    buildMinimalLantern(
      Math.sin(rad) * (RIM_RADIUS - 0.55), TERRACE4_Y + 0.04, SUMMIT_CENTER_Z + Math.cos(rad) * (RIM_RADIUS - 0.55),
      0.85, true, 0, summitRimGroup
    );
  }

  /* --------------------------------------------------------------------------
     4B. 360° 3D VERTEX-DISPLACED DAWN CLOUD-SEA + CLOUD RING + DAWN HALO
     -------------------------------------------------------------------------- */
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
      uWarmMix: { value: 0.0 },
      uRimWarm: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      float waveHeight(vec2 q, float t) {
        float w1 = sin(q.x * 0.052 + t * 0.28) * cos(q.y * 0.048 - t * 0.22);
        float w2 = sin((q.x * 0.092 - q.y * 0.074) + t * 0.36) * 0.55;
        float w3 = cos((q.x * 0.145 + q.y * 0.125) - t * 0.44) * 0.28;
        return (w1 + w2 + w3);
      }

      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        // Keep cloud swells smoothly flat right inside the sanctuary rim (r < 0.18) and outer fade (r > 0.95)
        float ampMask = smoothstep(0.14, 0.32, r) * (1.0 - smoothstep(0.76, 1.0, r));
        float h0 = waveHeight(p.xy, uTime);
        float eps = 1.6;
        float hx = waveHeight(p.xy + vec2(eps, 0.0), uTime);
        float hy = waveHeight(p.xy + vec2(0.0, eps), uTime);
        float amp = 3.6 * ampMask;
        p.z += h0 * amp; // plane rotated -PI/2 around X -> local +Z displaces world +Y!

        // Analytical displaced cloud-billow normal in world space
        float dX = ((hx - h0) / eps) * amp;
        float dZ = -((hy - h0) / eps) * amp;
        vBillowN = normalize(vec3(-dX, 1.0, -dZ));
        vCrest = clamp(h0 * 0.42 + 0.5, 0.0, 1.0);

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uSummitMix;
      uniform float uWarmMix;
      uniform float uRimWarm;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        // Dual-layer real photographic billowing cloud-sea combined with true 3D vertex wave relief!
        vec2 uv1 = vW.xz * 0.013 + vec2(uTime * 0.006, -uTime * 0.004);
        vec2 uv2 = vW.xz * 0.025 - vec2(uTime * 0.004, uTime * 0.005);
        float c1 = texture2D(uMap, uv1).r;
        float c2 = texture2D(uMap, uv2).r;
        float texBillow = smoothstep(0.28, 0.85, c1 * 0.65 + c2 * 0.35);
        float billows = clamp(mix(texBillow, vCrest, 0.38), 0.0, 1.0);

        // Directional golden dawn sun scattering across the 3D displaced cloud ridges:
        // Stage 2 warms sun-facing wave crests first (uRimWarm) while troughs remain cool slate until uWarmMix rises!
        vec3 sunDir = normalize(vec3(-0.22, 0.44, -0.87));
        float sunFace = clamp(dot(normalize(vBillowN), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sunAngle = clamp((-centered.y + 0.58) * 0.72, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.20, 0.30, 0.42), vec3(0.32, 0.23, 0.22), uWarmMix);
        vec3 pillowCol = mix(vec3(0.84, 0.89, 0.94), vec3(1.00, 0.84, 0.60), uWarmMix);
        vec3 col = mix(troughCol, pillowCol, clamp(billows * (0.72 + 0.42 * sunFace), 0.0, 1.0));
        // Radiant sunlit golden rim grazing the 3D wave crests toward dawn (-Z)
        col += vec3(0.32, 0.17, 0.05) * sunAngle * billows * sunFace * max(uWarmMix, uRimWarm * 0.72);

        float innerFade = smoothstep(0.14, 0.28, r);
        float outerFade = 1.0 - smoothstep(0.56, 0.98, r);
        // Smooth analytical Stairway 3 corridor clearance so billowing cloud-sea hugs the flanks without hard tread Z-cuts!
        float inStairZ = smoothstep(-186.5, -183.5, vW.z) * (1.0 - smoothstep(-161.5, -157.5, vW.z));
        float stairCorridorClear = 1.0 - inStairZ * (1.0 - smoothstep(3.2, 7.2, abs(vW.x)));
        float reveal = smoothstep(0.02, 0.68, uSummitMix);
        float a = innerFade * outerFade * stairCorridorClear * (0.46 + 0.48 * billows) * reveal;
        if (a < 0.005) discard;
        col = mix(col, uFogColor, smoothstep(0.62, 0.98, r) * 0.40);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  registerCloudSeaUniform(cloudSeaMat.uniforms.uMap);
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 96, 96), cloudSeaMat);
  cloudSeaMesh.rotation.x = -Math.PI / 2;
  cloudSeaMesh.position.set(0, TERRACE4_Y - 3.6, SUMMIT_CENTER_Z);
  cloudSeaMesh.visible = false;
  root.add(cloudSeaMesh);

  // Subtle ring of 6 backlit real cloud billows floating gently just below the 1612m summit rim
  const summitCloudRing = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.42;
    const rad = RIM_RADIUS + 11.5;
    const mat = makeRealCloudPuffMat(puffTexs[i % puffTexs.length], { baseOpacity: 0.56, warmDawn: 0.85 });
    registerPuffUniform(i, mat.uniforms.uMap);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(28.0, 10.5), mat);
    mesh.position.set(Math.sin(ang) * rad, TERRACE4_Y - 1.2 + (i % 2) * 1.4, SUMMIT_CENTER_Z + Math.cos(ang) * rad);
    mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
    mesh.visible = false;
    root.add(mesh);
    summitCloudRing.push({ mesh, mat, baseAng: ang, rad });
  }

  // Restrained Song-Gilded Low-Horizon Dawn Atmospheric Scatter
  const dawnHaloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.34)) * vec2(1.55, 2.35);
        float r2 = dot(c, c);
        float r = sqrt(r2);
        float horizonScatter = exp(-r2 * 2.6) * 0.24 + exp(-r2 * 9.5) * 0.12;
        float shimmer = 0.94 + 0.06 * sin(uTime * 0.35);
        float alpha = horizonScatter * shimmer * (smoothstep(0.0, 0.70, uSummitMix) * 0.70) * (1.0 - smoothstep(0.68, 1.0, r));
        vec3 col = mix(vec3(0.92, 0.50, 0.14), vec3(1.00, 0.72, 0.32), exp(-r2 * 5.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.32));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(66, 26), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 8.6, -254.0);
  dawnHalo.visible = false;
  root.add(dawnHalo);

  /* --------------------------------------------------------------------------
     4C. 360° OUTER SONG-DYNASTY GOLDEN HORIZON + CELESTIAL TAIJI SKY-CANOPY
         + SEAMLESS 136° CURVED REAL-PHOTO GOLDEN SUMMIT SANCTUARY ARC
     -------------------------------------------------------------------------- */
  const act4DeferredTexBindings = [];

  // Outer 360° Continuous Song-Dynasty Panoramic Mountain Horizon (《千里江山图》 Public Domain)
  const outerScrollMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    uniforms: { uMap: { value: photoFallbackTex }, uFogColor: { value: baseFogColor.clone() }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec3 tx = texture2D(uMap, vec2(vUv.x, vUv.y)).rgb;
        float lum = dot(tx, vec3(0.299, 0.587, 0.114));
        vec3 gilded = mix(vec3(lum) * vec3(0.95, 0.88, 0.76), tx * vec3(1.06, 0.96, 0.80), 0.72);
        vec3 col = mix(gilded, uFogColor, 0.28);
        float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float a = vFade * smoothstep(0.04, 0.62, uSummitMix) * 0.68;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  fogAwareMats.push(outerScrollMat);
  let outerScrollLoaded = false;
  act4DeferredTexBindings.push({
    url: '/real_v3/rotunda_ancient_scroll_360.webp',
    opts: { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping },
    mat: outerScrollMat,
    onLoad: () => { outerScrollLoaded = true; }
  });

  const outerHorizonRing = new THREE.Mesh(new THREE.CylinderGeometry(54.0, 54.0, 22.0, 72, 1, true), outerScrollMat);
  outerHorizonRing.position.set(0, TERRACE4_Y + 6.8, SUMMIT_CENTER_Z);
  outerHorizonRing.visible = false;
  root.add(outerHorizonRing);

  // Celestial Overhead Rotating Golden Taiji & Bagua Astronomical Light-Halo
  const taijiCanopyMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = r > 1e-4 ? atan(p.y, p.x) : 0.0;
        float rot = uTime * 0.09;
        float ca = cos(rot), sa = sin(rot);
        vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        // Delicate astronomical rings & 8-direction Bagua compass ticks
        float dOuter = (r - 0.78) * 42.0;
        float dInner = (r - 0.52) * 38.0;
        float dCore  = (r - 0.26) * 34.0;
        float ringOuter = exp(-(dOuter * dOuter)) * 0.65;
        float ringInner = exp(-(dInner * dInner)) * 0.55;
        float ringCore  = exp(-(dCore * dCore)) * 0.35;
        float sector8 = smoothstep(0.92, 0.99, abs(cos((ang - rot) * 4.0))) * smoothstep(0.54, 0.58, r) * (1.0 - smoothstep(0.74, 0.78, r));

        // Ethereal Yin-Yang S-curve light filament inside r < 0.52
        float sCurveX = sin(clamp(pr.y / 0.52, -1.0, 1.0) * 3.14159) * 0.19;
        float sDist = abs(pr.x - sCurveX) * 26.0;
        float taijiArc = exp(-(sDist * sDist)) * (1.0 - smoothstep(0.46, 0.53, r)) * 0.52;
        float dEyeA = length(pr - vec2(0.0, 0.25)) * 20.0;
        float dEyeB = length(pr - vec2(0.0, -0.25)) * 20.0;
        float eyeA = exp(-(dEyeA * dEyeA)) * 0.58;
        float eyeB = exp(-(dEyeB * dEyeB)) * 0.35;

        float haloGlow = exp(-r * r * 3.2) * 0.16;
        float intensity = (ringOuter + ringInner + ringCore + sector8 * 0.38 + taijiArc + eyeA + eyeB + haloGlow)
                        * (1.0 - smoothstep(0.84, 1.0, r)) * (smoothstep(0.20, 0.82, uSummitMix) * 0.72);
        vec3 col = mix(vec3(0.86, 0.54, 0.18), vec3(0.98, 0.74, 0.38), clamp(ringOuter + taijiArc, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * 0.28, 0.0, 0.19));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const taijiCanopy = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), taijiCanopyMat);
  taijiCanopy.rotation.x = Math.PI / 2;
  taijiCanopy.position.set(0, TERRACE4_Y + 16.5, SUMMIT_CENTER_Z - 3.5);
  taijiCanopy.visible = false;
  root.add(taijiCanopy);

  const ARC_R = 20.6;
  const goldenHallGroup = new THREE.Group();
  goldenHallGroup.name = 'TianzhuGoldenHall';
  goldenHallGroup.position.set(0, TERRACE4_Y, SUMMIT_CENTER_Z - ARC_R);
  root.add(goldenHallGroup);

  const sanctuaryArcRoot = new THREE.Group();
  sanctuaryArcRoot.position.set(0, 0, ARC_R);
  goldenHallGroup.add(sanctuaryArcRoot);

  function addCurvedPanoramicPanel({
    texUrl, centerTheta, arcRad, height, yCenter, radiusOffset = 0, renderOrder = 2,
    clickableKind = null, hitHeight = null, hitYCenter = null, deferLoad = true, ...matOpts
  }) {
    const mat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: true, edgeSoftX: 0.18, edgeSoftY: 0.05, topAlphaSoft: 0.26,
      warmTint: [1.05, 1.00, 0.92], fogScale: 0.24, opacity: 0.0, depthWrite: false, ...matOpts
    });

    const rUse = ARC_R + radiusOffset;
    const thetaStart = centerTheta - arcRad * 0.5;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rUse, rUse, height, 48, 1, true, thetaStart, arcRad), mat);
    mesh.position.y = yCenter;
    mesh.renderOrder = renderOrder;
    sanctuaryArcRoot.add(mesh);

    let hitMesh = null;
    if (clickableKind) {
      const hUse = typeof hitHeight === 'number' ? hitHeight : height;
      const yUse = typeof hitYCenter === 'number' ? hitYCenter : yCenter;
      hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rUse - 0.10, rUse - 0.10, hUse, 20, 1, true, thetaStart, arcRad),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hitMesh.position.y = yUse;
      hitMesh.userData = { kind: clickableKind };
      sanctuaryArcRoot.add(hitMesh);
      interactables.push(hitMesh);
    }
    const panel = { mesh, mat, hitMesh, loaded: false, texUrl };
    if (deferLoad && texUrl) {
      act4DeferredTexBindings.push({
        url: texUrl,
        opts: { srgb: true },
        mat,
        onLoad: () => { panel.loaded = true; }
      });
    }
    return panel;
  }

  // Left & Right Grand Overlapping Dawn/Sunset Real-Photo Mountain Scrolls (enlarged + positioned cleanly behind 3D Golden Hall!)
  const wingBaseOpts = {
    arcRad: 1.18, height: 15.2, yCenter: 7.55, radiusOffset: 11.4,
    edgeSoftX: 0.30, edgeSoftY: 0.10, topAlphaSoft: 0.36, warmTint: [1.08, 0.97, 0.85],
    skyKeyStrength: 0.36, skyKeyMinY: 0.56, shadowLift: 0.28,
    cloudVeilNear: 44.0, cloudVeilFar: 78.0, cloudVeilFade: 0.84, fogScale: 0.24, renderOrder: 1
  };
  const leftWingPanel = addCurvedPanoramicPanel({ ...wingBaseOpts, texUrl: '/real_v7/photos/sunrise_wudang.webp', centerTheta: Math.PI + 0.68 });
  const rightWingPanel = addCurvedPanoramicPanel({ ...wingBaseOpts, texUrl: '/real_v7/photos/sunset_wudang_a.webp', centerTheta: Math.PI - 0.68 });

  // Center Hero Curved Panoramic Canvas: Lazy Zero-Flash Fallback ONLY if 3D Golden Hall GLB fails to load!
  const centerHeroPanel = addCurvedPanoramicPanel({
    texUrl: '/gallery_real/jindian_2025_b.webp', centerTheta: Math.PI, arcRad: 0.86, height: 9.0, yCenter: 4.55,
    radiusOffset: 0.0, edgeSoftX: 0.28, edgeSoftY: 0.07, topAlphaSoft: 0.32, warmTint: [1.05, 0.93, 0.78],
    skyKeyStrength: 0.92, skyKeyMinY: 0.44, dawnGrade: 0.74,
    cloudVeilNear: 34.0, cloudVeilFar: 68.0, cloudVeilFade: 0.78, fogScale: 0.26, renderOrder: 2,
    clickableKind: 'golden_hall', hitHeight: 4.8, hitYCenter: 2.45, deferLoad: false
  });
  centerHeroPanel.mesh.visible = false;
  const summitWingPanels = [leftWingPanel, rightWingPanel];
  let centerFallbackRequested = false;
  const summitGoldenHall = attachTianzhuGoldenHall3D({
    THREE,
    root,
    centerHeroPanel,
    centerHeroHit: centerHeroPanel.hitMesh,
    interactables,
    puffTexs,
    registerPuffUniform,
    TERRACE4_Y,
    fogColor: baseFogColor,
    onFallbackNeeded: () => {
      if (centerFallbackRequested) return;
      centerFallbackRequested = true;
      loadDeferredTex('/gallery_real/jindian_2025_b.webp', { srgb: true }, (tex) => {
        centerHeroPanel.mat.uniforms.uMap.value = tex;
        centerHeroPanel.loaded = true;
        if (!summitGoldenHall.has3D()) centerHeroPanel.mesh.visible = true;
      });
    }
  });
  goldenHallGroup.visible = false;

  // Subtle Golden Dawn Dust Motes drifting peacefully over the 1612m sky-mirror
  const MOTE_COUNT = 180;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeed = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ang = (i * 2.399963) % (Math.PI * 2);
    const rad = 3.5 + ((i * 37) % 100) * 0.175;
    motePos[i * 3 + 0] = Math.sin(ang) * rad;
    motePos[i * 3 + 1] = TERRACE4_Y + 0.5 + ((i * 53) % 100) * 0.095;
    motePos[i * 3 + 2] = SUMMIT_CENTER_Z + Math.cos(ang) * rad;
    moteSeed[i] = i * 0.37;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.26 + aSeed) * 0.52;
        p.y += sin(uTime * 0.38 + aSeed * 1.6) * 0.34;
        p.z += cos(uTime * 0.22 + aSeed * 1.2) * 0.52;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / max(-mv.z, 1.0), 1.4, 5.2);
        vAlpha = 0.38 + 0.48 * sin(uTime * 1.2 + aSeed * 2.9);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSummitMix;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float disc = 1.0 - smoothstep(0.14, 0.5, d);
        gl_FragColor = vec4(1.0, 0.74, 0.34, disc * vAlpha * (smoothstep(0.16, 0.78, uSummitMix) * 0.70));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const summitMotes = new THREE.Points(moteGeo, moteMat);
  summitMotes.visible = false;
  root.add(summitMotes);

  /* --------------------------------------------------------------------------
     4D. AUSPICIOUS SONG-INK CLOUD CRANES (金顶瑞鹤 · 凌云盘旋)
         7 sculptural Xuan-white & pine-ink red-crowned cranes gliding serenely
         in front of the 136° Golden Summit Sanctuary with dual-hinge wingbeats!
     -------------------------------------------------------------------------- */
  const summitCranesGroup = new THREE.Group();
  summitCranesGroup.name = 'SummitAuspiciousCranes';
  summitCranesGroup.visible = false;
  root.add(summitCranesGroup);

  function buildCraneWingPairGeometry() {
    const SPAN_SEGS = 14;
    const CHORD_SEGS = 4;
    const WING_SPAN = 1.18;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (const side of [-1, 1]) {
      const baseVertex = positions.length / 3;
      for (let i = 0; i <= SPAN_SEGS; i++) {
        const s = i / SPAN_SEGS; // 0 = shoulder, 1 = primary wingtip
        const x = side * (0.065 + s * WING_SPAN);
        const leadZ = 0.19 + Math.sin(s * Math.PI * 0.82) * 0.14 - s * s * 0.36;
        const taper = Math.pow(Math.max(0, 1.0 - s), 0.58);
        const featherNotch = s > 0.70 ? Math.sin((s - 0.70) * 46.0) * 0.024 * (1.0 - s * 0.35) : 0.0;
        const chordWidth = (0.48 * taper + 0.055 * (1.0 - s * 0.65)) + featherNotch;
        const trailZ = leadZ - Math.max(0.032, chordWidth);
        const camberY = Math.sin(s * Math.PI) * 0.052 - s * 0.018;

        for (let j = 0; j <= CHORD_SEGS; j++) {
          const c = j / CHORD_SEGS; // 0 = leading edge, 1 = trailing edge
          const z = leadZ + (trailZ - leadZ) * c;
          const arch = Math.sin(c * Math.PI) * 0.032 * (1.0 - s * 0.55);
          positions.push(x, camberY + arch, z);
          uvs.push(s, c);
        }
      }
      const stride = CHORD_SEGS + 1;
      for (let i = 0; i < SPAN_SEGS; i++) {
        for (let j = 0; j < CHORD_SEGS; j++) {
          const a = baseVertex + i * stride + j;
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

  const craneWingGeo = buildCraneWingPairGeometry();
  const craneTorsoGeo = new THREE.SphereGeometry(0.115, 14, 10); craneTorsoGeo.scale(0.84, 0.70, 2.75);
  const craneNeckGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, 0.24),
    new THREE.Vector3(0, 0.055, 0.48),
    new THREE.Vector3(0, 0.072, 0.72),
    new THREE.Vector3(0, 0.058, 0.90)
  ]), 12, 0.031, 8, false);
  const craneHeadGeo = new THREE.SphereGeometry(0.048, 10, 8); craneHeadGeo.scale(0.86, 0.84, 1.28);
  const craneCrownGeo = new THREE.SphereGeometry(0.024, 8, 6); craneCrownGeo.scale(0.95, 0.65, 1.25);
  const craneBeakGeo = new THREE.ConeGeometry(0.017, 0.23, 6); craneBeakGeo.rotateX(Math.PI / 2);
  const craneTailGeo = new THREE.ConeGeometry(0.125, 0.34, 5); craneTailGeo.rotateX(-Math.PI / 2); craneTailGeo.scale(1.05, 0.28, 1.0);
  const craneLegGeo = new THREE.CylinderGeometry(0.009, 0.007, 0.56, 5); craneLegGeo.rotateX(Math.PI / 2);
  const craneNeckBandGeo = new THREE.CylinderGeometry(0.032, 0.035, 0.24, 7);

  const mkCraneMat = (color, emissive, emissiveIntensity, roughness, metalness = 0.0) => new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color(emissive),
    emissiveIntensity,
    roughness,
    metalness,
    transparent: true,
    opacity: 1.0
  });
  const craneWhiteMat = mkCraneMat('#f7f2e7', '#d8b67c', 0.22, 0.72, 0.04);
  const craneInkMat   = mkCraneMat('#19212a', '#10161e', 0.08, 0.80, 0.06);
  const craneCrownMat = mkCraneMat('#b62d22', '#8c2218', 0.35, 0.55);
  const craneBeakMat  = mkCraneMat('#d4b672', '#9c7d3c', 0.22, 0.50);

  function makeCraneWingMat(phaseOffset, flapSpeed) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phaseOffset },
        uSpeed: { value: flapSpeed },
        uOpacity: { value: 0.0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0046 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vW;
        varying float vLift;

        void main() {
          vUv = uv;
          vec3 p = position;
          float s = uv.x; // 0 shoulder -> 1 wingtip
          float ph = uTime * uSpeed + uPhase;
          // Serene Taoist wingbeat cadence: slow deep beats alternating with effortless thermal glide
          float glideCycle = 0.62 + 0.38 * sin(uTime * 0.42 + uPhase * 1.7);
          float innerFlap = sin(ph) * 0.42 * glideCycle;
          float outerLag = sin(ph - 0.85 * s) * 0.58 * glideCycle;
          float yOff = (innerFlap * s + outerLag * s * s) * 0.88 + 0.08 * s * (1.0 - 0.35 * glideCycle);
          p.y += yOff;
          float tuck = 1.0 - abs(yOff) * 0.14 * s;
          p.x *= tuck;
          p.y += cos(ph - 0.5 * s) * 0.045 * uv.y * s * glideCycle;

          vLift = yOff;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vW;
        varying float vLift;

        void main() {
          float s = vUv.x;
          float c = vUv.y;

          // Iconic Chinese red-crowned crane plumage: luminous Xuan-white inner wing + Song-ink black primary tips & trailing tertials
          float tipInk = smoothstep(0.60, 0.80, s);
          float trailInk = smoothstep(0.56, 0.82, c) * smoothstep(0.28, 0.58, s);
          float inkMask = clamp(max(tipInk, trailInk * 0.94), 0.0, 1.0);

          float ribs = 0.96 + 0.04 * sin(s * 54.0 + c * 4.0);
          vec3 whitePlume = vec3(0.98, 0.95, 0.89) * ribs;
          vec3 inkPlume = vec3(0.08, 0.11, 0.15) * (0.92 + 0.08 * ribs);

          float sunKiss = (1.0 - c) * (0.55 + 0.45 * smoothstep(-0.3, 0.45, vLift));
          vec3 col = mix(whitePlume, inkPlume, inkMask);
          col += vec3(0.16, 0.11, 0.04) * sunKiss * (1.0 - inkMask * 0.72);
          float rim = exp(-c * 8.5) * 0.18;
          col += vec3(1.0, 0.86, 0.56) * rim;

          // Feathered primary wingtip silhouette cutout at outer tip (s > 0.82) for delicate splayed crane feathers
          float tipFade = 1.0;
          if (s > 0.82) {
            float ts = (s - 0.82) / 0.18;
            float finger = 0.5 + 0.5 * sin(c * 24.0 + ts * 2.5);
            float cut = 1.0 - smoothstep(0.04 + ts * 0.72, 0.18 + ts * 0.72, finger * (1.0 - ts * 0.55) + (1.0 - c) * 0.35);
            tipFade = 1.0 - cut * smoothstep(0.84, 0.98, s);
          }

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * dist * 0.52;
          col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.42));

          float finalA = uOpacity * tipFade;
          if (finalA < 0.02) discard;
          gl_FragColor = vec4(col, finalA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    fogAwareMats.push(mat);
    return mat;
  }

  // 7 harmonized Auspicious Cranes: strictly inside r < 19.5m (zero clipping behind ARC_R = 20.6m!)
  const CRANE_SPECS = [
    { rx: 8.0,  rz: 2.8, cz: -218.6, yBase: TERRACE4_Y + 3.65, yAmp: 0.36, speed:  0.132, phase: -0.78, scale: 0.54, flap: 3.15 },
    { rx: 8.4,  rz: 2.9, cz: -219.0, yBase: TERRACE4_Y + 4.18, yAmp: 0.34, speed:  0.132, phase: -1.04, scale: 0.48, flap: 3.05 },
    { rx: 11.2, rz: 3.1, cz: -220.6, yBase: TERRACE4_Y + 7.20, yAmp: 0.48, speed: -0.112, phase:  0.54, scale: 0.40, flap: 2.95 },
    { rx: 12.2, rz: 3.2, cz: -221.0, yBase: TERRACE4_Y + 8.05, yAmp: 0.44, speed: -0.112, phase:  0.86, scale: 0.35, flap: 2.88 },
    { rx: 10.4, rz: 2.8, cz: -220.8, yBase: TERRACE4_Y + 8.55, yAmp: 0.38, speed:  0.104, phase: -0.16, scale: 0.36, flap: 2.82 },
    { rx: 12.6, rz: 3.1, cz: -220.6, yBase: TERRACE4_Y + 6.65, yAmp: 0.46, speed:  0.108, phase: -2.25, scale: 0.34, flap: 3.00 },
    { rx: 11.8, rz: 3.0, cz: -220.8, yBase: TERRACE4_Y + 7.55, yAmp: 0.42, speed: -0.106, phase:  2.38, scale: 0.32, flap: 2.92 }
  ];

  const summitCranes = CRANE_SPECS.map((spec, idx) => {
    const grp = new THREE.Group();
    grp.scale.setScalar(spec.scale);
    const wingMat = makeCraneWingMat(idx * 1.45, spec.flap);
    const addPart = (geo, mat, x, y, z, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      grp.add(m);
    };
    addPart(craneWingGeo, wingMat, 0, 0.02, 0.04);
    addPart(craneTorsoGeo, craneWhiteMat, 0, 0, 0);
    addPart(craneNeckGeo, craneWhiteMat, 0, 0, 0);
    addPart(craneNeckBandGeo, craneInkMat, 0, 0.048, 0.54, Math.PI / 2 - 0.14);
    addPart(craneHeadGeo, craneWhiteMat, 0, 0.062, 0.91);
    addPart(craneCrownGeo, craneCrownMat, 0, 0.098, 0.90);
    addPart(craneBeakGeo, craneBeakMat, 0, 0.056, 1.05);
    addPart(craneTailGeo, craneInkMat, 0, 0.01, -0.38);
    addPart(craneLegGeo, craneInkMat, -0.034, -0.045, -0.56);
    addPart(craneLegGeo, craneInkMat,  0.034, -0.045, -0.56);
    summitCranesGroup.add(grp);
    return { spec, grp, wingMat, idx };
  });

  const _craneNextPos = new THREE.Vector3();
  let nextCraneCallT = -1.0;

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act4AssetsLoaded = false;
  function ensureAct4AssetsLoaded() {
    if (act4AssetsLoaded) return;
    act4AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    summitGoldenHall.ensureLoaded();
    for (const item of act4DeferredTexBindings) {
      loadDeferredTex(item.url, item.opts, (tex) => {
        item.mat.uniforms.uMap.value = tex;
        item.onLoad?.(tex);
      });
    }
  }

  function setFarHidden() {
    summitRimGroup.visible = false;
    goldenHallGroup.visible = false;
    summitGoldenHall.setFarHidden();
    cloudSeaMesh.visible = false;
    for (const sc of summitCloudRing) sc.mesh.visible = false;
    dawnHalo.visible = false;
    outerHorizonRing.visible = false;
    taijiCanopy.visible = false;
    summitMotes.visible = false;
    summitCranesGroup.visible = false;
  }

  let tierDecorScale = 1.0;
  let lowTierScale = 1.0;

  function update(t, dt, camZ, { summitMix = 0, currentP = 0, inspectKind = null, dawn = null, routeBodyLit = null, lowTier = false, reducedMotion = false } = {}) {
    // Act 4 Golden Summit: ALWAYS physically present behind Three-Heaven-Gates clouds — ZERO distance pop-in!
    const inSummitRimRange = camZ < -108.0;
    const inSummitZone = camZ < -140.0;
    const coldMist = dawn ? dawn.coldMistMix : 0.0;
    const rimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const ridgeLit = dawn ? dawn.ridgeGlintMix : summitMix;
    const bodyLit = dawn ? dawn.hallBodyMix : summitMix;
    const warmMix = ridgeLit * 0.38 + bodyLit * 0.62;
    const haloDrive = Math.min(1.0, rimWarm * 0.42 + ridgeLit * 0.30 + bodyLit * 0.28);
    const animT = reducedMotion ? 0.0 : t;
    const wantDecor = (lowTier || reducedMotion) ? 0.0 : 1.0;
    tierDecorScale = reducedMotion ? wantDecor : THREE.MathUtils.damp(tierDecorScale, wantDecor, 4.0, dt);
    lowTierScale = reducedMotion ? (lowTier ? 0.0 : 1.0) : THREE.MathUtils.damp(lowTierScale, lowTier ? 0.0 : 1.0, 4.0, dt);

    summitRimGroup.visible = inSummitRimRange;
    goldenHallGroup.visible = camZ < -115.0;
    // Keep sunrise/sunset mountain wing panoramas hidden during 72%–82% cold mist & rim-only stages!
    const wingVis = inspectKind === 'golden_hall'
      ? 0.98
      : THREE.MathUtils.smoothstep(Math.max(ridgeLit * 0.45, bodyLit), 0.06, 0.78) * (1.0 - coldMist * 0.94) * 0.98;
    for (const sp of summitWingPanels) {
      sp.mat.uniforms.uTime.value = animT;
      sp.mat.uniforms.uOpacity.value = sp.loaded ? wingVis : 0.0;
    }
    centerHeroPanel.mat.uniforms.uTime.value = animT;
    summitGoldenHall.update({ t, dt, camZ, summitMix, currentP, inspectKind, dawn, lowTier, reducedMotion });

    cloudSeaMat.uniforms.uTime.value = animT;
    cloudSeaMat.uniforms.uSummitMix.value = summitMix * lowTierScale;
    cloudSeaMat.uniforms.uWarmMix.value = warmMix;
    cloudSeaMat.uniforms.uRimWarm.value = rimWarm * lowTierScale;
    cloudSeaMesh.visible = lowTierScale > 0.02 && (summitMix > 0.005 || rimWarm > 0.005) && camZ < -145.0;
    const showCloudRing = lowTierScale > 0.02 && (warmMix > 0.005 || rimWarm > 0.04);
    for (const sc of summitCloudRing) {
      sc.mesh.visible = showCloudRing;
      if (!showCloudRing) continue;
      const a = sc.baseAng + animT * 0.012;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
      sc.mat.uniforms.uWarm.value = 0.08 + 0.77 * warmMix;
      sc.mat.uniforms.uStrength.value = 0.62 * lowTierScale * THREE.MathUtils.smoothstep(Math.max(warmMix, rimWarm * 0.35), 0.02, 0.72);
    }
    const haloScale = lowTier ? tierDecorScale : (reducedMotion ? 0.42 : 1.0);
    dawnHaloMat.uniforms.uTime.value = animT;
    dawnHaloMat.uniforms.uSummitMix.value = haloDrive * haloScale;
    dawnHalo.visible = (haloDrive * haloScale) > 0.005;
    outerScrollMat.uniforms.uSummitMix.value = warmMix * lowTierScale;
    outerHorizonRing.visible = outerScrollLoaded && lowTierScale > 0.02 && warmMix > 0.005;
    taijiCanopyMat.uniforms.uTime.value = animT;
    taijiCanopyMat.uniforms.uSummitMix.value = bodyLit * tierDecorScale;
    taijiCanopy.visible = tierDecorScale > 0.02 && bodyLit > 0.22;
    moteMat.uniforms.uTime.value = animT;
    moteMat.uniforms.uSummitMix.value = bodyLit * tierDecorScale;
    summitMotes.visible = tierDecorScale > 0.02 && bodyLit > 0.18;

    // Update gliding Song-ink Cloud Cranes ONLY after memory veils dissolve & molten sunrise fills Golden Hall (zero veil overlap!)
    const craneOp = THREE.MathUtils.smoothstep(-camZ, 174.0, 194.0) * THREE.MathUtils.smoothstep(bodyLit, 0.38, 0.92);
    summitCranesGroup.visible = inSummitZone && craneOp > 0.005;
    if (summitCranesGroup.visible) {
      craneWhiteMat.opacity = craneOp;
      craneInkMat.opacity = craneOp;
      craneCrownMat.opacity = craneOp;
      craneBeakMat.opacity = craneOp;
      for (const cr of summitCranes) {
        const s = cr.spec;
        const ang = s.phase + animT * s.speed;
        const angNext = ang + Math.sign(s.speed) * 0.06;
        cr.grp.position.set(Math.sin(ang) * s.rx, s.yBase + Math.sin(ang * 2.0 + cr.idx) * s.yAmp, s.cz + Math.cos(ang) * s.rz);
        _craneNextPos.set(Math.sin(angNext) * s.rx, s.yBase + Math.sin(angNext * 2.0 + cr.idx) * s.yAmp, s.cz + Math.cos(angNext) * s.rz);
        cr.grp.lookAt(_craneNextPos);
        cr.grp.rotateZ(Math.sign(s.speed) * -0.22);
        cr.wingMat.uniforms.uTime.value = animT;
        cr.wingMat.uniforms.uOpacity.value = craneOp;
      }
      // Occasional distant spatial red-crowned crane call (鹤唳九霄) at 1612m Golden Summit:
      // gated strictly by route progress (never inspect viewP) and lazily armed so it never blasts right at 88.4%!
      const routeLitNow = typeof routeBodyLit === 'number' ? routeBodyLit : bodyLit;
      if (routeLitNow < 0.45) {
        nextCraneCallT = -1.0;
      } else if (!inspectKind && routeLitNow > 0.65 && typeof onPlayFoley === 'function') {
        if (nextCraneCallT < 0.0) {
          nextCraneCallT = t + 18.0 + Math.random() * 8.0;
        } else if (t >= nextCraneCallT) {
          nextCraneCallT = t + 18.0 + Math.random() * 10.0;
          const lead = summitCranes[Math.floor(Math.random() * summitCranes.length)];
          const pan = lead ? THREE.MathUtils.clamp(lead.grp.position.x * 0.04, -0.68, 0.68) : 0.0;
          onPlayFoley('crane_call', { pan, intensity: 0.48 });
        }
      }
    }
  }

  return {
    goldenHallGroup,
    goldenHallAnchor: summitGoldenHall.hallAnchor,
    summitGoldenHall,
    SUMMIT_CENTER_Z,
    RIM_RADIUS,
    setFog: (color) => summitGoldenHall.setFog(color),
    ensureAct4AssetsLoaded,
    setFarHidden,
    update
  };
}
