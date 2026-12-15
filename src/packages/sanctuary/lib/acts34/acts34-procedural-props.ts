import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { onMingArchKitReady } from '../craft/ming-arch-kit';
import { freezeStaticSubtree } from '../craft/scene-lifecycle';

/**
 * Procedural Geometry & Prop Builders for Acts 3 & 4 (南岩绝壁 · 三天门 · 天柱金顶):
 *  - Sculpted Song 斧劈皴 Karst Cliff Crag geometry + merged multi-crag builder
 *  - Architectural box helper, bronze plaque canvas-texture factory,
 *    and batched Ming gallery/post/wall-bracket lantern builder.
 */

export interface KarstCragSpec {
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly yTop: number;
  readonly yBot: number;
  readonly segs?: number;
  readonly tiers?: number;
  readonly seed?: number;
  readonly taperPow?: number;
  readonly rectPow?: number;
  readonly skewX?: number;
  readonly skewZ?: number;
}

export interface AddBoxOptions {
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  readonly rotX?: number;
  readonly rotY?: number;
  readonly rotZ?: number;
}

export interface PlaqueStyleOptions {
  readonly bg?: string;
  readonly border?: string;
  readonly fg?: string;
  readonly subFg?: string;
}

export function buildSculptedKarstCragGeometry({
  cx,
  cz,
  rx,
  rz,
  yTop,
  yBot,
  segs = 16,
  tiers = 10,
  seed = 1.0,
  taperPow = 0.98,
  rectPow = 2.0,
  skewX = 0,
  skewZ = 0,
}: KarstCragSpec): THREE.BufferGeometry {
  const h = Math.max(0.5, yTop - yBot);
  const effSegs = Math.max(12, Math.min(16, segs));
  const azFacets: Array<{ readonly ang: number; readonly rib: number }> = [];
  for (let s = 0; s < effSegs; s++) {
    const baseAng = (s / effSegs) * Math.PI * 2;
    const ang = baseAng + 0.24 * ((Math.PI * 2) / effSegs) * Math.sin(s * 2.7 + seed * 3.1);
    const r3 =
      1.0 -
      2.0 * Math.abs((((((ang * 3.0) / (Math.PI * 2) + seed * 0.31) % 1.0) + 1.0) % 1.0) - 0.5);
    const r5 =
      1.0 -
      2.0 * Math.abs((((((ang * 5.0) / (Math.PI * 2) - seed * 0.47) % 1.0) + 1.0) % 1.0) - 0.5);
    const notch = Math.pow(Math.max(0.0, Math.sin(ang * 4.0 + seed * 1.7)), 4.0);
    const rib = 1.0 + 0.16 * r3 + 0.11 * r5 - 0.18 * notch;
    azFacets.push({ ang, rib });
  }

  const ringPts: number[][] = [];
  const ringMeta: number[][] = [];
  for (let ti = 0; ti <= tiers; ti++) {
    const t = ti / tiers;
    const yBase = yTop - h * Math.pow(t, 1.02);
    const crownIn = ti === 0 ? 0.64 : ti === 1 ? 0.88 : 1.0;
    const brow = 0.1 * Math.sin(Math.min(1.0, t / 0.38) * Math.PI);
    const shelf =
      0.11 * Math.tanh(Math.sin(t * Math.PI * 4.8 + seed * 0.7) * 3.6) * (1.0 - t * 0.42);
    const radScale =
      ti === 0
        ? crownIn
        : Math.max(0.12, (0.16 + 0.82 * Math.pow(1.0 - t, taperPow)) * crownIn + brow + shelf);
    const pts: number[] = [];
    const metas: number[] = [];
    for (let s = 0; s < effSegs; s++) {
      const facet = azFacets[s]!;
      const { ang, rib } = facet;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const pExp = 2.0 + (rectPow - 2.0) * Math.max(0, 1.0 - t * 1.55);
      const den = Math.pow(Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp), 1.0 / pExp);
      const ux = ca / Math.max(1e-4, den);
      const uz = sa / Math.max(1e-4, den);
      const rN =
        1.0 -
        Math.abs(
          Math.sin((cx + ux * rx) * 0.54 + seed + yBase * 0.78) *
            Math.cos((cz + uz * rz) * 0.54 - seed),
        );
      const n = rN * rN * 2.0 - 1.0;
      const amp = ti === 0 ? 0.05 : 0.18 * Math.sin(t * Math.PI * 0.9 + 0.14);
      const radialF = Math.min(1.12, Math.max(0.1, radScale * rib * (1.0 + n * amp)));
      const wx = cx + ux * rx * radialF + skewX * Math.pow(t, 1.3);
      const wz = cz + uz * rz * radialF + skewZ * Math.pow(t, 1.3);
      const crownDrop = ti === 0 ? 0.14 + 0.2 * (0.5 + 0.5 * Math.sin(ang * 3.0 + seed * 1.3)) : 0;
      const wy = Math.min(
        yTop,
        yBase - crownDrop + (ti === 0 || ti === tiers ? 0 : n * 0.28 * Math.sin(t * Math.PI)),
      );
      pts.push(wx, wy, wz);
      const ao = THREE.MathUtils.clamp(0.42 + (1.0 - t) * 0.34 + n * 0.26, 0.2, 1.0);
      const moss = ti <= 2 ? THREE.MathUtils.clamp(0.56 + n * 0.36, 0, 0.85) : 0.0;
      const mistRaw = THREE.MathUtils.clamp((t - 0.52) / 0.46, 0, 1);
      const mist = mistRaw * mistRaw * (3.0 - 2.0 * mistRaw);
      metas.push(ao, moss, mist);
    }
    ringPts.push(pts);
    ringMeta.push(metas);
  }

  const pos: number[] = [];
  const meta: number[] = [];
  type Vec3TupleMutable = [number, number, number];
  const pushTri = (
    a: Vec3TupleMutable,
    b: Vec3TupleMutable,
    c: Vec3TupleMutable,
    ma: Vec3TupleMutable,
    mb: Vec3TupleMutable,
    mc: Vec3TupleMutable,
  ): void => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    meta.push(ma[0], ma[1], ma[2], mb[0], mb[1], mb[2], mc[0], mc[1], mc[2]);
  };
  const gp = (ti: number, s: number): Vec3TupleMutable => {
    const ring = ringPts[ti]!;
    return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
  };
  const gm = (ti: number, s: number): Vec3TupleMutable => {
    const ring = ringMeta[ti]!;
    return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
  };

  for (let ti = 0; ti < tiers; ti++) {
    for (let s = 0; s < effSegs; s++) {
      const sn = (s + 1) % effSegs;
      const p00 = gp(ti, s);
      const p10 = gp(ti + 1, s);
      const p11 = gp(ti + 1, sn);
      const p01 = gp(ti, sn);
      const m00 = gm(ti, s);
      const m10 = gm(ti + 1, s);
      const m11 = gm(ti + 1, sn);
      const m01 = gm(ti, sn);
      pushTri(p00, p01, p11, m00, m01, m11);
      pushTri(p00, p11, p10, m00, m11, m10);
    }
  }
  const topC: Vec3TupleMutable = [cx, yTop - 0.04, cz];
  const topM: Vec3TupleMutable = [0.72, 0.24, 0.0];
  const botC: Vec3TupleMutable = [cx + skewX, yBot - 0.35, cz + skewZ];
  const botM: Vec3TupleMutable = [0.28, 0.0, 1.0];
  for (let s = 0; s < effSegs; s++) {
    const sn = (s + 1) % effSegs;
    pushTri(topC, gp(0, sn), gp(0, s), topM, gm(0, sn), gm(0, s));
    pushTri(botC, gp(tiers, s), gp(tiers, sn), botM, gm(tiers, s), gm(tiers, sn));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
  geo.computeVertexNormals();
  return geo;
}

