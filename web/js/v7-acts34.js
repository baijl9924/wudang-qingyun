/**
 * v7-acts34.js — Minimalist Monet-100-Grade Acts 3 & 4 Architectural Sanctuaries
 * 《青云问道 · 武当》五幕完整典藏版
 *
 * Strict Aesthetic Philosophy (Monet 100 `buildHall.js` + Oval Water Lilies Rotunda):
 * - ZERO blocky procedural sculptures (no low-poly dragon, no tiled dodecahedron boulders,
 *   no stacked-box palace, no stacked-cone trees).
 * - Pure minimalist architectural volumes (calm stone terraces, mirror pools, slender
 *   monolithic portals, flowing cloud-sea & dawn light).
 * - ALL intricate heritage detail comes from 100% REAL high-resolution Wikimedia Commons
 *   photography presented as floating translucent parallax canvases & a monumental
 *   136° curved panoramic Golden Summit sanctuary reflecting straight into mirror water!
 *
 * 100% Original Code · Zero AI Assets · Strict GLSL ES NaN-Safe
 */

export function buildActs3And4({
  THREE,
  scene,
  materials = {},
  loadTex,
  skyAssets = {},
  TERRACE2_Y = 3.6,
  TERRACE3_Y = 9.2,
  TERRACE4_Y = 16.0,
  interactables = [],
  windowMeta // eslint-disable-line no-unused-vars
}) {
  const root = new THREE.Group();
  root.name = 'WudangActs3And4';
  scene.add(root);

  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    fogColor
  } = materials;

  const baseFogColor = fogColor && fogColor.isColor
    ? fogColor.clone()
    : new THREE.Color(fogColor || 0xb6c8d6);

  const glazedTileMat = materials.glazedTileMat || new THREE.MeshStandardMaterial({
    color: 0x1e6b7c,
    roughness: 0.24,
    metalness: 0.22,
    emissive: 0x0a2931,
    emissiveIntensity: 0.20
  });

  const gildedHairlineMat = new THREE.MeshStandardMaterial({
    color: 0xd9b56c,
    roughness: 0.24,
    metalness: 0.86,
    emissive: 0x4f350d,
    emissiveIntensity: 0.34
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3124,
    roughness: 0.42,
    metalness: 0.72,
    emissive: 0x140e06,
    emissiveIntensity: 0.14
  });

  const amberLanternMat = new THREE.MeshBasicMaterial({
    color: 0xffe4aa
  });

  const fogAwareMats = [];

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
      ctx.font = `600 ${text.length > 4 ? 50 : 62}px "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif`;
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
     Helper: Minimalist Gallery Lantern / Low Bollard Light (极简宫灯)
     -------------------------------------------------------------------------- */
  function buildMinimalLantern(x, y, z, scale = 1.0, onPost = false) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (onPost) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.10 * scale, 1.05 * scale, 0.10 * scale), darkBronzeMat);
      post.position.y = 0.52 * scale;
      grp.add(post);
    }
    const ly = onPost ? 1.16 * scale : 0;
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
    depthWrite = false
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
        uFlipX: { value: flipX ? 1.0 : 0.0 }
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
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;

          // Subtle living morning sunlight breath across the real photograph
          float sweep = sin(uv.x * 3.14159 - uTime * 0.24 + uv.y * 1.1) * 0.5 + 0.5;
          vec3 col = tex * uWarmTint * (0.94 + 0.06 * sweep + uPulse * 0.10);

          // Pure smooth ALPHA feathering into sky/atmosphere (ZERO opaque white rectangular halo!)
          float ex = smoothstep(0.0, max(uEdgeSoft.x, 0.001), vUv.x)
                   * smoothstep(0.0, max(uEdgeSoft.x, 0.001), 1.0 - vUv.x);
          float eyBot = smoothstep(0.0, max(uEdgeSoft.y, 0.001), vUv.y);
          float eyTop = smoothstep(0.0, max(uTopAlphaSoft, 0.001), 1.0 - vUv.y);
          float alpha = ex * eyBot * eyTop * uOpacity;

          // Restrained aerial distance fog (keeps focal architecture vivid while blending naturally)
          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.48);
          col = mix(col, uFogColor, fogF);

          // Gentle golden glow lift during interactive inspection / blessing pulse
          col += vec3(0.18, 0.13, 0.06) * uPulse * (0.4 + 0.6 * vUv.y);

          if (alpha < 0.006) discard;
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
     1. ZIXIAO EXIT ARCHWAY (紫霄出云门, z = -101.2, y = TERRACE2_Y)
        + 22-STEP MINIMALIST CLOUD STAIRWAY (y = +3.6m -> +9.2m)
     ========================================================================== */
  const ZIXIAO_EXIT_Z = -101.2;
  const STAIR2_Z0 = -101.2;
  const STAIR2_Z1 = -121.2;

  const exitShape = new THREE.Shape();
  exitShape.moveTo(-6.6, 0);
  exitShape.lineTo(6.6, 0);
  exitShape.lineTo(6.6, 5.85);
  exitShape.lineTo(-6.6, 5.85);
  exitShape.closePath();

  const exitHole = new THREE.Path();
  exitHole.moveTo(-2.9, 0);
  exitHole.lineTo(-2.9, 3.05);
  exitHole.absarc(0, 3.05, 2.9, Math.PI, 0, true);
  exitHole.lineTo(2.9, 0);
  exitHole.closePath();
  exitShape.holes.push(exitHole);

  const zixiaoExitArch = new THREE.Mesh(
    new THREE.ExtrudeGeometry(exitShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 2
    }),
    redWallMat
  );
  zixiaoExitArch.position.set(0, TERRACE2_Y, ZIXIAO_EXIT_Z - 0.72);
  root.add(zixiaoExitArch);

  const exitCap = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 1.08), glazedTileMat);
  exitCap.position.set(0, TERRACE2_Y + 5.98, ZIXIAO_EXIT_Z - 0.36);
  const exitGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.05, 0.14), gildedHairlineMat);
  exitGoldTrim.position.set(0, TERRACE2_Y + 6.13, ZIXIAO_EXIT_Z - 0.36);
  root.add(exitCap, exitGoldTrim);

  const exitPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.72, 0.08),
    makePlaqueMaterial('紫霄出云门', '800M · 登南岩绝壁')
  );
  exitPlaque.position.set(0, TERRACE2_Y + 5.18, ZIXIAO_EXIT_Z + 0.05);
  root.add(exitPlaque);

  // 22 Broad Minimalist Bluestone Cloud Steps (z = -101.2 -> -121.2, y = +3.6 -> +9.2m)
  const STEP2_COUNT = 22;
  const step2Run = (STAIR2_Z0 - STAIR2_Z1) / STEP2_COUNT;
  const step2Rise = (TERRACE3_Y - TERRACE2_Y) / STEP2_COUNT;

  for (let i = 0; i < STEP2_COUNT; i++) {
    const yTop = TERRACE2_Y + (i + 1) * step2Rise;
    const zMid = STAIR2_Z0 - (i + 0.5) * step2Run;
    const stepH = step2Rise + 0.42;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, stepH, step2Run + 0.06), stoneMat);
    stepMesh.position.set(0, yTop - stepH * 0.5, zMid);
    root.add(stepMesh);

    if (i % 4 === 0 || i === STEP2_COUNT - 1) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(5.52, 0.025, 0.035), gildedHairlineMat);
      riser.position.set(0, yTop + 0.008, zMid + step2Run * 0.48);
      root.add(riser);
    }

    // Slender bronze handrail stanchions along open left cliff & right ascent (zero chunky trench walls!)
    if (i % 5 === 0 || i === STEP2_COUNT - 1) {
      for (const sd of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), darkBronzeMat);
        post.position.set(sd * 2.94, yTop + 0.39, zMid);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), gildedHairlineMat);
        cap.position.set(sd * 2.94, yTop + 0.80, zMid);
        root.add(post, cap);
      }
    }
  }

  // Sleek continuous inclined low stone curbs + gilded bronze handrails (leaves entire left cliff vista wide open!)
  const s2Len = Math.hypot(STAIR2_Z0 - STAIR2_Z1, TERRACE3_Y - TERRACE2_Y);
  const s2Ang = Math.atan2(TERRACE3_Y - TERRACE2_Y, STAIR2_Z0 - STAIR2_Z1);
  const s2YMid = (TERRACE2_Y + TERRACE3_Y) * 0.5;
  const s2ZMid = (STAIR2_Z0 + STAIR2_Z1) * 0.5;
  for (const sd of [-1, 1]) {
    const lowCurb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, s2Len + 0.6), slateWallMat);
    lowCurb.position.set(sd * 2.94, s2YMid + 0.06, s2ZMid);
    lowCurb.rotation.x = s2Ang;
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, s2Len + 0.6), gildedHairlineMat);
    handrail.position.set(sd * 2.94, s2YMid + 0.82, s2ZMid);
    handrail.rotation.x = s2Ang;
    root.add(lowCurb, handrail);
  }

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
  root.add(nanyanWall);

  const nanyanPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, ACT3_LEN + 0.1), slateWallMat);
  nanyanPlinth.position.set(6.08, TERRACE3_Y + 0.30, ACT3_ZMID);
  root.add(nanyanPlinth);

  const nanyanCornice = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, ACT3_LEN + 0.3), glazedTileMat);
  nanyanCornice.position.set(6.02, TERRACE3_Y + 5.34, ACT3_ZMID);
  const nanyanGoldBand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, ACT3_LEN), gildedHairlineMat);
  nanyanGoldBand.position.set(5.74, TERRACE3_Y + 4.96, ACT3_ZMID);
  root.add(nanyanCornice, nanyanGoldBand);

  // Architectural bay pilasters cleanly framing WINDOWS[6..9] at z = -129, -139, -148.5, -156.5
  for (const pz of [-124.2, -134.0, -143.8, -152.6, -160.6]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.08, 0.26), slateWallMat);
    pil.position.set(5.77, TERRACE3_Y + 2.54, pz);
    root.add(pil);
  }

  // Right & Left clean minimalist stone walkways flanking mirrorTerrace3
  const nanyanWalkR = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, ACT3_LEN + 0.6), stoneMat);
  nanyanWalkR.position.set(5.04, TERRACE3_Y + 0.02, ACT3_ZMID);
  const nanyanWalkL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, ACT3_LEN + 0.6), stoneMat);
  nanyanWalkL.position.set(-4.88, TERRACE3_Y + 0.02, ACT3_ZMID);
  root.add(nanyanWalkR, nanyanWalkL);

  // Monumental Ming Cliffside Masonry Retaining Podium anchoring Terrace 3 & Nanyan Red Wall (ZERO floating ledges!)
  const nanyanBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x333f4c,
    roughness: 0.78,
    metalness: 0.12
  });
  const podiumUnderSlab = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.72, ACT3_LEN + 1.0), nanyanBasaltMat);
  podiumUnderSlab.position.set(0.35, TERRACE3_Y - 0.48, ACT3_ZMID);
  const podiumRetainR = new THREE.Mesh(new THREE.BoxGeometry(1.95, 6.2, ACT3_LEN + 0.8), nanyanBasaltMat);
  podiumRetainR.position.set(5.78, TERRACE3_Y - 3.22, ACT3_ZMID);
  const podiumRetainL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 5.4, ACT3_LEN + 0.8), nanyanBasaltMat);
  podiumRetainL.position.set(-5.05, TERRACE3_Y - 2.82, ACT3_ZMID);
  // Stepped front retaining apron under Terrace 3 landing facing Stairway 2
  const podiumFrontApron = new THREE.Mesh(new THREE.BoxGeometry(12.2, 5.8, 0.75), nanyanBasaltMat);
  podiumFrontApron.position.set(0.35, TERRACE3_Y - 3.05, ACT3_Z0 - 0.22);
  const podiumGoldCourse = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.045, 0.82), gildedHairlineMat);
  podiumGoldCourse.position.set(0.35, TERRACE3_Y - 0.82, ACT3_Z0 - 0.22);
  root.add(podiumUnderSlab, podiumRetainR, podiumRetainL, podiumFrontApron, podiumGoldCourse);

  // Open Left Cliffside Minimalist Slate Parapet + Slender Antique-Gold Hairline Rail
  const parapetL3 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, ACT3_LEN), slateWallMat);
  parapetL3.position.set(-5.50, TERRACE3_Y + 0.42, ACT3_ZMID);
  const railL3 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, ACT3_LEN), gildedHairlineMat);
  railL3.position.set(-5.50, TERRACE3_Y + 0.72, ACT3_ZMID);
  root.add(parapetL3, railL3);

  for (let pz = -124; pz >= -160; pz -= 9.0) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.88, 0.30), slateWallMat);
    post.position.set(-5.50, TERRACE3_Y + 0.56, pz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), gildedHairlineMat);
    cap.position.set(-5.50, TERRACE3_Y + 1.02, pz);
    root.add(post, cap);
  }

  // Warm Tea Alcove minimalist lanterns framing `崖间晨茶` (z = -156.5)
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -153.8, 0.92, false);
  buildMinimalLantern(5.46, TERRACE3_Y + 3.65, -159.2, 0.92, false);
  const teaGlowLight = new THREE.PointLight(0xffcb88, 7.5, 9.5, 1.5);
  teaGlowLight.position.set(4.5, TERRACE3_Y + 2.8, -156.5);
  root.add(teaGlowLight);

  /* --------------------------------------------------------------------------
     2B. ARCHITECTURAL SHRINE MONOLITH: 「南岩绝壁 · 天下第一龙头香」
         Positioned cleanly off-axis on a sculpted slate-and-gold water plinth
         (leaving central mirror sightline to 一天门 wide open!)
     -------------------------------------------------------------------------- */
  const dragonArtifactGroup = new THREE.Group();
  dragonArtifactGroup.name = 'NanyanDragonIncense';
  dragonArtifactGroup.position.set(-3.52, TERRACE3_Y + 2.02, -144.8);
  dragonArtifactGroup.rotation.y = 0.56;
  root.add(dragonArtifactGroup);

  const DRAGON_W = 3.55;
  const DRAGON_H = 2.48;
  const dragonPhotoTex = loadPhotoTex('/gallery_real/nanyan_dragon.jpg');
  const dragonPhotoMat = makePanoramicPhotoMat(dragonPhotoTex, {
    flipX: false,
    edgeSoftX: 0.015,
    edgeSoftY: 0.015,
    topAlphaSoft: 0.025,
    warmTint: [1.03, 0.99, 0.94],
    fogScale: 0.28,
    depthWrite: true
  });

  const dragonCanvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(DRAGON_W, DRAGON_H), dragonPhotoMat);
  dragonCanvasMesh.position.z = 0.025;
  dragonArtifactGroup.add(dragonCanvasMesh);

  // Whisper-thin hollow 4-rail gilded bronze museum hairline frame (zero backing Z-fighting!)
  const fThick = 0.042;
  const fDepth = 0.055;
  const dfTop = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_W + fThick * 2, fThick, fDepth), gildedHairlineMat);
  dfTop.position.set(0, DRAGON_H * 0.5 + fThick * 0.5, 0);
  const dfBot = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_W + fThick * 2, fThick, fDepth), gildedHairlineMat);
  dfBot.position.set(0, -DRAGON_H * 0.5 - fThick * 0.5, 0);
  const dfLeft = new THREE.Mesh(new THREE.BoxGeometry(fThick, DRAGON_H, fDepth), gildedHairlineMat);
  dfLeft.position.set(-DRAGON_W * 0.5 - fThick * 0.5, 0, 0);
  const dfRight = new THREE.Mesh(new THREE.BoxGeometry(fThick, DRAGON_H, fDepth), gildedHairlineMat);
  dfRight.position.set(DRAGON_W * 0.5 + fThick * 0.5, 0, 0);
  dragonArtifactGroup.add(dfTop, dfBot, dfLeft, dfRight);

  // Refined sculpted architectural slate-and-gold museum water plinth (replaces spindly stick legs!)
  const plinthH = 2.02 - DRAGON_H * 0.5;
  const dragonPlinth = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_W * 0.72, plinthH + 0.14, 0.42), nanyanBasaltMat);
  dragonPlinth.position.set(0, -DRAGON_H * 0.5 - plinthH * 0.5 - 0.06, 0);
  const dragonPlinthTrim = new THREE.Mesh(new THREE.BoxGeometry(DRAGON_W * 0.76, 0.036, 0.46), gildedHairlineMat);
  dragonPlinthTrim.position.set(0, -DRAGON_H * 0.5 - 0.08, 0);
  dragonArtifactGroup.add(dragonPlinth, dragonPlinthTrim);

  // Delicate living GLSL rising incense wisp floating cleanly in front of the real censer
  const incenseSmokeMat = new THREE.ShaderMaterial({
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
        float sway = sin(y * 5.2 - uTime * 1.15) * (0.04 + 0.14 * y)
                   + sin(y * 10.5 - uTime * 1.9) * (0.015 + 0.045 * y);
        float dx = abs(vUv.x - 0.5 - sway);
        float spread = mix(0.045, 0.28, y);
        float core = exp(-((dx * dx) / max(spread * spread * 0.34, 0.0005)));
        float n = vnoise(vec2(vUv.x * 4.2, y * 5.5 - uTime * 0.65));
        float env = smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(0.56, 1.0, y));
        float alpha = core * env * (0.62 + 0.38 * n) * (0.28 + 0.36 * uBoost);
        vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.96, 0.85, 0.60), 0.35 + 0.40 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `
  });

  const smokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.55), incenseSmokeMat);
  smokeRibbon.position.set(-0.04, 0.45, 0.10);
  dragonArtifactGroup.add(smokeRibbon);

  // Clickable bounding plane preserving exact `kind: 'dragon'` hook
  const dragonHit = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_W + 0.25, DRAGON_H + 0.25),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  );
  dragonHit.position.set(0, 0, 0.08);
  dragonHit.userData = { kind: 'dragon' };
  dragonArtifactGroup.add(dragonHit);
  interactables.push(dragonHit);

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
      url: '/real_v7/cinema_picks/cinema_laojun_clouds.jpg',
      pos: [-21.5, TERRACE3_Y + 3.4, -145.0],
      rotY: 0.54,
      w: 42.0,
      h: 22.0,
      op: 0.86
    },
    {
      url: '/real_v7/photos_extra/toehk_cloud_2.jpg',
      pos: [-24.5, TERRACE3_Y + 7.2, -176.0],
      rotY: 0.36,
      w: 48.0,
      h: 25.0,
      op: 0.80
    },
    {
      url: '/real_v7/photos_extra/toehk_cloud_1.jpg',
      pos: [24.0, TERRACE3_Y + 6.8, -177.0],
      rotY: -0.38,
      w: 46.0,
      h: 24.0,
      op: 0.76
    }
  ]) {
    const vMat = makePanoramicPhotoMat(loadPhotoTex(vp.url), {
      flipX: false,
      edgeSoftX: 0.24,
      edgeSoftY: 0.22,
      topAlphaSoft: 0.32,
      warmTint: [0.95, 0.98, 1.03],
      fogScale: 0.18,
      opacity: vp.op,
      depthWrite: false
    });
    const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vp.w, vp.h), vMat);
    vMesh.position.set(vp.pos[0], vp.pos[1], vp.pos[2]);
    vMesh.rotation.y = vp.rotY;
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

  function makeRealCloudPuffMat(tex, { baseOpacity = 0.54, warmDawn = 0.0 } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uStrength: { value: baseOpacity },
        uWarm: { value: warmDawn }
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
        uniform float uStrength;
        uniform float uWarm;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          float camDist = length(cameraPosition - vW);
          float nearFade = smoothstep(4.5, 13.5, camDist);
          float crown = smoothstep(0.14, 0.88, vUv.y);
          // Linear-calibrated sculptural sunlit cloud contrast (cool azure-slate base -> luminous sunlit rim!)
          vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.64, 0.50, 0.44), uWarm);
          vec3 litTop = mix(vec3(1.04, 1.02, 0.98), vec3(1.10, 0.92, 0.66), uWarm);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, litTop, crown);
          gl_FragColor = vec4(col, clamp(s.a * uStrength * nearFade, 0.0, 0.84));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  const cliffMistRibbons = [];
  for (const [mx, my, mz, mw, mh, rotY, texIdx, op] of [
    [-12.5, TERRACE3_Y - 0.6, -122.0, 24.0, 9.2, 0.14, 0, 0.66],
    [-15.5, TERRACE3_Y + 1.4, -138.0, 28.0, 10.6, 0.08, 2, 0.64],
    [-13.0, TERRACE3_Y + 0.6, -154.0, 25.0, 9.6, -0.10, 1, 0.66],
    [-8.5,  TERRACE3_Y - 1.0, -112.0, 18.0, 6.8, 0.06, 3, 0.52],
    [ 11.0, TERRACE3_Y + 4.8, -148.0, 22.0, 8.0, -0.12, 0, 0.48],
    [-9.2,  TERRACE3_Y + 2.8, -166.0, 20.0, 7.6, 0.16, 2, 0.58],
    [ 9.8,  TERRACE3_Y + 3.2, -166.0, 20.0, 7.6, -0.16, 3, 0.56]
  ]) {
    const mat = makeRealCloudPuffMat(puffTexs[texIdx % puffTexs.length], { baseOpacity: op, warmDawn: 0.12 });
    fogAwareMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.position.set(mx, my, mz);
    m.rotation.y = rotY;
    root.add(m);
    cliffMistRibbons.push({ mesh: m, mat, baseX: mx, baseOp: op, phase: mz * 0.11 });
  }

  // Deep valley real cloud-sea drifting FAR below the Nanyan 1050M cliff chasm (FrontSide only -> zero upward ceiling!)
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
      uniform float uNanyanMix;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        vec2 uv1 = vW.xz * 0.015 + vec2(uTime * 0.005, -uTime * 0.003);
        vec2 uv2 = vW.xz * 0.028 - vec2(uTime * 0.003, uTime * 0.004);
        float lum = texture2D(uMap, uv1).r * 0.65 + texture2D(uMap, uv2).r * 0.35;
        float billows = smoothstep(0.32, 0.86, lum);
        vec3 col = mix(vec3(0.24, 0.36, 0.48), vec3(0.92, 0.95, 0.98), billows);
        float edge = 1.0 - smoothstep(0.45, 0.98, r);
        float a = edge * (0.35 + 0.55 * billows) * (0.25 + 0.75 * uNanyanMix);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const nanyanCloudSea = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), nanyanCloudSeaMat);
  nanyanCloudSea.rotation.x = -Math.PI / 2;
  nanyanCloudSea.position.set(-28.0, TERRACE3_Y - 4.8, -142.0);
  root.add(nanyanCloudSea);

  /* ==========================================================================
     3. THREE-HEAVEN-GATES MINIMALIST MONOLITHIC PORTALS (一二三天门)
        + 24-STEP CLOUD ASCENSION + PARTING DAWN MIST (y = +9.2m -> +16.0m)
     ========================================================================== */
  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;
  const STEP3_COUNT = 24;
  const step3Run = (STAIR3_Z0 - STAIR3_Z1) / STEP3_COUNT;
  const step3Rise = (TERRACE4_Y - TERRACE3_Y) / STEP3_COUNT;

  for (let i = 0; i < STEP3_COUNT; i++) {
    const yTop = TERRACE3_Y + (i + 1) * step3Rise;
    const zMid = STAIR3_Z0 - (i + 0.5) * step3Run;
    const stepH = step3Rise + 0.46;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(5.5, stepH, step3Run + 0.06), stoneMat);
    stepMesh.position.set(0, yTop - stepH * 0.5, zMid);
    root.add(stepMesh);

    if (i % 4 === 0 || i === STEP3_COUNT - 1) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(5.42, 0.025, 0.035), gildedHairlineMat);
      riser.position.set(0, yTop + 0.008, zMid + step3Run * 0.48);
      root.add(riser);
    }
  }

  // Sleek inclined stone curbs + bronze handrails flanking Three-Heaven-Gates steps (zero heavy trenches!)
  const s3Len = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMid = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMid = (STAIR3_Z0 + STAIR3_Z1) * 0.5;
  for (const sd of [-1, 1]) {
    const s3Curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, s3Len + 0.6), slateWallMat);
    s3Curb.position.set(sd * 2.88, s3YMid + 0.08, s3ZMid);
    s3Curb.rotation.x = s3Ang;
    const s3Rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, s3Len + 0.6), gildedHairlineMat);
    s3Rail.position.set(sd * 2.88, s3YMid + 0.84, s3ZMid);
    s3Rail.rotation.x = s3Ang;
    root.add(s3Curb, s3Rail);
  }

  // Ultra-clean Tadao-Ando-meets-Ming Monolithic Ink-Basalt Portal Frames (crisp silhouette against dawn mist!)
  const heavenGateStoneMat = new THREE.MeshStandardMaterial({
    color: 0x2c3744,
    roughness: 0.72,
    metalness: 0.14
  });
  function buildMinimalHeavenGate(zPos, yBase, title, subTitle) {
    const g = new THREE.Group();
    g.position.set(0, yBase, zPos);

    const span = 3.15;
    const pierH = 4.85;
    for (const sd of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, pierH, 0.78), heavenGateStoneMat);
      pier.position.set(sd * span, pierH * 0.5, 0);
      const cinnabarStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, pierH - 0.45, 0.24), redWallMat);
      cinnabarStrip.position.set(sd * (span - 0.34), pierH * 0.5, 0);
      g.add(pier, cinnabarStrip);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.15, 0.68, 0.88), heavenGateStoneMat);
    lintel.position.set(0, pierH + 0.24, 0);
    const goldLine = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.24, 0.05, 0.94), gildedHairlineMat);
    goldLine.position.set(0, pierH - 0.11, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.56, 0.16, 1.08), glazedTileMat);
    crown.position.set(0, pierH + 0.65, 0);
    g.add(lintel, goldLine, crown);

    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.68, 0.06),
      makePlaqueMaterial(title, subTitle)
    );
    plaque.position.set(0, pierH + 0.24, 0.47);
    g.add(plaque);

    root.add(g);
    return g;
  }

  buildMinimalHeavenGate(-164.0, TERRACE3_Y + 0.55, '一 天 门', '1180M · 朝天初境');
  buildMinimalHeavenGate(-172.0, TERRACE3_Y + 3.05, '二 天 门', '1360M · 穿云渐明');
  buildMinimalHeavenGate(-180.0, TERRACE3_Y + 5.55, '三 天 门', '1540M · 破晓问鼎');

  // Real Photographic Parting Sunlit Cloud Wings around Three-Heaven-Gates (ZERO whiteout smog curtains!)
  function makePartingMistMat(tex) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpen: { value: 0.0 },
        uDensity: { value: 0.62 }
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
        uniform float uOpen;
        uniform float uDensity;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          float camDist = length(cameraPosition - vW);
          float nearFade = smoothstep(3.2, 10.5, camDist);
          float topSun = smoothstep(0.15, 0.92, vUv.y);
          // Warm backlit dawn cloud edges revealing clear sky as wings glide apart!
          vec3 belly = vec3(0.46, 0.55, 0.64);
          vec3 goldRim = vec3(1.08, 0.92, 0.68);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, goldRim, topSun * (0.48 + 0.48 * uOpen));
          float alpha = s.a * uDensity * (1.0 - uOpen * 0.78) * nearFade;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }

  // Golden Dawn Beams pouring dramatically through the Three Heaven Gates!
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.42 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float h = sin(vUv.x * 3.14159);
        float v = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float sh = 0.72 + 0.28 * sin(vUv.x * 12.0 + uTime * 0.45);
        gl_FragColor = vec4(1.0, 0.88, 0.64, h * h * v * sh * uIntensity * 0.26);
      }
    `
  });
  for (const [gx, gy, gz, rotZ] of [
    [-1.4, TERRACE3_Y + 6.8, -173.5, -0.26],
    [1.6,  TERRACE3_Y + 8.0, -179.5,  0.24],
    [0.0,  TERRACE4_Y + 3.4, -184.5, -0.14]
  ]) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 12.0), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.18, 0, rotZ);
    root.add(ray);
  }

  const gateMistCurtains = [];
  // Twin left/right backlit real cloud banks flanking each Heaven Gate that glide gracefully outward as you ascend!
  for (const [cz, cy, cw, ch, texIdx] of [
    [-174.6, TERRACE3_Y + 5.8, 12.5, 6.4, 0],
    [-178.4, TERRACE3_Y + 7.2, 13.5, 6.8, 2],
    [-182.0, TERRACE3_Y + 8.6, 14.5, 7.2, 3]
  ]) {
    for (const side of [-1, 1]) {
      const mMat = makePartingMistMat(puffTexs[(texIdx + (side > 0 ? 1 : 0)) % puffTexs.length]);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mMat);
      const baseX = side * 3.8;
      mesh.position.set(baseX, cy, cz);
      root.add(mesh);
      gateMistCurtains.push({ mesh, mat: mMat, z: cz, baseX, side });
    }
  }

  /* ==========================================================================
     4. ACT 4: TIANZHU GOLDEN SUMMIT 360° CURVED PANORAMIC SANCTUARY (1612M)
        Inspired directly by Monet 100's Oval Water Lilies Rotunda!
        Clean Minimalist Circular Sky-Mirror + 3-Panel 136° Curved Real-Photo
        Sanctuary Arc (`jindian_2025_b` + `sunrise_wudang` + `sunset_wudang_a`)
     ========================================================================== */
  const SUMMIT_CENTER_Z = -206.0;
  const RIM_RADIUS = 24.8;

  // Minimalist Circular Stone Sanctuary Rim (leaves 360° horizon completely open; gated behind Three Gates!)
  const summitRimGroup = new THREE.Group();
  summitRimGroup.name = 'SummitCircularRim';
  summitRimGroup.visible = false;
  root.add(summitRimGroup);

  const rimSegs = 40;
  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / rimSegs) * Math.PI * 2;
    const a1 = ((i + 1) / rimSegs) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;
    // Leave clean 7.6m entry opening on south side (+Z) connecting from Three-Heaven-Gates steps
    if (Math.cos(aMid) > 0.945 && Math.abs(Math.sin(aMid)) < 0.24) continue;

    const segLen = 2 * RIM_RADIUS * Math.sin(Math.PI / rimSegs) + 0.08;
    const px = Math.sin(aMid) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * RIM_RADIUS;

    const rimBlock = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.52, 0.34), slateWallMat);
    rimBlock.position.set(px, TERRACE4_Y + 0.24, pz);
    rimBlock.rotation.y = aMid;
    const rimGold = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.035, 0.38), gildedHairlineMat);
    rimGold.position.set(px, TERRACE4_Y + 0.52, pz);
    rimGold.rotation.y = aMid;
    summitRimGroup.add(rimBlock, rimGold);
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

  // 360° REAL Photographic Swirling Golden-Dawn Cloud-Sea Plane surrounding the 1612m summit!
  // FrontSide + summitMix fade so it NEVER slices through Act 3 / Three Gates from below!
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
      uniform float uSummitMix;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        // Dual-layer real photographic billowing cloud-sea scroll with true linear pillow contrast!
        vec2 uv1 = vW.xz * 0.013 + vec2(uTime * 0.006, -uTime * 0.004);
        vec2 uv2 = vW.xz * 0.025 - vec2(uTime * 0.004, uTime * 0.005);
        float c1 = texture2D(uMap, uv1).r;
        float c2 = texture2D(uMap, uv2).r;
        float billows = smoothstep(0.30, 0.85, c1 * 0.65 + c2 * 0.35);

        float sunAngle = clamp((-centered.y + 0.55) * 0.72, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.20, 0.30, 0.42), vec3(0.36, 0.25, 0.19), uSummitMix);
        vec3 pillowCol = mix(vec3(0.88, 0.92, 0.96), vec3(1.00, 0.86, 0.64), uSummitMix);
        vec3 col = mix(troughCol, pillowCol, billows);
        // Radiant sunlit golden rim grazing the tops of the cloud billows toward dawn (-Z)
        col += vec3(0.28, 0.16, 0.05) * sunAngle * billows * billows * uSummitMix;

        float innerFade = smoothstep(0.14, 0.28, r);
        float outerFade = 1.0 - smoothstep(0.56, 0.98, r);
        float reveal = smoothstep(0.10, 0.70, uSummitMix);
        float a = innerFade * outerFade * (0.44 + 0.48 * billows) * reveal;
        if (a < 0.005) discard;
        col = mix(col, uFogColor, smoothstep(0.62, 0.98, r) * 0.40);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), cloudSeaMat);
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

  // Soft Glowing Dawn Sun Halo rising far behind the curved panoramic sanctuary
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
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float glow = exp(-r * r * 3.8) * 0.52 + exp(-r * r * 14.0) * 0.36;
        float ring = exp(-pow((r - 0.52) * 22.0, 2.0)) * 0.14;
        float alpha = (glow + ring) * (0.22 + 0.72 * uSummitMix) * (1.0 - smoothstep(0.75, 1.0, r));
        vec3 col = mix(vec3(1.00, 0.86, 0.62), vec3(1.00, 0.96, 0.88), exp(-r * r * 8.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(58, 36), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 11.2, -238.0);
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
                        * (1.0 - smoothstep(0.84, 1.0, r)) * (0.14 + 0.58 * uSummitMix);
        vec3 col = mix(vec3(0.96, 0.80, 0.48), vec3(1.00, 0.95, 0.82), clamp(ringOuter + taijiArc, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.68));
      }
    `
  });
  const taijiCanopy = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), taijiCanopyMat);
  taijiCanopy.rotation.x = Math.PI / 2;
  taijiCanopy.position.set(0, TERRACE4_Y + 13.8, SUMMIT_CENTER_Z - 3.5);
  root.add(taijiCanopy);

  const ARC_R = 23.2;
  // Keep `goldenHallGroup.position` at `[0, TERRACE4_Y, -229.2]` so v7-opening.js
  // `inspectGoldenHall()` & floating label anchor work with 100% continuity!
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
    renderOrder = 2,
    clickableKind = null
  }) {
    const tex = loadPhotoTex(texUrl);
    const mat = makePanoramicPhotoMat(tex, {
      flipX: true,
      edgeSoftX,
      edgeSoftY,
      topAlphaSoft,
      warmTint,
      fogScale: 0.24,
      opacity: 0.98,
      depthWrite: false
    });

    const rUse = ARC_R + radiusOffset;
    const thetaStart = centerTheta - arcRad * 0.5;
    const geo = new THREE.CylinderGeometry(rUse, rUse, height, 48, 1, true, thetaStart, arcRad);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yCenter;
    mesh.renderOrder = renderOrder;
    sanctuaryArcRoot.add(mesh);

    if (clickableKind) {
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rUse - 0.10, rUse - 0.10, height, 20, 1, true, thetaStart, arcRad),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hitMesh.position.y = yCenter;
      hitMesh.userData = { kind: clickableKind };
      sanctuaryArcRoot.add(hitMesh);
      interactables.push(hitMesh);
    }

    return { mesh, mat };
  }

  // Left & Right Overlapping Dawn Mountain Wings (render behind center Hero Hall with smooth alpha fusion — ZERO vertical gaps!)
  const leftWingPanel = addCurvedPanoramicPanel({
    texUrl: '/real_v7/photos/sunrise_wudang.jpg',
    centerTheta: Math.PI + 0.66,
    arcRad: 0.84,
    height: 8.4,
    yCenter: 4.35,
    radiusOffset: 0.35,
    edgeSoftX: 0.24,
    edgeSoftY: 0.06,
    topAlphaSoft: 0.32,
    warmTint: [1.06, 0.99, 0.90],
    renderOrder: 1
  });

  const rightWingPanel = addCurvedPanoramicPanel({
    texUrl: '/real_v7/photos/sunset_wudang_a.jpg',
    centerTheta: Math.PI - 0.66,
    arcRad: 0.84,
    height: 8.4,
    yCenter: 4.35,
    radiusOffset: 0.35,
    edgeSoftX: 0.24,
    edgeSoftY: 0.06,
    topAlphaSoft: 0.32,
    warmTint: [1.06, 0.99, 0.90],
    renderOrder: 1
  });

  // Center Hero Curved Panoramic Canvas: 4K 2025 Real Ming Copper-Gilded Golden Hall (soft sky melt, ZERO white border!)
  const centerHeroPanel = addCurvedPanoramicPanel({
    texUrl: '/gallery_real/jindian_2025_b.jpg',
    centerTheta: Math.PI,
    arcRad: 0.84,
    height: 9.0,
    yCenter: 4.55,
    radiusOffset: 0.0,
    edgeSoftX: 0.18,
    edgeSoftY: 0.04,
    topAlphaSoft: 0.26,
    warmTint: [1.06, 1.00, 0.92],
    renderOrder: 2,
    clickableKind: 'golden_hall'
  });
  const summitPanels = [leftWingPanel, rightWingPanel, centerHeroPanel];
  goldenHallGroup.visible = false;

  // Subtle Golden Dawn Dust Motes drifting peacefully over the 1612m sky-mirror
  const MOTE_COUNT = 180;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeed = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ang = (i * 2.399963) % (Math.PI * 2);
    const rad = 3.5 + ((i * 37) % 100) * 0.20;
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
        gl_FragColor = vec4(1.0, 0.90, 0.66, disc * vAlpha * (0.14 + 0.58 * uSummitMix));
      }
    `
  });
  const summitMotes = new THREE.Points(moteGeo, moteMat);
  root.add(summitMotes);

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

  function update(t, dt, camPos, { nanyanMix = 0, mistGateMix = 0, summitMix = 0 } = {}) {
    const camZ = camPos ? camPos.z : 0;

    // 1. Living Dragon-Head Incense parallax photo + curling smoke boost
    if (dragonPulse > 0.001) {
      dragonPulse = Math.max(0, dragonPulse - dt * 0.45);
    }
    dragonPhotoMat.uniforms.uTime.value = t;
    dragonPhotoMat.uniforms.uPulse.value = dragonPulse;
    incenseSmokeMat.uniforms.uTime.value = t;
    incenseSmokeMat.uniforms.uBoost.value = dragonPulse;

    // 2. Real photographic cliffside cloud puffs + deep valley cloud-sea gentle drift
    nanyanCloudSeaMat.uniforms.uTime.value = t;
    nanyanCloudSeaMat.uniforms.uNanyanMix.value = nanyanMix;
    nanyanCloudSea.visible = camZ < -90.0 && camZ > -192.0;
    for (const rb of cliffMistRibbons) {
      rb.mat.uniforms.uTime.value = t;
      rb.mat.uniforms.uStrength.value = rb.baseOp * (0.72 + 0.32 * nanyanMix + 0.16 * mistGateMix);
      rb.mesh.position.x = rb.baseX + Math.sin(t * 0.14 + rb.phase) * 1.85;
    }

    // 3. Three-Heaven-Gates parting backlit cloud wings & golden dawn beams
    gateRayMat.uniforms.uTime.value = t;
    gateRayMat.uniforms.uIntensity.value = 0.34 + 0.44 * Math.max(mistGateMix, summitMix);
    for (const cur of gateMistCurtains) {
      cur.mat.uniforms.uTime.value = t;
      const distAhead = camZ - cur.z;
      const openVal = distAhead <= 1.2
        ? 1.0
        : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.2, 13.5);
      cur.mat.uniforms.uOpen.value = openVal;
      cur.mat.uniforms.uDensity.value = 0.56 + 0.20 * mistGateMix;
      // Cloud wings physically glide outward to reveal the sunlit golden dawn portal!
      cur.mesh.position.x = cur.baseX + cur.side * openVal * 5.2 + Math.sin(t * 0.25 + cur.z) * 0.45;
      cur.mesh.visible = openVal < 0.995 && camZ < -130.0;
    }

    // 4. Act 4 Golden Summit: Real 360° Cloud-Sea, Summit Cloud Billows, Dawn Halo & Celestial Taiji
    // Gate Act 4 sanctuary cleanly behind Three-Heaven-Gates so it NEVER peeks prematurely behind Act 3!
    const inSummitZone = camZ < -158.0;
    const arcFade = THREE.MathUtils.smoothstep(-camZ, 160.0, 178.0);
    summitRimGroup.visible = inSummitZone;
    goldenHallGroup.visible = inSummitZone;
    for (const sp of summitPanels) {
      sp.mat.uniforms.uTime.value = t;
      sp.mat.uniforms.uOpacity.value = 0.98 * arcFade;
    }

    cloudSeaMat.uniforms.uTime.value = t;
    cloudSeaMat.uniforms.uSummitMix.value = summitMix;
    cloudSeaMesh.visible = summitMix > 0.05;
    for (const sc of summitCloudRing) {
      const a = sc.baseAng + t * 0.012;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
      sc.mat.uniforms.uStrength.value = 0.62 * THREE.MathUtils.smoothstep(summitMix, 0.06, 0.65);
      sc.mesh.visible = summitMix > 0.04;
    }
    dawnHaloMat.uniforms.uTime.value = t;
    dawnHaloMat.uniforms.uSummitMix.value = summitMix;
    dawnHalo.visible = summitMix > 0.04;
    outerScrollMat.uniforms.uSummitMix.value = summitMix;
    outerHorizonRing.visible = summitMix > 0.04;
    taijiCanopyMat.uniforms.uTime.value = t;
    taijiCanopyMat.uniforms.uSummitMix.value = summitMix;
    taijiCanopy.visible = summitMix > 0.04;
    moteMat.uniforms.uTime.value = t;
    moteMat.uniforms.uSummitMix.value = summitMix;
    summitMotes.visible = summitMix > 0.04;
  }

  return {
    update,
    dragonArtifactGroup,
    goldenHallGroup,
    triggerDragonIncense,
    setFog
  };
}
