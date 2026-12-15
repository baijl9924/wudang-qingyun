import * as THREE from 'three';
import type { ZixiaoHotspot } from '../../../topography';

export type HotspotRingUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uPhase: THREE.IUniform<number>;
  uHover: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export type HotspotDetailUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uAlpha: THREE.IUniform<number>;
  uAnim: THREE.IUniform<number>;
};

export type HallUniformInspectTarget = THREE.ShaderMaterial & {
  uniforms: {
    uInspectFocusUv: THREE.IUniform<THREE.Vector2>;
  };
};

export interface ZixiaoHotspotEntry {
  readonly spot: ZixiaoHotspot;
  readonly idx: number;
  readonly worldPos: THREE.Vector3;
  readonly ringMat: THREE.ShaderMaterial & { uniforms: HotspotRingUniforms };
  readonly ringMesh: THREE.Mesh;
  readonly hitMesh: THREE.Mesh;
  hoverVal: number;
}

export interface ZixiaoHotspotInspectPose {
  readonly camPos: THREE.Vector3;
  readonly lookPos: THREE.Vector3;
}

export interface ZixiaoHotspotsState {
  readonly act2CurtainVis?: number;
  readonly hoveredObj?: THREE.Object3D | null;
}

export interface BuildZixiaoHotspotsOptions {
  readonly root: THREE.Group;
  readonly ZIXIAO_HOTSPOTS: readonly ZixiaoHotspot[];
  readonly HALL_W: number;
  readonly HALL_H: number;
  readonly HALL_Z: number;
  readonly HALL_CENTER_Y: number;
  readonly hallMat: HallUniformInspectTarget;
  readonly interactables: THREE.Object3D[];
  readonly blankTex: THREE.Texture;
  readonly loadLazyTex: (
    url: string,
    srgb?: boolean,
    onLoad?: ((tex: THREE.Texture) => void) | null,
  ) => THREE.Texture;
  readonly onHotspotInspectStart?: () => void;
}

export interface ZixiaoHotspotsAndLoupe {
  readonly hotspotEntries: readonly ZixiaoHotspotEntry[];
  warmOverlayDetails(): void;
  showDetailForHotspot(
    spot: ZixiaoHotspot,
    options?: { readonly replayInk?: boolean },
  ): ZixiaoHotspotInspectPose | null;
  resetDetailAnim(): void;
  getInspectDirectVal(): number;
  hideAll(): void;
  update(args: {
    readonly t: number;
    readonly dt: number;
    readonly camZ: number;
    readonly inspectingZixiao: boolean;
    readonly state: ZixiaoHotspotsState;
  }): void;
  dispose(): void;
}

const HALL_3D_HOTSPOT_POS: Readonly<Record<string, readonly [number, number, number]>> = {
  zixiao_plaque: [0.0, 10.52, -94.08],
  zixiao_dougong: [5.65, 11.06, -92.85],
  zixiao_tiles: [-5.65, 11.54, -92.75],
};

/**
 * Direct On-Hall Architectural Hotspots + Lazy Macro Detail Song-Ink Bloom Loupe
 * for Act 2 Zixiao Hall (紫霄大殿).
 */
