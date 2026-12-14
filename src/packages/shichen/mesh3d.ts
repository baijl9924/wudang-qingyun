/**
 * Wudang Craft Atelier — 3D Gilded-Edge Shichen Postcard Exhibit on Ming Carved Black Walnut `翘头案` Easel
 * Isolated Three.js secondary entry point for the Cultural Vitrine.
 */

import * as THREE from 'three';
import { DEFAULT_MOTIF, V7_MOTIFS } from './lib/shichen-data';
import { computeDaoistTimestamp } from './lib/daoist-calendar';
import { renderPostcardBack, renderPostcardFront } from './lib/postcard-renderer';
import type { PostcardExhibitUserData, ShichenConfig } from './lib/types';

export type { PostcardExhibitUserData } from './lib/types';

export interface LiveShichenState {
  readonly motifId?: string | null;
  readonly sealChar?: string | null;
}

interface EaselAndPaperMaps {
  readonly walnutBump: THREE.CanvasTexture | null;
  readonly walnutRough: THREE.CanvasTexture | null;
  readonly paperBump: THREE.CanvasTexture | null;
  readonly frontFoilRough: THREE.CanvasTexture | null;
}

function markOwned<T extends THREE.Material>(mat: T): T {
  mat.userData = { ...(mat.userData ?? {}), shopOwned: true };
  return mat;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

/**
 * Generate lightweight self-contained procedural walnut wood-grain, cotton-paper tooth,
 * and postcard front foil-zone roughness maps (safe in headless and mock-canvas tests).
 */
function createEaselAndPaperMaps(): EaselAndPaperMaps {
  if (typeof document === 'undefined') {
    return { walnutBump: null, walnutRough: null, paperBump: null, frontFoilRough: null };
  }

  const mkTex = (
    w: number,
    h: number,
    repeatX: number,
    repeatY: number,
    paint: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  ): THREE.CanvasTexture | null => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    paint(ctx, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  };

  // 1. Hand-rubbed American Black Walnut paired bump + roughness maps
  let walnutBump: THREE.CanvasTexture | null = null;
  let walnutRough: THREE.CanvasTexture | null = null;
  {
    const size = 256;
    const bCv = document.createElement('canvas');
    bCv.width = size;
    bCv.height = size;
    const bCtx = bCv.getContext('2d');
    const rCv = document.createElement('canvas');
    rCv.width = size;
    rCv.height = size;
    const rCtx = rCv.getContext('2d');

    if (bCtx && rCtx) {
      const bImg = bCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);
      const TWO_PI = Math.PI * 2;
      let seed = 7331;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let y = 0; y < size; y++) {
        const v = y / size;
        const row = y * size * 4;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const i = row + x * 4;
          const warp = Math.sin(u * TWO_PI * 2.0 + Math.cos(v * TWO_PI) * 1.4) * 0.42;
          const ring = Math.sin((v * 9.0 + warp) * TWO_PI) * 0.5 + 0.5;
          const fiber = Math.sin(v * 82.0 + Math.cos(u * 14.0) * 1.8) * 0.5 + 0.5;
          const n = rnd();
          const pore = n < 0.08 ? (0.08 - n) * 5.0 : 0;

          const bVal = clampByte(
            (0.52 + (ring - 0.5) * 0.26 + (fiber - 0.5) * 0.14 - pore * 0.4) * 255,
          );
          const rVal = clampByte(
            Math.min(
              0.76,
              Math.max(0.32, 0.36 + (1 - ring) * 0.15 + pore * 0.34 + (1 - fiber) * 0.08),
            ) * 255,
          );
          bImg.data[i] = bVal;
          bImg.data[i + 1] = bVal;
          bImg.data[i + 2] = bVal;
          bImg.data[i + 3] = 255;

          rImg.data[i] = rVal;
          rImg.data[i + 1] = rVal;
          rImg.data[i + 2] = rVal;
          rImg.data[i + 3] = 255;
        }
      }
      bCtx.putImageData(bImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      walnutBump = new THREE.CanvasTexture(bCv);
      walnutBump.wrapS = THREE.RepeatWrapping;
      walnutBump.wrapT = THREE.RepeatWrapping;
      walnutBump.repeat.set(2, 2);
      walnutBump.anisotropy = 4;

      walnutRough = new THREE.CanvasTexture(rCv);
      walnutRough.wrapS = THREE.RepeatWrapping;
      walnutRough.wrapT = THREE.RepeatWrapping;
      walnutRough.repeat.set(2, 2);
      walnutRough.anisotropy = 4;
    }
  }

  // 2. 800g Heavy Cotton / Xuan Art Paper micro-tooth bump texture
  const paperBump = mkTex(256, 256, 4, 3, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    let seed = 104729;
    const rnd = (): number => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        const laid = Math.sin(y * 0.55 + Math.sin(x * 0.12) * 1.4) * 10;
        const grain = (rnd() - 0.5) * 44;
        const v = clampByte(128 + laid + grain);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // 3. Front lacquer-brocade + gilded foil-zone roughness map (3:2 matching 1440×960 layout)
  const frontFoilRough = mkTex(360, 240, 1, 1, (ctx, w, h) => {
    // Velvety damask cotton brocade base (~0.56 roughness)
    ctx.fillStyle = 'rgb(144,144,144)';
    ctx.fillRect(0, 0, w, h);

    // Satin photographic palace window zone on left (~0.28 roughness)
    ctx.fillStyle = 'rgb(72,72,72)';
    ctx.fillRect(w * 0.058, h * 0.09, w * 0.628, h * 0.81);

    // Gleaming hot-stamped gold-foil borders, palace window bezel & right plaque (~0.16 roughness)
    ctx.strokeStyle = 'rgb(40,40,40)';
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.026, h * 0.038, w * 0.948, h * 0.924);
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.056, h * 0.088, w * 0.632, h * 0.814);

    // Vertical embossed gold title plaque & cloud emblem on right panel
    ctx.strokeStyle = 'rgb(38,38,38)';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.768, h * 0.145, w * 0.072, h * 0.36);

    // Corner fret gold accents
    ctx.fillStyle = 'rgb(42,42,42)';
    const cw = w * 0.048;
    const ch = h * 0.072;
    ctx.fillRect(w * 0.022, h * 0.032, cw, ch);
    ctx.fillRect(w * 0.978 - cw, h * 0.032, cw, ch);
    ctx.fillRect(w * 0.022, h * 0.968 - ch, cw, ch);
    ctx.fillRect(w * 0.978 - cw, h * 0.968 - ch, cw, ch);
  });

  return { walnutBump, walnutRough, paperBump, frontFoilRough };
}

