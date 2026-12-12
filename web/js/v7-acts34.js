/**
 * v7-acts34.js — Minimalist Song-Ink Architectural Sanctuaries for Acts 3 & 4
 * 《青云问道 · 武当》五幕完整典藏版
 *
 * Architectural & Visual Principles (Act 3 Nanyan Cliff Palace & Act 4 Tianzhu Golden Summit):
 * - ZERO blocky low-poly architectural props (no low-poly dragon, no tiled dodecahedron boulders,
 *   no stacked-box palace, no stacked-cone trees).
 * - Restrained minimalist architectural volumes: calm stone terraces, elevated sky-mirror pools,
 *   slender monolithic Three-Heaven-Gates portals, and flowing cloud-sea dawn light.
 * - Intricate heritage detail comes from 100% real high-resolution Wudang photography
 *   (Wikimedia Commons + authorized official Wudang publicity archive) presented as floating
 *   translucent parallax canvases and a monumental 136° curved panoramic Golden Summit sanctuary
 *   reflecting straight into the circular sky-mirror pool.
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function buildActs3And4({
  THREE,
  scene,
  materials = {},
  helpers = {},
  loadTex,
  skyAssets = {},
  TERRACE2_Y = 3.6,
  TERRACE3_Y = 9.2,
  TERRACE4_Y = 16.0,
  interactables = [],
  onPlayFoley = null,
  windowMeta // eslint-disable-line no-unused-vars
}) {
  const root = new THREE.Group();
  root.name = 'WudangActs3And4';
  scene.add(root);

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
  const { makeMingCurvedEaveGeo, addCurvedArchRoof } = helpers;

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

  const fogAwareMats = [];

  /* --------------------------------------------------------------------------
     Helper: Song Shanshui Sculpted Wudang Quartzite Karst Cliff Shader & Builder
     Shared 1024px domain-warped Wudang blue-grey quartzite albedo + Scharr triplanar normal map
     & sharp ax-cut Song 斧劈皴 faceted rock spires harmonized 1:1 with Act 2 Zixiao Floating Island!
     -------------------------------------------------------------------------- */
  const _rockFallbackDiff = new THREE.DataTexture(new Uint8Array([92, 108, 118, 255]), 1, 1);
  _rockFallbackDiff.needsUpdate = true;
  const _rockFallbackNor = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  _rockFallbackNor.needsUpdate = true;
  const karstRockDiff = typeof loadTex === 'function' ? loadTex('/pbr/wudang_quartzite_diff.jpg?v=1', true, 1, 1) : _rockFallbackDiff;
  const karstRockNor = typeof loadTex === 'function' ? loadTex('/pbr/wudang_quartzite_nor.jpg?v=1', false, 1, 1) : _rockFallbackNor;
  karstRockDiff.wrapS = karstRockDiff.wrapT = THREE.RepeatWrapping;
  karstRockNor.wrapS = karstRockNor.wrapT = THREE.RepeatWrapping;

  const karstCliffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDawnMix: { value: 0 },
      uRockMap: { value: karstRockDiff },
      uRockNor: { value: karstRockNor },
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

  function loadPhotoTex(url) {
    if (typeof loadTex === 'function') {
      return loadTex(url, true);
    }
    const loader = new THREE.TextureLoader();
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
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
  function buildMinimalLantern(x, y, z, scale = 1.0, onPost = false, wallMountSide = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (onPost) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.10 * scale, 1.05 * scale, 0.10 * scale), darkBronzeMat);
      post.position.y = 0.52 * scale;
      grp.add(post);
    }
    const ly = onPost ? 1.16 * scale : 0;
    if (wallMountSide !== 0) {
      const wallX = wallMountSide > 0 ? (5.76 - x) : (-5.76 - x);
      const reach = Math.abs(wallX);
      const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.04 * scale, 0.48 * scale, 0.14 * scale), darkBronzeMat);
      backplate.position.set(wallX, ly + 0.04 * scale, 0);
      const topArm = new THREE.Mesh(new THREE.BoxGeometry(reach + 0.04 * scale, 0.036 * scale, 0.042 * scale), darkBronzeMat);
      topArm.position.set(wallX * 0.5, ly + 0.19 * scale, 0);
      const botArm = new THREE.Mesh(new THREE.BoxGeometry(reach + 0.02 * scale, 0.028 * scale, 0.036 * scale), gildedHairlineMat);
      botArm.position.set(wallX * 0.5, ly - 0.16 * scale, 0);
      const braceLen = Math.hypot(reach * 0.72, 0.24 * scale);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(braceLen, 0.022 * scale, 0.026 * scale), darkBronzeMat);
      brace.position.set(wallX * 0.64, ly + 0.05 * scale, 0);
      brace.rotation.z = (wallMountSide > 0 ? 1 : -1) * Math.atan2(0.24 * scale, reach * 0.72);
      grp.add(backplate, topArm, botArm, brace);
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.04 * scale, 0.28 * scale), darkBronzeMat);
    cap.position.y = ly + 0.16 * scale;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.26 * scale, 0.18 * scale), amberLanternMat);
    core.position.y = ly;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.04 * scale, 0.24 * scale), gildedHairlineMat);
    base.position.y = ly - 0.15 * scale;
    grp.add(cap, core, base);
    root.add(grp);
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
            float heightRamp = smoothstep(uSkyKeyMinY, min(0.95, uSkyKeyMinY + 0.24), vUv.y);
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

  /* ==========================================================================
     1. ZIXIAO REAR SUNLIT MOUNTAIN COURTYARD (紫霄后庭云台, z = -103.5 -> -108.8, y = 5.32m)
        + MONOTONIC 14-STEP CLOUD STAIRWAY (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
        Generous 5.3m open-air sunlit mountain terrace directly behind Zixiao Rear Portico
        (ZERO fog wall, ZERO door-in-door!) leading smoothly up to Nanyan Cliff!
     ========================================================================== */
  const ZIXIAO_REAR_Y = TERRACE2_Y + 1.72; // 5.32m — flush with Zixiao Main Hall sanctuary floor!
  const REAR_DECK_Z0 = -103.52; // Strictly flush behind zixiao_main_hall.glb floor (-103.48) -> ZERO coplanar Z-fighting!
  const STAIR2_Z0 = -108.8;
  const STAIR2_Z1 = -121.2;

  // Expansive 5.3m sunlit open-air Rear Mountain Courtyard (紫霄后庭云台)
  const rearDeckLen = REAR_DECK_Z0 - STAIR2_Z0; // 5.28m generous sunlit mountain deck!
  const rearDeckMidZ = (REAR_DECK_Z0 + STAIR2_Z0) * 0.5;
  const rearDeckTop = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.34, rearDeckLen), stoneMat);
  rearDeckTop.position.set(0, ZIXIAO_REAR_Y - 0.17, rearDeckMidZ);
  rearDeckTop.receiveShadow = true;
  // Compact upper stone cornice under rear deck (sculpted Zixiao cliff island massif supports everything below!)
  const rearDeckPodium = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.72, rearDeckLen), basaltWallMat || slateWallMat);
  rearDeckPodium.position.set(0, ZIXIAO_REAR_Y - 0.68, rearDeckMidZ);
  const rearDeckTrim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.028, 0.042), gildedHairlineMat);
  rearDeckTrim.position.set(0, ZIXIAO_REAR_Y + 0.012, STAIR2_Z0 + 0.04);
  root.add(rearDeckTop, rearDeckPodium, rearDeckTrim);

  // Clean inlaid bronze stone runner lines continuing the palace central axis onto the sunlit terrace
  for (const sd of [-1, 1]) {
    const rRun = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, rearDeckLen - 0.2), gildedHairlineMat);
    rRun.position.set(sd * 1.48, ZIXIAO_REAR_Y + 0.007, rearDeckMidZ);
    root.add(rRun);

    // Sculpted Ming stone side parapets + return walls cleanly docked INTO Stairway 2 newel piers (ZERO coplanar overlap with rParapet!)
    const rParapet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.64, rearDeckLen), slateWallMat);
    rParapet.position.set(sd * 5.25, ZIXIAO_REAR_Y + 0.32, rearDeckMidZ);
    const rCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.042, rearDeckLen + 0.04), gildedHairlineMat);
    rCap.position.set(sd * 5.25, ZIXIAO_REAR_Y + 0.66, rearDeckMidZ);
    // Exact flush parapet corner miter (rParapet inner |x|=5.120, rCap inner |x|=5.090 -> ZERO Z-fighting & ZERO 1cm slit!)
    const rReturn = new THREE.Mesh(new THREE.BoxGeometry(2.03, 0.64, 0.26), slateWallMat);
    rReturn.position.set(sd * 4.105, ZIXIAO_REAR_Y + 0.32, STAIR2_Z0 + 0.12);
    const rReturnCap = new THREE.Mesh(new THREE.BoxGeometry(1.99, 0.042, 0.32), gildedHairlineMat);
    rReturnCap.position.set(sd * 4.095, ZIXIAO_REAR_Y + 0.66, STAIR2_Z0 + 0.12);
    root.add(rParapet, rCap, rReturn, rReturnCap);

    for (const pz of [-104.6, -106.7, -108.65]) {
      const pPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.24), basaltWallMat || slateWallMat);
      pPost.position.set(sd * 5.25, ZIXIAO_REAR_Y + 0.42, pz);
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.28), gildedHairlineMat);
      pCap.position.set(sd * 5.25, ZIXIAO_REAR_Y + 0.86, pz);
      root.add(pPost, pCap);
    }
    buildMinimalLantern(sd * 3.55, ZIXIAO_REAR_Y + 0.02, STAIR2_Z0 + 0.42, 0.82, true);
  }

  // 14 Broad Monotonic Bluestone Cloud Steps (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
  const STEP2_COUNT = 14;
  const step2Run = (STAIR2_Z0 - STAIR2_Z1) / STEP2_COUNT;
  const step2Rise = (TERRACE3_Y - ZIXIAO_REAR_Y) / STEP2_COUNT;

  for (let i = 0; i < STEP2_COUNT; i++) {
    const yTop = ZIXIAO_REAR_Y + (i + 1) * step2Rise;
    const zMid = STAIR2_Z0 - (i + 0.5) * step2Run;
    const stepH = step2Rise + 0.48;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, stepH, step2Run + 0.04), stoneMat);
    stepMesh.position.set(0, yTop - stepH * 0.5, zMid);
    stepMesh.receiveShadow = true;
    root.add(stepMesh);

    if (i % 4 === 0 || i === STEP2_COUNT - 1) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(5.52, 0.025, 0.035), gildedHairlineMat);
      riser.position.set(0, yTop + 0.008, zMid + step2Run * 0.48);
      root.add(riser);
    }

    // Intermediate bronze handrail stanchions cleanly inside start/end newels
    if (i === 4 || i === 8) {
      for (const sd of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), darkBronzeMat);
        post.position.set(sd * 2.94, yTop + 0.39, zMid);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), gildedHairlineMat);
        cap.position.set(sd * 2.94, yTop + 0.80, zMid);
        root.add(post, cap);
      }
    }
  }

  // Solid sloped masonry spine beneath Stairway 2 + exact-fit curbs & bronze handrails docked cleanly into start/end newels!
  // ZERO dangling handrails overhanging Terrace 3 or clipping rear parapet rReturn!
  const s2Len = Math.hypot(STAIR2_Z0 - STAIR2_Z1, TERRACE3_Y - ZIXIAO_REAR_Y);
  const s2Ang = Math.atan2(TERRACE3_Y - ZIXIAO_REAR_Y, STAIR2_Z0 - STAIR2_Z1);
  const s2YMid = (ZIXIAO_REAR_Y + TERRACE3_Y) * 0.5;
  const s2ZMid = (STAIR2_Z0 + STAIR2_Z1) * 0.5;

  const s2SpineGrp = new THREE.Group();
  s2SpineGrp.position.set(0, s2YMid - 0.86, s2ZMid);
  s2SpineGrp.rotation.x = s2Ang;
  s2SpineGrp.add(new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.48, s2Len - 0.12), basaltWallMat || slateWallMat));
  root.add(s2SpineGrp);

  // Stepped quartzite cliff buttresses strictly tucked UNDER Stairway 2's sloped underside (ZERO tread/courtyard protrusion!)
  addSculptedKarstCrag(root, { cx: 0.0, cz: -112.4, rx: 4.1, rz: 2.7, yTop: ZIXIAO_REAR_Y - 0.85, yBot: 1.0, segs: 18, tiers: 7, seed: 31.4, taperPow: 1.05 });
  addSculptedKarstCrag(root, { cx: 0.0, cz: -118.4, rx: 4.3, rz: 2.7, yTop: ZIXIAO_REAR_Y + 1.05, yBot: 1.2, segs: 18, tiers: 7, seed: 35.9, taperPow: 1.08 });

  for (const sd of [-1, 1]) {
    // Tilt-compensated lengths/offsets so BOTH South & North top corners dock solidly inside s2BotNewel/s2TopNewel (0.0cm air gap!)
    const lowCurb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, s2Len - 0.12), slateWallMat);
    lowCurb.position.set(sd * 2.94, s2YMid + 0.06, s2ZMid - 0.04);
    lowCurb.rotation.x = s2Ang;
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, s2Len - 0.10), gildedHairlineMat);
    handrail.position.set(sd * 2.94, s2YMid + 0.78, s2ZMid - 0.03);
    handrail.rotation.x = s2Ang;
    root.add(lowCurb, handrail);

    // Grounded start newel pier at Rear Courtyard threshold (z = -108.84)
    const s2BotNewel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 0.32), slateWallMat);
    s2BotNewel.position.set(sd * 2.94, ZIXIAO_REAR_Y + 0.44, STAIR2_Z0 + 0.04);
    const s2BotCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.048, 0.36), gildedHairlineMat);
    s2BotCap.position.set(sd * 2.94, ZIXIAO_REAR_Y + 0.90, STAIR2_Z0 + 0.04);

    // Grounded terminal newel pier cleanly meeting Terrace 3 dry entry landing (z = -121.22)
    const s2TopNewel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.88, 0.34), slateWallMat);
    s2TopNewel.position.set(sd * 2.94, TERRACE3_Y + 0.44, STAIR2_Z1 - 0.06);
    const s2TopCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.048, 0.38), gildedHairlineMat);
    s2TopCap.position.set(sd * 2.94, TERRACE3_Y + 0.90, STAIR2_Z1 - 0.06);
    root.add(s2BotNewel, s2BotCap, s2TopNewel, s2TopCap);
  }

  // Dry bluestone entry threshold apron at top of Stairway 2 bridging seamlessly into mirrorTerrace3 (-121.55)
  const nanyanEntryApron = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 0.56), stoneMat);
  nanyanEntryApron.position.set(0.08, TERRACE3_Y + 0.015, STAIR2_Z1 - 0.16);
  nanyanEntryApron.receiveShadow = true;
  const nanyanEntryGold = new THREE.Mesh(new THREE.BoxGeometry(5.88, 0.028, 0.04), gildedHairlineMat);
  nanyanEntryGold.position.set(0.0, TERRACE3_Y + 0.16, STAIR2_Z1 - 0.43);
  root.add(nanyanEntryApron, nanyanEntryGold);

  /* ==========================================================================
     2. ACT 3: NANYAN CLIFF MIRROR GALLERY (南岩绝壁 · 1050M, y = +9.2m)
        Minimalist Cinnabar Right Wall + Open Mist Cliff Edge + Monumental
        Floating Translucent Real-Photo「南岩龙头香」Parallax Sanctuary!
     ========================================================================== */
  const ACT3_Z0 = -121.2;
  const ACT3_Z1 = -162.0;
  const ACT3_LEN = ACT3_Z0 - ACT3_Z1; // 40.8m
  const ACT3_ZMID = (ACT3_Z0 + ACT3_Z1) * 0.5; // -141.6

  // Right quiet sculpted Cinnabar Gallery Wall (x = +6.1, inner face +5.76 matching x = +5.72 WINDOWS[6..9])
  const nanyanWall = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.25, ACT3_LEN), redWallMat);
  nanyanWall.position.set(6.10, TERRACE3_Y + 2.62, ACT3_ZMID);
  nanyanWall.castShadow = true;
  nanyanWall.receiveShadow = true;
  root.add(nanyanWall);

  const nanyanPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, ACT3_LEN + 0.1), slateWallMat);
  nanyanPlinth.position.set(6.08, TERRACE3_Y + 0.30, ACT3_ZMID);
  nanyanPlinth.receiveShadow = true;
  root.add(nanyanPlinth);

  if (typeof makeMingCurvedEaveGeo === 'function') {
    if (timberMat) {
      const nyTimber = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, ACT3_LEN + 0.1), timberMat);
      nyTimber.position.set(6.04, TERRACE3_Y + 5.22, ACT3_ZMID);
      root.add(nyTimber);
    }
    const nyEaveIn = new THREE.Mesh(makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 1.15, 0.54, 0.06, 0.085, -1), glazedEaveMats || glazedTileMat);
    nyEaveIn.position.set(6.10, TERRACE3_Y + 5.26, ACT3_ZMID);
    nyEaveIn.castShadow = true;
    nyEaveIn.receiveShadow = true;
    const nyEaveOut = new THREE.Mesh(makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 0.80, 0.54, 0.05, 0.085, 1), glazedEaveMats || glazedTileMat);
    nyEaveOut.position.set(6.10, TERRACE3_Y + 5.26, ACT3_ZMID);
    const nyRidge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, ACT3_LEN + 0.5), gildedHairlineMat);
    nyRidge.position.set(6.10, TERRACE3_Y + 5.84, ACT3_ZMID);
    root.add(nyEaveIn, nyEaveOut, nyRidge);
  } else {
    const nanyanCornice = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, ACT3_LEN + 0.3), glazedTileMat);
    nanyanCornice.position.set(6.02, TERRACE3_Y + 5.34, ACT3_ZMID);
    root.add(nanyanCornice);
  }
  const nanyanGoldBand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, ACT3_LEN), gildedHairlineMat);
  nanyanGoldBand.position.set(5.74, TERRACE3_Y + 4.96, ACT3_ZMID);
  root.add(nanyanGoldBand);

  // Architectural bay pilasters cleanly framing WINDOWS[6..9] at z = -129, -139, -148.5, -156.5
  for (const pz of [-124.2, -134.0, -143.8, -152.6, -160.6]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.08, 0.26), slateWallMat);
    pil.position.set(5.77, TERRACE3_Y + 2.54, pz);
    root.add(pil);
  }

  // Right & Left clean minimalist stone walkways flanking mirrorTerrace3 (end strictly at z=-161.95 -> ZERO overlap with gateQuayDeck!)
  const nanyanWalkLen = 41.04;
  const nanyanWalkMidZ = -141.43;
  const nanyanWalkR = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, nanyanWalkLen), stoneMat);
  nanyanWalkR.position.set(5.04, TERRACE3_Y + 0.02, nanyanWalkMidZ);
  const nanyanWalkL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, nanyanWalkLen), stoneMat);
  nanyanWalkL.position.set(-4.88, TERRACE3_Y + 0.02, nanyanWalkMidZ);
  root.add(nanyanWalkR, nanyanWalkL);

  // Sculpted Song Shanshui Nanyan Quartzite Cliff Precipice Massif (南岩绝壁崖体)
  // Replaces the ugly pitch-black rectangular boxes with dramatic terraced Wudang cliff rock plunging into valley clouds!
  const nanyanBasaltMat = basaltWallMat || new THREE.MeshStandardMaterial({
    color: 0x45525f,
    roughness: 0.72,
    metalness: 0.08
  });
  // Crisp compact architectural stone coping cornice crowning the sculpted raw cliff rock!
  const podiumUnderSlab = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.56, ACT3_LEN + 0.6), nanyanBasaltMat);
  podiumUnderSlab.position.set(0.35, TERRACE3_Y - 0.38, ACT3_ZMID);
  const podiumGoldCourse = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.045, 0.56), gildedHairlineMat);
  podiumGoldCourse.position.set(0.35, TERRACE3_Y - 0.68, ACT3_Z0 - 0.22);
  root.add(podiumUnderSlab, podiumGoldCourse);

  // Monumental multi-tiered organic Nanyan karst precipice crags cradling Terrace 3 (staggered irregular peaks — ZERO flat trapezoid box lips!)
  const nanyanCliffSpecs = [
    // Asymmetric stepped front cliff shoulders beneath Terrace 3 (recessed organically behind Stair 2 landing!)
    { cx: -4.4, cz: -123.6, rx: 2.55, rz: 2.8, yTop: TERRACE3_Y - 0.62, yBot: 2.0, segs: 26, tiers: 10, seed: 41.2, rectPow: 1.75, skewX: -0.75 },
    { cx:  4.9, cz: -123.4, rx: 2.65, rz: 2.9, yTop: TERRACE3_Y - 0.58, yBot: 1.8, segs: 26, tiers: 10, seed: 43.7, rectPow: 1.75, skewX:  0.80 },
    { cx: -6.8, cz: -125.0, rx: 2.10, rz: 2.6, yTop: TERRACE3_Y - 1.55, yBot: 1.6, segs: 24, tiers: 9, seed: 44.3, rectPow: 1.65, skewX: -1.10 },
    { cx:  7.2, cz: -124.8, rx: 2.20, rz: 2.8, yTop: TERRACE3_Y - 1.42, yBot: 1.5, segs: 24, tiers: 9, seed: 44.9, rectPow: 1.65, skewX:  1.15 },
    { cx:  0.2, cz: -126.2, rx: 5.80, rz: 4.6, yTop: TERRACE3_Y - 0.64, yBot: 1.2, segs: 26, tiers: 9, seed: 45.1, rectPow: 2.10 },
    // Left sheer cliffside precipice (绝壁) plunging down into the Nanyan cloud abyss!
    { cx: -6.0, cz: -133.2, rx: 3.2, rz: 6.8, yTop: TERRACE3_Y - 0.58, yBot: 1.2, segs: 26, tiers: 10, seed: 47.9, rectPow: 1.80, skewX: -1.0 },
    { cx: -6.4, cz: -144.6, rx: 3.4, rz: 4.4, yTop: TERRACE3_Y - 0.52, yBot: 1.0, segs: 26, tiers: 10, seed: 51.3, rectPow: 1.75, skewX: -1.15 },
    { cx: -5.8, cz: -155.4, rx: 3.1, rz: 6.6, yTop: TERRACE3_Y - 0.58, yBot: 1.4, segs: 26, tiers: 10, seed: 54.6, rectPow: 1.80, skewX: -0.9 },
    // Right mountainside rock core anchoring Nanyan Cinnabar Gallery Wall
    { cx:  6.5, cz: -136.5, rx: 3.8, rz: 11.8, yTop: TERRACE3_Y - 0.56, yBot: 1.2, segs: 26, tiers: 9, seed: 58.2, rectPow: 1.90, skewX: 0.9 },
    { cx:  6.5, cz: -152.5, rx: 3.8, rz: 9.8, yTop: TERRACE3_Y - 0.56, yBot: 1.4, segs: 26, tiers: 9, seed: 61.8, rectPow: 1.90, skewX: 0.9 }
  ];
  for (const nc of nanyanCliffSpecs) addSculptedKarstCrag(root, nc);

  // Blender-Sculpted Ancient Song Cliffside Pine (`南岩栖松`, exact Feishu perch saddle at world (-7.65, TERRACE3_Y + 1.88, -135.75))!
  // Root crag strictly OUTSIDE left parapet (max X = -7.35 + 1.40*1.12 = -5.78m < -5.62m parapet outer face, ZERO walkway intrusion!)
  addSculptedKarstCrag(root, { cx: -7.35, cz: -135.8, rx: 1.40, rz: 1.45, yTop: TERRACE3_Y - 0.12, yBot: TERRACE3_Y - 3.4, segs: 22, tiers: 8, seed: 66.2, rectPow: 1.65, skewX: -0.45 });
  const feishuPinePerch = new THREE.Group();
  feishuPinePerch.name = 'NanyanFeishuPinePerch';
  feishuPinePerch.position.set(-5.95, TERRACE3_Y - 0.10, -135.8);
  root.add(feishuPinePerch);
  const nanyanPineUniforms = { uTime: { value: 0 } };
  const pineLoader = new GLTFLoader();
  pineLoader.load('/models/nanyan_cliff_pine.glb?v=5', (gltf) => {
    if (!gltf || !gltf.scene) return;
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = obj.name.includes('Bark');
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        if (mn.includes('Needles')) {
          m.side = THREE.DoubleSide;
          m.alphaTest = 0.36;
          m.transparent = false;
          m.depthWrite = true;
          m.envMapIntensity = 0.32;
          m.roughness = 0.82;
          m.metalness = 0.0;
          m.vertexColors = true;
          if (m.map) {
            m.map.wrapS = THREE.ClampToEdgeWrapping;
            m.map.wrapT = THREE.ClampToEdgeWrapping;
            m.map.anisotropy = 4;
          }
          // Gentle high-altitude Nanyan cliff breeze sway on radiating pine needle tips (base stays anchored on twig!)
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uPineTime = nanyanPineUniforms.uTime;
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 float swayW = clamp(uv.y, 0.0, 1.0);
                 swayW *= swayW;
                 float ph = position.x * 0.95 + position.z * 0.75 + position.y * 1.15;
                 transformed.x += sin(uPineTime * 1.50 + ph) * 0.024 * swayW;
                 transformed.y += cos(uPineTime * 1.18 + ph * 1.3) * 0.014 * swayW;`
              );
          };
          m.customProgramCacheKey = () => 'wudang_nanyan_pine_needles_v5';
          m.needsUpdate = true;
          continue;
        }
        m.envMapIntensity = 0.24;
        m.roughness = 0.92;
        m.metalness = 0.0;
        m.vertexColors = true;
        if (m.normalScale) m.normalScale.set(1.30, 1.30);
        m.needsUpdate = true;
      }
    });
    feishuPinePerch.add(gltf.scene);
  }, undefined, () => {
    // Graceful sculpted fallback strictly outside parapet if GLB unavailable
    const perchBarkMat = new THREE.MeshStandardMaterial({ color: 0x2c2119, roughness: 0.92, metalness: 0.02 });
    const boughCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.12, 0.0),
      new THREE.Vector3(-0.75, 1.10, -0.06),
      new THREE.Vector3(-1.70, 1.92, 0.05),
      new THREE.Vector3(-2.65, 2.15, 0.18)
    ]);
    feishuPinePerch.add(new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 16, 0.12, 8, false), perchBarkMat));
  });

  // Open Left Cliffside Minimalist Slate Parapet (cleanly split for the cantilevered Dragon Incense viewing bay z = -142.0..-147.2!)
  for (const [segLen, segZ] of [[20.8, -131.6], [14.8, -154.6]]) {
    const parapetSeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, segLen), slateWallMat);
    parapetSeg.position.set(-5.50, TERRACE3_Y + 0.42, segZ);
    const railSeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, segLen), gildedHairlineMat);
    railSeg.position.set(-5.50, TERRACE3_Y + 0.72, segZ);
    root.add(parapetSeg, railSeg);
  }
  for (const pz of [-124.0, -133.0, -142.0, -147.2, -155.0, -160.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.88, 0.30), slateWallMat);
    post.position.set(-5.50, TERRACE3_Y + 0.56, pz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), gildedHairlineMat);
    cap.position.set(-5.50, TERRACE3_Y + 1.02, pz);
    root.add(post, cap);
  }

  // Cantilevered Cliffside Bluestone Viewing Balcony strictly OUTSIDE nanyanWalkL (x ∈ [-7.13, -5.59] -> ZERO coplanar Z-fighting!)
  const dragonBalconyDeck = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.28, 5.24), stoneMat);
  dragonBalconyDeck.position.set(-6.36, TERRACE3_Y + 0.02, -144.6);
  dragonBalconyDeck.receiveShadow = true;
  // Compact architectural corbel below balcony (sculpted karst crag above carries the sheer cliff drop!)
  const dragonBalconyPier = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.68, 5.04), nanyanBasaltMat);
  dragonBalconyPier.position.set(-5.70, TERRACE3_Y - 0.46, -144.6);
  const dragonBalconyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 5.26), gildedHairlineMat);
  dragonBalconyTrim.position.set(-7.11, TERRACE3_Y + 0.16, -144.6);
  root.add(dragonBalconyDeck, dragonBalconyPier, dragonBalconyTrim);

  // Wall-bracketed minimalist Ming lanterns along Nanyan Cinnabar Gallery (z = -153.8, -159.2, solidly anchored to wall!)
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -153.8, 0.92, false, 1);
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -159.2, 0.92, false, 1);
  const teaGlowLight = new THREE.PointLight(0xffcb88, 7.5, 9.5, 1.5);
  teaGlowLight.position.set(4.5, TERRACE3_Y + 2.8, -156.5);
  root.add(teaGlowLight);

  /* --------------------------------------------------------------------------
     2B. ARCHITECTURAL CLIFF VIEWING WINDOW: 「两仪殿绝壁石窟洞窗 · 天下第一龙头香」
         Seated cleanly on the cantilevered left cliff balcony (zero mirror-pool intrusion),
         real 3D Ming cinnabar-and-bluestone arched alcove + parallax real photo!
     -------------------------------------------------------------------------- */
  const dragonArtifactGroup = new THREE.Group();
  dragonArtifactGroup.name = 'NanyanDragonIncense';
  dragonArtifactGroup.position.set(-5.48, TERRACE3_Y + 2.00, -144.6);
  dragonArtifactGroup.rotation.y = 0.36;
  root.add(dragonArtifactGroup);

  const DRAGON_WALL_W = 2.78;
  const DRAGON_WALL_Y0 = -1.12;
  const DRAGON_WALL_Y1 = 1.96;
  const DRAGON_OPEN_RX = 0.80;   // opening width 1.60m
  const DRAGON_OPEN_Y0 = -0.96;  // carved stone sill top
  const DRAGON_ARCH_Y = 0.62;    // arch springline
  const DRAGON_ARCH_RY = 0.70;   // arch crown at y = +1.32
  const DRAGON_WALL_D = 0.36;    // real 3D stone-and-plaster wall depth
  const dragonSillStoneMat = stoneMat || copingMat;

  // 1) Stepped Sumeru Bluestone Foundation rooted solidly into the cantilevered cliff balcony
  const dPlinthFoot = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.74, 0.80), nanyanBasaltMat);
  dPlinthFoot.position.set(0, -1.96, -0.16);
  dPlinthFoot.castShadow = true;
  dPlinthFoot.receiveShadow = true;
  const dPlinthWaist = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.28, 0.66), slateWallMat);
  dPlinthWaist.position.set(0, -1.45, -0.16);
  dPlinthWaist.receiveShadow = true;
  const dPlinthDeck = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.20, 0.84), dragonSillStoneMat);
  dPlinthDeck.position.set(0, -1.22, -0.16);
  dPlinthDeck.castShadow = true;
  dPlinthDeck.receiveShadow = true;
  const dPlinthTrim = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.032, 0.86), gildedHairlineMat);
  dPlinthTrim.position.set(0, -1.102, -0.16);
  dragonArtifactGroup.add(dPlinthFoot, dPlinthWaist, dPlinthDeck, dPlinthTrim);

  // 2) Real 3D Punched Ming Cinnabar Cliff Viewing Wall (ExtrudeGeometry with elliptical cave arch hole)
  const dWallShape = new THREE.Shape();
  dWallShape.moveTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.lineTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.closePath();

  const dArchHole = new THREE.Path();
  dArchHole.moveTo(-DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.lineTo(-DRAGON_OPEN_RX, DRAGON_ARCH_Y);
  dArchHole.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX, DRAGON_ARCH_RY, Math.PI, 0, true, 0);
  dArchHole.lineTo(DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.closePath();
  dWallShape.holes.push(dArchHole);

  const dWallGeo = new THREE.ExtrudeGeometry(dWallShape, {
    depth: DRAGON_WALL_D,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 32
  });
  dWallGeo.translate(0, 0, -DRAGON_WALL_D + 0.02); // front face +0.02 (+bevel), back face -0.34
  const dWallMesh = new THREE.Mesh(dWallGeo, redWallMat);
  dWallMesh.castShadow = true;
  dWallMesh.receiveShadow = true;
  dragonArtifactGroup.add(dWallMesh);

  // 3) Carved 3D Bluestone Cave Jamb Pillars, Voussoir Arch Ring, Corner Quoins & Balustrade Sill
  for (const sd of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.66, 0.44), slateWallMat);
    jamb.position.set(sd * (DRAGON_OPEN_RX + 0.08), -0.15, -0.15);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    const jambBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.50), nanyanBasaltMat);
    jambBase.position.set(sd * (DRAGON_OPEN_RX + 0.08), -1.01, -0.15);
    const jambCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.48), dragonSillStoneMat);
    jambCap.position.set(sd * (DRAGON_OPEN_RX + 0.08), DRAGON_ARCH_Y + 0.02, -0.15);
    const jambBand = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.026, 0.46), gildedHairlineMat);
    jambBand.position.set(sd * (DRAGON_OPEN_RX + 0.08), DRAGON_ARCH_Y - 0.06, -0.15);

    const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.14, DRAGON_WALL_Y1 - DRAGON_WALL_Y0, 0.42), slateWallMat);
    quoin.position.set(sd * (DRAGON_WALL_W * 0.5 - 0.04), (DRAGON_WALL_Y0 + DRAGON_WALL_Y1) * 0.5, -0.16);
    quoin.castShadow = true;
    quoin.receiveShadow = true;

    dragonArtifactGroup.add(jamb, jambBase, jambCap, jambBand, quoin);
  }

  // Sculpted 3D bluestone arch voussoir molding overlapping cutout cleanly (seals all hairline light leaks!)
  const dVoussoirShape = new THREE.Shape();
  dVoussoirShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX + 0.145, DRAGON_ARCH_RY + 0.135, 0, Math.PI, false, 0);
  dVoussoirShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX - 0.032, DRAGON_ARCH_RY - 0.032, Math.PI, 0, true, 0);
  dVoussoirShape.closePath();
  const dVoussoirGeo = new THREE.ExtrudeGeometry(dVoussoirShape, {
    depth: 0.45,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 32
  });
  dVoussoirGeo.translate(0, 0, -0.37);
  const dVoussoirMesh = new THREE.Mesh(dVoussoirGeo, slateWallMat);
  dVoussoirMesh.castShadow = true;
  dVoussoirMesh.receiveShadow = true;
  dragonArtifactGroup.add(dVoussoirMesh);

  const dArchTrimShape = new THREE.Shape();
  dArchTrimShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX + 0.024, DRAGON_ARCH_RY + 0.022, 0, Math.PI, false, 0);
  dArchTrimShape.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX - 0.028, DRAGON_ARCH_RY - 0.028, Math.PI, 0, true, 0);
  dArchTrimShape.closePath();
  const dArchTrimGeo = new THREE.ExtrudeGeometry(dArchTrimShape, {
    depth: 0.045,
    bevelEnabled: false,
    curveSegments: 32
  });
  dArchTrimGeo.translate(0, 0, 0.035);
  dragonArtifactGroup.add(new THREE.Mesh(dArchTrimGeo, gildedHairlineMat));

  // Carved stone balustrade window sill (caps entire inner reveal cleanly — zero red ledge peek!)
  const dSillBeam = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_OPEN_RX * 2 + 0.20, 0.19, 0.52), dragonSillStoneMat);
  dSillBeam.position.set(0, -1.015, -0.145);
  dSillBeam.receiveShadow = true;
  const dSillRail = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_OPEN_RX * 2 + 0.06, 0.028, 0.042), darkBronzeMat);
  dSillRail.position.set(0, -0.905, 0.075);
  const dSillGoldLine = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_OPEN_RX * 2 + 0.14, 0.020, 0.024), gildedHairlineMat);
  dSillGoldLine.position.set(0, -0.925, 0.105);
  dragonArtifactGroup.add(dSillBeam, dSillRail, dSillGoldLine);

  // Upper bronze frieze plaque ("两仪殿 · 龙头香") nestled cleanly between arch crown and eave beam
  const dPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.30, 0.055),
    makePlaqueMaterial('两仪殿 · 龙头香', '元延祐年 · 凌空石龙')
  );
  dPlaque.position.set(0, 1.69, 0.055);
  dragonArtifactGroup.add(dPlaque);

  // 4) Curved Peacock-Blue Glazed Ming Shrine Roof (matching Terrace 3 & Zixiao imperial architecture!)
  if (typeof addCurvedArchRoof === 'function') {
    addCurvedArchRoof(dragonArtifactGroup, {
      width: 3.46,
      halfSpanZ: 0.68,
      rise: 0.44,
      yBase: 2.04,
      zCenter: -0.16,
      castShadow: true
    });
  } else {
    const dRoofCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.22, 0.92), glazedTileMat);
    dRoofCap.position.set(0, 2.08, -0.16);
    const dRoofGold = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.05, 0.14), gildedHairlineMat);
    dRoofGold.position.set(0, 2.22, -0.16);
    dragonArtifactGroup.add(dRoofCap, dRoofGold);
  }

  // 5) Opaque Dark Basalt Back Seal + Recessed Trompe-l'oeil Real-Photo Parallax Window
  const DRAGON_PLANE_W = 1.98;
  const DRAGON_PLANE_H = 2.54;
  const DRAGON_PLANE_Y = 0.21;
  const dBackSeal = new THREE.Mesh(new THREE.BoxGeometry(2.22, 2.70, 0.09), nanyanBasaltMat);
  dBackSeal.position.set(0, DRAGON_PLANE_Y, -0.375);
  dBackSeal.castShadow = true;
  dBackSeal.receiveShadow = true;
  dragonArtifactGroup.add(dBackSeal);

  const dragonPhotoTex = loadPhotoTex('/gallery_real/nanyan_dragon.jpg');
  const dragonPhotoMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: dragonPhotoTex },
      uTime: { value: 0 },
      uPulse: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0085 },
      uCamLocal: { value: new THREE.Vector3(0, 0.2, 4.5) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position + vec3(0.0, 0.21, -0.315);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCamLocal;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;

      void main() {
        // Exact 1:1 aspect-matched inner crop (u in [0.271, 0.719] across visible 1.78m opening)
        // Eliminates the photo's flat stone columns so our 3D carved bluestone jambs frame the vista!
        vec2 baseUv = vec2(
          0.495 + (vUv.x - 0.5) * 0.544,
          mix(0.04, 0.91, vUv.y)
        );

        // Depth-layered view-dependent parallax (foreground censer near, cliff valley deep)
        vec3 vDir = normalize(uCamLocal - vLocal);
        vec2 raySlope = vDir.xy / max(abs(vDir.z), 0.42);
        float depthWeight = mix(0.009, 0.032, smoothstep(0.14, 0.80, vUv.y));
        vec2 pShift = clamp(-raySlope * depthWeight, vec2(-0.022, -0.022), vec2(0.022, 0.022));
        vec2 uv = clamp(baseUv + pShift, vec2(0.242, 0.015), vec2(0.748, 0.965));

        vec3 tex = texture2D(uMap, uv).rgb;
        float sweep = sin(vUv.x * 3.14159 - uTime * 0.22 + vUv.y * 1.1) * 0.5 + 0.5;
        vec3 col = tex * vec3(1.03, 0.99, 0.94) * (0.95 + 0.05 * sweep + uPulse * 0.11);

        // Architectural stone-cave reveal Ambient Occlusion around the arched opening perimeter
        float lx = vLocal.x;
        float ly = vLocal.y;
        float dxEdge = 0.80 - abs(lx);
        float botEdge = ly - (-0.96);
        float archNormX = clamp(lx / 0.80, -0.999, 0.999);
        float archCeiling = 0.62 + 0.70 * sqrt(max(0.0, 1.0 - archNormX * archNormX));
        float topEdge = archCeiling - ly;
        float cavityDist = min(dxEdge, min(botEdge, topEdge));
        float cavityAo = mix(0.62, 1.0, smoothstep(-0.02, 0.20, cavityDist));
        col *= cavityAo;

        // Subtle atmospheric distance mist & warm blessing glow
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * 0.26 * dist;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.36));
        col += vec3(0.16, 0.12, 0.05) * uPulse * (0.35 + 0.65 * vUv.y);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  fogAwareMats.push(dragonPhotoMat);

  const dragonCanvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_PLANE_W, DRAGON_PLANE_H),
    dragonPhotoMat
  );
  dragonCanvasMesh.position.set(0, DRAGON_PLANE_Y, -0.315);
  dragonArtifactGroup.add(dragonCanvasMesh);

  // 6) Dual-Layer Living 3D GLSL Incense Smoke (foreground tripod censer + far Yuan dragon-head burner!)
  const makeIncenseSmokeMat = (baseOpacity = 0.26, spreadStart = 0.042, spreadEnd = 0.26) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float y = vUv.y;
        float sway = sin(y * 5.0 - uTime * 1.05) * (0.035 + 0.13 * y)
                   + sin(y * 9.8 - uTime * 1.75) * (0.012 + 0.04 * y);
        float dx = abs(vUv.x - 0.5 - sway);
        float spread = mix(${spreadStart.toFixed(3)}, ${spreadEnd.toFixed(3)}, y);
        float core = exp(-((dx * dx) / max(spread * spread * 0.34, 0.0005)));
        float n = vnoise(vec2(vUv.x * 4.4, y * 5.6 - uTime * 0.62));
        float env = smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.58, 1.0, y));
        float alpha = core * env * (0.60 + 0.40 * n) * (${baseOpacity.toFixed(3)} + 0.32 * uBoost);
        vec3 col = mix(vec3(0.86, 0.91, 0.95), vec3(0.97, 0.86, 0.62), 0.32 + 0.42 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }
    `
  });

  const incenseSmokeMat = makeIncenseSmokeMat(0.26, 0.042, 0.25);
  const dragonFarSmokeMat = makeIncenseSmokeMat(0.21, 0.032, 0.20);

  // Foreground tripod censer smoke rising cleanly from the glowing incense stick tips (-0.44 -> +1.10)
  const smokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.54), incenseSmokeMat);
  smokeRibbon.position.set(-0.02, 0.33, -0.09);
  smokeRibbon.rotation.x = -0.10;
  // Far Yuan cantilevered dragon-head burner wisp rising from the cliff-tip burner (+0.66 -> +1.56)
  const farSmokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.90), dragonFarSmokeMat);
  farSmokeRibbon.position.set(-0.04, 1.11, -0.23);
  dragonArtifactGroup.add(smokeRibbon, farSmokeRibbon);

  // Clickable bounding plane preserving exact `kind: 'dragon'` hook across the entire archway
  const dragonHit = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_WALL_W + 0.20, DRAGON_WALL_Y1 - DRAGON_WALL_Y0 + 0.40),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  dragonHit.position.set(0, 0.42, 0.12);
  dragonHit.userData = { kind: 'dragon' };
  dragonArtifactGroup.add(dragonHit);
  interactables.push(dragonHit);

  dragonArtifactGroup.updateMatrixWorld(true);
  const _dragonCamLocal = new THREE.Vector3();

  let dragonPulse = 0.0;
  function triggerDragonIncense() {
    dragonPulse = 1.0;
  }

  /* --------------------------------------------------------------------------
     2C. LAYERED REAL-PHOTOGRAPHY CLIFFSIDE MOUNTAIN PANORAMAS + SONG MIST RIBBONS
         Placed directly inside the Stairway 2 & Act 3 cliff frustum for 1050M depth!
     -------------------------------------------------------------------------- */
  for (const vp of [
    {
      url: '/real_v7/official/dayue_taihe_cloudsea.jpg',
      pos: [-34.5, TERRACE3_Y + 5.8, -148.0],
      rotY: 0.62,
      w: 54.0,
      h: 28.0,
      op: 0.86
    },
    {
      url: '/real_v7/photos_extra/liuzr_wd_12.jpg',
      pos: [-36.0, TERRACE3_Y + 8.4, -178.0],
      rotY: 0.42,
      w: 56.0,
      h: 29.0,
      op: 0.80
    },
    {
      url: '/real_v7/official/dayue_taihe_cloudsea.jpg',
      pos: [32.0, TERRACE3_Y + 7.2, -178.0],
      rotY: -0.42,
      w: 52.0,
      h: 27.0,
      op: 0.76
    }
  ]) {
    const vMat = makePanoramicPhotoMat(loadPhotoTex(vp.url), {
      flipX: false,
      edgeSoftX: 0.26,
      edgeSoftY: 0.24,
      topAlphaSoft: 0.34,
      warmTint: [0.88, 0.94, 1.02],
      fogScale: 0.22,
      opacity: vp.op,
      depthWrite: false,
      skyKeyStrength: 0.72,
      skyKeyMinY: 0.54
    });
    const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vp.w, vp.h), vMat);
    vMesh.position.set(vp.pos[0], vp.pos[1], vp.pos[2]);
    vMesh.rotation.y = vp.rotY;
    vMesh.renderOrder = -2;
    root.add(vMesh);
  }

  // Real photographic transparent cloud puffs & seamless billowing cloud-sea (ZERO smoggy vnoise!)
  const puffTexs = (skyAssets.cloudPuffTexs && skyAssets.cloudPuffTexs.length >= 4)
    ? skyAssets.cloudPuffTexs
    : [1, 2, 3, 4].map((i) => loadPhotoTex(`/real_v7/skies/cloud_puff_${i}.webp`));
  const realCloudSeaTex = skyAssets.cloudSeaRealTex || (() => {
    const t = loadPhotoTex('/real_v7/skies/cloud_sea_real.webp');
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();

  function makeRealCloudPuffMat(tex, { baseOpacity = 0.54, warmDawn = 0.0, floorY = -999.0, clipRightX = 999.0, clipLeftX = -999.0 } = {}) {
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

  const cliffMistRibbons = [];
  for (const [mx, my, mz, mw, mh, rotY, texIdx, op, floorY, clipRightX, clipLeftX] of [
    [-21.5, TERRACE3_Y - 0.6, -122.0, 24.0, 9.2, 0.12, 0, 0.64, -999.0, -7.2, -999.0],
    [-24.5, TERRACE3_Y + 1.4, -138.0, 26.0, 10.6, 0.08, 2, 0.62, -999.0, -7.4, -999.0],
    [-22.5, TERRACE3_Y + 0.6, -154.0, 24.0, 9.6, -0.08, 1, 0.64, -999.0, -7.2, -999.0],
    [-17.5, TERRACE3_Y - 1.0, -112.0, 18.0, 6.8, 0.06, 3, 0.50, -999.0, -6.8, -999.0],
    [ 18.5, TERRACE3_Y + 4.8, -148.0, 22.0, 8.0, -0.14, 0, 0.46, -999.0, 999.0, 6.2],
    // Soft mountain mist framing the outer flanks of 一天门 (kept cleanly clear of the stone stairs!)
    [-14.2, TERRACE3_Y + 2.4, -165.8, 16.0, 6.8, 0.22, 2, 0.50, TERRACE3_Y + 0.05, -6.2, -999.0],
    [ 14.6, TERRACE3_Y + 2.8, -166.2, 16.0, 6.8, -0.22, 3, 0.48, TERRACE3_Y + 0.05, 999.0, 6.2],
    // Delicate low cloud-veil wisps embracing the outer wing-wall shoulders of 一天门 -> 二天门
    [-10.4, TERRACE3_Y + 2.05, -165.2, 10.5, 4.8, 0.18, 0, 0.44, TERRACE3_Y + 0.15, -5.6, -999.0],
    [ 10.6, TERRACE3_Y + 2.20, -165.4, 10.5, 4.8, -0.18, 1, 0.42, TERRACE3_Y + 0.15, 999.0, 5.6],
    [-12.2, TERRACE3_Y + 3.6,  -170.4, 13.0, 5.6, 0.14, 1, 0.46, TERRACE3_Y + 2.0, -5.4, -999.0],
    [ 12.6, TERRACE3_Y + 3.8,  -170.8, 13.0, 5.6, -0.14, 2, 0.44, TERRACE3_Y + 2.0, 999.0, 5.4]
  ]) {
    const mat = makeRealCloudPuffMat(puffTexs[texIdx % puffTexs.length], { baseOpacity: op, warmDawn: 0.14, floorY, clipRightX, clipLeftX });
    fogAwareMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.position.set(mx, my, mz);
    m.rotation.y = rotY;
    root.add(m);
    cliffMistRibbons.push({ mesh: m, mat, baseX: mx, baseOp: op, phase: mz * 0.11 });
  }

  // Deep valley TRUE 3D vertex-displaced cloud-sea drifting below the Nanyan 1050M cliff chasm!
  const nanyanCloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uNanyanMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        float env = 1.0 - smoothstep(0.45, 1.0, r);
        float w1 = sin(p.x * 0.085 + uTime * 0.26) * cos(p.y * 0.075 - uTime * 0.20);
        float w2 = sin((p.x + p.y) * 0.14 - uTime * 0.34) * 0.5;
        float disp = (w1 * 0.65 + w2 * 0.35) * 2.4 * env;
        p.z += disp; // plane rotated -PI/2 around X -> local +Z is world +Y!
        vWaveH = disp * 0.42;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uNanyanMix;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        vec2 uv1 = vW.xz * 0.015 + vec2(uTime * 0.005, -uTime * 0.003);
        vec2 uv2 = vW.xz * 0.028 - vec2(uTime * 0.003, uTime * 0.004);
        float lum = texture2D(uMap, uv1).r * 0.65 + texture2D(uMap, uv2).r * 0.35;
        float billows = clamp(smoothstep(0.28, 0.84, lum) + vWaveH * 0.26, 0.0, 1.0);
        vec3 col = mix(vec3(0.22, 0.34, 0.46), vec3(0.94, 0.96, 0.99), billows);
        float edge = 1.0 - smoothstep(0.45, 0.98, r);
        float a = edge * (0.36 + 0.56 * billows) * (0.25 + 0.75 * uNanyanMix);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const nanyanCloudSea = new THREE.Mesh(new THREE.PlaneGeometry(148, 148, 56, 56), nanyanCloudSeaMat);
  nanyanCloudSea.rotation.x = -Math.PI / 2;
  nanyanCloudSea.position.set(-28.0, TERRACE3_Y - 4.8, -142.0);
  root.add(nanyanCloudSea);

  /* ==========================================================================
     3. THREE-HEAVEN-GATES MINIMALIST MONOLITHIC PORTALS (一二三天门)
        + GROUNDED WATERFRONT THRESHOLD & WING-WALLS
        + 24-STEP CLOUD ASCENSION + FLOOR-DISSOLVED PARTING DAWN MIST
        (y = +9.2m -> +16.0m)
     ========================================================================== */
  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;
  const STEP3_COUNT = 24;
  const step3Run = (STAIR3_Z0 - STAIR3_Z1) / STEP3_COUNT;
  const step3Rise = (TERRACE4_Y - TERRACE3_Y) / STEP3_COUNT;

  /* --------------------------------------------------------------------------
     3A. GROUNDED WATERFRONT QUAY THRESHOLD + SYMMETRIC MING WING-WALLS (z = -162)
         Seamlessly bridges Terrace 3 left cliff parapet, mirror pool & right
         cinnabar gallery wall directly into 一天门 with ZERO floating voids!
     -------------------------------------------------------------------------- */
  // Continuous waterfront granite quay apron closing the gap across x = [-5.64 .. +6.44]
  const gateQuayDeck = new THREE.Mesh(new THREE.BoxGeometry(12.12, 0.30, 3.20), stoneMat);
  gateQuayDeck.position.set(0.40, TERRACE3_Y + 0.01, STAIR3_Z0 - 1.55);
  // Deep basalt cliff retaining wall beneath the threshold quay (anchors water reflection & cliff edge!)
  const gateQuayRetain = new THREE.Mesh(new THREE.BoxGeometry(12.24, 5.4, 3.30), nanyanBasaltMat);
  gateQuayRetain.position.set(0.40, TERRACE3_Y - 2.84, STAIR3_Z0 - 1.55);
  // Welcoming stone entry sill kissing the mirror pool cleanly right in front of Step 1
  const entryWaterSill = new THREE.Mesh(new THREE.BoxGeometry(6.32, 0.24, 0.62), stoneMat);
  entryWaterSill.position.set(0.0, TERRACE3_Y + 0.02, STAIR3_Z0 + 0.16);
  const entrySillGold = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.028, 0.04), gildedHairlineMat);
  entrySillGold.position.set(0.0, TERRACE3_Y + 0.145, STAIR3_Z0 + 0.45);
  root.add(gateQuayDeck, gateQuayRetain, entryWaterSill, entrySillGold);

  // Clean architectural end-piers terminating left parapet & right cinnabar wall at z = -162.0
  const leftCornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.04, 0.38), slateWallMat);
  leftCornerPost.position.set(-5.50, TERRACE3_Y + 0.54, STAIR3_Z0 - 0.06);
  const leftCornerCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), gildedHairlineMat);
  leftCornerCap.position.set(-5.50, TERRACE3_Y + 1.08, STAIR3_Z0 - 0.06);
  const rightWallStopPier = new THREE.Mesh(new THREE.BoxGeometry(0.84, 5.36, 0.34), slateWallMat);
  rightWallStopPier.position.set(6.08, TERRACE3_Y + 2.68, STAIR3_Z0 - 0.06);
  const rightWallStopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.38), gildedHairlineMat);
  rightWallStopTrim.position.set(6.08, TERRACE3_Y + 4.96, STAIR3_Z0 - 0.06);
  root.add(leftCornerPost, leftCornerCap, rightWallStopPier, rightWallStopTrim);

  // Symmetric two-tier stepped bluestone wing-walls (八字垂带翼墙) locking both flanks cleanly into 一天门 piers (span = 3.68, outer face = 4.02)
  for (const sd of [-1, 1]) {
    const outerSpanW = sd < 0 ? 0.86 : 0.94;
    const outerMidX = sd < 0 ? -5.23 : 5.27;
    // Crisp waterfront gilded hairline edge along left/right flanking stone terrace edges
    const quayEdgeW = sd < 0 ? 1.56 : 1.72;
    const quayEdgeX = sd < 0 ? -3.96 : 4.04;
    const quayEdgeGold = new THREE.Mesh(new THREE.BoxGeometry(quayEdgeW, 0.028, 0.04), gildedHairlineMat);
    quayEdgeGold.position.set(quayEdgeX, TERRACE3_Y + 0.168, STAIR3_Z0 + 0.03);
    root.add(quayEdgeGold);

    // Outer low slate wing-wall continuing the calm rhythm of the left cliff parapet
    const wingOuter = new THREE.Mesh(new THREE.BoxGeometry(outerSpanW, 0.92, 0.42), slateWallMat);
    wingOuter.position.set(outerMidX, TERRACE3_Y + 0.56, -163.96);
    const wingOuterCap = new THREE.Mesh(new THREE.BoxGeometry(outerSpanW + 0.08, 0.08, 0.50), nanyanBasaltMat);
    wingOuterCap.position.set(outerMidX, TERRACE3_Y + 1.05, -163.96);
    const wingOuterGold = new THREE.Mesh(new THREE.BoxGeometry(outerSpanW + 0.06, 0.032, 0.12), gildedHairlineMat);
    wingOuterGold.position.set(outerMidX, TERRACE3_Y + 1.105, -163.96);

    // Inner stepped stone shoulder pier rising cleanly to hug 一天门 basalt monolith outer face (x = ±4.02)
    const wingInner = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.66, 0.54), slateWallMat);
    wingInner.position.set(sd * 4.41, TERRACE3_Y + 0.92, -163.98);
    const wingInnerCinnabar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 1.10, 0.06), redWallMat);
    wingInnerCinnabar.position.set(sd * 4.41, TERRACE3_Y + 0.96, -163.69);
    const wingInnerEave = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.12, 0.68), glazedTileMat);
    wingInnerEave.position.set(sd * 4.41, TERRACE3_Y + 1.80, -163.98);
    const wingInnerGold = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.035, 0.62), gildedHairlineMat);
    wingInnerGold.position.set(sd * 4.41, TERRACE3_Y + 1.72, -163.98);

    // Low side-return curb cleanly clearing rightWallStopPier (x=5.66..6.50, z=-162.23) & wingOuter (z=-163.75)
    const curbLen = sd < 0 ? 1.56 : 1.48;
    const curbX = sd < 0 ? -5.50 : 5.52;
    const curbZ = -162.99;
    const sideReturnCurb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, curbLen), slateWallMat);
    sideReturnCurb.position.set(curbX, TERRACE3_Y + 0.42, curbZ);
    const sideReturnGold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, curbLen), gildedHairlineMat);
    sideReturnGold.position.set(curbX, TERRACE3_Y + 0.72, curbZ);

    root.add(
      wingOuter, wingOuterCap, wingOuterGold,
      wingInner, wingInnerCinnabar, wingInnerEave, wingInnerGold,
      sideReturnCurb, sideReturnGold
    );

    // Quiet warm architectural bollard lantern framing the mirror reflection at 一天门 threshold
    buildMinimalLantern(sd * 4.38, TERRACE3_Y + 0.16, -162.65, 0.76, true);
  }

  /* --------------------------------------------------------------------------
     3B. 24-STEP CLOUD ASCENSION + SOLID SCULPTED STONE CHEEK-WALLS (御道石垂带)
     -------------------------------------------------------------------------- */
  for (let i = 0; i < STEP3_COUNT; i++) {
    const yTop = TERRACE3_Y + (i + 1) * step3Rise;
    const zMid = STAIR3_Z0 - (i + 0.5) * step3Run;
    const stepH = step3Rise + 0.50;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(5.52, stepH, step3Run + 0.07), stoneMat);
    stepMesh.position.set(0, yTop - stepH * 0.5, zMid);
    root.add(stepMesh);

    if (i % 4 === 0 || i === STEP3_COUNT - 1) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(5.44, 0.025, 0.035), gildedHairlineMat);
      riser.position.set(0, yTop + 0.008, zMid + step3Run * 0.48);
      root.add(riser);
    }
  }

  // Solid sculpted stone cheek-walls (垂带石栏) with inlaid bronze cap hairline — ZERO floating wires or protruding ends!
  const s3Len = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMid = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMid = (STAIR3_Z0 + STAIR3_Z1) * 0.5;

  // Sloped basalt masonry spine tucked cleanly beneath the staircase so zero daylight leaks under steps
  const stairSpineGroup = new THREE.Group();
  stairSpineGroup.position.set(0, s3YMid - 0.88, s3ZMid);
  stairSpineGroup.rotation.x = s3Ang;
  const stairSpine = new THREE.Mesh(new THREE.BoxGeometry(5.86, 1.55, s3Len - 0.10), nanyanBasaltMat);
  stairSpineGroup.add(stairSpine);
  root.add(stairSpineGroup);

  for (const sd of [-1, 1]) {
    const cheekGrp = new THREE.Group();
    cheekGrp.position.set(sd * 2.92, s3YMid + 0.04, s3ZMid);
    cheekGrp.rotation.x = s3Ang;

    // Exact +s3Ang tilt-compensated local Z offsets so BOTH South (startNewel) & North (endNewel) dock solidly inside piers (0.0cm air gap!)
    const cheekBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.12, s3Len - 0.08), slateWallMat);
    cheekBody.position.set(0, 0, -0.06);
    const cheekCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, s3Len - 0.16), nanyanBasaltMat);
    cheekCap.position.set(0, 0.58, -0.175);
    const cheekGold = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, s3Len - 0.16), gildedHairlineMat);
    cheekGold.position.set(0, 0.63, -0.195);
    cheekGrp.add(cheekBody, cheekCap, cheekGold);
    root.add(cheekGrp);

    // Grounded start newel pier at mirror water threshold (z = -161.96)
    const startNewel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.96, 0.48), slateWallMat);
    startNewel.position.set(sd * 2.92, TERRACE3_Y + 0.50, STAIR3_Z0 + 0.04);
    const startNewelBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.58), nanyanBasaltMat);
    startNewelBase.position.set(sd * 2.92, TERRACE3_Y + 0.12, STAIR3_Z0 + 0.04);
    const startNewelCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.54), nanyanBasaltMat);
    startNewelCap.position.set(sd * 2.92, TERRACE3_Y + 1.00, STAIR3_Z0 + 0.04);
    const startNewelGold = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.032, 0.56), gildedHairlineMat);
    startNewelGold.position.set(sd * 2.92, TERRACE3_Y + 0.94, STAIR3_Z0 + 0.04);

    // Matching terminal newel pier cleanly docking the stairs into the 1612M summit entry (z = -183.96)
    const endNewel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.88, 0.48), slateWallMat);
    endNewel.position.set(sd * 2.92, TERRACE4_Y + 0.44, STAIR3_Z1 - 0.04);
    const endNewelCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.54), nanyanBasaltMat);
    endNewelCap.position.set(sd * 2.92, TERRACE4_Y + 0.90, STAIR3_Z1 - 0.04);
    const endNewelGold = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.032, 0.56), gildedHairlineMat);
    endNewelGold.position.set(sd * 2.92, TERRACE4_Y + 0.84, STAIR3_Z1 - 0.04);

    root.add(
      startNewel, startNewelBase, startNewelCap, startNewelGold,
      endNewel, endNewelCap, endNewelGold
    );
  }

  /* --------------------------------------------------------------------------
     3C. ULTRA-CLEAN MONOLITHIC HEAVEN GATES WITH GROUNDED STONE PEDESTALS
         (一二三天门 — every pier anchors into solid bluestone bases below!)
     -------------------------------------------------------------------------- */
  const heavenGateStoneMat = basaltWallMat || new THREE.MeshStandardMaterial({
    color: 0x45525f,
    roughness: 0.68,
    metalness: 0.08
  });
  function buildMinimalHeavenGate(zPos, yBase, title, subTitle) {
    const g = new THREE.Group();
    g.position.set(0, yBase, zPos);

    const span = 3.68;
    const pierH = 4.85;
    const deepFloorY = TERRACE3_Y - 3.6;
    const subPierH = Math.max(1.2, (yBase - 0.42) - deepFloorY);

    for (const sd of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, pierH, 0.78), heavenGateStoneMat);
      pier.position.set(sd * span, pierH * 0.5, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      const cinnabarStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, pierH - 0.45, 0.24), redWallMat);
      cinnabarStrip.position.set(sd * (span - 0.34), pierH * 0.5, 0);

      // Sculpted Ming stone plinth collar + gilded necking band cleanly fitted inside pier silhouette (no abrupt edge behind stair cheek wall!)
      const plinthCollar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.86), slateWallMat);
      plinthCollar.position.set(sd * span, 0.06, 0);
      const plinthGold = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.036, 0.84), gildedHairlineMat);
      plinthGold.position.set(sd * span, 0.155, 0);
      const plinthBlock = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.54, 1.08), nanyanBasaltMat);
      plinthBlock.position.set(sd * span, -0.26, 0);
      const subPier = new THREE.Mesh(new THREE.BoxGeometry(0.90, subPierH, 1.00), nanyanBasaltMat);
      subPier.position.set(sd * span, -0.48 - subPierH * 0.5, 0);

      g.add(pier, cinnabarStrip, plinthCollar, plinthGold, plinthBlock, subPier);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.15, 0.68, 0.88), heavenGateStoneMat);
    lintel.position.set(0, pierH + 0.24, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    const goldLine = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.24, 0.05, 0.94), gildedHairlineMat);
    goldLine.position.set(0, pierH - 0.11, 0);
    g.add(lintel, goldLine);

    if (typeof addCurvedArchRoof === 'function') {
      addCurvedArchRoof(g, {
        width: span * 2 + 2.35,
        halfSpanZ: 0.96,
        rise: 0.64,
        yBase: pierH + 0.62,
        zCenter: 0,
        castShadow: true
      });
    } else {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.56, 0.16, 1.08), glazedTileMat);
      crown.position.set(0, pierH + 0.65, 0);
      g.add(crown);
    }

    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.68, 0.06),
      makePlaqueMaterial(title, subTitle)
    );
    plaque.position.set(0, pierH + 0.24, 0.47);
    g.add(plaque);

    root.add(g);
    return g;
  }

  // Authentic Wudang Three Heaven Gates elevation sequence (一天门 1334M -> 二天门 1400M -> 三天门 1440M -> 太和宫 1560M -> 金顶 1612M!)
  buildMinimalHeavenGate(-164.0, TERRACE3_Y + 0.62, '一 天 门', '1334M · 越朝天宫');
  buildMinimalHeavenGate(-172.0, TERRACE3_Y + 3.08, '二 天 门', '1400M · 破雾见松');
  buildMinimalHeavenGate(-180.0, TERRACE3_Y + 5.56, '三 天 门', '1440M · 直指太和');

  // Slender sculpted multi-tier Wudang karst mountain spires strictly OUTSIDE Stairway 3 cheek-walls (min |x| >= 4.05m -> ZERO clipping & ZERO blocky drums!)
  for (const sd of [-1, 1]) {
    addSculptedKarstCrag(root, { cx: sd * 6.08, cz: -165.0, rx: 1.72, rz: 2.15, yTop: TERRACE3_Y - 0.35, yBot: 1.8, segs: 26, tiers: 10, seed: 71.1 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.15 });
    addSculptedKarstCrag(root, { cx: sd * 7.85, cz: -166.4, rx: 1.65, rz: 2.25, yTop: TERRACE3_Y - 1.55, yBot: 1.4, segs: 24, tiers: 9, seed: 73.2 + sd * 4, taperPow: 0.92, rectPow: 1.50, skewX: sd * 1.45 });
    addSculptedKarstCrag(root, { cx: sd * 6.24, cz: -172.4, rx: 1.82, rz: 2.55, yTop: TERRACE3_Y + 2.02, yBot: 3.0, segs: 26, tiers: 10, seed: 75.4 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.30 });
    addSculptedKarstCrag(root, { cx: sd * 8.15, cz: -173.8, rx: 1.75, rz: 2.40, yTop: TERRACE3_Y + 0.75, yBot: 2.4, segs: 24, tiers: 9, seed: 77.6 + sd * 4, taperPow: 0.92, rectPow: 1.50, skewX: sd * 1.55 });
    addSculptedKarstCrag(root, { cx: sd * 6.42, cz: -180.2, rx: 1.88, rz: 2.75, yTop: TERRACE3_Y + 4.45, yBot: 4.6, segs: 26, tiers: 10, seed: 79.8 + sd * 3, taperPow: 0.88, rectPow: 1.55, skewX: sd * 1.40 });
  }

  // Real Photographic Parting Sunlit Cloud-Sea Veils around Three-Heaven-Gates
  // Envelops the distant Golden Summit (both central portal AND outer flanks) in billowing clouds, then parts gracefully!
  function makePartingMistMat(tex, floorY = TERRACE3_Y + 2.0, {
    baseDensity = 0.68,
    warmGlow = 0.48,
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
        uOpen: { value: 0.0 },
        uDensity: { value: baseDensity },
        uFloorY: { value: floorY },
        uWarmGlow: { value: warmGlow },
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
        uniform float uOpen;
        uniform float uDensity;
        uniform float uFloorY;
        uniform float uWarmGlow;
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
          float nearFade = smoothstep(2.2, 8.8, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.56);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          // Dissolve gently above stone treads (central veils) or softly outside stair cheek-walls (flanking cloud banks)
          float stairClear = uFloorY > -500.0 ? smoothstep(uFloorY - 0.08, uFloorY + 1.65, vW.y) : 1.0;
          float corrClear = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.2, uClipRightX, vW.x)) : 1.0)
                          * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.2, vW.x) : 1.0);
          float topSun = smoothstep(0.14, 0.90, vUv.y);
          // Luminous backlit mountain-sea clouds warming toward golden dawn as veil parts
          vec3 belly = vec3(0.62, 0.69, 0.76);
          vec3 goldRim = mix(vec3(1.04, 1.00, 0.94), vec3(1.10, 0.94, 0.72), clamp(uWarmGlow + 0.36 * uOpen, 0.0, 1.0));
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.90)) * mix(belly, goldRim, 0.38 + 0.62 * topSun);
          float alpha = s.a * uDensity * (1.0 - uOpen * 0.88) * nearFade * faceFade * uvEdge * stairClear * corrClear;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  // Golden Dawn Beams pouring softly through the Three Heaven Gates
  // Analytical stair-slope dissolution + camera nearFade -> ZERO hard Z-buffer cut lines across treads or piers!
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.42 },
      uStairZ0: { value: STAIR3_Z0 },
      uStairZ1: { value: STAIR3_Z1 },
      uTerrace3Y: { value: TERRACE3_Y },
      uTerrace4Y: { value: TERRACE4_Y }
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
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStairZ0;
      uniform float uStairZ1;
      uniform float uTerrace3Y;
      uniform float uTerrace4Y;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        float h = sin(vUv.x * 3.14159);
        float v = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float sh = 0.74 + 0.26 * sin(vUv.x * 10.0 + uTime * 0.45);
        float stairT = clamp((uStairZ0 - vW.z) / max(uStairZ0 - uStairZ1, 0.001), 0.0, 1.0);
        float stairY = mix(uTerrace3Y, uTerrace4Y, stairT);
        float stairClear = smoothstep(stairY + 0.45, stairY + 3.0, vW.y);
        float nearFade = smoothstep(2.4, 8.5, length(cameraPosition - vW));
        gl_FragColor = vec4(1.0, 0.88, 0.64, h * h * v * sh * stairClear * nearFade * uIntensity * 0.24);
      }
    `
  });
  // Positioned cleanly in the clear bays BETWEEN gate piers (zero pier clipping!)
  for (const [gx, gy, gz, rotZ] of [
    [-0.9, TERRACE3_Y + 7.4, -175.8, -0.22],
    [ 1.0, TERRACE3_Y + 8.6, -182.2,  0.20],
    [ 0.0, TERRACE4_Y + 4.4, -186.2, -0.12]
  ]) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 11.2), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.14, 0, rotZ);
    root.add(ray);
  }

  const gateMistCurtains = [];
  // Multi-layer Three-Heaven-Gates Cloud-Sea Veil: shrouds BOTH the central portal AND the wide left/right summit flanks
  // so the Golden Summit rim & hall rest organically inside a rolling sea of clouds until you pierce 三天门!
  const gateVeilSpecs = [
    // Tier 1 (behind 二天门): soft overlapping sunlit cloud banks hugging upper gate aperture + wide flank billows
    { cz: -173.8, cy: TERRACE3_Y + 5.7, cw: 15.2, ch: 7.4, texIdx: 0, baseX: -2.45, side: -1, spread: 6.4, lift: 0.8, density: 0.74, warm: 0.28 },
    { cz: -174.1, cy: TERRACE3_Y + 5.9, cw: 15.2, ch: 7.4, texIdx: 1, baseX:  2.45, side:  1, spread: 6.4, lift: 0.8, density: 0.74, warm: 0.28 },
    // Wide flanking cloud banks outside Stairway 3 cheek-walls (|x| > 3.1m) completely shrouding summit rim & karst underside!
    { cz: -174.4, cy: TERRACE3_Y + 4.2, cw: 24.0, ch: 11.2, texIdx: 2, baseX: -12.2, side: -1, spread: 6.5, lift: -1.6, density: 0.92, warm: 0.30, flank: true },
    { cz: -174.7, cy: TERRACE3_Y + 4.3, cw: 24.0, ch: 11.2, texIdx: 3, baseX:  12.2, side:  1, spread: 6.5, lift: -1.6, density: 0.92, warm: 0.30, flank: true },
    // Tier 2 (二天门 -> 三天门): deep billowing cloud veil + high central crown cloud + second flank cloud shelf
    { cz: -178.2, cy: TERRACE3_Y + 7.2, cw: 16.5, ch: 8.4, texIdx: 2, baseX: -2.15, side: -1, spread: 7.2, lift: 1.1, density: 0.82, warm: 0.42 },
    { cz: -178.6, cy: TERRACE3_Y + 7.4, cw: 16.5, ch: 8.4, texIdx: 3, baseX:  2.15, side:  1, spread: 7.2, lift: 1.1, density: 0.82, warm: 0.42 },
    { cz: -179.0, cy: TERRACE3_Y + 8.9, cw: 17.5, ch: 7.0, texIdx: 0, baseX:  0.00, side:  0, spread: 0.0, lift: 4.8, density: 0.76, warm: 0.50 },
    { cz: -179.2, cy: TERRACE4_Y - 1.2, cw: 28.0, ch: 12.0, texIdx: 1, baseX: -13.8, side: -1, spread: 7.8, lift: -2.2, density: 0.94, warm: 0.46, flank: true },
    { cz: -179.5, cy: TERRACE4_Y - 1.1, cw: 28.0, ch: 12.0, texIdx: 0, baseX:  13.8, side:  1, spread: 7.8, lift: -2.2, density: 0.94, warm: 0.46, flank: true },
    // Tier 3 (三天门 -> 金顶入口): final radiant dawn cloud barrier that parts wide to reveal Tianzhu Golden Hall!
    { cz: -182.4, cy: TERRACE4_Y + 2.5, cw: 18.0, ch: 9.0, texIdx: 1, baseX: -2.35, side: -1, spread: 8.0, lift: 1.2, density: 0.86, warm: 0.58 },
    { cz: -182.8, cy: TERRACE4_Y + 2.7, cw: 18.0, ch: 9.0, texIdx: 2, baseX:  2.35, side:  1, spread: 8.0, lift: 1.2, density: 0.86, warm: 0.58 },
    { cz: -183.4, cy: TERRACE4_Y + 4.4, cw: 19.0, ch: 7.4, texIdx: 3, baseX:  0.00, side:  0, spread: 0.0, lift: 5.4, density: 0.78, warm: 0.66 },
    { cz: -183.8, cy: TERRACE4_Y - 0.5, cw: 28.0, ch: 11.5, texIdx: 3, baseX: -14.6, side: -1, spread: 8.2, lift: -2.4, density: 0.90, warm: 0.60, flank: true },
    { cz: -184.1, cy: TERRACE4_Y - 0.4, cw: 28.0, ch: 11.5, texIdx: 2, baseX:  14.6, side:  1, spread: 8.2, lift: -2.4, density: 0.90, warm: 0.60, flank: true },
    // Tier 4 (金顶边缘云带): soft outer cloud flanks docking smoothly into summitCloudRing
    { cz: -187.2, cy: TERRACE4_Y + 1.8, cw: 20.5, ch: 8.8, texIdx: 0, baseX: -7.80, side: -1, spread: 6.2, lift: -0.8, density: 0.70, warm: 0.74, flank: true },
    { cz: -187.5, cy: TERRACE4_Y + 1.9, cw: 20.5, ch: 8.8, texIdx: 2, baseX:  7.80, side:  1, spread: 6.2, lift: -0.8, density: 0.70, warm: 0.74, flank: true }
  ];
  for (const vs of gateVeilSpecs) {
    const stairT = THREE.MathUtils.clamp((STAIR3_Z0 - vs.cz) / (STAIR3_Z0 - STAIR3_Z1), 0, 1);
    const stairFloorY = vs.flank
      ? -999.0
      : (vs.cz < STAIR3_Z1 ? (TERRACE4_Y - 0.6) : (TERRACE3_Y + stairT * (TERRACE4_Y - TERRACE3_Y)));
    const mMat = makePartingMistMat(puffTexs[vs.texIdx % puffTexs.length], stairFloorY, {
      baseDensity: vs.density,
      warmGlow: vs.warm,
      clipRightX: vs.flank && vs.side < 0 ? -3.15 : 999.0,
      clipLeftX: vs.flank && vs.side > 0 ? 3.15 : -999.0
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(vs.cw, vs.ch), mMat);
    mesh.position.set(vs.baseX, vs.cy, vs.cz);
    mesh.renderOrder = 3;
    root.add(mesh);
    gateMistCurtains.push({
      mesh, mat: mMat, z: vs.cz, baseX: vs.baseX, baseY: vs.cy,
      side: vs.side, spread: vs.spread, lift: vs.lift, baseDensity: vs.density
    });
  }

  /* ==========================================================================
     4. ACT 4: TIANZHU GOLDEN SUMMIT 360° CURVED PANORAMIC SANCTUARY (1612M)
        Clean Minimalist Circular Sky-Mirror + 3-Panel 136° Curved Real-Photo
        Sanctuary Arc (`jindian_2025_b` + `sunrise_wudang` + `sunset_wudang_a`)
     ========================================================================== */
  const SUMMIT_CENTER_Z = -206.2;
  const RIM_RADIUS = 22.0;

  // Minimalist Circular Stone Sanctuary Rim (leaves 360° horizon completely open; gated behind Three Gates!)
  const summitRimGroup = new THREE.Group();
  summitRimGroup.name = 'SummitCircularRim';
  summitRimGroup.visible = false;
  root.add(summitRimGroup);

  const rimSegs = 40;
  const rimAngles = [];
  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / rimSegs) * Math.PI * 2;
    const a1 = ((i + 1) / rimSegs) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;
    // Leave clean 7.6m entry opening on south side (+Z) connecting from Three-Heaven-Gates steps
    if (Math.cos(aMid) > 0.945 && Math.abs(Math.sin(aMid)) < 0.24) continue;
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

  // Ceremonial Flared Summit Entry Wings seamlessly connecting Stairway 3 top newels (±2.92, z=-184.0)
  // smoothly northward (-Z) into the circular Golden Summit rim (±6.80, z=-185.28) + solid deck infill sealing 51cm voids!
  const summitEntryApron = new THREE.Mesh(new THREE.BoxGeometry(6.32, 0.24, 0.92), stoneMat);
  summitEntryApron.position.set(0.0, TERRACE4_Y - 0.105, STAIR3_Z1 - 0.42);
  const summitEntryGold = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.028, 0.04), gildedHairlineMat);
  summitEntryGold.position.set(0.0, TERRACE4_Y + 0.022, STAIR3_Z1 - 0.87);
  summitRimGroup.add(summitEntryApron, summitEntryGold);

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

    // Solid bluestone triangular deck slab starting strictly outside summitEntryApron (|x| >= 3.16) & curved along RIM_RADIUS (ZERO Z-fighting or pool intrusion!)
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

    const sWing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, wingLen), slateWallMat);
    sWing.position.set(wingMidX, TERRACE4_Y + 0.27, wingMidZ);
    sWing.rotation.y = wingRotY;
    const sWingSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, wingLen + 0.04), nanyanBasaltMat);
    sWingSkirt.position.set(wingMidX, TERRACE4_Y - 0.38, wingMidZ);
    sWingSkirt.rotation.y = wingRotY;
    const sWingGold = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.036, wingLen), gildedHairlineMat);
    sWingGold.position.set(wingMidX, TERRACE4_Y + 0.58, wingMidZ);
    sWingGold.rotation.y = wingRotY;

    // Corner terminal post cleanly anchoring where the flared entry wing meets the circular rim
    const cornerPier = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.84, 0.52), slateWallMat);
    cornerPier.position.set(x1, TERRACE4_Y + 0.40, z1);
    const cornerPierCap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.58), nanyanBasaltMat);
    cornerPierCap.position.set(x1, TERRACE4_Y + 0.84, z1);
    const cornerPierGold = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.032, 0.60), gildedHairlineMat);
    cornerPierGold.position.set(x1, TERRACE4_Y + 0.79, z1);

    summitRimGroup.add(sWing, sWingSkirt, sWingGold, cornerPier, cornerPierCap, cornerPierGold);
  }

  // Sculpted Tianzhu Peak Rocky Cliff Massif cradling Terrace 4's circular summit rim (tucked cleanly inside rim & dissolving into clouds!)
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    // Skip southern stair entry wedge (|angle| < 32 deg around +Z) so summit cliff rock NEVER protrudes beside Stairway 3!
    if (Math.cos(a) > 0.82 && Math.abs(Math.sin(a)) < 0.56) continue;
    const isNearEntry = Math.cos(a) > 0.45;
    const radSpan = isNearEntry ? 3.1 : 4.2;
    const px = Math.sin(a) * (RIM_RADIUS - 2.2);
    const pz = SUMMIT_CENTER_Z + Math.cos(a) * (RIM_RADIUS - 2.2);
    addSculptedKarstCrag(summitRimGroup, {
      cx: px, cz: pz, rx: radSpan, rz: radSpan,
      yTop: TERRACE4_Y - 0.82, yBot: TERRACE4_Y - 8.6,
      segs: 24, tiers: 10, seed: 90.0 + k * 2.3, taperPow: 1.24, rectPow: 1.65
    });
  }

  // Subtle low architectural bollard lanterns spacing gently around the southern rim
  for (const deg of [45, 135, 225, 315]) {
    const rad = (deg * Math.PI) / 180;
    const lan = buildMinimalLantern(
      Math.sin(rad) * (RIM_RADIUS - 0.55),
      TERRACE4_Y + 0.04,
      SUMMIT_CENTER_Z + Math.cos(rad) * (RIM_RADIUS - 0.55),
      0.85,
      true
    );
    summitRimGroup.add(lan);
  }

  // TRUE 360° 3D Vertex-Displaced Swirling Golden-Dawn Cloud-Sea (96x96 sculpted billowing cloud swells!)
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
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

        // Directional golden dawn sun scattering across the 3D displaced cloud ridges!
        vec3 sunDir = normalize(vec3(-0.22, 0.44, -0.87));
        float sunFace = clamp(dot(normalize(vBillowN), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sunAngle = clamp((-centered.y + 0.58) * 0.72, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.20, 0.30, 0.42), vec3(0.32, 0.23, 0.22), uSummitMix);
        vec3 pillowCol = mix(vec3(0.88, 0.92, 0.96), vec3(1.02, 0.88, 0.66), uSummitMix);
        vec3 col = mix(troughCol, pillowCol, clamp(billows * (0.72 + 0.42 * sunFace), 0.0, 1.0));
        // Radiant sunlit golden rim grazing the 3D wave crests toward dawn (-Z)
        col += vec3(0.34, 0.19, 0.06) * sunAngle * billows * sunFace * uSummitMix;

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
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 96, 96), cloudSeaMat);
  cloudSeaMesh.rotation.x = -Math.PI / 2;
  cloudSeaMesh.position.set(0, TERRACE4_Y - 3.6, SUMMIT_CENTER_Z);
  root.add(cloudSeaMesh);

  // Subtle ring of 6 backlit real cloud billows floating gently just below the 1612m summit rim
  const summitCloudRing = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.42;
    const rad = RIM_RADIUS + 11.5;
    const mat = makeRealCloudPuffMat(puffTexs[i % puffTexs.length], { baseOpacity: 0.56, warmDawn: 0.85 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(28.0, 10.5), mat);
    mesh.position.set(Math.sin(ang) * rad, TERRACE4_Y - 1.2 + (i % 2) * 1.4, SUMMIT_CENTER_Z + Math.cos(ang) * rad);
    mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
    root.add(mesh);
    summitCloudRing.push({ mesh, mat, baseAng: ang, rad });
  }

  // Restrained Song-Gilded Low-Horizon Dawn Atmospheric Scatter (replaces harsh overexposed white bullseye!)
  const dawnHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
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
        vec3 col = mix(vec3(0.94, 0.68, 0.34), vec3(1.00, 0.86, 0.58), exp(-r2 * 5.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.34));
      }
    `
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(66, 26), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 8.6, -254.0);
  root.add(dawnHalo);

  /* --------------------------------------------------------------------------
     4B. 360° OUTER SONG-DYNASTY GOLDEN HORIZON + SEAMLESS 154° CURVED WUDANG
         GOLDEN SUMMIT SANCTUARY + CELESTIAL TAIJI SKY-CANOPY (天镜太极光穹)!
     -------------------------------------------------------------------------- */
  // Outer 360° Continuous Song-Dynasty Panoramic Mountain Horizon (《千里江山图》 Public Domain)
  const outerScrollTex = loadPhotoTex('/real_v3/rotunda_ancient_scroll_360.jpg');
  outerScrollTex.wrapS = THREE.RepeatWrapping;
  const outerScrollMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: outerScrollTex },
      uFogColor: { value: baseFogColor.clone() },
      uSummitMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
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
  const outerHorizonRing = new THREE.Mesh(new THREE.CylinderGeometry(54.0, 54.0, 22.0, 72, 1, true), outerScrollMat);
  outerHorizonRing.position.set(0, TERRACE4_Y + 6.8, SUMMIT_CENTER_Z);
  root.add(outerHorizonRing);

  // Celestial Overhead Rotating Golden Taiji & Bagua Astronomical Light-Halo (reflects down into sky-mirror!)
  const taijiCanopyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        // Slow celestial rotation
        float rot = uTime * 0.09;
        float ca = cos(rot), sa = sin(rot);
        vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        // Delicate astronomical rings & 8-direction Bagua compass ticks
        float ringOuter = exp(-pow((r - 0.78) * 42.0, 2.0)) * 0.65;
        float ringInner = exp(-pow((r - 0.52) * 38.0, 2.0)) * 0.55;
        float ringCore  = exp(-pow((r - 0.26) * 34.0, 2.0)) * 0.35;
        float sector8 = smoothstep(0.92, 0.99, abs(cos((ang - rot) * 4.0))) * smoothstep(0.54, 0.58, r) * (1.0 - smoothstep(0.74, 0.78, r));

        // Ethereal Yin-Yang S-curve light filament inside r < 0.52
        float sCurveX = sin(clamp(pr.y / 0.52, -1.0, 1.0) * 3.14159) * 0.19;
        float sDist = abs(pr.x - sCurveX);
        float taijiArc = exp(-pow(sDist * 26.0, 2.0)) * (1.0 - smoothstep(0.46, 0.53, r)) * 0.52;
        float eyeA = exp(-pow(length(pr - vec2(0.0, 0.25)) * 20.0, 2.0)) * 0.58;
        float eyeB = exp(-pow(length(pr - vec2(0.0, -0.25)) * 20.0, 2.0)) * 0.35;

        float haloGlow = exp(-r * r * 3.2) * 0.16;
        float intensity = (ringOuter + ringInner + ringCore + sector8 * 0.38 + taijiArc + eyeA + eyeB + haloGlow)
                        * (1.0 - smoothstep(0.84, 1.0, r)) * (smoothstep(0.20, 0.82, uSummitMix) * 0.72);
        vec3 col = mix(vec3(0.88, 0.72, 0.42), vec3(0.96, 0.86, 0.66), clamp(ringOuter + taijiArc, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * 0.30, 0.0, 0.20));
      }
    `
  });
  const taijiCanopy = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), taijiCanopyMat);
  taijiCanopy.rotation.x = Math.PI / 2;
  taijiCanopy.position.set(0, TERRACE4_Y + 16.5, SUMMIT_CENTER_Z - 3.5);
  root.add(taijiCanopy);

  const ARC_R = 20.6;
  // Positioned cleanly inside the 22.0m circular Golden Summit rim (SUMMIT_CENTER_Z - ARC_R = -226.8)
  const goldenHallGroup = new THREE.Group();
  goldenHallGroup.name = 'TianzhuGoldenHall';
  goldenHallGroup.position.set(0, TERRACE4_Y, SUMMIT_CENTER_Z - ARC_R);
  root.add(goldenHallGroup);

  const sanctuaryArcRoot = new THREE.Group();
  sanctuaryArcRoot.position.set(0, 0, ARC_R);
  goldenHallGroup.add(sanctuaryArcRoot);

  function addCurvedPanoramicPanel({
    texUrl,
    centerTheta,
    arcRad,
    height,
    yCenter,
    radiusOffset = 0,
    edgeSoftX = 0.18,
    edgeSoftY = 0.05,
    topAlphaSoft = 0.26,
    warmTint = [1.05, 1.00, 0.92],
    skyKeyStrength = 0.0,
    skyKeyMinY = 0.48,
    dawnGrade = 0.0,
    shadowLift = 0.0,
    cloudVeilNear = 0.0,
    cloudVeilFar = 0.0,
    cloudVeilFade = 0.0,
    fogScale = 0.24,
    renderOrder = 2,
    clickableKind = null,
    hitHeight = null,
    hitYCenter = null
  }) {
    const tex = loadPhotoTex(texUrl);
    const mat = makePanoramicPhotoMat(tex, {
      flipX: true,
      edgeSoftX,
      edgeSoftY,
      topAlphaSoft,
      warmTint,
      fogScale,
      opacity: 0.98,
      depthWrite: false,
      skyKeyStrength,
      skyKeyMinY,
      dawnGrade,
      shadowLift,
      cloudVeilNear,
      cloudVeilFar,
      cloudVeilFade
    });

    const rUse = ARC_R + radiusOffset;
    const thetaStart = centerTheta - arcRad * 0.5;
    const geo = new THREE.CylinderGeometry(rUse, rUse, height, 48, 1, true, thetaStart, arcRad);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yCenter;
    mesh.renderOrder = renderOrder;
    sanctuaryArcRoot.add(mesh);

    if (clickableKind) {
      const hUse = typeof hitHeight === 'number' ? hitHeight : height;
      const yUse = typeof hitYCenter === 'number' ? hitYCenter : yCenter;
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rUse - 0.10, rUse - 0.10, hUse, 20, 1, true, thetaStart, arcRad),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hitMesh.position.y = yUse;
      hitMesh.userData = { kind: clickableKind };
      sanctuaryArcRoot.add(hitMesh);
      interactables.push(hitMesh);
    }

    return { mesh, mat };
  }

  // Left & Right Overlapping Dawn Mountain Wings (veiled smoothly in summit clouds until approached!)
  const leftWingPanel = addCurvedPanoramicPanel({
    texUrl: '/real_v7/photos/sunrise_wudang.jpg',
    centerTheta: Math.PI + 0.68,
    arcRad: 1.02,
    height: 8.6,
    yCenter: 4.35,
    radiusOffset: 0.35,
    edgeSoftX: 0.34,
    edgeSoftY: 0.11,
    topAlphaSoft: 0.38,
    warmTint: [1.08, 0.97, 0.85],
    skyKeyStrength: 0.38,
    skyKeyMinY: 0.56,
    shadowLift: 0.28,
    cloudVeilNear: 34.0,
    cloudVeilFar: 68.0,
    cloudVeilFade: 0.82,
    fogScale: 0.34,
    renderOrder: 1
  });

  const rightWingPanel = addCurvedPanoramicPanel({
    texUrl: '/real_v7/photos/sunset_wudang_a.jpg',
    centerTheta: Math.PI - 0.68,
    arcRad: 1.02,
    height: 8.6,
    yCenter: 4.35,
    radiusOffset: 0.35,
    edgeSoftX: 0.34,
    edgeSoftY: 0.11,
    topAlphaSoft: 0.38,
    warmTint: [1.08, 0.97, 0.85],
    skyKeyStrength: 0.38,
    skyKeyMinY: 0.56,
    shadowLift: 0.28,
    cloudVeilNear: 34.0,
    cloudVeilFar: 68.0,
    cloudVeilFade: 0.82,
    fogScale: 0.34,
    renderOrder: 1
  });

  // Center Hero Curved Panoramic Canvas: 4K 2025 Real Ming Copper-Gilded Golden Hall
  // Naturally shrouded in Three-Heaven-Gates mountain mist at >34m, then unveiled smoothly as you pierce the clouds!
  const centerHeroPanel = addCurvedPanoramicPanel({
    texUrl: '/gallery_real/jindian_2025_b.jpg',
    centerTheta: Math.PI,
    arcRad: 0.86,
    height: 9.0,
    yCenter: 4.55,
    radiusOffset: 0.0,
    edgeSoftX: 0.28,
    edgeSoftY: 0.07,
    topAlphaSoft: 0.32,
    warmTint: [1.05, 0.93, 0.78],
    skyKeyStrength: 0.92,
    skyKeyMinY: 0.44,
    dawnGrade: 0.74,
    cloudVeilNear: 34.0,
    cloudVeilFar: 68.0,
    cloudVeilFade: 0.78,
    fogScale: 0.26,
    renderOrder: 2,
    clickableKind: 'golden_hall',
    hitHeight: 4.8,
    hitYCenter: 2.45
  });
  const summitPanels = [leftWingPanel, rightWingPanel, centerHeroPanel];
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
        gl_FragColor = vec4(1.0, 0.90, 0.66, disc * vAlpha * (smoothstep(0.16, 0.78, uSummitMix) * 0.72));
      }
    `
  });
  const summitMotes = new THREE.Points(moteGeo, moteMat);
  root.add(summitMotes);

  // ==========================================================================
  // 4B. AUSPICIOUS SONG-INK CLOUD CRANES (金顶瑞鹤 · 凌云盘旋)
  //     7 sculptural Xuan-white & pine-ink red-crowned cranes gliding serenely
  //     in front of the 136° Golden Summit Sanctuary, with dual-hinge vertex-shader
  //     wingbeats, thermal soaring cadence, and natural mirror-water reflections!
  // ==========================================================================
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

        // Classic red-crowned crane wing planform: forward wrist sweep then graceful tapered primary feathers
        const leadZ = 0.19 + Math.sin(s * Math.PI * 0.82) * 0.14 - s * s * 0.36;
        // Converge trailing edge smoothly toward leading edge near s -> 1 for organic pointed primary wingtips
        const taper = Math.pow(Math.max(0, 1.0 - s), 0.58);
        const featherNotch = s > 0.70 ? Math.sin((s - 0.70) * 46.0) * 0.024 * (1.0 - s * 0.35) : 0.0;
        const chordWidth = (0.48 * taper + 0.055 * (1.0 - s * 0.65)) + featherNotch;
        const trailZ = leadZ - Math.max(0.032, chordWidth);
        const camberY = Math.sin(s * Math.PI) * 0.052 - s * 0.018;

        for (let j = 0; j <= CHORD_SEGS; j++) {
          const c = j / CHORD_SEGS; // 0 = leading edge, 1 = trailing edge
          const z = leadZ + (trailZ - leadZ) * c;
          const arch = Math.sin(c * Math.PI) * 0.032 * (1.0 - s * 0.55);
          const y = camberY + arch;
          positions.push(x, y, z);
          // uv.x = span fraction (0..1), uv.y = chord fraction (0 = leading edge, 1 = trailing edge)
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
          if (side > 0) {
            indices.push(a, c, b, c, d, b);
          } else {
            indices.push(a, b, c, c, b, d);
          }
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
  const craneTorsoGeo = new THREE.SphereGeometry(0.115, 14, 10);
  craneTorsoGeo.scale(0.84, 0.70, 2.75);

  const craneNeckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, 0.24),
    new THREE.Vector3(0, 0.055, 0.48),
    new THREE.Vector3(0, 0.072, 0.72),
    new THREE.Vector3(0, 0.058, 0.90)
  ]);
  const craneNeckGeo = new THREE.TubeGeometry(craneNeckCurve, 12, 0.031, 8, false);

  const craneHeadGeo = new THREE.SphereGeometry(0.048, 10, 8);
  craneHeadGeo.scale(0.86, 0.84, 1.28);

  const craneCrownGeo = new THREE.SphereGeometry(0.024, 8, 6);
  craneCrownGeo.scale(0.95, 0.65, 1.25);

  const craneBeakGeo = new THREE.ConeGeometry(0.017, 0.23, 6);
  craneBeakGeo.rotateX(Math.PI / 2);

  const craneTailGeo = new THREE.ConeGeometry(0.125, 0.34, 5);
  craneTailGeo.rotateX(-Math.PI / 2);
  craneTailGeo.scale(1.05, 0.28, 1.0);

  const craneLegGeo = new THREE.CylinderGeometry(0.009, 0.007, 0.56, 5);
  craneLegGeo.rotateX(Math.PI / 2);

  const craneWhiteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7f2e7'),
    emissive: new THREE.Color('#d8b67c'),
    emissiveIntensity: 0.22,
    roughness: 0.72,
    metalness: 0.04,
    transparent: true,
    opacity: 1.0
  });
  const craneInkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#19212a'),
    emissive: new THREE.Color('#10161e'),
    emissiveIntensity: 0.08,
    roughness: 0.80,
    metalness: 0.06,
    transparent: true,
    opacity: 1.0
  });
  const craneCrownMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b62d22'),
    emissive: new THREE.Color('#8c2218'),
    emissiveIntensity: 0.35,
    roughness: 0.55,
    transparent: true,
    opacity: 1.0
  });
  const craneBeakMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4b672'),
    emissive: new THREE.Color('#9c7d3c'),
    emissiveIntensity: 0.22,
    roughness: 0.50,
    transparent: true,
    opacity: 1.0
  });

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
          // Slight positive soaring dihedral + fluid whip at primary tips
          float yOff = (innerFlap * s + outerLag * s * s) * 0.88 + 0.08 * s * (1.0 - 0.35 * glideCycle);
          p.y += yOff;
          // Natural wingtip tuck on downstroke/upstroke
          float tuck = 1.0 - abs(yOff) * 0.14 * s;
          p.x *= tuck;
          // Subtle feather trailing-edge aero-flex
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
          float s = vUv.x; // span
          float c = vUv.y; // chord (0 leading -> 1 trailing)

          // Iconic Chinese red-crowned crane plumage: luminous Xuan-white inner wing + Song-ink black primary tips & trailing tertials
          float tipInk = smoothstep(0.60, 0.80, s);
          float trailInk = smoothstep(0.56, 0.82, c) * smoothstep(0.28, 0.58, s);
          float inkMask = clamp(max(tipInk, trailInk * 0.94), 0.0, 1.0);

          // Delicate gongbi feather-barb micro-ribbing
          float ribs = 0.96 + 0.04 * sin(s * 54.0 + c * 4.0);
          vec3 whitePlume = vec3(0.98, 0.95, 0.89) * ribs;
          vec3 inkPlume = vec3(0.08, 0.11, 0.15) * (0.92 + 0.08 * ribs);

          // Warm 1612m dawn sunlight kissing the leading edge & upper wing camber
          float sunKiss = (1.0 - c) * (0.55 + 0.45 * smoothstep(-0.3, 0.45, vLift));
          vec3 col = mix(whitePlume, inkPlume, inkMask);
          col += vec3(0.16, 0.11, 0.04) * sunKiss * (1.0 - inkMask * 0.72);
          // Crisp golden dawn rim along leading edge so crane silhouettes glow subtly against both mist & sky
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
    // Low mirror-skimming lead pair (refined Song-painting scale casting crisp twin reflections on mirrorTerrace4)
    { rx: 8.0,  rz: 2.8, cz: -218.6, yBase: TERRACE4_Y + 3.65, yAmp: 0.36, speed:  0.132, phase: -0.78, scale: 0.54, flap: 3.15 },
    { rx: 8.4,  rz: 2.9, cz: -219.0, yBase: TERRACE4_Y + 4.18, yAmp: 0.34, speed:  0.132, phase: -1.04, scale: 0.48, flap: 3.05 },
    // Distant smaller flock soaring serenely around the Golden Hall eaves & sunrise sky (authentic spatial depth!)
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
    const wings = new THREE.Mesh(craneWingGeo, wingMat);
    wings.position.set(0, 0.02, 0.04);

    const torso = new THREE.Mesh(craneTorsoGeo, craneWhiteMat);
    const neck = new THREE.Mesh(craneNeckGeo, craneWhiteMat);
    const neckBand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.24, 7), craneInkMat);
    neckBand.rotation.x = Math.PI / 2 - 0.14;
    neckBand.position.set(0, 0.048, 0.54);

    const head = new THREE.Mesh(craneHeadGeo, craneWhiteMat);
    head.position.set(0, 0.062, 0.91);
    const crown = new THREE.Mesh(craneCrownGeo, craneCrownMat);
    crown.position.set(0, 0.098, 0.90);
    const beak = new THREE.Mesh(craneBeakGeo, craneBeakMat);
    beak.position.set(0, 0.056, 1.05);

    const tail = new THREE.Mesh(craneTailGeo, craneInkMat);
    tail.position.set(0, 0.01, -0.38);

    const legL = new THREE.Mesh(craneLegGeo, craneInkMat);
    legL.position.set(-0.034, -0.045, -0.56);
    const legR = new THREE.Mesh(craneLegGeo, craneInkMat);
    legR.position.set(0.034, -0.045, -0.56);

    grp.add(wings, torso, neck, neckBand, head, crown, beak, tail, legL, legR);
    summitCranesGroup.add(grp);
    return { spec, grp, wingMat, idx };
  });

  const _craneNextPos = new THREE.Vector3();

  /* ==========================================================================
     5. PER-FRAME UPDATE & FOG SYNC
     ========================================================================== */
  function setFog(color, density) {
    for (const m of fogAwareMats) {
      if (m.uniforms && m.uniforms.uFogColor && color) {
        m.uniforms.uFogColor.value.copy(color);
      }
      if (m.uniforms && m.uniforms.uFogDensity && typeof density === 'number') {
        m.uniforms.uFogDensity.value = density;
      }
    }
  }

  let nextCraneCallT = 6.0;
  function update(t, dt, camPos, { nanyanMix = 0, mistGateMix = 0, summitMix = 0 } = {}) {
    const camZ = camPos ? camPos.z : 0;

    // Subtle warm Ming amber lantern breathing + sculpted karst cliff rolling mist + Nanyan pine breeze
    amberLanternMat.emissiveIntensity = 0.84 + 0.10 * Math.sin(t * 1.8);
    karstCliffMat.uniforms.uTime.value = t;
    karstCliffMat.uniforms.uDawnMix.value = summitMix;
    nanyanPineUniforms.uTime.value = t;

    // 1. Living Dragon-Head Incense cliff window parallax + dual-layer curling smoke
    if (dragonPulse > 0.001) {
      dragonPulse = Math.max(0, dragonPulse - dt * 0.45);
    }
    dragonPhotoMat.uniforms.uTime.value = t;
    dragonPhotoMat.uniforms.uPulse.value = dragonPulse;
    if (camPos && dragonPhotoMat.uniforms.uCamLocal) {
      _dragonCamLocal.copy(camPos);
      dragonArtifactGroup.worldToLocal(_dragonCamLocal);
      dragonPhotoMat.uniforms.uCamLocal.value.copy(_dragonCamLocal);
    }
    incenseSmokeMat.uniforms.uTime.value = t;
    incenseSmokeMat.uniforms.uBoost.value = dragonPulse;
    dragonFarSmokeMat.uniforms.uTime.value = t + 3.7;
    dragonFarSmokeMat.uniforms.uBoost.value = dragonPulse;

    // 2. Real photographic cliffside cloud puffs + deep valley cloud-sea gentle drift
    nanyanCloudSeaMat.uniforms.uTime.value = t;
    nanyanCloudSeaMat.uniforms.uNanyanMix.value = nanyanMix;
    nanyanCloudSea.visible = camZ < -90.0 && camZ > -192.0;
    for (const rb of cliffMistRibbons) {
      rb.mat.uniforms.uTime.value = t;
      rb.mat.uniforms.uStrength.value = rb.baseOp * (0.72 + 0.32 * nanyanMix + 0.16 * mistGateMix);
      rb.mesh.position.x = rb.baseX + Math.sin(t * 0.14 + rb.phase) * 1.85;
    }

    // 3. Three-Heaven-Gates parting backlit cloud-sea veils & golden dawn beams
    gateRayMat.uniforms.uTime.value = t;
    gateRayMat.uniforms.uIntensity.value = 0.34 + 0.44 * Math.max(mistGateMix, summitMix);
    for (const cur of gateMistCurtains) {
      cur.mat.uniforms.uTime.value = t;
      const distAhead = camZ - cur.z;
      const openVal = distAhead <= 1.0
        ? 1.0
        : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 14.5);
      cur.mat.uniforms.uOpen.value = openVal;
      cur.mat.uniforms.uDensity.value = cur.baseDensity * (0.86 + 0.22 * mistGateMix);
      // Cloud banks physically part outward & lift as the camera climbs through the Three Heaven Gates!
      cur.mesh.position.x = cur.baseX + cur.side * openVal * cur.spread + Math.sin(t * 0.22 + cur.z) * 0.55;
      cur.mesh.position.y = cur.baseY + openVal * cur.lift + Math.cos(t * 0.18 + cur.z * 0.7) * 0.18;
      cur.mesh.visible = openVal < 0.995 && camZ < -120.0;
    }

    // 4. Act 4 Golden Summit: ALWAYS physically present behind Three-Heaven-Gates clouds — ZERO distance pop-in!
    // Unveiled organically by parting cloud curtains + physical distance fog clearing as you climb through 三天门!
    const inSummitRimRange = camZ < -108.0;
    const inSummitZone = camZ < -140.0;
    summitRimGroup.visible = inSummitRimRange;
    goldenHallGroup.visible = camZ < -115.0;
    for (const sp of summitPanels) {
      sp.mat.uniforms.uTime.value = t;
      sp.mat.uniforms.uOpacity.value = 0.98;
    }

    cloudSeaMat.uniforms.uTime.value = t;
    cloudSeaMat.uniforms.uSummitMix.value = summitMix;
    cloudSeaMesh.visible = summitMix > 0.005 && camZ < -145.0;
    for (const sc of summitCloudRing) {
      const a = sc.baseAng + t * 0.012;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
      sc.mat.uniforms.uStrength.value = 0.62 * THREE.MathUtils.smoothstep(summitMix, 0.02, 0.62);
      sc.mesh.visible = summitMix > 0.005;
    }
    dawnHaloMat.uniforms.uTime.value = t;
    dawnHaloMat.uniforms.uSummitMix.value = summitMix;
    dawnHalo.visible = summitMix > 0.005;
    outerScrollMat.uniforms.uSummitMix.value = summitMix;
    outerHorizonRing.visible = summitMix > 0.005;
    taijiCanopyMat.uniforms.uTime.value = t;
    taijiCanopyMat.uniforms.uSummitMix.value = summitMix;
    taijiCanopy.visible = summitMix > 0.18;
    moteMat.uniforms.uTime.value = t;
    moteMat.uniforms.uSummitMix.value = summitMix;
    summitMotes.visible = summitMix > 0.14;

    // 4B. Update gliding Song-ink Cloud Cranes (emerging smoothly out of the golden summit mist!)
    const craneOp = THREE.MathUtils.smoothstep(-camZ, 168.0, 188.0) * THREE.MathUtils.smoothstep(summitMix, 0.22, 0.68);
    summitCranesGroup.visible = inSummitZone && craneOp > 0.005;
    if (summitCranesGroup.visible) {
      craneWhiteMat.opacity = craneOp;
      craneInkMat.opacity = craneOp;
      craneCrownMat.opacity = craneOp;
      craneBeakMat.opacity = craneOp;
      for (const cr of summitCranes) {
        const s = cr.spec;
        const ang = s.phase + t * s.speed;
        const angNext = ang + Math.sign(s.speed) * 0.06;
        const px = Math.sin(ang) * s.rx;
        const pz = s.cz + Math.cos(ang) * s.rz;
        const py = s.yBase + Math.sin(ang * 2.0 + cr.idx) * s.yAmp;
        const nx = Math.sin(angNext) * s.rx;
        const nz = s.cz + Math.cos(angNext) * s.rz;
        const ny = s.yBase + Math.sin(angNext * 2.0 + cr.idx) * s.yAmp;
        cr.grp.position.set(px, py, pz);
        _craneNextPos.set(nx, ny, nz);
        cr.grp.lookAt(_craneNextPos);
        // Gentle authentic inward bank angle into each elliptical turn
        cr.grp.rotateZ(Math.sign(s.speed) * -0.22);
        cr.wingMat.uniforms.uTime.value = t;
        cr.wingMat.uniforms.uOpacity.value = craneOp;
      }
      // Occasional distant spatial red-crowned crane call (鹤唳九霄) at 1612m Golden Summit!
      if (summitMix > 0.65 && t >= nextCraneCallT && typeof onPlayFoley === 'function') {
        nextCraneCallT = t + 14.0 + Math.random() * 10.0;
        const lead = summitCranes[Math.floor(Math.random() * summitCranes.length)];
        const pan = lead ? THREE.MathUtils.clamp(lead.grp.position.x * 0.04, -0.68, 0.68) : 0.0;
        onPlayFoley('crane_call', { pan, intensity: 0.56 });
      }
    }
  }

  return {
    update,
    dragonArtifactGroup,
    goldenHallGroup,
    SUMMIT_CENTER_Z,
    RIM_RADIUS,
    triggerDragonIncense,
    setFog
  };
}