export function buildZixiaoHotspotsAndLoupe({
  root,
  ZIXIAO_HOTSPOTS,
  HALL_W,
  HALL_H,
  HALL_Z,
  HALL_CENTER_Y,
  hallMat,
  interactables,
  blankTex,
  loadLazyTex,
  onHotspotInspectStart,
}: BuildZixiaoHotspotsOptions): ZixiaoHotspotsAndLoupe {
  const hotspotRingGeo = new THREE.PlaneGeometry(0.86, 0.86);
  const hotspotEntries: ZixiaoHotspotEntry[] = ZIXIAO_HOTSPOTS.map((spot, idx) => {
    const p3 = HALL_3D_HOTSPOT_POS[spot.id];
    const wx = p3 ? p3[0] : (spot.uv[0] - 0.5) * HALL_W;
    const wy = p3 ? p3[1] : HALL_CENTER_Y + (spot.uv[1] - 0.5) * HALL_H;
    const wz = p3 ? p3[2] : HALL_Z + 0.36;

    const ringUniforms: HotspotRingUniforms = {
      uTime: { value: 0 },
      uPhase: { value: idx * 2.1 },
      uHover: { value: 0 },
      uOpacity: { value: 1.0 },
    };
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: ringUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        uniform float uHover;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float r = length(c);
          if (r > 1.0) discard;
          float pulse = fract(uTime * 0.36 + uPhase * 0.15);
          float rippleR = 0.22 + pulse * 0.72;
          float drRip = (r - rippleR) / 0.042;
          float drOut = (r - mix(0.40, 0.50, uHover)) / 0.032;
          float ripple = exp(-(drRip * drRip)) * (1.0 - pulse) * 0.70;
          float outerRing = exp(-(drOut * drOut)) * (0.74 + 0.26 * uHover);
          float coreDot = (1.0 - smoothstep(0.05, 0.14, r)) * (0.88 + 0.12 * uHover);
          float glow = exp(-r * r * 7.0) * (0.26 + 0.32 * uHover);
          float a = clamp(coreDot * 0.85 + outerRing * 0.65 + ripple * 0.52 + glow * 0.45, 0.0, 0.82) * uOpacity;
          if (!(a >= 0.01)) discard;
          vec3 col = mix(vec3(0.95, 0.82, 0.50), vec3(1.0, 0.97, 0.88), coreDot * 0.78 + uHover * 0.22);
          gl_FragColor = vec4(col, a);
        }
      `,
    }) as THREE.ShaderMaterial & { uniforms: HotspotRingUniforms };

    const ringMesh = new THREE.Mesh(hotspotRingGeo, ringMat);
    ringMesh.position.set(wx, wy, wz);
    ringMesh.renderOrder = 6;
    root.add(ringMesh);

    const hitMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spot.hitW || 3.6, spot.hitH || 2.1),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.set(wx, wy, wz + 0.05);
    hitMesh.userData = { kind: 'zixiao_hotspot', spot, spotIdx: idx };
    root.add(hitMesh);
    interactables.push(hitMesh);

    return {
      spot,
      idx,
      worldPos: new THREE.Vector3(wx, wy, wz),
      ringMat,
      ringMesh,
      hitMesh,
      hoverVal: 0,
    };
  });

  const detailTextures = new Map<string, THREE.Texture>();
  let detailsWarmed = false;

  function getOrLoadDetailTex(spot: ZixiaoHotspot): THREE.Texture {
    if (!spot || !spot.detailImg) return blankTex;
    let tex = detailTextures.get(spot.id);
    if (!tex) {
      tex = loadLazyTex(spot.detailImg, true);
      detailTextures.set(spot.id, tex);
    }
    return tex;
  }

  function warmOverlayDetails(): void {
    if (detailsWarmed) return;
    detailsWarmed = true;
    for (const spot of ZIXIAO_HOTSPOTS) {
      if (spot.detailImg) getOrLoadDetailTex(spot);
    }
  }

  const detailUniforms: HotspotDetailUniforms = {
    uMap: { value: blankTex },
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uAnim: { value: 1.0 },
  };
  const detailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: detailUniforms,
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
      uniform float uAlpha;
      uniform float uAnim;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + vec2(1.7, 3.1); a *= 0.5; }
        return v;
      }
      void main() {
        if (uAlpha < 0.01) discard;
        vec3 col = texture2D(uMap, vUv).rgb;
        float lum = dot(col, vec3(0.299, 0.587, 0.114));

        if (uAnim < 0.995) {
          float wash = fbm(vUv * 4.2 + vec2(0.8, -0.4));
          float rad = length((vUv - 0.5) * vec2(0.92, 1.05));
          float field = rad * 0.56 + wash * 0.40;
          float front = uAnim * 1.24 - 0.06;
          float mask = smoothstep(field - 0.08, field + 0.06, front);
          float rim = smoothstep(field - 0.14, field - 0.01, front) * (1.0 - smoothstep(field - 0.01, field + 0.08, front));
          vec3 inkPaper = mix(vec3(0.14, 0.18, 0.22), vec3(0.95, 0.92, 0.85), smoothstep(0.18, 0.84, lum));
          col = mix(inkPaper, col, mask);
          col += vec3(0.45, 0.34, 0.14) * rim * (1.0 - smoothstep(0.85, 1.0, uAnim));
        }

        float bx = min(vUv.x, 1.0 - vUv.x);
        float by = min(vUv.y, 1.0 - vUv.y);
        float b = min(bx, by);
        float goldLine = (1.0 - smoothstep(0.006, 0.011, b)) * smoothstep(0.001, 0.004, b);
        col = mix(col, vec3(0.92, 0.78, 0.48), goldLine * 0.85);

        float outerSoft = smoothstep(0.0, 0.005, b);
        gl_FragColor = vec4(col, uAlpha * outerSoft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as THREE.ShaderMaterial & { uniforms: HotspotDetailUniforms };

  const detailPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), detailMat);
  detailPlane.visible = false;
  detailPlane.renderOrder = 9;
  const detailMatBack = new THREE.MeshBasicMaterial({
    color: 0x0b1016,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const detailBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 2.62), detailMatBack);
  detailBackdrop.visible = false;
  detailBackdrop.renderOrder = 8;
  root.add(detailBackdrop, detailPlane);

  let activeUsesOverlay = false;
  let detailAnimVal = 1.0;
  let detailAlphaVal = 0.0;
  let inspectDirectVal = 0.0;

  function showDetailForHotspot(
    spot: ZixiaoHotspot,
    { replayInk = true }: { readonly replayInk?: boolean } = {},
  ): ZixiaoHotspotInspectPose | null {
    onHotspotInspectStart?.();
    const entry = hotspotEntries.find((e) => e.spot.id === spot.id);
    if (!entry) return null;
    hallMat.uniforms.uInspectFocusUv.value.set(spot.uv[0], spot.uv[1]);

    if (spot.directZoom && !spot.detailImg) {
      activeUsesOverlay = false;
      inspectDirectVal = 1.0;
      detailAlphaVal = 0.0;
      detailPlane.visible = false;
      detailBackdrop.visible = false;
      return {
        camPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.2, 10.6)),
        lookPos: entry.worldPos.clone().add(new THREE.Vector3(0, -0.05, 0)),
      };
    }

    activeUsesOverlay = true;
    inspectDirectVal = 0.0;
    const tex = getOrLoadDetailTex(spot);
    if (tex) detailMat.uniforms.uMap.value = tex;
    const prefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    detailAnimVal = replayInk && !prefersReduced ? 0.0 : 1.0;
    if (prefersReduced) detailAlphaVal = 1.0;

    const targetPos = entry.worldPos.clone().add(new THREE.Vector3(0, -0.2, 2.7));
    detailPlane.position.copy(targetPos);
    detailBackdrop.position.set(targetPos.x, targetPos.y, targetPos.z - 0.04);
    detailPlane.visible = true;
    detailBackdrop.visible = true;
    return {
      camPos: targetPos.clone().add(new THREE.Vector3(0, 0.0, 6.45)),
      lookPos: targetPos.clone(),
    };
  }

  function hideAll(): void {
    for (const he of hotspotEntries) he.ringMesh.visible = false;
    detailPlane.visible = false;
    detailBackdrop.visible = false;
  }

  function update({
    t,
    dt,
    camZ,
    inspectingZixiao,
    state,
  }: {
    readonly t: number;
    readonly dt: number;
    readonly camZ: number;
    readonly inspectingZixiao: boolean;
    readonly state: ZixiaoHotspotsState;
  }): void {
    const act2Clear = 1.0 - THREE.MathUtils.smoothstep(state.act2CurtainVis || 0, 0.0, 0.08);
    const spotVis =
      camZ < -69.8 && camZ > -92.0 && !inspectingZixiao
        ? (1.0 - THREE.MathUtils.smoothstep(camZ, -73.2, -69.8)) *
          THREE.MathUtils.smoothstep(camZ, -92.0, -88.5) *
          act2Clear
        : 0.0;
    const ud = state.hoveredObj?.userData as
      { readonly kind?: unknown; readonly spot?: ZixiaoHotspot } | undefined;
    const hoveredSpotId = ud?.kind === 'zixiao_hotspot' && ud.spot ? ud.spot.id : null;

    for (const he of hotspotEntries) {
      const wantH = hoveredSpotId === he.spot.id ? 1.0 : 0.0;
      he.hoverVal = THREE.MathUtils.lerp(he.hoverVal, wantH, Math.min(1, dt * 8.0));
      he.ringMat.uniforms.uTime.value = t;
      he.ringMat.uniforms.uHover.value = he.hoverVal;
      he.ringMat.uniforms.uOpacity.value = spotVis * (0.8 + 0.2 * he.hoverVal);
      he.ringMesh.visible = spotVis > 0.01;
    }

    const wantDetail = inspectingZixiao && activeUsesOverlay ? 1.0 : 0.0;
    detailAlphaVal = THREE.MathUtils.lerp(detailAlphaVal, wantDetail, Math.min(1, dt * 6.5));
    if (wantDetail > 0.5 && detailAnimVal < 1.0) {
      detailAnimVal = Math.min(1.0, detailAnimVal + dt * 0.46);
    }
    const showDetail = detailAlphaVal > 0.012;
    detailPlane.visible = showDetail;
    detailBackdrop.visible = showDetail;
    if (showDetail) {
      detailMat.uniforms.uTime.value = t;
      detailMat.uniforms.uAlpha.value = detailAlphaVal;
      detailMat.uniforms.uAnim.value = detailAnimVal;
      detailMatBack.opacity = detailAlphaVal * 0.8;
    }
  }

  function dispose(): void {
    for (const tex of detailTextures.values()) tex.dispose();
    detailTextures.clear();
    for (const he of hotspotEntries) {
      root.remove(he.ringMesh, he.hitMesh);
      he.ringMat.dispose();
      he.hitMesh.geometry.dispose();
      (he.hitMesh.material as THREE.Material).dispose();
      const hitIdx = interactables.indexOf(he.hitMesh);
      if (hitIdx >= 0) interactables.splice(hitIdx, 1);
    }
    hotspotRingGeo.dispose();
    root.remove(detailPlane, detailBackdrop);
    detailPlane.geometry.dispose();
    detailMat.dispose();
    detailBackdrop.geometry.dispose();
    detailMatBack.dispose();
  }

  return {
    hotspotEntries,
    warmOverlayDetails,
    showDetailForHotspot,
    resetDetailAnim: () => {
      detailAnimVal = 0.0;
    },
    getInspectDirectVal: () => inspectDirectVal,
    hideAll,
    update,
    dispose,
  };
}
