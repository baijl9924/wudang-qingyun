import * as THREE from 'three';
import { TERRACE3_Y, TERRACE4_Y } from '../../../topography';
import type { TypedShaderMat } from './terrace-architecture';

/**
 * 3D World-Space Calligraphic Light Curtains (Museum Spatial Shader):
 * Renders poetic calligraphic waypoints along the Wudang ascent with
 * cursor-driven golden optical lens ripple and organic mist reveal/dissolve.
 */

export interface CurtainSpec {
  readonly id: string;
  readonly x: number;
  readonly yBase: number;
  readonly z: number;
  readonly scale?: number;
  readonly warmBack?: boolean;
  readonly inFar: number;
  readonly inNear: number;
  readonly outFar: number;
  readonly outNear: number;
  readonly snappyDissolve?: boolean;
  readonly line1: string;
  readonly line2: string;
  readonly sub: string;
}

export type LightCurtainUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uOpacity: THREE.IUniform<number>;
  uReveal: THREE.IUniform<number>;
  uDissolve: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  uLight: THREE.IUniform<THREE.Vector3>;
  uAspect: THREE.IUniform<number>;
  uWarmBack: THREE.IUniform<number>;
};

export interface CurtainEntry extends CurtainSpec {
  readonly idx: number;
  readonly mesh: THREE.Mesh;
  readonly mat: TypedShaderMat<LightCurtainUniforms>;
  readonly baseY: number;
  ov: number;
  tx: number;
  ty: number;
  visAlpha: number;
}

export interface LightCurtainsSystem {
  readonly curtainEntries: readonly CurtainEntry[];
  update(opts: {
    readonly t: number;
    readonly dt: number;
    readonly gateActive: boolean;
    readonly camera: THREE.PerspectiveCamera;
    readonly raycaster: THREE.Raycaster;
    readonly mouseNdc: THREE.Vector2;
    readonly mouseSmooth: THREE.Vector2;
    readonly reducedMotion: boolean;
  }): { readonly act2CurtainVis: number; readonly act4CurtainVis: number };
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  trackPx: number,
): void {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackPx * Math.max(0, chars.length - 1);
  let x = cx - totalW * 0.5;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = widths[i];
    if (ch === undefined || w === undefined) continue;
    ctx.fillText(ch, x + w * 0.5, y);
    x += w + trackPx;
  }
}

