import * as THREE from 'three';
import type { LandmarkInfo } from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';
import type { SanctuaryMaterials } from '../craft/materials';
import { onMingArchKitReady } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';
import {
  applyWudangBluestoneCraftShader,
  buildSculpted3DDanbiGeometry,
  createDanbiDragonReliefMapsAsync,
  evalDanbiReliefHeight,
  makeCarvedBalustradeMaps,
  makeDanbiDragonReliefMaps,
  makeMingBronzeCenserMaps,
  type DanbiAsyncBakeHandle,
  type PbrThreeMapSet,
} from './zixiao-relief-maps';

export {
  applyWudangBluestoneCraftShader,
  buildSculpted3DDanbiGeometry,
  createDanbiDragonReliefMapsAsync,
  evalDanbiReliefHeight,
  makeCarvedBalustradeMaps,
  makeDanbiDragonReliefMaps,
  type DanbiAsyncBakeHandle,
  type PbrThreeMapSet,
};

/**
 * Museum-Grade Procedural PBR Maps & Sculptural Ming Craftsmanship for Act 2 (紫霄崇台):
 *   1. Carved Ming Bluestone Imperial Cloud-Dragon Ramp (`云龙丹陛`) PBR diffuse/normal/rough
 *   2. Carved Bluestone Courtyard Balustrade Relief Panels (`须弥雕石栏板`) PBR
 *   3. Antique Ming Cast-Bronze Patina, Verdigris & Embossed 「紫霄宫」 Inscription PBR
 *   4. Sculpted 48-seg Lathe + Concave Curved 6-Sided Ming Pagoda Bronze Censer (`紫霄宝鼎`)
 *   5. Minimalist Rectilinear Ming Bronze-and-Amber Courtyard Bollard Lanterns
 */

export type CenserIncenseUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export type CenserEmberUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
};

export type CenserIncenseShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserIncenseUniforms;
};

export type CenserEmberShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserEmberUniforms;
};

export interface BuildMingBronzeCenserOptions {
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly slateMat: THREE.Material;
  readonly stoneMat: THREE.Material;
  readonly censerInfo: LandmarkInfo;
  readonly interactables?: THREE.Object3D[];
  readonly maxAniso?: number;
}

export interface MingBronzeCenserResult {
  readonly group: THREE.Group;
  readonly incenseMat: CenserIncenseShaderMat;
  readonly emberMat: CenserEmberShaderMat;
  readonly hitMesh: THREE.Mesh;
  disposeFallback(): void;
}

export interface BuildMingCourtyardLanternOptions {
  readonly darkBronzeMat: THREE.Material;
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly amberMat: THREE.Material;
}

export interface BuildMingCloisterWingsOptions {
  readonly plazaGroup: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly wingLen: number;
  readonly wingMidZ: number;
  readonly materials: SanctuaryMaterials;
  readonly basaltMat: THREE.Material;
  readonly darkBronzeMat: THREE.Material;
  readonly amberLanternMat: THREE.Material;
  readonly carvedBalMat: THREE.Material;
}

/* ============================================================================
   4. TRUE CONCAVE CURVED 6-SIDED MING PAGODA ROOF GEOMETRY (六角反宇起翘炉顶)
   ============================================================================ */
