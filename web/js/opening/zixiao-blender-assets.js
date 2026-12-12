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
     3. HIGH-CRAFT SCULPTED SONG SHANSHUI FLOATING CLIFF MASSIF (zixiao_cliff_island.glb)
        Ax-cut Wudang quartzite cliff strata + baked cavity AO + moss ledges + 3D cliff pines
        + genuine world-space vertical cloud-sea mist dissolution (ZERO stretched UVs or painted grey fog!)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_cliff_island.glb?v=10', (gltf) => {
    if (isDisposed) { disposeTree(gltf?.scene); return; }
    const model = gltf.scene;
    let validIsland = false;
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
      obj.castShadow = obj.name.includes('Pine_Bark');
      obj.receiveShadow = true;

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
          m.roughness = 0.92;
          m.metalness = 0.0;
          m.vertexColors = true;
          if (m.normalScale) m.normalScale.set(1.30, 1.30);
          m.needsUpdate = true;
          continue;
        }
        // Main Wudang Quartzite Cliff Rock: preserve 85% of crisp 1024px domain-warped blue-grey quartzite + Scharr normal!
        m.envMapIntensity = 0.16;
        m.roughness = 0.94;
        m.metalness = 0.0;
        if (m.normalScale) m.normalScale.set(1.55, 1.55);
        m.vertexColors = false; // Read POINT-domain FLOAT_COLOR masks directly inside custom shader hook!
        m.transparent = true;
        m.depthWrite = true;
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uCliffTime = cliffUniforms.uTime;
          shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
               attribute vec3 color;
               varying vec3 vCliffMeta;
               varying vec3 vCliffWorld;
               varying vec3 vCliffNormal;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               vCliffMeta = color;
               vCliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
               vCliffNormal = normalize(mat3(modelMatrix) * normal);`
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
               uniform float uCliffTime;
               uniform vec3 uCliffFog;
               varying vec3 vCliffMeta;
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
               // Direct linear POINT-domain FLOAT_COLOR masks: AO(R) / shelf-moss(G) / deep-root-mist(B)
               float cAo = clamp(vCliffMeta.r, 0.20, 1.0);
               float cMoss = clamp(vCliffMeta.g, 0.0, 1.0);
               vec3 wN = normalize(vCliffNormal);
               // Subtle non-periodic world-space Song ink variation (breaks macro UV tiling cleanly without stripes!)
               float cMacro = cNoise2(vCliffWorld.xz * 0.16 + vCliffWorld.y * 0.11);
               float cMid = cNoise2(vec2(vCliffWorld.x * 0.55 - vCliffWorld.z * 0.42, vCliffWorld.y * 0.65));
               // Preserve 85% of the photorealistic 1024px Wudang quartzite rock texture (authentic cool teal-charcoal Ming stone balance, ZERO lavender/mauve!)
               vec3 rockTint = mix(vec3(0.72, 0.88, 0.87), vec3(0.98, 1.09, 1.04), cMacro * 0.58 + cMid * 0.42);
               vec3 baseRock = diffuseColor.rgb * rockTint * (0.38 + 0.68 * cAo);
               // Crisp cool mineral rim-catchlight on sunlit upward cliff facets (Song 斧劈皴 sharp stone planes)
               float upLit = smoothstep(0.35, 0.88, wN.y);
               baseRock = mix(baseRock, baseRock * vec3(1.12, 1.24, 1.20) + vec3(0.012, 0.020, 0.020), upLit * 0.42);
               // Deep cool ink-slate overhang shading on downward crags (pure cyan-charcoal, NEVER purple!)
               float underFace = 1.0 - smoothstep(-0.65, 0.05, wN.y);
               baseRock = mix(baseRock, baseRock * vec3(0.52, 0.72, 0.76), underFace * 0.54);
               // Rich emerald-jade cliff moss tucked naturally onto sunlit upper rock ledges
               vec3 mossCol = vec3(0.034, 0.124, 0.064);
               diffuseColor.rgb = mix(baseRock, mossCol * (0.62 + 0.54 * cAo), cMoss * 0.66);`
            )
            .replace(
              '#include <tonemapping_fragment>',
              `// Organic rolling cloud-mist veiling in linear space BEFORE tonemapping/sRGB/fog (zero mobile dark band!)
               float mistMask = clamp(vCliffMeta.b, 0.0, 1.0);
               float mistWave = 0.5 + 0.5 * sin(vCliffWorld.x * 0.22 - uCliffTime * 0.18 + vCliffWorld.z * 0.16);
               float rootMist = smoothstep(0.08, 0.92, mistMask + (mistWave - 0.5) * 0.22 * mistMask);
               vec3 cloudCol = mix(uCliffFog * 0.94, vec3(0.86, 0.91, 0.95), 0.42);
               gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudCol, rootMist * 0.88);
               float rootAlpha = 1.0 - smoothstep(0.62, 0.98, rootMist);
               if (rootAlpha < 0.03) discard;
               gl_FragColor.a *= rootAlpha;
               #include <tonemapping_fragment>`
            );
        };
        m.customProgramCacheKey = () => 'wudang_cliff_island_v11';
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
        state.cliffIsland.visible = camZ > -126.0;
        cliffUniforms.uTime.value = t;
        if (curFog) cliffUniforms.uFogColor.value.copy(curFog);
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
