/**
 * Wudang Craft Atelier — Sculpted Ming Lacquer & Cast-Bronze Sumeru Turntable,
 * Procedural Feishu Cloud-Cradle Fallback & Studio Floor Mist Halo
 */

import * as THREE from 'three';
import type { PlinthTopMaps } from './vitrine-materials';
import type { VitrinePbrMaps } from './types';

/** Build a crisp chamfered Ming architectural trim ring via LatheGeometry. */
function createChamferedRingGeo(
  rInner: number,
  rOuter: number,
  yBottom: number,
  yTop: number,
  chamfer: number,
  radialSegments = 72,
): THREE.LatheGeometry {
  const c = Math.min(chamfer, (yTop - yBottom) * 0.42, (rOuter - rInner) * 0.42);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, yBottom),
    new THREE.Vector2(rOuter - c, yBottom),
    new THREE.Vector2(rOuter, yBottom + c),
    new THREE.Vector2(rOuter, yTop - c),
    new THREE.Vector2(rOuter - c, yTop),
    new THREE.Vector2(rInner, yTop),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Build a curved, beveled, openwork Ming double-scroll Ruyi cloud cartouche plaque
 * (`如意卷云束腰铜饰`) bent cylindrically to hug the concave cinnabar Sumeru waist.
 */
function createRuyiCartoucheGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, -0.07);
  shape.lineTo(0.032, -0.07);
  shape.bezierCurveTo(0.058, -0.066, 0.098, -0.068, 0.106, -0.088);
  shape.bezierCurveTo(0.112, -0.104, 0.094, -0.116, 0.072, -0.116);
  shape.quadraticCurveTo(0.054, -0.124, 0.072, -0.132);
  shape.bezierCurveTo(0.094, -0.132, 0.112, -0.144, 0.106, -0.16);
  shape.bezierCurveTo(0.098, -0.18, 0.058, -0.182, 0.032, -0.178);
  shape.lineTo(0.0, -0.178);
  shape.lineTo(-0.032, -0.178);
  shape.bezierCurveTo(-0.058, -0.182, -0.098, -0.18, -0.106, -0.16);
  shape.bezierCurveTo(-0.112, -0.144, -0.094, -0.132, -0.072, -0.132);
  shape.quadraticCurveTo(-0.054, -0.124, -0.072, -0.116);
  shape.bezierCurveTo(-0.094, -0.116, -0.112, -0.104, -0.106, -0.088);
  shape.bezierCurveTo(-0.098, -0.068, -0.058, -0.066, -0.032, -0.07);
  shape.closePath();

  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      const cy = -0.124 + sy * 0.031;
      const hole = new THREE.Path();
      hole.absellipse(sx * 0.064, cy, 0.017, 0.011, 0, Math.PI * 2, false, 0);
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });

  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const yNorm = (y + 0.124) / 0.058;
      const rWaist = 1.088 + yNorm * yNorm * 0.008;
      const r = rWaist + z;
      const ang = x / rWaist;
      pos.setXYZ(i, Math.sin(ang) * r, y, Math.cos(ang) * r);
    }
    pos.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/** Raised central sculpted bronze pearl-spine bar centered inside each Ruyi waist plaque. */
function createRuyiSpineGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.068);
  shape.quadraticCurveTo(0.012, -0.095, 0.016, -0.124);
  shape.quadraticCurveTo(0.012, -0.153, 0, -0.18);
  shape.quadraticCurveTo(-0.012, -0.153, -0.016, -0.124);
  shape.quadraticCurveTo(-0.012, -0.095, 0, -0.068);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 8,
  });

  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const yNorm = (y + 0.124) / 0.058;
      const rWaist = 1.092 + yNorm * yNorm * 0.008;
      const r = rWaist + z;
      const ang = x / rWaist;
      pos.setXYZ(i, Math.sin(ang) * r, y, Math.cos(ang) * r);
    }
    pos.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create the bespoke Wudang Ming Lacquer & Cast-Bronze Sumeru Turntable
 * (`武当玄漆鎏金八卦须弥展台`, height 0.34, top gallery surface flush at Y = 0.000).
 */
