import * as THREE from 'three';
import { createWudangGltfLoader } from './gltf-loader.js?v=1';

/**
 * Deferred 60fps Blender GLB Asset Manager for Act 2 (紫霄崇台 · 780M):
 *   1. /models/zixiao_main_hall.glb    — True 3D Double-Eave Ming Imperial Palace Hall + Sanctuary Altars
 *   2. /models/zixiao_censer.glb       — Sculpted Ming Cast-Bronze Hexagonal Censer
 *   3. /models/zixiao_cliff_island.glb — Sculpted Song Shanshui Ax-Cut Quartzite Cliff Massif + 3D Cliff Pines
 */
export function attachZixiaoBlenderAssets({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  censer,
  hallMesh,
  vestibule,
  fallbackSills = []
}) {
  const loader = createWudangGltfLoader();
  const hallBaseY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m flush with upper Sumeru terrace!
  let loadStarted = false;
  let isDisposed = false;
  const disposeTree = (obj) => {
    if (!obj) return;
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          if (m[k] && typeof m[k].dispose === 'function') m[k].dispose();
        }
        m.dispose?.();
      }
    });
  };

  const state = {
    hasHall: false,
    hasCenser: false,
    hasCliffIsland: false,
    hallGroup: null,
    hallWarmLight: null,
    censerModel: null,
    censerEmberMat: null,
    cliffIsland: null,
    cliffUniforms: null,
    cliffFloatGroups: [],
    cliffLanternGlowMats: [],
    haloMat: null,
    haloMeshes: [],
    sunSweepVal: 0.0
  };

  // Pre-register sanctuary PointLight permanently on root (intensity=0 until inside Act 2) so NUM_POINT_LIGHTS never mutates mid-walk!
  const hallWarmLight = new THREE.PointLight(0xffb462, 0.0, 11.5, 1.6);
  hallWarmLight.position.set(0.0, hallBaseY + 3.2, HALL_Z - 4.25);
  root.add(hallWarmLight);
  state.hallWarmLight = hallWarmLight;

  const cliffUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0xcadbe7) }
  };
  state.cliffUniforms = cliffUniforms;

  function ensureLoaded() {
    if (loadStarted || isDisposed) return;
    loadStarted = true;

  /* --------------------------------------------------------------------------
     1. P0 HERO: TRUE 3D 紫霄大殿 (zixiao_main_hall.glb)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_main_hall.glb?v=5', (gltf) => {
    if (isDisposed) { disposeTree(gltf?.scene); return; }
    const model = gltf.scene;
    let validHall = false;
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name.startsWith('Hall_')) validHall = true;

      const isMajor = obj.name === 'Hall_Walls_Columns' || obj.name === 'Hall_Roof_Lower' || obj.name === 'Hall_Roof_Upper';
      obj.castShadow = isMajor;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        if (mn.includes('InteriorFloor') || mn.includes('DarkCedar') || mn.includes('RedWall') || mn.includes('GraniteSill') || mn.includes('Basalt')) {
          m.envMapIntensity = 0.14;
        } else if (mn.includes('Lattice') || mn.includes('Dougong')) {
          m.envMapIntensity = 0.28;
        } else if (mn.includes('CinnabarPillar')) {
          m.envMapIntensity = 0.28;
        } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
          m.envMapIntensity = 0.78;
        } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
          m.envMapIntensity = 0.56;
        } else if (mn.includes('LanternSilk')) {
          m.envMapIntensity = 0.10;
        } else {
          m.envMapIntensity = 0.25;
        }
        m.needsUpdate = true;
      }
    });

    if (!validHall) { disposeTree(model); return; }

    const hallGroup = new THREE.Group();
    hallGroup.name = 'ZixiaoMainHallBlender3D';
    hallGroup.position.set(0.0, hallBaseY, HALL_Z);
    hallGroup.add(model);

    // Billboarding zero-seam warm candlelight glow halos around the 4 interior hexagonal palace lanterns
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUv;
        void main() {
          float r = length((vUv - 0.5) * 2.0);
          if (r > 1.0) discard;
          float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
          float softEdge = 1.0 - smoothstep(0.22, 1.0, r);
          float a = exp(-r * r * 4.0) * softEdge * (0.30 + uBoost * 0.24) * flick;
          gl_FragColor = vec4(1.0, 0.70, 0.28, a);
        }
      `
    });
    const haloGeo = new THREE.PlaneGeometry(2.1, 2.1);
    const haloMeshes = [];
    for (const [lx, ly, lz] of [[-1.88, 3.24, -2.55], [1.88, 3.24, -2.55], [-1.68, 3.10, -6.35], [1.68, 3.10, -6.35]]) {
      const h = new THREE.Mesh(haloGeo, haloMat);
      h.position.set(lx, ly, lz);
      h.renderOrder = 2;
      hallGroup.add(h);
      haloMeshes.push(h);
    }

    root.add(hallGroup);
    state.hallGroup = hallGroup;
    state.haloMat = haloMat;
    state.haloMeshes = haloMeshes;
    state.hasHall = true;

    // Hide fallback 2.5D cutout, fallback vestibule, AND fallback front sill plinths (zero double-sill collision!)
    if (hallMesh) hallMesh.visible = false;
    if (vestibule && vestibule.group) vestibule.group.visible = false;
    for (const s of fallbackSills) {
      if (s) s.visible = false;
    }
  });

  /* --------------------------------------------------------------------------
     2. P0 HERO: SCULPTED MING BRONZE CENSER (zixiao_censer.glb)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_censer.glb?v=3', (gltf) => {
    if (isDisposed) { disposeTree(gltf?.scene); return; }
    const model = gltf.scene;
    let validCenser = false;
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name.startsWith('Censer_')) validCenser = true;
      obj.castShadow = obj.name !== 'Censer_Pagoda_Roof';
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        if (mn.includes('Stone') || mn.includes('Basalt')) {
          m.envMapIntensity = 0.16;
        } else if (mn.includes('Ember')) {
          m.envMapIntensity = 0.08;
          state.censerEmberMat = m;
        } else if (mn.includes('Bronze') || mn.includes('Gold')) {
          m.envMapIntensity = 0.92;
        }
        m.needsUpdate = true;
      }
    });
    if (!validCenser || !censer || !censer.group) { disposeTree(model); return; }

    for (const ch of censer.group.children) {
      const isWisp = ch.material === censer.incenseMat;
      const isHit = ch === censer.hitMesh;
      if (!isWisp && !isHit) ch.visible = false;
      // Lift incense wisps cleanly above the bronze pagoda louver vents so wisps curl gracefully around & above the eaves!
      if (isWisp) {
        ch.position.y = 4.48;
      }
    }
    // Expand hit volume to cover the entire 3.18m pagoda finial cleanly
    if (censer.hitMesh) {
      censer.hitMesh.scale.set(1.12, 1.24, 1.12);
      censer.hitMesh.position.y = 1.64;
    }

    model.name = 'ZixiaoCenserBlender3D';
    model.position.set(0.0, 0.0, 0.0);
    censer.group.add(model);
    state.censerModel = model;
    state.hasCenser = true;
  });

  /* --------------------------------------------------------------------------
     3. HIGH-CRAFT SCULPTED IMMORTAL SONG-SHANSHUI FLOATING CLIFF MASSIF (zixiao_cliff_island.glb v7)
        Soaring asymmetric guardian peaks + deep helical mountain keel + 3 cascading jade waterfalls
        + 3D silk cloud-ribbons + levitating satellite monoliths & Ming stone lanterns + ancient cliff pines!
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_cliff_island.glb?v=12', (gltf) => {
    if (isDisposed) { disposeTree(gltf?.scene); return; }
    const model = gltf.scene;
    let validIsland = false;
    const floatGroupSpecs = {
      Zixiao_Floating_Islet_L: { amp: 0.14, spd: 0.56, phase: 0.0 },
      Zixiao_Floating_Islet_R: { amp: 0.12, spd: 0.48, phase: 2.15 },
      Zixiao_Floating_Shards:  { amp: 0.18, spd: 0.68, phase: 4.10 }
    };
    model.traverse((obj) => {
      if (floatGroupSpecs[obj.name]) {
        const sp = floatGroupSpecs[obj.name];
        state.cliffFloatGroups.push({
          obj,
          baseY: obj.position.y,
          amp: sp.amp,
          spd: sp.spd,
          phase: sp.phase
        });
      }
      if (!obj.isMesh) return;
      if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
      obj.castShadow = obj.name.includes('Pine_Bark') || obj.name.includes('Lantern_');
      obj.receiveShadow = !obj.name.includes('Waterfall') && !obj.name.includes('CloudRibbon') && !obj.name.includes('GoldenLeaves');

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        if (mn.includes('CliffPine_Needles')) {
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
          // Gentle high-altitude Wudang mountain breeze sway on pine needle tips (uv.y = 0 stays anchored at twig!)
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uPineTime = cliffUniforms.uTime;
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 float swayW = clamp(uv.y, 0.0, 1.0);
                 swayW *= swayW;
                 float ph = position.x * 0.9 + position.z * 0.7 + position.y * 1.1;
                 transformed.x += sin(uPineTime * 1.45 + ph) * 0.026 * swayW;
                 transformed.y += cos(uPineTime * 1.15 + ph * 1.3) * 0.015 * swayW;`
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_pine_needles_v8';
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('CliffPine')) {
          m.envMapIntensity = 0.24;
          m.roughness = 0.90;
          m.metalness = 0.0;
          m.vertexColors = true;
          if (m.normalScale) m.normalScale.set(1.30, 1.30);
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('Cliff_Waterfall')) {
          obj.renderOrder = 2;
          m.side = THREE.DoubleSide;
          m.transparent = true;
          m.depthWrite = false;
          m.vertexColors = true;
          m.roughness = 0.18;
          m.metalness = 0.0;
          m.envMapIntensity = 0.55;
          if (m.map) {
            m.map.wrapS = THREE.ClampToEdgeWrapping;
            m.map.wrapT = THREE.RepeatWrapping;
          }
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uWfTime = cliffUniforms.uTime;
            shader.uniforms.uWfFog = cliffUniforms.uFogColor;
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;')
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vWfUv = uv;
                 vWfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                '#include <common>\nuniform float uWfTime;\nuniform vec3 uWfFog;\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;'
              )
              .replace(
                '#include <map_fragment>',
                `#ifdef USE_MAP
                   vec2 wfUv1 = vec2(vWfUv.x, vWfUv.y - uWfTime * 0.54);
                   vec2 wfUv2 = vec2(clamp(vWfUv.x + sin(vWfUv.y * 7.5 - uWfTime * 2.5) * 0.024, 0.02, 0.98), vWfUv.y * 1.62 - uWfTime * 0.86);
                   vec4 s1 = texture2D(map, wfUv1);
                   vec4 s2 = texture2D(map, wfUv2);
                   float foam = clamp(s1.a * 0.62 + s2.a * 0.54, 0.0, 1.0);
                   float glint = pow(clamp(s1.r * s2.r, 0.0, 1.0), 3.0) * 0.24;
                   vec3 wfCol = mix(s1.rgb, vec3(0.96, 0.99, 1.0), smoothstep(0.42, 0.90, foam) * 0.58) + vec3(glint);
                   // Soft mist dissolution at bottom plunge into valley clouds
                   float wfZ = vWfWorld.y - 3.60;
                   float plungeFade = smoothstep(-10.6, -4.8, wfZ);
                   float topFeather = smoothstep(0.0, 0.12, vWfUv.y);
                   diffuseColor.rgb = mix(uWfFog * 0.95, wfCol, 0.36 + 0.64 * plungeFade);
                   diffuseColor.a *= foam * topFeather * (0.28 + 0.72 * plungeFade) * 0.90;
                 #endif`
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_waterfall_v7';
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('Cliff_CloudRibbon')) {
          obj.renderOrder = 2;
          m.side = THREE.DoubleSide;
          m.transparent = true;
          m.depthWrite = false;
          m.vertexColors = true;
          m.roughness = 0.96;
          m.metalness = 0.0;
          m.envMapIntensity = 0.14;
          if (m.map) {
            m.map.wrapS = THREE.RepeatWrapping;
            m.map.wrapT = THREE.ClampToEdgeWrapping;
          }
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uCloudTime = cliffUniforms.uTime;
            shader.uniforms.uCloudFog = cliffUniforms.uFogColor;
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nuniform float uCloudTime;\nvarying vec2 vCrUv;')
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vCrUv = uv;
                 transformed.y += sin(position.x * 0.26 + uCloudTime * 0.42 + position.z * 0.18) * 0.16;`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nuniform float uCloudTime;\nuniform vec3 uCloudFog;\nvarying vec2 vCrUv;')
              .replace(
                '#include <map_fragment>',
                `#ifdef USE_MAP
                   vec2 crUv1 = vec2(vCrUv.x - uCloudTime * 0.026, vCrUv.y);
                   vec2 crUv2 = vec2(vCrUv.x * 1.45 + uCloudTime * 0.016, vCrUv.y);
                   vec4 c1 = texture2D(map, crUv1);
                   vec4 c2 = texture2D(map, crUv2);
                   float wispA = clamp(c1.a * 0.70 + c2.a * 0.42, 0.0, 1.0);
                   vec3 sunlitCrest = mix(uCloudFog * 0.95, vec3(0.99, 0.98, 0.96), (1.0 - smoothstep(0.15, 0.65, vCrUv.y)) * 0.72);
                   diffuseColor.rgb = mix(c1.rgb, sunlitCrest, 0.62);
                   diffuseColor.a *= wispA * 0.78;
                 #endif`
              )
              .replace(
                '#include <tonemapping_fragment>',
                `// Soft view-angle Fresnel edge fade so 3D silk cloud ribbons NEVER reveal hard oblique strip slices!
                 float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
                 float edgeSoft = smoothstep(0.06, 0.48, ndv);
                 gl_FragColor.a *= edgeSoft;
                 if (gl_FragColor.a < 0.008) discard;
                 #include <tonemapping_fragment>`
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_cloud_ribbon_v7';
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('Cliff_GoldenLeaves')) {
          obj.renderOrder = 3;
          obj.frustumCulled = false;
          // Group each disconnected 4-vert leaf quad via Union-Find so GPU shader tumbles & loops every leaf cleanly!
          const g = obj.geometry;
          const posAttr = g?.attributes?.position;
          if (posAttr && !g.attributes.aLeafCenter) {
            const vc = posAttr.count;
            const par = new Int32Array(vc);
            for (let i = 0; i < vc; i++) par[i] = i;
            const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
            const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[rb] = ra; };
            const idx = g.index;
            if (idx) {
              for (let i = 0; i < idx.count; i += 3) {
                const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
                unite(a, b); unite(b, c);
              }
            } else {
              for (let i = 0; i < vc; i += 3) {
                unite(i, i + 1); unite(i + 1, i + 2);
              }
            }
            const sumX = new Float32Array(vc), sumY = new Float32Array(vc), sumZ = new Float32Array(vc), cnt = new Int32Array(vc);
            for (let i = 0; i < vc; i++) {
              const r = find(i);
              sumX[r] += posAttr.getX(i);
              sumY[r] += posAttr.getY(i);
              sumZ[r] += posAttr.getZ(i);
              cnt[r] += 1;
            }
            const centers = new Float32Array(vc * 3);
            const seeds = new Float32Array(vc * 4);
            for (let i = 0; i < vc; i++) {
              const r = find(i);
              const inv = 1.0 / Math.max(1, cnt[r]);
              const cx = sumX[r] * inv, cy = sumY[r] * inv, cz = sumZ[r] * inv;
              centers[i * 3] = cx;
              centers[i * 3 + 1] = cy;
              centers[i * 3 + 2] = cz;
              const h1 = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + cz * 37.719) * 43758.5453) % 1.0;
              const h2 = Math.abs(Math.sin(cx * 39.346 + cy * 11.135 + cz * 83.155) * 24634.6345) % 1.0;
              const h3 = Math.abs(Math.sin(cx * 73.156 + cy * 52.235 + cz * 19.832) * 19283.7465) % 1.0;
              seeds[i * 4] = h1;                     // loop phase [0..1]
              seeds[i * 4 + 1] = 0.042 + h2 * 0.036; // gentle immortal float-down speed
              seeds[i * 4 + 2] = 1.6 + h3 * 1.8;     // flutter frequency
              seeds[i * 4 + 3] = 5.8 + h2 * 3.4;     // vertical loop span (meters)
            }
            g.setAttribute('aLeafCenter', new THREE.BufferAttribute(centers, 3));
            g.setAttribute('aLeafSeed', new THREE.BufferAttribute(seeds, 4));
          }
          m.side = THREE.DoubleSide;
          m.transparent = true;
          m.alphaTest = 0.05;
          m.depthWrite = false;
          m.vertexColors = true;
          m.roughness = 0.38;
          m.metalness = 0.14;
          m.emissive = new THREE.Color(0xffb830);
          m.emissiveIntensity = 0.42;
          m.envMapIntensity = 0.65;
          if (m.map) {
            m.map.wrapS = THREE.ClampToEdgeWrapping;
            m.map.wrapT = THREE.ClampToEdgeWrapping;
            m.map.anisotropy = 4;
          }
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uLeafTime = cliffUniforms.uTime;
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                 uniform float uLeafTime;
                 attribute vec3 aLeafCenter;
                 attribute vec4 aLeafSeed;
                 varying float vLeafFade;
                 varying float vLeafGlint;`
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 float lPhase = aLeafSeed.x;
                 float lSpd = aLeafSeed.y;
                 float lFreq = aLeafSeed.z;
                 float lSpan = aLeafSeed.w;
                 float dropFrac = fract(lPhase + uLeafTime * lSpd);
                 float ang1 = uLeafTime * lFreq + lPhase * 6.2831;
                 float ang2 = uLeafTime * (lFreq * 0.73) + lPhase * 12.566;
                 // Rotate leaf naturally around its own center (3D tumbling flutter in mountain breeze!)
                 vec3 rel = transformed - aLeafCenter;
                 float c1 = cos(ang1), s1 = sin(ang1);
                 rel.xz = mat2(c1, -s1, s1, c1) * rel.xz;
                 float c2 = cos(ang2), s2 = sin(ang2);
                 rel.yz = mat2(c2, -s2, s2, c2) * rel.yz;
                 // Sweeping mountain wind-stream drift (gentle inward-downward breeze off both peaks!)
                 float sideSign = aLeafCenter.x < 0.0 ? 1.0 : -1.0;
                 vec3 drift = vec3(
                   sin(ang2 * 0.55) * 0.58 + dropFrac * sideSign * 1.45,
                   (0.38 - dropFrac) * lSpan,
                   cos(ang1 * 0.48) * 0.42 + dropFrac * 0.55
                 );
                 transformed = aLeafCenter + rel + drift;
                 vLeafFade = smoothstep(0.0, 0.16, dropFrac) * (1.0 - smoothstep(0.76, 1.0, dropFrac));
                 vLeafGlint = pow(0.5 + 0.5 * sin(ang1 * 1.5 + ang2), 3.0);`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nvarying float vLeafFade;\nvarying float vLeafGlint;')
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                 diffuseColor.rgb += vec3(0.28, 0.20, 0.04) * vLeafGlint;
                 diffuseColor.a *= vLeafFade;`
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_golden_leaves_v73';
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('CliffLantern_Glow')) {
          m.emissive = new THREE.Color(0xff9c34);
          m.emissiveIntensity = 2.6;
          m.roughness = 0.30;
          state.cliffLanternGlowMats.push(m);
          m.needsUpdate = true;
          continue;
        }
        if (mn.includes('CliffLantern_Stone')) {
          m.roughness = 0.90;
          m.metalness = 0.0;
          m.envMapIntensity = 0.20;
          m.needsUpdate = true;
          continue;
        }
        // Main Wudang Song-Shanshui Quartzite Cliff Rock (portable linear COLOR_0 + ethereal dawn rim + linear mist!)
        m.envMapIntensity = 0.18;
        m.roughness = 0.92;
        m.metalness = 0.0;
        if (m.normalScale) m.normalScale.set(1.50, 1.50);
        m.vertexColors = true;
        m.transparent = true;
        m.depthWrite = true;
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uCliffTime = cliffUniforms.uTime;
          shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
               varying vec3 vCliffWorld;
               varying vec3 vCliffNormal;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               vCliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
               vCliffNormal = normalize(mat3(modelMatrix) * normal);`
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
               uniform float uCliffTime;
               uniform vec3 uCliffFog;
               varying vec3 vCliffWorld;
               varying vec3 vCliffNormal;
               float cHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
               float cNoise2(vec2 p) {
                 vec2 i = floor(p), f = fract(p);
                 f = f * f * (3.0 - 2.0 * f);
                 return mix(mix(cHash2(i), cHash2(i + vec2(1.0, 0.0)), f.x),
                            mix(cHash2(i + vec2(0.0, 1.0)), cHash2(i + vec2(1.0, 1.0)), f.x), f.y);
               }`
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
               vec3 wN = normalize(vCliffNormal);
               float cMacro = cNoise2(vCliffWorld.xz * 0.15 + vCliffWorld.y * 0.10);
               float cMid = cNoise2(vec2(vCliffWorld.x * 0.52 - vCliffWorld.z * 0.40, vCliffWorld.y * 0.62));
               vec3 rockTint = mix(vec3(0.84, 0.94, 0.94), vec3(1.08, 1.12, 1.06), cMacro * 0.58 + cMid * 0.42);
               diffuseColor.rgb *= rockTint;
               // Subtle Song-morning golden-jade rim glow along soaring peaks & sunlit ledges (仙山晨曦韵!)
               float peakH = smoothstep(0.5, 8.8, vCliffWorld.y);
               float upLit = smoothstep(0.32, 0.88, wN.y);
               diffuseColor.rgb += vec3(0.032, 0.036, 0.026) * upLit * (0.45 + 0.55 * peakH);`
            )
            .replace(
              '#include <tonemapping_fragment>',
              `// Organic rolling cloud-mist veiling in linear space BEFORE tonemapping/sRGB/fog (zero mobile dark band!)
               float cliffZ = vCliffWorld.y - 3.60;
               float cliffY = -66.52 - vCliffWorld.z;
               bool isFgIslet = (cliffY < -1.90);
               float mistStart = isFgIslet ? -4.85 : -5.40;
               float mistSpan  = isFgIslet ?  2.55 :  7.40;
               float mistMask = smoothstep(0.0, 1.0, clamp((mistStart - cliffZ) / mistSpan, 0.0, 1.0));
               float mistWave = 0.5 + 0.5 * sin(vCliffWorld.x * 0.20 - uCliffTime * 0.18 + vCliffWorld.z * 0.15);
               float rootMist = smoothstep(0.06, 0.94, mistMask + (mistWave - 0.5) * 0.22 * mistMask);
               // Subtle Fresnel celestial mist halo grazing peak silhouettes
               float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.8);
               float peakHalo = smoothstep(1.0, 8.5, vCliffWorld.y) * fres * 0.18;
               vec3 cloudCol = mix(uCliffFog * 0.95, vec3(0.90, 0.94, 0.96), 0.44);
               gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudCol, clamp(rootMist * 0.90 + peakHalo, 0.0, 0.96));
               float rootAlpha = 1.0 - smoothstep(0.68, 0.99, rootMist);
               if (rootAlpha < 0.03) discard;
               gl_FragColor.a *= rootAlpha;
               #include <tonemapping_fragment>`
            );
        };
        m.customProgramCacheKey = () => 'wudang_cliff_island_v12';
        m.needsUpdate = true;
      }
    });
    if (!validIsland) { disposeTree(model); return; }

    model.name = 'ZixiaoCliffIslandBlender3D';
    model.position.set(0.0, TERRACE2_Y, -66.52);
    root.add(model);
    state.cliffIsland = model;
    state.hasCliffIsland = true;
  });
  } // end ensureLoaded

  return {
    state,
    ensureLoaded,
    triggerSunSweep() {
      state.sunSweepVal = 1.0;
    },
    update({ t, dt = 0.016, camZ, camera, curFog, censerBoost = 0 }) {
      if (camZ < -16.0) ensureLoaded();
      state.sunSweepVal = Math.max(0, state.sunSweepVal - dt * 0.55);
      if (state.hallGroup) {
        const showHall3D = camZ < -36.0 && camZ > -122.0;
        state.hallGroup.visible = showHall3D;
        if (state.haloMat && showHall3D) {
          state.haloMat.uniforms.uTime.value = t;
          state.haloMat.uniforms.uBoost.value = state.sunSweepVal;
        }
        // Billboard all 4 palace lantern glow halos smoothly toward camera (zero oblique flat-card collapse!)
        if (showHall3D && camera && state.haloMeshes.length) {
          for (const hm of state.haloMeshes) {
            hm.lookAt(camera.position);
          }
        }
      }
      if (state.hallWarmLight) {
        state.hallWarmLight.intensity = (state.hasHall && camZ < -42.0 && camZ > -122.0)
          ? (6.2 + Math.sin(t * 2.1) * 0.45 + state.sunSweepVal * 4.5)
          : 0.0;
      }
      if (state.censerEmberMat) {
        state.censerEmberMat.emissiveIntensity = 1.65 + Math.sin(t * 2.8) * 0.25 + censerBoost * 2.8;
      }
      if (state.cliffIsland) {
        // Keep visible across Act 1, Bridge, Act 2 Hall, AND Rear Courtyard so rock foundation never disappears!
        const cliffVis = camZ > -126.0;
        state.cliffIsland.visible = cliffVis;
        cliffUniforms.uTime.value = t;
        if (curFog) cliffUniforms.uFogColor.value.copy(curFog);
        if (cliffVis) {
          for (const fg of state.cliffFloatGroups) {
            fg.obj.position.y = fg.baseY + Math.sin(t * fg.spd + fg.phase) * fg.amp;
          }
          for (let li = 0; li < state.cliffLanternGlowMats.length; li++) {
            state.cliffLanternGlowMats[li].emissiveIntensity = 2.45 + Math.sin(t * 2.3 + li * 1.9) * 0.42;
          }
        }
      }
    },
    dispose() {
      isDisposed = true;
      disposeTree(state.hallGroup);
      disposeTree(state.censerModel);
      disposeTree(state.cliffIsland);
      state.haloMat?.dispose?.();
    }
  };
}
