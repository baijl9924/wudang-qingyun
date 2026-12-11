import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Deferred 60fps Blender GLB Asset Manager for Act 2 (紫霄崇台 · 780M):
 *   1. /models/zixiao_main_hall.glb  — True 3D Double-Eave Ming Imperial Palace Hall (15.7k tris, 9 meshes, 1.18 MB)
 *   2. /models/zixiao_censer.glb     — Sculpted Ming Cast-Bronze Hexagonal Censer (6.5k tris, 3 meshes, 0.61 MB)
 *   3. /models/wudang_cypress.glb    — Ancient 3D Wudang Cypress instantiated x8 via THREE.InstancedMesh (2 draw calls, 0.34 MB)
 *
 * Total Act 2 Blender payload: 2.14 MB, 14 draw calls, ~24.8k base tris.
 * Loaded asynchronously in the background (never blocks landing preloader) and culled outside Act 2.
 */
export function attachZixiaoBlenderAssets({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  censer,
  hallMesh,
  vestibule,
  cypressMeshes
}) {
  const loader = new GLTFLoader();
  const hallBaseY = TERRACE2_Y + STEP_RISE_TOTAL; // 5.32m flush with upper Sumeru terrace!

  const state = {
    hasHall: false,
    hasCenser: false,
    hasCypress: false,
    hallGroup: null,
    cypressGroup: null,
    censerModel: null,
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

      // Shadow budget: cast shadows only from major silhouette hulls (Walls/Columns & Double Roofs)
      const isMajor = obj.name === 'Hall_Walls_Columns' || obj.name === 'Hall_Roof_Lower' || obj.name === 'Hall_Roof_Upper';
      obj.castShadow = isMajor;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        const mn = m.name || '';
        // Calibrate HDRI envMapIntensity per surface so indoor dark wood/floor stay warm & glare-free
        // while peacock-blue glazed tiles & antique gold plaque frames catch subtle morning gleam!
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

    // Retire legacy 2.5D cutout plane & procedural vestibule once true 3D Blender Hall is live!
    if (hallMesh) hallMesh.visible = false;
    if (vestibule && vestibule.group) vestibule.group.visible = false;
  });

  /* --------------------------------------------------------------------------
     2. P0 HERO: SCULPTED MING BRONZE CENSER (zixiao_censer.glb)
     -------------------------------------------------------------------------- */
  loader.load('/models/zixiao_censer.glb?v=1', (gltf) => {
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
          m.envMapIntensity = 0.16; // zero lavender cast on carved stone plinth
        } else if (mn.includes('Bronze') || mn.includes('Gold')) {
          m.envMapIntensity = 0.92;
        }
        m.needsUpdate = true;
      }
    });
    if (!validCenser || !censer || !censer.group) return;

    // Hide legacy Three.js procedural censer meshes while preserving live hitbox & incense smoke wisps!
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
     3. P1 HERO: INSTANCED 3D ANCIENT WUDANG CYPRESSES (wudang_cypress.glb -> 2 Draw Calls!)
     -------------------------------------------------------------------------- */
  loader.load('/models/wudang_cypress.glb?v=2', (gltf) => {
    let trunkMesh = null;
    let foliageMesh = null;
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === 'Cypress_Trunk') trunkMesh = obj;
      else if (obj.name === 'Cypress_Foliage') foliageMesh = obj;
    });
    if (!trunkMesh || !foliageMesh) return;

    // Tune bark & alpha-clipped evergreen foliage materials cleanly to Song morning palette
    const trunkMat = trunkMesh.material;
    if (trunkMat) {
      trunkMat.envMapIntensity = 0.18;
      trunkMat.roughness = 0.92;
      trunkMat.needsUpdate = true;
    }
    const folMat = foliageMesh.material;
    if (folMat) {
      folMat.alphaTest = 0.42;
      folMat.transparent = false;
      folMat.depthWrite = true;
      folMat.side = THREE.DoubleSide;
      folMat.envMapIntensity = 0.22;
      folMat.roughness = 0.88;
      folMat.needsUpdate = true;
    }

    // 8 majestic ancient Wudang cypresses placed strictly OUTSIDE cloisters (|x| >= 20m) & BEHIND hall (z <= -102m)!
    // Zero geometric overlap with cloister roofs (|x| <= 14.88), Sumeru terrace (|x| <= 15.12), or Hall eaves!
    const treePlacements = [
      { pos: [-21.4, TERRACE2_Y - 0.6,  -75.2], rotY: 0.40, sx: 0.86, sy: 0.88, sz: 0.86 },
      { pos: [-21.8, TERRACE2_Y + 0.1,  -88.4], rotY: 2.15, sx: 0.96, sy: 0.98, sz: 0.94 },
      { pos: [-19.4, TERRACE2_Y + 1.0, -102.6], rotY: 3.90, sx: 1.08, sy: 1.14, sz: 1.06 },
      { pos: [-25.6, TERRACE2_Y + 2.2, -109.0], rotY: 1.10, sx: 1.18, sy: 1.22, sz: 1.15 },
      { pos: [ 21.6, TERRACE2_Y - 0.6,  -75.8], rotY: 1.85, sx: 0.88, sy: 0.90, sz: 0.88 },
      { pos: [ 22.0, TERRACE2_Y + 0.1,  -88.8], rotY: 3.60, sx: 0.98, sy: 1.02, sz: 0.96 },
      { pos: [ 19.6, TERRACE2_Y + 1.0, -103.0], rotY: 5.10, sx: 1.10, sy: 1.16, sz: 1.08 },
      { pos: [ 25.8, TERRACE2_Y + 2.2, -109.4], rotY: 0.75, sx: 1.16, sy: 1.20, sz: 1.14 }
    ];

    const count = treePlacements.length;
    const instTrunk = new THREE.InstancedMesh(trunkMesh.geometry, trunkMat, count);
    const instFoliage = new THREE.InstancedMesh(foliageMesh.geometry, folMat, count);
    instTrunk.castShadow = false;
    instTrunk.receiveShadow = true;
    instFoliage.castShadow = false;
    instFoliage.receiveShadow = true;

    const dummy = new THREE.Object3D();
    treePlacements.forEach((tp, idx) => {
      dummy.position.set(tp.pos[0], tp.pos[1], tp.pos[2]);
      dummy.rotation.set(0, tp.rotY, 0);
      dummy.scale.set(tp.sx, tp.sy, tp.sz);
      dummy.updateMatrix();
      instTrunk.setMatrixAt(idx, dummy.matrix);
      instFoliage.setMatrixAt(idx, dummy.matrix);
    });
    instTrunk.instanceMatrix.needsUpdate = true;
    instFoliage.instanceMatrix.needsUpdate = true;
    instTrunk.frustumCulled = false;
    instFoliage.frustumCulled = false;

    const cypressGroup = new THREE.Group();
    cypressGroup.name = 'ZixiaoCypressesInstanced3D';
    cypressGroup.add(instTrunk, instFoliage);
    root.add(cypressGroup);
    state.cypressGroup = cypressGroup;
    state.hasCypress = true;

    // Retire legacy 2D billboard tree cards cleanly once 3D InstancedMesh forest is live!
    if (Array.isArray(cypressMeshes)) {
      for (const cm of cypressMeshes) cm.visible = false;
    }
  });

  return {
    state,
    update({ t, camZ }) {
      const inAct2Range = camZ < -42.0 && camZ > -118.0;
      if (state.hallGroup) {
        state.hallGroup.visible = inAct2Range;
        if (state.haloMat) state.haloMat.uniforms.uTime.value = t;
      }
      if (state.cypressGroup) {
        state.cypressGroup.visible = camZ < -42.0 && camZ > -114.0;
      }
    }
  };
}