export function addArchitecturalBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  { castShadow = false, receiveShadow = false, rotX = 0, rotY = 0, rotZ = 0 }: AddBoxOptions = {},
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rotX) m.rotation.x = rotX;
  if (rotY) m.rotation.y = rotY;
  if (rotZ) m.rotation.z = rotZ;
  if (castShadow) m.castShadow = true;
  if (receiveShadow) m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createActs34PropBuilders({
  root,
  karstCliffMat,
  bronzeMat,
  darkBronzeMat,
  gildedHairlineMat,
  amberLanternMat,
  maxAniso = 4,
}: {
  readonly root: THREE.Object3D;
  readonly karstCliffMat: THREE.Material;
  readonly bronzeMat?: THREE.Material | null;
  readonly darkBronzeMat: THREE.Material;
  readonly gildedHairlineMat: THREE.Material;
  readonly amberLanternMat: THREE.Material;
  readonly maxAniso?: number;
}) {
  function addSculptedKarstCrag(parent: THREE.Object3D, spec: KarstCragSpec): THREE.Mesh {
    const mesh = new THREE.Mesh(buildSculptedKarstCragGeometry(spec), karstCliffMat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    return mesh;
  }

  function addMergedKarstCrags(
    parent: THREE.Object3D,
    specs: readonly KarstCragSpec[],
  ): THREE.Mesh | null {
    if (specs.length === 0) return null;
    if (specs.length === 1) return addSculptedKarstCrag(parent, specs[0]!);
    const geos = specs.map((spec) => buildSculptedKarstCragGeometry(spec));
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) {
      let last: THREE.Mesh | null = null;
      for (const spec of specs) last = addSculptedKarstCrag(parent, spec);
      return last;
    }
    const mesh = new THREE.Mesh(merged, karstCliffMat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    return mesh;
  }

  function makePlaqueMaterial(
    text: string,
    subText = '',
    {
      bg = '#1b2028',
      border = '#d4af6a',
      fg = '#f6f1e7',
      subFg = 'rgba(212,175,106,0.78)',
    }: PlaqueStyleOptions = {},
  ): THREE.Material {
    const W = 512;
    const H = 176;
    if (typeof document === 'undefined') return bronzeMat ?? darkBronzeMat;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return bronzeMat ?? darkBronzeMat;

    const paint = (): void => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `400 ${text.length > 4 ? 54 : 68}px "WudangPlaque", "WudangSerif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif`;
      ctx.fillText(text, W * 0.5, subText ? H * 0.43 : H * 0.52);

      if (subText) {
        ctx.fillStyle = subFg;
        ctx.font = '500 20px "WudangSerif", "Noto Serif SC", "Songti SC", serif';
        ctx.fillText(subText, W * 0.5, H * 0.78);
      }
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    if (document.fonts && typeof document.fonts.load === 'function') {
      void Promise.allSettled([
        document.fonts.load('400 68px "WudangPlaque"'),
        document.fonts.load('500 20px "WudangSerif"'),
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

    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      roughness: 0.36,
      metalness: 0.45,
      emissive: new THREE.Color(0xc89a4a),
      emissiveIntensity: 0.24,
    });
  }

  function buildMinimalLantern(
    x: number,
    y: number,
    z: number,
    scale = 1.0,
    onPost = false,
    wallMountSide = 0,
    parent: THREE.Object3D = root,
    wallFaceX?: number,
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const mountParts: THREE.Mesh[] = [];
    const pushMount = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      px: number,
      py: number,
      pz: number,
      rotZ = 0,
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      if (rotZ) m.rotation.z = rotZ;
      mountParts.push(m);
    };
    if (onPost) {
      pushMount(0.1 * scale, 1.05 * scale, 0.1 * scale, darkBronzeMat, 0, 0.52 * scale, 0);
    }
    const ly = onPost ? 1.16 * scale : 0;
    if (wallMountSide !== 0) {
      const targetWallX = wallFaceX ?? (wallMountSide > 0 ? 5.76 : -5.76);
      const wallX = targetWallX - x;
      const wallDir = Math.sign(wallMountSide);
      const reach = Math.abs(wallX);
      pushMount(
        0.04 * scale,
        0.72 * scale,
        0.14 * scale,
        darkBronzeMat,
        wallX - wallDir * 0.02 * scale,
        ly + 0.04 * scale,
        0,
      );
      pushMount(
        reach + 0.04 * scale,
        0.036 * scale,
        0.042 * scale,
        darkBronzeMat,
        wallX * 0.5,
        ly + 0.36 * scale,
        0,
      );
      pushMount(
        reach + 0.02 * scale,
        0.028 * scale,
        0.036 * scale,
        gildedHairlineMat,
        wallX * 0.5,
        ly - 0.28 * scale,
        0,
      );
      const strutDx = reach * 0.45;
      const strutDy = 0.18 * scale;
      const braceLen = Math.hypot(strutDx, strutDy);
      pushMount(
        braceLen,
        0.022 * scale,
        0.026 * scale,
        darkBronzeMat,
        wallX - wallDir * strutDx * 0.5,
        ly + 0.27 * scale,
        0,
        -wallDir * Math.atan2(strutDy, strutDx),
      );
    }
    if (mountParts.length > 0) addMergedByMaterial(grp, mountParts);

    const headFallback = new THREE.Group();
    const headParts: THREE.Mesh[] = [];
    const capTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 * scale, 0.04 * scale, 0.28 * scale),
      darkBronzeMat,
    );
    capTop.position.set(0, ly + 0.16 * scale, 0);
    const coreBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * scale, 0.26 * scale, 0.18 * scale),
      amberLanternMat,
    );
    coreBox.position.set(0, ly, 0);
    const capBot = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.04 * scale, 0.24 * scale),
      gildedHairlineMat,
    );
    capBot.position.set(0, ly - 0.15 * scale, 0);
    headParts.push(capTop, coreBox, capBot);
    addMergedByMaterial(headFallback, headParts);
    grp.add(headFallback);
    parent.add(grp);
    freezeStaticSubtree(grp);

    onMingArchKitReady((kit) => {
      headFallback.visible = false;
      headFallback.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      headFallback.parent?.remove(headFallback);
      const sculpted = new THREE.Group();
      sculpted.position.y = onPost ? 1.33 * scale : ly;
      sculpted.scale.setScalar(scale * 1.05);
      const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
      const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberLanternMat);
      sculpted.add(frameMesh, coreMesh);
      grp.add(sculpted);
      freezeStaticSubtree(sculpted);
    });
    return grp;
  }

  return {
    addSculptedKarstCrag,
    addMergedKarstCrags,
    addBox: addArchitecturalBox,
    makePlaqueMaterial,
    buildMinimalLantern,
  };
}
