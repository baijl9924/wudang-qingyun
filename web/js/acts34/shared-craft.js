/**
 * acts34/shared-craft.js — Shared Song-Ink Materials, Karst Cliff Shaders,
 * Translucent Panoramic & Cloud Shaders, Architectural Plaques/Lanterns,
 * and Non-Blocking Deferred Texture Hydration for Acts 3 & 4.
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export function createActs34SharedCraft({
  THREE,
  root,
  materials = {},
  skyAssets = {}
}) {
  const {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats,
    bluestoneMaps,
    fogColor
  } = materials;

  const baseFogColor = fogColor && fogColor.isColor
    ? fogColor.clone()
    : new THREE.Color(fogColor || 0xb6c8d6);

  const glazedTileMat = materials.glazedTileMat || new THREE.MeshPhysicalMaterial({
    color: 0x1e6b7c,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.4
  });

  // Real HDRI IBL metallic bronze & gilded gold — ZERO fake constant emissive!
  const gildedHairlineMat = new THREE.MeshStandardMaterial({
    color: 0xdcb86c,
    roughness: 0.24,
    metalness: 0.90,
    envMapIntensity: 1.55
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x473a2b,
    roughness: 0.38,
    metalness: 0.80,
    envMapIntensity: 1.25
  });

  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xf4c77e,
    emissive: new THREE.Color(0xd87b22),
    emissiveIntensity: 0.88,
    roughness: 0.42,
    metalness: 0.04
  });

  const nanyanBasaltMat = basaltWallMat || new THREE.MeshStandardMaterial({
    color: 0x45525f,
    roughness: 0.72,
    metalness: 0.08
  });

  const heavenGateStoneMat = basaltWallMat || new THREE.MeshStandardMaterial({
    color: 0x45525f,
    roughness: 0.68,
    metalness: 0.08
  });

  const fogAwareMats = [];

  /* --------------------------------------------------------------------------
     Non-Blocking Deferred Texture Hydration + 1x1 Valid WebGL2 Placeholders
     (NEVER touches blocking startup loadMgr — zero WebGL texture warnings!)
     -------------------------------------------------------------------------- */
  function makeSolidDataTex(rgba, { srgb = true, repeat = false } = {}) {
    const tex = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  const rockFallbackDiff = makeSolidDataTex([92, 108, 118, 255], { srgb: true, repeat: true });
  const rockFallbackNor = makeSolidDataTex([128, 128, 255, 255], { srgb: false, repeat: true });
  const photoFallbackTex = makeSolidDataTex([168, 182, 194, 255], { srgb: true, repeat: false });
  const cloudFallbackTex = makeSolidDataTex([255, 255, 255, 0], { srgb: true, repeat: true });

  const deferredTexLoader = new THREE.TextureLoader();
  const deferredTexCache = new Map();

  function loadDeferredTex(url, {
    srgb = true,
    wrapS = THREE.ClampToEdgeWrapping,
    wrapT = THREE.ClampToEdgeWrapping,
    anisotropy = 4
  } = {}, onReady) {
    const key = `${url}|${srgb ? 1 : 0}|${wrapS}|${wrapT}`;
    let entry = deferredTexCache.get(key);
    if (entry) {
      if (entry.tex) {
        if (typeof onReady === 'function') onReady(entry.tex);
      } else if (typeof onReady === 'function') {
        entry.listeners.push(onReady);
      }
      return;
    }
    entry = { tex: null, listeners: typeof onReady === 'function' ? [onReady] : [] };
    deferredTexCache.set(key, entry);
    deferredTexLoader.load(
      url,
      (tex) => {
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = wrapS;
        tex.wrapT = wrapT;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        entry.tex = tex;
        for (const fn of entry.listeners) fn(tex);
        entry.listeners.length = 0;
      },
      undefined,
      () => {
        entry.listeners.length = 0;
        if (deferredTexCache.get(key) === entry) deferredTexCache.delete(key);
      }
    );
  }

  // Optional fallback cloud texture bindings (only triggered when skyAssets were not supplied)
  const hasProvidedPuffs = Boolean(skyAssets.cloudPuffTexs && skyAssets.cloudPuffTexs.length >= 4);
  const hasProvidedCloudSea = Boolean(skyAssets.cloudSeaRealTex);
  const puffTexs = hasProvidedPuffs
    ? skyAssets.cloudPuffTexs
    : [cloudFallbackTex, cloudFallbackTex, cloudFallbackTex, cloudFallbackTex];
  const realCloudSeaTex = hasProvidedCloudSea ? skyAssets.cloudSeaRealTex : cloudFallbackTex;
  const fallbackPuffUniforms = [[], [], [], []];
  const fallbackCloudSeaUniforms = [];
  let cloudFallbacksTriggered = hasProvidedPuffs && hasProvidedCloudSea;

  function registerPuffUniform(idx, uniformObj) {
    if (!hasProvidedPuffs && uniformObj) {
      fallbackPuffUniforms[idx % 4].push(uniformObj);
    }
  }

  function registerCloudSeaUniform(uniformObj) {
    if (!hasProvidedCloudSea && uniformObj) {
      fallbackCloudSeaUniforms.push(uniformObj);
    }
  }

  function ensureCloudFallbacksLoaded() {
    if (cloudFallbacksTriggered) return;
    cloudFallbacksTriggered = true;
    if (!hasProvidedPuffs) {
      for (let i = 0; i < 4; i++) {
        loadDeferredTex(`/real_v7/skies/cloud_puff_${i + 1}.webp`, { srgb: true }, (tex) => {
          puffTexs[i] = tex;
          for (const u of fallbackPuffUniforms[i]) u.value = tex;
        });
      }
    }
    if (!hasProvidedCloudSea) {
      loadDeferredTex('/real_v7/skies/cloud_sea_real.webp', {
        srgb: true,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping
      }, (tex) => {
        for (const u of fallbackCloudSeaUniforms) u.value = tex;
      });
    }
  }

  /* --------------------------------------------------------------------------
     Helper: Song Shanshui Sculpted Wudang Quartzite Karst Cliff Shader & Builder
     Shared 1024px domain-warped Wudang blue-grey quartzite albedo + Scharr triplanar normal map
     & sharp ax-cut Song 斧劈皴 faceted rock spires harmonized 1:1 with Act 2 Zixiao Floating Island!
     -------------------------------------------------------------------------- */
  const karstCliffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDawnMix: { value: 0 },
      uRockMap: { value: rockFallbackDiff },
      uRockNor: { value: rockFallbackNor },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
      uSunDir: { value: new THREE.Vector3(0.36, 0.68, 0.64).normalize() }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta; // x = crevice AO, y = moss crevice mask, z = root mist dissolve
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;
      void main() {
        vMeta = aMeta;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawnMix;
      uniform sampler2D uRockMap;
      uniform sampler2D uRockNor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;

      float kHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float kNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(kHash(i), kHash(i + vec2(1.0, 0.0)), f.x),
                   mix(kHash(i + vec2(0.0, 1.0)), kHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        // Crisp Song 斧劈皴 chiseled angular rock facet normals + world-space triplanar Scharr normal relief!
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        vec3 tw = pow(an, vec3(5.0));
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        float rs = 0.22;
        vec2 uvX = vW.zy * rs;
        vec2 uvY = vW.xz * rs;
        vec2 uvZ = vW.xy * rs;

        vec3 rockTex = texture2D(uRockMap, uvX).rgb * tw.x
                     + texture2D(uRockMap, uvY).rgb * tw.y
                     + texture2D(uRockMap, uvZ).rgb * tw.z;
        vec3 nX = texture2D(uRockNor, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uRockNor, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uRockNor, uvZ).rgb * 2.0 - 1.0;
        vec3 worldPerturb = vec3(0.0, nX.y, nX.x) * tw.x
                          + vec3(nY.x, 0.0, nY.y) * tw.y
                          + vec3(nZ.x, nZ.y, 0.0) * tw.z;
        vec3 N = normalize(N0 + worldPerturb * 0.64);

        vec3 L = normalize(uSunDir);
        float ndl = max(dot(N, L), 0.0);
        float wrapNdl = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
        float hemi = 0.44 + 0.56 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

        // Non-periodic macro Song ink variation breaking UV repetition cleanly across tall karst faces
        float cMacro = kNoise(vW.xz * 0.16 + vW.y * 0.11);
        float cMid = kNoise(vec2(vW.x * 0.55 - vW.z * 0.42, vW.y * 0.65));
        float cAo = clamp(vMeta.x, 0.20, 1.0);

        // Authoritative cool Wudang charcoal-blue quartzite harmonized 1:1 with Act 2 Zixiao v6 floating cliffs!
        vec3 rockTint = mix(vec3(0.68, 0.78, 0.84), vec3(0.92, 1.00, 1.04), cMacro * 0.58 + cMid * 0.42);
        vec3 rockAlbedo = rockTex * rockTint * (0.40 + 0.68 * cAo);
        // Crisp cool mineral rim-catchlight on sunlit upward cliff facets
        float upLit = smoothstep(0.35, 0.88, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(1.10, 1.18, 1.20) + vec3(0.012, 0.016, 0.018), upLit * 0.38);
        // Deep cool ink-slate overhang shading on downward crags (pure ink-slate, zero mud or turquoise cast!)
        float underFace = 1.0 - smoothstep(-0.65, 0.05, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(0.50, 0.64, 0.72), underFace * 0.54);

        // Rich emerald-jade cliff moss strictly tucked into sunlit upper rock ledges
        float slopeShelf = smoothstep(0.56, 0.90, N.y);
        float mossMask = clamp(vMeta.y, 0.0, 1.0) * slopeShelf * smoothstep(0.42, 0.80, cMacro);
        rockAlbedo = mix(rockAlbedo, vec3(0.036, 0.118, 0.062) * (0.62 + 0.52 * cAo), mossMask * 0.48);

        vec3 skyCol = mix(vec3(0.42, 0.52, 0.60), uFogColor * 0.90, 0.48);
        skyCol = mix(skyCol, vec3(0.68, 0.56, 0.46), uDawnMix * 0.36);
        vec3 sunCol = mix(vec3(1.16, 1.08, 0.96), vec3(1.32, 1.02, 0.72), uDawnMix * 0.70);
        vec3 col = rockAlbedo * (skyCol * hemi * 0.82 + sunCol * (ndl * 0.64 + wrapNdl * 0.36) * 1.08);

        // Linear-space distance fog + organic lower karst root dissolution into rolling cloud sea
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * 0.72;
        float distFog = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.78);
        float mistWave = 0.5 + 0.5 * sin(vW.x * 0.24 - uTime * 0.14 + vW.z * 0.20);
        float rootMist = smoothstep(0.12, 0.96, vMeta.z + (mistWave - 0.5) * 0.22 * vMeta.z);
        vec3 cloudCol = mix(uFogColor * 0.90, vec3(0.84, 0.89, 0.94), 0.42);

        col = mix(col, uFogColor, distFog);
        col = mix(col, cloudCol, rootMist * 0.88);
        float alpha = 1.0 - smoothstep(0.66, 0.99, rootMist);
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  fogAwareMats.push(karstCliffMat);

  let karstTexTriggered = false;
  function ensureKarstTexturesLoaded() {
    if (karstTexTriggered) return;
    karstTexTriggered = true;
    loadDeferredTex('/pbr/wudang_quartzite_diff.jpg?v=1', {
      srgb: true,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping
    }, (tex) => {
      karstCliffMat.uniforms.uRockMap.value = tex;
    });
    loadDeferredTex('/pbr/wudang_quartzite_nor.jpg?v=1', {
      srgb: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping
    }, (tex) => {
      karstCliffMat.uniforms.uRockNor.value = tex;
    });
  }

  function addSculptedKarstCrag(parent, {
    cx, cz, rx, rz, yTop, yBot, segs = 16, tiers = 10, seed = 1.0, taperPow = 0.98, rectPow = 2.0, skewX = 0, skewZ = 0
  }) {
    const h = Math.max(0.5, yTop - yBot);
    // Crisp Song 斧劈皴 angular rock prism facets (14-16 uneven polygonal faces instead of smooth 26-seg drums!)
    const effSegs = Math.max(12, Math.min(16, segs));
    const azFacets = [];
    for (let s = 0; s < effSegs; s++) {
      const baseAng = (s / effSegs) * Math.PI * 2;
      const ang = baseAng + 0.24 * ((Math.PI * 2) / effSegs) * Math.sin(s * 2.7 + seed * 3.1);
      // Sharp triangular-wave columnar rock ribs & vertical cleft notches (bounded cleanly!)
      const r3 = 1.0 - 2.0 * Math.abs((((ang * 3.0) / (Math.PI * 2) + seed * 0.31) % 1.0 + 1.0) % 1.0 - 0.5);
      const r5 = 1.0 - 2.0 * Math.abs((((ang * 5.0) / (Math.PI * 2) - seed * 0.47) % 1.0 + 1.0) % 1.0 - 0.5);
      const notch = Math.pow(Math.max(0.0, Math.sin(ang * 4.0 + seed * 1.7)), 4.0);
      const rib = 1.0 + 0.16 * r3 + 0.11 * r5 - 0.18 * notch;
      azFacets.push({ ang, rib });
    }

    const ringPts = [];
    const ringMeta = [];
    for (let ti = 0; ti <= tiers; ti++) {
      const t = ti / tiers;
      const yBase = yTop - h * Math.pow(t, 1.02);
      const crownIn = ti === 0 ? 0.64 : (ti === 1 ? 0.88 : 1.0);
      const brow = 0.10 * Math.sin(Math.min(1.0, t / 0.38) * Math.PI);
      const shelf = 0.11 * Math.tanh(Math.sin(t * Math.PI * 4.8 + seed * 0.7) * 3.6) * (1.0 - t * 0.42);
      const radScale = ti === 0 ? crownIn : Math.max(0.12, (0.16 + 0.82 * Math.pow(1.0 - t, taperPow)) * crownIn + brow + shelf);
      const pts = [];
      const metas = [];
      for (let s = 0; s < effSegs; s++) {
        const { ang, rib } = azFacets[s];
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const pExp = 2.0 + (rectPow - 2.0) * Math.max(0, 1.0 - t * 1.55);
        const den = Math.pow(Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp), 1.0 / pExp);
        const ux = ca / Math.max(1e-4, den);
        const uz = sa / Math.max(1e-4, den);
        // Ridged geological displacement strictly bounded (max <= 1.12x) for exact walkway & gate clearance!
        const rN = 1.0 - Math.abs(Math.sin((cx + ux * rx) * 0.54 + seed + yBase * 0.78) * Math.cos((cz + uz * rz) * 0.54 - seed));
        const n = rN * rN * 2.0 - 1.0;
        const amp = ti === 0 ? 0.05 : 0.18 * Math.sin(t * Math.PI * 0.9 + 0.14);
        const radialF = Math.min(1.12, Math.max(0.10, radScale * rib * (1.0 + n * amp)));
        const wx = cx + ux * rx * radialF + skewX * Math.pow(t, 1.30);
        const wz = cz + uz * rz * radialF + skewZ * Math.pow(t, 1.30);
        const crownDrop = ti === 0 ? (0.14 + 0.20 * (0.5 + 0.5 * Math.sin(ang * 3.0 + seed * 1.3))) : 0;
        const wy = Math.min(yTop, yBase - crownDrop + (ti === 0 || ti === tiers ? 0 : n * 0.28 * Math.sin(t * Math.PI)));
        pts.push(wx, wy, wz);
        const ao = THREE.MathUtils.clamp(0.42 + (1.0 - t) * 0.34 + n * 0.26, 0.20, 1.0);
        const moss = ti <= 2 ? THREE.MathUtils.clamp(0.56 + n * 0.36, 0, 0.85) : 0.0;
        const mistRaw = THREE.MathUtils.clamp((t - 0.52) / 0.46, 0, 1);
        const mist = mistRaw * mistRaw * (3.0 - 2.0 * mistRaw);
        metas.push(ao, moss, mist);
      }
      ringPts.push(pts);
      ringMeta.push(metas);
    }
    const pos = [];
    const meta = [];
    const pushTri = (a, b, c, ma, mb, mc) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      meta.push(ma[0], ma[1], ma[2], mb[0], mb[1], mb[2], mc[0], mc[1], mc[2]);
    };
    const gp = (ti, s) => [ringPts[ti][s * 3], ringPts[ti][s * 3 + 1], ringPts[ti][s * 3 + 2]];
    const gm = (ti, s) => [ringMeta[ti][s * 3], ringMeta[ti][s * 3 + 1], ringMeta[ti][s * 3 + 2]];
    for (let ti = 0; ti < tiers; ti++) {
      for (let s = 0; s < effSegs; s++) {
        const sn = (s + 1) % effSegs;
        const p00 = gp(ti, s), p10 = gp(ti + 1, s), p11 = gp(ti + 1, sn), p01 = gp(ti, sn);
        const m00 = gm(ti, s), m10 = gm(ti + 1, s), m11 = gm(ti + 1, sn), m01 = gm(ti, sn);
        pushTri(p00, p01, p11, m00, m01, m11);
        pushTri(p00, p11, p10, m00, m11, m10);
      }
    }
    const topC = [cx, yTop - 0.04, cz];
    const topM = [0.72, 0.24, 0.0];
    const botC = [cx + skewX, yBot - 0.35, cz + skewZ];
    const botM = [0.28, 0.0, 1.0];
    for (let s = 0; s < effSegs; s++) {
      const sn = (s + 1) % effSegs;
      pushTri(topC, gp(0, sn), gp(0, s), topM, gm(0, sn), gm(0, s));
      pushTri(botC, gp(tiers, s), gp(tiers, sn), botM, gm(tiers, s), gm(tiers, sn));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, karstCliffMat);
    parent.add(mesh);
    return mesh;
  }

  /* --------------------------------------------------------------------------
     Helper: Clean Architectural Box Mesh Builder
     -------------------------------------------------------------------------- */
  function addBox(parent, w, h, d, mat, x, y, z, {
    castShadow = false,
    receiveShadow = false,
    rotX = 0,
    rotY = 0,
    rotZ = 0
  } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    if (rotY) m.rotation.y = rotY;
    if (rotZ) m.rotation.z = rotZ;
    if (castShadow) m.castShadow = true;
    if (receiveShadow) m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* --------------------------------------------------------------------------
     Helper: Crisp Architectural Bronze Plaque (碑匾)
     -------------------------------------------------------------------------- */
  function makePlaqueMaterial(text, subText = '', {
    bg = '#1b2028',
    border = '#d4af6a',
    fg = '#f6f1e7',
    subFg = 'rgba(212,175,106,0.78)'
  } = {}) {
    const W = 512;
    const H = 176;
    if (typeof document === 'undefined') return bronzeMat;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    const paint = () => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${text.length > 4 ? 50 : 62}px "WudangSerif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif`;
      ctx.fillText(text, W * 0.5, subText ? H * 0.44 : H * 0.52);

      if (subText) {
        ctx.fillStyle = subFg;
        ctx.font = '500 20px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(subText, W * 0.5, H * 0.77);
      }
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        paint();
        tex.needsUpdate = true;
      }).catch(() => {});
    }

    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.45,
      emissive: 0x261d10,
      emissiveIntensity: 0.22
    });
  }

  /* --------------------------------------------------------------------------
     Helper: Minimalist Gallery Lantern / Low Bollard / Wall-Bracket Light (极简宫灯)
     -------------------------------------------------------------------------- */
  function buildMinimalLantern(x, y, z, scale = 1.0, onPost = false, wallMountSide = 0, parent = root) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (onPost) {
      addBox(grp, 0.10 * scale, 1.05 * scale, 0.10 * scale, darkBronzeMat, 0, 0.52 * scale, 0);
    }
    const ly = onPost ? 1.16 * scale : 0;
    if (wallMountSide !== 0) {
      const wallX = wallMountSide > 0 ? (5.76 - x) : (-5.76 - x);
      const reach = Math.abs(wallX);
      addBox(grp, 0.04 * scale, 0.48 * scale, 0.14 * scale, darkBronzeMat, wallX, ly + 0.04 * scale, 0);
      addBox(grp, reach + 0.04 * scale, 0.036 * scale, 0.042 * scale, darkBronzeMat, wallX * 0.5, ly + 0.19 * scale, 0);
      addBox(grp, reach + 0.02 * scale, 0.028 * scale, 0.036 * scale, gildedHairlineMat, wallX * 0.5, ly - 0.16 * scale, 0);
      const braceLen = Math.hypot(reach * 0.72, 0.24 * scale);
      addBox(grp, braceLen, 0.022 * scale, 0.026 * scale, darkBronzeMat, wallX * 0.64, ly + 0.05 * scale, 0, {
        rotZ: (wallMountSide > 0 ? 1 : -1) * Math.atan2(0.24 * scale, reach * 0.72)
      });
    }
    addBox(grp, 0.28 * scale, 0.04 * scale, 0.28 * scale, darkBronzeMat, 0, ly + 0.16 * scale, 0);
    addBox(grp, 0.18 * scale, 0.26 * scale, 0.18 * scale, amberLanternMat, 0, ly, 0);
    addBox(grp, 0.24 * scale, 0.04 * scale, 0.24 * scale, gildedHairlineMat, 0, ly - 0.15 * scale, 0);
    parent.add(grp);
    return grp;
  }

  /* --------------------------------------------------------------------------
     Helper: Living Translucent Real-Photo Sanctuary Shader (通透雾融实景画境)
     Feathers edges softly into mountain atmosphere with living sunlight breath
     -------------------------------------------------------------------------- */
  function makePanoramicPhotoMat(tex, {
    flipX = false,
    edgeSoftX = 0.14,
    edgeSoftY = 0.10,
    topAlphaSoft = 0.24,
    warmTint = [1.03, 0.99, 0.94],
    fogScale = 0.32,
    opacity = 0.98,
    depthWrite = false,
    skyKeyStrength = 0.0,
    skyKeyMinY = 0.46,
    dawnGrade = 0.0,
    shadowLift = 0.0,
    cloudVeilNear = 0.0,
    cloudVeilFar = 0.0,
    cloudVeilFade = 0.0
  } = {}) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite,
      side: flipX ? THREE.BackSide : THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0085 },
        uFogScale: { value: fogScale },
        uPulse: { value: 0.0 },
        uWarmTint: { value: new THREE.Vector3(warmTint[0], warmTint[1], warmTint[2]) },
        uEdgeSoft: { value: new THREE.Vector2(edgeSoftX, edgeSoftY) },
        uTopAlphaSoft: { value: topAlphaSoft },
        uOpacity: { value: opacity },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uSkyKeyStrength: { value: skyKeyStrength },
        uSkyKeyMinY: { value: skyKeyMinY },
        uDawnGrade: { value: dawnGrade },
        uShadowLift: { value: shadowLift },
        uCloudVeil: { value: new THREE.Vector3(cloudVeilNear, cloudVeilFar, cloudVeilFade) }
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
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uPulse;
        uniform vec3 uWarmTint;
        uniform vec2 uEdgeSoft;
        uniform float uTopAlphaSoft;
        uniform float uOpacity;
        uniform float uFlipX;
        uniform float uSkyKeyStrength;
        uniform float uSkyKeyMinY;
        uniform float uDawnGrade;
        uniform float uShadowLift;
        uniform vec3 uCloudVeil;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;

          // Subtle living morning sunlight breath across the real photograph
          float sweep = sin(uv.x * 3.14159 - uTime * 0.24 + uv.y * 1.1) * 0.5 + 0.5;
          vec3 col = tex * uWarmTint * (0.94 + 0.06 * sweep + uPulse * 0.10);

          // Film-grade Golden-Hour Dawn Color Harmonization (unifies overcast Golden Hall with twilight wings!)
          float lum = dot(tex, vec3(0.299, 0.587, 0.114));
          if (uDawnGrade > 0.01) {
            // Anchor pale stone base into warm twilight slate-bronze and kiss copper eaves with amber dawn gold
            vec3 dawnShadow = vec3(0.56, 0.50, 0.52);
            vec3 dawnLit = vec3(1.12, 0.88, 0.60);
            vec3 graded = col * mix(dawnShadow, dawnLit, smoothstep(0.16, 0.78, lum));
            // Gently ground lower stone terrace plinth toward reflection warmth so base never looks flash-lit
            float baseGround = 1.0 - smoothstep(0.0, 0.36, vUv.y);
            graded *= mix(vec3(1.0), vec3(0.84, 0.78, 0.70), baseGround * 0.45);
            col = mix(col, pow(max(graded, vec3(0.001)), vec3(1.08)), uDawnGrade);
          }
          if (uShadowLift > 0.005) {
            // Soft warm dawn valley mist lifting crushed black mountain silhouettes into unified 136° panorama
            float darkMask = 1.0 - smoothstep(0.04, 0.34, lum);
            float lowMist = 1.0 - smoothstep(0.05, 0.48, vUv.y);
            vec3 valleyMistCol = mix(vec3(0.26, 0.27, 0.31), vec3(0.58, 0.46, 0.34), 0.52);
            col = mix(col, max(col, valleyMistCol), darkMask * uShadowLift * (0.65 + 0.55 * lowMist));
          }

          // Pure smooth ALPHA feathering into sky/atmosphere (ZERO opaque white rectangular halo!)
          float ex = smoothstep(0.0, max(uEdgeSoft.x, 0.001), vUv.x)
                   * smoothstep(0.0, max(uEdgeSoft.x, 0.001), 1.0 - vUv.x);
          float eyBot = smoothstep(0.0, max(uEdgeSoft.y, 0.001), vUv.y);
          float eyTop = smoothstep(0.0, max(uTopAlphaSoft, 0.001), 1.0 - vUv.y);
          float alpha = ex * eyBot * eyTop * uOpacity;

          // Optical Sky-Luminance Keying: melts pale overcast sky above eaves cleanly into the real 3D dawn sky dome!
          if (uSkyKeyStrength > 0.01 && vUv.y > uSkyKeyMinY) {
            float maxC = max(tex.r, max(tex.g, tex.b));
            float minC = min(tex.r, min(tex.g, tex.b));
            float sat = (maxC - minC) / max(maxC, 0.001);
            float skyBright = smoothstep(0.50, 0.80, lum);
            float lowSat = 1.0 - smoothstep(0.10, 0.30, sat);
            float heightRamp = smoothstep(uSkyKeyMinY, max(uSkyKeyMinY + 0.001, min(0.95, uSkyKeyMinY + 0.24)), vUv.y);
            float skyMask = skyBright * lowSat * heightRamp;
            alpha *= (1.0 - skyMask * uSkyKeyStrength);
            // Warm halo rim right along the eave-sky silhouette transition
            col = mix(col, vec3(1.04, 0.86, 0.58), skyMask * 0.35);
          }

          // Restrained aerial distance fog + summit cloud-sea immersion veil (smooth physical emergence out of clouds!)
          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.44);
          if (uCloudVeil.y > uCloudVeil.x + 0.1) {
            float veil = smoothstep(uCloudVeil.x, uCloudVeil.y, dist);
            vec3 mistCol = mix(uFogColor, vec3(0.95, 0.90, 0.80), 0.28);
            col = mix(col, mistCol, clamp(max(fogF, veil * 0.94), 0.0, 0.96));
            alpha *= (1.0 - veil * veil * uCloudVeil.z);
          } else {
            col = mix(col, uFogColor, fogF);
          }

          // Gentle golden glow lift during interactive inspection / blessing pulse
          col += vec3(0.18, 0.13, 0.06) * uPulse * (0.4 + 0.6 * vUv.y);

          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    fogAwareMats.push(mat);
    return mat;
  }

  /* --------------------------------------------------------------------------
     Helper: Real Photographic Cloud Puff Material (shared by Act 3 & Act 4)
     -------------------------------------------------------------------------- */
  function makeRealCloudPuffMat(tex, {
    baseOpacity = 0.54,
    warmDawn = 0.0,
    floorY = -999.0,
    clipRightX = 999.0,
    clipLeftX = -999.0
  } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uStrength: { value: baseOpacity },
        uWarm: { value: warmDawn },
        uFloorY: { value: floorY },
        uClipRightX: { value: clipRightX },
        uClipLeftX: { value: clipLeftX }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uStrength;
        uniform float uWarm;
        uniform float uFloorY;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(4.5, 13.5, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.62);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          float floorFade = smoothstep(uFloorY - 0.15, uFloorY + 1.45, vW.y);
          float corridorFade = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.6, uClipRightX, vW.x)) : 1.0)
                             * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.6, vW.x) : 1.0);
          float crown = smoothstep(0.14, 0.88, vUv.y);
          // Linear-calibrated sculptural sunlit cloud contrast (cool azure-slate base -> luminous sunlit rim!)
          vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.64, 0.50, 0.44), uWarm);
          vec3 litTop = mix(vec3(1.04, 1.02, 0.98), vec3(1.10, 0.92, 0.66), uWarm);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, litTop, crown);
          float alpha = clamp(s.a * uStrength * nearFade * faceFade * uvEdge * floorFade * corridorFade, 0.0, 0.84);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  function syncFog(color, density) {
    for (const m of fogAwareMats) {
      if (m.uniforms && m.uniforms.uFogColor && color) {
        m.uniforms.uFogColor.value.copy(color);
      }
      if (m.uniforms && m.uniforms.uFogDensity && typeof density === 'number') {
        m.uniforms.uFogDensity.value = density;
      }
    }
  }

  return {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats,
    bluestoneMaps,
    baseFogColor,
    glazedTileMat,
    gildedHairlineMat,
    darkBronzeMat,
    amberLanternMat,
    nanyanBasaltMat,
    heavenGateStoneMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    karstCliffMat,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    addSculptedKarstCrag,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeRealCloudPuffMat,
    syncFog
  };
}
