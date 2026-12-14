import * as THREE from 'three';
import type { SanctuaryMaterials } from '../craft/materials';
import { addMergedByMaterial } from '../craft/geometry-utils';
import type { VirtualPointLight } from '../craft/point-light-pool';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { buildMingCourtyardLantern } from './zixiao-craft';

export interface BuildZixiaoMountainGateFacadeOptions {
  readonly plazaGroup: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly STAIR_Z1: number;
  readonly materials: SanctuaryMaterials;
  readonly fogAct1?: THREE.Color | null;
  readonly basaltMat: THREE.Material;
  readonly darkBronzeMat: THREE.Material;
  readonly amberLanternMat: THREE.Material;
  readonly carvedBalMat: THREE.Material;
}

export interface ZixiaoMountainGateFacade {
  readonly group: THREE.Group;
  update(t: number, curFog: THREE.Color | null | undefined, camZ: number): void;
}

type CloudSeaFloorShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uTime: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
  };
};

type CloudPuffShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uOpacity: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
  };
};

interface AnimatedPuffEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: CloudPuffShaderMat;
  readonly baseX: number;
  readonly baseOp: number;
  readonly spd: number;
}

function makeGatePlaqueTex(title = '紫  霄  福  地', sub = '武当皇家道观 · 780M'): THREE.Texture {
  if (typeof document === 'undefined') {
    const empty = new THREE.DataTexture(new Uint8Array([20, 17, 16, 255]), 1, 1);
    empty.colorSpace = THREE.SRGBColorSpace;
    empty.needsUpdate = true;
    return empty;
  }

  const W = 1024;
  const H = 384;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  const paint = (): void => {
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0e0b09');
    grad.addColorStop(0.5, '#080605');
    grad.addColorStop(1, '#0d0a08');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#c59d4f';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = 'rgba(197, 157, 79, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 132px "WudangSerif", "Noto Serif SC", "Songti SC", Georgia, serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillText(title, W * 0.5 + 4, H * 0.46 + 5);
    const gText = ctx.createLinearGradient(0, H * 0.24, 0, H * 0.66);
    gText.addColorStop(0, '#f0d48f');
    gText.addColorStop(0.55, '#cca250');
    gText.addColorStop(1, '#9c742e');
    ctx.fillStyle = gText;
    ctx.fillText(title, W * 0.5, H * 0.46);

    ctx.font = '500 32px "WudangSerif", "Noto Serif SC", "Songti SC", serif';
    ctx.fillStyle = 'rgba(218, 188, 126, 0.80)';
    ctx.fillText(sub, W * 0.5, H * 0.78);
  };
  paint();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        paint();
        tex.needsUpdate = true;
      })
      .catch(() => {});
  }
  return tex;
}

/**
 * Monumental Ming Imperial Mountain Gate Facade, Fortress Terrace Masonry & Glazed Wing-Walls
 * (紫霄福地山门正阙 + 须弥座台城城垣 + 东西琉璃红墙翼垣 + 门前宫灯).
 */