export function buildSumeruTurntable(
  plinthTopMaps: PlinthTopMaps,
  pbrMaps: VitrinePbrMaps,
): {
  readonly group: THREE.Group;
  readonly bronzeMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();
  group.name = 'Wudang_Sumeru_Turntable';

  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1218,
    roughness: 0.45,
    metalness: 0.07,
    clearcoat: 0.28,
    clearcoatRoughness: 0.34,
    bumpMap: pbrMaps.lacquerGrainBump ?? null,
    bumpScale: 0.003,
    envMapIntensity: 0.74,
  });

  const cinnabarBandMat = new THREE.MeshPhysicalMaterial({
    color: 0x6f1e18,
    roughness: 0.44,
    metalness: 0.05,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    bumpMap: pbrMaps.lacquerGrainBump ?? null,
    bumpScale: 0.003,
    envMapIntensity: 0.8,
  });

  const topDiskMat = new THREE.MeshPhysicalMaterial({
    map: plinthTopMaps.map,
    roughness: plinthTopMaps.roughnessMap ? 1.0 : 0.44,
    roughnessMap: plinthTopMaps.roughnessMap,
    bumpMap: plinthTopMaps.bumpMap,
    bumpScale: 0.01,
    metalness: 0.28,
    clearcoat: 0.24,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.98,
  });

  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0a85c,
    roughness: pbrMaps.bronzeRough ? 0.84 : 0.32,
    roughnessMap: pbrMaps.bronzeRough ?? null,
    bumpMap: pbrMaps.bronzeBump ?? null,
    bumpScale: 0.006,
    metalness: 0.9,
    clearcoat: 0.14,
    clearcoatRoughness: 0.28,
    emissive: 0x201506,
    emissiveIntensity: 0.07,
    envMapIntensity: 1.24,
  });

  const sumeruProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(1.22, -0.34),
    new THREE.Vector2(1.22, -0.332),
    new THREE.Vector2(1.298, -0.326),
    new THREE.Vector2(1.304, -0.306),
    new THREE.Vector2(1.292, -0.296),
    new THREE.Vector2(1.268, -0.278),
    new THREE.Vector2(1.224, -0.254),
    new THREE.Vector2(1.168, -0.228),
    new THREE.Vector2(1.124, -0.208),
    new THREE.Vector2(1.104, -0.194),
    new THREE.Vector2(1.094, -0.184),
    new THREE.Vector2(1.086, -0.154),
    new THREE.Vector2(1.083, -0.124),
    new THREE.Vector2(1.086, -0.094),
    new THREE.Vector2(1.094, -0.064),
    new THREE.Vector2(1.116, -0.052),
    new THREE.Vector2(1.148, -0.036),
    new THREE.Vector2(1.17, -0.022),
    new THREE.Vector2(1.168, -0.008),
    new THREE.Vector2(1.152, -0.002),
    new THREE.Vector2(1.146, -0.008),
  ];
  const sumeruBody = new THREE.Mesh(new THREE.LatheGeometry(sumeruProfile, 72), lacquerMat);
  sumeruBody.name = 'Sumeru_Lacquer_Body';
  sumeruBody.receiveShadow = true;

  const topDial = new THREE.Mesh(new THREE.CircleGeometry(1.15, 72), topDiskMat);
  topDial.name = 'Bagua_Top_Dial';
  topDial.rotation.x = -Math.PI * 0.5;
  topDial.position.y = 0.0;
  topDial.receiveShadow = true;

  const cinnabarProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.092, -0.185),
    new THREE.Vector2(1.097, -0.18),
    new THREE.Vector2(1.091, -0.152),
    new THREE.Vector2(1.088, -0.124),
    new THREE.Vector2(1.091, -0.096),
    new THREE.Vector2(1.097, -0.068),
    new THREE.Vector2(1.092, -0.063),
  ];
  const cinnabarBand = new THREE.Mesh(
    new THREE.LatheGeometry(cinnabarProfile, 72),
    cinnabarBandMat,
  );
  cinnabarBand.name = 'Sumeru_Cinnabar_Waist';
  cinnabarBand.receiveShadow = true;

  const topBezelRing = new THREE.Mesh(
    createChamferedRingGeo(1.148, 1.186, -0.022, 0.0045, 0.0055),
    bronzeMat,
  );
  topBezelRing.name = 'Sumeru_Top_Cornice_Ring';

  const waistUpperRing = new THREE.Mesh(
    createChamferedRingGeo(1.092, 1.132, -0.068, -0.052, 0.0042),
    bronzeMat,
  );
  waistUpperRing.name = 'Sumeru_Waist_Upper_Molding';

  const waistLowerRing = new THREE.Mesh(
    createChamferedRingGeo(1.092, 1.128, -0.196, -0.18, 0.0042),
    bronzeMat,
  );
  waistLowerRing.name = 'Sumeru_Waist_Lower_Molding';

  const footRing = new THREE.Mesh(
    createChamferedRingGeo(1.27, 1.314, -0.338, -0.304, 0.006),
    bronzeMat,
  );
  footRing.name = 'Sumeru_Foot_Molding';

  const plaqueInst = new THREE.InstancedMesh(createRuyiCartoucheGeo(), bronzeMat, 8);
  plaqueInst.name = 'Sumeru_Ruyi_Waist_Plaques';
  plaqueInst.receiveShadow = true;

  const spineInst = new THREE.InstancedMesh(createRuyiSpineGeo(), bronzeMat, 8);
  spineInst.name = 'Sumeru_Ruyi_Spine_Beads';
  spineInst.receiveShadow = true;

  const studGeo = new THREE.CylinderGeometry(0.014, 0.021, 0.009, 8);
  const studInst = new THREE.InstancedMesh(studGeo, bronzeMat, 8);
  studInst.name = 'Bagua_Compass_Studs';
  studInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const theta = (i + 0.5) * (Math.PI / 4);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, theta, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plaqueInst.setMatrixAt(i, dummy.matrix);
    spineInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cosT * 1.106, 0.0035, sinT * 1.106);
    dummy.rotation.set(0, -theta + Math.PI / 8, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    studInst.setMatrixAt(i, dummy.matrix);
  }
  plaqueInst.instanceMatrix.needsUpdate = true;
  spineInst.instanceMatrix.needsUpdate = true;
  studInst.instanceMatrix.needsUpdate = true;

  group.add(
    sumeruBody,
    topDial,
    cinnabarBand,
    topBezelRing,
    waistUpperRing,
    waistLowerRing,
    footRing,
    plaqueInst,
    spineInst,
    studInst,
  );

  return { group, bronzeMat };
}

