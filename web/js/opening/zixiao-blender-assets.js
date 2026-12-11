import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Deferred 60fps Blender GLB Asset Manager for Act 2 (紫霄崇台 · 780M):
 *   1. /models/zixiao_main_hall.glb    — True 3D Double-Eave Ming Imperial Palace Hall (15.7k tris, 9 meshes, 1.16 MB)
 *   2. /models/zixiao_censer.glb       — Sculpted Ming Cast-Bronze Hexagonal Censer (6.5k tris, 3 meshes, 0.54 MB)
 *   3. /models/zixiao_cliff_island.glb — Song Shanshui Floating Mountain Cliff-Island Base (4.7k tris, 1 mesh, 0.30 MB)
 *
 * Trees & Zhanqi Peak mountain backdrop intentionally use our seam-free real photographic Wudang
 * cypress cutouts & 110° panoramic ridge arc with continuous smoothstep atmospheric approach fades
 * (ZERO sudden pop-in while crossing Taiji Cloud Bridge!).
 * Total Act 2 Blender payload: ~2.0 MB, 13 draw calls, ~26.9k tris.
 */
export function attachZixiaoBlenderAssets({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  censer,
  hallMesh,
  vestibule
}) {
  const loader = new GLTFLoader();
  const hallBaseY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m flush with upper Sumeru terrace!

  const state = {
    hasHall: false,
    hasCenser: false,
    hasCliffIsland: false,
    hallGroup: null,
    censerModel: null,
    cliffIsland: null,
    haloMat: null
  };

  /* --------------------------------------------------------------------------
     1. P0 HERO: TRUE 3D 紫霄大殿 (zixiao_main_hall.glb)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_main_hall.glb?v=2', (gltf) => {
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
          m.envMapIntensity = 0.22;
        } else if (mn.includes('CinnabarPillar')) {
          m.envMapIntensity = 0.28;
        } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
          m.envMapIntensity = 0.72;
        } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
          m.envMapIntensity = 0.52;
        } else if (mn.includes('LanternSilk')) {
          m.envMapIntensity = 0.10;
        } else {
          m.envMapIntensity = 0.25;
        }
        m.needsUpdate = true;
      }
    });

    if (!validHall) return;

    const hallGroup = new THREE.Group();
    hallGroup.name = 'ZixiaoMainHallBlender3D';
    hallGroup.position.set(0.0, hallBaseY, HALL_Z);
    hallGroup.add(model);

    // Subtle zero-seam warm candlelight glow halos around the 4 interior hexagonal palace lanterns
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float r = length((vUv - 0.5) * 2.0);
          if (r > 1.0) discard;
          float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
          float softEdge = 1.0 - smoothstep(0.22, 1.0, r);
          float a = exp(-r * r * 4.2) * softEdge * 0.28 * flick;
          gl_FragColor = vec4(1.0, 0.68, 0.26, a);
        }
      `
    });
    const haloGeo = new THREE.PlaneGeometry(2.3, 2.3);
    for (const [lx, ly, lz] of [[-1.88, 3.24, -2.55], [1.88, 3.24, -2.55], [-1.68, 3.10, -6.35], [1.68, 3.10, -6.35]]) {
      const h = new THREE.Mesh(haloGeo, haloMat);
      h.position.set(lx, ly, lz + 0.03);
      h.renderOrder = 2;
      hallGroup.add(h);
    }

    root.add(hallGroup);
    state.hallGroup = hallGroup;
    state.haloMat = haloMat;
    state.hasHall = true;

    if (hallMesh) hallMesh.visible = false;
    if (vestibule && vestibule.group) vestibule.group.visible = false;
  });

  /* --------------------------------------------------------------------------
     2. P0 HERO: SCULPTED MING BRONZE CENSER (zixiao_censer.glb)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_censer.glb?v=2', (gltf) => {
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
        } else if (mn.includes('Bronze') || mn.includes('Gold')) {
          m.envMapIntensity = 0.92;
        }
        m.needsUpdate = true;
      }
    });
    if (!validCenser || !censer || !censer.group) return;

    for (const ch of censer.group.children) {
      const isWisp = ch.material === censer.incenseMat;
      const isHit = ch === censer.hitMesh;
      if (!isWisp && !isHit) ch.visible = false;
    }
    model.name = 'ZixiaoCenserBlender3D';
    model.position.set(0.0, 0.0, 0.0);
    censer.group.add(model);
    state.censerModel = model;
    state.hasCenser = true;
  });

  /* --------------------------------------------------------------------------
     3. FLOATING MOUNTAIN CLIFF-ISLAND BASE (zixiao_cliff_island.glb)
        Song Shanshui ax-cut karst floating peak cradling Act 2 Terrace above clouds!
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_cliff_island.glb?v=2', (gltf) => {
    const model = gltf.scene;
    let validIsland = false;
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
      obj.castShadow = false;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        m.envMapIntensity = 0.08;
        m.roughness = 0.94;
        m.metalness = 0.01;
        m.needsUpdate = true;
      }
    });
    if (!validIsland) return;

    model.name = 'ZixiaoCliffIslandBlender3D';
    model.position.set(0.0, TERRACE2_Y, -66.52);
    root.add(model);
    state.cliffIsland = model;
    state.hasCliffIsland = true;
  });

  return {
    state,
    update({ t, camZ }) {
      // Keep 3D Hall & Floating Cliff Island continuously mounted from the start so they emerge
      // naturally through distance fog with ZERO pop-in, culling strictly behind camera in Act 3!
      if (state.hallGroup) {
        state.hallGroup.visible = camZ > -118.0;
        if (state.haloMat) state.haloMat.uniforms.uTime.value = t;
      }
      if (state.cliffIsland) {
        state.cliffIsland.visible = camZ > -108.0;
      }
    }
  };
}
