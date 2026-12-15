import * as THREE from 'three';
import { TERRACE1_Y, TERRACE2_Y } from '../../../topography';
import type { TypedShaderMat } from './terrace-architecture';

/**
 * Act 1-2 Floating Ginkgo Leaves, Sunlit Mist Motes & Valley Cloud Sheets:
 * Instanced fallen ginkgo leaves with cursor/camera wake physics,
 * reflection-excluded morning mist motes, and drifting side-valley cloud sheets.
 */

export interface FloatingLeafEntry {
  readonly mesh: THREE.Mesh;
  readonly isUpper: boolean;
  readonly homeX: number;
  readonly homeZ: number;
  vx: number;
  vz: number;
  readonly angV: number;
  readonly ph: number;
}

export type MistMoteUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uPixelRatio: THREE.IUniform<number>;
};

export type CloudSheetUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export interface CloudSheetEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: TypedShaderMat<CloudSheetUniforms>;
  readonly baseX: number;
  readonly ph: number;
  readonly baseOpacity: number;
}

export interface UpdateFloatingLeavesOptions {
  readonly t: number;
  readonly dt: number;
  readonly activeTIdx: number;
  readonly cursorWorld: THREE.Vector3;
  readonly camera: THREE.Camera;
  readonly vel: number;
}

export interface FloatingFoliageSystem {
  readonly floatingLeaves: readonly FloatingLeafEntry[];
  readonly moteMat: TypedShaderMat<MistMoteUniforms>;
  readonly mistMotes: THREE.Points;
  readonly cloudSheets: readonly CloudSheetEntry[];
  updateFloatingLeaves(opts: UpdateFloatingLeavesOptions): void;
}