/** Build an exact-dimension beveled rounded-rectangle slab in XZ (Y from 0..thickness). */
function createBeveledSlabGeo(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const hw = Math.max(0.004, width * 0.5 - bevel);
  const hd = Math.max(0.004, depth * 0.5 - bevel);
  const r = Math.min(cornerRadius, hw * 0.4, hd * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  shape.closePath();

  const innerDepth = Math.max(0.004, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build the broad Ming Black Walnut altar tabletop slab with a TRUE carved rectangular
 * cutout trough (`shape.holes`) so the postcard seats cleanly inside the recessed velvet slot.
 * World coords after rotateX(-PI/2): X = sx, Y in [0..thickness], Z = -sy.
 */
function createSlottedTabletopGeo(
  width: number,
  depth: number,
  thickness: number,
  slotX0: number,
  slotX1: number,
  slotZ0: number,
  slotZ1: number,
  bevel = 0.009,
): THREE.ExtrudeGeometry {
  const hw = width * 0.5 - bevel;
  const hd = depth * 0.5 - bevel;
  const r = 0.018;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  shape.closePath();

  // Map world Z [slotZ0, slotZ1] -> shape Y [-slotZ1, -slotZ0] (expanded by bevel for exact finished inner wall)
  const hx0 = slotX0 - bevel;
  const hx1 = slotX1 + bevel;
  const hy0 = -slotZ1 - bevel;
  const hy1 = -slotZ0 + bevel;
  const hole = new THREE.Path();
  hole.moveTo(hx0, hy0);
  hole.lineTo(hx0, hy1);
  hole.lineTo(hx1, hy1);
  hole.lineTo(hx1, hy0);
  hole.closePath();
  shape.holes.push(hole);

  const innerDepth = Math.max(0.008, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a solid unbroken Ming upturned scroll-wing (`翘头卷云耳`) in XY extruded along full Z depth.
 * `side`: +1 right wing, -1 left wing (both sit cleanly outside the carved postcard trough).
 */
function createQiaotouWingGeo(side: 1 | -1, zDepth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sx = (x: number): number => x * side;

  if (side === 1) {
    shape.moveTo(sx(0.985), 0.194);
    shape.lineTo(sx(1.032), 0.198);
    shape.bezierCurveTo(sx(1.095), 0.208, sx(1.112), 0.254, sx(1.094), 0.292);
    shape.bezierCurveTo(sx(1.08), 0.318, sx(1.044), 0.32, sx(1.032), 0.294);
    shape.bezierCurveTo(sx(1.022), 0.272, sx(1.012), 0.252, sx(0.985), 0.246);
  } else {
    shape.moveTo(sx(0.985), 0.246);
    shape.bezierCurveTo(sx(1.012), 0.252, sx(1.022), 0.272, sx(1.032), 0.294);
    shape.bezierCurveTo(sx(1.044), 0.32, sx(1.08), 0.318, sx(1.094), 0.292);
    shape.bezierCurveTo(sx(1.112), 0.254, sx(1.095), 0.208, sx(1.032), 0.198);
    shape.lineTo(sx(0.985), 0.194);
  }
  shape.closePath();

  const bevel = 0.008;
  const innerZ = Math.max(0.02, zDepth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerZ,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -innerZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Build the sculpted Ming arched front/back cutaway apron (`牙板 / 罗锅枨`) spanning between the 4 legs. */
function createMingCutawayApronGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 0.192);
  shape.lineTo(0.75, 0.192);
  shape.lineTo(0.75, 0.118);
  shape.quadraticCurveTo(0.68, 0.118, 0.62, 0.142);
  shape.quadraticCurveTo(0.54, 0.156, 0.42, 0.156);
  shape.lineTo(-0.42, 0.156);
  shape.quadraticCurveTo(-0.54, 0.156, -0.62, 0.142);
  shape.quadraticCurveTo(-0.68, 0.118, -0.75, 0.118);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.016);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a carved brushed-brass Ming cloud-scroll corner spandrel (`鎏金卷云牙头`)
 * tucked snugly into the outer corner beneath the table overhang where leg meets top.
 */
function createBrassCloudSpandrelGeo(side: 1 | -1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sx = (x: number): number => x * side;

  if (side === 1) {
    shape.moveTo(sx(0.0), 0.0);
    shape.lineTo(sx(0.145), 0.0);
    // Double curling cloud-scroll lower edge (`卷云牙头`)
    shape.bezierCurveTo(sx(0.152), -0.022, sx(0.128), -0.044, sx(0.104), -0.038);
    shape.bezierCurveTo(sx(0.088), -0.034, sx(0.086), -0.064, sx(0.058), -0.072);
    shape.bezierCurveTo(sx(0.036), -0.078, sx(0.024), -0.068, sx(0.022), -0.092);
    shape.lineTo(sx(0.0), -0.098);
  } else {
    shape.moveTo(sx(0.0), -0.098);
    shape.lineTo(sx(0.022), -0.092);
    shape.bezierCurveTo(sx(0.024), -0.068, sx(0.036), -0.078, sx(0.058), -0.072);
    shape.bezierCurveTo(sx(0.086), -0.064, sx(0.088), -0.034, sx(0.104), -0.038);
    shape.bezierCurveTo(sx(0.128), -0.044, sx(0.152), -0.022, sx(0.145), 0.0);
    shape.lineTo(sx(0.0), 0.0);
  }
  shape.closePath();

  // Small delicate cloud-eye filigree cutout
  const hole = new THREE.Path();
  hole.absarc(sx(0.046), -0.034, 0.012, 0, Math.PI * 2, false);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.012);
  geo.computeVertexNormals();
  return geo;
}

/** Build the turned Ming baluster-knop round brass handle (`圆钮`) for the resting scholar seal. */
function createSealKnopHandleGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.04, 0.012),
    new THREE.Vector2(0.022, 0.024),
    new THREE.Vector2(0.015, 0.052),
    new THREE.Vector2(0.017, 0.084),
    new THREE.Vector2(0.028, 0.102),
    new THREE.Vector2(0.039, 0.118),
    new THREE.Vector2(0.04, 0.136),
    new THREE.Vector2(0.031, 0.152),
    new THREE.Vector2(0.016, 0.162),
    new THREE.Vector2(0.0, 0.165),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

export function buildPostcardConfig(
  motifId: string,
  unlockedWonders: readonly string[] = [],
  timestampMs: number = Date.now(),
  sealCharOverride: string | null = null,
): ShichenConfig {
  const motif = V7_MOTIFS.find((m) => m.id === motifId) ?? DEFAULT_MOTIF;
  const nowDate = new Date(timestampMs);
  const daoist = computeDaoistTimestamp(nowDate, motif.hexChar);
  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: motif.alt || 1612,
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine: `武当造物 · 《${motif.fullTitle}》鎏金花笺概念展品，承《黄帝内经》昼夜百刻时辰与四境云岚。`,
    sealChar: sealCharOverride || motif.hexChar,
    unlockedWonders: Array.isArray(unlockedWonders) ? [...unlockedWonders] : [],
    daoist,
    sealTimestampMs: timestampMs,
    postmarkTilt: -0.17,
  };
}

export function create3DPostcardExhibit(
  motifId: string,
  getUnlockedWonders?: (() => readonly string[]) | null,
  onTextureRedrawn?: (() => void) | null,
  getLiveShichenState: (() => LiveShichenState | null) | null = null,
): THREE.Group {
  const group = new THREE.Group();
  let disposed = false;
  let paintSeq = 0;
  let currentMotifId = motifId;

  const maps = createEaselAndPaperMaps();

  // Hand-rubbed wax-oiled Ming Black Walnut (`明式黑胡桃木`)
  const walnutMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b2416,
      roughness: maps.walnutRough ? 0.94 : 0.44,
      roughnessMap: maps.walnutRough,
      bumpMap: maps.walnutBump,
      bumpScale: 0.012,
      metalness: 0.03,
      clearcoat: 0.3,
      clearcoatRoughness: 0.32,
      envMapIntensity: 1.08,
    }),
  );

  // Slightly deeper dark-walnut under-apron & trestle rails for architectural depth
  const darkWalnutMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0x2a180f,
      roughness: maps.walnutRough ? 1.0 : 0.48,
      roughnessMap: maps.walnutRough,
      bumpMap: maps.walnutBump,
      bumpScale: 0.011,
      metalness: 0.03,
      clearcoat: 0.22,
      clearcoatRoughness: 0.36,
      envMapIntensity: 1.02,
    }),
  );

  // Ming Imperial Crimson Velvet trough cushion (`朱砂绒槽`)
  const crimsonVelvetMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0x761d17,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.92,
      sheenRoughness: 0.54,
      sheenColor: new THREE.Color(0xc2483a),
      bumpMap: maps.paperBump,
      bumpScale: 0.005,
      envMapIntensity: 0.92,
    }),
  );

  // Brushed Ming brass spandrels, filigree inlays & knop-handled scholar seal
  const brassMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcb464,
      roughness: 0.27,
      metalness: 0.92,
      clearcoat: 0.18,
      clearcoatRoughness: 0.24,
      emissive: 0x281a05,
      emissiveIntensity: 0.09,
      envMapIntensity: 1.38,
    }),
  );

  // Carved cinnabar seal lacquer accent band
  const sealCinnabarMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0x8a281f,
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.44,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.04,
    }),
  );

  // Shared recessed crimson-velvet trough bounds (carved cleanly into the walnut tabletop!)
  const SLOT_X0 = -0.66;
  const SLOT_X1 = 0.92;
  const SLOT_Z0 = -0.072;
  const SLOT_Z1 = 0.022;
  const SLOT_CX = (SLOT_X0 + SLOT_X1) * 0.5; // +0.13
  const SLOT_CZ = (SLOT_Z0 + SLOT_Z1) * 0.5; // -0.025
  const SLOT_W = SLOT_X1 - SLOT_X0; // 1.58
  const SLOT_D = SLOT_Z1 - SLOT_Z0; // 0.094

  // --- CHILD 1 / 5: Broad Slotted Ming Black Walnut Tabletop Deck & Sculpted Waist Apron ---
  const easelBodyGroup = new THREE.Group();
  easelBodyGroup.name = 'Easel_Deck_Body';

  // Flat beveled Black Walnut altar slab (width 2.02, depth 0.56, Y = 0.192..0.246) with carved slot cutout
  const mainDeck = new THREE.Mesh(
    createSlottedTabletopGeo(2.02, 0.56, 0.054, SLOT_X0, SLOT_X1, SLOT_Z0, SLOT_Z1, 0.008),
    walnutMat,
  );
  mainDeck.position.set(0, 0.192, 0);
  mainDeck.castShadow = true;
  mainDeck.receiveShadow = true;

  // Solid walnut under-pan supporting the recessed crimson velvet trough floor cleanly
  const slotSubFloor = new THREE.Mesh(
    createBeveledSlabGeo(SLOT_W + 0.08, SLOT_D + 0.08, 0.024, 0.008, 0.003),
    darkWalnutMat,
  );
  slotSubFloor.position.set(SLOT_CX, 0.186, SLOT_CZ);
  slotSubFloor.castShadow = true;

  // Front & back Ming sculpted cutaway aprons (`牙板`) framing the open span between the 4 legs
  const apronGeo = createMingCutawayApronGeo();
  const frontApron = new THREE.Mesh(apronGeo, darkWalnutMat);
  frontApron.position.set(0, 0, 0.215);
  frontApron.castShadow = true;
  frontApron.receiveShadow = true;

  const backApron = new THREE.Mesh(apronGeo, darkWalnutMat);
  backApron.position.set(0, 0, -0.215);
  backApron.castShadow = true;
  backApron.receiveShadow = true;

  easelBodyGroup.add(mainDeck, slotSubFloor, frontApron, backApron);

  // --- CHILD 2 / 5: Unbroken Ming Upturned Scroll-Wings (`翘头卷云耳`) & 4 Trestle Legs ---
  const easelWingsAndFeetGroup = new THREE.Group();
  easelWingsAndFeetGroup.name = 'Easel_Qiaotou_Wings_And_Legs';

  // Unbroken gracefully curled Ming `翘头` scroll-wings rising cleanly at left & right edges
  const rightWing = new THREE.Mesh(createQiaotouWingGeo(1, 0.545), walnutMat);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;

  const leftWing = new THREE.Mesh(createQiaotouWingGeo(-1, 0.545), walnutMat);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;

  easelWingsAndFeetGroup.add(rightWing, leftWing);

  // 4 Ming chamfered rectangular trestle legs (`四方直足`, Y = 0.000..0.194)
  const legGeo = createBeveledSlabGeo(0.084, 0.074, 0.194, 0.008, 0.005);
  const legCoords: ReadonlyArray<readonly [number, number]> = [
    [-0.78, 0.205],
    [0.78, 0.205],
    [-0.78, -0.205],
    [0.78, -0.205],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, walnutMat);
    leg.position.set(lx, 0, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    easelWingsAndFeetGroup.add(leg);
  }

  // Left & right low Ming foot stretchers (`管脚枨`) + upper side rails creating open side trestle frames
  const sideRailGeo = createBeveledSlabGeo(0.056, 0.42, 0.028, 0.006, 0.004);
  for (const sx of [-0.78, 0.78] as const) {
    const lowRail = new THREE.Mesh(sideRailGeo, darkWalnutMat);
    lowRail.position.set(sx, 0.024, 0);
    lowRail.castShadow = true;
    lowRail.receiveShadow = true;

    const highRail = new THREE.Mesh(sideRailGeo, darkWalnutMat);
    highRail.position.set(sx, 0.15, 0);
    highRail.castShadow = true;
    highRail.receiveShadow = true;

    easelWingsAndFeetGroup.add(lowRail, highRail);
  }

  // --- CHILD 3 / 5: Deep Recessed Crimson-Velvet Card Trough (`朱砂绒槽`) ---
  const easelGrooveAndCushionGroup = new THREE.Group();
  easelGrooveAndCushionGroup.name = 'Easel_Velvet_Slot_Cradle';

  // Lush crimson velvet trough floor at Y = 0.210 (card rests cleanly on this bed!)
  const velvetFloor = new THREE.Mesh(
    new THREE.BoxGeometry(SLOT_W + 0.004, 0.008, SLOT_D + 0.004),
    crimsonVelvetMat,
  );
  velvetFloor.position.set(SLOT_CX, 0.208, SLOT_CZ);
  velvetFloor.receiveShadow = true;

  // Front & back crimson velvet trough inner cheek walls flush with tabletop bevel rim (Y = 0.244)
  const longCheekGeo = new THREE.BoxGeometry(SLOT_W + 0.012, 0.038, 0.014);
  const velvetFrontWall = new THREE.Mesh(longCheekGeo, crimsonVelvetMat);
  velvetFrontWall.position.set(SLOT_CX, 0.227, SLOT_Z1 - 0.003);

  const velvetBackWall = new THREE.Mesh(longCheekGeo, crimsonVelvetMat);
  velvetBackWall.position.set(SLOT_CX, 0.227, SLOT_Z0 + 0.003);

  // Left & right crimson velvet end walls framing both ends of the postcard cleanly
  const endCheekGeo = new THREE.BoxGeometry(0.016, 0.038, SLOT_D + 0.004);
  const velvetLeftWall = new THREE.Mesh(endCheekGeo, crimsonVelvetMat);
  velvetLeftWall.position.set(SLOT_X0 + 0.005, 0.227, SLOT_CZ);

  const velvetRightWall = new THREE.Mesh(endCheekGeo, crimsonVelvetMat);
  velvetRightWall.position.set(SLOT_X1 - 0.005, 0.227, SLOT_CZ);

  easelGrooveAndCushionGroup.add(
    velvetFloor,
    velvetFrontWall,
    velvetBackWall,
    velvetLeftWall,
    velvetRightWall,
  );

  // --- CHILD 4 / 5: 4 Carved Brass Cloud-Scroll Corner Spandrels (`鎏金卷云牙头`) & Knop Seal ---
  const easelBrassFiligreeGroup = new THREE.Group();
  easelBrassFiligreeGroup.name = 'Easel_Brass_Filigree_And_Seal';

  // 4 Carved brushed-brass Ming cloud-scroll corner spandrels tucked under table overhang at all 4 legs
  const rightSpandrelGeo = createBrassCloudSpandrelGeo(1);
  const leftSpandrelGeo = createBrassCloudSpandrelGeo(-1);
  const spandrelSpecs: ReadonlyArray<readonly [number, number, 1 | -1]> = [
    [0.82, 0.205, 1],
    [0.82, -0.205, 1],
    [-0.82, 0.205, -1],
    [-0.82, -0.205, -1],
  ];
  for (const [bx, bz, side] of spandrelSpecs) {
    const spandrel = new THREE.Mesh(side === 1 ? rightSpandrelGeo : leftSpandrelGeo, brassMat);
    spandrel.position.set(bx, 0.193, bz);
    spandrel.castShadow = true;
    easelBrassFiligreeGroup.add(spandrel);
  }

  // Subtle brushed-brass double hairline inlay along front & back tabletop apron edges
  const inlayGeo = new THREE.BoxGeometry(1.9, 0.006, 0.006);
  for (const tz of [0.279, -0.279] as const) {
    const bar = new THREE.Mesh(inlayGeo, brassMat);
    bar.position.set(0, 0.219, tz);
    easelBrassFiligreeGroup.add(bar);
  }

  // Ming Knop-Handled Brushed-Brass Scholar Seal (`圆钮鎏金铜印`) on the left walnut terrace
  const sealGroup = new THREE.Group();
  sealGroup.position.set(-0.835, 0.246, -0.012);
  sealGroup.rotation.y = 0.14;

  const sealBase = new THREE.Mesh(createBeveledSlabGeo(0.132, 0.132, 0.044, 0.01, 0.005), brassMat);
  sealBase.castShadow = true;
  sealBase.receiveShadow = true;

  const sealCinnabarTrim = new THREE.Mesh(
    createBeveledSlabGeo(0.136, 0.136, 0.011, 0.01, 0.002),
    sealCinnabarMat,
  );
  sealCinnabarTrim.position.y = 0.006;

  const sealKnopHandle = new THREE.Mesh(createSealKnopHandleGeo(), brassMat);
  sealKnopHandle.position.y = 0.043;
  sealKnopHandle.castShadow = true;

  sealGroup.add(sealBase, sealCinnabarTrim, sealKnopHandle);
  easelBrassFiligreeGroup.add(sealGroup);

  group.add(
    easelBodyGroup,
    easelWingsAndFeetGroup,
    easelGrooveAndCushionGroup,
    easelBrassFiligreeGroup,
  );

  // --- CHILD 5 / 5: Museum 800g Gilded-Edge Heavy Cotton Postcard (`武当云海时辰笺`) ---
  let frontCv: HTMLCanvasElement | null = null;
  let backCv: HTMLCanvasElement | null = null;
  let frontTex: THREE.CanvasTexture | null = null;
  let backTex: THREE.CanvasTexture | null = null;

  if (typeof document !== 'undefined') {
    frontCv = document.createElement('canvas');
    frontCv.width = 1440;
    frontCv.height = 960;
    backCv = document.createElement('canvas');
    backCv.width = 1440;
    backCv.height = 960;

    frontTex = new THREE.CanvasTexture(frontCv);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = 8;
    backTex = new THREE.CanvasTexture(backCv);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = 8;
  }

  const notifyRedrawn = () => {
    if (!disposed && typeof onTextureRedrawn === 'function') onTextureRedrawn();
  };

  const paintBoth = (mId: string) => {
    if (disposed) return;
    const seq = ++paintSeq;
    currentMotifId = mId;
    if (!frontCv || !backCv || !frontTex || !backTex) return;

    const wonders = typeof getUnlockedWonders === 'function' ? getUnlockedWonders() : [];
    const liveSt = typeof getLiveShichenState === 'function' ? getLiveShichenState() : null;
    const sealOverride =
      liveSt && liveSt.sealChar && (!liveSt.motifId || liveSt.motifId === mId)
        ? liveSt.sealChar
        : null;
    const cfg = buildPostcardConfig(mId, wonders, Date.now(), sealOverride);

    const activeFrontCv = frontCv;
    const activeBackCv = backCv;
    const activeFrontTex = frontTex;
    const activeBackTex = backTex;

    renderPostcardFront(activeFrontCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
      renderPostcardFront(activeFrontCv, cfg);
      activeFrontTex.needsUpdate = true;
      notifyRedrawn();
    });
    renderPostcardBack(activeBackCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
      renderPostcardBack(activeBackCv, cfg);
      activeBackTex.needsUpdate = true;
      notifyRedrawn();
    });
    activeFrontTex.needsUpdate = true;
    activeBackTex.needsUpdate = true;
    notifyRedrawn();
  };

  paintBoth(motifId);

  if (
    typeof document !== 'undefined' &&
    document.fonts &&
    typeof document.fonts.load === 'function'
  ) {
    Promise.allSettled([
      document.fonts.load('400 32px "WudangSerif"'),
      document.fonts.load('600 32px "WudangSerif"'),
      document.fonts.load('400 32px "WudangKai"'),
    ]).then(() => {
      if (!disposed) paintBoth(currentMotifId);
    });
  }

  // Brushed 24K gilded card edges (`四周刷金边`)
  const edgeGoldMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6bf68,
      roughness: 0.22,
      metalness: 0.94,
      clearcoat: 0.26,
      clearcoatRoughness: 0.22,
      emissive: 0x3b2608,
      emissiveIntensity: 0.16,
      bumpMap: maps.paperBump,
      bumpScale: 0.0025,
      envMapIntensity: 1.46,
    }),
  );

  // Front face: palace lacquer-brocade + gleaming hot-stamped gold-foil roughness contrast
  const frontMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: maps.frontFoilRough ? 0.92 : 0.34,
      roughnessMap: maps.frontFoilRough,
      bumpMap: maps.paperBump,
      bumpScale: 0.0032,
      metalness: 0.1,
      clearcoat: 0.44,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.18,
    }),
  );

  // Back face: warm tactile 800g uncoated cotton/Xuan art paper
  const backMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      map: backTex,
      color: 0xdad4c8,
      roughness: 0.86,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.2,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color(0xf6efe0),
      bumpMap: maps.paperBump,
      bumpScale: 0.0052,
      envMapIntensity: 0.92,
    }),
  );

  // Authentic 800g 3:2 gilded cotton postcard seated cleanly INSIDE the crimson velvet trough
  // Bottom edge sits on velvet bed (Y=0.212, Z=-0.016) -> rim passes cleanly at Z in [-0.032, -0.006]
  const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.026), [
    edgeGoldMat,
    edgeGoldMat,
    edgeGoldMat,
    edgeGoldMat,
    frontMat,
    backMat,
  ]);
  cardMesh.name = 'Shichen_Postcard_Card';
  cardMesh.position.set(SLOT_CX, 0.71, -0.0634);
  cardMesh.rotation.x = -0.095;
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  group.add(cardMesh);

  const userData: PostcardExhibitUserData = {
    isPostcardExhibit: true,
    updateMotif: paintBoth,
    repaint: () => {
      if (!disposed) paintBoth(currentMotifId);
    },
    markDisposed: () => {
      disposed = true;
      paintSeq += 1;
    },
  };
  group.userData = userData;
  return group;
}