export function buildZixiaoMountainGateFacade({
  plazaGroup,
  TERRACE2_Y,
  STAIR_Z1,
  materials,
  fogAct1,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat,
}: BuildZixiaoMountainGateFacadeOptions): ZixiaoMountainGateFacade {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    bronzeMat,
    timberMat,
    glazedTileMat,
    glazedEaveMats,
    cloudPuffTexs,
    cloudSeaRealTex,
    makeMingCurvedEaveGeo,
  } = materials;
  const eaveMats: THREE.Material[] = [...glazedEaveMats];

  const grp = new THREE.Group();
  grp.name = 'ZixiaoMountainGateFacade';
  plazaGroup.add(grp);

  const ARCH_FRONT_Z = STAIR_Z1;
  const ARCH_MID_Z = STAIR_Z1 - 0.36;
  const RETAIN_FRONT_Z = -66.52;
  const WING_WALL_Z = -67.38;

  /* --------------------------------------------------------------------------
     1. REFINED PALE LIMESTONE ARCH MOLDING, DADO PLINTH, DOUGONG FRIEZE & PLAQUE
     -------------------------------------------------------------------------- */
  const archFrameShape = new THREE.Shape();
  archFrameShape.moveTo(-3.14, 0);
  archFrameShape.lineTo(-3.14, 3.1);
  archFrameShape.absarc(0, 3.1, 3.14, Math.PI, 0, true);
  archFrameShape.lineTo(3.14, 0);
  archFrameShape.lineTo(2.85, 0);
  archFrameShape.lineTo(2.85, 3.1);
  archFrameShape.absarc(0, 3.1, 2.85, 0, Math.PI, false);
  archFrameShape.lineTo(-2.85, 0);
  archFrameShape.closePath();
  const archFrameGeo = new THREE.ExtrudeGeometry(archFrameShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  // Sleek sunlit carved pale weathered limestone archway molding & delicate radial voussoirs (matching BOTH Target A & Target B's refined Ming palace arch rim!)
  const gateArchStoneMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: materials.stoneRough,
    color: 0xc2bab0,
    emissive: new THREE.Color(0x28241e),
    emissiveIntensity: 0.22,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const archFrame = new THREE.Mesh(archFrameGeo, gateArchStoneMat);
  archFrame.position.set(0, TERRACE2_Y, ARCH_FRONT_Z - 0.02);
  archFrame.receiveShadow = true;
  grp.add(archFrame);

  // Refined slim 3D beveled radial limestone arch voussoirs & graceful keystone with fine mortar seams (ZERO clunky grey fortress blocks!)
  const voussoirCount = 19;
  const voussoirShape = new THREE.Shape();
  voussoirShape.moveTo(-0.14, -0.14);
  voussoirShape.lineTo(0.14, -0.14);
  voussoirShape.lineTo(0.17, 0.15);
  voussoirShape.lineTo(-0.17, 0.15);
  voussoirShape.closePath();
  const voussoirGeo = new THREE.ExtrudeGeometry(voussoirShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  voussoirGeo.translate(0, 0, -0.09);
  const instVoussoir = new THREE.InstancedMesh(voussoirGeo, gateArchStoneMat, voussoirCount);
  instVoussoir.castShadow = true;
  instVoussoir.receiveShadow = true;
  const voussoirJointGeo = new THREE.BoxGeometry(0.022, 0.3, 0.2);
  const instVoussoirJoint = new THREE.InstancedMesh(
    voussoirJointGeo,
    new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.96 }),
    voussoirCount - 1,
  );
  const vDummy = new THREE.Object3D();
  for (let i = 0; i < voussoirCount; i++) {
    const ang = (Math.PI * (i + 0.5)) / voussoirCount;
    const isKey = i === Math.floor(voussoirCount / 2);
    const rad = 3.0 + (isKey ? 0.04 : 0.0);
    vDummy.position.set(
      Math.cos(ang) * rad,
      TERRACE2_Y + 3.1 + Math.sin(ang) * rad,
      ARCH_FRONT_Z + (isKey ? 0.1 : 0.06),
    );
    vDummy.rotation.set(0, 0, ang - Math.PI * 0.5);
    vDummy.scale.set(isKey ? 1.24 : 1.0, isKey ? 1.2 : 1.0, isKey ? 1.18 : 1.0);
    vDummy.updateMatrix();
    instVoussoir.setMatrixAt(i, vDummy.matrix);
    if (i < voussoirCount - 1) {
      const jAng = (Math.PI * (i + 1.0)) / voussoirCount;
      vDummy.position.set(
        Math.cos(jAng) * 3.0,
        TERRACE2_Y + 3.1 + Math.sin(jAng) * 3.0,
        ARCH_FRONT_Z + 0.04,
      );
      vDummy.rotation.set(0, 0, jAng - Math.PI * 0.5);
      vDummy.scale.set(1, 1, 1);
      vDummy.updateMatrix();
      instVoussoirJoint.setMatrixAt(i, vDummy.matrix);
    }
  }
  instVoussoir.instanceMatrix.needsUpdate = true;
  instVoussoirJoint.instanceMatrix.needsUpdate = true;
  grp.add(instVoussoir, instVoussoirJoint);

  const archGoldShape = new THREE.Shape();
  archGoldShape.moveTo(-2.92, 0);
  archGoldShape.lineTo(-2.92, 3.1);
  archGoldShape.absarc(0, 3.1, 2.92, Math.PI, 0, true);
  archGoldShape.lineTo(2.92, 0);
  archGoldShape.lineTo(2.84, 0);
  archGoldShape.lineTo(2.84, 3.1);
  archGoldShape.absarc(0, 3.1, 2.84, 0, Math.PI, false);
  archGoldShape.lineTo(-2.84, 0);
  archGoldShape.closePath();
  const archGoldGeo = new THREE.ExtrudeGeometry(archGoldShape, {
    depth: 0.18,
    bevelEnabled: false,
  });
  const archGold = new THREE.Mesh(archGoldGeo, bronzeMat);
  archGold.position.set(0, TERRACE2_Y, ARCH_FRONT_Z - 0.01);
  grp.add(archGold);

  const gateLanternHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        // Soft atmospheric warm amber glow halo (ZERO sharp white-orange starburst spike!)
        float g = exp(-r2 * 2.1) * (1.0 - smoothstep(0.10, 1.0, r2));
        gl_FragColor = vec4(vec3(1.0, 0.56, 0.14), g * 0.34);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sconceLights: VirtualPointLight[] = [];
  const gateStaticParts: THREE.Mesh[] = [];
  const gateShadowParts: THREE.Mesh[] = [];

  for (const sd of [-1, 1] as const) {
    const dado = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.88, 0.16), slateWallMat);
    dado.position.set(sd * 4.94, TERRACE2_Y + 0.44, ARCH_FRONT_Z + 0.04);
    const dadoCap = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.1, 0.22), basaltMat);
    dadoCap.position.set(sd * 4.94, TERRACE2_Y + 0.9, ARCH_FRONT_Z + 0.06);
    const dadoGold = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.032, 0.24), bronzeMat);
    dadoGold.position.set(sd * 4.94, TERRACE2_Y + 0.96, ARCH_FRONT_Z + 0.06);

    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.18, 0.86), slateWallMat);
    pil.position.set(sd * 6.55, TERRACE2_Y + 3.09, ARCH_MID_Z);
    const pilCap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.96), basaltMat);
    pilCap.position.set(sd * 6.55, TERRACE2_Y + 6.14, ARCH_MID_Z);
    gateStaticParts.push(dado, dadoCap, dadoGold, pil, pilCap);

    const bx = sd * 5.18;
    const by = TERRACE2_Y + 3.85;
    const bz = ARCH_FRONT_Z + 0.42;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.56), darkBronzeMat);
    arm.position.set(bx, by + 0.44, ARCH_FRONT_Z + 0.24);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), darkBronzeMat);
    brace.position.set(bx, by + 0.26, ARCH_FRONT_Z + 0.12);
    brace.rotation.x = 0.58;
    gateStaticParts.push(arm, brace);
    const lanHeadFallback = new THREE.Group();
    lanHeadFallback.position.set(bx, by, bz);
    const lanCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.12, 6), darkBronzeMat);
    lanCap.position.y = 0.34;
    const lanRim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 6), bronzeMat);
    lanRim.position.y = 0.26;
    const lanCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 6), amberLanternMat);
    const lanBot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.13, 0.09, 6), darkBronzeMat);
    lanBot.position.y = -0.28;
    const lanTas = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 0.3, 6), redWallMat);
    lanTas.position.y = -0.46;
    lanHeadFallback.add(lanCap, lanRim, lanCore, lanBot, lanTas);
    const lanHaloGeo = new THREE.PlaneGeometry(1.56, 1.56);
    const lanHalo = new THREE.Mesh(lanHaloGeo, gateLanternHaloMat);
    lanHalo.position.set(bx, by, bz);
    const lanHaloCross = new THREE.Mesh(lanHaloGeo, gateLanternHaloMat);
    lanHaloCross.position.set(bx, by, bz);
    lanHaloCross.rotation.y = Math.PI * 0.5;
    const sconceLight = materials.pointLightPool.register({
      id: sd < 0 ? 'act2_gate_sconce_l' : 'act2_gate_sconce_r',
      color: 0xff9630,
      intensity: 2.4,
      distance: 5.4,
      decay: 1.6,
      x: bx,
      y: by,
      z: bz + 0.3,
    });
    sconceLights.push(sconceLight);
    grp.add(lanHeadFallback, lanHalo, lanHaloCross);

    onMingArchKitReady((kit) => {
      lanHeadFallback.visible = false;
      lanHeadFallback.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      const sculptedHead = new THREE.Group();
      sculptedHead.position.set(bx, by + 0.02, bz);
      sculptedHead.scale.setScalar(1.38);
      const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
      const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberLanternMat);
      sculptedHead.add(frameMesh, coreMesh);
      grp.add(sculptedHead);
    });
  }

  // Reuse shared async materials.caihuaTex directly (NEVER .clone() before onLoad!) + deeply shadowed authentic under-eave polychrome dougong (ZERO bright flat cyan stripe!)
  const gateCaihuaMat = new THREE.MeshStandardMaterial({
    map: materials.caihuaTex,
    color: 0x627a7e,
    emissive: new THREE.Color(0x0b161a),
    emissiveIntensity: 0.14,
    roughness: 0.7,
    metalness: 0.06,
    envMapIntensity: 0.22,
  });
  const gateDougongJadeMat = new THREE.MeshStandardMaterial({
    color: 0x26484e,
    emissive: new THREE.Color(0x081418),
    emissiveIntensity: 0.14,
    roughness: 0.68,
    metalness: 0.06,
    envMapIntensity: 0.22,
  });
  // Deep under-eave shadow band (NO bright upward PointLight washing out the overhanging roof shadow across the gatehouse crimson facade!)
  const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.56, 0.88), gateCaihuaMat);
  eaveBeam.position.set(0, TERRACE2_Y + 6.18, ARCH_MID_Z - 0.04);
  const eaveGold = new THREE.Mesh(new THREE.BoxGeometry(13.45, 0.055, 0.96), bronzeMat);
  eaveGold.position.set(0, TERRACE2_Y + 5.88, ARCH_MID_Z - 0.02);
  const eaveUpperGold = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.055, 0.96), bronzeMat);
  eaveUpperGold.position.set(0, TERRACE2_Y + 6.46, ARCH_MID_Z - 0.02);
  gateStaticParts.push(eaveBeam, eaveGold, eaveUpperGold);

  const gateDougongXs: number[] = [];
  for (let i = -12; i <= 12; i++) gateDougongXs.push(i * 0.54);
  const instGateDougong = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.26, 0.36),
    gateDougongJadeMat,
    gateDougongXs.length,
  );
  const gateDummy = new THREE.Object3D();
  gateDougongXs.forEach((gx, idx) => {
    gateDummy.position.set(gx, TERRACE2_Y + 6.28, ARCH_FRONT_Z + 0.28);
    gateDummy.rotation.set(0, 0, 0);
    gateDummy.scale.set(1, 1, 1);
    gateDummy.updateMatrix();
    instGateDougong.setMatrixAt(idx, gateDummy.matrix);
  });
  instGateDougong.instanceMatrix.needsUpdate = true;
  grp.add(instGateDougong);

  onMingArchKitReady((kit) => {
    swapGeometrySafe(instGateDougong, kit.dougong);
    gateDougongXs.forEach((gx, idx) => {
      gateDummy.position.set(gx, TERRACE2_Y + 6.26, ARCH_FRONT_Z + 0.44);
      gateDummy.rotation.set(0, 0, 0);
      gateDummy.scale.set(1.04, 1.38, 1.42);
      gateDummy.updateMatrix();
      instGateDougong.setMatrixAt(idx, gateDummy.matrix);
    });
    instGateDougong.instanceMatrix.needsUpdate = true;
  });

  const plaqueTex = makeGatePlaqueTex();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.44,
    metalness: 0.18,
    envMapIntensity: 0.32,
  });
  const plaqueW = 2.88;
  const plaqueH = 0.94;
  const plaqueBody = new THREE.Mesh(new THREE.BoxGeometry(plaqueW, plaqueH, 0.12), [
    darkBronzeMat,
    darkBronzeMat,
    darkBronzeMat,
    darkBronzeMat,
    plaqueMat,
    darkBronzeMat,
  ]);
  plaqueBody.position.set(0, TERRACE2_Y + 5.56, ARCH_FRONT_Z + 0.58);
  plaqueBody.rotation.x = 0.14;
  const plaqueFrame = new THREE.Mesh(
    new THREE.BoxGeometry(plaqueW + 0.16, plaqueH + 0.16, 0.08),
    bronzeMat,
  );
  plaqueFrame.position.set(0, TERRACE2_Y + 5.57, ARCH_FRONT_Z + 0.52);
  plaqueFrame.rotation.x = 0.14;
  grp.add(plaqueBody);
  gateStaticParts.push(plaqueFrame);

  /* --------------------------------------------------------------------------
     2. CLIFF-PERCHED MING TERRACE CORNICE, CORBELS & CARVED FRONT BALUSTRADES
     -------------------------------------------------------------------------- */
  const allBalFinialCoords: Array<readonly [number, number, number]> = [];
  for (const sd of [-1, 1] as const) {
    const wallW = 8.75;
    const wallMidX = sd * (6.84 + wallW * 0.5);

    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.1, 0.24, 0.4), stoneMat);
    topCornice.position.set(wallMidX, TERRACE2_Y - 0.04, RETAIN_FRONT_Z + 0.08);
    const subFrieze = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.04, 0.24, 0.3), slateWallMat);
    subFrieze.position.set(wallMidX, TERRACE2_Y - 0.26, RETAIN_FRONT_Z + 0.04);
    const topGold = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.08, 0.038, 0.42), bronzeMat);
    topGold.position.set(wallMidX, TERRACE2_Y + 0.09, RETAIN_FRONT_Z + 0.08);
    gateStaticParts.push(topCornice, subFrieze, topGold);

    for (let k = 0; k <= 3; k++) {
      const bx = sd * (7.15 + k * 2.75);
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.34), slateWallMat);
      corbel.position.set(bx, TERRACE2_Y - 0.32, RETAIN_FRONT_Z + 0.06);
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.44), basaltMat);
      pCap.position.set(bx, TERRACE2_Y + 0.01, RETAIN_FRONT_Z + 0.08);
      gateStaticParts.push(corbel, pCap);
    }

    const balW = 8.45;
    const balMidX = sd * (6.88 + balW * 0.5);
    const balY = TERRACE2_Y + 0.06;
    const balPanel = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.58, 0.12), carvedBalMat);
    balPanel.position.set(balMidX, balY + 0.29, RETAIN_FRONT_Z - 0.16);
    const balTop = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.1, 0.07, 0.2), basaltMat);
    balTop.position.set(balMidX, balY + 0.61, RETAIN_FRONT_Z - 0.16);
    const balGold = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.1, 0.022, 0.22), bronzeMat);
    balGold.position.set(balMidX, balY + 0.655, RETAIN_FRONT_Z - 0.16);
    gateStaticParts.push(balPanel, balTop, balGold);

    for (let k = 0; k <= 3; k++) {
      const px = sd * (7.15 + k * 2.75);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), basaltMat);
      post.position.set(px, balY + 0.39, RETAIN_FRONT_Z - 0.16);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.26), bronzeMat);
      cap.position.set(px, balY + 0.8, RETAIN_FRONT_Z - 0.16);
      gateStaticParts.push(post, cap);
      allBalFinialCoords.push([px, balY + 0.824, RETAIN_FRONT_Z - 0.16]);
    }

    const cornerLan = buildMingCourtyardLantern({
      darkBronzeMat,
      bronzeMat,
      basaltMat,
      amberMat: amberLanternMat,
    });
    cornerLan.position.set(sd * 14.85, TERRACE2_Y + 0.06, RETAIN_FRONT_Z - 0.52);
    grp.add(cornerLan);

    /* ------------------------------------------------------------------------
       3. STEPPED MING CINNABAR PALACE WING-WALLS + GLAZED COPING EAVES
       ------------------------------------------------------------------------ */
    const wwLen = 7.45;
    const wwMidX = sd * (6.55 + wwLen * 0.5);
    const wwH = 3.55;
    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(wwLen, wwH, 0.5), redWallMat);
    wingWall.position.set(wwMidX, TERRACE2_Y + wwH * 0.5, WING_WALL_Z);
    gateShadowParts.push(wingWall);
    const wingDado = new THREE.Mesh(new THREE.BoxGeometry(wwLen + 0.08, 0.78, 0.62), slateWallMat);
    wingDado.position.set(wwMidX, TERRACE2_Y + 0.39, WING_WALL_Z);
    const wingGold = new THREE.Mesh(new THREE.BoxGeometry(wwLen, 0.036, 0.54), bronzeMat);
    wingGold.position.set(wwMidX, TERRACE2_Y + wwH - 0.26, WING_WALL_Z);
    gateStaticParts.push(wingDado, wingGold);

    for (const wx of [9.0, 11.6, 13.85]) {
      const wp = new THREE.Mesh(new THREE.BoxGeometry(0.26, wwH, 0.58), slateWallMat);
      wp.position.set(sd * wx, TERRACE2_Y + wwH * 0.5, WING_WALL_Z);
      gateStaticParts.push(wp);
    }

    const wEaveMat: THREE.Material | THREE.Material[] =
      eaveMats.length > 0 ? eaveMats : glazedTileMat;
    const wEaveFront = new THREE.Mesh(
      makeMingCurvedEaveGeo(wwLen + 0.55, 0.85, 0.44, 0.06, 0.08, 1),
      wEaveMat,
    );
    wEaveFront.rotation.y = -Math.PI * 0.5;
    wEaveFront.position.set(wwMidX, TERRACE2_Y + wwH + 0.02, WING_WALL_Z);
    const wEaveBack = new THREE.Mesh(
      makeMingCurvedEaveGeo(wwLen + 0.55, 0.85, 0.44, 0.06, 0.08, 1),
      wEaveMat,
    );
    wEaveBack.rotation.y = Math.PI * 0.5;
    wEaveBack.position.set(wwMidX, TERRACE2_Y + wwH + 0.02, WING_WALL_Z);
    const wRidge = new THREE.Mesh(new THREE.BoxGeometry(wwLen + 0.62, 0.09, 0.14), bronzeMat);
    wRidge.position.set(wwMidX, TERRACE2_Y + wwH + 0.48, WING_WALL_Z);
    grp.add(wEaveFront, wEaveBack);
    gateStaticParts.push(wRidge);

    const gableW = 2.65;
    const gableH = 4.55;
    const clGable = new THREE.Mesh(new THREE.BoxGeometry(gableW, gableH, 0.44), redWallMat);
    clGable.position.set(sd * 13.65, TERRACE2_Y + gableH * 0.5, -69.1);
    const clGableDado = new THREE.Mesh(
      new THREE.BoxGeometry(gableW + 0.08, 0.84, 0.54),
      slateWallMat,
    );
    clGableDado.position.set(sd * 13.65, TERRACE2_Y + 0.42, -69.1);
    const clGableBeam = new THREE.Mesh(new THREE.BoxGeometry(gableW + 0.06, 0.22, 0.46), timberMat);
    clGableBeam.position.set(sd * 13.65, TERRACE2_Y + gableH - 0.08, -69.1);
    const linkZLen = 1.76;
    const linkZMid = (-67.38 + -69.1) * 0.5;
    const wingReturn = new THREE.Mesh(new THREE.BoxGeometry(0.48, wwH, linkZLen), redWallMat);
    wingReturn.position.set(sd * 13.78, TERRACE2_Y + wwH * 0.5, linkZMid);
    const wingReturnDado = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.78, linkZLen + 0.04),
      slateWallMat,
    );
    wingReturnDado.position.set(sd * 13.78, TERRACE2_Y + 0.39, linkZMid);
    const wingReturnCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.16, linkZLen + 0.16),
      glazedTileMat,
    );
    wingReturnCap.position.set(sd * 13.78, TERRACE2_Y + wwH + 0.08, linkZMid);
    gateStaticParts.push(
      clGable,
      clGableDado,
      clGableBeam,
      wingReturn,
      wingReturnDado,
      wingReturnCap,
    );
  }
  addMergedByMaterial(grp, gateShadowParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(grp, gateStaticParts);

  const instBalFinial = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 8, 6),
    bronzeMat,
    allBalFinialCoords.length,
  );
  allBalFinialCoords.forEach(([fx, fy, fz], idx) => {
    gateDummy.position.set(fx, fy + 0.05, fz);
    gateDummy.rotation.set(0, 0, 0);
    gateDummy.scale.set(1, 1, 1);
    gateDummy.updateMatrix();
    instBalFinial.setMatrixAt(idx, gateDummy.matrix);
  });
  instBalFinial.instanceMatrix.needsUpdate = true;
  grp.add(instBalFinial);

  onMingArchKitReady((kit) => {
    swapGeometrySafe(instBalFinial, kit.lotusFinial);
    allBalFinialCoords.forEach(([fx, fy, fz], idx) => {
      gateDummy.position.set(fx, fy, fz);
      gateDummy.rotation.set(0, 0, 0);
      gateDummy.scale.set(0.86, 0.86, 0.86);
      gateDummy.updateMatrix();
      instBalFinial.setMatrixAt(idx, gateDummy.matrix);
    });
    instBalFinial.instanceMatrix.needsUpdate = true;
  });

  /* --------------------------------------------------------------------------
     4. BILLOWING SONG CLOUD-SEA FOUNDATION CRADLING FORTRESS BASE & TAIJI BRIDGE
     -------------------------------------------------------------------------- */
  const fogCol = fogAct1 ? fogAct1.clone() : new THREE.Color(0xc4d4de);
  const animatedCloudMats: CloudSeaFloorShaderMat[] = [];
  const animatedPuffs: AnimatedPuffEntry[] = [];
  let seaFloorMesh: THREE.Mesh | null = null;

  if (cloudSeaRealTex) {
    const seaFloorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: cloudSeaRealTex },
        uTime: { value: 0 },
        uFogColor: { value: fogCol.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        varying vec2 vUv;
        void main() {
          vec2 uv1 = vUv * vec2(2.6, 1.4) + vec2(uTime * 0.012, -uTime * 0.004);
          vec2 uv2 = vUv * vec2(4.2, 2.2) - vec2(uTime * 0.008,  uTime * 0.005);
          float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
          float billow = smoothstep(0.18, 0.82, c);
          float edgeX = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
          vec3 col = mix(uFogColor * 0.94, vec3(0.95, 0.97, 0.99), 0.38 + 0.46 * billow);
          float a = (0.48 + 0.44 * billow) * edgeX * edgeY;
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as CloudSeaFloorShaderMat;

    const seaFloor = new THREE.Mesh(new THREE.PlaneGeometry(86.0, 44.0), seaFloorMat);
    seaFloor.rotation.x = -Math.PI / 2;
    seaFloor.position.set(0, -3.65, -68.5);
    seaFloor.renderOrder = 1;
    grp.add(seaFloor);
    animatedCloudMats.push(seaFloorMat);
    seaFloorMesh = seaFloor;
  }

  if (cloudPuffTexs.length > 0) {
    const basePuffSpecs: readonly {
      readonly x: number;
      readonly y: number;
      readonly z: number;
      readonly w: number;
      readonly h: number;
      readonly op: number;
      readonly spd: number;
      readonly ti: number;
    }[] = [
      { x: -19.5, y: -2.45, z: -64.4, w: 19.0, h: 5.0, op: 0.9, spd: 0.34, ti: 0 },
      { x: -12.2, y: -2.75, z: -63.4, w: 17.5, h: 4.4, op: 0.92, spd: -0.26, ti: 1 },
      { x: -5.6, y: -2.65, z: -63.0, w: 13.0, h: 4.0, op: 0.88, spd: 0.22, ti: 2 },
      { x: 5.6, y: -2.65, z: -63.0, w: 13.0, h: 4.0, op: 0.88, spd: -0.22, ti: 3 },
      { x: 12.2, y: -2.75, z: -63.4, w: 17.5, h: 4.4, op: 0.92, spd: 0.26, ti: 0 },
      { x: 19.5, y: -2.45, z: -64.4, w: 19.0, h: 5.0, op: 0.9, spd: -0.34, ti: 1 },
      { x: -13.5, y: -3.65, z: -68.2, w: 26.0, h: 6.0, op: 0.95, spd: 0.2, ti: 2 },
      { x: 13.5, y: -3.65, z: -68.2, w: 26.0, h: 6.0, op: 0.95, spd: -0.2, ti: 3 },
      { x: -11.8, y: -2.45, z: -58.6, w: 16.5, h: 3.6, op: 0.78, spd: 0.28, ti: 2 },
      { x: 11.8, y: -2.45, z: -58.6, w: 16.5, h: 3.6, op: 0.78, spd: -0.28, ti: 3 },
      { x: 0.0, y: -2.05, z: -64.4, w: 13.8, h: 3.4, op: 0.78, spd: 0.18, ti: 2 },
      { x: 0.0, y: -2.25, z: -59.6, w: 12.8, h: 3.0, op: 0.68, spd: -0.2, ti: 3 },
      { x: 0.0, y: -2.35, z: -54.8, w: 11.6, h: 2.6, op: 0.56, spd: 0.16, ti: 0 },
      { x: -3.9, y: -2.05, z: -52.2, w: 6.2, h: 2.4, op: 0.44, spd: 0.19, ti: 1 },
      { x: 3.9, y: -2.05, z: -52.2, w: 6.2, h: 2.4, op: 0.44, spd: -0.19, ti: 0 },
      { x: -3.9, y: -2.15, z: -57.8, w: 7.2, h: 2.8, op: 0.54, spd: -0.21, ti: 2 },
      { x: 3.9, y: -2.15, z: -57.8, w: 7.2, h: 2.8, op: 0.54, spd: 0.21, ti: 3 },
      { x: -3.9, y: -2.1, z: -64.4, w: 7.6, h: 3.0, op: 0.58, spd: 0.17, ti: 0 },
      { x: 3.9, y: -2.1, z: -64.4, w: 7.6, h: 3.0, op: 0.58, spd: -0.17, ti: 1 },
      { x: -14.5, y: -1.05, z: -64.0, w: 11.5, h: 2.8, op: 0.34, spd: 0.3, ti: 1 },
      { x: 14.8, y: -1.0, z: -64.0, w: 11.5, h: 2.8, op: 0.34, spd: -0.3, ti: 0 },
      { x: -9.2, y: -1.35, z: -63.8, w: 9.5, h: 2.6, op: 0.28, spd: -0.24, ti: 3 },
      { x: 9.2, y: -1.35, z: -63.8, w: 9.5, h: 2.6, op: 0.28, spd: 0.24, ti: 2 },
      { x: -23.0, y: -0.35, z: -66.2, w: 16.0, h: 5.2, op: 0.8, spd: 0.26, ti: 3 },
      { x: 23.0, y: -0.35, z: -66.2, w: 16.0, h: 5.2, op: 0.8, spd: -0.26, ti: 2 },
    ];

    for (const ps of basePuffSpecs) {
      const tex = cloudPuffTexs[ps.ti % cloudPuffTexs.length];
      if (!tex) continue;
      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uOpacity: { value: ps.op },
          uFogColor: { value: fogCol.clone() },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uOpacity;
          uniform vec3 uFogColor;
          varying vec2 vUv;
          void main() {
            vec4 s = texture2D(uMap, vUv);
            if (s.a < 0.015) discard;
            float edge = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x))
                       * smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
            vec3 belly = mix(uFogColor * 0.84, vec3(0.68, 0.77, 0.84), 0.42);
            vec3 crown = vec3(0.99, 0.99, 1.00);
            float vol = smoothstep(0.14, 0.80, vUv.y) * (0.65 + 0.35 * s.r);
            vec3 col = mix(belly, crown, clamp(vol, 0.0, 1.0));
            float a = s.a * edge * uOpacity;
            if (a < 0.006) discard;
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as CloudPuffShaderMat;

      const pm = new THREE.Mesh(new THREE.PlaneGeometry(ps.w, ps.h), pMat);
      pm.position.set(ps.x, ps.y, ps.z);
      pm.renderOrder = 2;
      grp.add(pm);
      animatedPuffs.push({ mesh: pm, mat: pMat, baseX: ps.x, baseOp: ps.op, spd: ps.spd });
    }
  }

  return {
    group: grp,
    update(t: number, curFog: THREE.Color | null | undefined, camZ: number) {
      const gateActive = camZ > -128.0;
      for (const sl of sconceLights) {
        sl.intensity = gateActive ? 2.4 : 0.0;
      }
      const seaVis = camZ > -118.0;
      if (seaFloorMesh) seaFloorMesh.visible = seaVis;
      const bridgeVis = THREE.MathUtils.smoothstep(camZ, -71.0, -65.2);
      if (seaVis) {
        for (const m of animatedCloudMats) {
          m.uniforms.uTime.value = t;
          if (curFog) m.uniforms.uFogColor.value.copy(curFog);
        }
      }
      for (const ap of animatedPuffs) {
        ap.mesh.visible = bridgeVis > 0.01;
        if (ap.mesh.visible) {
          ap.mesh.position.x =
            ap.baseX + Math.sin(t * 0.095 + ap.baseX * 0.17) * 1.45 * Math.sign(ap.spd);
          ap.mat.uniforms.uOpacity.value = ap.baseOp * bridgeVis;
          if (curFog) ap.mat.uniforms.uFogColor.value.copy(curFog);
        }
      }
    },
  };
}
