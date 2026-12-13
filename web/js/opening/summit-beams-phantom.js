import { createWudangGltfLoader } from './gltf-loader.js?v=1';

/**
 * Summit 3D Fresnel Interlocking 「一柱十二梁」 Spectral Phantom (#32 Anime Rework — Style A)
 *
 * Replaces any flat 2D wireframe diagram with the genuine 3D chamfered `/twelve_beams_baked.glb`
 * architecture rendered in translucent frost-cyan & glowing antique-gold Fresnel shaders:
 * - Lazy-loaded ONLY when the visitor unlocked Twelve Beams (and not on saver tier).
 * - Floats effortlessly above the 44m Tianzhu Sky-Mirror (automatically reflected in real time!).
 * - Smoothly re-interlocks its 12 radial beams & dougong crown (`归榫合拢`) along true mortise axes
 *   with gilded dashed assembly guides, then pulses with a frost-gold lock resonance before
 *   dissolving upward into stardust that converges into the Golden Hall!
 */
export function createSummitBeamsPhantom({ THREE, scene }) {
  const root = new THREE.Group();
  root.name = 'SummitBeams3DPhantom';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

  const sharedUniforms = {
    uTime: { value: 0 },
    uRise: { value: 0 },
    uDissolve: { value: 0 },
    uOpacity: { value: 0 },
    uLockGlow: { value: 0 },
    uMotion: { value: 1.0 },
    uMinY: { value: 0.0 },
    uHeight: { value: 3.8 }
  };

  function makePhantomMaterial({ baseHex, rimHex, goldBias = 0.0 }) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uRise: sharedUniforms.uRise,
        uDissolve: sharedUniforms.uDissolve,
        uOpacity: sharedUniforms.uOpacity,
        uLockGlow: sharedUniforms.uLockGlow,
        uMotion: sharedUniforms.uMotion,
        uMinY: sharedUniforms.uMinY,
        uHeight: sharedUniforms.uHeight,
        uBaseCol: { value: new THREE.Color(baseHex) },
        uRimCol: { value: new THREE.Color(rimHex) },
        uGoldBias: { value: goldBias }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vLocalY;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vLocalY = position.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uLockGlow;
        uniform float uMotion;
        uniform float uMinY;
        uniform float uHeight;
        uniform vec3 uBaseCol;
        uniform vec3 uRimCol;
        uniform float uGoldBias;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vLocalY;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash31(i);
          float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
            mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
            f.z
          );
        }

        void main() {
          if (uOpacity < 0.006) discard;
          float t = uTime * uMotion;
          float hNorm = clamp((vLocalY - uMinY) / max(uHeight, 0.1), 0.0, 1.0);
          float n = noise3(vWorldPos * 1.45 + vec3(0.0, -t * 0.35, 0.0));

          // Upward frost-cyan condensation reveal from plinth to dougong crown
          float riseFront = uRise * 1.32 - 0.12;
          float riseField = hNorm + (n - 0.5) * 0.18;
          if (riseField > riseFront + 0.06) discard;
          float riseRim = smoothstep(riseFront - 0.16, riseFront - 0.01, riseField)
            * (1.0 - smoothstep(riseFront - 0.01, riseFront + 0.06, riseField));

          // Upward gold-cyan stardust erosion during convergence into Golden Hall
          float disCut = uDissolve * 1.30 - 0.10;
          float disField = hNorm * 0.62 + n * 0.38;
          if (disField < disCut - 0.04) discard;
          float disRim = smoothstep(disCut - 0.04, disCut + 0.05, disField)
            * (1.0 - smoothstep(disCut + 0.05, disCut + 0.18, disField));
          float spark = pow(noise3(vWorldPos * 7.5 + vec3(0.0, -t * 2.4, 0.0)), 4.0) * disRim * 2.6;

          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fres = pow(1.0 - ndv, 2.15);

          // Crisp 3D sculptural key + rim shading so every chamfer, tenon & notch pops in twilight
          vec3 keyDir = normalize(vec3(0.45, 0.72, 0.52));
          vec3 backDir = normalize(vec3(-0.62, 0.38, -0.68));
          float keyDiff = max(dot(N, keyDir), 0.0);
          float backDiff = max(dot(N, backDir), 0.0);
          float spec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 22.0);

          vec3 frostCol = vec3(0.72, 0.94, 1.00);
          vec3 goldCol  = vec3(1.00, 0.86, 0.50);

          vec3 body = uBaseCol * (0.62 + 0.56 * keyDiff + 0.34 * backDiff);
          // Delicate horizontal celadon architectural contour bands
          float contour = 0.5 + 0.5 * sin(hNorm * 36.0 - t * 1.6);
          body += mix(frostCol, goldCol, uGoldBias) * contour * 0.06;

          // Luminous Schlick Fresnel silhouette rim + specular chamfer glint + inner gold mortise radiance
          vec3 col = body + uRimCol * (fres * 1.38 + spec * 0.52);
          col += goldCol * uGoldBias * (0.14 + 0.24 * fres);

          // Vertical resonance pulse sweeping up column right as 12 beams snap locked!
          float lockWave = exp(-pow((hNorm - (0.15 + uLockGlow * 0.85)) * 4.2, 2.0)) * sin(uLockGlow * 3.14159);
          col += mix(frostCol, goldCol, 0.52 + 0.35 * uGoldBias) * lockWave * 1.15;

          // Condensation & convergence dissolve rim blooms
          col += frostCol * riseRim * 0.95 * (1.0 - smoothstep(0.84, 1.0, uRise));
          col += mix(frostCol, goldCol, 0.65) * (disRim * 0.95 + spark) * smoothstep(0.01, 0.14, uDissolve);

          float alpha = clamp((0.68 + 0.30 * fres + 0.16 * lockWave) * uOpacity, 0.0, 0.97);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  const mats = {
    timber: makePhantomMaterial({ baseHex: 0x0d2b3c, rimHex: 0xcaf6ff, goldBias: 0.18 }),
    stone: makePhantomMaterial({ baseHex: 0x163344, rimHex: 0xaee6f8, goldBias: 0.12 }),
    mortise: makePhantomMaterial({ baseHex: 0x5c441e, rimHex: 0xffe494, goldBias: 0.95 }),
    crown: makePhantomMaterial({ baseHex: 0x4b3f20, rimHex: 0xffe08c, goldBias: 0.80 })
  };

  const guideMat = new THREE.LineDashedMaterial({
    color: 0xf5d68a,
    dashSize: 0.08,
    gapSize: 0.055,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });

  // Subtle celestial compass ring floating beneath the 3D Twelve-Beams sculpture
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uLockGlow: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLockGlow;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0 || uOpacity < 0.005) discard;
        float a = atan(c.y, c.x) + uTime * 0.22;
        float ring1 = exp(-pow((r - 0.76) * 26.0, 2.0));
        float ring2 = exp(-pow((r - 0.52) * 32.0, 2.0)) * (0.45 + 0.55 * step(0.0, sin(a * 12.0)));
        float spokes = exp(-pow(abs(sin(a * 6.0)), 1.4) * 18.0) * smoothstep(0.24, 0.45, r) * (1.0 - smoothstep(0.74, 0.84, r)) * 0.26;
        float soft = exp(-r * r * 3.8) * 0.22;
        vec3 col = mix(vec3(0.68, 0.93, 1.0), vec3(0.98, 0.86, 0.56), 0.35 + 0.45 * ring2 + 0.35 * uLockGlow);
        float alpha = (ring1 * 0.72 + ring2 * 0.55 + spokes + soft) * (1.0 - smoothstep(0.86, 1.0, r)) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), haloMat);
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.08;
  haloMesh.renderOrder = 9;
  root.add(haloMesh);

  let loadStarted = false;
  let loaded = false;
  let loadFailed = false;
  let disposed = false;
  let glbRoot = null;
  let guideLines = null;
  const movables = [];
  let spinAngle = 0.35;
  let lastT = -1;

  function ensureLoaded() {
    if (loadStarted || disposed) return;
    loadStarted = true;
    const loader = createWudangGltfLoader();
    loader.load('/twelve_beams_baked.glb?v=7', (gltf) => {
      if (disposed) return;
      glbRoot = gltf.scene;
      const replacedMats = new Set();
      const guideVerts = [];
      const seenKeys = new Set();

      glbRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.renderOrder = 9;
        const origMat = obj.material;
        const mName = origMat?.name || '';
        if (origMat && typeof origMat.dispose === 'function') replacedMats.add(origMat);

        const ex = obj.userData || {};
        if (mName.includes('Mortise') || mName.includes('Wedge') || mName.includes('Hardwood') || mName.includes('Bronze')) {
          obj.material = mats.mortise;
        } else if (ex.kind === 'crown') {
          obj.material = mats.crown;
        } else if (mName.includes('Stone')) {
          obj.material = mats.stone;
        } else {
          obj.material = mats.timber;
        }

        if (ex.kind === 'beam' && Array.isArray(ex.dir)) {
          const tier = ex.tier || 0;
          const dx = ex.dir[0];
          const dz = ex.dir[1];
          movables.push({ obj, kind: 'beam', tier, dirX: dx, dirZ: dz, basePos: obj.position.clone() });
          const yRef = typeof ex.y === 'number' ? ex.y : (0.84 + tier * 0.54);
          const gKey = `${tier}:${dx.toFixed(2)}:${dz.toFixed(2)}`;
          if (!seenKeys.has(gKey)) {
            seenKeys.add(gKey);
            guideVerts.push(
              dx * 0.16, yRef, dz * 0.16,
              dx * 0.78, yRef + (tier - 1) * 0.14, dz * 0.78
            );
          }
        } else if (ex.kind === 'crown') {
          movables.push({ obj, kind: 'crown', basePos: obj.position.clone() });
        }
      });

      for (const m of replacedMats) {
        try { m.dispose(); } catch (_) {}
      }

      // Normalize height & horizontal pivot cleanly so world placement is millimeter-exact
      glbRoot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(glbRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const targetHeight = 4.35;
      const sc = size.y > 0.1 ? (targetHeight / size.y) : 1.62;
      glbRoot.scale.setScalar(sc);
      glbRoot.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);

      sharedUniforms.uMinY.value = box.min.y;
      sharedUniforms.uHeight.value = Math.max(0.5, size.y);

      if (guideVerts.length > 0) {
        const gGeo = new THREE.BufferGeometry();
        gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
        guideLines = new THREE.LineSegments(gGeo, guideMat);
        guideLines.computeLineDistances();
        guideLines.renderOrder = 10;
        guideLines.visible = false;
        glbRoot.add(guideLines);
      }

      spinGroup.add(glbRoot);
      loaded = true;
    }, undefined, () => {
      loadFailed = true;
    });
  }

  function update({ t, p, aspect, show, wingSign = 0, saver, reduced }) {
    if (!show || wingSign === 0 || saver || loadFailed || p < 0.876 || p > 0.948) {
      root.visible = false;
      lastT = -1;
      return { ready: loaded && !loadFailed && !saver };
    }
    ensureLoaded();
    if (!loaded) {
      root.visible = false;
      return { ready: false };
    }

    const rise = reduced ? 1.0 : smooth(p, 0.882, 0.894);
    const dis = reduced ? smooth(p, 0.922, 0.936) : smooth(p, 0.920, 0.942);
    const op = smooth(p, 0.881, 0.887) * (1 - smooth(p, 0.936, 0.945));
    root.visible = op > 0.006;
    if (!root.visible) return { ready: true };

    const dt = lastT >= 0 ? Math.min(0.08, Math.max(0, t - lastT)) : 0.016;
    lastT = t;
    if (!reduced) spinAngle += dt * 0.24;

    const portrait = aspect < 0.95;
    const bob = reduced ? 0.0 : Math.sin(t * 1.15) * 0.14;
    // Slight inward drift toward Golden Hall ridge as stardust dissolves & converges (92.0% -> 94.2%)
    const pullIn = dis * (portrait ? 0.65 : 1.55);
    if (portrait) {
      root.position.set(wingSign * (2.60 - pullIn), 22.35 + bob + dis * 0.55, -218.8);
      root.scale.setScalar(0.62);
    } else {
      root.position.set(wingSign * (7.15 - pullIn), 18.28 + bob + dis * 0.65, -217.5);
      root.scale.setScalar(1.0);
    }
    spinGroup.rotation.y = spinAngle;

    // Choreographed 3D re-interlocking (`归榫合拢`): starts dramatically exploded at starfall impact
    // (ev = 0.96), visibly mid-interlock with golden guides at RECALL (0.904), and snaps home by 0.919!
    const ev = reduced ? 0.0 : (1.0 - smooth(p, 0.888, 0.919)) * 0.96;
    const tierEase = [
      smooth(ev, 0.00, 0.72),
      smooth(ev, 0.12, 0.84),
      smooth(ev, 0.24, 0.95)
    ];
    const crownE = smooth(ev, 0.30, 0.96);
    for (const m of movables) {
      if (m.kind === 'beam') {
        const te = tierEase[Math.min(2, Math.max(0, m.tier))] || tierEase[0];
        m.obj.position.x = m.basePos.x + m.dirX * te * 0.64;
        m.obj.position.z = m.basePos.z + m.dirZ * te * 0.64;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.18;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + crownE * 0.42;
      }
    }

    if (guideLines) {
      const gOp = smooth(ev, 0.06, 0.42) * op * (1 - dis) * 0.92;
      guideMat.opacity = gOp;
      guideLines.visible = gOp > 0.01;
    }

    // Lock-in frost-gold resonance pulse right as beams snap into harmony (91.3% -> 92.5%)
    const lockGlow = reduced ? 0.0 : smooth(p, 0.913, 0.922) * (1 - smooth(p, 0.922, 0.929));

    sharedUniforms.uTime.value = t;
    sharedUniforms.uRise.value = rise;
    sharedUniforms.uDissolve.value = dis;
    sharedUniforms.uOpacity.value = op;
    sharedUniforms.uLockGlow.value = lockGlow;
    sharedUniforms.uMotion.value = reduced ? 0.0 : 1.0;

    haloMat.uniforms.uTime.value = t;
    haloMat.uniforms.uOpacity.value = op * (1 - dis * 0.85) * 0.72;
    haloMat.uniforms.uLockGlow.value = lockGlow;

    return { ready: true };
  }

  function dispose() {
    disposed = true;
    scene.remove(root);
    if (glbRoot) {
      glbRoot.traverse((obj) => {
        if (obj.isMesh || obj.isLineSegments) obj.geometry?.dispose?.();
      });
    }
    haloMesh.geometry.dispose();
    haloMat.dispose();
    guideMat.dispose();
    for (const m of Object.values(mats)) m.dispose();
  }

  return { root, update, dispose, isReady: () => loaded && !loadFailed };
}