function makeCurvedHexPagodaRoofGeo(
  rTop: number,
  rBot: number,
  height: number,
  upkick = 0.085,
  thick = 0.032,
  sides = 6,
): THREE.BufferGeometry {
  const rings = 8;
  const subPerSide = 4;
  const totalCols = sides * subPerSide;
  const pos: number[] = [];
  const idx: number[] = [];

  const evalPt = (col: number, s: number, isBottom: boolean): readonly [number, number, number] => {
    const sideIdx = Math.floor(col / subPerSide);
    const frac = (col % subPerSide) / subPerSide;
    const a0 = (sideIdx / sides) * Math.PI * 2;
    const a1 = ((sideIdx + 1) / sides) * Math.PI * 2;
    const rBase = THREE.MathUtils.lerp(rTop, rBot, s);
    const cornerWeight = Math.pow(Math.abs(frac * 2.0 - 1.0), 1.85);
    const lipT = Math.max(0, (s - 0.58) / 0.42);
    const flare = 1.0 + cornerWeight * lipT * lipT * 0.14;
    const x0 = Math.cos(a0) * rBase * flare;
    const z0 = Math.sin(a0) * rBase * flare;
    const x1 = Math.cos(a1) * rBase * flare;
    const z1 = Math.sin(a1) * rBase * flare;
    const x = x0 + (x1 - x0) * frac;
    const z = z0 + (z1 - z0) * frac;
    const y =
      Math.pow(1.0 - s, 1.85) * height +
      lipT * lipT * upkick * (0.35 + 0.65 * cornerWeight) -
      (isBottom ? thick : 0);
    return [x, y, z];
  };

  const stride = totalCols + 1;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, false));
    }
  }
  const botOff = (rings + 1) * stride;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, true));
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < totalCols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, b, e, a, e, d);
      const ba = botOff + a;
      const bb = botOff + b;
      const bd = botOff + d;
      const be = botOff + e;
      idx.push(ba, be, bb, ba, bd, be);
    }
  }
  for (let c = 0; c < totalCols; c++) {
    const t0 = rings * stride + c;
    const t1 = t0 + 1;
    const b0 = botOff + t0;
    const b1 = botOff + t1;
    idx.push(t0, t1, b1, t0, b1, b0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   5. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`) + INCENSE WISPS
   ============================================================================ */
export function buildMingBronzeCenser({
  bronzeMat,
  basaltMat,
  slateMat,
  stoneMat,
  censerInfo,
  interactables,
  maxAniso = 4,
}: BuildMingBronzeCenserOptions): MingBronzeCenserResult {
  const group = new THREE.Group();
  group.name = 'ZixiaoBronzeCenser';

  let fallbackDisposed = false;
  const bronzeMaps = makeMingBronzeCenserMaps(maxAniso, () => fallbackDisposed);
  const castBronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeMaps.map,
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0xffffff,
    roughness: 0.7,
    metalness: 0.76,
    envMapIntensity: 0.78,
  });
  const darkCastMat = new THREE.MeshStandardMaterial({
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0x4b3722,
    roughness: 0.54,
    metalness: 0.72,
    envMapIntensity: 0.45,
  });

  // Pale weathered Hanbaiyu square island pedestal jutting into the mirror pool (kept visible under Blender censer too — ZERO gold rim!)
  const altarPedestal = new THREE.Group();
  altarPedestal.name = 'Censer_Island_Pedestal';
  const altarSquare = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 2.86), stoneMat);
  altarSquare.position.set(0, -0.04, 0.14);
  altarSquare.receiveShadow = true;
  const altarSub = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.16, 2.98), slateMat);
  altarSub.position.set(0, -0.18, 0.14);
  altarSub.receiveShadow = true;
  altarPedestal.add(altarSquare, altarSub);
  freezeStaticSubtree(altarPedestal);
  group.add(altarPedestal);

  // Batch all procedural fallback meshes (~60 -> ~5 draws) into a disposable subgroup replaced by zixiao_censer.glb
  const fallbackGroup = new THREE.Group();
  fallbackGroup.name = 'Censer_Procedural_Fallback';
  const censerShadowParts: THREE.Mesh[] = [];
  const censerStaticParts: THREE.Mesh[] = [];

  const octBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.15, 8), stoneMat);
  octBase.rotation.y = Math.PI / 8;
  octBase.position.y = 0.15;
  censerShadowParts.push(octBase);
  const octWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.09, 8), slateMat);
  octWaist.rotation.y = Math.PI / 8;
  octWaist.position.y = 0.265;
  censerStaticParts.push(octWaist);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const legPts = [
      new THREE.Vector3(ca * 0.46, 0.32, sa * 0.46),
      new THREE.Vector3(ca * 0.5, 0.46, sa * 0.5),
      new THREE.Vector3(ca * 0.44, 0.68, sa * 0.44),
      new THREE.Vector3(ca * 0.38, 0.86, sa * 0.38),
    ];
    const legMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(legPts), 14, 0.072, 10, false),
      darkCastMat,
    );
    censerShadowParts.push(legMesh);
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.08, 10), basaltMat);
    paw.position.set(ca * 0.46, 0.34, sa * 0.46);
    const kneeRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 14), bronzeMat);
    kneeRing.position.set(ca * 0.47, 0.62, sa * 0.47);
    kneeRing.rotation.x = Math.PI / 2;
    censerStaticParts.push(paw, kneeRing);
  }

  const latheProfile = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.28, 0.74),
    new THREE.Vector2(0.46, 0.84),
    new THREE.Vector2(0.55, 0.98),
    new THREE.Vector2(0.57, 1.12),
    new THREE.Vector2(0.53, 1.24),
    new THREE.Vector2(0.45, 1.32),
    new THREE.Vector2(0.43, 1.4),
    new THREE.Vector2(0.51, 1.46),
    new THREE.Vector2(0.49, 1.5),
    new THREE.Vector2(0.41, 1.48),
    new THREE.Vector2(0.39, 1.34),
  ];
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry(latheProfile, 48), castBronzeMat);
  cauldron.rotation.y = Math.PI * 0.5;
  censerShadowParts.push(cauldron);
  const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 10, 36), bronzeMat);
  mouthRing.rotation.x = Math.PI / 2;
  mouthRing.position.y = 1.485;
  const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.018, 8, 36), bronzeMat);
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = 1.22;
  censerStaticParts.push(mouthRing, shoulderRing);

  for (const sd of [-1, 1] as const) {
    const earPts = [
      new THREE.Vector3(sd * 0.54, 1.06, 0),
      new THREE.Vector3(sd * 0.74, 1.12, 0),
      new THREE.Vector3(sd * 0.76, 1.36, 0),
      new THREE.Vector3(sd * 0.68, 1.54, 0),
      new THREE.Vector3(sd * 0.5, 1.46, 0),
    ];
    const ear = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(earPts), 18, 0.034, 8, false),
      darkCastMat,
    );
    censerShadowParts.push(ear);
    const earBoss = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bronzeMat);
    earBoss.position.set(sd * 0.74, 1.5, 0);
    censerStaticParts.push(earBoss);
  }

  const balRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingBot.rotation.x = Math.PI / 2;
  balRingBot.position.y = 1.53;
  const balRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingTop.rotation.x = Math.PI / 2;
  balRingTop.position.y = 1.66;
  censerStaticParts.push(balRingBot, balRingTop);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), darkCastMat);
    sp.position.set(Math.cos(a) * 0.41, 1.595, Math.sin(a) * 0.41);
    censerStaticParts.push(sp);
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8), darkCastMat);
    col.position.set(cx * 0.38, 1.76, cz * 0.38);
    const ribPts = [
      new THREE.Vector3(cx * 0.24, 2.2, cz * 0.24),
      new THREE.Vector3(cx * 0.48, 2.05, cz * 0.48),
      new THREE.Vector3(cx * 0.72, 2.09, cz * 0.72),
    ];
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 8, 0.013, 6, false),
      bronzeMat,
    );
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), bronzeMat);
    bell.position.set(cx * 0.68, 1.97, cz * 0.68);
    censerStaticParts.push(col, rib, bell);
  }
  const roof1 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.24, 0.66, 0.24, 0.075, 0.028, 6),
    darkCastMat,
  );
  roof1.position.y = 1.99;
  censerShadowParts.push(roof1);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 6), darkCastMat);
    c2.position.set(cx * 0.21, 2.3, cz * 0.21);
    const rib2Pts = [
      new THREE.Vector3(cx * 0.08, 2.6, cz * 0.08),
      new THREE.Vector3(cx * 0.26, 2.46, cz * 0.26),
      new THREE.Vector3(cx * 0.45, 2.49, cz * 0.45),
    ];
    const rib2 = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib2Pts), 8, 0.01, 6, false),
      bronzeMat,
    );
    censerStaticParts.push(c2, rib2);
  }
  const roof2 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.07, 0.41, 0.19, 0.062, 0.022, 6),
    darkCastMat,
  );
  roof2.position.y = 2.42;
  censerShadowParts.push(roof2);
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 12), bronzeMat);
  finialBase.position.y = 2.62;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), bronzeMat);
  finialOrb.scale.set(1.0, 1.45, 1.0);
  finialOrb.position.y = 2.71;
  censerStaticParts.push(finialBase, finialOrb);

  addMergedByMaterial(fallbackGroup, censerShadowParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(fallbackGroup, censerStaticParts);
  freezeStaticSubtree(fallbackGroup);
  group.add(fallbackGroup);

  const emberUniforms: CenserEmberUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
  };
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: emberUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float breath = 0.72 + 0.28 * sin(uTime * 1.65) + uBoost * 0.6;
        float glow = exp(-r * r * 2.8) * breath;
        vec3 col = mix(vec3(0.86, 0.30, 0.08), vec3(1.0, 0.74, 0.34), glow * 0.7);
        gl_FragColor = vec4(col, clamp(glow * 0.78, 0.0, 0.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as CenserEmberShaderMat;

  const emberMesh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), emberMat);
  emberMesh.rotation.x = -Math.PI / 2;
  emberMesh.position.y = 1.44;
  emberMesh.matrixAutoUpdate = false;
  emberMesh.updateMatrix();
  fallbackGroup.add(emberMesh);

  const incenseUniforms: CenserIncenseUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uOpacity: { value: 1.0 },
  };
  const incenseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: incenseUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.04 + vec2(1.7, 3.2); a *= 0.5; }
        return v;
      }
      void main() {
        if (vUv.y <= 0.002 || vUv.y >= 0.998 || vUv.x <= 0.002 || vUv.x >= 0.998) discard;
        // View-angle grazing attenuation: GUARANTEES zero vertical edge-on quad seam from any camera angle!
        vec3 V = normalize(cameraPosition - vW);
        float faceFade = smoothstep(0.24, 0.68, abs(dot(normalize(vN), V)));
        if (faceFade < 0.01) discard;

        float y = clamp(vUv.y, 0.0001, 1.0);
        // Whisper-thin delicate translucent curling sandalwood incense silk drifting softly rightward (NEVER obscuring 都清外雲 plaque!)
        float drift = y * y * 0.22 + y * 0.16;
        float s1 = sin(y * 10.8 - uTime * 1.02 + 0.4) * (0.018 + 0.08 * y) + drift;
        float s2 = cos(y * 8.2 - uTime * 0.82 + 2.3) * (0.015 + 0.09 * y) + drift * 0.78 - 0.03;
        float s3 = sin(y * 14.2 - uTime * 1.24 + 3.9) * (0.012 + 0.06 * y) + drift * 1.05 + 0.02;
        float w1 = mix(0.008, 0.038, y);
        float w2 = mix(0.010, 0.048, y);
        float w3 = mix(0.008, 0.034, y);
        float n1 = fbm(vec2(vUv.x * 6.2 + s1 * 3.1, y * 7.2 - uTime * 0.44));
        float n2 = fbm(vec2(vUv.x * 11.8 - s2 * 2.6, y * 11.4 - uTime * 0.64));
        float d1 = (vUv.x - 0.49 - s1) / max(w1, 0.005);
        float d2 = (vUv.x - 0.52 - s2) / max(w2, 0.005);
        float d3 = (vUv.x - 0.47 - s3) / max(w3, 0.005);
        float f1 = exp(-(d1 * d1));
        float f2 = exp(-(d2 * d2)) * 0.64;
        float f3 = exp(-(d3 * d3)) * 0.42;
        float wispMask = smoothstep(0.32, 0.88, n1 * 0.60 + n2 * 0.40);
        float core = (f1 + f2 + f3) * wispMask;
        float edgeX = smoothstep(0.0, 0.26, vUv.x) * smoothstep(0.0, 0.26, 1.0 - vUv.x);
        float vertFade = smoothstep(0.06, 0.18, y) * (1.0 - smoothstep(0.36, 0.78, y));
        float alpha = core * edgeX * vertFade * faceFade * (0.13 + 0.18 * uBoost) * uOpacity;
        if (!(alpha >= 0.004)) discard;
        float rimLit = smoothstep(0.24, 0.84, n2);
        vec3 col = mix(vec3(0.80, 0.85, 0.90), vec3(0.98, 0.95, 0.89), 0.40 + 0.38 * rimLit + 0.16 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.24));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as CenserIncenseShaderMat;

  // Dual softly angled smoke planes rising directly from inside cauldron mouth beneath pagoda eaves (ZERO finial-chimney look!)
  const wispA = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 3.2), incenseMat);
  wispA.position.set(0.1, 3.28, 0.02);
  wispA.renderOrder = 5;
  const wispB = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.05), incenseMat);
  wispB.position.set(0.05, 3.38, -0.08);
  wispB.rotation.y = 0.34;
  wispB.renderOrder = 5;
  group.add(wispA, wispB);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.96, 2.85, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.45;
  hitMesh.userData = { kind: 'zixiao_censer', info: censerInfo };
  group.add(hitMesh);
  if (Array.isArray(interactables)) interactables.push(hitMesh);

  const disposeFallback = (): void => {
    if (fallbackDisposed) return;
    fallbackDisposed = true;
    fallbackGroup.visible = false;
    fallbackGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    fallbackGroup.parent?.remove(fallbackGroup);
    castBronzeMat.dispose();
    darkCastMat.dispose();
    bronzeMaps.map.dispose();
    bronzeMaps.normalMap.dispose();
    bronzeMaps.roughnessMap.dispose();
  };

  return { group, incenseMat, emberMat, hitMesh, disposeFallback };
}

/* ============================================================================
   6. MINIMALIST ARCHITECTURAL MING COURTYARD BOLLARD LANTERN (极简铜框宫灯)
   ============================================================================ */
const lanternHaloMatShared = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vec2 c = (vUv - 0.5) * 2.0;
      float r2 = dot(c, c);
      if (r2 > 1.0) discard;
      float g = exp(-r2 * 3.4) * (1.0 - smoothstep(0.16, 1.0, r2));
      gl_FragColor = vec4(vec3(1.0, 0.64, 0.22), g * 0.34);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

const lanternCedarMatShared = new THREE.MeshStandardMaterial({
  color: 0x5c271a,
  roughness: 0.72,
  metalness: 0.06,
  envMapIntensity: 0.24,
});

export function buildMingCourtyardLantern({
  darkBronzeMat,
  bronzeMat,
  amberMat,
}: BuildMingCourtyardLanternOptions): THREE.Group {
  const grp = new THREE.Group();
  const baseParts: THREE.Mesh[] = [];
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), lanternCedarMatShared);
  plinth.position.y = 0.07;
  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), darkBronzeMat);
  plinthCap.position.y = 0.16;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.86, 0.12), lanternCedarMatShared);
  stem.position.y = 0.6;
  baseParts.push(plinth, plinthCap, stem);
  addMergedByMaterial(grp, baseParts);

  const headFallback = new THREE.Group();
  const headParts: THREE.Mesh[] = [];
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), darkBronzeMat);
  tray.position.y = 1.04;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), amberMat);
  core.position.y = 1.23;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.024), lanternCedarMatShared);
      m.position.set(sx * 0.112, 1.23, sz * 0.112);
      headParts.push(m);
    }
  }
  const capLower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), darkBronzeMat);
  capLower.position.y = 1.42;
  const capUpper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), darkBronzeMat);
  capUpper.position.y = 1.465;
  const capFinial = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.08), bronzeMat);
  capFinial.position.y = 1.505;
  headParts.push(tray, core, capLower, capUpper, capFinial);
  addMergedByMaterial(headFallback, headParts);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternHaloMatShared);
  halo.position.set(0, 1.24, 0);
  const haloCross = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternHaloMatShared);
  haloCross.position.set(0, 1.24, 0);
  haloCross.rotation.y = Math.PI * 0.5;
  const haloMerged = addMergedByMaterial(grp, [halo, haloCross]);
  for (const hm of haloMerged) hm.renderOrder = 4;
  grp.add(headFallback);

  onMingArchKitReady((kit) => {
    headFallback.visible = false;
    headFallback.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    headFallback.parent?.remove(headFallback);
    const sculpted = new THREE.Group();
    sculpted.position.y = 1.24;
    sculpted.scale.setScalar(1.14);
    const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
    const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberMat);
    sculpted.add(frameMesh, coreMesh);
    grp.add(sculpted);
    freezeStaticSubtree(sculpted);
  });
  return grp;
}

/* ============================================================================
   7. OPEN-AIR EAST & WEST MING COURTYARD PAVING, ENCLOSURE WALLS & LANTERNS
   ============================================================================ */
export function buildMingCloisterWings({
  plazaGroup,
  TERRACE2_Y,
  wingLen,
  wingMidZ,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat,
}: BuildMingCloisterWingsOptions): void {
  const { stoneMat, bronzeMat, glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo } = materials;
  const eaveMats: THREE.Material[] = [...glazedEaveMats];

  // Cool weathered grey Wudang bluestone ashlar courtyard walls & pool curbs (matching act2_target_a!)
  const wallDiff = materials.stoneDiff.clone();
  wallDiff.repeat.set(9, 1.6);
  wallDiff.needsUpdate = true;
  const wallNor = materials.stoneNor.clone();
  wallNor.repeat.set(9, 1.6);
  wallNor.needsUpdate = true;
  const wallRough = materials.stoneRough.clone();
  wallRough.repeat.set(9, 1.6);
  wallRough.needsUpdate = true;

  const courtyardWallMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: wallDiff,
      normalMap: wallNor,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: wallRough,
      color: 0x9c988e,
      roughness: 0.91,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    {
      cacheKey: 'wudang_act2_courtyard_wall_v1',
      baseY: TERRACE2_Y,
      indirectScale: 0.52,
      directScale: 1.28,
      mossGain: 0.3,
      mortarGain: 0.24,
    },
  );
  const poolCurbMat = applyWudangBluestoneCraftShader(
    new THREE.MeshStandardMaterial({
      map: materials.stoneDiff,
      normalMap: materials.stoneNor,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: materials.stoneRough,
      color: 0x959994,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    {
      cacheKey: 'wudang_act2_pool_curb_v1',
      baseY: TERRACE2_Y,
      indirectScale: 0.52,
      directScale: 1.28,
      mossGain: 0.28,
      mortarGain: 0.2,
    },
  );

  const wingCastRecvParts: THREE.Mesh[] = [];
  const wingRecvParts: THREE.Mesh[] = [];
  const wingNoShadowParts: THREE.Mesh[] = [];

  for (const sd of [-1, 1] as const) {
    const sideDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.36, wingLen + 0.7), stoneMat);
    sideDeck.position.set(sd * 11.45, TERRACE2_Y - 0.14, wingMidZ);
    wingRecvParts.push(sideDeck);
    const retain = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.38, wingLen + 0.7), poolCurbMat);
    retain.position.set(sd * 11.45, TERRACE2_Y - 0.32, wingMidZ);
    wingNoShadowParts.push(retain);

    // Clean weathered grey bluestone pool curb (16cm tall curb receives shadows; no shadow cast needed)
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, wingLen + 0.25), poolCurbMat);
    curb.position.set(sd * 7.22, TERRACE2_Y + 0.05, wingMidZ);
    wingRecvParts.push(curb);

    // Warm glowing wooden/bronze Ming courtyard bollard lanterns reflecting in the mirror pool (matching act2_target_a!)
    for (const lz of [-76.8, -83.4]) {
      const lan = buildMingCourtyardLantern({
        darkBronzeMat,
        bronzeMat,
        basaltMat,
        amberMat: amberLanternMat,
      });
      lan.position.set(sd * 7.32, TERRACE2_Y + 0.04, lz);
      plazaGroup.add(lan);
    }

    // Continuous receding weathered bluestone courtyard enclosure wall anchored strictly behind
    // Zixiao Gatehouse wing-walls (z = -67.4..-96.5) so it never protrudes into mid-air over Act 1!
    const clX = sd * 12.65;
    const clLen = 29.1;
    const clMidZ = -81.95;
    const wallH = 2.65;
    const wallPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, clLen + 0.4), poolCurbMat);
    wallPlinth.position.set(clX, TERRACE2_Y + 0.28, clMidZ);
    const encWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, wallH, clLen), courtyardWallMat);
    encWall.position.set(clX, TERRACE2_Y + wallH * 0.5 + 0.2, clMidZ);
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, clLen + 0.2), poolCurbMat);
    wallCap.position.set(clX, TERRACE2_Y + wallH + 0.22, clMidZ);
    wingCastRecvParts.push(wallPlinth, encWall, wallCap);

    // Subtle carved dado panels along lower enclosure wall inner face
    const dadoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, clLen - 0.6), carvedBalMat);
    dadoPanel.position.set(clX - sd * 0.24, TERRACE2_Y + 0.62, clMidZ);
    wingRecvParts.push(dadoPanel);

    // Peacock-turquoise glazed Ming coping eaves crowning the continuous courtyard walls
    const eaveIn = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, -sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveIn.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    eaveIn.castShadow = true;
    eaveIn.receiveShadow = true;
    const eaveOut = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveOut.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, clLen + 0.86), glazedTileMat);
    ridge.position.set(clX, TERRACE2_Y + wallH + 0.66, clMidZ);
    plazaGroup.add(eaveIn, eaveOut);
    wingNoShadowParts.push(ridge);
  }
  addMergedByMaterial(plazaGroup, wingCastRecvParts, { castShadow: true, receiveShadow: true });
  addMergedByMaterial(plazaGroup, wingRecvParts, { castShadow: false, receiveShadow: true });
  addMergedByMaterial(plazaGroup, wingNoShadowParts, { castShadow: false, receiveShadow: false });
}