export function smooth01(val: number, edge0: number, edge1: number): number {
  const x = THREE.MathUtils.clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

const CURTAIN_SPECS: readonly CurtainSpec[] = [
  {
    id: 'act1_wall',
    x: 0.0,
    yBase: 1.98,
    z: -16.2,
    scale: 0.78,
    inFar: 14.5,
    inNear: 11.2,
    outFar: 9.2,
    outNear: 6.8,
    snappyDissolve: true,
    line1: '一轴青云道',
    line2: '九曲入复真',
    sub: '第一境 · 太子坡复真观 · 600M',
  },
  {
    id: 'bridge_taiji',
    x: 0.0,
    yBase: 3.58,
    z: -62.5,
    inFar: 13.0,
    inNear: 9.8,
    outFar: 7.4,
    outNear: 5.0,
    snappyDissolve: true,
    line1: '拨云开古道',
    line2: '以柔见紫霄',
    sub: '太极云桥 · 张三丰太极拨云 · 600M → 780M',
  },
  {
    id: 'act3_nanyan',
    x: 0.0,
    yBase: TERRACE3_Y + 1.28,
    z: -126.5,
    scale: 0.76,
    inFar: 13.8,
    inNear: 10.6,
    outFar: 8.6,
    outNear: 6.4,
    snappyDissolve: true,
    line1: '绝壁生丹观',
    line2: '悬崖探石龙',
    sub: '第三境 · 南岩独阳岩 · 1050M',
  },
  {
    id: 'act4_summit',
    x: 0.0,
    yBase: TERRACE4_Y + 2.65,
    z: -191.5,
    inFar: 13.5,
    inNear: 8.8,
    outFar: 7.4,
    outNear: 4.5,
    snappyDissolve: true,
    line1: '七十二峰朝大顶',
    line2: '二十四涧水长流',
    sub: '第四境 · 天柱峰紫金城 · 永乐金殿 · 1612M',
  },
];

export function buildLightCurtainsSystem({
  scene,
  maxAniso,
}: {
  readonly scene: THREE.Scene;
  readonly maxAniso: number;
}): LightCurtainsSystem {
  function makeLightCurtainTexture(line1: string, line2: string, sub: string): THREE.Texture {
    if (typeof document === 'undefined') {
      const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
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
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      const mainSize = Math.max(line1.length, line2.length) > 6 ? 58 : 64;
      ctx.font = `500 ${mainSize}px "WudangSerif", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif`;
      drawTrackedText(ctx, line1, W * 0.5, 128, 13);
      drawTrackedText(ctx, line2, W * 0.5, 213, 13);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(W * 0.5 - 82.5, 248, 73, 1.2);
      ctx.fillRect(W * 0.5 + 9.5, 248, 73, 1.2);
      ctx.save();
      ctx.translate(W * 0.5, 248.6);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font =
        '600 23px "WudangSans", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      drawTrackedText(ctx, sub, W * 0.5, 296, 4.5);
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    if (document.fonts && typeof document.fonts.load === 'function') {
      void Promise.allSettled([
        document.fonts.load('500 64px "WudangSerif"'),
        document.fonts.load('600 23px "WudangSans"'),
        document.fonts.ready,
      ]).then(() => {
        paint();
        tex.needsUpdate = true;
      });
    } else if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          paint();
          tex.needsUpdate = true;
        })
        .catch(() => {});
    }
    return tex;
  }

  function makeLightCurtainMaterial(
    tex: THREE.Texture,
    aspect: number,
    { warmBack = false }: { readonly warmBack?: boolean } = {},
  ): TypedShaderMat<LightCurtainUniforms> {
    const uniforms: LightCurtainUniforms = {
      uMap: { value: tex },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uDissolve: { value: 0 },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector3(-9, -9, 0) },
      uAspect: { value: aspect },
      uWarmBack: { value: warmBack ? 1.0 : 0.0 },
    };

    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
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
        uniform float uReveal;
        uniform float uDissolve;
        uniform float uTime;
        uniform vec3 uLight;
        uniform float uAspect;
        uniform float uWarmBack;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.02 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vUv;
          uv.x += sin(uv.y * 26.0 + uTime * 1.15) * 0.0014;
          uv.y += cos(uv.x * 18.0 + uTime * 0.92) * 0.0016;

          vec2 dl = (uv - uLight.xy) * vec2(uAspect, 1.0);
          float rCur = length(dl);
          float lens = exp(-rCur * rCur * 8.5) * uLight.z;
          uv -= (dl / vec2(uAspect, 1.0)) * lens * 0.062;
          uv.y += sin(uv.x * uAspect * 8.5 - uTime * 2.8) * 0.0042 * lens;

          float aGlyph = texture2D(uMap, uv).a;

          float rv = fbm(vUv * vec2(uAspect * 1.25, 2.0) * 1.35 + vec2(2.8, 1.4)) * 0.56
                   + (1.0 - length((vUv - vec2(0.5, 0.54)) * vec2(0.95, 1.45))) * 0.44;
          float thR = 1.0 - uReveal * 1.14;
          float keepR = smoothstep(thR, thR + 0.055, rv);
          float rimR = (1.0 - smoothstep(thR + 0.006, thR + 0.10, rv)) * keepR * step(uReveal, 0.992);

          float mistField = fbm(vUv * vec2(uAspect * 1.4, 2.2) + vec2(uTime * 0.08, 1.3)) * 0.52
                          + (1.0 - length((vUv - vec2(0.5, 0.50)) * vec2(1.05, 1.50))) * 0.48;
          float edgeD = uDissolve * 1.28 - 0.14;
          float keepD = smoothstep(edgeD, edgeD + 0.18, mistField) * (1.0 - smoothstep(0.76, 1.0, uDissolve));
          float mistHalo = step(0.001, uDissolve) * (1.0 - smoothstep(0.0, 0.20, mistField - edgeD)) * keepD;

          float isSub = 1.0 - smoothstep(0.32, 0.38, vUv.y);
          vec3 subCol = mix(vec3(0.36, 0.042, 0.022), vec3(0.96, 0.82, 0.48), uWarmBack);
          vec3 inkCol = mix(vec3(0.010, 0.018, 0.032), subCol, isSub);

          float spot = exp(-dot(dl, dl) * 6.5) * uLight.z;
          float bandArg = (vUv.x - uLight.x) * uAspect * 1.5 + (vUv.y - uLight.y) * 0.9;
          float band = exp(-(bandArg * bandArg) * 3.0) * uLight.z;
          vec3 goldSheen = vec3(1.16, 0.80, 0.24);
          inkCol = mix(inkCol, goldSheen, clamp(spot * 0.75 + band * 0.34, 0.0, 0.88));

          inkCol = mix(inkCol, vec3(1.10, 0.86, 0.44), clamp(rimR * 0.85, 0.0, 0.85));
          inkCol = mix(inkCol, vec3(0.76, 0.78, 0.80), clamp(mistHalo * 0.58 + uDissolve * 0.36, 0.0, 0.78));

          float edgeMask = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x)
                         * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.24, 1.0 - vUv.y);
          vec2 vc = (vUv - vec2(0.5, 0.50)) * vec2(1.80, 2.05);
          float mistVeil = exp(-dot(vc, vc) * 1.48) * edgeMask * mix(0.40, 0.46, uWarmBack) * (1.0 - uDissolve) * uReveal;
          vec3 auraCol = mix(vec3(0.95, 0.96, 0.96), vec3(0.97, 0.95, 0.90), uWarmBack);

          float strokeA = aGlyph * keepR * keepD;
          float veilBack = mistVeil * (1.0 - strokeA);
          float totalA = clamp((strokeA + veilBack) * uOpacity, 0.0, 1.0);
          if (totalA < 0.004) discard;

          vec3 finalCol = mix(auraCol, inkCol, strokeA / max(strokeA + veilBack, 0.001));
          gl_FragColor = vec4(finalCol, totalA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as TypedShaderMat<LightCurtainUniforms>;
  }

  const CURTAIN_W = 6.6;
  const CURTAIN_H = CURTAIN_W * (768 / 2048);
  const curtainEntries: CurtainEntry[] = CURTAIN_SPECS.map((spec, idx) => {
    const tex = makeLightCurtainTexture(spec.line1, spec.line2, spec.sub);
    const mat = makeLightCurtainMaterial(tex, 2048 / 768, { warmBack: Boolean(spec.warmBack) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CURTAIN_W, CURTAIN_H), mat);
    const baseScale = spec.scale ?? 1.0;
    const baseY = spec.yBase + CURTAIN_H * baseScale * 0.5;
    mesh.position.set(spec.x, baseY, spec.z);
    mesh.renderOrder = 6;
    mesh.visible = false;
    scene.add(mesh);
    return {
      ...spec,
      idx,
      mesh,
      mat,
      baseY,
      ov: 0,
      tx: 0,
      ty: 0,
      visAlpha: 0,
    };
  });
  let curtainWordGate = 1.0;

  function update({
    t,
    dt,
    gateActive,
    camera,
    raycaster,
    mouseNdc,
    mouseSmooth,
    reducedMotion,
  }: {
    readonly t: number;
    readonly dt: number;
    readonly gateActive: boolean;
    readonly camera: THREE.PerspectiveCamera;
    readonly raycaster: THREE.Raycaster;
    readonly mouseNdc: THREE.Vector2;
    readonly mouseSmooth: THREE.Vector2;
    readonly reducedMotion: boolean;
  }): { readonly act2CurtainVis: number; readonly act4CurtainVis: number } {
    const gateTarget = gateActive ? 1 : 0;
    curtainWordGate = reducedMotion
      ? gateTarget
      : gateTarget
        ? Math.min(1, curtainWordGate + dt / 0.9)
        : Math.max(0, curtainWordGate - dt / 0.35);

    const aspectScale = Math.min(1.0, camera.aspect / 1.48) * (camera.aspect < 1 ? 1.38 : 1.0);
    let rayPrepared = false;
    let act2CurtainVis = 0.0;
    let act4CurtainVis = 0.0;

    for (const c of curtainEntries) {
      const dist = camera.position.z - c.z;
      const rev = 1.0 - smooth01(dist, c.inNear, c.inFar);
      const rawDis = THREE.MathUtils.clamp((c.outFar - dist) / (c.outFar - c.outNear), 0, 1);

      const riseDiv = c.snappyDissolve ? 0.34 : 0.55;
      const fallDiv = c.snappyDissolve ? 0.45 : 0.85;
      if (dist < 0.0 || reducedMotion) c.ov = rawDis;
      else {
        c.ov =
          rawDis > c.ov
            ? Math.min(rawDis, c.ov + dt / riseDiv)
            : Math.max(rawDis, c.ov - dt / fallDiv);
      }
      const dis = c.ov * c.ov * (3.0 - 2.0 * c.ov);
      const vis = curtainWordGate > 0.005 && rev > 0.003 && dis < 0.995 && dist > -3.0;
      c.mesh.visible = vis;

      if (!vis) {
        c.visAlpha = 0.0;
        continue;
      }

      c.mesh.scale.setScalar(aspectScale * (c.scale ?? 1.0));
      c.mesh.position.z = Math.min(
        c.z,
        camera.position.z - (c.outFar - c.ov * (c.outFar - c.outNear)),
      );
      c.mesh.position.y =
        c.baseY -
        (1.0 - rev) * (1.0 - rev) * 0.85 +
        (reducedMotion ? 0.0 : Math.sin(t * 0.85 + c.idx * 1.4) * 0.04);

      c.tx = reducedMotion ? 0 : THREE.MathUtils.damp(c.tx, mouseSmooth.x, 3.2, dt);
      c.ty = reducedMotion ? 0 : THREE.MathUtils.damp(c.ty, mouseSmooth.y, 3.2, dt);
      c.mesh.rotation.set(-c.ty * 0.055, c.tx * 0.095, 0);

      const u = c.mat.uniforms;
      u.uTime.value = reducedMotion ? 0.0 : t;
      u.uReveal.value = rev;
      u.uDissolve.value = dis;
      const disFade = c.snappyDissolve ? 1.0 - dis * 0.85 : 1.0 - dis * 0.35;
      u.uOpacity.value = Math.min(1.0, rev * 5.5) * disFade * (curtainWordGate * curtainWordGate);
      c.visAlpha = u.uOpacity.value * (1.0 - dis);
      if (c.id === 'act2_zixiao') act2CurtainVis = c.visAlpha;
      else if (c.id === 'act4_summit') act4CurtainVis = c.visAlpha;

      if (!rayPrepared) {
        raycaster.setFromCamera(mouseNdc, camera);
        rayPrepared = true;
      }
      c.mesh.updateMatrixWorld();
      const hit = raycaster.intersectObject(c.mesh, false)[0];
      const lv = u.uLight.value;
      if (hit && hit.uv) {
        lv.x = THREE.MathUtils.damp(lv.x, hit.uv.x, 8.5, dt);
        lv.y = THREE.MathUtils.damp(lv.y, hit.uv.y, 8.5, dt);
        lv.z = THREE.MathUtils.damp(lv.z, 1.0, 5.5, dt);
      } else {
        lv.z = THREE.MathUtils.damp(lv.z, 0.0, 3.5, dt);
      }
    }

    return { act2CurtainVis, act4CurtainVis };
  }

  return { curtainEntries, update };
}