/**
 * Sleek procedural Ming bronze cloud-cradle fallback shown inside `flightStandGroup`
 * before `/models/vitrine_feishu_stand.glb` completes loading or if offline.
 */
export function buildProceduralFeishuStandFallback(bronzeMat: THREE.Material): THREE.Group {
  const fb = new THREE.Group();
  fb.name = 'Feishu_Stand_Fallback';

  const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.165, 0.045, 8), bronzeMat);
  baseFoot.position.set(0, 0.0225, -0.18);
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.032, 16), bronzeMat);
  baseCollar.position.set(0, 0.06, -0.18);

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, -0.18),
    new THREE.Vector3(0, 0.22, -0.24),
    new THREE.Vector3(0, 0.42, -0.12),
    new THREE.Vector3(0, 0.558, 0.0),
  ]);
  const stemMesh = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 28, 0.019, 12, false),
    bronzeMat,
  );
  stemMesh.castShadow = true;

  const curlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.21, -0.235),
    new THREE.Vector3(0.045, 0.26, -0.25),
    new THREE.Vector3(0.075, 0.305, -0.21),
    new THREE.Vector3(0.048, 0.325, -0.17),
  ]);
  const curlMesh = new THREE.Mesh(new THREE.TubeGeometry(curlCurve, 18, 0.01, 8, false), bronzeMat);

  const cupProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.548),
    new THREE.Vector2(0.022, 0.552),
    new THREE.Vector2(0.046, 0.562),
    new THREE.Vector2(0.062, 0.574),
    new THREE.Vector2(0.054, 0.576),
    new THREE.Vector2(0.026, 0.565),
    new THREE.Vector2(0.0, 0.562),
  ];
  const cradleCup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 24), bronzeMat);

  fb.add(baseFoot, baseCollar, stemMesh, curlMesh, cradleCup);
  return fb;
}

/**
 * Grounded museum studio shadow-catcher & subtle warm/cool Wudang incense-mist halo
 * sitting directly underneath the turntable base (`Y = -0.345`).
 */
export function createStudioFloorHalo(): {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCoolMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCoolMix;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        float aoMask = 1.0 - smoothstep(0.30, 0.50, r);
        float aoAlpha = aoMask * aoMask * 0.84;

        float ringIn = smoothstep(0.34, 0.46, r);
        float ringOut = 1.0 - smoothstep(0.46, 0.78, r);
        float halo = ringIn * ringOut;
        float haloAlpha = halo * halo * 0.11;

        vec3 warmHalo = mix(vec3(0.24, 0.10, 0.06), vec3(0.40, 0.28, 0.13), smoothstep(0.38, 0.64, r));
        vec3 coolHalo = mix(vec3(0.06, 0.13, 0.20), vec3(0.15, 0.32, 0.42), smoothstep(0.38, 0.64, r));
        vec3 mistCol = mix(warmHalo, coolHalo, uCoolMix);
        vec3 shadowCol = vec3(0.012, 0.015, 0.022);

        float totalAlpha = clamp(aoAlpha + haloAlpha, 0.0, 0.88);
        float glowShare = haloAlpha / max(0.0001, aoAlpha + haloAlpha);
        vec3 finalCol = mix(shadowCol, mistCol, glowShare);

        gl_FragColor = vec4(finalCol, totalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), material);
  mesh.name = 'Studio_Floor_Mist_Halo';
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = -0.345;
  return { mesh, material };
}