function makeLeafTexture(maxAniso: number): THREE.Texture {
  if (typeof document === 'undefined') {
    const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    empty.colorSpace = THREE.SRGBColorSpace;
    empty.needsUpdate = true;
    return empty;
  }
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(128, 148);
    ctx.scale(2, 2);
    const shGrad = ctx.createRadialGradient(1, 2, 4, 1, 2, 34);
    shGrad.addColorStop(0.0, 'rgba(12, 16, 14, 0.24)');
    shGrad.addColorStop(0.65, 'rgba(12, 16, 14, 0.08)');
    shGrad.addColorStop(1.0, 'rgba(12, 16, 14, 0.0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(1, 2, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8b056';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-10, 10, -46, -6, -42, -32);
    ctx.quadraticCurveTo(-20, -48, -3, -24);
    ctx.quadraticCurveTo(0, -18, 3, -24);
    ctx.quadraticCurveTo(20, -48, 42, -32);
    ctx.bezierCurveTo(46, -6, 10, 10, 0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 56, 12, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.lineTo(0, 44);
    ctx.moveTo(0, 18);
    ctx.lineTo(-22, -22);
    ctx.moveTo(0, 18);
    ctx.lineTo(22, -22);
    ctx.moveTo(0, 18);
    ctx.lineTo(-10, -28);
    ctx.moveTo(0, 18);
    ctx.lineTo(10, -28);
    ctx.stroke();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

function makeCloudSheetMat(tex: THREE.Texture, opacity = 0.52): TypedShaderMat<CloudSheetUniforms> {
  const uniforms: CloudSheetUniforms = {
    uMap: { value: tex },
    uTime: { value: 0 },
    uMorningMix: { value: 0.0 },
    uOpacity: { value: opacity },
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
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
      uniform float uMorningMix;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vec4 s = texture2D(uMap, vUv);
        if (s.a < 0.015) discard;
        float camDist = length(cameraPosition - vW);
        float nearFade = smoothstep(4.5, 13.0, camDist);
        float corrClear = smoothstep(6.2, 8.8, abs(vW.x));
        float topLight = smoothstep(0.14, 0.90, vUv.y);
        vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.54, 0.64, 0.74), uMorningMix);
        vec3 crown = mix(vec3(1.04, 1.02, 0.98), vec3(1.06, 1.00, 0.90), uMorningMix);
        vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, crown, topLight);
        float outA = s.a * uOpacity * nearFade * corrClear;
        if (outA < 0.006) discard;
        gl_FragColor = vec4(col, outA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<CloudSheetUniforms>;
}

export function buildFloatingFoliageSystem({
  scene,
  cloudPuffTexs,
  maxAniso,
  isMobile,
  curDpr,
}: {
  readonly scene: THREE.Scene;
  readonly cloudPuffTexs: readonly THREE.Texture[];
  readonly maxAniso: number;
  readonly isMobile: boolean;
  readonly curDpr: number;
}): FloatingFoliageSystem {
  const leafTex = makeLeafTexture(maxAniso);
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: 0xfff4d8,
    emissive: new THREE.Color(0x2c2006),
    emissiveIntensity: 0.14,
    roughness: 0.32,
    metalness: 0.0,
    envMapIntensity: 0.3,
    transparent: true,
    opacity: 0.94,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const floatingLeaves: FloatingLeafEntry[] = [];
  const leafGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const instLeavesLower = new THREE.InstancedMesh(leafGeo, leafMat, 26);
  instLeavesLower.receiveShadow = true;
  instLeavesLower.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.02, -23.0), 32.0);
  const instLeavesUpper = new THREE.InstancedMesh(leafGeo, leafMat, 10);
  instLeavesUpper.receiveShadow = true;
  instLeavesUpper.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.0, 3.62, -76.2), 14.0);
  scene.add(instLeavesLower, instLeavesUpper);

  const heroLeafCoords: readonly (readonly [number, number, number])[] = [
    [-2.15, -1.6, 1.25],
    [-1.15, -2.6, 1.18],
    [1.18, -2.4, 1.24],
    [2.12, -4.2, 1.12],
    [-2.48, -5.6, 1.1],
    [1.68, -6.8, 1.06],
    [-1.85, -19.2, 1.32],
    [-1.28, -21.2, 1.18],
    [-2.42, -23.4, 1.1],
    [1.52, -23.6, 1.15],
    [2.28, -26.8, 1.04],
  ];

  for (let i = 0; i < 36; i++) {
    const isUpper = i >= 26;
    const heroSpec = !isUpper && i < heroLeafCoords.length ? heroLeafCoords[i] : undefined;
    const sideSign = i % 2 === 0 ? -1 : 1;
    let x = heroSpec
      ? heroSpec[0]
      : isUpper
        ? Math.sin(i * 4.7) * 3.8
        : sideSign * (1.8 + ((i * 1.73) % 1) * 1.65) + (sideSign > 0 ? 0.2 : 0.0);
    let z = heroSpec
      ? heroSpec[1]
      : isUpper
        ? THREE.MathUtils.clamp(-69.8 - (i - 26) * 1.56, -84.4, -69.5)
        : -6.8 - i * 1.65;
    if (isUpper) {
      if (Math.abs(x) < 1.75 && z >= -84.6 && z <= -81.3) {
        x = (x < 0 ? -1 : 1) * (2.15 + ((i * 0.43) % 1.2));
      }
    } else {
      const dPlinth = Math.hypot(x + 2.35, z + 43.2);
      if (dPlinth <= 1.15) {
        const pushDirX = x + 2.35;
        const pushDirZ = z + 43.2;
        if (dPlinth > 0.01) {
          x = -2.35 + (pushDirX / dPlinth) * 1.45;
          z = -43.2 + (pushDirZ / dPlinth) * 1.45;
        } else {
          x = -0.85;
        }
        if (x < -3.35) x = -0.85;
      }
    }
    const y = (isUpper ? TERRACE2_Y : TERRACE1_Y) + 0.008;
    const sc = heroSpec ? heroSpec[2] : 0.68 + ((i * 0.37) % 0.36);
    const mesh = new THREE.Mesh(leafGeo, leafMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = (i * 1.9) % (Math.PI * 2);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(sc);
    mesh.updateMatrix();
    if (isUpper) {
      instLeavesUpper.setMatrixAt(i - 26, mesh.matrix);
    } else {
      instLeavesLower.setMatrixAt(i, mesh.matrix);
    }
    floatingLeaves.push({
      mesh,
      isUpper,
      homeX: x,
      homeZ: z,
      vx: 0,
      vz: 0,
      angV: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.025),
      ph: i * 1.37,
    });
  }
  instLeavesLower.instanceMatrix.needsUpdate = true;
  instLeavesUpper.instanceMatrix.needsUpdate = true;

  const MOTE_COUNT = isMobile ? 48 : 65;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    if (i < 24) {
      const tSeed = i / 24;
      motePos[i * 3] = -5.4 + ((i * 1.618) % 1) * 2.8;
      motePos[i * 3 + 1] = 0.65 + ((i * 0.731) % 1) * 2.15;
      motePos[i * 3 + 2] = -36.0 - tSeed * 12.0;
      motePhase[i] = i * 0.91;
    } else {
      motePos[i * 3] = -12.0 - Math.random() * 8.0;
      motePos[i * 3 + 1] = 1.2 + Math.random() * 4.0;
      motePos[i * 3 + 2] = -40.0 - Math.random() * 20.0;
      motePhase[i] = i * 1.17;
    }
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));

  const moteUniforms: MistMoteUniforms = {
    uTime: { value: 0 },
    uMorningMix: { value: 0 },
    uPixelRatio: { value: curDpr },
  };
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.28 + aPhase) * 0.35;
        float spanY = 1.4;
        float cycle = mod(uTime * 0.09 + aPhase * 0.3, spanY);
        float frac = cycle / spanY;
        p.y += 0.7 - cycle;
        float wrapFade = smoothstep(0.0, 0.15, frac) * (1.0 - smoothstep(0.85, 1.0, frac));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 1.0);
        gl_PointSize = clamp((42.0 * uPixelRatio) / dist, 2.0 * uPixelRatio, 5.2 * uPixelRatio);
        vAlpha = (0.44 + 0.32 * sin(uTime * 0.9 + aPhase * 2.0)) * (1.0 - smoothstep(34.0, 68.0, dist)) * wrapFade;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMorningMix;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float soft = exp(-r * r * 12.0);
        float act1Only = 1.0 - smoothstep(0.05, 0.28, uMorningMix);
        vec3 col = mix(vec3(1.24, 0.92, 0.42), vec3(1.06, 0.92, 0.66), uMorningMix);
        gl_FragColor = vec4(col, soft * vAlpha * 0.72 * act1Only);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as TypedShaderMat<MistMoteUniforms>;

  const mistMotes = new THREE.Points(moteGeo, moteMat);
  mistMotes.layers.set(1);
  mistMotes.userData.alwaysExcludeReflection = true;
  mistMotes.matrixAutoUpdate = false;
  mistMotes.updateMatrix();
  scene.add(mistMotes);

  const cloudSheets: CloudSheetEntry[] = [];
  const cloudConfigs: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ])[] = [
    [-18.5, 0.2, -12, 20, 6.2, 0, 0.36],
    [-21.0, 1.4, -24, 24, 7.6, 1, 0.34],
    [-23.5, 1.8, -36, 28, 8.2, 2, 0.36],
    [-20.5, 0.8, -46, 24, 6.8, 3, 0.36],
    [-18.0, 0.4, -51, 16, 4.2, 3, 0.32],
    [16.5, 1.2, -55, 15, 4.6, 0, 0.34],
    [-22.0, 4.2, -64, 24, 8.2, 2, 0.4],
    [-24.0, 5.2, -86, 28, 9.6, 0, 0.42],
  ];

  if (cloudPuffTexs.length > 0) {
    for (const [cx, cy, cz, cw, ch, texIdx, op] of cloudConfigs) {
      const tex = cloudPuffTexs[texIdx % cloudPuffTexs.length];
      if (!tex) continue;
      const mat = makeCloudSheetMat(tex, op);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), mat);
      m.position.set(cx, cy, cz);
      scene.add(m);
      cloudSheets.push({ mesh: m, mat, baseX: cx, ph: cz * 0.13, baseOpacity: op });
    }
  }

  function updateFloatingLeaves({
    t,
    dt,
    activeTIdx,
    cursorWorld,
    camera,
    vel,
  }: UpdateFloatingLeavesOptions): void {
    const showLower = activeTIdx <= 1 || camera.position.z > -68.0;
    const showUpper = activeTIdx === 2 || (camera.position.z < -48.0 && camera.position.z > -115.0);
    instLeavesLower.visible = showLower;
    instLeavesUpper.visible = showUpper;
    if (!showLower && !showUpper) return;
    const damp = Math.exp(-dt * 2.4);
    let lowerDirty = false;
    let upperDirty = false;
    for (let i = 0; i < floatingLeaves.length; i++) {
      const lf = floatingLeaves[i]!;
      if (lf.isUpper ? !showUpper : !showLower) continue;
      const p = lf.mesh.position;
      if ((lf.isUpper && activeTIdx === 2) || (!lf.isUpper && activeTIdx === 1)) {
        const dx = p.x - cursorWorld.x;
        const dz = p.z - cursorWorld.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.02 && d < 2.3) {
          const push = (1.0 - d / 2.3) * 1.65 * dt;
          lf.vx += (dx / d) * push;
          lf.vz += (dz / d) * push;
        }
        const cdx = p.x - camera.position.x;
        const cdz = p.z - (camera.position.z - 2.0);
        const cd = Math.hypot(cdx, cdz);
        if (vel > 0.01 && cd > 0.05 && cd < 2.2) {
          const wp = (1.0 - cd / 2.2) * vel * 3.8 * dt;
          lf.vx += (cdx / cd) * wp;
          lf.vz += (cdz / cd) * wp;
        }
      }
      const tx = lf.homeX + Math.sin(t * 0.28 + lf.ph) * 0.24;
      const tz = lf.homeZ + Math.cos(t * 0.22 + lf.ph) * 0.2;
      lf.vx += (tx - p.x) * 0.35 * dt;
      lf.vz += (tz - p.z) * 0.35 * dt;
      lf.vx *= damp;
      lf.vz *= damp;
      p.x += lf.vx * dt;
      p.z += lf.vz * dt;
      lf.mesh.rotation.z += lf.angV * dt + (lf.vx - lf.vz) * 0.35 * dt;
      lf.mesh.updateMatrix();
      if (lf.isUpper) {
        instLeavesUpper.setMatrixAt(i - 26, lf.mesh.matrix);
        upperDirty = true;
      } else {
        instLeavesLower.setMatrixAt(i, lf.mesh.matrix);
        lowerDirty = true;
      }
    }
    if (lowerDirty) instLeavesLower.instanceMatrix.needsUpdate = true;
    if (upperDirty) instLeavesUpper.instanceMatrix.needsUpdate = true;
  }

  return {
    floatingLeaves,
    moteMat,
    mistMotes,
    cloudSheets,
    updateFloatingLeaves,
  };
}
